import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { aplicarAjustes, type Apuracao } from '@/lib/metas/apuracao';
import { competenciaPorExtenso, folhaDeBonificacao, gerarPdfDaBonificacao, nomeDoArquivoDaBonificacao, reais } from '@/lib/metas/bonificacao-pdf';

/**
 * PDF DE BONIFICAÇÕES (v1.242.0 — pedido do Daniel, 04/12/2026): a folha do
 * pagamento só com Nome e Valor final, em ordem alfabética, com o total.
 */
const gerente = (userId: string, name: string, bonus: number | null) => ({
  userId, name, roleLabel: 'Gerente', unidades: [{ unitId: 'u1', unitName: 'UNIDADE SECRETA', notaUnidadePct: 77, notaIndividualPct: 88, notaPct: 88 }],
  notaUnidadePct: 77, notaIndividualPct: 88, notaPct: 88, diferenca: 11, maiorPerda: 'Desperdício', semHorario: false, bonus,
});
const apuracao = (gs: ReturnType<typeof gerente>[]) => ({
  valorCheio: 500, gerentes: gs, resumo: { bonusTotal: gs.reduce((s, g) => s + (g.bonus ?? 0), 0), bonusCheio: 500 * gs.length },
}) as unknown as Apuracao;

/**
 * Lê o arquivo de volta SEM biblioteca: confere a estrutura (cada posição da
 * tabela de referências aponta para o objeto certo; o tamanho declarado de cada
 * conteúdo é o real) e devolve o texto escrito, página a página.
 */
