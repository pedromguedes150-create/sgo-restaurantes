/**
 * APURAÇÃO DA BONIFICAÇÃO (v1.238.0) — o relatório executivo, sem banco.
 *
 * Pedido do Daniel (02/12/2026): a nota da UNIDADE e a nota do GERENTE lado a
 * lado — "um erro ou uma falta de lançamento deve descontar somente dele e não
 * da unidade" — num formato para apresentar à diretoria e fechar a bonificação.
 *
 * Duas notas, as duas já existentes:
 *  - da UNIDADE: a de Metas (`metaDaUnidade`), o resultado coletivo;
 *  - INDIVIDUAL do gerente (v1.215.0): checklists, desperdício, comandas e
 *    cofre pelos dias de plantão dele, comunicados e folga pelo que é dele.
 *
 * A BASE da bonificação é escolhida no relatório (individual ou unidade) —
 * nada aqui muda regra de meta: é composição das duas leituras. A bonificação
 * em reais é proporcional (valor cheio × nota), só quando o valor é informado.
 */
import type { MetaDaUnidade } from './meta-por-usuario';
import { rotuloCurto } from './meta-por-usuario';
import { pontosDaNota, somarPontos, type PontosDaNota, type SomaDePontos } from './pontos';
import type { ModoIndividual } from './nota-individual';

export type BaseDaBonificacao = 'INDIVIDUAL' | 'UNIDADE';
export const META_DA_BONIFICACAO = 80;

export interface ComponenteApurado { key: string; rotulo: string; weight: number; scorePct: number; /** Medido pela própria pessoa (plantão/participação). */ proprio: boolean }

export interface GerenteBruto {
  userId: string;
  name: string;
  roleLabel: string;
  unitId: string;
  /** A unidade vista por ele com os descontos dele (nota herdada). */
  herdada: MetaDaUnidade;
  /** A nota individual por plantão; nula quando não há como medir (mês anterior à regra, pessoa fora da escala). */
  individual: MetaDaUnidade | null;
}

export interface GerenteNaUnidade {
  userId: string;
  name: string;
  roleLabel: string;
  notaUnidadePct: number;
  notaIndividualPct: number | null;
  /** A nota que vale na base escolhida. */
  notaPct: number;
  /** Individual − unidade (p.p.); nulo sem nota individual. */
  diferenca: number | null;
  pontos: PontosDaNota;
  componentes: ComponenteApurado[];
  semHorario: boolean;
}

export interface UnidadeApurada {
  unitId: string;
  unitName: string;
  pontos: PontosDaNota;
  componentes: ComponenteApurado[];
  gerentes: GerenteNaUnidade[];
}

export interface GerenteApurado {
  userId: string;
  name: string;
  roleLabel: string;
  unidades: { unitId: string; unitName: string; notaUnidadePct: number; notaIndividualPct: number | null; notaPct: number }[];
  /** Média simples entre as unidades que ele cuida. */
  notaUnidadePct: number;
  notaIndividualPct: number | null;
  notaPct: number;
  diferenca: number | null;
  /** Onde ele mais perdeu pontos (na base escolhida). */
  maiorPerda: string | null;
  semHorario: boolean;
  /** Valor cheio × nota; nulo quando o valor cheio não foi informado. */
  bonus: number | null;
}

export interface Apuracao {
  base: BaseDaBonificacao;
  modo: ModoIndividual;
  /** Havia nota individual para medir neste mês? */
  temIndividual: boolean;
  valorCheio: number | null;
  unidades: UnidadeApurada[];
  gerentes: GerenteApurado[];
  resumo: {
    unidades: number;
    gerentes: number;
    notaMediaUnidades: number | null;
    notaMediaGerentes: number | null;
    gerentesNaMeta: number;
    unidadesNaMeta: number;
    pontos: SomaDePontos;
    bonusTotal: number | null;
    bonusCheio: number | null;
    /** Os componentes da rede, do pior aproveitamento para o melhor. */
    componentes: { key: string; rotulo: string; weight: number; mediaPct: number }[];
  };
  leituras: string[];
}

