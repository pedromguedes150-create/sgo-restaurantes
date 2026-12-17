import { zapsignToken, zapsignUrl } from './config';

/**
 * TRANSPORTE DO ZAPSIGN — `Authorization: Bearer <token>`, JSON, teto de 25 s.
 * Só o que o termo de horário usa: criar documento a partir de um PDF, ler a
 * situação, recusar (cancelar) e baixar o arquivo assinado.
 */
export class ZapsignErro extends Error {
  constructor(message: string, public http: number | null = null) { super(message); }
}

async function chamar(metodo: 'GET' | 'POST', caminho: string, corpo?: unknown): Promise<{ status: number; json: Record<string, unknown> }> {
  const token = await zapsignToken();
  if (!token) throw new ZapsignErro('O token do ZapSign não está configurado.');
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 25_000);
  try {
    const res = await fetch(`${zapsignUrl()}${caminho}`, {
      method: metodo,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'SGO-Restaurante' },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      signal: ctrl.signal,
      cache: 'no-store',
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { status: res.status, json };
  } catch (e) {
    throw new ZapsignErro((e as Error)?.name === 'AbortError' ? 'O ZapSign não respondeu a tempo.' : 'Não foi possível falar com o ZapSign.');
  } finally {
    clearTimeout(t);
  }
}

function mensagemDoErro(status: number, json: Record<string, unknown>): string {
  if (status === 401 || status === 403) return 'O ZapSign recusou o token. Confira em Configurações → APIs & Integrações.';
  if (status === 429) return 'O ZapSign está limitando as chamadas; tente de novo em um minuto.';
  if (status >= 500) return 'O ZapSign está fora do ar no momento.';
  const detalhe = typeof json.detail === 'string' ? json.detail : typeof json.message === 'string' ? json.message : '';
  return `O ZapSign não aceitou o pedido (HTTP ${status})${detalhe ? `: ${detalhe.slice(0, 160)}` : ''}.`;
}

export interface SignatarioDoZapsign { token: string; sign_url: string; status: string; name: string; signed_at: string | null; external_id?: string | null }
export interface DocumentoDoZapsign { token: string; status: string; signed_file: string | null; rejected_reason: string | null; signers: SignatarioDoZapsign[] }

function lerDocumento(json: Record<string, unknown>): DocumentoDoZapsign {
  const signers = Array.isArray(json.signers) ? (json.signers as Record<string, unknown>[]) : [];
  return {
    token: String(json.token ?? ''),
    status: String(json.status ?? ''),
    signed_file: typeof json.signed_file === 'string' && json.signed_file ? json.signed_file : null,
    rejected_reason: typeof json.rejected_reason === 'string' && json.rejected_reason ? json.rejected_reason : null,
    signers: signers.map((s) => ({
      token: String(s.token ?? ''),
      sign_url: typeof s.sign_url === 'string' && s.sign_url ? s.sign_url : `https://app.zapsign.com.br/verificar/${String(s.token ?? '')}`,
      status: String(s.status ?? ''),
      name: String(s.name ?? ''),
      signed_at: typeof s.signed_at === 'string' && s.signed_at ? s.signed_at : null,
      external_id: typeof s.external_id === 'string' ? s.external_id : null,
    })),
  };
}

export interface NovoDocumento {
  nome: string;
  pdfBase64: string;
  externalId: string;
  limite: string; // AAAA-MM-DD
  signatarios: { nome: string; externalId: string; cpf?: string }[];
}

export async function criarDocumento(d: NovoDocumento): Promise<DocumentoDoZapsign> {
  const r = await chamar('POST', '/docs/', {
    name: d.nome.slice(0, 255),
    base64_pdf: d.pdfBase64,
    lang: 'pt-br',
    external_id: d.externalId,
    date_limit_to_sign: d.limite,
    allow_refuse_signature: true,
    folder_path: '/SGO Restaurante/Termos de horario',
    /* Ninguém recebe e-mail ou WhatsApp: o link de assinatura é entregue pelo
       SGO (tela do termo). O cadastro não tem contato do colaborador. */
    signers: d.signatarios.map((s) => ({ name: s.nome, external_id: s.externalId, lock_name: true, auth_mode: 'assinaturaTela', send_automatic_email: false, send_automatic_whatsapp: false })),
  });
  if (r.status < 200 || r.status >= 300) throw new ZapsignErro(mensagemDoErro(r.status, r.json), r.status);
  const doc = lerDocumento(r.json);
  if (!doc.token || doc.signers.length !== d.signatarios.length) throw new ZapsignErro('O ZapSign respondeu sem o documento esperado.', r.status);
  return doc;
}

export async function detalharDocumento(token: string): Promise<DocumentoDoZapsign> {
  const r = await chamar('GET', `/docs/${encodeURIComponent(token)}/`);
  if (r.status < 200 || r.status >= 300) throw new ZapsignErro(mensagemDoErro(r.status, r.json), r.status);
  return lerDocumento(r.json);
}

/** Cancela o documento no ZapSign (lá chama-se "recusar"). Falha não derruba quem chama. */
export async function recusarDocumento(token: string, motivo: string): Promise<boolean> {
  try {
    const r = await chamar('POST', '/refuse/', { doc_token: token, rejected_reason: motivo.slice(0, 250) || 'Cancelado no SGO' });
    return r.status >= 200 && r.status < 300;
  } catch { return false; }
}

/** Testa o token SEM criar nada: lista a primeira página de documentos. */
export async function testarZapsign(): Promise<{ aceito: boolean; http: number | null; mensagem: string }> {
  try {
    const r = await chamar('GET', '/docs/?page=1');
    if (r.status >= 200 && r.status < 300) return { aceito: true, http: r.status, mensagem: 'Token aceito pelo ZapSign.' };
    return { aceito: false, http: r.status, mensagem: mensagemDoErro(r.status, r.json) };
  } catch (e) {
    return { aceito: false, http: null, mensagem: e instanceof ZapsignErro ? e.message : 'Falha ao chamar o ZapSign.' };
  }
}

/** Baixa o PDF assinado (o link do ZapSign dura 60 minutos — por isso o SGO guarda a própria cópia). */
export async function baixarArquivo(url: string): Promise<Buffer | null> {
  if (!/^https:\/\//i.test(url)) return null;
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    /* Só guarda o que é PDF de verdade e cabe em 15 MB. */
    if (buf.byteLength === 0 || buf.byteLength > 15 * 1024 * 1024 || buf.subarray(0, 4).toString('latin1') !== '%PDF') return null;
    return buf;
  } catch { return null; }
}
