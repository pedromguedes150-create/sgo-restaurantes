import { NextResponse } from 'next/server';
import { guardaDaRota } from '@/lib/permissions/guarda-rota-api';
import { getSessionUser } from '@/lib/auth/session';
import { requestContext } from '@/lib/auth/service';
import * as admin from '@/lib/admin';
import type { AdminResult } from '@/lib/admin';
import { setRolePermission } from '@/lib/permissions';
import { setTrainingWeight } from '@/lib/training';
import { setCommunicationWeight } from '@/lib/communications/meta';
import { setEvaluationWeight } from '@/lib/people/evaluation';
import { setLateEntryPenaltyPct } from '@/lib/late-entry';
import { setWasteMetaWeight, setCommandsMetaWeight, setTasksMetaWeight, setCashMetaWeight, setScheduleMetaWeight, setCancellationsMetaWeight, setStockMetaWeight, setInventoryMetaWeight, setUtensilsMetaWeight, setManagerLeaveMetaPenalty, setManagerScheduleMetaWeight, setComponentStatus, setCertificatesMetaWeight, setMetaParametro, setOperationalAuditMetaWeight } from '@/lib/metas/config';
import { setGasAlertPct, setGasMaxPriceKg } from '@/lib/gas/query';
import { setFreelancerWeekLimit } from '@/lib/payments/recorrencia';
import { mesclarFreelancers } from '@/lib/payments/mesclar-freelancers';
import { setChecklistToleranceMin } from '@/lib/tasks/tolerance';
import { setWastePhotoRequired } from '@/lib/waste/foto-config';
import { salvarItemDoCatalogo } from '@/lib/supervisor/operacional';
import { setHourlyRate, addHoliday, deleteHoliday, addAltRate, removeAltRate } from '@/lib/freelancer/pricing';
import { addOvertimeRate, toggleOvertimeRate, deleteOvertimeRate } from '@/lib/overtime/rates';
import { addOvertimeReason, renameOvertimeReason, toggleOvertimeReason, deleteOvertimeReason } from '@/lib/overtime/reasons';
import type { DayType } from '@prisma/client';
import { createChecklistModel, updateChecklistModel, toggleChecklistModel, deleteChecklistModel, createTemplatesFromModels } from '@/lib/checklist-models';
import { contarNaoRealizadosEmDiasFechados, limparNaoRealizadosEmDiasFechados } from '@/lib/units/nao-realizados-em-dias-fechados';
import { createSupervisorChecklist, updateSupervisorChecklist, toggleSupervisorChecklist, deleteSupervisorChecklist } from '@/lib/supervisor/visits';

