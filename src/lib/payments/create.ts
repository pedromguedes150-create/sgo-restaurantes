import { currentOperationalDate } from '@/lib/date/operational';
import { hojeNaOperacao } from '@/lib/controle-gerentes-dados';
import { diaDoFreelancerAceito, diaDaHoraExtraAceito, MENSAGEM_HE_SO_NO_DIA, MENSAGEM_SO_NO_DIA } from './dia-do-freelancer';
import { prisma } from '@/lib/db/prisma';
import { assertUnitAccess, UnitScopeError } from '@/lib/scope/unit-scope';
import { audit } from '@/lib/audit';
import { notifyUnitRole, notifyRole } from '@/lib/notifications';
import { papeisQueAprovam } from '@/lib/payments/aprovadores';
import { avaliarRecorrencia, avisarRecorrencia, type Recorrencia } from '@/lib/payments/recorrencia';
import type { SessionUser } from '@/lib/auth/session';
import type { PaymentType, Role } from '@prisma/client';
import { calcularHoraExtra, horarioValido } from '@/lib/overtime/calculo';
import { overtimeRateAllowed } from '@/lib/overtime/rates';
import { overtimeReasonAllowed } from '@/lib/overtime/reasons';
import { comprovanteValido } from '@/lib/payments/reembolsos-calculo';

export interface CreatePaymentInput {
  type: PaymentType;
  unitId: string;
  amount: number;
  description?: string;
  // freelancer
  freelancerId?: string;
  workDate?: string;
  shift?: string;
  hours?: number;
  workStartTime?: string;
  workEndTime?: string;
  /// Setor/função para o qual o freelancer foi contratado (obrigatório, 04/09):
  /// já nasce alocado no Mapa do dia, sem passar pelo painel "Freelancers do dia".
  workSectorId?: string;
  transportValue?: number;
  /// Cobertura temporária de setor (16/07): valor por DIA do setor cadastrado
  coverageSector?: string;
  // overtime
  /** Colaborador do RH (v1.126.0) — obrigatório na Hora Extra. */
  collaboratorId?: string;
  /** Ignorado na criação: o nome vem do cadastro do colaborador, nunca do corpo. */
  collaboratorName?: string;
  /** Valor/hora ESCOLHIDO entre os autorizados da unidade (v1.130.0) — obrigatório na Hora Extra. */
  hourlyRate?: number;
  /** Motivo do CATÁLOGO (v1.142.0) — obrigatório na Hora Extra; `reason` vira o detalhe em texto. */
  overtimeReasonId?: string;
  reason?: string;
  // misc
  miscTypeId?: string;
  beneficiary?: string;
  attachmentPath?: string;
  supplierId?: string;
}

export type CreatePaymentResult =
  | { ok: true; id: string }
  | { ok: false; reason: 'FORBIDDEN' | 'INVALID'; detail?: string };

