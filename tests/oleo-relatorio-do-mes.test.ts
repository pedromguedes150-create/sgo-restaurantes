import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { lerPeriodo, nomeDoPdfDoPeriodo, queryDoPeriodo, rotuloDoPeriodo, coletoresDoMes, filtrarColetas, intervaloDoMes, lerMes, mesPorExtenso, mesesParaEscolher, nomeDoPdfDoMes, resumoDoMes, type ColetaDoMes } from '@/lib/oil/relatorio';
import { gerarPdfDoMesDeOleo, precoPorLitro, reaisPdf } from '@/lib/oil/relatorio-pdf';

/**
 * RELATÓRIO DO MÊS da coleta de óleo (v1.259.0 — pedido do Daniel, 29/12/2026):
 * tudo o que foi lançado no mês, em litros e em valor, e o PDF que vai para
 * quem faz a coleta. A tela e o PDF leem a MESMA conta.
 */
let n = 0;
const coleta = (p: Partial<ColetaDoMes>): ColetaDoMes => ({
  id: `c${n += 1}`, date: '2026-12-10', unitId: 'u1', unit: 'COMERCIAL LINS & GUEDES LTDA (NOVA UNIÃO)',
  collector: 'Coletora Verde', liters: 100, price: 2.7, total: 270, method: 'PIX', by: 'Gerente', ...p,
});

function textoDoPdf(bytes: Uint8Array): { text: string; paginas: string[] } {
  const cru = Buffer.from(bytes).toString('latin1');
  expect(cru.startsWith('%PDF-1.4')).toBe(true);
  expect(cru.trimEnd().endsWith('%%EOF')).toBe(true);
  const xref = Number(cru.match(/startxref\n(\d+)\n%%EOF/)![1]);
  expect(cru.slice(xref, xref + 5)).toBe('xref\n');
  const tabela = cru.slice(xref);
  const entradas = [...tabela.matchAll(/(\d{10}) (\d{5}) ([nf]) \n/g)];
  entradas.slice(1).forEach((e, i) => expect(cru.slice(Number(e[1])).startsWith(`${i + 1} 0 obj\n`)).toBe(true));
  const paginas = [...cru.matchAll(/<< \/Length (\d+) >>\nstream\n([\s\S]*?)\nendstream/g)].map((m) => {
    expect(m[2].length).toBe(Number(m[1]));
    return [...m[2].matchAll(/\((.*)\) Tj ET/g)].map((t) => t[1].replace(/\\([()\\])/g, '$1')).join('\n');
  });
  expect(Number(cru.match(/\/Type \/Pages \/Count (\d+)/)![1])).toBe(paginas.length);
  return { text: paginas.join('\n'), paginas };
}

describe('coleta de óleo — o mês', () => {
  it('o mês da URL: inválido ou futuro cai no mês de hoje', () => {
    expect(lerMes('2026-11', '2026-12-29')).toBe('2026-11');
    expect(lerMes('2027-01', '2026-12-29')).toBe('2026-12');
    expect(lerMes('2026-13', '2026-12-29')).toBe('2026-12');
    expect(lerMes(undefined, '2026-12-29')).toBe('2026-12');
  });

  it('o intervalo vai do dia 1 ao último dia, inclusive em fevereiro', () => {
    expect(intervaloDoMes('2026-12')).toEqual({ de: '2026-12-01', ate: '2026-12-31' });
    expect(intervaloDoMes('2026-02')).toEqual({ de: '2026-02-01', ate: '2026-02-28' });
    expect(intervaloDoMes('2028-02').ate).toBe('2028-02-29');
  });

  it('o seletor oferece 12 meses, do atual para trás, atravessando o ano', () => {
    const ms = mesesParaEscolher('2026-02-10');
    expect(ms).toHaveLength(12);
    expect(ms[0]).toEqual({ value: '2026-02', label: 'Fevereiro/2026' });
    expect(ms[2].value).toBe('2025-12');
    expect(mesPorExtenso('2026-03')).toBe('Março/2026');
  });
});

