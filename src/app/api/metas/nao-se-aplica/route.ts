import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { guardaDaRota } from '@/lib/permissions/guarda-rota-api';
import { gravarDispensas } from '@/lib/metas/nao-se-aplica';

/**
 * Componentes da meta que não se aplicam a uma unidade (v1.247.0).
 * Corpo: { unitId, componentes: string[], desde: 'AAAA-MM', motivo }.
 * Matriz de Metas (editar) + só ADMIN, conferido na lib.
 */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  const negado = await guardaDaRota(user.role, req);
  if (negado) return negado;
  try {
    const b = (await req.json().catch(() => null)) as { unitId?: unknown; componentes?: unknown; desde?: unknown; motivo?: unknown } | null;
    const r = await gravarDispensas(user, {
      unitId: typeof b?.unitId === 'string' ? b.unitId : '',
      componentes: Array.isArray(b?.componentes) ? b.componentes.filter((x): x is string => typeof x === 'string').slice(0, 40) : [],
      desde: typeof b?.desde === 'string' ? b.desde : '',
      motivo: typeof b?.motivo === 'string' ? b.motivo.slice(0, 500) : '',
    }, { ip: req.headers.get('x-forwarded-for'), userAgent: req.headers.get('user-agent') });
    if (r.ok) return NextResponse.json({ ok: true });
    const erro: Record<string, [string, number]> = {
      FORBIDDEN: ['Só o Administrador altera o que se aplica a cada unidade.', 403],
      SEM_MOTIVO: ['Explique o motivo (pelo menos 10 caracteres).', 400],
      NOT_FOUND: ['Unidade não encontrada.', 404],
      INVALID: ['Dados inválidos: confira a unidade e o mês de início (de novembro/2026 até o mês atual).', 400],
    };
    const [msg, status] = erro[r.reason] ?? erro.INVALID;
    return NextResponse.json({ error: msg, reason: r.reason }, { status });
  } catch {
    return NextResponse.json({ error: 'Não foi possível gravar agora. Tente de novo.' }, { status: 500 });
  }
}
