/**
 * PDF do termo — PURO, escrito à mão (PDF 1.4, Helvetica, WinAnsi), como os
 * demais PDFs do SGO: nenhuma dependência nova. Texto corrido com quebra por
 * LARGURA medida (tabela de larguras da Helvetica), título centralizado e o
 * quadro de assinaturas no fim. O que não é Latin-1 vira "?".
 */
const LARGURA = 595.28; const ALTURA = 841.89; const MARGEM = 64; const BASE = 72;
const TINTA = '0.13 0.13 0.15'; const CINZA = '0.42 0.42 0.45';

const latin1 = (s: string) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/[^\x20-\x7E\xA1-\xFF]/g, '?');
const literal = (s: string) => `(${latin1(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')})`;
const n2 = (n: number) => (Math.round(n * 100) / 100).toString();

/* Larguras da Helvetica (1/1000 do corpo) para ASCII 32..126; o resto usa a média. */
const W = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
export function larguraDoTexto(s: string, corpo: number, negrito = false): number {
  let w = 0;
  for (const ch of latin1(s)) { const c = ch.charCodeAt(0); w += c >= 32 && c <= 126 ? W[c - 32] : 556; }
  return (w * corpo * (negrito ? 1.06 : 1)) / 1000;
}

export function quebrarPorLargura(texto: string, corpo: number, max: number, negrito = false): string[] {
  const linhas: string[] = []; let atual = '';
  for (const p of texto.split(/\s+/).filter(Boolean)) {
    const tentativa = atual ? `${atual} ${p}` : p;
    if (atual && larguraDoTexto(tentativa, corpo, negrito) > max) { linhas.push(atual); atual = p; } else atual = tentativa;
  }
  if (atual) linhas.push(atual);
  return linhas;
}

export interface DadosDoPdfDoTermo {
  /** O texto já preenchido. A PRIMEIRA linha é o título. */
  texto: string;
  /** Quem assina, na ordem do quadro de assinaturas. */
  assinaturas: { nome: string; papel: string }[];
  /** Rodapé de rastreio ("Termo nº 12 · SGO Beija Flor"). */
  rodape: string;
}

export function gerarPdfDoTermo(d: DadosDoPdfDoTermo): Uint8Array {
  const paginas: string[][] = [[]];
  let y = MARGEM;
  const util = LARGURA - 2 * MARGEM;
  const pag = () => paginas[paginas.length - 1];
  const txt = (s: string, x: number, yy: number, corpo: number, negrito: boolean, cor = TINTA) => pag().push(`BT /${negrito ? 'F2' : 'F1'} ${corpo} Tf ${cor} rg ${n2(x)} ${n2(ALTURA - yy)} Td ${literal(s)} Tj ET`);
  const espaco = (h: number) => { if (y + h > ALTURA - BASE) { paginas.push([]); y = MARGEM; } };

  const blocos = d.texto.replace(/\r/g, '').split('\n');
  const titulo = (blocos.shift() ?? '').trim();
  for (const l of quebrarPorLargura(titulo, 13, util, true)) {
    espaco(20);
    txt(l, MARGEM + (util - larguraDoTexto(l, 13, true)) / 2, y + 12, 13, true);
    y += 20;
  }
  y += 14;
  for (const b of blocos) {
    if (!b.trim()) { y += 8; continue; }
    for (const l of quebrarPorLargura(b.trim(), 11, util)) { espaco(17); txt(l, MARGEM, y + 11, 11, false); y += 17; }
  }

  /* Quadro de assinaturas: o ZapSign carimba a assinatura eletrônica; o quadro
     diz QUEM assina e em que qualidade. */
  const alturaDoQuadro = 40 + d.assinaturas.length * 54;
  espaco(alturaDoQuadro);
  y += 40;
  for (const a of d.assinaturas) {
    pag().push(`${CINZA} RG 0.6 w ${n2(MARGEM)} ${n2(ALTURA - y)} m ${n2(MARGEM + 280)} ${n2(ALTURA - y)} l S`);
    txt(a.nome, MARGEM, y + 13, 10.5, true);
    txt(a.papel, MARGEM, y + 26, 9.5, false, CINZA);
    y += 54;
  }

  const conteudos = paginas.map((ops, i) => [
    ...ops,
    `BT /F1 8 Tf ${CINZA} rg ${n2(MARGEM)} ${n2(34)} Td ${literal(`${d.rodape} · página ${i + 1} de ${paginas.length}`)} Tj ET`,
  ].join('\n'));

  const objetos: string[] = [];
  const idPagina = (i: number) => 6 + i * 2;
  objetos[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objetos[2] = `<< /Type /Pages /Count ${conteudos.length} /Kids [${conteudos.map((_, i) => `${idPagina(i)} 0 R`).join(' ')}] >>`;
  objetos[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  objetos[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
  objetos[5] = `<< /Title ${literal(titulo || 'Termo')} /Producer (SGO Beija Flor) >>`;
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
