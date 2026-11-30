import { despacharServicos, sincronizarServicos } from '@/lib/servicos/fila';

/**
 * Agendamento dos Pedidos de serviço (só Node — ver `instrumentation.ts`):
 * a fila de envio a cada minuto e a consulta aos destinos a cada 5 minutos.
 * Falha de uma rodada só vai ao log: a próxima tenta de novo.
 */
export function agendarServicos(): void {
  const fila = async () => { try { await despacharServicos(); } catch (e) { console.error('[servicos] falha na fila:', e instanceof Error ? e.message : ''); } };
  const consulta = async () => { try { await sincronizarServicos(); } catch (e) { console.error('[servicos] falha na consulta:', e instanceof Error ? e.message : ''); } };
  setTimeout(() => { void fila(); void consulta(); }, 50_000);
  setInterval(() => { void fila(); }, 60 * 1000);
  setInterval(() => { void consulta(); }, 5 * 60 * 1000);
}
