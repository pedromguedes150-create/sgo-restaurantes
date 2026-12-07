import type { Apuracao, UnidadeApurada } from '@/lib/metas/apuracao';
import { META_DA_BONIFICACAO } from '@/lib/metas/apuracao';

/**
 * PAINEL DA APURAÇÃO EM UMA PÁGINA (v1.244.0) — PURO. Não calcula nota nenhuma:
 * lê a `Apuracao` já montada (com as unidades recolhidas FORA) e responde três
 * perguntas para a folha: onde a rede mais pontuou e mais perdeu, o que dizer de
 * cada unidade, e em que escala o conjunto cabe numa A4 deitada.
 *
 * Pontos de um componente = peso × % (uma casa), o mesmo arredondamento de
 * `pontosDaNota` — a soma por componente fecha com os "pontos da rede" da capa.
 */
const umaCasa = (n: number) => Math.round(n * 10) / 10;
const pontosDe = (peso: number, pct: number) => umaCasa((peso * pct) / 100);

export interface ComponenteDaRede {
  key: string;
  rotulo: string;
  /** Em quantas unidades o componente foi medido. */
  unidades: number;
  possiveis: number;
  obtidos: number;
  perdidos: number;
  /** Σ obtidos ÷ Σ possíveis. */
  aproveitamentoPct: number;
}

export interface DestaquesDaRede {
  componentes: ComponenteDaRede[];
  /** Onde a rede mais somou pontos (maior primeiro). */
  maisPontuou: ComponenteDaRede[];
  /** Onde a rede mais deixou pontos (maior perda primeiro; só quem perdeu). */
  maisPerdeu: ComponenteDaRede[];
  /** A unidade de maior e a de menor nota. */
  melhorUnidade: { unitName: string; notaPct: number } | null;
  piorUnidade: { unitName: string; notaPct: number } | null;
}

export function destaquesDaRede(unidades: UnidadeApurada[], quantos = 3): DestaquesDaRede {
  const mapa = new Map<string, ComponenteDaRede>();
  for (const u of unidades) {
    for (const c of u.componentes) {
      const m = mapa.get(c.key) ?? { key: c.key, rotulo: c.rotulo, unidades: 0, possiveis: 0, obtidos: 0, perdidos: 0, aproveitamentoPct: 0 };
      const obtidos = pontosDe(c.weight, c.scorePct);
      m.unidades += 1;
      m.possiveis = umaCasa(m.possiveis + c.weight);
      m.obtidos = umaCasa(m.obtidos + obtidos);
      m.perdidos = umaCasa(m.perdidos + (c.weight - obtidos));
      mapa.set(c.key, m);
    }
  }
  const componentes = [...mapa.values()].map((m) => ({ ...m, aproveitamentoPct: m.possiveis > 0 ? Math.round((m.obtidos / m.possiveis) * 100) : 0 }));
  const porNome = (a: ComponenteDaRede, b: ComponenteDaRede) => a.rotulo.localeCompare(b.rotulo, 'pt-BR');
  const maisPontuou = [...componentes].sort((a, b) => b.obtidos - a.obtidos || porNome(a, b)).slice(0, quantos);
  const maisPerdeu = [...componentes].filter((c) => c.perdidos > 0).sort((a, b) => b.perdidos - a.perdidos || porNome(a, b)).slice(0, quantos);
  const porNota = [...unidades].sort((a, b) => b.pontos.notaPct - a.pontos.notaPct || a.unitName.localeCompare(b.unitName, 'pt-BR'));
  const ponta = (u: UnidadeApurada | undefined) => (u ? { unitName: u.unitName, notaPct: u.pontos.notaPct } : null);
  return {
    componentes: componentes.sort((a, b) => a.aproveitamentoPct - b.aproveitamentoPct || porNome(a, b)),
    maisPontuou,
    maisPerdeu,
    melhorUnidade: ponta(porNota[0]),
    piorUnidade: porNota.length > 1 ? ponta(porNota[porNota.length - 1]) : null,
  };
}

export interface AnaliseDaUnidade {
  naMeta: boolean;
  /** Pontos percentuais que faltam para a meta (0 quando está nela). */
  faltam: number;
  melhor: { rotulo: string; scorePct: number; obtidos: number } | null;
  pior: { rotulo: string; scorePct: number; perdidos: number } | null;
  /** A frase da folha. */
  texto: string;
}

