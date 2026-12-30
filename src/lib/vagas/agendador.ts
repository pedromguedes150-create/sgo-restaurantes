import { despacharVagas } from '@/lib/vagas/fila';
import { lembrarPrazoDoSupervisor, perguntarSeAindaPrecisa } from '@/lib/vagas/rotina';
import { sincronizarCandidatosDasVagas } from '@/lib/vagas/candidatos-da-vaga';

/**
 * Agendamento da Solicitação de Vagas (só Node — ver `instrumentation.ts`):
 * a fila de envio ao RH a cada 2 min e o lembrete do prazo de hora em hora.
 * Falha de uma rodada só vai ao log: a próxima tenta de novo.
 */
export function agendarVagas(): void {
  const fila = async () => { try { await despacharVagas(); } catch (e) { console.error('[vagas] falha na fila do RH:', e); } };
  const lembrete = async () => {
    try { await lembrarPrazoDoSupervisor(); } catch (e) { console.error('[vagas] falha no lembrete:', e); }
    try { await perguntarSeAindaPrecisa(); } catch (e) { console.error('[vagas] falha na confirmação de 30 dias:', e); }
  };
  /* v1.261.0 — a vaga acompanha o candidato: as listas do RH a cada 10 min. */
  const candidatos = async () => { try { await sincronizarCandidatosDasVagas(); } catch (e) { console.error('[vagas] falha ao acompanhar os candidatos:', e instanceof Error ? e.message : 'erro'); } };
  setTimeout(() => { void fila(); void lembrete(); }, 45_000);
  setTimeout(() => { void candidatos(); }, 90_000);
  setInterval(() => { void candidatos(); }, 10 * 60 * 1000);
  setInterval(() => { void fila(); }, 2 * 60 * 1000);
  setInterval(() => { void lembrete(); }, 60 * 60 * 1000);
}
