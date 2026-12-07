/**
 * Meta — componente que NÃO SE APLICA a uma unidade (v1.247.0). PURO.
 *
 * Pedido do Daniel (07/12/2026, mensagem da gerente de Igarapé): a lanchonete não
 * tem comandas nem cofre, e a unidade de Vespasiano não faz gestão de troco (o
 * dinheiro fica na caixa registradora). Esses componentes entravam com 0% — o
 * sistema lia "não lançou" onde o certo é "não existe aqui" — e a nota da unidade
 * nunca passava de ~83%, por mais que o gerente fizesse tudo.
 *
 * A regra: o componente marcado SAI da conta daquela unidade, a partir de um mês.
 * Como a nota é Σ peso × % ÷ Σ peso do que contou (`pontuar`), o peso dele se
 * redistribui sozinho entre os demais, na mesma proporção. Ninguém ganha nota
 * cheia de graça e nenhuma tabela de pesos por unidade precisa ser mantida.
 *
 * Decisão do Daniel: vale a partir de NOVEMBRO/2026 (o mês da primeira apuração).
 */

import { COMPONENTES_DA_META, MES_RE } from './vigencia-regras';

/** Antes disto nenhuma dispensa vale: os meses já encerrados não são recalculados. */
export const INICIO_MINIMO = '2026-11';
export const MOTIVO_MIN_DISPENSA = 10;

/** Checklists são a base da operação de qualquer unidade: não se dispensam. */
export const COMPONENTES_DISPENSAVEIS: { key: string; name: string }[] = COMPONENTES_DA_META
  .filter((c) => c.key !== 'TASKS')
  .map((c) => ({ key: c.key, name: c.name }));
const DISPENSAVEL = new Set(COMPONENTES_DISPENSAVEIS.map((c) => c.key));

/** unidade → componente → mês em que a dispensa começa a valer ('AAAA-MM'). */
export type MapaDeDispensas = Record<string, Record<string, string>>;

/** O que estiver gravado vira um mapa limpo: só componente dispensável e mês válido. */
export function lerDispensas(valor: string | null | undefined): MapaDeDispensas {
  if (!valor) return {};
  let bruto: unknown;
  try { bruto = JSON.parse(valor); } catch { return {}; }
  if (!bruto || typeof bruto !== 'object' || Array.isArray(bruto)) return {};
  const out: MapaDeDispensas = {};
  for (const [unitId, comps] of Object.entries(bruto as Record<string, unknown>)) {
    if (!comps || typeof comps !== 'object' || Array.isArray(comps)) continue;
    const limpo: Record<string, string> = {};
    for (const [key, desde] of Object.entries(comps as Record<string, unknown>)) {
      if (DISPENSAVEL.has(key) && typeof desde === 'string' && MES_RE.test(desde)) limpo[key] = desde < INICIO_MINIMO ? INICIO_MINIMO : desde;
    }
    if (Object.keys(limpo).length > 0) out[unitId] = limpo;
  }
  return out;
}

/** O componente está dispensado nesta unidade NESTE mês? */
export function naoSeAplica(mapa: MapaDeDispensas, unitId: string, componente: string, yearMonth: string): boolean {
  const desde = mapa[unitId]?.[componente];
  return Boolean(desde) && desde <= yearMonth;
}

/** Os componentes dispensados da unidade no mês (chaves). */
export function dispensadosNoMes(mapa: MapaDeDispensas, unitId: string, yearMonth: string): string[] {
  return Object.keys(mapa[unitId] ?? {}).filter((k) => naoSeAplica(mapa, unitId, k, yearMonth)).sort();
}

/**
 * O mapa depois de gravar a lista de UMA unidade.
 * Componente que já estava dispensado MANTÉM o mês original (regravar a lista não
 * pode mudar um mês já apurado); o novo entra em `desde`; o que saiu da lista volta a valer.
 */
export function definirDispensas(mapa: MapaDeDispensas, unitId: string, componentes: string[], desde: string): MapaDeDispensas {
  const atuais = mapa[unitId] ?? {};
  const inicio = desde < INICIO_MINIMO ? INICIO_MINIMO : desde;
  const novo: Record<string, string> = {};
  for (const k of [...new Set(componentes)].filter((c) => DISPENSAVEL.has(c)).sort()) novo[k] = atuais[k] ?? inicio;
  const out: MapaDeDispensas = { ...mapa };
  if (Object.keys(novo).length > 0) out[unitId] = novo; else delete out[unitId];
  return out;
}

/** Os meses que a tela oferece: de novembro/2026 até o mês corrente. */
export function mesesDaDispensa(mesAtual: string): string[] {
  const out: string[] = [];
  let [y, m] = INICIO_MINIMO.split('-').map(Number);
  while (`${y}-${String(m).padStart(2, '0')}` <= mesAtual && out.length < 60) {
    out.push(`${y}-${String(m).padStart(2, '0')}`);
    m += 1; if (m > 12) { m = 1; y += 1; }
  }
  return out.length > 0 ? out : [INICIO_MINIMO];
}

export const nomeDoComponente = (key: string) => COMPONENTES_DISPENSAVEIS.find((c) => c.key === key)?.name ?? key;
