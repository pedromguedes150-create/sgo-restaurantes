import {
  formatarFator, formatarPeso, formatarQuantidade, parametrosDaFormulacao,
  type LinhaCalculada, type ReceitaCalculada, type ReceitaDeMassa,
} from '@/lib/pizzas/receita-massa';

/**
 * PDF da receita calculada — PURO, escrito à mão (PDF 1.4, Helvetica padrão,
 * WinAnsi), como o PDF de bonificações: nenhuma dependência nova. Uma coluna
 * de texto, quebra de página automática; o que não é Latin-1 vira "?".
 */

export interface DadosDoPdfDaReceita { unidade: string; responsavel: string; data: string; versao: number; receita: ReceitaDeMassa; calculo: ReceitaCalculada; geradoEm?: Date }

const LARGURA = 595.28; const ALTURA = 841.89; const MARGEM = 48; const BASE = 56;
const BORDO = '0.431 0.078 0.137'; const TINTA = '0.13 0.13 0.15'; const CINZA = '0.42 0.42 0.45'; const FAIXA = '0.957 0.953 0.949';

const latin1 = (s: string) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/[^\x20-\x7E\xA1-\xFF]/g, '?');
const literal = (s: string) => `(${latin1(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')})`;
const n2 = (n: number) => (Math.round(n * 100) / 100).toString();
const emBR = (iso: string) => iso.split('-').reverse().join('/');

/** Quebra por palavras num limite de caracteres (aproximação suficiente para texto corrido em corpo 10). */
function quebrar(texto: string, max: number): string[] {
  const linhas: string[] = []; let atual = '';
  for (const p of texto.split(/\s+/)) {
    if ((atual + ' ' + p).trim().length > max && atual) { linhas.push(atual); atual = p; } else atual = (atual + ' ' + p).trim();
  }
  if (atual) linhas.push(atual);
  return linhas;
}

export function nomeDoArquivoDaReceita(data: string): string {
  return `Receita_Massa_${emBR(data).replace(/\//g, '-')}.pdf`;
}

