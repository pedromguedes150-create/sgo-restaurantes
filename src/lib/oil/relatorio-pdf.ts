import { litrosBR, mesPorExtenso, rotuloDoPeriodo, type PeriodoDoRelatorio, type ResumoDoMes } from './relatorio';
import { shortUnitName } from '@/lib/unit-name';

/**
 * PDF DO MÊS da coleta de óleo (v1.259.0): a folha que vai para quem coleta —
 * resumo, litros e valor por unidade e TODAS as coletas do mês, com o total.
 *
 * Não calcula nada: escreve o `ResumoDoMes` que a tela já mostra. O arquivo é
 * escrito à mão (PDF 1.4, Helvetica padrão), como o da bonificação: download
 * direto do servidor, sem janela de impressão e sem dependência nova.
 * Módulo PURO.
 */
export interface DadosDoPdfDeOleo {
  /** Mês inteiro ("AAAA-MM") — ou `periodo`, quando o intervalo foi escolhido. */
  ym?: string;
  periodo?: PeriodoDoRelatorio;
  resumo: ResumoDoMes;
  /** Nome do coletor quando o relatório foi filtrado por ele. */
  coletor?: string;
  /** Nome da unidade quando o relatório foi filtrado por ela. */
  unidade?: string;
  geradoEm?: Date;
}

