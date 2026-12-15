import { NextResponse } from 'next/server';
import { guardaDaRota } from '@/lib/permissions/guarda-rota-api';
import { getSessionUser } from '@/lib/auth/session';
import { requestContext } from '@/lib/auth/service';
import { reasonResponse } from '@/lib/api/reason';
import { RECUSAS_DA_PRODUCAO, salvarReceita } from '@/lib/pizzas/producao-massa';

/**
 * GESTÃO da Calculadora de Massa — autenticada. Altera a receita padrão
 * (formulação, peso das bolas, rendimento real, procedimentos, fermentação):
 * a matriz exige PIZZAS/editar e a lib exige ADMIN/CEO (`salvarReceita`).
 */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  const negado = await guardaDaRota(user.role, req);
  if (negado) return negado;
  const body = await req.json().catch(() => null);
  if (!body || body.acao !== 'receita') return NextResponse.json({ error: 'Requisição inválida' }, { status: 400 });
  const r = await salvarReceita(user, { receita: body.receita, motivo: body.motivo }, requestContext(req));
  if (!r.ok) return reasonResponse(RECUSAS_DA_PRODUCAO, r.reason);
  return NextResponse.json(r);
}
