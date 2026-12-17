import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { requestContext } from '@/lib/auth/service';
import { guardaDaRota } from '@/lib/permissions/guarda-rota-api';
import { definirTokenZapsign, removerTokenZapsign, salvarModeloDoTermo } from '@/lib/zapsign/config';
import { testarZapsign } from '@/lib/zapsign/client';

/** Configuração do ZapSign: token, texto do termo e teste de conexão (ADMIN/CEO na lib). */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  const negado = await guardaDaRota(user.role, req);
  if (negado) return negado;
  const b = await req.json().catch(() => null);
  const ctx = requestContext(req);

  if (b?.acao === 'testar') {
    if (user.role !== 'ADMIN' && user.role !== 'CEO') return NextResponse.json({ error: 'Sem permissão' }, { status: 403 });
    return NextResponse.json(await testarZapsign());
  }
  const r = b?.acao === 'definirToken' ? await definirTokenZapsign(user, String(b?.token ?? ''), ctx)
    : b?.acao === 'removerToken' ? await removerTokenZapsign(user, ctx)
      : b?.acao === 'salvarModelo' ? await salvarModeloDoTermo(user, String(b?.modelo ?? ''), ctx)
        : null;
  if (!r) return NextResponse.json({ error: 'Ação desconhecida' }, { status: 400 });
  if (!r.ok) return NextResponse.json({ error: r.message ?? (r.reason === 'FORBIDDEN' ? 'Só Administrador ou CEO.' : 'Dados inválidos'), reason: r.reason }, { status: r.reason === 'FORBIDDEN' ? 403 : 400 });
  return NextResponse.json({ ok: true, mascarado: r.mascarado ?? null });
}
