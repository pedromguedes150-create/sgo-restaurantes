/**
 * Agendador dos termos de horário (v1.253.0): de 3 em 3 minutos pergunta ao
 * ZapSign se os termos pendentes foram assinados, recusados ou venceram.
 * Consulta em vez de webhook de propósito: os webhooks da conta do ZapSign
 * apontam para o sistema do RH e não devem ser mexidos.
 */
let agendado = false;
export function agendarTermosDeEscala(): void {
  if (agendado) return;
  agendado = true;
  const rodar = async () => {
    try {
      const { integracaoLigada } = await import('@/lib/zapsign/config');
      if (!(await integracaoLigada())) return;
      const { verificarTermos } = await import('./termos');
      await verificarTermos();
    } catch (e) { console.error('[termos-escala] falha na verificação:', e); }
  };
  setTimeout(() => { void rodar(); }, 90_000);
  setInterval(() => { void rodar(); }, 3 * 60 * 1000);
}
