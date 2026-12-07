import { prisma } from '@/lib/db/prisma';
import { unitScopeWhere } from '@/lib/scope/unit-scope';
import { ROLE_LABELS } from '@/lib/roles';
import type { SessionUser } from '@/lib/auth/session';
import { emLotes, PARALELO_POR_UNIDADE } from '@/lib/async/em-lotes';
import { componentesDaMeta, descontosDaMeta } from '@/lib/metas/componentes';
import { metaDaUnidade, metaDaUnidadeDoUsuario, metaIndividualDaUnidade } from '@/lib/metas/meta-por-usuario';
import { modoDaNotaIndividual, type ModoIndividual } from '@/lib/metas/nota-individual';
import { fatosDaUnidade } from '@/lib/metas/nota-individual-dados';
import { idsOcultosDaEscala } from '@/lib/manager-schedule-ocultos';
import { PERFIS_DA_BONIFICACAO } from '@/lib/metas/uso';
import { pontosDaNota, somarPontos, type LinhaDaUnidade, type LinhaDoGerente, type SomaDePontos } from '@/lib/metas/pontos';

/**
 * QUADRO DE PONTOS (v1.236.0) — leitura no servidor. Por unidade do alcance:
 * a MESMA `metaDaUnidade` (componentesDaMeta + descontosDaMeta) que dá a nota
 * em Metas, aberta em pontos. Por gerente/coordenador de cada unidade: a nota
 * oficial do mês — individual (plantão + participação) de dezembro/2026 em
 * diante, herdada da unidade antes disso.
 * Escopo por unidade SEMPRE no where. Só leitura.
 */
export interface QuadroDePontos {
  yearMonth: string;
  unidades: LinhaDaUnidade[];
  somaDasUnidades: SomaDePontos;
  gerentes: LinhaDoGerente[];
  modo: ModoIndividual;
}

export async function getQuadroDePontos(user: SessionUser, yearMonth: string, opts: { comGerentes: boolean }): Promise<QuadroDePontos> {
  const modo = modoDaNotaIndividual(yearMonth);
  const units = await prisma.unit.findMany({ where: { active: true, ...unitScopeWhere(user, 'id') }, orderBy: { name: 'asc' }, select: { id: true, name: true } });
  const unitIds = units.map((u) => u.id);
  const individual = opts.comGerentes && modo === 'OFICIAL';

  const emTreinamento = opts.comGerentes ? await idsOcultosDaEscala() : [];
  const [metas, membros] = await Promise.all([
    emLotes(units, PARALELO_POR_UNIDADE, async (u) => {
      const [comps, desc, fatos] = await Promise.all([componentesDaMeta(u.id, yearMonth), descontosDaMeta(u.id, yearMonth), individual ? fatosDaUnidade(u.id, yearMonth) : undefined]);
      return { meta: metaDaUnidade(u.id, u.name, comps, desc.lista), fatos };
    }),
    opts.comGerentes
      ? prisma.unitMembership.findMany({
          where: { unitId: { in: unitIds }, user: { active: true, role: { in: PERFIS_DA_BONIFICACAO }, ...(emTreinamento.length > 0 ? { id: { notIn: emTreinamento } } : {}) } },
          select: { unitId: true, user: { select: { id: true, name: true, role: true } } },
        })
      : [],
  ]);

  const unidades: LinhaDaUnidade[] = metas.map(({ meta }) => ({ unitId: meta.unitId, unitName: meta.unitName, ...pontosDaNota(meta) }));
  const gerentes: LinhaDoGerente[] = membros.flatMap((m) => {
    const da = metas.find((x) => x.meta.unitId === m.unitId);
    if (!da) return [];
    const vista = individual ? metaIndividualDaUnidade(da.meta, m.user.id, da.fatos) : metaDaUnidadeDoUsuario(da.meta, m.user.id);
    return [{
      userId: m.user.id, name: m.user.name, roleLabel: ROLE_LABELS[m.user.role] ?? m.user.role,
      unitId: da.meta.unitId, unitName: da.meta.unitName,
      leitura: vista.componentes.some((c) => c.individual) ? 'INDIVIDUAL' as const : 'HERDADA' as const,
      semHorario: !!vista.semHorario,
      ...pontosDaNota(vista),
    }];
  }).sort((a, b) => a.unitName.localeCompare(b.unitName, 'pt-BR') || b.notaPct - a.notaPct || a.name.localeCompare(b.name, 'pt-BR'));

  return { yearMonth, unidades: [...unidades].sort((a, b) => b.notaPct - a.notaPct || a.unitName.localeCompare(b.unitName, 'pt-BR')), somaDasUnidades: somarPontos(unidades), gerentes, modo };
}
