import { prisma } from '@/lib/db/prisma';
import { audit } from '@/lib/audit';
import type { SessionUser } from '@/lib/auth/session';
import { estadoVazio, normalizarEstado, type EstadoDaApuracao } from './apuracao';

/**
 * APURAÇÃO SALVA POR MÊS (v1.243.0 — pedido do Daniel, 04/12/2026: "quero que
 * os ajustes fiquem salvos por mês"). Até aqui o valor com 100%, a base, os
 * recolhidos e os valores ajustados à mão moravam só na URL e sumiam ao reabrir
 * a aba. Agora o Administrador SALVA o estado do mês; quem abre a aba daquele
 * mês sem nada na URL cai no que foi salvo.
 *
 * Guarda só as ESCOLHAS (as mesmas da URL), nunca as notas nem os valores
 * calculados: a apuração continua sendo montada na hora, pelo mesmo caminho.
 * Uma linha por mês em `app_settings` (sem migração). Um salvo para a rede.
 */
const chave = (ym: string) => `METAS_APURACAO_${ym}`;
export const PODE_SALVAR_APURACAO = ['ADMIN', 'CEO'] as const;
export const podeSalvarApuracao = (user: Pick<SessionUser, 'role'>) => (PODE_SALVAR_APURACAO as readonly string[]).includes(user.role);

export interface ApuracaoSalva { estado: EstadoDaApuracao; salvoPorNome: string; salvoEm: string }

export async function lerApuracaoSalva(ym: string): Promise<ApuracaoSalva | null> {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(ym)) return null;
  const s = await prisma.appSetting.findUnique({ where: { key: chave(ym) } });
  if (!s) return null;
  try {
    const v = JSON.parse(s.value) as { estado?: Partial<EstadoDaApuracao>; salvoPorNome?: unknown; salvoEm?: unknown };
    const estado = normalizarEstado(v.estado ?? {});
    if (estadoVazio(estado)) return null;
    return { estado, salvoPorNome: typeof v.salvoPorNome === 'string' ? v.salvoPorNome : '', salvoEm: typeof v.salvoEm === 'string' ? v.salvoEm : '' };
  } catch {
    return null;
  }
}

type Ctx = { ip?: string | null; userAgent?: string | null };

export async function salvarApuracao(user: SessionUser, ym: string, bruto: Partial<EstadoDaApuracao>, ctx: Ctx = {}) {
  if (!podeSalvarApuracao(user)) return { ok: false as const, reason: 'FORBIDDEN' as const };
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(ym)) return { ok: false as const, reason: 'INVALID' as const };
  const estado = normalizarEstado(bruto);
  if (estadoVazio(estado)) return { ok: false as const, reason: 'VAZIO' as const };
  const antes = await lerApuracaoSalva(ym);
  const salva: ApuracaoSalva = { estado, salvoPorNome: user.name, salvoEm: new Date().toISOString() };
  const value = JSON.stringify(salva);
  await prisma.appSetting.upsert({ where: { key: chave(ym) }, create: { key: chave(ym), value }, update: { value } });
  await audit({ userId: user.id, action: 'METAS_APURACAO_SALVA', module: 'METAS', entity: 'apuracao', entityId: ym, metadata: { mes: ym, antes: antes?.estado ?? null, depois: estado }, ...ctx });
  return { ok: true as const, salva };
}

export async function apagarApuracaoSalva(user: SessionUser, ym: string, ctx: Ctx = {}) {
  if (!podeSalvarApuracao(user)) return { ok: false as const, reason: 'FORBIDDEN' as const };
  const antes = await lerApuracaoSalva(ym);
  await prisma.appSetting.deleteMany({ where: { key: chave(ym) } });
  if (antes) await audit({ userId: user.id, action: 'METAS_APURACAO_APAGADA', module: 'METAS', entity: 'apuracao', entityId: ym, metadata: { mes: ym, antes: antes.estado }, ...ctx });
  return { ok: true as const };
}