/** "R$ 1.234,56" só com caracteres simples. */
export function reaisPdf(n: number): string {
  const c = Math.round(n * 100);
  const inteiro = String(Math.floor(Math.abs(c) / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${c < 0 ? '-' : ''}R$ ${inteiro},${String(Math.abs(c) % 100).padStart(2, '0')}`;
}
/** Valor por litro: 2 casas, ou até 4 quando o preço as usa ("2,7069"). */
export function precoPorLitro(n: number): string {
  if (!(n > 0)) return '-';
  const t = n.toFixed(4).replace(/0{1,2}$/, '');
  return `R$ ${t.replace('.', ',')}`;
}
const dataBR = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

/* Larguras (milésimos do corpo) dos caracteres 32..126 nas fontes padrão. */
const W_NORMAL = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
const W_NEGRITO = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];

/** O que a fonte padrão sabe escrever (Latin-1); o resto vira "?". */
function latin1(s: string): string {
  return s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/\u00A0/g, ' ')
    .replace(/[^\x20-\x7E\xA1-\xFF]/g, '?');
}
function largura(texto: string, corpo: number, negrito: boolean): number {
  const tabela = negrito ? W_NEGRITO : W_NORMAL;
  let w = 0;
  for (const ch of texto) {
    const base = ch.charCodeAt(0) > 126 ? ch.normalize('NFD').charCodeAt(0) : ch.charCodeAt(0);
    w += tabela[base - 32] ?? 556;
  }
  return (w * corpo) / 1000;
}
function caber(texto: string, corpo: number, negrito: boolean, max: number): string {
  if (largura(texto, corpo, negrito) <= max) return texto;
  let t = texto;
  while (t.length > 1 && largura(`${t}...`, corpo, negrito) > max) t = t.slice(0, -1);
  return `${t.trimEnd()}...`;
}
const n2 = (n: number) => (Math.round(n * 100) / 100).toString();
const literal = (s: string) => `(${s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')})`;

/* A4 retrato, em pontos. */
const LARGURA = 595.28;
const ALTURA = 841.89;
const MARGEM = 40;
const UTIL = LARGURA - 2 * MARGEM;
const LIMITE = ALTURA - 56;          // abaixo disto é rodapé
const H_LINHA = 19;
/* Bordô da marca, grafite e cinzas — em RGB 0..1. */
const BORDO = '0.431 0.078 0.137';
const TINTA = '0.13 0.13 0.15';
const CINZA = '0.42 0.42 0.45';
const FAIXA = '0.957 0.953 0.949';
const LINHA = '0.87 0.87 0.88';
const BRANCO = '1 1 1';

interface Coluna { titulo: string; w: number; dir?: boolean }

export function gerarPdfDoMesDeOleo({ ym, periodo, resumo, coletor, unidade, geradoEm = new Date() }: DadosDoPdfDeOleo): Uint8Array {
  /* Mês inteiro fala "do mês"; intervalo escolhido fala "do período". */
  const porMes = periodo ? Boolean(periodo.mes) : true;
  const mes = periodo ? rotuloDoPeriodo(periodo) : mesPorExtenso(ym ?? '');
  const doQue = porMes ? 'do mês' : 'do período';
  const paginas: string[][] = [[]];
  let o = paginas[0];
  let y = 0;

  const ret = (x: number, yTopo: number, w: number, h: number, cor: string) => o.push(`${cor} rg ${n2(x)} ${n2(ALTURA - yTopo - h)} ${n2(w)} ${n2(h)} re f`);
  const txt = (s: string, x: number, yBase: number, corpo: number, negrito: boolean, cor: string, dir = false) => {
    const t = latin1(s);
    const px = dir ? x - largura(t, corpo, negrito) : x;
    o.push(`BT /${negrito ? 'F2' : 'F1'} ${corpo} Tf ${cor} rg ${n2(px)} ${n2(ALTURA - yBase)} Td ${literal(t)} Tj ET`);
  };
  const novaPagina = () => {
    o = []; paginas.push(o);
    txt(`Coleta de Óleo · ${mes}`, MARGEM, 36, 9, true, BORDO);
    y = 52;
  };

  /* ── Faixa do título ── */
  ret(0, 0, LARGURA, 108, BORDO);
  txt('GRUPO BEIJA FLOR', MARGEM, 36, 9, true, BRANCO);
  txt('Coleta de Óleo Usado', MARGEM, 64, 22, true, BRANCO);
  txt(`${porMes ? 'Relatório do mês' : 'Período'}: ${mes}`, MARGEM, 84, 11, false, BRANCO);
  const recorte = [coletor ? `Coletora: ${coletor}` : 'Todas as coletoras', unidade ? `Unidade: ${shortUnitName(unidade)}` : 'Todas as unidades'].join('  ·  ');
  txt(caber(latin1(recorte), 9.5, false, UTIL), MARGEM, 99, 9.5, false, BRANCO);

  /* ── Quatro números ── */
  y = 124;
  const caixas: [string, string][] = [
    [porMes ? 'Coletas no mês' : 'Coletas no período', String(resumo.coletas)],
    ['Litros coletados', `${litrosBR(resumo.litros)} L`],
    ['Valor total', reaisPdf(resumo.valor)],
    ['Valor médio por litro', precoPorLitro(resumo.precoMedio)],
  ];
  const vao = 8;
  const wCaixa = (UTIL - vao * 3) / 4;
  caixas.forEach(([rotulo, valor], i) => {
    const x = MARGEM + i * (wCaixa + vao);
    ret(x, y, wCaixa, 50, FAIXA);
    ret(x, y, 3, 50, BORDO);
    txt(rotulo.toUpperCase(), x + 12, y + 18, 7, true, CINZA);
    txt(caber(valor, 14, true, wCaixa - 20), x + 12, y + 38, 14, true, TINTA);
  });
  y += 50 + 22;

  /* ── Tabela genérica, com cabeçalho repetido a cada página ── */
  const tabela = (titulo: string, cols: Coluna[], linhas: string[][], total?: string[], corpo = 8.5) => {
    const cabecalho = () => {
      ret(MARGEM, y, UTIL, H_LINHA, BORDO);
      let x = MARGEM;
      for (const c of cols) {
        txt(c.titulo, c.dir ? x + c.w - 6 : x + 6, y + 13, 8, true, BRANCO, c.dir);
        x += c.w;
      }
      y += H_LINHA;
    };
    const celulas = (vals: string[], corpo: number, negrito: boolean, cor: string) => {
      let x = MARGEM;
      cols.forEach((c, i) => {
        const v = caber(latin1(vals[i] ?? ''), corpo, negrito, c.w - 12);
        txt(v, c.dir ? x + c.w - 6 : x + 6, y + 13, corpo, negrito, cor, c.dir);
        x += c.w;
      });
    };

    if (y + 20 + H_LINHA * 3 > LIMITE) novaPagina();
    txt(titulo, MARGEM, y + 10, 11, true, TINTA);
    y += 18;
    cabecalho();
    linhas.forEach((vals, i) => {
      if (y + H_LINHA > LIMITE) { novaPagina(); cabecalho(); }
      if (i % 2 === 1) ret(MARGEM, y, UTIL, H_LINHA, FAIXA);
      celulas(vals, corpo, false, TINTA);
      ret(MARGEM, y + H_LINHA - 0.5, UTIL, 0.5, LINHA);
      y += H_LINHA;
    });
    if (linhas.length === 0) {
      txt(porMes ? 'Nenhuma coleta lançada neste mês.' : 'Nenhuma coleta lançada neste período.', MARGEM + 6, y + 13, 8.5, false, CINZA);
      y += H_LINHA;
    }
    if (total) {
      if (y + H_LINHA + 4 > LIMITE) { novaPagina(); cabecalho(); }
      ret(MARGEM, y, UTIL, 1.2, BORDO);
      y += 2;
      celulas(total, corpo + 0.5, true, BORDO);
      y += H_LINHA;
    }
    y += 20;
  };

  tabela(
    'Resumo por unidade',
    [{ titulo: 'Unidade', w: 235.28 }, { titulo: 'Coletas', w: 55, dir: true }, { titulo: 'Litros', w: 70, dir: true }, { titulo: 'R$ por litro', w: 70, dir: true }, { titulo: 'Valor', w: 85, dir: true }],
    resumo.porUnidade.map((u) => [u.name, String(u.coletas), `${litrosBR(u.litros)} L`, precoPorLitro(u.precoMedio), reaisPdf(u.valor)]),
    [porMes ? 'TOTAL DO MÊS' : 'TOTAL DO PERÍODO', String(resumo.coletas), `${litrosBR(resumo.litros)} L`, precoPorLitro(resumo.precoMedio), reaisPdf(resumo.valor)],
  );

  /* Com o relatório já recortado por coletora, a coluna dela só repetiria o mesmo nome. */
  const comColetora = !coletor;
  const cols: Coluna[] = comColetora
    ? [{ titulo: 'Data', w: 54 }, { titulo: 'Unidade', w: 118.28 }, { titulo: 'Coletora', w: 90 }, { titulo: 'Recebimento', w: 77 }, { titulo: 'Litros', w: 50, dir: true }, { titulo: 'R$/L', w: 54, dir: true }, { titulo: 'Valor', w: 72, dir: true }]
    : [{ titulo: 'Data', w: 60 }, { titulo: 'Unidade', w: 165.28 }, { titulo: 'Recebimento', w: 90 }, { titulo: 'Litros', w: 60, dir: true }, { titulo: 'R$ por litro', w: 60, dir: true }, { titulo: 'Valor', w: 80, dir: true }];
  const linha = (c: ResumoDoMes['linhas'][number]) => {
    const base = [dataBR(c.date), shortUnitName(c.unit)];
    const fim = [c.method || '-', `${litrosBR(c.liters)} L`, precoPorLitro(c.price), c.total > 0 ? reaisPdf(c.total) : '-'];
    return comColetora ? [...base, c.collector || '-', ...fim] : [...base, ...fim];
  };
  const totalDasColetas = comColetora
    ? ['TOTAL', `${resumo.coletas} coleta(s)`, '', '', `${litrosBR(resumo.litros)} L`, '', reaisPdf(resumo.valor)]
    : ['TOTAL', `${resumo.coletas} coleta(s)`, '', `${litrosBR(resumo.litros)} L`, '', reaisPdf(resumo.valor)];
  tabela(`Coletas ${doQue}`, cols, resumo.linhas.map(linha), totalDasColetas, comColetora ? 8 : 8.5);

  if (resumo.semValor > 0) {
    if (y + 14 > LIMITE) novaPagina();
    txt(`${resumo.semValor} coleta(s) lançada(s) sem valor por litro: entram nos litros e não no valor.`, MARGEM, y, 8, false, CINZA);
  }

  /* ── Rodapé de cada página (só agora se sabe quantas são) ── */
  const data = geradoEm.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  paginas.forEach((ops, p) => {
    o = ops;
    ret(MARGEM, ALTURA - 40, UTIL, 0.5, LINHA);
    txt(`SGO Beija Flor · gerado em ${data}`, MARGEM, ALTURA - 26, 8, false, CINZA);
    txt(`Página ${p + 1} de ${paginas.length}`, LARGURA - MARGEM, ALTURA - 26, 8, false, CINZA, true);
  });

  /* Objetos: 1 catálogo · 2 páginas · 3 e 4 fontes · 5 dados do arquivo · depois (página, conteúdo). */
  const conteudos = paginas.map((ops) => ops.join('\n'));
  const objetos: string[] = [];
  const idPagina = (p: number) => 6 + p * 2;
  objetos[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objetos[2] = `<< /Type /Pages /Count ${paginas.length} /Kids [${paginas.map((_, p) => `${idPagina(p)} 0 R`).join(' ')}] >>`;
  objetos[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  objetos[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
  objetos[5] = `<< /Title ${literal(latin1(`Coleta de Óleo - ${mes}`))} /Producer (SGO Beija Flor) >>`;
  conteudos.forEach((c, p) => {
    objetos[idPagina(p)] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${LARGURA} ${ALTURA}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${idPagina(p) + 1} 0 R >>`;
    objetos[idPagina(p) + 1] = `<< /Length ${c.length} >>\nstream\n${c}\nendstream`;
  });

  let pdf = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
  const posicoes: number[] = [];
  for (let i = 1; i < objetos.length; i++) {
    posicoes[i] = pdf.length;
    pdf += `${i} 0 obj\n${objetos[i]}\nendobj\n`;
  }
  const xref = pdf.length;
  pdf += `xref\n0 ${objetos.length}\n0000000000 65535 f \n`;
  for (let i = 1; i < objetos.length; i++) pdf += `${String(posicoes[i]).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objetos.length} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

  /* Todo caractere do texto montado cabe em um byte (Latin-1): comprimento = bytes. */
  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) bytes[i] = pdf.charCodeAt(i) & 0xff;
  return bytes;
}