const media = (xs: number[]) => (xs.length ? Math.round(xs.reduce((s, x) => s + x, 0) / xs.length) : null);
const componentesDe = (m: MetaDaUnidade): ComponenteApurado[] => m.componentes.map((c) => ({ key: c.key, rotulo: rotuloCurto(c.key, c.name), weight: c.weight, scorePct: c.scorePct, proprio: !!c.individual }));

export function lerBase(v: string | undefined | null, temIndividual: boolean): BaseDaBonificacao {
  if (!temIndividual) return 'UNIDADE';
  return v === 'unidade' ? 'UNIDADE' : 'INDIVIDUAL';
}
/** "1.000,50", "1.200" ou "1000.5" → número positivo com centavos; qualquer outra coisa = sem valor. Ponto seguido de três dígitos é milhar. */
export function lerValorCheio(v: string | undefined | null): number | null {
  if (!v) return null;
  const limpo = v.trim().replace(/[R$\s]/g, '');
  const milhar = /^\d{1,3}(\.\d{3})+$/.test(limpo);
  const n = Number(limpo.includes(',') || milhar ? limpo.replace(/\./g, '').replace(',', '.') : limpo);
  return Number.isFinite(n) && n > 0 && n <= 1_000_000 ? Math.round(n * 100) / 100 : null;
}