/**
 * Dispatch único dos cadastros administrativos (Configurações).
 * body: { entity, action, ...data }. Tudo restrito a ADMIN (checado na lib).
 */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  const negado = await guardaDaRota(user.role, req);
  if (negado) return negado;

  const b = await req.json().catch(() => null);
  const vigencia = (x: { reason?: unknown; validFrom?: unknown }) => ({ reason: String(x?.reason ?? ''), validFrom: x?.validFrom ? String(x.validFrom) : null });
  if (!b?.entity || !b?.action) return NextResponse.json({ error: 'Requisição inválida' }, { status: 400 });
  const ctx = requestContext(req);

  let r: AdminResult | undefined;
  const e = b.entity as string;
  const a = b.action as string;

  /* Dias de funcionamento (v1.157.0): contar / remover os "não realizados" gerados
     em dias em que a unidade não funciona. Resposta própria (devolve a contagem). */
  if (e === 'unit' && (a === 'contarDiasFechados' || a === 'limparDiasFechados')) {
    if (user.role !== 'ADMIN') return NextResponse.json({ error: 'Sem permissão' }, { status: 403 });
    if (typeof b.id !== 'string') return NextResponse.json({ error: 'Requisição inválida' }, { status: 400 });
    if (a === 'contarDiasFechados') return NextResponse.json({ ok: true, total: await contarNaoRealizadosEmDiasFechados(b.id) });
    const lr = await limparNaoRealizadosEmDiasFechados(user, b.id, ctx);
    if (!lr.ok) return NextResponse.json({ error: lr.reason === 'NOT_FOUND' ? 'Unidade não encontrada' : 'Sem permissão' }, { status: lr.reason === 'NOT_FOUND' ? 404 : 403 });
    return NextResponse.json({ ok: true, removidos: lr.removidos });
  }

  if (e === 'unit' && a === 'create') r = await admin.createUnit(user, b, ctx);
  else if (e === 'unit' && a === 'update') r = await admin.updateUnit(user, b.id, b, ctx);
  else if (e === 'unit' && a === 'delete') r = await admin.deleteUnit(user, b.id, ctx);
  else if (e === 'user' && a === 'create') r = await admin.createUser(user, b, ctx);
  else if (e === 'user' && a === 'update') r = await admin.updateUser(user, b.id, b, ctx);
  else if (e === 'user' && a === 'toggle') r = await admin.toggleUser(user, b.id, b.active, ctx);
  else if (e === 'user' && a === 'delete') r = await admin.deleteUser(user, b.id, ctx);
  else if (e === 'user' && a === 'setUnits') r = await admin.setUserUnits(user, b.id, b.unitIds ?? [], ctx);
  else if (e === 'collaborator' && a === 'setUnits') r = await admin.setCollaboratorUnits(user, b.id, b.unitIds ?? [], ctx);
  else if (e === 'commandSequence' && a === 'create') r = await admin.createCommandSequence(user, b, ctx);
  else if (e === 'commandSequence' && a === 'update') r = await admin.updateCommandSequence(user, b.id, b, ctx);
  else if (e === 'commandSequence' && a === 'delete') r = await admin.deleteCommandSequence(user, b.id, ctx);
  else if (e === 'occType' && a === 'create') r = await admin.createOccType(user, b, ctx);
  else if (e === 'occType' && a === 'update') r = await admin.updateOccType(user, b.id, b, ctx);
  else if (e === 'occType' && a === 'toggle') r = await admin.toggleOccType(user, b.id, b.active, ctx);
  else if (e === 'occType' && a === 'delete') r = await admin.deleteOccType(user, b.id, ctx);
  else if (e === 'occCategory' && a === 'create') r = await admin.createOccCategory(user, b, ctx);
  else if (e === 'occCategory' && a === 'update') r = await admin.updateOccCategory(user, b.id, b, ctx);
  else if (e === 'occCategory' && a === 'toggle') r = await admin.toggleOccCategory(user, b.id, b.active, ctx);
  else if (e === 'occCategory' && a === 'delete') r = await admin.deleteOccCategory(user, b.id, ctx);
  else if (e === 'wasteCategory' && a === 'create') r = await admin.createWasteCategory(user, b, ctx);
  else if (e === 'wasteCategory' && a === 'update') r = await admin.updateWasteCategory(user, b.id, b, ctx);
  else if (e === 'wasteCategory' && a === 'toggle') r = await admin.toggleWasteCategory(user, b.id, b.active, ctx);
  else if (e === 'wasteCategory' && a === 'delete') r = await admin.deleteWasteCategory(user, b.id, ctx);
  else if (e === 'template' && a === 'create') r = await admin.createTemplate(user, b, ctx);
  else if (e === 'template' && a === 'seedExamples') r = await admin.seedExampleChecklists(user, b.unitId, Array.isArray(b.names) ? b.names : undefined, ctx);
  else if (e === 'template' && a === 'update') r = await admin.updateTemplate(user, b.id, b, ctx);
  else if (e === 'template' && a === 'toggle') r = await admin.toggleTemplate(user, b.id, b.active, ctx);
  else if (e === 'template' && a === 'delete') r = await admin.deleteTemplate(user, b.id, ctx, { force: Boolean(b.force) });
  else if (e === 'template' && a === 'setUnits') r = await admin.setTemplateUnits(user, b.id, b.unitIds ?? [], ctx);
  else if (e === 'template' && a === 'duplicate') r = await admin.duplicateTemplate(user, b.id, ctx);
  else if (e === 'template' && a === 'fromModels') r = await createTemplatesFromModels(user, b.unitId, Array.isArray(b.modelIds) ? b.modelIds : [], ctx);
  else if (e === 'checklistModel' && a === 'create') r = await createChecklistModel(user, b, ctx);
  else if (e === 'checklistModel' && a === 'update') r = await updateChecklistModel(user, b.id, b, ctx);
  else if (e === 'checklistModel' && a === 'toggle') r = await toggleChecklistModel(user, b.id, b.active, ctx);
  else if (e === 'checklistModel' && a === 'delete') r = await deleteChecklistModel(user, b.id, ctx);
  else if (e === 'freelancer' && a === 'create') r = await admin.createFreelancer(user, b, ctx);
  else if (e === 'freelancer' && a === 'update') r = await admin.updateFreelancer(user, b.id, b, ctx);
  else if (e === 'freelancer' && a === 'toggle') r = await admin.toggleFreelancer(user, b.id, b.active, ctx);
  else if (e === 'freelancer' && a === 'delete') r = await admin.deleteFreelancer(user, b.id, ctx);
  else if (e === 'freelancer' && a === 'merge') r = await mesclarFreelancers(user, { duplicadoId: String(b.duplicadoId ?? ''), destinoId: String(b.destinoId ?? '') }, ctx);
  else if (e === 'freelancerSector' && a === 'set') r = await admin.setFreelancerSectorRate(user, { freelancerId: b.freelancerId, sectorName: b.sectorName, dayValue: Number(b.dayValue) }, ctx);
  else if (e === 'freelancerSector' && a === 'delete') r = await admin.deleteFreelancerSectorRate(user, { freelancerId: b.freelancerId, sectorName: b.sectorName }, ctx);
  else if (e === 'miscType' && a === 'create') r = await admin.createMiscType(user, b, ctx);
  else if (e === 'miscType' && a === 'update') r = await admin.updateMiscType(user, b.id, b, ctx);
  else if (e === 'miscType' && a === 'toggle') r = await admin.toggleMiscType(user, b.id, b.active, ctx);
  else if (e === 'miscType' && a === 'delete') r = await admin.deleteMiscType(user, b.id, ctx);
  else if (e === 'delegation' && a === 'create') r = await admin.createDelegation(user, b, ctx);
  else if (e === 'delegation' && a === 'delete') r = await admin.deleteDelegation(user, b.id, ctx);
  else if (e === 'permission' && a === 'set') r = await setRolePermission(user, b, ctx);
  /* Configuração da Meta (v1.180.0): toda gravação leva MOTIVO e VIGÊNCIA (mês) — ver `metas/vigencia.ts`. */
  else if (e === 'training' && a === 'setWeight') r = await setTrainingWeight(user, Number(b.weight), vigencia(b));
  else if (e === 'communication' && a === 'setWeight') r = await setCommunicationWeight(user, Number(b.weight), vigencia(b));
  else if (e === 'evaluation' && a === 'setWeight') r = await setEvaluationWeight(user, Number(b.weight), vigencia(b));
  else if (e === 'lateEntry' && a === 'setPenalty') r = await setLateEntryPenaltyPct(user, Number(b.pct), vigencia(b));
  else if (e === 'wasteMeta' && a === 'setWeight') r = await setWasteMetaWeight(user, Number(b.weight), vigencia(b));
  else if (e === 'commandsMeta' && a === 'setWeight') r = await setCommandsMetaWeight(user, Number(b.weight), vigencia(b));
  else if (e === 'tasksMeta' && a === 'setWeight') r = await setTasksMetaWeight(user, Number(b.weight), vigencia(b));
  else if (e === 'cashMeta' && a === 'setWeight') r = await setCashMetaWeight(user, Number(b.weight), vigencia(b));
  else if (e === 'scheduleMeta' && a === 'setWeight') r = await setScheduleMetaWeight(user, Number(b.weight), vigencia(b));
  else if (e === 'cancellationsMeta' && a === 'setWeight') r = await setCancellationsMetaWeight(user, Number(b.weight), vigencia(b));
  else if (e === 'stockMeta' && a === 'setWeight') r = await setStockMetaWeight(user, Number(b.weight), vigencia(b));
  else if (e === 'inventoryMeta' && a === 'setWeight') r = await setInventoryMetaWeight(user, Number(b.weight), vigencia(b));
  else if (e === 'utensilsMeta' && a === 'setWeight') r = await setUtensilsMetaWeight(user, Number(b.weight), vigencia(b));
  else if (e === 'managerScheduleMeta' && a === 'setWeight') r = await setManagerScheduleMetaWeight(user, Number(b.weight), vigencia(b));
  else if (e === 'managerLeaveMeta' && a === 'setPenalty') r = await setManagerLeaveMetaPenalty(user, Number(b.pct), vigencia(b));
  else if (e === 'metaStatus' && a === 'set') r = await setComponentStatus(user, String(b.key ?? ''), String(b.status ?? ''), vigencia(b));
  else if (e === 'certificatesMeta' && a === 'setWeight') r = await setCertificatesMetaWeight(user, Number(b.weight), vigencia(b));
  else if (e === 'metaParametro' && a === 'set') r = await setMetaParametro(user, String(b.key ?? ''), Number(b.value), vigencia(b));
  /* v1.184.0 — auditoria operacional: um peso por módulo */
  else if (e === 'notesAuditMeta' && a === 'setWeight') r = await setOperationalAuditMetaWeight(user, 'NOTES_AUDIT', Number(b.weight), vigencia(b));
  else if (e === 'gasAuditMeta' && a === 'setWeight') r = await setOperationalAuditMetaWeight(user, 'GAS_AUDIT', Number(b.weight), vigencia(b));
  else if (e === 'oilAuditMeta' && a === 'setWeight') r = await setOperationalAuditMetaWeight(user, 'OIL_AUDIT', Number(b.weight), vigencia(b));
  else if (e === 'paymentsAuditMeta' && a === 'setWeight') r = await setOperationalAuditMetaWeight(user, 'PAYMENTS_AUDIT', Number(b.weight), vigencia(b));
  else if (e === 'supervisorChecklist' && a === 'create') r = await createSupervisorChecklist(user, b, ctx);
  else if (e === 'supervisorChecklist' && a === 'update') r = await updateSupervisorChecklist(user, b.id, b, ctx);
  else if (e === 'supervisorChecklist' && a === 'toggle') r = await toggleSupervisorChecklist(user, b.id, b.active, ctx);
  else if (e === 'supervisorChecklist' && a === 'delete') r = await deleteSupervisorChecklist(user, b.id, ctx);
  else if (e === 'gas' && a === 'setAlertPct') r = await setGasAlertPct(user, Number(b.pct));
  else if (e === 'gas' && a === 'setMaxPriceKg') r = await setGasMaxPriceKg(user, Number(b.teto));
  else if (e === 'freelancer' && a === 'setWeekLimit') r = await setFreelancerWeekLimit(user, Number(b.limit));
  else if (e === 'checklistTolerance' && a === 'set') r = await setChecklistToleranceMin(user, Number(b.minutes), ctx);
  else if (e === 'wastePhoto' && a === 'setRequired') r = await setWastePhotoRequired(user, b.required === true, ctx);
  else if (e === 'freelancerRate' && a === 'set') r = await setHourlyRate(user, b.unitId, b.dayType as DayType, Number(b.value), ctx);
  else if (e === 'freelancerAltRate' && a === 'add') r = await addAltRate(user, b.unitId, b.dayType as DayType, Number(b.value), ctx);
  else if (e === 'freelancerAltRate' && a === 'remove') r = await removeAltRate(user, String(b.id ?? ''), ctx);
  else if (e === 'holiday' && a === 'add') r = await addHoliday(user, b.date, b.name, ctx);
  else if (e === 'holiday' && a === 'delete') r = await deleteHoliday(user, b.id, ctx);
  else if (e === 'visitAuditItem' && a === 'save') { const x = await salvarItemDoCatalogo(user, b.id ? String(b.id) : null, b.item, ctx); r = x.ok ? { ok: true, id: x.id } : { ok: false, reason: x.reason === 'FORBIDDEN' ? 'FORBIDDEN' : 'INVALID' }; }
  else if (e === 'overtimeRate' && a === 'add') r = await addOvertimeRate(user, b.unitId, Number(b.value), ctx);
  else if (e === 'overtimeRate' && a === 'toggle') r = await toggleOvertimeRate(user, b.id, Boolean(b.active), ctx);
  else if (e === 'overtimeRate' && a === 'delete') r = await deleteOvertimeRate(user, b.id, ctx);
  // Motivos de Hora Extra (v1.142.0) — catálogo do comparativo por motivo
  else if (e === 'overtimeReason' && a === 'add') r = await addOvertimeReason(user, String(b.name ?? ''), ctx);
  else if (e === 'overtimeReason' && a === 'rename') r = await renameOvertimeReason(user, b.id, String(b.name ?? ''), ctx);
  else if (e === 'overtimeReason' && a === 'toggle') r = await toggleOvertimeReason(user, b.id, Boolean(b.active), ctx);
  else if (e === 'overtimeReason' && a === 'delete') r = await deleteOvertimeReason(user, b.id, ctx);

  if (!r) return NextResponse.json({ error: 'Operação desconhecida' }, { status: 400 });
  if (!r.ok) {
    const map: Record<string, number> = { FORBIDDEN: 403, INVALID: 400, CONFLICT: 409, BLOCKED: 409 };
    /* A mensagem própria do caso vence a genérica: dizer QUAL faixa colide
       resolve o problema; a frase genérica só informa que deu errado. */
    const msg =
      r.message ? r.message :
      r.reason === 'FORBIDDEN' ? 'Apenas o Administrador' :
      r.reason === 'CONFLICT' ? 'Já existe um registro com esses dados' :
      r.reason === 'BLOCKED' ? 'Não é possível excluir: há histórico/registros vinculados. Inative em vez de excluir.' :
      'Dados inválidos';
    return NextResponse.json({ error: msg, reason: r.reason }, { status: map[r.reason] });
  }
  return NextResponse.json({ ok: true, id: r.id, created: (r as { created?: number }).created });
}