describe('coleta de óleo — período escolhido (v1.260.0)', () => {
  const hoje = '2026-12-29';

  it('"de" e "até" na URL ligam o intervalo; sem eles vale o mês', () => {
    expect(lerPeriodo({ de: '2026-10-15', ate: '2026-12-29' }, hoje)).toEqual({ de: '2026-10-15', ate: '2026-12-29', mes: null });
    expect(lerPeriodo({ mes: '2026-10' }, hoje)).toEqual({ de: '2026-10-01', ate: '2026-10-31', mes: '2026-10' });
    expect(lerPeriodo({}, hoje).mes).toBe('2026-12');
  });

  it('o intervalo vence o mês quando os dois vêm', () => {
    expect(lerPeriodo({ mes: '2026-11', de: '2026-10-15', ate: '2026-11-10' }, hoje).mes).toBeNull();
  });

  it('sem "até", ou com "até" antes do início, vai até hoje', () => {
    expect(lerPeriodo({ de: '2026-10-15' }, hoje).ate).toBe(hoje);
    expect(lerPeriodo({ de: '2026-10-15', ate: '2026-10-01' }, hoje).ate).toBe(hoje);
  });

  it('data inválida, inexistente ou início no futuro caem no mês', () => {
    expect(lerPeriodo({ de: '15/10/2026' }, hoje).mes).toBe('2026-12');
    expect(lerPeriodo({ de: '2026-02-30' }, hoje).mes).toBe('2026-12');
    expect(lerPeriodo({ de: '2027-01-05' }, hoje).mes).toBe('2026-12');
  });

  it('rótulo, URL e nome do arquivo acompanham o período', () => {
    const p = lerPeriodo({ de: '2026-10-15', ate: '2026-12-29' }, hoje);
    expect(rotuloDoPeriodo(p)).toBe('15/10/2026 a 29/12/2026');
    expect(queryDoPeriodo(p)).toEqual({ de: '2026-10-15', ate: '2026-12-29' });
    expect(nomeDoPdfDoPeriodo(p)).toBe('Coleta_de_Oleo_2026-10-15_a_2026-12-29.pdf');
    const m = lerPeriodo({ mes: '2026-10' }, hoje);
    expect(rotuloDoPeriodo(m)).toBe('Outubro/2026');
    expect(queryDoPeriodo(m)).toEqual({ mes: '2026-10' });
    expect(nomeDoPdfDoPeriodo(m)).toBe('Coleta_de_Oleo_10_2026.pdf');
  });

  it('o PDF do intervalo fala em período, não em mês', () => {
    const p = lerPeriodo({ de: '2026-10-15', ate: '2026-12-29' }, hoje);
    const xs = [coleta({ date: '2026-10-20' }), coleta({ date: '2026-12-05' })];
    const { text } = textoDoPdf(gerarPdfDoMesDeOleo({ periodo: p, resumo: resumoDoMes(xs) }));
    expect(text).toContain('Período: 15/10/2026 a 29/12/2026');
    expect(text).toContain('Coletas do período');
    expect(text).toContain('TOTAL DO PERÍODO');
    expect(text).toContain('20/10/2026');
    expect(text).not.toContain('Relatório do mês');
  });
});

describe('coleta de óleo — resumo do mês', () => {
  const xs = [
    coleta({ date: '2026-12-15', liters: 100, total: 270 }),
    coleta({ date: '2026-12-03', liters: 50.5, total: 136.35 }),
    coleta({ date: '2026-12-03', unitId: 'u2', unit: 'COMERCIAL LINS & GUEDES LTDA (KM13)', liters: 200, price: 2.75, total: 550, method: '' }),
    coleta({ date: '2026-12-20', unitId: 'u2', unit: 'COMERCIAL LINS & GUEDES LTDA (KM13)', collector: '', liters: 40, price: 0, total: 0 }),
  ];
  const r = resumoDoMes(xs);

  it('soma litros e valor do mês sem perder centavo', () => {
    expect(r.coletas).toBe(4);
    expect(r.litros).toBe(390.5);
    expect(r.valor).toBe(956.35);
  });

  it('o preço médio é valor ÷ litros das coletas COM valor (a sem preço não puxa a média)', () => {
    expect(r.semValor).toBe(1);
    expect(r.precoMedio).toBeCloseTo(956.35 / 350.5, 6);
  });

  it('por unidade: coletas, litros e valor de cada uma, a de mais litros primeiro', () => {
    expect(r.porUnidade.map((u) => [u.key, u.coletas, u.litros, u.valor])).toEqual([['u2', 2, 240, 550], ['u1', 2, 150.5, 406.35]]);
    expect(r.porUnidade.reduce((s, u) => s + u.litros, 0)).toBe(r.litros);
  });

  it('coletora e forma de recebimento em branco aparecem como "Não informado"', () => {
    expect(r.porColetor.map((c) => c.name)).toEqual(['Coletora Verde', 'Não informado']);
    expect(r.porForma.find((f) => f.name === 'Não informado')?.coletas).toBe(1);
    expect(coletoresDoMes(xs)).toEqual(['Coletora Verde', 'Não informado']);
  });

  it('as linhas saem da mais antiga para a mais nova', () => {
    expect(r.linhas.map((c) => c.date)).toEqual(['2026-12-03', '2026-12-03', '2026-12-15', '2026-12-20']);
  });

  it('filtra por unidade e por coletora, e os dois juntos', () => {
    expect(filtrarColetas(xs, { unitId: 'u2' })).toHaveLength(2);
    expect(filtrarColetas(xs, { coletor: 'Não informado' })).toHaveLength(1);
    expect(filtrarColetas(xs, { unitId: 'u1', coletor: 'Não informado' })).toHaveLength(0);
    expect(filtrarColetas(xs, {})).toHaveLength(4);
  });

  it('mês sem coleta é zero, sem dividir por zero', () => {
    expect(resumoDoMes([])).toMatchObject({ coletas: 0, litros: 0, valor: 0, precoMedio: 0, porUnidade: [], linhas: [] });
  });
});

