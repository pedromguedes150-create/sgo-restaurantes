import type { Apuracao } from './apuracao';

/**
 * PDF DE BONIFICAÇÕES (v1.242.0 — pedido do Daniel, 04/12/2026): a folha que
 * vai para o pagamento — só Nome e Valor, em ordem alfabética, com o total.
 *
 * NÃO recalcula nada: lê o `bonus` final de cada gerente da apuração já
 * montada (recolhidos fora, ajuste manual aplicado). O valor que o sistema
 * tinha calculado antes de um ajuste NÃO entra aqui.
 *
 * O arquivo é escrito à mão (PDF 1.4, fontes padrão Helvetica) para o download
 * sair direto do servidor, sem a janela de impressão e sem dependência nova.
 * Módulo PURO: sem banco, sem sessão.
 */
export interface LinhaDaBonificacao { name: string; valor: number }
export interface FolhaDeBonificacao { linhas: LinhaDaBonificacao[]; total: number }

const centavos = (n: number) => Math.round(n * 100);

/** Todos os gerentes da apuração (inclusive R$ 0,00), em ordem alfabética; o total é a soma do que está na folha. */
export function folhaDeBonificacao(a: Pick<Apuracao, 'gerentes'>): FolhaDeBonificacao {
  const linhas = a.gerentes
    .map((g) => ({ name: g.name.trim().replace(/\s+/g, ' '), valor: centavos(g.bonus ?? 0) / 100 }))
    .sort((x, y) => x.name.localeCompare(y.name, 'pt-BR', { sensitivity: 'base' }));
  return { linhas, total: linhas.reduce((s, l) => s + centavos(l.valor), 0) / 100 };
}

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
/** "2026-11" → "Novembro/2026". */
export function competenciaPorExtenso(ym: string): string {
  const [ano, mes] = ym.split('-');
  return `${MESES[Number(mes) - 1] ?? mes}/${ano}`;
}
/**
 * As linhas da planilha de bonificações (v1.248.0): Nome × Valor a receber, na
 * mesma ordem e com os mesmos valores do PDF, e a linha do total no fim.
 * O valor vai como NÚMERO (a planilha soma), não como texto "R$ 435,00".
 */
export function linhasDaPlanilhaDeBonificacao(folha: FolhaDeBonificacao): (string | number)[][] {
  return [['Nome', 'Valor a receber (R$)'], ...folha.linhas.map((l) => [l.name, l.valor] as (string | number)[]), ['TOTAL', folha.total]];
}
/** "2026-11" → "Bonificacao_Gerentes_11_2026.xlsx". */
export function nomeDaPlanilhaDaBonificacao(ym: string): string {
  const [ano, mes] = ym.split('-');
  return `Bonificacao_Gerentes_${mes}_${ano}.xlsx`;
}
/** "2026-11" → "Bonificacao_Gerentes_11_2026.pdf". */
export function nomeDoArquivoDaBonificacao(ym: string): string {
  const [ano, mes] = ym.split('-');
  return `Bonificacao_Gerentes_${mes}_${ano}.pdf`;
}

