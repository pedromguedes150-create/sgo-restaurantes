import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { readFileSync, writeFileSync } from 'node:fs';
import { metaDaUnidade, metaDaUnidadeDoUsuario } from '@/lib/metas/meta-por-usuario';
import { montarApuracao, recortarApuracao, type GerenteBruto } from '@/lib/metas/apuracao';
import type { ComponenteDaMeta, DescontoDaMeta } from '@/lib/metas/pontuacao';
import { ESCALA_MINIMA, FOLHA, GRANDE, lerTamanho, alturaDoCartao, analiseDaUnidade, destaquesDaRede, larguraDoPainel, medirPainel } from '@/lib/metas/apuracao-painel';
import { ApuracaoPainel } from '@/components/metas/apuracao-painel';

/**
 * PAINEL DA APURAÇÃO EM UMA PÁGINA (v1.244.0 — pedido do Daniel, 06/12/2026):
 * "um PDF desse jeito, que eu possa remover alguma unidade, com onde a rede mais
 * pontuou e perdeu ponto e a análise de cada unidade".
 */
const comps = (tasks: number, waste: number, cash = 50): ComponenteDaMeta[] => [
  { key: 'TASKS', name: 'Checklists do dia', weight: 50, done: tasks, missed: 100 - tasks, status: 'ATIVO' },
  { key: 'WASTE', name: 'Desperdício diário (cobertura)', weight: 30, done: waste, missed: 30 - waste, status: 'ATIVO' },
  { key: 'CASH', name: 'Cofre (cobertura)', weight: 10, done: cash, missed: 100 - cash, status: 'ATIVO' },
];
const semFolga: DescontoDaMeta[] = [{ name: 'Escala de gerentes', quantidade: 1, pct: 5, detalhe: '1 sem folga' }];
const centro = metaDaUnidade('u1', 'Centro', comps(90, 15), []);          // 45 + 15 + 5 = 65 de 90 → 72%
const orla = metaDaUnidade('u2', 'Orla', comps(100, 30, 100), []);        // 90 de 90 → 100%
const praia = metaDaUnidade('u3', 'Praia', comps(40, 6, 0), semFolga);    // 20 + 6 + 0 = 26 de 90 → 29% − 5
const gerente = (userId: string, name: string, unitId: string, m: typeof centro): GerenteBruto => ({ userId, name, roleLabel: 'Gerente', unitId, herdada: metaDaUnidadeDoUsuario(m, userId), individual: null });
const brutos = [gerente('ana', 'Ana', 'u1', centro), gerente('bia', 'Bia', 'u1', centro), gerente('caio', 'Caio', 'u2', orla), gerente('duda', 'Duda', 'u3', praia)];
const a = montarApuracao([centro, orla, praia], brutos, { base: 'UNIDADE', modo: 'DESLIGADA' });

describe('Painel da apuração: onde a rede mais pontuou e mais perdeu', () => {
  const d = destaquesDaRede(a.unidades);

  it('soma os pontos de cada componente entre as unidades e fecha com os pontos da rede', () => {
    const tasks = d.componentes.find((c) => c.key === 'TASKS')!;
    expect(tasks).toMatchObject({ unidades: 3, possiveis: 150, obtidos: 115, perdidos: 35, aproveitamentoPct: 77 });
    const soma = d.componentes.reduce((s, c) => s + c.obtidos, 0);
    expect(soma).toBeCloseTo(a.resumo.pontos.obtidos, 1);
    expect(d.componentes.reduce((s, c) => s + c.perdidos, 0)).toBeCloseTo(a.resumo.pontos.perdidos, 1);
  });

  it('mais pontuou = mais pontos somados; mais perdeu = mais pontos deixados', () => {
    expect(d.maisPontuou.map((c) => c.key)).toEqual(['TASKS', 'WASTE', 'CASH']);
    expect(d.maisPerdeu[0]).toMatchObject({ key: 'WASTE', perdidos: 39 });   // 90 possíveis, 51 obtidos
    expect(d.maisPerdeu.map((c) => c.key)).toEqual(['WASTE', 'TASKS', 'CASH']);
    expect(d.melhorUnidade).toMatchObject({ unitName: 'Orla', notaPct: 100 });
    expect(d.piorUnidade).toMatchObject({ unitName: 'Praia' });
  });

  it('unidade recolhida sai da soma da rede', () => {
    const r = recortarApuracao([centro, orla, praia], brutos, { unidades: ['u3'], gerentes: [] });
    const sem = montarApuracao(r.metas, r.brutos, { base: 'UNIDADE', modo: 'DESLIGADA' });
    const dd = destaquesDaRede(sem.unidades);
    expect(dd.componentes.find((c) => c.key === 'TASKS')).toMatchObject({ unidades: 2, possiveis: 100, obtidos: 95 });
    expect(dd.piorUnidade).toMatchObject({ unitName: 'Centro' });
  });

  it('quem não perdeu nada não aparece em "mais perdeu"', () => {
    const so = montarApuracao([orla], [brutos[2]], { base: 'UNIDADE', modo: 'DESLIGADA' });
    const dd = destaquesDaRede(so.unidades);
    expect(dd.maisPerdeu).toEqual([]);
    expect(dd.piorUnidade).toBeNull();
  });
});

