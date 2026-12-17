import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { guardaDaRota } from '@/lib/permissions/guarda-rota-api';
import { historicoDoColaborador } from '@/lib/termos-escala/termos';

/** Histórico de escala do colaborador: vigências e termos (escopo por unidade na lib). */
export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  const negado = await guardaDaRota(user.role, req);
  if (negado) return negado;
  const id = new URL(req.url).searchParams.get('colaborador') ?? '';
  const h = id ? await historicoDoColaborador(user, id) : null;
  if (!h) return NextResponse.json({ error: 'Colaborador não encontrado' }, { status: 404 });
  return NextResponse.json(h);
}
