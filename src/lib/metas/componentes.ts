import type { ComponenteDaMeta, DescontoDaMeta } from './pontuacao';
import { carregarConfigDaMeta } from './vigencia';
import { escalaDeGerentesComoComponente } from './vigencia-regras';

/**
 * OS COMPONENTES DA META (v1.174.0) — uma lista só, lida pela nota e pelo
 * detalhamento. Cada componente lê o seu módulo (a MESMA função que a tela do
 * módulo usa) e o peso configurado em Metas → Configuração da Meta.
 *
 * Imports dinâmicos de propósito: `training`, `communications/meta` e
 * `evaluation` importam a nota (`tasks/summary`) por outros caminhos, e um
 * import estático aqui fecharia o ciclo.
 */

export const NOME_CHECKLISTS = 'Checklists do dia';

export async function componentesDaMeta(unitId: string, yearMonth: string): Promise<ComponenteDaMeta[]> {
  const [{ getTrainingMonthStats }, { getCommunicationMonthStats }, { getEvaluationMonthStats }, cfg, { getUtensilsCoverage }, { getCertificatesCoverage }, { getOperationalAuditCoverage }] = await Promise.all([
    import('@/lib/training'), import('@/lib/communications/meta'), import('@/lib/people/evaluation'), import('./config'), import('@/lib/utensilios/inventario'), import('@/lib/certificates/auditoria'), import('@/lib/auditoria-operacional/auditoria'),
  ]);
  /* v1.180.0 — peso e status VIGENTES NO MÊS pedido, numa leitura só (mês fechado = os valores que valiam nele). */
  const vig = await carregarConfigDaMeta(yearMonth);
  /* v1.247.0 — o que NÃO SE APLICA a esta unidade neste mês sai da lista (e, com isso, da conta). */
  const dispensados = await import('./nao-se-aplica').then((m) => m.dispensadosDaUnidade(unitId, yearMonth));
  const [tasks, t, c, e, w, cm, cash, sch, canc, st, inv, ut, cert, opNotes, opGas, opOil, opPay, ml] = await Promise.all([
    cfg.getChecklistsCoverage(unitId, yearMonth),
    getTrainingMonthStats(unitId, yearMonth),
    getCommunicationMonthStats(unitId, yearMonth),
    getEvaluationMonthStats(unitId, yearMonth),
    cfg.getWasteCoverage(unitId, yearMonth),
    cfg.getCommandsCoverage(unitId, yearMonth),
    cfg.getCashCoverage(unitId, yearMonth),
    cfg.getScheduleCoverage(unitId, yearMonth),
    cfg.getCancellationsCoverage(unitId, yearMonth),
    cfg.getStockCoverage(unitId, yearMonth),
    cfg.getInventoryCoverage(unitId, yearMonth),
    getUtensilsCoverage(unitId, yearMonth),
    getCertificatesCoverage(unitId, yearMonth, vig),
    getOperationalAuditCoverage('NOTES', unitId, yearMonth, vig),
    getOperationalAuditCoverage('GAS', unitId, yearMonth, vig),
    getOperationalAuditCoverage('OIL', unitId, yearMonth, vig),
    getOperationalAuditCoverage('PAYMENTS', unitId, yearMonth, vig),
    /* v1.234.0 — só mede quando há peso: sem peso vale o desconto e a linha não aparece. */
    vig.peso('MANAGER_SCHEDULE') > 0 ? import('./escala-gerentes').then((m) => m.getManagerLeaveMetaStats(unitId, yearMonth)) : null,
  ]);
  /* v1.184.0 — auditoria operacional: o % é 100 − (falhas × % por falha), limitado a 100%; o nome traz a conformidade. */
  const resComandas = await import('@/lib/commands/painel').then((m) => m.resultadoOperacional(unitId, yearMonth)).catch(() => null);
  /* v1.202.0: rotina (o %) e resultado operacional (só informativo) ficam distintos no nome. */
  const nomeDeComandas = (cob: { done: number; missed: number }, r: { abertas: number; aguardandoValidacao: number; perdasDefinitivas: number } | null) => {
    const base = cob.done + cob.missed > 0 ? `Comandas — rotina: ${cob.done} de ${cob.done + cob.missed} conferências` : 'Comandas diárias (cobertura)';
    if (!r || r.abertas + r.aguardandoValidacao + r.perdasDefinitivas === 0) return base;
    return `${base} · resultado: ${r.abertas} em apuração, ${r.aguardandoValidacao} p/ validar, ${r.perdasDefinitivas} perda(s) no mês`;
  };
  const op = (nome: string, cob: { pct: number | null; penalizacao: number }) => (cob.pct == null ? `${nome} (auditoria de lançamento)` : `${nome} — conformidade ${String(cob.pct).replace('.', ',')}% (desconto −${String(cob.penalizacao).replace('.', ',')}% do peso)`);
  const comp = (key: string, name: string, cob: { done: number; missed: number; scorePct?: number }): ComponenteDaMeta => ({ key, name, weight: vig.peso(key), status: vig.status(key), done: cob.done, missed: cob.missed, ...(cob.scorePct != null ? { scorePct: cob.scorePct } : {}) });
  const todos = [
    comp('TASKS', NOME_CHECKLISTS, tasks),
    comp('TRAINING', 'Treinamentos (POPs)', t),
    comp('COMMUNICATION', 'Comunicados', c),
    comp('PEOPLE_EVALUATION', 'Avaliações da equipe', e),
    comp('WASTE', 'Desperdício diário (cobertura)', w),
    comp('COMMANDS', nomeDeComandas(cm, resComandas), cm),
    comp('CASH', 'Gestão de Troco (contagem do cofre)', cash),
    comp('SCHEDULE', 'Escala (Realizado preenchido)', sch),
    comp('CANCELLATIONS', 'Cancelamentos justificados', canc),
    comp('STOCK', 'Estoque (tratativas de validade)', st),
    comp('INVENTORY', 'Inventário Teknisa (agendamentos confirmados)', inv),
    comp('UTENSILS', 'Inventário de utensílios (enviado no mês)', ut),
    /* v1.181.0 — entra com o % da FAIXA (100 − penalização), não com feito ÷ resolvido; o nome traz a conformidade. */
    comp('CERTIFICATES', cert.pct == null ? 'Atestados (lançamento no prazo)' : `Atestados — conformidade ${String(cert.pct).replace('.', ',')}% (faixa −${cert.penalizacao}% do peso)`, cert),
    comp('NOTES_AUDIT', op('Notas recebidas', opNotes), opNotes),
    comp('GAS_AUDIT', op('Recebimento de gás', opGas), opGas),
    comp('OIL_AUDIT', op('Coleta de óleo', opOil), opOil),
    comp('PAYMENTS_AUDIT', op('Pagamentos', opPay), opPay),
    /* v1.234.0 — gerentes COM folga/férias no mês ÷ gerentes da unidade; o nome diz quem falta. */
    comp('MANAGER_SCHEDULE', ml && ml.semFolga > 0 ? `Escala de gerentes — sem folga cadastrada: ${ml.nomesSemFolga.join(', ')}` : 'Escala de gerentes (folgas do mês cadastradas)', ml ? { done: ml.gerentes - ml.semFolga, missed: ml.semFolga } : { done: 0, missed: 0 }),
  ];
  return dispensados.size > 0 ? todos.filter((c) => !dispensados.has(c.key)) : todos;
}