const pts = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** O que dizer da unidade em uma frase: situação × meta, onde mais pontuou e onde mais perdeu. */
export function analiseDaUnidade(u: UnidadeApurada): AnaliseDaUnidade {
  const nota = u.pontos.notaPct;
  const naMeta = nota >= META_DA_BONIFICACAO;
  const faltam = naMeta ? 0 : META_DA_BONIFICACAO - nota;
  if (u.componentes.length === 0) return { naMeta, faltam, melhor: null, pior: null, texto: 'Nada foi medido nesta unidade no mês.' };
  const linhas = u.componentes.map((c) => { const obtidos = pontosDe(c.weight, c.scorePct); return { rotulo: c.rotulo, scorePct: c.scorePct, obtidos, perdidos: umaCasa(c.weight - obtidos) }; });
  const m = [...linhas].sort((a, b) => b.obtidos - a.obtidos || b.scorePct - a.scorePct)[0];
  const p = [...linhas].filter((l) => l.perdidos > 0).sort((a, b) => b.perdidos - a.perdidos || a.scorePct - b.scorePct)[0] ?? null;
  const melhor = m.obtidos > 0 ? { rotulo: m.rotulo, scorePct: m.scorePct, obtidos: m.obtidos } : null;
  const pior = p ? { rotulo: p.rotulo, scorePct: p.scorePct, perdidos: p.perdidos } : null;
  const partes = [
    naMeta ? `Na meta (${nota}%).` : `Faltam ${faltam} p.p. para a meta.`,
    melhor ? `Mais pontuou em ${melhor.rotulo}: ${pts(melhor.obtidos)} pts (${melhor.scorePct}%).` : 'Não pontuou em nenhum componente.',
    pior ? `Mais perdeu em ${pior.rotulo}: −${pts(pior.perdidos)} pts (${pior.scorePct}%).` : 'Não perdeu pontos nos componentes.',
    u.pontos.descontoPct > 0 ? `Descontos: −${u.pontos.descontoPct} p.p.` : '',
  ];
  return { naMeta, faltam, melhor, pior, texto: partes.filter(Boolean).join(' ') };
}

/* ───────────── a folha: medidas fixas, para a escala ser uma conta ───────────── */

/** A área útil da A4 deitada com 6 mm de margem, a 96 dpi, com folga; e a largura do desenho: nunca menos que `larguraMinima`, e `cartaoMinimo` por coluna. */
export const FOLHA = { utilLargura: 1070, utilAltura: 735, larguraMinima: 1400, cartaoMinimo: 310, colunasMin: 3, colunasMax: 6 } as const;
export const MEDIDAS = {
  capa: 118,
  vao: 10,
  /** Do cartão: respiro (cima + baixo), cabeçalho, linha de componente, linha de desconto, análise, título dos gerentes, linha de gerente. */
  cartaoRespiro: 22,
  cartaoCabecalho: 38,
  componente: 15,
  desconto: 16,
  analise: 46,
  gerentesTitulo: 20,
  gerente: 17,
  /** Bloco da rede: respiro + título, e a linha de cada coluna. */
  redeBase: 46,
  redeLinha: 16,
} as const;

/** A largura do desenho com aquele número de colunas. */
export const larguraDoPainel = (colunas: number) => Math.max(FOLHA.larguraMinima, colunas * FOLHA.cartaoMinimo + (colunas - 1) * MEDIDAS.vao);

export function alturaDoCartao(u: UnidadeApurada): number {
  const M = MEDIDAS;
  return M.cartaoRespiro + M.cartaoCabecalho + Math.max(1, u.componentes.length) * M.componente + (u.pontos.descontos.length ? M.desconto : 0)
    + M.analise + M.gerentesTitulo + Math.max(1, u.gerentes.length) * M.gerente;
}

export interface MedidaDoPainel { colunas: number; largura: number; linhas: number[]; alturaDaRede: number; altura: number; escala: number; cabeEmUmaPagina: boolean }

/**
 * Abaixo de `ESCALA_MINIMA` o texto ficaria ilegível: a folha deixa de espremer
 * e passa para a segunda página.
 */
export const ESCALA_MINIMA = 0.5;

