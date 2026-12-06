import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { guardaDaRota } from '@/lib/permissions/guarda-rota-api';
import { apagarApuracaoSalva, salvarApuracao } from '@/lib/metas/apuracao-salva';

/**
 * Salvar / apagar o estado da Apuração de um mês (v1.243.0).
 * Corpo: { month: 'AAAA-MM', acao: 'salvar' | 'apagar', estado?: { base, valor, foraU, foraG, aj } }.
 * Matriz de Metas (editar) + só ADMIN/CEO, conferido na lib.
 */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  const negado = await guardaDaRota(user.role, req);
  if (negado) return negado;
  try {
    const body = (await req.json().catch(() => null)) as { month?: unknown; acao?: unknown; estado?: Record<string, unknown> } | null;
    const ym = typeof body?.month === 'string' ? body.month : '';
    const ctx = { ip: req.headers.get('x-forwarded-for'), userAgent: req.headers.get('user-agent') };
    const texto = (v: unknown) => (typeof v === 'string' ? v.slice(0, 8000) : '');

    const r = body?.acao === 'apagar'
      ? await apagarApuracaoSalva(user, ym, ctx)
      : body?.acao === 'salvar'
        ? await salvarApuracao(user, ym, { base: texto(body.estado?.base) === 'unidade' ? 'unidade' : '', valor: texto(body.estado?.valor), foraU: texto(body.estado?.foraU), foraG: texto(body.estado?.foraG), aj: texto(body.estado?.aj) }, ctx)
        : { ok: false as const, reason: 'INVALID' as const };

    if (r.ok) return NextResponse.json({ ok: true });
    if (r.reason === 'FORBIDDEN') return NextResponse.json({ error: 'Só o Administrador salva a apuração do mês.' }, { status: 403 });
    if (r.reason === 'VAZIO') return NextResponse.json({ error: 'Não há nada para salvar: informe o valor da bonificação, recolha alguém ou ajuste um valor.' }, { status: 400 });
    return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 });
  } catch {
    return NextResponse.json({ error: 'Não foi possível salvar agora. Tente de novo.' }, { status: 500 });
  }
}
