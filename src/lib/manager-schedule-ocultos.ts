/**
 * Escala de gerentes — quem está EM TREINAMENTO fica fora da escala.
 *
 * Pedido do Daniel (07/12/2026, print da Nova União): duas pessoas já têm
 * usuário de Gerente porque estão treinando para o cargo, mas ainda não são
 * gerentes — e apareciam na escala como "PEND." (sem folga lançada), ao lado
 * de quem responde pela unidade.
 *
 * O perfil do usuário NÃO muda (a pessoa segue usando o SGO como gerente): o
 * que se guarda é uma lista de ids ocultos da ESCALA. Quem está nela some da
 * grade, do "Hoje na rede", do relatório semanal, do Controle de gerentes e da
 * conta de "gerente sem folga" da meta — senão a unidade perderia pontos por
 * alguém para quem ninguém consegue lançar folga.
 *
 * Sem migração: a lista mora num AppSetting (JSON de ids).
 */

import { prisma } from '@/lib/db/prisma';
import { unitScopeWhere } from '@/lib/scope/unit-scope';
import { audit } from '@/lib/audit';
import type { SessionUser } from '@/lib/auth/session';

const KEY = 'MANAGER_SCHEDULE_HIDDEN';

/** PURA: o que estiver gravado vira uma lista de ids sem repetição e sem lixo. */
export function lerOcultos(valor: string | null | undefined): string[] {
  if (!valor) return [];
  try {
    const v: unknown = JSON.parse(valor);
    if (!Array.isArray(v)) return [];
    return [...new Set(v.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 64))];
  } catch {
    return [];
  }
}

/** PURA: a lista depois de ocultar (ou voltar a mostrar) uma pessoa. */
export function alternarOculto(atuais: string[], userId: string, oculto: boolean): string[] {
  const sem = atuais.filter((id) => id !== userId);
  return oculto ? [...sem, userId].sort() : sem;
}

export async function idsOcultosDaEscala(): Promise<string[]> {
  const s = await prisma.appSetting.findUnique({ where: { key: KEY } });
  return lerOcultos(s?.value);
}

/** Pedaço de `where` do usuário: tira da consulta quem está oculto da escala. */
export async function semOsOcultos(): Promise<{ id?: { notIn: string[] } }> {
  const ids = await idsOcultosDaEscala();
  return ids.length > 0 ? { id: { notIn: ids } } : {};
}

/** Os ocultos de UMA unidade, por nome — é por aqui que a tela oferece o "voltar a mostrar". */
export async function ocultosDaUnidade(unitId: string): Promise<{ userId: string; name: string }[]> {
  const ids = await idsOcultosDaEscala();
  if (ids.length === 0) return [];
  const us = await prisma.user.findMany({
    where: { id: { in: ids }, active: true, role: { in: ['MANAGER', 'COORDINATOR'] }, memberships: { some: { unitId } } },
    orderBy: { name: 'asc' },
    select: { id: true, name: true },
  });
  return us.map((u) => ({ userId: u.id, name: u.name }));
}

/**
 * Oculta (ou volta a mostrar) uma pessoa na escala de gerentes.
 *
 * A rota já exigiu `MANAGER_SCHEDULE / Editar`; aqui se confere o ESCOPO: o alvo
 * precisa ser gerente/coordenador de uma unidade que o autor enxerga.
 */
export async function ocultarDaEscala(actor: SessionUser, targetUserId: string, oculto: boolean) {
  if (!targetUserId) return { ok: false as const, reason: 'INVALID' as const };
  const alvo = await prisma.user.findFirst({
    where: {
      id: targetUserId,
      role: { in: ['MANAGER', 'COORDINATOR'] },
      memberships: { some: { ...unitScopeWhere(actor, 'unitId') } },
    },
    select: { id: true, name: true },
  });
  if (!alvo) return { ok: false as const, reason: 'FORBIDDEN' as const };

  const antes = await idsOcultosDaEscala();
  const depois = alternarOculto(antes, alvo.id, oculto);
  const value = JSON.stringify(depois);
  await prisma.appSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
  await audit({
    userId: actor.id,
    action: oculto ? 'MANAGER_SCHEDULE_HIDE' : 'MANAGER_SCHEDULE_SHOW',
    module: 'PEOPLE', entity: 'user', entityId: alvo.id,
    metadata: { manager: alvo.name, motivo: 'em treinamento' },
  });
  return { ok: true as const };
}
