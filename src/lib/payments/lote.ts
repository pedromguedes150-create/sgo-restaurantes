/**
 * Lote de Pagamentos (v1.231.0) — PURO, importável pela tela e pelo servidor.
 *
 * O servidor aceita no máximo `MAX_BATCH` por chamada (uma requisição gigante
 * seguraria o servidor), mas a lista carrega bem mais que isso. Antes a tela
 * mandava tudo de uma vez e o gestor que marcava as 500 recebia "Máximo de
 * 200 por vez". Agora a TELA reparte: quem aprova não precisa saber do teto.
 */
export const MAX_BATCH = 200;

/** Reparte os ids em pedaços de até `tamanho`, na ordem, sem repetir. */
export function repartir(ids: string[], tamanho: number = MAX_BATCH): string[][] {
  const unicos = [...new Set(ids)];
  const n = Math.max(1, Math.floor(tamanho));
  const partes: string[][] = [];
  for (let i = 0; i < unicos.length; i += n) partes.push(unicos.slice(i, i + n));
  return partes;
}

export type ResultadoDoLote = {
  /** Quantos o servidor confirmou, somando todas as partes. */
  feitos: number;
  /** Quantos o servidor recusou um a um (já resolvidos por outra pessoa, fora do perfil…). */
  falhas: number;
  /** Quantos chegaram a ser enviados. */
  enviados: number;
  /** Uma parte inteira falhou (rede, sessão): o envio PAROU ali. */
  erro: string | null;
};

/**
 * Envia as partes UMA POR VEZ (em paralelo, duas aprovações da mesma leva
 * disputariam o banco). Se uma parte falha inteira, para e devolve o que já
 * foi feito — o que passou está gravado e não é desfeito.
 */
export async function enviarEmPartes(
  ids: string[],
  enviar: (parte: string[]) => Promise<{ ok: boolean; feitos?: number; falhas?: number; erro?: string }>,
  aoAvancar?: (enviados: number, total: number) => void,
): Promise<ResultadoDoLote> {
  const partes = repartir(ids);
  const total = partes.reduce((s, p) => s + p.length, 0);
  const r: ResultadoDoLote = { feitos: 0, falhas: 0, enviados: 0, erro: null };
  for (const parte of partes) {
    aoAvancar?.(r.enviados, total);
    let resp: Awaited<ReturnType<typeof enviar>>;
    try {
      resp = await enviar(parte);
    } catch {
      r.erro = 'Falha de conexão no meio do lote.';
      return r;
    }
    if (!resp.ok) { r.erro = resp.erro ?? 'Falha ao processar o lote.'; return r; }
    r.enviados += parte.length;
    r.feitos += resp.feitos ?? 0;
    r.falhas += resp.falhas ?? 0;
  }
  return r;
}
