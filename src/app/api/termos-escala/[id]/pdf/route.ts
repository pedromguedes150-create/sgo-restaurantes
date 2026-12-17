import { getSessionUser } from '@/lib/auth/session';
import { guardaDaRota } from '@/lib/permissions/guarda-rota-api';
import { respostaComTermoAssinado } from '@/lib/termos-escala/termos';

/** O PDF assinado do termo (cópia guardada pelo SGO). */
export async function GET(req: Request, { params }: { params: { id: string } }) {
  const user = await getSessionUser();
  if (!user) return new Response('Não autenticado', { status: 401 });
  const negado = await guardaDaRota(user.role, req);
  if (negado) return negado;
  return respostaComTermoAssinado(user, params.id);
}
