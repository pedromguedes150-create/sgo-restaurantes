import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { guardaDaRota } from '@/lib/permissions/guarda-rota-api';
import { listarCandidatos } from '@/lib/candidatos/rh';

export const dynamic = 'force-dynamic';

/** A lista de candidatos das unidades do usuário (o RH é a fonte; nada é guardado no SGO). */
export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  const negado = await guardaDaRota(user.role, req);
  if (negado) return negado;
  const sp = new URL(req.url).searchParams;
  try {
    const r = await listarCandidatos(user, { unitId: sp.get('unidade') || undefined, encerrados: sp.get('encerrados') === '1' });
    return NextResponse.json({ ok: true, ...r });
  } catch {
    return NextResponse.json({ error: 'Não foi possível consultar o RH. Tente de novo.' }, { status: 500 });
  }
}
