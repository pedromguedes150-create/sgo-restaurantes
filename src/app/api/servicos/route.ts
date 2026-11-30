import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { requestContext } from '@/lib/auth/service';
import { guardaDaRota } from '@/lib/permissions/guarda-rota-api';
import { criarPedido } from '@/lib/servicos/pedidos';

export const dynamic = 'force-dynamic';

/** Novo pedido de serviço (multipart: `dados` em JSON + as fotos em `foto`). */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  const negado = await guardaDaRota(user.role, req);
  if (negado) return negado;
  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: 'Requisição inválida' }, { status: 400 });
  let dados: Record<string, unknown> = {};
  try { const j = JSON.parse(String(form.get('dados') ?? '{}')); if (j && typeof j === 'object') dados = j as Record<string, unknown>; } catch { return NextResponse.json({ error: 'Requisição inválida' }, { status: 400 }); }
  const fotos = form.getAll('foto').filter((x): x is File => x instanceof File && x.size > 0);
  try {
    const r = await criarPedido(user, dados, fotos, requestContext(req));
    if (!r.ok) return NextResponse.json({ error: r.error, erros: r.erros }, { status: r.status });
    return NextResponse.json({ ok: true, id: r.id, codigo: r.codigo });
  } catch (e) {
    console.error('[servicos] falha ao criar:', e instanceof Error ? e.message : '');
    return NextResponse.json({ error: 'Não foi possível abrir o pedido. Tente de novo.' }, { status: 500 });
  }
}