describe('Painel da apuração: a análise de cada unidade', () => {
  const de = (id: string) => analiseDaUnidade(a.unidades.find((u) => u.unitId === id)!);

  it('abaixo da meta: quanto falta, onde mais pontuou e onde mais perdeu', () => {
    const c = de('u1');
    expect(c).toMatchObject({ naMeta: false, faltam: 8 });
    expect(c.melhor).toMatchObject({ rotulo: expect.stringContaining('Checklist'), obtidos: 45 });
    expect(c.pior).toMatchObject({ perdidos: 15, scorePct: 50 });
    expect(c.texto).toContain('Faltam 8 p.p. para a meta.');
    expect(c.texto).toContain('45,0 pts (90%)');
    expect(c.texto).toContain('−15,0 pts (50%)');
  });

  it('na meta e sem perda: diz isso, sem inventar ponto fraco', () => {
    const o = de('u2');
    expect(o).toMatchObject({ naMeta: true, faltam: 0, pior: null });
    expect(o.texto).toContain('Na meta (100%).');
    expect(o.texto).toContain('Não perdeu pontos nos componentes.');
  });

  it('o desconto entra na frase', () => {
    expect(de('u3').texto).toContain('Descontos: −5 p.p.');
  });

  it('unidade sem nada medido não vira zero comentado', () => {
    const vazia = montarApuracao([metaDaUnidade('u9', 'Nova', [], [])], [], { base: 'UNIDADE', modo: 'DESLIGADA' });
    expect(analiseDaUnidade(vazia.unidades[0]).texto).toBe('Nada foi medido nesta unidade no mês.');
  });
});

describe('Painel da apuração: cabe numa página', () => {
  const rede = (n: number, gerentes = 4) => {
    const us = Array.from({ length: n }, (_, i) => metaDaUnidade(`x${i}`, `Unidade ${i}`, comps(80, 20), i % 3 === 0 ? semFolga : []));
    const gs = us.flatMap((m, i) => Array.from({ length: gerentes }, (_, k) => gerente(`g${i}-${k}`, `Gerente ${i}-${k}`, m.unitId, m)));
    return montarApuracao(us, gs, { base: 'UNIDADE', modo: 'DESLIGADA' });
  };

  it('escolhe as colunas em que a letra sai maior: 9 unidades em 2 fileiras, não em 3', () => {
    const nove = medirPainel(rede(9, 6), 3, 'uma-pagina');
    expect(nove).toMatchObject({ colunas: 5, cabeEmUmaPagina: true });
    expect(nove.linhas).toHaveLength(2);
    expect(nove.largura).toBe(larguraDoPainel(5));
    /* Poucas unidades: 3 colunas, cartão largo. */
    expect(medirPainel(rede(3), 3, 'uma-pagina').colunas).toBe(3);
  });

  it('a escala nunca passa da largura nem da altura úteis da A4 deitada', () => {
    for (const n of [1, 6, 9, 12, 15]) {
      const ap = rede(n);
      const m = medirPainel(ap, 3, 'uma-pagina');
      expect(m.cabeEmUmaPagina).toBe(true);
      expect(m.escala * m.largura).toBeLessThanOrEqual(FOLHA.utilLargura + 1);
      expect(m.escala * m.altura).toBeLessThanOrEqual(FOLHA.utilAltura + 1);
      /* A fileira tem a altura do cartão mais alto dela (o que tem desconto). */
      expect(m.linhas[0]).toBe(Math.max(...ap.unidades.slice(0, m.colunas).map(alturaDoCartao)));
    }
  });

  it('com unidades demais a folha não espreme abaixo do legível: passa para a segunda página', () => {
    const m = medirPainel(rede(60, 6), 3, 'uma-pagina');
    expect(m).toMatchObject({ cabeEmUmaPagina: false, escala: ESCALA_MINIMA });
  });
});

