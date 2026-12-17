import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { requestContext } from '@/lib/auth/service';
import { guardaDaRota } from '@/lib/permissions/guarda-rota-api';
import { atualizarTermo, cancelarTermo } from '@/lib/termos-escala/termos';

/** Ações sobre um termo de horário: atualizar a situação no ZapSign ou cancelar. */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  const negado = await guardaDaRota(user.role, req);
  if (negado) return negado;
  const b = await req.json().catch(() => null);
  const id = String(b?.id ?? '');
  if (!id) return NextResponse.json({ error: 'Termo não informado' }, { status: 400 });

  if (b?.acao === 'atualizar') {
    const r = await atualizarTermo(user, id);
    if (!r) return NextResponse.json({ error: 'Termo não encontrado' }, { status: 404 });
    if (r.erro) return NextResponse.json({ error: r.erro }, { status: 502 });
    return NextResponse.json({ ok: true, status: r.status, mudou: r.mudou });
  }
  if (b?.acao === 'cancelar') {
    const r = await cancelarTermo(user, id, String(b?.motivo ?? ''), requestContext(req));
    if (!r.ok) {
      const http = { FORBIDDEN: 403, NOT_FOUND: 404, ESTADO: 409, INVALID: 400 }[r.reason];
      return NextResponse.json({ error: r.message ?? (r.reason === 'FORBIDDEN' ? 'Só quem pediu o termo, a Supervisão, a Coordenação ou o Administrador cancelam.' : 'Termo não encontrado'), reason: r.reason }, { status: http });
    }
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: 'Ação desconhecida' }, { status: 400 });
}
