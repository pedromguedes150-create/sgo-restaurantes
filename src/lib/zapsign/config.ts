import { prisma } from '@/lib/db/prisma';
import { audit } from '@/lib/audit';
import type { SessionUser } from '@/lib/auth/session';
import { validarModelo } from '@/lib/termos-escala/regras';

/**
 * CONFIGURAÇÃO DO ZAPSIGN (v1.253.0) — token e texto do termo.
 *
 * O token entra pela tela (Configurações → APIs & Integrações) e fica em
 * `app_settings`; o `.env` (`ZAPSIGN_API_TOKEN`), se existir, vence — o mesmo
 * desenho do token de saída do RH. O valor nunca volta inteiro para a tela nem
 * entra na Auditoria: só mascarado.
 */
type Ctx = { ip?: string | null; userAgent?: string | null };
export const CHAVE_TOKEN = 'ZAPSIGN_API_TOKEN';
export const CHAVE_MODELO = 'ZAPSIGN_TERM_MODEL';
const URL_PADRAO = 'https://api.zapsign.com.br/api/v1';
export const TOKEN_MIN = 16;

const PODE = (role: string) => role === 'ADMIN' || role === 'CEO';

export function zapsignUrl(): string {
  return (process.env.ZAPSIGN_API_URL || URL_PADRAO).replace(/\/+$/, '');
}

async function valor(key: string): Promise<string> {
  const r = await prisma.appSetting.findUnique({ where: { key } }).catch(() => null);
  return (r?.value ?? '').trim();
}

export async function zapsignToken(): Promise<string> {
  return (process.env.ZAPSIGN_API_TOKEN ?? '').trim() || (await valor(CHAVE_TOKEN));
}
export async function origemDoTokenZapsign(): Promise<'servidor' | 'tela' | 'nenhum'> {
  if ((process.env.ZAPSIGN_API_TOKEN ?? '').trim()) return 'servidor';
  return (await valor(CHAVE_TOKEN)) ? 'tela' : 'nenhum';
}
export async function modeloDoTermo(): Promise<string> {
  return valor(CHAVE_MODELO);
}
/** Ligada = há token E há texto do termo salvo. Sem os dois, a escala segue como sempre foi. */
export async function integracaoLigada(): Promise<boolean> {
  const [t, m] = await Promise.all([zapsignToken(), modeloDoTermo()]);
  return Boolean(t && m);
}

export function mascarar(t: string): string {
  if (!t) return '—';
  return t.length <= 12 ? `${t.slice(0, 2)}…${t.slice(-2)}` : `${t.slice(0, 6)}…${t.slice(-4)}`;
}

export type ResultadoDaConfig = { ok: true; mascarado?: string } | { ok: false; reason: 'FORBIDDEN' | 'INVALID'; message?: string };

export async function definirTokenZapsign(user: SessionUser, token: string, ctx: Ctx = {}): Promise<ResultadoDaConfig> {
  if (!PODE(user.role)) return { ok: false, reason: 'FORBIDDEN' };
  const t = String(token ?? '').trim();
  if (t.length < TOKEN_MIN || /\s/.test(t)) return { ok: false, reason: 'INVALID', message: `Cole o token inteiro (mínimo ${TOKEN_MIN} caracteres, sem espaços).` };
  await prisma.appSetting.upsert({ where: { key: CHAVE_TOKEN }, create: { key: CHAVE_TOKEN, value: t }, update: { value: t } });
  await audit({ userId: user.id, action: 'ZAPSIGN_TOKEN_SET', module: 'CONFIG', metadata: { token: mascarar(t) }, ...ctx });
  return { ok: true, mascarado: mascarar(t) };
}

export async function removerTokenZapsign(user: SessionUser, ctx: Ctx = {}): Promise<ResultadoDaConfig> {
  if (!PODE(user.role)) return { ok: false, reason: 'FORBIDDEN' };
  await prisma.appSetting.deleteMany({ where: { key: CHAVE_TOKEN } });
  await audit({ userId: user.id, action: 'ZAPSIGN_TOKEN_REMOVED', module: 'CONFIG', ...ctx });
  return { ok: true, mascarado: '—' };
}

export async function salvarModeloDoTermo(user: SessionUser, modelo: string, ctx: Ctx = {}): Promise<ResultadoDaConfig> {
  if (!PODE(user.role)) return { ok: false, reason: 'FORBIDDEN' };
  const t = String(modelo ?? '').replace(/\r/g, '').trim();
  /* Texto vazio DESLIGA a exigência do termo — é escolha explícita, auditada. */
  if (!t) {
    await prisma.appSetting.deleteMany({ where: { key: CHAVE_MODELO } });
    await audit({ userId: user.id, action: 'ZAPSIGN_TERM_MODEL_REMOVED', module: 'CONFIG', ...ctx });
    return { ok: true };
  }
  const erro = validarModelo(t);
  if (erro) return { ok: false, reason: 'INVALID', message: erro };
  await prisma.appSetting.upsert({ where: { key: CHAVE_MODELO }, create: { key: CHAVE_MODELO, value: t }, update: { value: t } });
  await audit({ userId: user.id, action: 'ZAPSIGN_TERM_MODEL_SET', module: 'CONFIG', metadata: { caracteres: t.length }, ...ctx });
  return { ok: true };
}