/** v1.245.0 — retorno do Daniel (06/12): "ficou como eu queria, só achei muito pequeno". */
describe('Painel da apuração: letra grande', () => {
  const rede = (n: number, gerentes = 4) => {
    const us = Array.from({ length: n }, (_, i) => metaDaUnidade(`z${i}`, `Unidade ${i}`, comps(80, 20), i % 3 === 0 ? semFolga : []));
    const gs = us.flatMap((m, i) => Array.from({ length: gerentes }, (_, k) => gerente(`zg${i}-${k}`, `Gerente ${i}-${k}`, m.unitId, m)));
    return montarApuracao(us, gs, { base: 'UNIDADE', modo: 'DESLIGADA' });
  };

  it('é o padrão; só "?folha=uma" pede tudo numa página', () => {
    expect(lerTamanho(undefined)).toBe('grande');
    expect(lerTamanho('qualquer')).toBe('grande');
    expect(lerTamanho('uma')).toBe('uma-pagina');
  });

  it('três cartões largos por fileira e a letra maior do que na página única', () => {
    const ap = rede(12);
    const g = medirPainel(ap, 6, 'grande');
    const u = medirPainel(ap, 6, 'uma-pagina');
    expect(g.colunas).toBe(3);
    expect(g.linhas).toHaveLength(4);
    expect(g.escala).toBeGreaterThan(u.escala * 1.1);
    expect(g.escala).toBeLessThanOrEqual(GRANDE.escalaMaxima);
    expect(g.cabeEmUmaPagina).toBe(false);
  });

  it('cada página leva duas fileiras inteiras: a capa com duas, e duas com o bloco da rede', () => {
    const ap = rede(12, 6);
    const g = medirPainel(ap, 6, 'grande');
    const fileira = Math.max(...g.linhas);
    expect(g.escala * g.largura).toBeLessThanOrEqual(FOLHA.utilLargura + 1);
    expect(g.escala * (118 + 10 + 2 * (fileira + 10))).toBeLessThanOrEqual(FOLHA.utilAltura + 1);
    expect(g.escala * (2 * (fileira + 10) + g.alturaDaRede)).toBeLessThanOrEqual(FOLHA.utilAltura + 1);
  });

  it('poucas unidades: cabe numa página mesmo na letra grande', () => {
    expect(medirPainel(rede(3), 3, 'grande')).toMatchObject({ colunas: 3, cabeEmUmaPagina: true });
  });
});

