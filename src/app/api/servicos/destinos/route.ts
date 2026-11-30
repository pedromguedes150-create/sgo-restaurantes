import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { requestContext } from '@/lib/auth/service';
import { guardaDaRota } from '@/lib/permissions/guarda-rota-api';
import { salvarDePara, salvarDestino } from '@/lib/servicos/destinos';

export const dynamic = 'force-dynamic';

/** Destinos dos pedidos de serviço (só Administrador — conferido também na lib). A chave entra e nunca volta. */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  const negado = await guardaDaRota(user.role, req);
  if (negado) return negado;
  const d = await req.json().catch(() => null);
  if (!d || typeof d !== 'object') return NextResponse.json({ error: 'Requisição inválida' }, { status: 400 });
  const corpo = d as Record<string, unknown>;
  try {
    const r = corpo.acao === 'depara' ? await salvarDePara(user, corpo, requestContext(req)) : await salvarDestino(user, corpo, requestContext(req));
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('[servicos] falha ao salvar o destino:', e instanceof Error ? e.message : '');
    return NextResponse.json({ error: 'Não foi possível salvar. Tente de novo.' }, { status: 500 });
  }
}