export function gerarPdfDaReceita(d: DadosDoPdfDaReceita): Uint8Array {
  const { calculo: c, receita: r } = d;
  const paginas: string[][] = [[]];
  let y = 0;
  const pag = () => paginas[paginas.length - 1];
  const ret = (x: number, yy: number, w: number, h: number, cor: string) => pag().push(`${cor} rg ${n2(x)} ${n2(ALTURA - yy - h)} ${n2(w)} ${n2(h)} re f`);
  const txt = (s: string, x: number, yy: number, corpo: number, negrito: boolean, cor: string) => pag().push(`BT /${negrito ? 'F2' : 'F1'} ${corpo} Tf ${cor} rg ${n2(x)} ${n2(ALTURA - yy)} Td ${literal(s)} Tj ET`);
  const espaco = (h: number) => { if (y + h > ALTURA - BASE) { paginas.push([]); y = MARGEM; } };
  const titulo = (s: string) => { espaco(40); y += 10; ret(MARGEM, y, LARGURA - 2 * MARGEM, 20, BORDO); txt(s, MARGEM + 8, y + 14, 11, true, '1 1 1'); y += 28; };
  const linha = (nome: string, valor: string, i: number) => { espaco(18); if (i % 2 === 1) ret(MARGEM, y - 3, LARGURA - 2 * MARGEM, 18, FAIXA); txt(nome, MARGEM + 8, y + 10, 10.5, false, TINTA); txt(valor, 360, y + 10, 10.5, true, TINTA); y += 18; };
  const paragrafo = (s: string, cor = TINTA) => { for (const l of quebrar(s, 96)) { espaco(14); txt(l, MARGEM + 8, y + 9, 9.5, false, cor); y += 14; } };
  const ingredientes = (xs: LinhaCalculada[], extra: [string, string][] = []) => { xs.forEach((l, i) => linha(l.nome, formatarQuantidade(l), i)); extra.forEach(([a, b], i) => linha(a, b, xs.length + i)); };

  ret(0, 0, LARGURA, 92, BORDO);
  txt('Beija Flor · Calculadora de Produção de Massa', MARGEM, 34, 10, false, '1 1 1');
  txt('Receita de massa de pizza', MARGEM, 58, 19, true, '1 1 1');
  txt(`${d.unidade} · Produção de ${emBR(d.data)} · Responsável: ${d.responsavel || '-'}`, MARGEM, 78, 10, false, '1 1 1');
  y = 104;

  titulo('Resumo da produção');
  ingredientes([], [
    [`Bolas grandes (${c.pesoGrandeG} g)`, String(c.grandes)],
    [`Bolas brotinho (${c.pesoBrotinhoG} g)`, String(c.brotinhos)],
    ['Total de bolas', String(c.bolas)],
    ['Peso total de massa', formatarPeso(c.pesoTotalG)],
    ['Farinha total', formatarPeso(c.farinhaTotalG)],
    ['Fator de multiplicação', formatarFator(c.fator)],
    ['Peso estimado da biga', formatarPeso(c.pesoDaBigaG)],
    ['Malte', c.malte ? 'Sim' : 'Não'],
  ]);
  y += 4;
  paragrafo(c.rendimentoOrigem === 'REAL'
    ? `Cálculo pelo rendimento REAL aferido da receita padrão (${formatarPeso(c.rendimentoG)}).`
    : `Cálculo pelo rendimento TEÓRICO da receita padrão (${formatarPeso(c.rendimentoG)}): estimativa nominal, ainda sem a pesagem real da massa.`, CINZA);

  titulo('1. Preparação da biga');
  ingredientes(c.biga, [['Peso estimado da biga', formatarPeso(c.pesoDaBigaG)], ['Fermentação', `cerca de ${r.fermentacaoHoras} h a ${r.fermentacaoTempC} °C`]]);
  y += 4;
  r.preparoDaBiga.forEach((p, i) => paragrafo(`${i + 1}. ${p}`));

  titulo('2. Preparação da massa final');
  ingredientes([{ chave: 'biga', nome: 'Biga preparada (toda a da etapa 1)', quantidade: c.pesoDaBigaG, unidade: 'g', tipo: 'farinha' }, ...c.final]);

  titulo('3. Resumo geral dos insumos (separar antes)');
  ingredientes(c.resumo, [['Farinha total (as duas etapas)', formatarPeso(c.farinhaTotalG)]]);

  titulo('Ordem de mistura da massa final');
  r.ordemDeMistura.forEach((p, i) => paragrafo(`${i + 1}. ${p}`));
  if (r.fechoDaMistura) paragrafo(r.fechoDaMistura);
  if (c.malte) paragrafo('Malte: a etapa de incorporação segue a orientação técnica da produção.', CINZA);

  const p = parametrosDaFormulacao(r);
  const gerado = (d.geradoEm ?? new Date()).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });
  const conteudos = paginas.map((ops, i) => [
    ...ops,
    `BT /F1 8 Tf ${CINZA} rg ${n2(MARGEM)} ${n2(30)} Td ${literal(`SGO Beija Flor · receita v${d.versao} · biga ${p.bigaPct}% · hidratação ${p.hidratacaoTotalPct}% · gerado em ${gerado} · página ${i + 1} de ${paginas.length}`)} Tj ET`,
  ].join('\n'));

  const objetos: string[] = [];
  const idPagina = (i: number) => 6 + i * 2;
  objetos[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objetos[2] = `<< /Type /Pages /Count ${conteudos.length} /Kids [${conteudos.map((_, i) => `${idPagina(i)} 0 R`).join(' ')}] >>`;
  objetos[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  objetos[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
  objetos[5] = `<< /Title ${literal(`Receita de massa - ${emBR(d.data)}`)} /Producer (SGO Beija Flor) >>`;
  conteudos.forEach((cont, i) => {
    objetos[idPagina(i)] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${LARGURA} ${ALTURA}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${idPagina(i) + 1} 0 R >>`;
    objetos[idPagina(i) + 1] = `<< /Length ${cont.length} >>\nstream\n${cont}\nendstream`;
  });
  let pdf = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
  const pos: number[] = [];
  for (let i = 1; i < objetos.length; i++) { pos[i] = pdf.length; pdf += `${i} 0 obj\n${objetos[i]}\nendobj\n`; }
  const xref = pdf.length;
  pdf += `xref\n0 ${objetos.length}\n0000000000 65535 f \n`;
  for (let i = 1; i < objetos.length; i++) pdf += `${String(pos[i]).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objetos.length} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) bytes[i] = pdf.charCodeAt(i) & 0xff;
  return bytes;
}