describe('Painel da apuração: a folha', () => {
  const html = renderToString(<ApuracaoPainel a={a} mesLabel="Novembro/2026" fora={['Lins e Guedes']} />).split('<!-- -->').join('');

  it('capa, um cartão por unidade com análise, e o bloco da rede', () => {
    for (const id of ['apuracao-painel', 'painel-capa', 'painel-rede', 'painel-mais-pontuou', 'painel-mais-perdeu']) expect(html).toContain(`data-testid="${id}"`);
    expect(html.match(/data-testid="painel-unidade"/g)).toHaveLength(3);
    expect(html.match(/data-testid="painel-analise"/g)).toHaveLength(3);
    expect(html.match(/data-testid="painel-desconto"/g)).toHaveLength(1);
    expect(html).toContain('Novembro/2026');
    expect(html).toContain('Onde a rede ganha e perde pontos');
    expect(html).toContain('FORA DESTE RELATÓRIO: Lins e Guedes');
    expect(html).toContain('+115 pts');
    expect(html).toContain('−39 pts');
    expect(html).toContain('@page { size: A4 landscape; margin: 6mm; }');
    expect(html).toContain('data-uma-pagina="sim"');
    expect(html).toContain('data-tamanho="grande"');
  });

  it('a página abre o painel com os mesmos filtros, deixa recolher ali e imprime', () => {
    const pagina = readFileSync('src/app/(app)/modulos/metas/page.tsx', 'utf8');
    expect(pagina).toContain("if (searchParams.formato === 'painel')");
    expect(pagina).toContain('data-testid="painel-em-uma-pagina"');
    expect(pagina).toContain("q({ formato: 'painel', folha, imprimir: '1' })");
    expect(pagina).toContain('data-testid="folha-grande"');
    expect(pagina).toContain("q({ formato: 'painel', folha: 'uma' })");
    const bloco = pagina.slice(pagina.indexOf("if (searchParams.formato === 'painel')"), pagina.indexOf('data-testid="pdf-da-apuracao"'));
    expect(bloco).toContain('<RecolherNaApuracao');
    expect(bloco).toContain('<ApuracaoPainel');
    /* Abrir o painel de um mês salvo sem escolhas na URL cai no salvo SEM perder o formato. */
    expect(pagina).toContain("formato: searchParams.formato === 'painel' ? 'painel' : ''");
    /* O painel não calcula nota: só lê a apuração. */
    const lib = readFileSync('src/lib/metas/apuracao-painel.ts', 'utf8');
    expect(lib).not.toMatch(/prisma|montarApuracao|pontuar\(/);
  });

  it.runIf(!!process.env.PROVA_DO_PAINEL)('prova: grava o HTML para conferir no navegador', () => {
    const nomes = ['Centro de Serviços', 'Comercial Betim', 'Dom Bosco', 'Lins e Guedes', 'Moreira', 'Jardim Teresópolis', 'Juatuba', 'Nova União', 'Vivendas', 'Produtos', 'Igarapé', 'Contagem'];
    const n = Number(process.env.PROVA_DO_PAINEL) || 9;
    const seis = (i: number): ComponenteDaMeta[] => [
      { key: 'TASKS', name: 'Checklists do dia', weight: 50, done: 30 + (i * 13) % 65, missed: 70 - (i * 13) % 65, status: 'ATIVO' },
      { key: 'WASTE', name: 'Desperdício diário (cobertura)', weight: 10, done: (i * 7) % 31, missed: 30 - (i * 7) % 31, status: 'ATIVO' },
      { key: 'COMMANDS', name: 'Comandas (cobertura)', weight: 10, done: (i * 11) % 31, missed: 30 - (i * 11) % 31, status: 'ATIVO' },
      { key: 'COMMUNICATION', name: 'Comunicados', weight: 10, done: 4 + (i % 6), missed: 6 - (i % 6), status: 'ATIVO' },
      { key: 'SCHEDULE', name: 'Escala (cobertura)', weight: 5, done: (i * 5) % 31, missed: 30 - (i * 5) % 31, status: 'ATIVO' },
      { key: 'CASH', name: 'Cofre (cobertura)', weight: 5, done: (i * 3) % 31, missed: 30 - (i * 3) % 31, status: 'ATIVO' },
    ];
    const us = nomes.slice(0, n).map((nome, i) => metaDaUnidade(`p${i}`, nome, seis(i + 1), i % 2 ? semFolga : []));
    const gs = us.flatMap((m, i) => Array.from({ length: 3 + (i % 2) }, (_, k) => gerente(`pg${i}-${k}`, ['Cristina Aparecida', 'Marcelo Teles', 'Rodinei José Alves', 'Michelli Cristina'][k], m.unitId, m)));
    const ap = montarApuracao(us, gs, { base: 'UNIDADE', modo: 'DESLIGADA' });
    const corpo = renderToString(<ApuracaoPainel a={ap} mesLabel="Novembro/2026" tamanho={process.env.PROVA_TAMANHO === 'uma' ? 'uma-pagina' : 'grande'} fora={n < 12 ? nomes.slice(n) : []} />);
    const raiz = ':root{--sgo-ink-900:rgb(26 22 20);--sgo-ink-700:rgb(71 64 60);--sgo-ink-500:rgb(82 76 70);--sgo-line:rgb(232 227 223);--sgo-surface:rgb(255 255 255);--sgo-sunken:rgb(237 233 230);--sgo-brand:rgb(124 26 43);--sgo-on-brand:rgb(255 255 255);--sgo-success:rgb(10 88 50);--sgo-warning:rgb(140 90 0);--sgo-danger:rgb(160 30 30)}*{box-sizing:border-box}body{margin:0;font-family:Inter,Segoe UI,Arial,sans-serif}';
    writeFileSync(`${process.env.PROVA_DIR}/painel-${n}.html`, `<!doctype html><html><head><meta charset="utf-8"><style>${raiz}</style></head><body>${corpo}</body></html>`);
  });
});
