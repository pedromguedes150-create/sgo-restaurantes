import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { requestContext } from '@/lib/auth/service';
import { guardaDaRota } from '@/lib/permissions/guarda-rota-api';
import { adicionarUtensilio, ativarUtensilio, moverUtensilio, renomearUtensilio } from '@/lib/utensilios/catalogo';
import { definirAuditoria } from '@/lib/utensilios/config';
import { concluirPendentesSemAuditoria } from '@/lib/utensilios/inventario';

/** Lista padrão de utensílios (Configurações → Utensílios): adicionar, renomear, ativar/desativar, mover. */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  const barrado = await guardaDaRota(user.role, req);
  if (barrado) return barrado;
  const b = await req.json().catch(() => ({}));
  const ctx = requestContext(req);
  const acao = String(b?.acao ?? '');
  const id = String(b?.id ?? '');
  if (acao === 'auditoria') {
    const a = await definirAuditoria(user, b?.exigir === true, ctx);
    if (!a.ok) return NextResponse.json({ error: 'Só o Administrador muda esta regra.', reason: a.reason }, { status: 403 });
    /* v1.240.0 — desligou a auditoria: os pendentes são concluídos na hora. */
    const concluidos = b?.exigir === true ? 0 : await concluirPendentesSemAuditoria().catch(() => 0);
    return NextResponse.json({ ...a, concluidos });
  }
  const r = acao === 'adicionar' ? await adicionarUtensilio(user, String(b?.nome ?? ''), ctx)
    : acao === 'renomear' ? await renomearUtensilio(user, id, String(b?.nome ?? ''), ctx)
    : acao === 'ativar' ? await ativarUtensilio(user, id, b?.active === true, ctx)
    : acao === 'mover' ? await moverUtensilio(user, id, b?.direcao === 'cima' ? 'cima' : 'baixo', ctx)
    : ({ ok: false, reason: 'INVALID', message: 'Ação desconhecida.' } as const);
  if (!r.ok) return NextResponse.json({ error: r.message ?? (r.reason === 'FORBIDDEN' ? 'Só o Administrador edita a lista padrão.' : r.reason === 'NOT_FOUND' ? 'Item não encontrado.' : 'Dados inválidos.'), reason: r.reason }, { status: r.reason === 'FORBIDDEN' ? 403 : r.reason === 'NOT_FOUND' ? 404 : 400 });
  return NextResponse.json(r);
}
