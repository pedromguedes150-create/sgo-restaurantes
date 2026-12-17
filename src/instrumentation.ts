/**
 * Scheduler interno do servidor (Next.js instrumentation hook).
 * - Manutenção diária das tarefas (backfill + "não realizada"), no boot e a cada 30 min.
 * - Sincronização automática do RH 1x por DIA de Brasília, a partir das 05h
 *   (controlada por log de auditoria, robusta a reinícios: no boot roda se o
 *   dia ainda não teve; de hora em hora confere de novo). v1.142.2 — antes era
 *   "23h desde a última", que escorregava de horário e podia pular um dia.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;

  const { ensureTaskMaintenance } = await import('@/lib/tasks/maintenance');
  const { ensureMaintenanceCategories } = await import('@/lib/occurrences/maintenance-categories');
  const { runDailyRhSync, deveRodarSyncAutomatico, RH_AUTO_SYNC_SUSPENSO, HORA_MINIMA_SYNC_BRT } = await import('@/lib/rh/sync');
  console.log(RH_AUTO_SYNC_SUSPENSO
    ? '[rh-sync] automático SUSPENSO (v1.132.2): nenhuma sincronização roda sozinha até a conferência dos colaboradores; só o botão manual.'
    : `[rh-sync] automático ATIVO: roda 1x por dia (Brasília) a partir das ${HORA_MINIMA_SYNC_BRT}h por unidade, protegido contra ausência/lista vazia/formato inesperado (ver rh-sync.integration.test.ts).`);
  const { reconcileAllTraining } = await import('@/lib/training');
  const { notifyDueSoonTasks } = await import('@/lib/tasks/notify');
  const { notifyDueSoonCommunications } = await import('@/lib/communications/notify');
  const { notifyUpcomingDueNotes } = await import('@/lib/notes/due');
  const { snapshotYesterdayAllUnits } = await import('@/lib/workforce');
  const { notifyDueManagerTasks } = await import('@/lib/manager-area');
  const { runDueMaintenancePlans } = await import('@/lib/maintenance');
  const { runDueVisitPlans } = await import('@/lib/supervisor/visit-plans');
  const { runWeeklyAdherenceDigest } = await import('@/lib/supervisor/digest');
  const { notifyManagersWithoutRecentFolga } = await import('@/lib/manager-schedule');
  const { despacharPendentes, consultarSituacoes } = await import('@/lib/rh/saida/despachante');
  const { recuperarAposReinicio } = await import('@/lib/rh/saida/fila');
  const { rhSaidaConfigurada } = await import('@/lib/rh/saida/config');

  /* Envio SGO→RH (v1.168.0): a fila é o que sobrevive a reinício — no boot o
     que ficou ENVIANDO/PARADO volta a PENDENTE; depois, a cada minuto, o
     despachante tenta o que estiver na hora. Sem token ele não toca em nada. */
  async function despacharRh(boot = false) {
    try {
      if (boot) {
        const n = await recuperarAposReinicio();
        if (n) console.log(`[rh-saida] ${n} evento(s) devolvido(s) à fila após o reinício`);
        console.log((await rhSaidaConfigurada())
          ? '[rh-saida] envio automático ao GBF-RH ATIVO (RH_WEBHOOK_TOKEN presente): despacho a cada minuto'
          : '[rh-saida] SEM RH_WEBHOOK_TOKEN: os eventos ficam pendentes na fila até o token ser configurado (pelo .env ou pela tela Envios ao RH)');
      }
      const r = await despacharPendentes();
      if (r.processados) console.log(`[rh-saida] ${r.processados} processado(s): ${r.enviados} enviado(s), ${r.erros} erro(s) de dados, ${r.adiados} adiado(s), ${r.esgotados} esgotado(s)${r.parado ? ' — PARADO (401)' : ''}`);
    } catch (e) { console.error('[rh-saida] falha no despacho:', e); }
  }
  async function situacoesRh() {
    try { const r = await consultarSituacoes(); if (r.consultados) console.log(`[rh-saida] situação consultada em ${r.consultados} evento(s), ${r.alterados} alterado(s)`); }
    catch (e) { console.error('[rh-saida] falha ao consultar situações:', e); }
  }

  async function maintainTraining() {
    try { await reconcileAllTraining(); } catch (e) { console.error('[training] falha na reconciliação:', e); }
  }
  async function checkDueSoon() {
    try { const n = await notifyDueSoonTasks(); if (n) console.log(`[tasks] ${n} aviso(s) de vencimento enviado(s)`); }
    catch (e) { console.error('[tasks] falha no aviso de vencimento:', e); }
    try { const m = await notifyDueManagerTasks(); if (m) console.log(`[minha-area] ${m} lembrete(s) de tarefa pessoal`); }
    catch (e) { console.error('[minha-area] falha nos lembretes:', e); }
  }
  async function checkCommunications() {
    try { const n = await notifyDueSoonCommunications(); if (n) console.log(`[comunicacao] ${n} lembrete(s) enviado(s)`); }
    catch (e) { console.error('[comunicacao] falha no lembrete:', e); }
  }
  async function checkNoteDueDates() {
    try { const r = await notifyUpcomingDueNotes(); if (r.notes + r.gas > 0) console.log(`[notas] ${r.notes + r.gas} boleto(s) a vencer avisados em ${r.units} unidade(s)`); }
    catch (e) { console.error('[notas] falha no aviso de vencimentos:', e); }
  }
  async function snapshotYesterday() {
    try { const r = await snapshotYesterdayAllUnits(); if (r.rows) console.log(`[mapa] snapshot de ontem: ${r.units} unidade(s), ${r.rows} registro(s)`); }
    catch (e) { console.error('[mapa] falha no snapshot diário:', e); }
  }
  async function checkMaintenance() {
    try { const r = await runDueMaintenancePlans(); if (r.notified) console.log(`[manutencao] ${r.notified} plano(s) preventivo(s) vencido(s) avisado(s)`); }
    catch (e) { console.error('[manutencao] falha no aviso preventivo:', e); }
  }
  async function checkSupervision() {
    try { const r = await runDueVisitPlans(); if (r.notified) console.log(`[supervisao] ${r.notified} visita(s) vencida(s) avisada(s)`); }
    catch (e) { console.error('[supervisao] falha no aviso de visita:', e); }
    try { const d = await runWeeklyAdherenceDigest(); if (d.ran) console.log(`[supervisao] resumo semanal de aderência: ${d.flagged} unidade(s) com alerta`); }
    catch (e) { console.error('[supervisao] falha no resumo semanal:', e); }
    try { const f = await notifyManagersWithoutRecentFolga(); if (f.notified) console.log(`[gerentes] ${f.notified} gerente(s) sem folga há 7+ dias — supervisor avisado`); }
    catch (e) { console.error('[gerentes] falha no alerta de folga:', e); }
  }

  async function maybeSyncRh(boot = false) {
    try {
      if (!(await deveRodarSyncAutomatico(new Date(), boot))) return;
      const r = await runDailyRhSync();
      if (r.ran) console.log(`[rh-sync] automático: ${r.units} unidade(s), +${r.created} novos, ${r.updated} atualizados`);
    } catch (e) {
      console.error('[rh-sync] falha no sync automático:', e);
    }
  }

  /* Só no boot, não em intervalo: é dado de REFERÊNCIA, não rotina. É
     idempotente (só age em tipo de manutenção sem nenhuma categoria), então
     repetir não faria efeito — e repetir de hora em hora daria a impressão
     errada de que é algo que precisa ser mantido. */
  async function semearCategoriasDeManutencao() {
    try { await ensureMaintenanceCategories(); }
    catch (e) { console.error('[ocorrencias] falha ao semear categorias de manutenção:', e); }
  }

  // primeira execução logo após o boot (sem bloquear o startup)
  setTimeout(() => {
    void semearCategoriasDeManutencao();
    void ensureTaskMaintenance(true);
    void maybeSyncRh(true);
    void maintainTraining();
    void checkDueSoon();
    void checkCommunications();
    void snapshotYesterday();
    void checkMaintenance();
    void checkSupervision();
    void checkNoteDueDates();
    void despacharRh(true);
    void situacoesRh();
  }, 15_000);

  /* v1.206.0 — saúde do servidor: mede de 2 em 2 min e avisa os Admins ANTES de falhar (disco, memória, banco). */
  const { verificarSaude } = await import('@/lib/monitor/saude');
  const checarSaude = async () => { try { await verificarSaude(); } catch (e) { console.error('[saude] falha na verificação:', e); } };
  setTimeout(() => { void checarSaude(); }, 60_000);
  setInterval(() => { void checarSaude(); }, 2 * 60 * 1000);

  // envio SGO→RH: fila a cada minuto · situação no RH de hora em hora
  setInterval(() => { void despacharRh(); }, 60 * 1000);
  /* v1.227.0 — Solicitação de Vagas: a fila de envio ao RH a cada 2 min e o lembrete do prazo de 1 dia útil de hora em hora.
     O import fica DENTRO do `=== 'nodejs'`: o retorno antecipado lá em cima não tira o módulo do pacote do Edge, e esta
     rotina alcança a sessão (jsonwebtoken), que o Edge não compila — foi o que derrubou o build da v1.227.0. */
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { agendarVagas } = await import('@/lib/vagas/agendador');
    agendarVagas();
    /* v1.233.0 — Pedidos de serviço: fila de envio a cada minuto e consulta aos destinos a cada 5 min (mesmo cuidado com o Edge). */
    const { agendarServicos } = await import('@/lib/servicos/agendador');
    agendarServicos();
    /* v1.253.0 — termos de mudança de horário: consulta o ZapSign a cada 3 min (inerte sem token/modelo). */
    const { agendarTermosDeEscala } = await import('@/lib/termos-escala/agendador');
    agendarTermosDeEscala();
  }
  setInterval(() => { void situacoesRh(); }, 60 * 60 * 1000);

  // tarefas: a cada 30 min · RH e treinamentos: de hora em hora · vencimento: a cada 10 min
  setInterval(() => { void ensureTaskMaintenance(true); }, 30 * 60 * 1000);
  setInterval(() => { void maybeSyncRh(); }, 60 * 60 * 1000);
  setInterval(() => { void maintainTraining(); }, 60 * 60 * 1000);
  setInterval(() => { void checkDueSoon(); }, 10 * 60 * 1000);
  setInterval(() => { void checkCommunications(); }, 60 * 60 * 1000);
  setInterval(() => { void snapshotYesterday(); }, 60 * 60 * 1000);
  setInterval(() => { void checkMaintenance(); }, 60 * 60 * 1000);
  setInterval(() => { void checkSupervision(); }, 60 * 60 * 1000);
  setInterval(() => { void checkNoteDueDates(); }, 60 * 60 * 1000);
}
