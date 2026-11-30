import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { requestContext } from '@/lib/auth/service';
import { guardaDaRota } from '@/lib/permissions/guarda-rota-api';
import { avaliarPedido, cancelarPedido, tentarDeNovo } from '@/lib/servicos/pedidos';

export const dynamic = 'force-dynamic';

/** As ações sobre UM pedido: cancelar, avaliar e (administrador) tentar de novo. QUEM pode o quê é da lib. */
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  const negado = await guardaDaRota(user.role, req);
  if (negado) return negado;
  const d = await req.json().catch(() => null);
  if (!d || typeof d !== 'object') return NextResponse.json({ error: 'Requisição inválida' }, { status: 400 });
  const corpo = d as Record<string, unknown>;
  const ctx = requestContext(req);
  try {
    let r;
    switch (String(corpo.acao ?? '')) {
      case 'cancelar': r = await cancelarPedido(user, params.id, corpo.motivo, ctx); break;
      case 'avaliar': r = await avaliarPedido(user, params.id, corpo, ctx); break;
      case 'tentar': r = await tentarDeNovo(user, params.id, ctx); break;
      default: return NextResponse.json({ error: 'Ação desconhecida' }, { status: 400 });
    }
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('[servicos] falha na ação:', e instanceof Error ? e.message : '');
    return NextResponse.json({ error: 'Não foi possível concluir. Tente de novo.' }, { status: 500 });
  }
}