function medirCom(unidades: UnidadeApurada[], componentesDaRede: number, colunas: number): MedidaDoPainel {
  const linhas: number[] = [];
  for (let i = 0; i < unidades.length; i += colunas) linhas.push(Math.max(...unidades.slice(i, i + colunas).map(alturaDoCartao)));
  /* O bloco da rede tem ao menos 5 linhas: título, três destaques e a unidade de ponta. */
  const alturaDaRede = MEDIDAS.redeBase + Math.max(5, Math.ceil(componentesDaRede / 2)) * MEDIDAS.redeLinha;
  const altura = MEDIDAS.capa + MEDIDAS.vao + linhas.reduce((t, h) => t + h + MEDIDAS.vao, 0) + alturaDaRede;
  const largura = larguraDoPainel(colunas);
  const ideal = Math.min(FOLHA.utilLargura / largura, FOLHA.utilAltura / altura);
  return { colunas, largura, linhas, alturaDaRede, altura, escala: Math.round(Math.max(ideal, ESCALA_MINIMA) * 1000) / 1000, cabeEmUmaPagina: ideal >= ESCALA_MINIMA };
}

/**
 * TAMANHO DA FOLHA (v1.245.0). "uma-pagina" espreme tudo numa A4 deitada — com
 * 9 a 12 unidades a letra sai com cerca de 6 pt, boa para ver o conjunto e ruim
 * para ler. "grande" é o padrão: três cartões por fileira, DUAS fileiras por
 * página, e a folha continua na página seguinte (o navegador quebra entre as
 * fileiras, nunca no meio de um cartão).
 */
export type TamanhoDoPainel = 'grande' | 'uma-pagina';
export const lerTamanho = (v: string | undefined | null): TamanhoDoPainel => (v === 'uma' ? 'uma-pagina' : 'grande');
export const GRANDE = { colunas: 3, colunasComPoucas: 3, cartao: 390, fileirasPorPagina: 2, escalaMaxima: 1.03 } as const;

function medirGrande(unidades: UnidadeApurada[], componentesDaRede: number): MedidaDoPainel {
  /* Tamanho MEDIANO (pedido do Daniel, 07/12): 4 cartões por fileira; até 3 unidades, 3. */
  const colunas = unidades.length <= GRANDE.colunasComPoucas ? GRANDE.colunasComPoucas : GRANDE.colunas;
  const base = medirCom(unidades, componentesDaRede, colunas);
  const largura = colunas * GRANDE.cartao + (colunas - 1) * MEDIDAS.vao;
  const fileira = Math.max(0, ...base.linhas);
  const n = Math.min(GRANDE.fileirasPorPagina, Math.max(1, base.linhas.length));
  /* A página mais cheia: a primeira (capa + n fileiras) ou a última (n fileiras + bloco da rede). */
  const blocoDeFileiras = n * (fileira + MEDIDAS.vao);
  const paginaMaisCheia = Math.max(MEDIDAS.capa + MEDIDAS.vao + blocoDeFileiras, blocoDeFileiras + base.alturaDaRede);
  const escala = Math.min(GRANDE.escalaMaxima, FOLHA.utilLargura / largura, FOLHA.utilAltura / paginaMaisCheia);
  return { ...base, largura, escala: Math.round(Math.max(escala, ESCALA_MINIMA) * 1000) / 1000, cabeEmUmaPagina: base.altura * escala <= FOLHA.utilAltura };
}

/**
 * Em quantas colunas o painel fica MAIOR no papel. As medidas do desenho são
 * fixas, então a escala é a régua: 9 unidades em 5 colunas (2 fileiras) saem
 * com a letra maior do que em 3 colunas (3 fileiras). No empate, menos colunas
 * (cartão mais largo).
 */
export function medirPainel(a: Pick<Apuracao, 'unidades'>, componentesDaRede: number, tamanho: TamanhoDoPainel = 'uma-pagina'): MedidaDoPainel {
  if (tamanho === 'grande') return medirGrande(a.unidades, componentesDaRede);
  let melhor: MedidaDoPainel | null = null;
  for (let c = FOLHA.colunasMin; c <= FOLHA.colunasMax; c += 1) {
    const m = medirCom(a.unidades, componentesDaRede, c);
    if (!melhor || m.escala > melhor.escala + 0.005) melhor = m;
  }
  return melhor as MedidaDoPainel;
}
