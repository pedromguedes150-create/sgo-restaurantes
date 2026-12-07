/**
 * Meta — componente que não se aplica a uma unidade (v1.247.0). Servidor.
 * A regra e o porquê estão em `nao-se-aplica-regras.ts`. Sem migração: o mapa
 * mora num AppSetting (JSON unidade → componente → mês de início).
 */

import { prisma } from '@/lib/db/prisma';
import { audit } from '@/lib/audit';
import type { SessionUser } from '@/lib/auth/session';
import { MES_RE } from './vigencia-regras';
import { mesAtual } from './vigencia';
import {
  INICIO_MINIMO, MOTIVO_MIN_DISPENSA, definirDispensas, dispensadosNoMes, lerDispensas, nomeDoComponente, type MapaDeDispensas,
} from './nao-se-aplica-regras';

const KEY = 'META_NOT_APPLICABLE';

export async function carregarDispensas(): Promise<MapaDeDispensas> {
  const s = await prisma.appSetting.findUnique({ where: { key: KEY } });
  return lerDispensas(s?.value);
}

/** As chaves dispensadas de UMA unidade num mês — é o que `componentesDaMeta` lê. */
export async function dispensadosDaUnidade(unitId: string, yearMonth: string): Promise<Set<string>> {
  return new Set(dispensadosNoMes(await carregarDispensas(), unitId, yearMonth));
}

export interface DispensaDaTela { unitId: string; unitName: string; itens: { key: string; name: string; desde: string }[] }

/** O que a Configuração da Meta mostra: as unidades e o que cada uma tem dispensado. */
export async function dispensasParaATela(): Promise<{ unidades: { id: string; name: string }[]; dispensas: DispensaDaTela[] }> {
  const [mapa, unidades] = await Promise.all([
    carregarDispensas(),
    prisma.unit.findMany({ where: { active: true }, orderBy: { name: 'asc' }, select: { id: true, name: true } }),
  ]);
  const dispensas = unidades
    .filter((u) => mapa[u.id])
    .map((u) => ({ unitId: u.id, unitName: u.name, itens: Object.entries(mapa[u.id]).map(([key, desde]) => ({ key, name: nomeDoComponente(key), desde })).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')) }));
  return { unidades, dispensas };
}

export type ResultadoDaDispensa = { ok: true } | { ok: false; reason: 'FORBIDDEN' | 'INVALID' | 'SEM_MOTIVO' | 'NOT_FOUND' };

/** Grava a lista de componentes que não se aplicam a UMA unidade. Só o Administrador. */
export async function gravarDispensas(
  user: SessionUser,
  input: { unitId: string; componentes: string[]; desde: string; motivo: string },
  ctx: { ip?: string | null; userAgent?: string | null } = {},
): Promise<ResultadoDaDispensa> {
  if (user.role !== 'ADMIN') return { ok: false, reason: 'FORBIDDEN' };
  if (!input.unitId || !Array.isArray(input.componentes)) return { ok: false, reason: 'INVALID' };
  if (!MES_RE.test(input.desde) || input.desde < INICIO_MINIMO || input.desde > mesAtual()) return { ok: false, reason: 'INVALID' };
  if (String(input.motivo ?? '').trim().length < MOTIVO_MIN_DISPENSA) return { ok: false, reason: 'SEM_MOTIVO' };
  const unit = await prisma.unit.findUnique({ where: { id: input.unitId }, select: { id: true, name: true } });
  if (!unit) return { ok: false, reason: 'NOT_FOUND' };

  const antes = await carregarDispensas();
  const depois = definirDispensas(antes, unit.id, input.componentes.map(String), input.desde);
  const value = JSON.stringify(depois);
  await prisma.appSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
  await audit({
    userId: user.id, unitId: unit.id, action: 'META_NOT_APPLICABLE_SET', module: 'METAS', entity: 'unit', entityId: unit.id,
    metadata: { unidade: unit.name, antes: antes[unit.id] ?? {}, depois: depois[unit.id] ?? {}, desde: input.desde, motivo: String(input.motivo).trim() },
    ...ctx,
  });
  return { ok: true };
}