/** "R$ 1.234,56" só com caracteres simples (sem espaço especial), para o PDF. */
export function reais(n: number): string {
  const c = centavos(n);
  const inteiro = String(Math.floor(Math.abs(c) / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${c < 0 ? '-' : ''}R$ ${inteiro},${String(Math.abs(c) % 100).padStart(2, '0')}`;
}

/* ───────────────────────────── escrita do PDF ───────────────────────────── */

/* Larguras (milésimos do corpo) dos caracteres 32..126 nas fontes padrão. */
const W_NORMAL = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
const W_NEGRITO = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];

/** O que a fonte padrão sabe escrever (Latin-1); o resto vira "?". */
function latin1(s: string): string {
  return s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/ /g, ' ')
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
const MARGEM = 48;
const ALTURA_DA_LINHA = 22;
const TOPO_PRIMEIRA = 128;      // altura da faixa do título
const TOPO_DEMAIS = 56;
const RODAPE = 56;
/* Bordô da marca, grafite e cinzas — em RGB 0..1 (o PDF não lê as variáveis de cor da tela). */
const BORDO = '0.431 0.078 0.137';
const TINTA = '0.13 0.13 0.15';
const CINZA = '0.42 0.42 0.45';
const FAIXA = '0.957 0.953 0.949';
const LINHA = '0.87 0.87 0.88';

export interface DadosDoPdf { ym: string; folha: FolhaDeBonificacao; geradoEm?: Date }

/** Monta o arquivo. Devolve os bytes do PDF. */
export function gerarPdfDaBonificacao({ ym, folha, geradoEm = new Date() }: DadosDoPdf): Uint8Array {
  const competencia = competenciaPorExtenso(ym);
  const direita = LARGURA - MARGEM;
  const larguraUtil = LARGURA - 2 * MARGEM;

  /* Reparte as linhas em páginas; a linha do total precisa caber na última. */
  const cabeNa = (topo: number) => Math.floor((ALTURA - topo - RODAPE - ALTURA_DA_LINHA) / ALTURA_DA_LINHA);
  const paginas: LinhaDaBonificacao[][] = [];
  let resto = folha.linhas.slice();
  do {
    const cabe = cabeNa(paginas.length === 0 ? TOPO_PRIMEIRA : TOPO_DEMAIS);
    paginas.push(resto.slice(0, cabe));
    resto = resto.slice(cabe);
  } while (resto.length > 0);
  const ultima = paginas[paginas.length - 1];
  if (ultima.length + 1 > cabeNa(paginas.length === 1 ? TOPO_PRIMEIRA : TOPO_DEMAIS)) paginas.push([]);

  const data = geradoEm.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });

  const conteudos = paginas.map((linhas, p) => {
    const o: string[] = [];
    const ret = (x: number, yTopo: number, w: number, h: number, cor: string) => o.push(`${cor} rg ${n2(x)} ${n2(ALTURA - yTopo - h)} ${n2(w)} ${n2(h)} re f`);
    const txt = (s: string, x: number, yBase: number, corpo: number, negrito: boolean, cor: string, alinhar: 'esq' | 'dir' = 'esq') => {
      const t = latin1(s);
      const px = alinhar === 'dir' ? x - largura(t, corpo, negrito) : x;
      o.push(`BT /${negrito ? 'F2' : 'F1'} ${corpo} Tf ${cor} rg ${n2(px)} ${n2(ALTURA - yBase)} Td ${literal(t)} Tj ET`);
    };

    let y: number;
    if (p === 0) {
      ret(0, 0, LARGURA, 104, BORDO);
      txt('GRUPO BEIJA FLOR', MARGEM, 38, 9, true, '1 1 1');
      txt('Bonificação dos Gerentes', MARGEM, 66, 22, true, '1 1 1');
      txt(`Competência: ${competencia}`, MARGEM, 88, 11, false, '1 1 1');
      y = TOPO_PRIMEIRA;
    } else {
      txt(`Bonificação dos Gerentes · ${competencia}`, MARGEM, 36, 9, true, BORDO);
      y = TOPO_DEMAIS;
    }

    /* Cabeçalho da tabela. */
    ret(MARGEM, y, larguraUtil, ALTURA_DA_LINHA, BORDO);
    txt('Nome', MARGEM + 10, y + 15, 10, true, '1 1 1');
    txt('Valor da Bonificação', direita - 10, y + 15, 10, true, '1 1 1', 'dir');
    y += ALTURA_DA_LINHA;

    linhas.forEach((l, i) => {
      if (i % 2 === 1) ret(MARGEM, y, larguraUtil, ALTURA_DA_LINHA, FAIXA);
      const valor = reais(l.valor);
      txt(caber(latin1(l.name), 10.5, false, larguraUtil - 40 - largura(valor, 10.5, false)), MARGEM + 10, y + 15, 10.5, false, TINTA);
      txt(valor, direita - 10, y + 15, 10.5, false, TINTA, 'dir');
      ret(MARGEM, y + ALTURA_DA_LINHA - 0.5, larguraUtil, 0.5, LINHA);
      y += ALTURA_DA_LINHA;
    });

    if (p === paginas.length - 1) {
      ret(MARGEM, y, larguraUtil, 1.2, BORDO);
      txt('Total geral a pagar', MARGEM + 10, y + 17, 11.5, true, TINTA);
      txt(reais(folha.total), direita - 10, y + 17, 11.5, true, BORDO, 'dir');
    }

    ret(MARGEM, ALTURA - 40, larguraUtil, 0.5, LINHA);
    txt(`SGO Beija Flor · gerado em ${data}`, MARGEM, ALTURA - 26, 8, false, CINZA);
    txt(`Página ${p + 1} de ${paginas.length}`, direita, ALTURA - 26, 8, false, CINZA, 'dir');
    return o.join('\n');
  });

  /* Objetos: 1 catálogo · 2 páginas · 3 e 4 fontes · 5 dados do arquivo · depois (página, conteúdo) por página. */
  const objetos: string[] = [];
  const idPagina = (p: number) => 6 + p * 2;
  objetos[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objetos[2] = `<< /Type /Pages /Count ${paginas.length} /Kids [${paginas.map((_, p) => `${idPagina(p)} 0 R`).join(' ')}] >>`;
  objetos[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  objetos[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
  objetos[5] = `<< /Title ${literal(latin1(`Bonificação dos Gerentes - ${competencia}`))} /Producer (SGO Beija Flor) >>`;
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