/** Cria uma solicitação de pagamento e roteia ao aprovador correto (Módulo 7). */
export async function createPaymentRequest(
  user: SessionUser,
  input: CreatePaymentInput,
  ctx: { ip?: string | null; userAgent?: string | null } = {},
  /** v1.237.0 — `heSoNoDia`: o gerente só lança a hora extra de HOJE. Quem liga é a rota `/api/payments`. */
  opts: { heSoNoDia?: boolean } = {},
): Promise<CreatePaymentResult> {
  try {
    assertUnitAccess(user, input.unitId);
  } catch (e) {
    if (e instanceof UnitScopeError) return { ok: false, reason: 'FORBIDDEN' };
    throw e;
  }
  // Aprovador: SUPERVISOR para freela/HE; do motivo para reembolso
  let approverRole: Role = 'SUPERVISOR';
  if (input.type === 'MISC') {
    if (!input.miscTypeId) return { ok: false, reason: 'INVALID', detail: 'Escolha o motivo do reembolso.' };
    const t = await prisma.miscPaymentType.findUnique({ where: { id: input.miscTypeId } });
    if (!t) return { ok: false, reason: 'INVALID', detail: 'Motivo de reembolso inválido.' };
    approverRole = t.approverRole;
  }
  if (input.type === 'FREELANCER' && !input.freelancerId) return { ok: false, reason: 'INVALID', detail: 'Escolha o freelancer.' };
  // Freelancer sem dia e sem setor não aparece em mapa nenhum — e "alocar depois"
  // era o que ficava esquecido. Pedido de 04/09: os dois são obrigatórios.
  let workSectorId: string | null = null;
  let recorrencia: Recorrencia | null = null;
  if (input.type === 'FREELANCER') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.workDate ?? '')) return { ok: false, reason: 'INVALID', detail: 'Informe o dia do trabalho.' };
    /* v1.221.0 — só no DIA: quem não é Administrador lança o freelancer de hoje (dia civil
       ou dia operacional da unidade). A regra é daqui; a tela só deixa de oferecer a data. */
    const unidade = await prisma.unit.findUnique({ where: { id: input.unitId }, select: { timezone: true, cutoffHour: true } });
    const operacional = unidade ? currentOperationalDate({ timezone: unidade.timezone, cutoffHour: unidade.cutoffHour }) : hojeNaOperacao();
    if (!diaDoFreelancerAceito(user.role, input.workDate!, hojeNaOperacao(), operacional)) return { ok: false, reason: 'INVALID', detail: MENSAGEM_SO_NO_DIA };
    if (!input.workSectorId) return { ok: false, reason: 'INVALID', detail: 'Escolha o setor/função do freelancer.' };
    const sector = await prisma.sector.findUnique({ where: { id: input.workSectorId }, select: { unitId: true, active: true } });
    if (!sector || sector.unitId !== input.unitId || !sector.active) return { ok: false, reason: 'INVALID', detail: 'Setor não pertence a esta unidade.' };
    workSectorId = input.workSectorId;
    // Mesmo freelancer mais de N vezes na semana do dia de trabalho → marca e avisa.
    recorrencia = await avaliarRecorrencia(input.freelancerId!, input.workDate!);
  }

  /* HORA EXTRA pelo colaborador do RH (v1.126.0). O nome digitado à mão gerava
     o mesmo funcionário escrito de três jeitos e a consolidação não fechava. O
     vínculo é conferido AQUI e não só na tela: aberta a porta do texto livre no
     servidor, qualquer cliente antigo recriaria o problema por fora. */
  let collaboratorId: string | null = null;
  let collaboratorName: string | null = null;
  /* HORA EXTRA por PERÍODO (v1.130.0): o gerente informa início e fim e ESCOLHE
     o valor/hora entre os autorizados da unidade; horas, subtotal e total são
     calculados AQUI (o valor do corpo é ignorado). O valor/hora fica gravado na
     solicitação — mudar a configuração depois não reescreve o passado. */
  let hourlyRate: number | null = null;
  let heCalc: ReturnType<typeof calcularHoraExtra> | null = null;
  /* REEMBOLSO (v1.169.0, era "Pagamento Avulso"): o beneficiário é o COLABORADOR
     DO RH, obrigatório (decisão do Pedro) — o texto livre fica só nos registros
     antigos. Data da despesa opcional, descrição obrigatória (é o descritivo
     que sai na planilha), comprovante só do volume da própria unidade. */
  let beneficiary: string | null = null;
  if (input.type === 'MISC') {
    const r = await colaboradorDaUnidade(input.collaboratorId, input.unitId);
    if (!r.ok) return { ok: false, reason: 'INVALID', detail: r.detail };
    collaboratorId = r.id;
    collaboratorName = r.name;
    beneficiary = r.name;
    if (input.workDate && !/^\d{4}-\d{2}-\d{2}$/.test(input.workDate)) return { ok: false, reason: 'INVALID', detail: 'Data da despesa inválida.' };
    if (!input.description?.trim()) return { ok: false, reason: 'INVALID', detail: 'Descreva o reembolso (o que foi pago e quando).' };
    if (!comprovanteValido(input.attachmentPath, input.unitId)) return { ok: false, reason: 'INVALID', detail: 'Comprovante inválido — envie o arquivo pela tela.' };
  }
  if (input.type === 'OVERTIME') {
    const r = await colaboradorDaUnidade(input.collaboratorId, input.unitId);
    if (!r.ok) return { ok: false, reason: 'INVALID', detail: r.detail };
    collaboratorId = r.id;
    collaboratorName = r.name;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.workDate ?? '')) return { ok: false, reason: 'INVALID', detail: 'Informe a data da hora extra.' };
    if (opts.heSoNoDia) {
      /* v1.237.0 — só no DIA, como o freelancer: dia civil de Brasília ou dia operacional da unidade. */
      const unidadeHe = await prisma.unit.findUnique({ where: { id: input.unitId }, select: { timezone: true, cutoffHour: true } });
      const operacionalHe = unidadeHe ? currentOperationalDate({ timezone: unidadeHe.timezone, cutoffHour: unidadeHe.cutoffHour }) : hojeNaOperacao();
      if (!diaDaHoraExtraAceito(user.role, input.workDate!, hojeNaOperacao(), operacionalHe)) return { ok: false, reason: 'INVALID', detail: MENSAGEM_HE_SO_NO_DIA };
    }
    if (!horarioValido(input.workStartTime) || !horarioValido(input.workEndTime)) return { ok: false, reason: 'INVALID', detail: 'Informe hora início e hora fim.' };
    if (!(Number(input.hourlyRate) > 0) || !(await overtimeRateAllowed(input.unitId, Number(input.hourlyRate)))) {
      return { ok: false, reason: 'INVALID', detail: 'Escolha um valor/hora autorizado para esta unidade (Configurações → Valor da hora extra).' };
    }
    hourlyRate = Math.round(Number(input.hourlyRate) * 100) / 100;
    heCalc = calcularHoraExtra({ inicio: input.workStartTime!, fim: input.workEndTime!, valorHora: hourlyRate, vt: input.transportValue });
    if (!(heCalc.horas > 0)) return { ok: false, reason: 'INVALID', detail: 'O período precisa ter pelo menos alguns minutos.' };
    /* Motivo do catálogo: é o que o painel compara. Id inventado por fora da
       tela ou motivo desativado são recusados — texto livre fica no detalhe. */
    if (!(await overtimeReasonAllowed(input.overtimeReasonId))) {
      return { ok: false, reason: 'INVALID', detail: 'Escolha o motivo da hora extra na lista (Configurações → Pagamentos → Motivos de hora extra).' };
    }
  }

  // Freelancer: se houver valor/hora cadastrado p/ a unidade+tipo de dia, o valor
  // sai AUTOMÁTICO (horas × valor/hora + vale transporte). Senão, usa o valor
  // digitado (modo manual/temporário) e mantém a divergência vs valor padrão.
  let effectiveAmount = input.amount;
  let effectiveHours = input.hours ?? null;
  // VT: freelancer E hora extra (16/07) somam o vale-transporte ao total
  const transportValue = (input.type === 'FREELANCER' || input.type === 'OVERTIME') && input.transportValue && input.transportValue > 0 ? Number(input.transportValue) : null;
  let standardValue: number | null = null;
  let divergent = false;
  let autoPriced = false;
  const coverageSector = input.type === 'FREELANCER' ? (input.coverageSector?.trim() || null) : null;
  if (input.type === 'FREELANCER' && coverageSector) {
    // Cobertura de setor: valor fechado por DIA do cadastro do freelancer + VT
    const rate = await prisma.freelancerSectorRate.findUnique({
      where: { freelancerId_sectorName: { freelancerId: input.freelancerId!, sectorName: coverageSector } },
    });
    if (!rate) return { ok: false, reason: 'INVALID' };
    effectiveAmount = Number(rate.dayValue) + (transportValue ?? 0);
    effectiveHours = null;
    standardValue = Number(rate.dayValue);
    autoPriced = true;
  } else if (input.type === 'FREELANCER') {
    if (input.workDate && input.workStartTime && input.workEndTime) {
      const { computeFreelancerAmount } = await import('@/lib/freelancer/pricing');
      const calc = await computeFreelancerAmount({ unitId: input.unitId, dateISO: input.workDate, start: input.workStartTime, end: input.workEndTime, transport: transportValue ?? 0, rate: input.hourlyRate });
      /* v1.226.0 — valor/hora diferente do padrão só se estiver AUTORIZADO para a
         unidade nesse tipo de dia (Configurações → Valor do freelancer). */
      if (calc.rateRecusado) return { ok: false, reason: 'INVALID', detail: 'Esse valor por hora não está autorizado para esta unidade neste tipo de dia. Escolha um da lista.' };
      if (calc.configured) {
        effectiveAmount = calc.amount; effectiveHours = calc.hours; autoPriced = true;
        hourlyRate = calc.rate;
        /* Fora do padrão: fica marcado como divergência, com o que daria pelo
           padrão ao lado — o aprovador vê e decide. */
        if (calc.rate !== calc.standardRate) { standardValue = calc.standardAmount; divergent = true; }
      }
    }
    if (!autoPriced && input.freelancerId) {
      const fr = await prisma.freelancer.findUnique({ where: { id: input.freelancerId }, select: { defaultValue: true } });
      if (fr) { standardValue = Number(fr.defaultValue); divergent = Math.abs(standardValue - effectiveAmount) > 0.001; }
    }
  } else if (input.type === 'OVERTIME' && heCalc) {
    effectiveAmount = heCalc.total;
    effectiveHours = heCalc.horas;
  }
  if (!effectiveAmount || effectiveAmount <= 0) return { ok: false, reason: 'INVALID', detail: 'Informe o valor.' };

  const req = await prisma.paymentRequest.create({
    data: {
      type: input.type,
      unitId: input.unitId,
      requestedById: user.id,
      approverRole,
      amount: effectiveAmount,
      standardValue,
      divergent,
      weekCount: recorrencia?.weekCount ?? null,
      recurrent: recorrencia?.recurrent ?? false,
      description: input.description?.trim() || null,
      freelancerId: input.freelancerId || null,
      workDate: input.workDate ? new Date(input.workDate) : null,
      shift: input.shift || null,
      hours: effectiveHours,
      transportValue,
      workStartTime: input.type === 'FREELANCER' || input.type === 'OVERTIME' ? (input.workStartTime?.trim() || null) : null,
      workEndTime: input.type === 'FREELANCER' || input.type === 'OVERTIME' ? (input.workEndTime?.trim() || null) : null,
      hourlyRate,
      workSectorId,
      coverageSector,
      collaboratorId,
      collaboratorName,
      reason: input.reason?.trim() || null,
      overtimeReasonId: input.type === 'OVERTIME' ? input.overtimeReasonId! : null,
      miscTypeId: input.miscTypeId || null,
      /* Reembolso: o nome do cadastro (snapshot, como na HE); o texto do corpo é ignorado. */
      beneficiary: beneficiary ?? (input.type === 'MISC' ? null : input.beneficiary?.trim() || null),
      attachmentPath: input.attachmentPath || null,
      supplierId: input.supplierId || null,
    },
    select: { id: true },
  });

  await audit({
    userId: user.id,
    unitId: input.unitId,
    action: 'PAYMENT_REQUEST',
    module: 'PAYMENTS',
    entity: 'payment_request',
    entityId: req.id,
    metadata: { type: input.type, amount: input.amount, approverRole, ...(recorrencia ? { weekCount: recorrencia.weekCount, recurrent: recorrencia.recurrent } : {}) },
    ...ctx,
  });
  if (recorrencia?.recurrent) await avisarRecorrencia(input.unitId, input.freelancerId!, recorrencia, input.workDate!);

  // Notifica os aprovadores: por unidade quando o papel é vinculado (SUPERVISOR/
  // COORDINATOR/MANAGER), globalmente para ADMIN/CEO/FINANCE.
  const TYPE_LABEL: Record<string, string> = { FREELANCER: 'Freelancer', OVERTIME: 'Hora Extra', MISC: 'Reembolso' };
  const divNote = divergent && standardValue !== null
    ? ` ⚠ DIVERGÊNCIA: valor padrão é R$ ${standardValue.toFixed(2)}.`
    : '';
  const payload = {
    title: divergent ? '⚠ Pagamento com divergência de valor' : 'Pagamento aguardando aprovação',
    body: `${TYPE_LABEL[input.type] ?? input.type} de R$ ${input.amount.toFixed(2)} solicitado por ${user.name}.${divNote}`,
    link: '/modulos/pagamentos',
    module: 'PAYMENTS',
  };
  if (approverRole === 'ADMIN' || approverRole === 'CEO' || approverRole === 'FINANCE') {
    await notifyRole(approverRole, payload);
  } else {
    /* Quem aprova recebe o aviso — para Freelancer/HE são o Supervisor E o
       Coordenador da unidade (v1.133.0, `papeisQueAprovam`). */
    for (const papel of papeisQueAprovam({ type: input.type, approverRole })) await notifyUnitRole(input.unitId, papel, payload);
  }
  /* v1.184.0 — auditoria operacional: o lançamento recém-feito procura a ocorrência esperada da unidade (melhor esforço). */
  {
    const { cruzarLancamento } = await import('@/lib/auditoria-operacional/auditoria');
    await cruzarLancamento('PAYMENTS', req.id).catch((e) => console.error('[auditoria-operacional] falha ao cruzar pagamento:', e));
  }
  return { ok: true, id: req.id };
}

/**
 * O colaborador da Hora Extra: ativo, vindo do cadastro de Pessoas (RH) e
 * vinculado À UNIDADE da solicitação. Devolve o nome do cadastro, que é o que
 * fica congelado na solicitação. Usado no lançamento e na correção do aprovador.
 */
export async function colaboradorDaUnidade(
  collaboratorId: string | undefined | null,
  unitId: string,
): Promise<{ ok: true; id: string; name: string } | { ok: false; detail: string }> {
  if (!collaboratorId) return { ok: false, detail: 'Escolha o colaborador na lista.' };
  const c = await prisma.collaborator.findFirst({
    where: { id: collaboratorId, active: true, units: { some: { unitId } } },
    select: { id: true, name: true },
  });
  if (!c) return { ok: false, detail: 'Colaborador não encontrado nesta unidade.' };
  return { ok: true, id: c.id, name: c.name };
}
