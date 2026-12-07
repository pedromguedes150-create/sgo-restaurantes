/**
 * Desperdício — "Sem sobra hoje" (v1.248.0).
 *
 * Pedido do Daniel (07/12/2026): na lanchonete de Igarapé não há sobra todos os
 * dias, e o dia sem lançamento contava como "deixou de lançar" na meta. O gerente
 * agora DECLARA que não houve sobra: o dia conta como lançado (a regra de que
 * deixar de lançar pesa continua valendo — quem não declara nem lança perde o dia).
 *
 * A declaração é do DIA da unidade (vale para as duas frentes: não houve sobra
 * nenhuma), tem autor e hora, aparece na Conferência e fica na Auditoria — é uma
 * afirmação de alguém, não um zero inventado pelo sistema.
 *
 * Regras:
 *  - só o dia operacional de HOJE (o Administrador pode declarar um dia anterior,
 *    a mesma regra do lançamento — `podeLancarDiaAnterior`);
 *  - não se declara "sem sobra" num dia que JÁ TEM lançamento;
 *  - quem declarou por engano desfaz no mesmo dia; lançar depois apaga a declaração.
 */

import { prisma } from '@/lib/db/prisma';
import { audit } from '@/lib/audit';
import { assertUnitAccess, UnitScopeError } from '@/lib/scope/unit-scope';
import { currentOperationalDate } from '@/lib/date/operational';
import { podeLancarDiaAnterior } from './dia-anterior';
import type { SessionUser } from '@/lib/auth/session';

type Ctx = { ip?: string | null; userAgent?: string | null };
export type ResultadoSemSobra = { ok: true } | { ok: false; reason: 'FORBIDDEN' | 'INVALID' | 'DATA_SO_ADMIN' | 'JA_LANCADO' };

export interface SemSobraDoDia { porQuem: string; em: string }

/** A declaração do dia, se houver. */
export async function semSobraDoDia(unitId: string, operationalDate: string): Promise<SemSobraDoDia | null> {
  const r = await prisma.wasteNoneDay.findUnique({ where: { unitId_operationalDate: { unitId, operationalDate } } });
  return r ? { porQuem: r.createdByName, em: r.createdAt.toISOString() } : null;
}

/** O dia já tem lançamento em alguma das duas frentes? */
export async function diaTemLancamento(unitId: string, operationalDate: string): Promise<boolean> {
  const [rest, salg] = await Promise.all([
    prisma.wasteEntry.count({ where: { unitId, operationalDate } }),
    prisma.wasteSnackLaunch.count({ where: { unitId, operationalDate } }),
  ]);
  return rest + salg > 0;
}

async function diaPermitido(user: SessionUser, unitId: string, pedido?: string): Promise<{ ok: true; dia: string } | { ok: false; reason: 'FORBIDDEN' | 'INVALID' | 'DATA_SO_ADMIN' }> {
  try { assertUnitAccess(user, unitId); } catch (e) { if (e instanceof UnitScopeError) return { ok: false, reason: 'FORBIDDEN' }; throw e; }
  const unit = await prisma.unit.findUnique({ where: { id: unitId }, select: { timezone: true, cutoffHour: true } });
  if (!unit) return { ok: false, reason: 'INVALID' };
  const hoje = currentOperationalDate({ timezone: unit.timezone, cutoffHour: unit.cutoffHour });
  const dia = pedido ?? hoje;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia) || dia > hoje) return { ok: false, reason: 'INVALID' };
  if (dia !== hoje && !podeLancarDiaAnterior(user)) return { ok: false, reason: 'DATA_SO_ADMIN' };
  return { ok: true, dia };
}

export async function declararSemSobra(user: SessionUser, input: { unitId: string; operationalDate?: string }, ctx: Ctx = {}): Promise<ResultadoSemSobra> {
  const d = await diaPermitido(user, input.unitId, input.operationalDate);
  if (!d.ok) return d;
  if (await diaTemLancamento(input.unitId, d.dia)) return { ok: false, reason: 'JA_LANCADO' };
  const ja = await prisma.wasteNoneDay.findUnique({ where: { unitId_operationalDate: { unitId: input.unitId, operationalDate: d.dia } } });
  if (ja) return { ok: true };
  await prisma.wasteNoneDay.create({ data: { unitId: input.unitId, operationalDate: d.dia, createdById: user.id, createdByName: user.name } });
  await audit({ userId: user.id, unitId: input.unitId, action: 'WASTE_NONE_DECLARED', module: 'WASTE', entity: 'waste_none_day', entityId: `${input.unitId}|${d.dia}`, metadata: { dia: d.dia }, ...ctx });
  return { ok: true };
}

export async function desfazerSemSobra(user: SessionUser, input: { unitId: string; operationalDate?: string }, ctx: Ctx = {}): Promise<ResultadoSemSobra> {
  const d = await diaPermitido(user, input.unitId, input.operationalDate);
  if (!d.ok) return d;
  const r = await prisma.wasteNoneDay.deleteMany({ where: { unitId: input.unitId, operationalDate: d.dia } });
  if (r.count > 0) await audit({ userId: user.id, unitId: input.unitId, action: 'WASTE_NONE_UNDONE', module: 'WASTE', entity: 'waste_none_day', entityId: `${input.unitId}|${d.dia}`, metadata: { dia: d.dia }, ...ctx });
  return { ok: true };
}

/** O dia operacional de hoje da unidade ('' se a unidade não existe). */
export async function diaDeHoje(unitId: string): Promise<string> {
  const unit = await prisma.unit.findUnique({ where: { id: unitId }, select: { timezone: true, cutoffHour: true } });
  return unit ? currentOperationalDate({ timezone: unit.timezone, cutoffHour: unit.cutoffHour }) : '';
}

/** Lançou de verdade: a declaração de "sem sobra" daquele dia deixa de fazer sentido. Melhor esforço. */
export async function limparSemSobra(unitId: string, operationalDate: string): Promise<void> {
  await prisma.wasteNoneDay.deleteMany({ where: { unitId, operationalDate } }).catch(() => undefined);
}

/** Os dias declarados "sem sobra" de várias unidades num mês — chaves `unidade|dia` (Conferência). */
export async function diasSemSobra(unitIds: string[], yearMonth: string): Promise<Map<string, string>> {
  if (unitIds.length === 0) return new Map();
  const rs = await prisma.wasteNoneDay.findMany({ where: { unitId: { in: unitIds }, operationalDate: { startsWith: yearMonth } }, select: { unitId: true, operationalDate: true, createdByName: true } });
  return new Map(rs.map((r) => [`${r.unitId}|${r.operationalDate}`, r.createdByName]));
}