describe('coleta de óleo — PDF do mês', () => {
  const xs = [
    coleta({ date: '2026-12-03', liters: 50.5, total: 136.35 }),
    coleta({ date: '2026-12-15', unitId: 'u2', unit: 'COMERCIAL LINS & GUEDES LTDA (KM13)', liters: 200, price: 2.7069, total: 541.38, method: 'Crédito em conta' }),
  ];

  it('formata valor e preço por litro', () => {
    expect(reaisPdf(1234.5)).toBe('R$ 1.234,50');
    expect(precoPorLitro(2.7)).toBe('R$ 2,70');
    expect(precoPorLitro(2.7069)).toBe('R$ 2,7069');
    expect(precoPorLitro(0)).toBe('-');
    expect(nomeDoPdfDoMes('2026-12')).toBe('Coleta_de_Oleo_12_2026.pdf');
  });

  it('traz o mês, os quatro números, o resumo por unidade e cada coleta com o total', () => {
    const { text, paginas } = textoDoPdf(gerarPdfDoMesDeOleo({ ym: '2026-12', resumo: resumoDoMes(xs), geradoEm: new Date('2026-12-29T15:00:00Z') }));
    expect(paginas).toHaveLength(1);
    expect(text).toContain('Coleta de Óleo Usado');
    expect(text).toContain('Relatório do mês: Dezembro/2026');
    expect(text).toContain('Todas as coletoras');
    expect(text).toContain('250,5 L');
    expect(text).toContain('R$ 677,73');
    expect(text).toContain('Resumo por unidade');
    expect(text).toContain('COMERCIAL LINS & GUEDES LTDA (KM13)');
    expect(text).toContain('Coletas do mês');
    expect(text).toContain('03/12/2026');
    expect(text).toContain('Nova União');
    expect(text).toContain('R$ 2,7069');
    expect(text).toContain('TOTAL DO MÊS');
    expect(text).toContain('2 coleta(s)');
    expect(text).toContain('gerado em 29/12/2026');
    expect(text).toContain('Página 1 de 1');
  });

  it('filtrado por coletora, o nome vai no título e a coluna dela sai da tabela', () => {
    const { text } = textoDoPdf(gerarPdfDoMesDeOleo({ ym: '2026-12', resumo: resumoDoMes(xs), coletor: 'Coletora Verde', unidade: xs[0].unit }));
    expect(text).toContain('Coletora: Coletora Verde');
    expect(text).toContain('Unidade: Nova União');
    expect(text.split('\n').filter((l) => l === 'Coletora')).toHaveLength(0);
  });

  it('mês cheio quebra em páginas, repete o cabeçalho da tabela e não perde coleta', () => {
    const muitas = Array.from({ length: 120 }, (_, i) => coleta({ date: `2026-12-${String((i % 28) + 1).padStart(2, '0')}`, liters: 10 + i, total: (10 + i) * 2.7 }));
    const r = resumoDoMes(muitas);
    const { text, paginas } = textoDoPdf(gerarPdfDoMesDeOleo({ ym: '2026-12', resumo: r }));
    expect(paginas.length).toBeGreaterThan(2);
    expect(text.split('\n').filter((l) => /^\d{2}\/12\/2026$/.test(l))).toHaveLength(120);
    paginas.slice(1, -1).forEach((p) => expect(p).toContain('R$ por litro'));
    /* v1.260.1 — o PDF não leva a forma de recebimento. */
    expect(text).not.toContain('Recebimento');
    expect(text).not.toContain('PIX');
    expect(paginas[paginas.length - 1]).toContain('120 coleta(s)');
    expect(text).toContain(`Página ${paginas.length} de ${paginas.length}`);
  });

  it('mês sem coleta gera a folha dizendo isso', () => {
    const { text } = textoDoPdf(gerarPdfDoMesDeOleo({ ym: '2026-12', resumo: resumoDoMes([]) }));
    expect(text).toContain('Nenhuma coleta lançada neste mês.');
  });

  it('a rota exige ver a Coleta de Óleo e usa os filtros da tela; a tela tem o botão', () => {
    const rota = readFileSync('src/app/api/oil/relatorio/route.ts', 'utf8');
    expect(rota).toContain('guardaDaRota(user.role, req)');
    expect(readFileSync('src/lib/permissions/guarda-rota-api.ts', 'utf8')).toContain("'/api/oil/relatorio': { modulo: 'OIL', exigir: 'ver' }");
    expect(rota).toContain('getColetasDoPeriodo(user, periodo.de, periodo.ate)');
    expect(rota).toContain('filtrarColetas(doMes, { unitId, coletor })');
    const tela = readFileSync('src/components/oil/resumo-do-mes.tsx', 'utf8');
    expect(tela).toContain('data-testid="pdf-do-mes"');
    expect(tela).toContain('/api/oil/relatorio?');
  });
});
