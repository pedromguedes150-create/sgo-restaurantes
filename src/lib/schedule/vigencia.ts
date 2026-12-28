/**
 * Vigência da escala do colaborador e a conta do dia fixo de folga.
 *
 * Separado do acesso ao banco porque são as duas regras que, se estiverem
 * erradas, produzem uma grade de presença plausível e falsa — o pior tipo de
 * erro, porque ninguém desconfia.
 */

export interface VersaoDeEscala {
  /** Primeiro dia em que esta versão vale. */
  startDate: Date;
  /** Último dia em que valeu. Nulo = é a vigente. */
  endDate: Date | null;
}

/** Meia-noite UTC do dia — comparação de datas sem hora atrapalhando. */
export function soData(d: Date): number {
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/**
 * Qual versão valia num dia.
 *
 * Devolve `null` antes da primeira vigência: o colaborador não tinha escala
 * cadastrada naquele dia, e inventar uma faria a grade afirmar folgas e
 * trabalhos que ninguém combinou.
 */
export function vigenciaNaData<T extends VersaoDeEscala>(versoes: T[], data: Date): T | null {
  const dia = soData(data);
  const candidatas = versoes.filter((v) => {
    if (soData(v.startDate) > dia) return false;
    return v.endDate === null || soData(v.endDate) >= dia;
  });
  if (candidatas.length === 0) return null;
  /* Se duas versões se sobrepuserem (dado antigo, importação), vale a que
     começou por último — é a decisão mais recente sobre aquele dia. */
  return candidatas.reduce((a, b) => (soData(b.startDate) >= soData(a.startDate) ? b : a));
}

/**
 * Data-âncora que faz a folga cair no dia da semana escolhido.
 *
 * O gerador conta a posição no ciclo a partir da âncora: posições
 * `0..workDays-1` trabalham e o resto folga. Então o primeiro dia de folga é
 * `âncora + workDays`, e queremos que ELE caia no dia pedido.
 *
 * Só faz sentido com ciclo de 7 dias. Num ciclo de 8, a folga anda de dia da
 * semana a cada volta e não há âncora que a fixe — por isso o cadastro nem
 * oferece a opção.
 *
 * @param weeklyOffDay 0=domingo … 6=sábado
 * @returns a âncora — a última data <= `aPartirDe` que satisfaz a conta
 */
export function ancoraParaFolgaFixa(weeklyOffDay: number, workDays: number, aPartirDe: Date): Date {
  const alvo = ((Math.trunc(weeklyOffDay) % 7) + 7) % 7;
  /* Dia da semana que a âncora precisa ter para que âncora+workDays caia no
     alvo. O +7 evita o resto negativo do JavaScript. */
  const diaDaAncora = ((alvo - (workDays % 7)) % 7 + 7) % 7;

  const base = new Date(soData(aPartirDe));
  const recuo = ((base.getUTCDay() - diaDaAncora) % 7 + 7) % 7;
  base.setUTCDate(base.getUTCDate() - recuo);
  return base;
}

/** 0=domingo … 6=sábado, como o cadastro guarda. */
export const DIAS_DA_SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

/**
 * O dia anterior — usado para fechar a vigência antiga quando entra uma nova.
 *
 * Fechar em `novaStart - 1` e não em `novaStart` evita o dia em que as duas
 * valeriam ao mesmo tempo.
 */
export function diaAnterior(d: Date): Date {
  const x = new Date(soData(d));
  x.setUTCDate(x.getUTCDate() - 1);
  return x;
}

/** Como a folga se comporta ao longo das semanas (espelha o enum do banco). */
export type ModoDeFolga = 'FIXED_WEEKLY' | 'FIXED_PLUS_SUNDAY' | 'CYCLE_ONLY' | 'FIXED_PLUS_SUNDAY_ROTATION';

export const MODO_LABEL: Record<ModoDeFolga, string> = {
  FIXED_WEEKLY: 'Folga fixa semanal',
  FIXED_PLUS_SUNDAY: 'Folga fixa + 1 domingo no mês',
  CYCLE_ONLY: 'Folga somente em ciclo',
  FIXED_PLUS_SUNDAY_ROTATION: 'Domingo em rodízio',
};

export const MODO_EXPLICACAO: Record<ModoDeFolga, string> = {
  FIXED_WEEKLY: 'O colaborador tem um dia fixo de folga toda semana, sem variação.',
  FIXED_PLUS_SUNDAY: 'O colaborador folga no dia fixo TODA semana e ainda ganha UM domingo no mês, o que você escolher (1º, 2º, 3º…). São folgas que se somam: na semana do domingo ele folga nos dois dias.',
  CYCLE_ONLY: 'Sem dia fixo: a folga anda conforme o ciclo, a partir da data de início.',
  FIXED_PLUS_SUNDAY_ROTATION: 'Duas folgas por semana (a semana começa no domingo). O domingo de folga segue o rodízio; os outros dias de folga de cada semana são escolhidos pelo gerente.',
};

/**
 * Qual domingo do mês é a folga extra, quando ninguém escolheu: o primeiro.
 */
export const DOMINGO_DO_MES_PADRAO = 1;

/** Um mês tem no máximo cinco domingos. */
export const DOMINGOS_NO_MES = 5;

/** "3º domingo" — para a tela e o resumo falarem como a equipe fala. */
export function ordinalDoDomingo(n: number): string {
  return `${Math.max(1, Math.trunc(n))}º domingo do mês`;
}

/**
 * Esta data é o **enésimo domingo do mês**?
 *
 * A regra da rede, dita pelo Alan: *"a folga é toda quinta e o colaborador tem
 * direito a 1 domingo no mês — 1º, 2º, 3º, 4º ou 5º"*. É uma folga que **se
 * soma** à fixa: na semana desse domingo a pessoa folga nos dois dias.
 *
 * O modelo anterior MOVIA a folga da quinta para o domingo naquela semana — e
 * era por isso que a quinta sumia da grade, que foi o relato.
 *
 * Mês sem 5º domingo simplesmente não tem a folga extra; forçar para o 4º seria
 * inventar um dia que ninguém combinou.
 */
export function ehDomingoDoMes(data: Date, ordinal: number | null | undefined): boolean {
  if (ordinal == null) return false;
  const n = Math.trunc(ordinal);
  if (!Number.isFinite(n) || n < 1 || n > DOMINGOS_NO_MES) return false;
  if (data.getUTCDay() !== 0) return false;
  return Math.floor((data.getUTCDate() - 1) / 7) + 1 === n;
}

/**
 * Em que semana DO MÊS a data cai: 0 = a 1ª semana, 1 = a 2ª, e assim por diante.
 *
 * A régua é o **domingo que abre a semana**, não o dia em si. Contar pelo dia
 * do mês (1–7, 8–14…) parece igual e não é: uma semana do calendário atravessa
 * a fronteira dos blocos, e aí o domingo dela podia cair num bloco e a terça em
 * outro. Quando isso acontecia, a semana ficava **sem folga nenhuma** — o
 * domingo não era de folga porque o bloco dele não era o do ciclo, e a terça
 * também não porque o bloco dela mandava folgar no domingo. Uma semana inteira
 * trabalhada, que é ilegal e que ninguém notaria olhando a grade.
 *
 * Com o domingo como régua, todos os dias da mesma semana recebem a mesma
 * decisão — e a promessa "uma folga por semana" se mantém.
 */
export function semanaDoMes(data: Date): number {
  const domingo = new Date(soData(data));
  domingo.setUTCDate(domingo.getUTCDate() - domingo.getUTCDay());
  return Math.floor((domingo.getUTCDate() - 1) / 7);
}

/**
 * O dia da semana em que a folga FIXA cai — igual em todas as semanas.
 *
 * Antes esta função também decidia o domingo, movendo a folga da semana para
 * ele. Agora o domingo é uma folga **a mais** (ver `ehDomingoDoMes`), então o
 * dia fixo não muda nunca: é o que faz "folga toda quinta" ser verdade em todas
 * as semanas do mês, inclusive na do domingo.
 */
export function diaDeFolgaNaSemana(
  modo: ModoDeFolga,
  weeklyOffDay: number,
  inicioDaVigencia: Date,
  data: Date,
): number {
  void modo; void inicioDaVigencia; void data;
  return ((Math.trunc(weeklyOffDay) % 7) + 7) % 7;
}

/**
 * A folga da pessoa em uma frase — para a lista de Pessoas dizer o que está
 * cadastrado sem obrigar a abrir cada colaborador.
 */
export function resumoDaFolga(
  modo: ModoDeFolga,
  weeklyOffDay: number | null,
  sundayOfMonth: number | null,
  rodizio?: RodizioGravado | null,
): string {
  if (modo === 'CYCLE_ONLY') return 'folga pelo ciclo';
  if (modo === 'FIXED_PLUS_SUNDAY_ROTATION') return resumoDoRodizio(rodizio ?? {});
  const dia = weeklyOffDay != null ? DIAS_DA_SEMANA[weeklyOffDay] : null;
  if (!dia) return MODO_LABEL[modo].toLowerCase();
  if (modo === 'FIXED_PLUS_SUNDAY') {
    return `folga toda ${dia.toLowerCase()} + ${ordinalDoDomingo(sundayOfMonth ?? DOMINGO_DO_MES_PADRAO)}`;
  }
  return `folga ${dia.toLowerCase()}`;
}

/* ───────── 5x2 com DOMINGO EM RODÍZIO (v1.257.0) ─────────
 *
 * A única regra fixa é a do DOMINGO (Daniel, 28/12/2026): mulher folga um
 * domingo sim, um não; homem trabalha dois e folga o terceiro. Os demais dias
 * de folga quem define é o gerente — e a semana começa no domingo, com DUAS
 * folgas em cada uma.
 *
 * Por isso o cadastro guarda as SEMANAS DO RODÍZIO inteiras ("FTTFTTT|TTTFTTF"):
 * a primeira é a do domingo de folga, e cada semana tem os dias que o gerente
 * marcou. Nada de "dia fixo": se a folga da semana do domingo é na quarta e a
 * da outra é na terça e no sábado, é isso que fica gravado.
 */

export interface RodizioGravado {
  /** UM domingo de folga de referência (Date ou 'AAAA-MM-DD'). */
  sundayRefDate?: Date | string | null;
  /** As semanas do rodízio (dom→sáb em T/F), separadas por '|'. */
  rotationMask?: string | null;
}

/** 1 = folga todo domingo · 2 = um sim, um não · 3 = trabalha 2, folga o 3º. */
export const RODIZIOS_DE_DOMINGO = [2, 3, 1] as const;
export const ROTULO_DO_RODIZIO: Record<number, string> = {
  1: 'Folga todo domingo',
  2: 'Um domingo sim, um não',
  3: 'Trabalha 2 domingos, folga o 3º',
};
export const FOLGAS_POR_SEMANA = 2;

/** Rótulo de cada semana do rodízio, na ordem em que a tela as mostra. */
export function rotuloDaSemanaDoRodizio(indice: number, total: number): string {
  if (indice === 0) return total === 1 ? 'Toda semana (folga no domingo)' : 'Semana em que FOLGA o domingo';
  if (total === 2) return 'Semana em que TRABALHA o domingo';
  return `${indice}ª semana em que TRABALHA o domingo`;
}

/** As semanas da máscara; lista vazia quando não há máscara válida. */
export function semanasDaMascara(mask: string | null | undefined): string[] {
  const partes = String(mask ?? '').split('|').filter(Boolean);
  return partes.length >= 1 && partes.length <= 3 && partes.every((p) => /^[TF]{7}$/.test(p)) ? partes : [];
}

/** Máscara em branco para N semanas: só o domingo da primeira vem marcado. */
export function mascaraInicial(semanas: number): string {
  const n = Math.min(3, Math.max(1, Math.trunc(semanas) || 2));
  return Array.from({ length: n }, (_, i) => (i === 0 ? 'FTTTTTT' : 'TTTTTTT')).join('|');
}

/**
 * O que falta para a máscara valer — `null` quando está certa.
 *
 * A mesma conferência na tela e no servidor: domingo de folga só na primeira
 * semana, e exatamente duas folgas em cada uma.
 */
export function erroDaMascara(mask: string | null | undefined, semanas: number): string | null {
  const partes = semanasDaMascara(mask);
  if (partes.length === 0 || partes.length !== semanas) return 'Marque os dias de folga de cada semana do rodízio.';
  for (let i = 0; i < partes.length; i++) {
    const nome = rotuloDaSemanaDoRodizio(i, partes.length).toLowerCase();
    const domingoDeFolga = partes[i][0] === 'F';
    if (i === 0 && !domingoDeFolga) return 'Na primeira semana do rodízio o domingo é de folga.';
    if (i > 0 && domingoDeFolga) return `Na ${nome} o domingo não pode ser folga.`;
    const folgas = (partes[i].match(/F/g) ?? []).length;
    if (folgas < FOLGAS_POR_SEMANA) return `Falta marcar ${FOLGAS_POR_SEMANA - folgas} folga(s) na ${nome}.`;
    if (folgas > FOLGAS_POR_SEMANA) return `Há folga demais na ${nome}: são ${FOLGAS_POR_SEMANA} por semana.`;
  }
  return null;
}

function comoData(d: Date | string | null | undefined): Date | null {
  if (!d) return null;
  if (d instanceof Date) return Number.isNaN(d.getTime()) ? null : d;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
  const [y, m, dd] = d.split('-').map(Number);
  const x = new Date(Date.UTC(y, m - 1, dd));
  return x.getUTCMonth() === m - 1 && x.getUTCDate() === dd ? x : null;
}

function dataCurta(d: Date | string): string {
  const x = comoData(d);
  if (!x) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(x.getUTCDate())}/${p(x.getUTCMonth() + 1)}/${x.getUTCFullYear()}`;
}

/** O domingo que abre a semana da data (meia-noite UTC, em milissegundos). */
export function domingoDaSemana(data: Date): number {
  return soData(data) - data.getUTCDay() * 86_400_000;
}

/**
 * Em qual semana do rodízio a data cai (0 = a do domingo de folga).
 *
 * Conta em semanas inteiras a partir do domingo de referência — para a frente
 * e para trás. Sem referência, todas as datas caem na primeira semana.
 */
export function semanaDoRodizio(data: Date, r: RodizioGravado): number {
  const n = semanasDaMascara(r.rotationMask).length;
  const ref = comoData(r.sundayRefDate);
  if (n <= 1 || !ref) return 0;
  const semanas = Math.round((domingoDaSemana(data) - domingoDaSemana(ref)) / (7 * 86_400_000));
  return ((semanas % n) + n) % n;
}

/** A folga do rodízio cai neste dia? Sem máscara válida, ninguém folga (e o cadastro recusa gravar assim). */
export function folgaNoRodizio(data: Date, r: RodizioGravado): boolean {
  const partes = semanasDaMascara(r.rotationMask);
  if (partes.length === 0) return false;
  return partes[semanaDoRodizio(data, r)][data.getUTCDay()] === 'F';
}

/**
 * Os domingos que o gerente pode escolher como "primeiro domingo de folga":
 * os N seguintes ao início da vigência (N = semanas do rodízio). Qualquer
 * outro domingo é equivalente a um destes.
 */
export function domingosParaEscolher(aPartirDeISO: string, semanas: number): string[] {
  const inicio = comoData(aPartirDeISO);
  if (!inicio) return [];
  const n = Math.min(3, Math.max(1, Math.trunc(semanas) || 2));
  const primeiro = soData(inicio) + ((7 - inicio.getUTCDay()) % 7) * 86_400_000;
  return Array.from({ length: n }, (_, i) => new Date(primeiro + i * 7 * 86_400_000).toISOString().slice(0, 10));
}

/** Entre os domingos oferecidos, o que equivale à referência já gravada. */
export function domingoEquivalente(opcoes: string[], r: RodizioGravado): string | null {
  for (const o of opcoes) {
    const d = comoData(o);
    if (d && semanaDoRodizio(d, r) === 0) return o;
  }
  return null;
}

function diasDaSemanaEmTexto(semana: string): string {
  const nomes = [...semana].map((c, i) => (c === 'F' ? DIAS_DA_SEMANA[i].toLowerCase() : null)).filter(Boolean) as string[];
  return nomes.length <= 1 ? nomes.join('') : `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`;
}

/** O rodízio em uma frase — vai na lista de Pessoas e no texto do termo. */
export function resumoDoRodizio(r: RodizioGravado): string {
  const partes = semanasDaMascara(r.rotationMask);
  if (partes.length === 0) return 'domingo em rodízio';
  if (partes.length === 1) return `folga ${diasDaSemanaEmTexto(partes[0])}, toda semana`;
  const ref = r.sundayRefDate ? `, a contar do domingo ${dataCurta(r.sundayRefDate)}` : '';
  const regra = partes.length === 2 ? 'um domingo sim, um não' : 'trabalha 2 domingos e folga o 3º';
  const semanas = partes.map((p, i) => `${i === 0 ? 'na semana do domingo de folga' : partes.length === 2 ? 'na semana seguinte' : `na ${i}ª semana seguinte`}: ${diasDaSemanaEmTexto(p)}`);
  return `folgas em rodízio (${regra}${ref}) — ${semanas.join('; ')}`;
}
