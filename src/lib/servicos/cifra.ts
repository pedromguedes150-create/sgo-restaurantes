import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

/**
 * A chave de cada destino fica CIFRADA no banco (AES-256-GCM). A chave-mestra
 * sai do ambiente do servidor: `SERVICOS_CHAVE_MESTRA` ou, na falta dela, o
 * segredo do login (que todo ambiente já tem). Sem nenhum dos dois, nada é
 * gravado. Formato guardado: `v1.<iv>.<tag>.<dados>`, tudo em base64url.
 */
function mestra(): Buffer | null {
  const base = process.env.SERVICOS_CHAVE_MESTRA || process.env.JWT_ACCESS_SECRET || '';
  if (base.length < 16) return null;
  return createHash('sha256').update(`sgo-servicos:${base}`).digest();
}

export const cifraDisponivel = () => mestra() !== null;

export function cifrar(texto: string): string | null {
  const k = mestra();
  if (!k) return null;
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', k, iv);
  const dados = Buffer.concat([c.update(texto, 'utf8'), c.final()]);
  return ['v1', iv.toString('base64url'), c.getAuthTag().toString('base64url'), dados.toString('base64url')].join('.');
}

/** Nulo se a chave-mestra mudou ou o valor foi adulterado: o destino volta a pedir a chave. */
export function decifrar(guardado: string | null | undefined): string | null {
  const k = mestra();
  if (!k || !guardado) return null;
  const [v, iv, tag, dados] = guardado.split('.');
  if (v !== 'v1' || !iv || !tag || !dados) return null;
  try {
    const d = createDecipheriv('aes-256-gcm', k, Buffer.from(iv, 'base64url'));
    d.setAuthTag(Buffer.from(tag, 'base64url'));
    return Buffer.concat([d.update(Buffer.from(dados, 'base64url')), d.final()]).toString('utf8');
  } catch {
    return null;
  }
}
