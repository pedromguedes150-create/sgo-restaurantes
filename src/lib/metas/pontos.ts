/**
 * PONTOS DA META (v1.236.0) — a nota aberta em PONTOS, sem banco.
 *
 * A tela de Metas mostrava "52,7 de 90 pontos" ao lado de "49% da meta" sem
 * dizer como um vira o outro. Aqui a conta fica por extenso, para a unidade e
 * para cada gerente:
 *
 *   pontos possíveis (Σ peso do que foi medido)
 *   − pontos perdidos
 *   = pontos obtidos  → aproveitamento (obtidos ÷ possíveis)
 *   − descontos (fora do prazo, gerente sem folga)
 *   = nota final
 *
 * Nada é recalculado: os pontos saem da `MetaDaUnidade`, que é o mesmo
 * `pontuar` de Metas, do ranking e do Uso do SGO. O arredondamento por
 * componente (uma casa) é o da tabela "Composição da meta" — os dois quadros
 * mostram o mesmo número.
 */
import type { MetaDaUnidade } from './meta-por-usuario';

const d1 = (n: number) => Math.round(n * 10) / 10;

export interface PontosDaNota {
  /** Σ dos pesos dos componentes que contaram no mês. */
  possiveis: number;
  obtidos: number;
  perdidos: number;
  /** Obtidos ÷ possíveis, antes dos descontos (a "nota antes dos descontos"). */
  aproveitamentoPct: number;
  /** Quanto os descontos tiraram da nota (em pontos percentuais). */
  descontoPct: number;
  /** A nota final — a mesma de Metas. */
  notaPct: number;
  descontos: { name: string; total: number; detalhe?: string }[];
  /** Onde mais perdeu pontos. */
  maiorPerda: { name: string; perdidos: number; scorePct: number } | null;
}

export function pontosDaNota(m: Pick<MetaDaUnidade, 'componentes' | 'descontos' | 'scorePct' | 'notaAntesDosDescontos'>): PontosDaNota {
  const linhas = m.componentes.map((c) => {
    const obtidos = d1((c.weight * c.scorePct) / 100);
    return { name: c.name, weight: c.weight, obtidos, perdidos: d1(c.weight - obtidos), scorePct: c.scorePct };
  });
  const possiveis = linhas.reduce((s, l) => s + l.weight, 0);
  const obtidos = d1(linhas.reduce((s, l) => s + l.obtidos, 0));
  const pior = [...linhas].filter((l) => l.perdidos > 0).sort((a, b) => b.perdidos - a.perdidos)[0];
  return {
    possiveis,
    obtidos,
    perdidos: d1(possiveis - obtidos),
    aproveitamentoPct: m.notaAntesDosDescontos,
    descontoPct: Math.max(0, m.notaAntesDosDescontos - m.scorePct),
    notaPct: m.scorePct,
    descontos: m.descontos.map((d) => ({ name: d.name, total: d.total, detalhe: d.detalhe })),
    maiorPerda: pior ? { name: pior.name, perdidos: pior.perdidos, scorePct: pior.scorePct } : null,
  };
}

export interface LinhaDaUnidade extends PontosDaNota { unitId: string; unitName: string }
export interface LinhaDoGerente extends PontosDaNota {
  userId: string;
  name: string;
  roleLabel: string;
  unitId: string;
  unitName: string;
  /** INDIVIDUAL = medida pelos plantões e pela participação dele; HERDADA = a nota da unidade com os descontos dele. */
  leitura: 'INDIVIDUAL' | 'HERDADA';
  /** Sem horário na Escala de gerentes: foi tratado como de plantão todo dia. */
  semHorario: boolean;
}

export interface SomaDePontos {
  linhas: number;
  possiveis: number;
  obtidos: number;
  perdidos: number;
  /** Σ obtidos ÷ Σ possíveis — o aproveitamento do conjunto. */
  aproveitamentoPct: number | null;
  /** Média simples das notas finais (a "média da rede" do ranking). */
  notaMediaPct: number | null;
}

export function somarPontos(linhas: PontosDaNota[]): SomaDePontos {
  const possiveis = linhas.reduce((s, l) => s + l.possiveis, 0);
  const obtidos = d1(linhas.reduce((s, l) => s + l.obtidos, 0));
  return {
    linhas: linhas.length,
    possiveis,
    obtidos,
    perdidos: d1(possiveis - obtidos),
    aproveitamentoPct: possiveis > 0 ? Math.round((obtidos / possiveis) * 100) : null,
    notaMediaPct: linhas.length ? Math.round(linhas.reduce((s, l) => s + l.notaPct, 0) / linhas.length) : null,
  };
}

/** "52,7" — pontos sempre com vírgula e no máximo uma casa. */
export const pontosBR = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

/** A conta numa linha: "90 possíveis − 37,3 perdidos = 52,7 obtidos (59%) − 10 de desconto = 49%". */
export function contaPorExtenso(p: PontosDaNota): string {
  if (p.possiveis <= 0) return 'Nenhum componente com peso teve algo a medir no mês.';
  const base = `${pontosBR(p.possiveis)} possíveis − ${pontosBR(p.perdidos)} perdidos = ${pontosBR(p.obtidos)} obtidos (${p.aproveitamentoPct}%)`;
  return p.descontoPct > 0 ? `${base} − ${p.descontoPct} de desconto = ${p.notaPct}%` : `${base} = ${p.notaPct}%`;
}