export interface DescontosDaMeta {
  lista: DescontoDaMeta[];
  lateEntry: { count: number; pct: number };
  managerLeave: { gerentes: number; semFolga: number; nomesSemFolga: string[]; pct: number };
}

/** Os descontos diretos na nota, com os dados que o detalhamento mostra. */
export async function descontosDaMeta(unitId: string, yearMonth: string): Promise<DescontosDaMeta> {
  const [{ countLateEntries }, { getManagerLeaveMetaStats }] = await Promise.all([import('@/lib/late-entry'), import('./escala-gerentes')]);
  /* v1.180.0 — os % de desconto vigentes NO MÊS (uma leitura só). */
  const [vig, lateCount, mlStats] = await Promise.all([carregarConfigDaMeta(yearMonth), countLateEntries(unitId, yearMonth), getManagerLeaveMetaStats(unitId, yearMonth)]);
  const penaltyPct = vig.descontoForaDoPrazo;
  /* v1.234.0 — com a Escala de gerentes valendo como COMPONENTE (peso > 0 e Ativo), o desconto sai: nunca os dois. */
  const comoComponente = escalaDeGerentesComoComponente(vig.peso('MANAGER_SCHEDULE'), vig.status('MANAGER_SCHEDULE'));
  const mlPct = comoComponente ? 0 : vig.descontoEscalaGerentes;
  return {
    lista: [
      { name: 'Fora do prazo', quantidade: lateCount, pct: penaltyPct, detalhe: lateCount > 0 ? `${lateCount} lançamento(s) com data corrigida ou lançado(s) pela supervisão` : undefined },
      ...(comoComponente ? [] : [{ name: 'Escala de gerentes', quantidade: mlStats.semFolga, pct: mlPct, detalhe: mlStats.nomesSemFolga.length ? `sem folga cadastrada: ${mlStats.nomesSemFolga.join(', ')}` : undefined, individual: { userIds: mlStats.idsSemFolga } }]),
    ],
    lateEntry: { count: lateCount, pct: penaltyPct },
    managerLeave: { gerentes: mlStats.gerentes, semFolga: mlStats.semFolga, nomesSemFolga: mlStats.nomesSemFolga, pct: mlPct },
  };
}
