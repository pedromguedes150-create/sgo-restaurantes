import { prisma } from '@/lib/db/prisma';
import { unitScopeWhere } from '@/lib/scope/unit-scope';
import { ROLE_LABELS } from '@/lib/roles';
import type { SessionUser } from '@/lib/auth/session';
import { emLotes, PARALELO_POR_UNIDADE } from '@/lib/async/em-lotes';
import { componentesDaMeta, descontosDaMeta } from '@/lib/metas/componentes';
import { metaDaUnidade, metaDaUnidadeDoUsuario, metaIndividualDaUnidade } from '@/lib/metas/meta-por-usuario';
import { modoDaNotaIndividual } from '@/lib/metas/nota-individual';
import { fatosDaUnidade } from '@/lib/metas/nota-individual-dados';
import { idsOcultosDaEscala } from '@/lib/manager-schedule-ocultos';
import { PERFIS_DA_BONIFICACAO } from '@/lib/metas/uso';
import { montarApuracao, recortarApuracao, type Apuracao, type BaseDaBonificacao, type GerenteBruto, type RecorteDaApuracao } from '@/lib/metas/apuracao';

export type ApuracaoComRecorte = Apuracao & Pick<RecorteDaApuracao, 'opcoes' | 'fora'>;

/**
 * APURAÇÃO DA BONIFICAÇÃO — leitura no servidor (v1.238.0). Por unidade do
 * alcance, a MESMA meta de Metas; por gerente/coordenador, as duas leituras
 * (herdada da unidade e individual por plantão). Escopo por unidade no where.
 * Só leitura: nada é gravado e nenhuma regra de meta muda.
 */
export async function getApuracao(user: SessionUser, yearMonth: string, opts: { base?: string | null; valorCheio?: number | null; foraUnidades?: string[]; foraGerentes?: string[] }): Promise<ApuracaoComRecorte> {
  const modo = modoDaNotaIndividual(yearMonth);
  const medeIndividual = modo !== 'DESLIGADA';
  const units = await prisma.unit.findMany({ where: { active: true, ...unitScopeWhere(user, 'id') }, orderBy: { name: 'asc' }, select: { id: true, name: true } });

  /* v1.248.1 — em treinamento (oculto da Escala de gerentes): fora da apuração também. */
  const emTreinamento = await idsOcultosDaEscala();
  const [metas, membros] = await Promise.all([
    emLotes(units, PARALELO_POR_UNIDADE, async (u) => {
      const [comps, desc, fatos] = await Promise.all([componentesDaMeta(u.id, yearMonth), descontosDaMeta(u.id, yearMonth), medeIndividual ? fatosDaUnidade(u.id, yearMonth) : undefined]);
      return { meta: metaDaUnidade(u.id, u.name, comps, desc.lista), fatos };
    }),
    prisma.unitMembership.findMany({
      where: { unitId: { in: units.map((u) => u.id) }, user: { active: true, role: { in: PERFIS_DA_BONIFICACAO }, ...(emTreinamento.length > 0 ? { id: { notIn: emTreinamento } } : {}) } },
      select: { unitId: true, user: { select: { id: true, name: true, role: true } } },
    }),
  ]);

  const brutos: GerenteBruto[] = membros.flatMap((m) => {
    const da = metas.find((x) => x.meta.unitId === m.unitId);
    if (!da) return [];
    const ind = da.fatos ? metaIndividualDaUnidade(da.meta, m.user.id, da.fatos) : null;
    return [{
      userId: m.user.id, name: m.user.name, roleLabel: ROLE_LABELS[m.user.role] ?? m.user.role, unitId: m.unitId,
      herdada: metaDaUnidadeDoUsuario(da.meta, m.user.id),
      /* Só é "individual" quando algum componente foi de fato medido por ele; senão a função devolve a herdada. */
      individual: ind && ind.componentes.some((c) => c.individual) ? ind : null,
    }];
  });

  /* v1.241.0 — o que foi recolhido sai ANTES da conta: médias, pontos e bonificação são só de quem ficou. */
  const r = recortarApuracao(metas.map((m) => m.meta), brutos, { unidades: opts.foraUnidades ?? [], gerentes: opts.foraGerentes ?? [] });
  const temIndividual = r.brutos.some((g) => g.individual);
  const base: BaseDaBonificacao = !temIndividual || opts.base === 'unidade' ? 'UNIDADE' : 'INDIVIDUAL';
  return { ...montarApuracao(r.metas, r.brutos, { base, modo, valorCheio: opts.valorCheio }), opcoes: r.opcoes, fora: r.fora };
}