export function montarApuracao(metas: MetaDaUnidade[], brutos: GerenteBruto[], opts: { base: BaseDaBonificacao; modo: ModoIndividual; valorCheio?: number | null }): Apuracao {
  const temIndividual = brutos.some((g) => g.individual);
  const base: BaseDaBonificacao = temIndividual ? opts.base : 'UNIDADE';
  const valorCheio = opts.valorCheio ?? null;

  const naUnidade = (g: GerenteBruto): GerenteNaUnidade => {
    const vale = base === 'INDIVIDUAL' && g.individual ? g.individual : g.herdada;
    return {
      userId: g.userId, name: g.name, roleLabel: g.roleLabel,
      notaUnidadePct: g.herdada.scorePct,
      notaIndividualPct: g.individual ? g.individual.scorePct : null,
      notaPct: vale.scorePct,
      diferenca: g.individual ? g.individual.scorePct - g.herdada.scorePct : null,
      pontos: pontosDaNota(vale),
      componentes: componentesDe(vale),
      semHorario: !!g.individual?.semHorario,
    };
  };

  const unidades: UnidadeApurada[] = metas.map((m) => ({
    unitId: m.unitId, unitName: m.unitName, pontos: pontosDaNota(m), componentes: componentesDe(m),
    gerentes: brutos.filter((g) => g.unitId === m.unitId).map(naUnidade).sort((a, b) => b.notaPct - a.notaPct || a.name.localeCompare(b.name, 'pt-BR')),
  })).sort((a, b) => b.pontos.notaPct - a.pontos.notaPct || a.unitName.localeCompare(b.unitName, 'pt-BR'));

  const ids = [...new Set(brutos.map((g) => g.userId))];
  const gerentes: GerenteApurado[] = ids.map((id) => {
    const meus = unidades.flatMap((u) => u.gerentes.filter((g) => g.userId === id).map((g) => ({ u, g })));
    const individuais = meus.map((x) => x.g.notaIndividualPct).filter((x): x is number => x != null);
    const notaUnidadePct = media(meus.map((x) => x.g.notaUnidadePct)) ?? 0;
    const notaIndividualPct = individuais.length === meus.length ? media(individuais) : null;
    const notaPct = media(meus.map((x) => x.g.notaPct)) ?? 0;
    const pior = meus.map((x) => x.g.pontos.maiorPerda).filter((x): x is NonNullable<typeof x> => !!x).sort((a, b) => b.perdidos - a.perdidos)[0];
    return {
      userId: id, name: meus[0].g.name, roleLabel: meus[0].g.roleLabel,
      unidades: meus.map((x) => ({ unitId: x.u.unitId, unitName: x.u.unitName, notaUnidadePct: x.g.notaUnidadePct, notaIndividualPct: x.g.notaIndividualPct, notaPct: x.g.notaPct })),
      notaUnidadePct, notaIndividualPct, notaPct,
      diferenca: notaIndividualPct == null ? null : notaIndividualPct - notaUnidadePct,
      maiorPerda: pior ? pior.name : null,
      semHorario: meus.some((x) => x.g.semHorario),
      bonus: valorCheio == null ? null : Math.round(valorCheio * notaPct) / 100,
    };
  }).sort((a, b) => b.notaPct - a.notaPct || a.name.localeCompare(b.name, 'pt-BR'));

  /* Componentes da rede: a média do % entre as unidades que o pontuaram. */
  const chaves = [...new Map(unidades.flatMap((u) => u.componentes).map((c) => [c.key, c])).values()];
  const componentes = chaves.map((c) => ({ key: c.key, rotulo: c.rotulo, weight: c.weight, mediaPct: media(unidades.flatMap((u) => u.componentes.filter((x) => x.key === c.key).map((x) => x.scorePct))) ?? 0 }))
    .sort((a, b) => a.mediaPct - b.mediaPct || b.weight - a.weight);

  const resumo: Apuracao['resumo'] = {
    unidades: unidades.length,
    gerentes: gerentes.length,
    notaMediaUnidades: media(unidades.map((u) => u.pontos.notaPct)),
    notaMediaGerentes: media(gerentes.map((g) => g.notaPct)),
    gerentesNaMeta: gerentes.filter((g) => g.notaPct >= META_DA_BONIFICACAO).length,
    unidadesNaMeta: unidades.filter((u) => u.pontos.notaPct >= META_DA_BONIFICACAO).length,
    pontos: somarPontos(unidades.map((u) => u.pontos)),
    bonusTotal: valorCheio == null ? null : Math.round(gerentes.reduce((s, g) => s + (g.bonus ?? 0), 0) * 100) / 100,
    bonusCheio: valorCheio == null ? null : Math.round(valorCheio * gerentes.length * 100) / 100,
    componentes,
  };

  const leituras: string[] = [];
  const melhorU = unidades[0]; const piorU = unidades[unidades.length - 1];
  if (melhorU) leituras.push(unidades.length > 1 && piorU !== melhorU
    ? `Melhor unidade: ${melhorU.unitName} (${melhorU.pontos.notaPct}%). Menor nota: ${piorU.unitName} (${piorU.pontos.notaPct}%).`
    : `${melhorU.unitName}: ${melhorU.pontos.notaPct}%.`);
  if (resumo.pontos.possiveis > 0) leituras.push(`A rede fez ${resumo.pontos.obtidos.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} de ${resumo.pontos.possiveis.toLocaleString('pt-BR')} pontos possíveis (${resumo.pontos.aproveitamentoPct}%); ${resumo.pontos.perdidos.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ficaram pelo caminho.`);
  const pior = componentes[0];
  if (pior && pior.mediaPct < 100) leituras.push(`Onde a rede mais perde: ${pior.rotulo} (média de ${pior.mediaPct}%, peso ${pior.weight}).`);
  if (gerentes.length) leituras.push(`${resumo.gerentesNaMeta} de ${gerentes.length} gerente(s) atingiram ${META_DA_BONIFICACAO}% ou mais. Melhor nota: ${gerentes[0].name} (${gerentes[0].notaPct}%).`);
  const acima = gerentes.filter((g) => (g.diferenca ?? 0) > 0).length; const abaixo = gerentes.filter((g) => (g.diferenca ?? 0) < 0).length;
  if (temIndividual) leituras.push(`Na nota individual, ${acima} gerente(s) ficam acima da nota da própria unidade e ${abaixo} ficam abaixo.`);
  const semHorario = gerentes.filter((g) => g.semHorario).map((g) => g.name);
  if (semHorario.length) leituras.push(`Sem horário na Escala de gerentes (tratados como de plantão todos os dias): ${semHorario.join(', ')}.`);

  return { base, modo: opts.modo, temIndividual, valorCheio, unidades, gerentes, resumo, leituras };
}