function textoDoPdf(bytes: Uint8Array): { text: string; numpages: number; paginas: string[] } {
  const cru = Buffer.from(bytes).toString('latin1');
  expect(cru.startsWith('%PDF-1.4')).toBe(true);
  expect(cru.trimEnd().endsWith('%%EOF')).toBe(true);
  const xref = Number(cru.match(/startxref\n(\d+)\n%%EOF/)![1]);
  expect(cru.slice(xref, xref + 5)).toBe('xref\n');
  const tabela = cru.slice(xref);
  const qtd = Number(tabela.match(/^xref\n0 (\d+)\n/)![1]);
  const entradas = [...tabela.matchAll(/(\d{10}) (\d{5}) ([nf]) \n/g)];
  expect(entradas).toHaveLength(qtd);
  entradas.slice(1).forEach((e, i) => expect(cru.slice(Number(e[1])).startsWith(`${i + 1} 0 obj\n`)).toBe(true));
  expect(tabela).toContain(`/Size ${qtd} /Root 1 0 R`);
  const paginas = [...cru.matchAll(/<< \/Length (\d+) >>\nstream\n([\s\S]*?)\nendstream/g)].map((m) => {
    expect(m[2].length).toBe(Number(m[1]));
    return [...m[2].matchAll(/\((.*)\) Tj ET/g)].map((t) => t[1].replace(/\\([()\\])/g, '$1')).join('\n');
  });
  expect(Number(cru.match(/\/Type \/Pages \/Count (\d+)/)![1])).toBe(paginas.length);
  expect(cru.match(/\/Type \/Page \//g)).toHaveLength(paginas.length);
  return { text: paginas.join('\n'), numpages: paginas.length, paginas };
}

describe('PDF de bonificações', () => {
  const a = apuracao([gerente('z', 'Zeca Lima', 440), gerente('a', 'Álvaro Souza', 385.5), gerente('m', 'Maria  José', 0), gerente('b', 'bruna Alves', 123.45)]);

  it('lista todos em ordem alfabética, mantém quem ficou com zero e soma o que está na folha', () => {
    const f = folhaDeBonificacao(a);
    expect(f.linhas.map((l) => l.name)).toEqual(['Álvaro Souza', 'bruna Alves', 'Maria José', 'Zeca Lima']);
    expect(f.linhas.find((l) => l.name === 'Maria José')!.valor).toBe(0);
    expect(f.total).toBe(948.95);
    expect(f.total).toBe(Math.round(f.linhas.reduce((s, l) => s + l.valor * 100, 0)) / 100);
  });

  it('com ajuste manual vale o valor ajustado, e o total acompanha', () => {
    const ajustada = aplicarAjustes(a, new Map([['z', 300]]));
    const f = folhaDeBonificacao(ajustada);
    expect(f.linhas.find((l) => l.name === 'Zeca Lima')!.valor).toBe(300);
    expect(f.total).toBe(808.95);
    expect(f.total).toBe(ajustada.resumo.bonusTotal);
  });

  it('nome do arquivo, competência e moeda', () => {
    expect(nomeDoArquivoDaBonificacao('2026-11')).toBe('Bonificacao_Gerentes_11_2026.pdf');
    expect(competenciaPorExtenso('2026-11')).toBe('Novembro/2026');
    expect(reais(1234567.5)).toBe('R$ 1.234.567,50');
    expect(reais(0)).toBe('R$ 0,00');
  });

  it('o arquivo é um PDF A4 bem formado só com nome, valor final e total', () => {
    const ajustada = aplicarAjustes(a, new Map([['z', 300]]));
    const bytes = gerarPdfDaBonificacao({ ym: '2026-11', folha: folhaDeBonificacao(ajustada), geradoEm: new Date('2026-12-04T15:00:00Z') });
    expect(Buffer.from(bytes).toString('latin1')).toContain('/MediaBox [0 0 595.28 841.89]');

    const { text, numpages } = textoDoPdf(bytes);
    expect(numpages).toBe(1);
    expect(text).toContain('Bonificação dos Gerentes');
    expect(text).toContain('Competência: Novembro/2026');
    expect(text).toContain('Valor da Bonificação');
    for (const nome of ['Álvaro Souza', 'bruna Alves', 'Maria José', 'Zeca Lima']) expect(text).toContain(nome);
    expect(text).toContain('R$ 300,00');
    expect(text).toContain('R$ 0,00');
    expect(text).toContain('Total geral a pagar');
    expect(text).toContain('R$ 808,95');
    /* O que NÃO pode aparecer: o valor do sistema substituído, nota, unidade, componente. */
    expect(text).not.toContain('440');
    expect(text).not.toContain('%');
    expect(text).not.toContain('UNIDADE SECRETA');
    expect(text).not.toContain('Desperdício');
    expect(text.indexOf('Álvaro')).toBeLessThan(text.indexOf('bruna'));
    expect(text.indexOf('Maria')).toBeLessThan(text.indexOf('Zeca'));
  });

  it('muitos gerentes: todos entram, em várias páginas, e o total fica na última', () => {
    const muitos = apuracao(Array.from({ length: 95 }, (_, i) => gerente(`g${i}`, `Gerente ${String(i + 1).padStart(3, '0')}`, 100 + i)));
    const folha = folhaDeBonificacao(muitos);
    const { text, numpages, paginas } = textoDoPdf(gerarPdfDaBonificacao({ ym: '2026-12', folha }));
    expect(numpages).toBeGreaterThan(1);
    for (let i = 1; i <= 95; i++) expect(text).toContain(`Gerente ${String(i).padStart(3, '0')}`);
    expect(text.match(/Total geral a pagar/g)).toHaveLength(1);
    expect(paginas[numpages - 1]).toContain('Total geral a pagar');
    expect(paginas[numpages - 1]).toContain(reais(folha.total));
    expect(paginas[1]).toContain('Valor da Bonificação');
    expect(text).toContain(`Página ${numpages} de ${numpages}`);
  });

  it('com a página cheia, o total vai para a página seguinte em vez de sair cortado', () => {
    for (const n of [27, 28, 29, 60, 61, 62]) {
      const folha = { linhas: Array.from({ length: n }, (_, i) => ({ name: `Pessoa ${i}`, valor: 1 })), total: n };
      const { paginas, text } = textoDoPdf(gerarPdfDaBonificacao({ ym: '2026-11', folha }));
      expect(text.match(/Pessoa \d+/g)).toHaveLength(n);
      expect(paginas[paginas.length - 1]).toContain('Total geral a pagar');
    }
  });

  it('parênteses, barra e caractere fora do alfabeto não quebram o arquivo; nome enorme é cortado', () => {
    const folha = { linhas: [{ name: 'João (Zé) \\ D’Ávila 😀', valor: 10 }, { name: 'N'.repeat(200), valor: 20 }], total: 30 };
    const { text } = textoDoPdf(gerarPdfDaBonificacao({ ym: '2026-11', folha }));
    expect(text).toContain("João (Zé) \\ D'Ávila");
    expect(text).toContain('...');
    expect(text).not.toContain('N'.repeat(120));
  });

  it('sem gerente nenhum ainda sai uma folha com total zero', () => {
    const { text } = textoDoPdf(gerarPdfDaBonificacao({ ym: '2026-11', folha: folhaDeBonificacao(apuracao([])) }));
    expect(text).toContain('Total geral a pagar');
    expect(text).toContain('R$ 0,00');
  });

  it('a rota usa o caminho da tela, a mesma porta e baixa como anexo; a página leva os parâmetros', () => {
    const rota = readFileSync('src/app/api/metas/apuracao/pdf/route.ts', 'utf8');
    expect(rota).toContain('guardaDaRota(user.role, req)');
    expect(rota).toContain("user.seesAllUnits || user.role === 'SUPERVISOR'");
    expect(rota).toContain("aplicarAjustes(calculada, lerAjustes(sp.get('aj')))");
    expect(rota).toContain("lerRecolhidos(sp.get('foraU'))");
    expect(rota).toContain('attachment; filename=');
    const guarda = readFileSync('src/lib/permissions/guarda-rota-api.ts', 'utf8');
    expect(guarda).toContain("'/api/metas/apuracao/pdf': { modulo: 'METAS', exigir: 'ver' }");
    const pagina = readFileSync('src/app/(app)/modulos/metas/page.tsx', 'utf8');
    expect(pagina).toContain('data-testid="pdf-de-bonificacoes"');
    expect(pagina).toContain('Baixar PDF de bonificações');
    expect(pagina).toMatch(/\/api\/metas\/apuracao\/pdf\?[^`]*foraU, foraG, aj/);
  });
});
