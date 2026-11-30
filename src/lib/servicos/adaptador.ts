/**
 * O ADAPTADOR — um só para os três destinos (SGE, SGTI, GMA), porque os três
 * expõem o mesmo contrato. Tudo sai do SERVIDOR; a chave vai só no cabeçalho
 * `x-sge-chave` e nunca entra em log, erro ou resposta.
 */
export interface Credencial { urlBase: string; chave: string }
export type Resposta = { status: number; corpo: unknown } | { rede: string };

const TIMEOUT_MS = 60_000;

async function chamar(c: Credencial, caminho: string, init: RequestInit): Promise<Resposta> {
  try {
    const res = await fetch(`${c.urlBase}${caminho}`, {
      ...init,
      headers: { 'x-sge-chave': c.chave, Accept: 'application/json', ...(init.headers ?? {}) },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
    });
    const texto = await res.text().catch(() => '');
    let corpo: unknown = texto;
    if (texto) { try { corpo = JSON.parse(texto); } catch { /* texto cru */ } }
    return { status: res.status, corpo };
  } catch (e) {
    const nome = e instanceof Error ? e.name : '';
    return { rede: nome === 'TimeoutError' || nome === 'AbortError' ? `O destino não respondeu em ${TIMEOUT_MS / 1000}s.` : 'Falha de rede ao chamar o destino.' };
  }
}

export interface FotoParaEnviar { nome: string; mime: string; conteudo: Buffer }

/**
 * `POST /chamados`. Com foto vai em multipart (campo `dados` com o JSON e os
 * arquivos em `fotos`): as fotos do SGO só abrem para quem está logado, então
 * não há link público para mandar. Sem foto, JSON simples com `fotos: []`.
 */
export function enviarPedido(c: Credencial, corpo: Record<string, unknown>, fotos: FotoParaEnviar[]): Promise<Resposta> {
  if (fotos.length === 0) {
    return chamar(c, '/chamados', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...corpo, fotos: [] }) });
  }
  const form = new FormData();
  form.set('dados', JSON.stringify(corpo));
  for (const f of fotos) form.append('fotos', new Blob([new Uint8Array(f.conteudo)], { type: f.mime }), f.nome);
  return chamar(c, '/chamados', { method: 'POST', body: form });
}

/** `GET /chamados?desde=` — o que mudou desde a última consulta. */
export const buscarDesde = (c: Credencial, desde: string) => chamar(c, `/chamados?desde=${encodeURIComponent(desde)}`, { method: 'GET' });

/** `GET /chamados?ids=` — até 500 por consulta. */
export const buscarPorIds = (c: Credencial, ids: string[]) => chamar(c, `/chamados?ids=${encodeURIComponent(ids.slice(0, 500).join(','))}`, { method: 'GET' });

/** `POST /chamados/{idExterno}/avaliacao`. */
export const enviarAvaliacao = (c: Credencial, id: string, nota: number, comentario: string | null) =>
  chamar(c, `/chamados/${encodeURIComponent(id)}/avaliacao`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nota, ...(comentario ? { comentario } : {}) }) });

/** `GET /opcoes` — só o GMA tem (tipos de serviço e unidades). */
export const buscarOpcoes = (c: Credencial) => chamar(c, '/opcoes', { method: 'GET' });
