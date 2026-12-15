import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { renderToString } from 'react-dom/server';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {}, push: () => {} }), usePathname: () => '/x', useSearchParams: () => new URLSearchParams() }));

import {
  RECEITA_PADRAO, calcularReceita, diferencasDaReceita, formatarFator, formatarPeso, formatarQuantidade, lerReceita, parametrosDaFormulacao,
  pesoDaBigaPadrao, quantidadeDeBolas, rendimentoEmUso, rendimentoTeorico, validarPedido, type ReceitaDeMassa,
} from '@/lib/pizzas/receita-massa';
import { gerarPdfDaReceita, nomeDoArquivoDaReceita } from '@/lib/pizzas/receita-pdf';
import { CalculadoraDeMassa } from '@/components/pizzas/calculadora-massa';
import { ReceitaDeMassaConfig } from '@/components/pizzas/receita-massa-config';

const limpo = (html: string) => html.replace(/<!--[\s\S]*?-->/g, '');
const q = (c: ReturnType<typeof calcularReceita>, chave: string) => [...c.biga, ...c.final].find((l) => l.chave === chave)!.quantidade;

describe('Calculadora de Produção de Massa (v1.252.0)', () => {
  it('a receita padrão é a do pedido: 10 kg de farinha, biga 35% a 45%, hidratação 52% com água + cerveja', () => {
    expect(parametrosDaFormulacao(RECEITA_PADRAO)).toEqual({ farinhaTotalG: 10000, bigaPct: 35, hidratacaoDaBigaPct: 45, hidratacaoTotalPct: 52 });
    expect(pesoDaBigaPadrao(RECEITA_PADRAO)).toBe(5078);
  });

  it('rendimento teórico: 15.713 g sem malte e 15.738 g com — a biga entra UMA vez', () => {
    expect(rendimentoTeorico(RECEITA_PADRAO, false)).toBe(15713);
    expect(rendimentoTeorico(RECEITA_PADRAO, true)).toBe(15738);
  });

  it('o peso sai dos dois tamanhos (380 g e 200 g), não da contagem de bolas', () => {
    const c = calcularReceita(RECEITA_PADRAO, { grandes: 30, brotinhos: 20, malte: false });
    expect(c.pesoTotalG).toBe(30 * 380 + 20 * 200); // 15.400 g
    expect(c.bolas).toBe(50);
    expect(c.fator).toBeCloseTo(15400 / 15713, 10);
    // 50 bolas só de brotinho pedem MENOS massa que 50 só de grande.
    expect(calcularReceita(RECEITA_PADRAO, { grandes: 0, brotinhos: 50, malte: false }).pesoTotalG).toBeLessThan(calcularReceita(RECEITA_PADRAO, { grandes: 50, brotinhos: 0, malte: false }).pesoTotalG);
  });

  it('pedir exatamente uma receita devolve a receita original (fator 1), biga e massa final com o MESMO fator', () => {
    // 15.713 g não fecha em bolas inteiras: usa-se o rendimento real para montar o caso exato.
    const r: ReceitaDeMassa = { ...RECEITA_PADRAO, rendimentoRealG: 15400 };
    const c = calcularReceita(r, { grandes: 30, brotinhos: 20, malte: false });
    expect(c.fator).toBe(1);
    expect(q(c, 'biga_farinha')).toBe(3500);
    expect(q(c, 'biga_agua')).toBe(1575);
    expect(q(c, 'final_farinha')).toBe(6500);
    expect(q(c, 'final_cerveja')).toBe(400);
    expect(c.pesoDaBigaG).toBe(5078);
    expect(c.farinhaTotalG).toBe(10000);
    expect(c.rendimentoOrigem).toBe('REAL');
  });

  it('as proporções não mudam com o volume: dobrar o pedido dobra cada ingrediente', () => {
    const a = calcularReceita(RECEITA_PADRAO, { grandes: 10, brotinhos: 5, malte: true });
    const b = calcularReceita(RECEITA_PADRAO, { grandes: 20, brotinhos: 10, malte: true });
    for (const l of [...a.biga, ...a.final]) expect(q(b, l.chave)).toBeCloseTo(l.quantidade * 2, 8);
    // A soma do que entra na masseira (biga + ingredientes novos) é o peso pedido.
    expect(a.pesoDaBigaG + a.final.reduce((s, l) => s + l.quantidade, 0)).toBeCloseTo(a.pesoTotalG, 6);
  });

  it('malte: fora por padrão; marcado, entra com a quantidade proporcional e muda o rendimento', () => {
    const sem = calcularReceita(RECEITA_PADRAO, { grandes: 40, brotinhos: 0, malte: false });
    const com = calcularReceita(RECEITA_PADRAO, { grandes: 40, brotinhos: 0, malte: true });
    expect(sem.final.some((l) => l.tipo === 'malte')).toBe(false);
    expect(sem.resumo.some((l) => l.tipo === 'malte')).toBe(false);
    expect(q(com, 'final_malte')).toBeCloseTo(25 * (15200 / 15738), 8);
    expect(com.rendimentoG).toBe(15738);
  });

  it('rendimento real prevalece sobre o teórico (e o malte soma por cima dele)', () => {
    expect(rendimentoEmUso(RECEITA_PADRAO, false)).toEqual({ gramas: 15713, origem: 'TEORICO' });
    const r = { ...RECEITA_PADRAO, rendimentoRealG: 15500 };
    expect(rendimentoEmUso(r, false)).toEqual({ gramas: 15500, origem: 'REAL' });
    expect(rendimentoEmUso(r, true)).toEqual({ gramas: 15525, origem: 'REAL' });
  });

  it('resumo dos insumos: farinhas com o nome da receita, água e fermento somados entre as etapas', () => {
    const c = calcularReceita({ ...RECEITA_PADRAO, rendimentoRealG: 15400 }, { grandes: 30, brotinhos: 20, malte: false });
    const r = Object.fromEntries(c.resumo.map((l) => [l.nome, l.quantidade]));
    expect(r['Farinha de trigo']).toBe(3500);
    expect(r['Farinha Graziella']).toBe(6500);
    expect(r['Água']).toBe(1575 + 3225);
    expect(r['Fermento biológico seco']).toBe(13);
    expect(r['Cerveja Stella Pilsen']).toBe(400);
  });

  it('validações: negativo, fração e texto são recusados; zero bolas não calcula', () => {
    expect(quantidadeDeBolas('12')).toBe(12);
    expect(quantidadeDeBolas('')).toBe(0);
    expect(quantidadeDeBolas('-3')).toBeNull();
    expect(quantidadeDeBolas('2,5')).toBeNull();
    expect(quantidadeDeBolas(2.5)).toBeNull();
    expect(quantidadeDeBolas('abc')).toBeNull();
    expect(validarPedido({ grandes: '0', brotinhos: '' })).toEqual({ ok: false, reason: 'ZERO' });
    expect(validarPedido({ grandes: '1.5', brotinhos: '2' })).toEqual({ ok: false, reason: 'QUANTIDADE' });
    expect(validarPedido({ grandes: '10', brotinhos: '4' })).toEqual({ ok: true, grandes: 10, brotinhos: 4 });
  });

  it('unidades: kg/g, L/ml, fermento com até duas casas; o arredondamento é só na apresentação', () => {
    expect(formatarQuantidade({ quantidade: 3500, unidade: 'g', tipo: 'farinha' })).toBe('3 kg 500 g');
    expect(formatarQuantidade({ quantidade: 850.4, unidade: 'g', tipo: 'sal' })).toBe('850 g');
    expect(formatarQuantidade({ quantidade: 1575, unidade: 'ml', tipo: 'agua' })).toBe('1 L 575 ml');
    expect(formatarQuantidade({ quantidade: 2000, unidade: 'ml', tipo: 'agua' })).toBe('2 L');
    expect(formatarQuantidade({ quantidade: 400, unidade: 'ml', tipo: 'cerveja' })).toBe('400 ml');
    expect(formatarQuantidade({ quantidade: 2.9403, unidade: 'g', tipo: 'fermento' })).toBe('2,94 g');
    expect(formatarQuantidade({ quantidade: 10, unidade: 'g', tipo: 'fermento' })).toBe('10 g');
    expect(formatarQuantidade({ quantidade: 24.14, unidade: 'g', tipo: 'malte' })).toBe('24,1 g');
    expect(formatarPeso(15400)).toBe('15 kg 400 g');
    expect(formatarFator(0.98008)).toBe('× 0,98');
  });

  it('receita do Administrador: só as quantidades mudam; fora do esperado é recusada; a diferença sai em frases', () => {
    expect(lerReceita(RECEITA_PADRAO)).toEqual(RECEITA_PADRAO);
    const nova = lerReceita({ ...RECEITA_PADRAO, rendimentoRealG: 15480, final: RECEITA_PADRAO.final.map((i) => (i.chave === 'final_sal' ? { chave: i.chave, quantidade: 260, nome: 'Açúcar' } : i)) })!;
    expect(nova.final.find((i) => i.chave === 'final_sal')).toMatchObject({ nome: 'Sal', quantidade: 260, unidade: 'g' }); // o nome não muda
    expect(diferencasDaReceita(RECEITA_PADRAO, nova)).toEqual(['Massa final · Sal: 250 → 260 g', 'Rendimento real: não aferido → 15.480 g']);
    expect(lerReceita({ ...RECEITA_PADRAO, pesoGrandeG: 0 })).toBeNull();
    expect(lerReceita({ ...RECEITA_PADRAO, biga: RECEITA_PADRAO.biga.slice(1) })).toBeNull();
    expect(lerReceita({ ...RECEITA_PADRAO, rendimentoRealG: -5 })).toBeNull();
    expect(lerReceita({ ...RECEITA_PADRAO, ordemDeMistura: [] })).toBeNull();
    expect(lerReceita(null)).toBeNull();
  });

  it('PDF: um arquivo de verdade, com as três seções, a ordem de mistura e o aviso do rendimento', () => {
    const calculo = calcularReceita(RECEITA_PADRAO, { grandes: 30, brotinhos: 20, malte: true });
    const pdf = gerarPdfDaReceita({ unidade: 'Jardim Teresópolis', responsavel: 'João', data: '2026-12-15', versao: 1, receita: RECEITA_PADRAO, calculo });
    /* O conteúdo não é comprimido e é Latin-1: o arquivo se lê como texto. */
    const text = Buffer.from(pdf).toString('latin1');
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true);
    // Cada entrada da tabela de referências aponta para o início do objeto certo.
    const xref = Number(/startxref\n(\d+)/.exec(text)![1]);
    const entradas = text.slice(xref).split('\n').slice(3).filter((l) => / n $/.test(l)).map((l) => Number(l.slice(0, 10)));
    expect(entradas.length).toBeGreaterThanOrEqual(7);
    entradas.forEach((pos, i) => expect(text.slice(pos, pos + `${i + 1} 0 obj`.length)).toBe(`${i + 1} 0 obj`));
    for (const t of ['Preparação da biga', 'Preparação da massa final', 'Resumo geral dos insumos', 'Ordem de mistura', 'Farinha Graziella', 'Cerveja Stella Pilsen', 'Malte', 'rendimento TEÓRICO', 'João', '15/12/2026', '15 kg 400 g']) expect(text).toContain(t);
    expect(nomeDoArquivoDaReceita('2026-12-15')).toBe('Receita_Massa_15-12-2026.pdf');
  });

  it('tela do link: pede só responsável, data, bolas e malte (desmarcado); não há campo de ingrediente', () => {
    const html = limpo(renderToString(<CalculadoraDeMassa token={'t'.repeat(48)} hoje="2026-12-15" dataMin="2026-12-08" dataMax="2026-12-22" versao={1} receita={RECEITA_PADRAO} ultimas={[{ id: 'a', responsavel: 'João', data: '2026-12-14', grandes: 30, brotinhos: 20, pesoTotalG: 15400 }]} />));
    expect(html).toContain('Nome do responsável');
    expect(html).toContain('Bolas de pizza grande — 380 g');
    expect(html).toContain('Bolas de pizza brotinho — 200 g');
    expect(html).toContain('Utilizar malte?');
    expect(html).not.toMatch(/data-testid="campo-malte"[^>]*checked/);
    expect(html).toContain('data-testid="calcular"');
    expect(html).toContain('data-testid="limpar"');
    expect(html).not.toContain('data-testid="receita-calculada"'); // só depois de calcular
    expect(html).not.toContain('Farinha Graziella');
    expect(html).toContain('14/12/2026 · João');
  });

  it('receita calculada na tela: cartões do resumo, as três seções, a ordem de mistura e o aviso de rendimento teórico', () => {
    const html = limpo(renderToString(<CalculadoraDeMassa token={'t'.repeat(48)} hoje="2026-12-15" dataMin="2026-12-08" dataMax="2026-12-22" versao={1} receita={RECEITA_PADRAO} ultimas={[]} inicial={{ responsavel: 'João', grandes: 30, brotinhos: 20, malte: true }} />));
    for (const id of ['resumo-da-producao', 'secao-biga', 'secao-final', 'secao-resumo', 'secao-mistura', 'orientacao-malte', 'imprimir', 'baixar-pdf', 'registrar']) expect(html).toContain(`data-testid="${id}"`);
    expect(html).toContain('data-origem="TEORICO"');
    expect(html).toContain('15 kg 400 g'); // 30 × 380 + 20 × 200
    expect(html).toContain('Biga preparada (toda a da etapa 1)');
    expect(html).toContain('Colocar a biga na masseira.');
    expect(html).toContain('Adicionar o óleo por último.');
    expect(html).toContain('grandes=30&amp;brotinhos=20&amp;malte=1');
    expect(html).toContain('hidratação total 52%');
  });

  it('painel: a receita mostra qual rendimento vale; só quem pode vê o botão de alterar', () => {
    const admin = limpo(renderToString(<ReceitaDeMassaConfig versao={1} receita={RECEITA_PADRAO} versoes={[]} podeEditar />));
    expect(admin).toContain('Rendimento em uso: TEÓRICO (15 kg 713 g sem malte)');
    expect(admin).toContain('data-testid="editar-receita"');
    expect(admin).toContain('Farinha Graziella');
    const gerente = limpo(renderToString(<ReceitaDeMassaConfig versao={2} receita={{ ...RECEITA_PADRAO, rendimentoRealG: 15480 }} versoes={[{ versao: 2, mudancas: ['Rendimento real: não aferido → 15.480 g'], motivo: 'Pesagem de 10/12', por: 'Admin', em: '2026-12-10T12:00:00Z' }]} podeEditar={false} />));
    expect(gerente).toContain('Rendimento em uso: REAL aferido (15 kg 480 g sem malte)');
    expect(gerente).not.toContain('data-testid="editar-receita"');
    expect(gerente).toContain('Pesagem de 10/12');
  });

  it('fonte: o link só calcula e registra; a receita só muda pela rota de gestão, com ADMIN/CEO na lib; o registro refaz a conta', () => {
    const publica = readFileSync('src/app/api/pizzas/producao/route.ts', 'utf8');
    expect(publica).not.toContain('salvarReceita');
    expect(publica).toContain('unidadeDaCalculadora');
    const gestao = readFileSync('src/app/api/pizzas/producao/gestao/route.ts', 'utf8');
    expect(gestao).toContain('guardaDaRota(user.role, req)');
    const lib = readFileSync('src/lib/pizzas/producao-massa.ts', 'utf8');
    expect(lib).toContain("PODE_ALTERAR_RECEITA = ['ADMIN', 'CEO']");
    expect(lib).toContain('if (!PODE_ALTERAR_RECEITA.includes(user.role))');
    expect(lib).toContain('calcularReceita(receita, {'); // o servidor recalcula; nada de insumo vindo do corpo
    expect(lib).toContain("randomBytes(24).toString('hex')");
    const tela = readFileSync('src/components/pizzas/calculadora-massa.tsx', 'utf8');
    expect(tela).not.toContain('/api/pizzas/producao/gestao');
  });
});
