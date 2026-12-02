import { NextResponse } from 'next/server';
import { guardaDaRota } from '@/lib/permissions/guarda-rota-api';
import { recusaSeAbaFechada } from '@/lib/permissions/guarda-abas';
import { getSessionUser } from '@/lib/auth/session';
import { requestContext } from '@/lib/auth/service';
import { createPaymentRequest } from '@/lib/payments/create';
import type { PaymentType } from '@prisma/client';

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  const negadoRota = await guardaDaRota(user.role, req);
  if (negadoRota) return negadoRota;

  const b = await req.json().catch(() => null);
  /* Aba fechada na matriz de perfis não grava. */
  const negado = await recusaSeAbaFechada(user.role, 'PAYMENTS_TAB_NEW');
  if (negado) return negado;
  if (!b?.type || !b?.unitId) return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 });

  const result = await createPaymentRequest(
    user,
    {
      type: b.type as PaymentType,
      unitId: b.unitId,
      amount: Number(b.amount),
      description: b.description,
      freelancerId: b.freelancerId,
      workDate: b.workDate,
      shift: b.shift,
      hours: b.hours != null ? Number(b.hours) : undefined,
      workStartTime: b.workStartTime,
      workEndTime: b.workEndTime,
      workSectorId: b.workSectorId,
      transportValue: b.transportValue != null ? Number(b.transportValue) : undefined,
      collaboratorId: typeof b.collaboratorId === 'string' ? b.collaboratorId : undefined,
      hourlyRate: b.hourlyRate != null ? Number(b.hourlyRate) : undefined,
      reason: b.reason,
      overtimeReasonId: typeof b.overtimeReasonId === 'string' ? b.overtimeReasonId : undefined,
      miscTypeId: b.miscTypeId,
      beneficiary: b.beneficiary,
      supplierId: b.supplierId,
      // Reembolso (v1.169.0): comprovante gravado antes por /api/payments/comprovante; a lib confere o caminho.
      attachmentPath: typeof b.attachmentPath === 'string' ? b.attachmentPath : undefined,
    },
    requestContext(req),
    /* v1.237.0 — pela tela, o gerente só lança a hora extra de HOJE (a regra é da lib; a rota a liga). */
    { heSoNoDia: true },
  );

  if (!result.ok) {
    const map: Record<string, number> = { FORBIDDEN: 403, INVALID: 400 };
    return NextResponse.json({ error: result.reason === 'FORBIDDEN' ? 'Sem acesso a esta unidade' : (result.detail ?? 'Dados inválidos'), reason: result.reason }, { status: map[result.reason] });
  }
  return NextResponse.json({ ok: true, id: result.id });
}
