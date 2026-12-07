import { NextResponse } from 'next/server';
import { guardaDaRota } from '@/lib/permissions/guarda-rota-api';
import { getSessionUser } from '@/lib/auth/session';
import { requestContext } from '@/lib/auth/service';
import { declararSemSobra, desfazerSemSobra } from '@/lib/waste/sem-sobra';

/**
 * Desperdício — "Sem sobra hoje" (v1.248.0).
 * Corpo: { unitId, acao: 'declarar' | 'desfazer', operationalDate? }.
 * Matriz de Desperdícios (editar); escopo por unidade e a regra do dia na lib.
 */
const RECUSAS: Record<string, { msg: string; status: number }> = {
  FORBIDDEN: { msg: 'Sem acesso a esta unidade', status: 403 },
  INVALID: { msg: 'Dados inválidos', status: 400 },
  DATA_SO_ADMIN: { msg: 'Só o Administrador pode declarar um dia anterior. Declare no próprio dia.', status: 403 },
  JA_LANCADO: { msg: 'Este dia já tem lançamento de desperdício — não dá para declarar que não houve sobra.', status: 409 },
};

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  const negado = await guardaDaRota(user.role, req);
  if (negado) return negado;
  try {
    const b = (await req.json().catch(() => null)) as { unitId?: unknown; acao?: unknown; operationalDate?: unknown } | null;
    const input = { unitId: typeof b?.unitId === 'string' ? b.unitId : '', operationalDate: typeof b?.operationalDate === 'string' && b.operationalDate ? b.operationalDate : undefined };
    if (!input.unitId || (b?.acao !== 'declarar' && b?.acao !== 'desfazer')) return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 });
    const r = b.acao === 'declarar' ? await declararSemSobra(user, input, requestContext(req)) : await desfazerSemSobra(user, input, requestContext(req));
    if (r.ok) return NextResponse.json({ ok: true });
    const e = RECUSAS[r.reason] ?? RECUSAS.INVALID;
    return NextResponse.json({ error: e.msg, reason: r.reason }, { status: e.status });
  } catch {
    return NextResponse.json({ error: 'Não foi possível gravar agora. Tente de novo.' }, { status: 500 });
  }
}
