import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { guardaDaRota } from '@/lib/permissions/guarda-rota-api';
import { alocarNoQuadro, carregarBaseDaPlanilha, salvarLimiteDeVagas, salvarQuadroDaUnidade } from '@/lib/quadro-ideal/dados';

/**
 * Quadro Ideal de Funcionários — gravação.
 *
 * A matriz só exige VER o módulo: quem decide quem altera é a lib (`podeAlterarQuadro`
 * = ADMIN e CEO). Liberar "Editar" a outro perfil na matriz não abre esta porta.
 */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  const negado = await guardaDaRota(user.role, req);
  if (negado) return negado;

  const b = await req.json().catch(() => null);
  const acao = String(b?.acao ?? '');
  try {
    const r = acao === 'quadro' ? await salvarQuadroDaUnidade(user, String(b.unitId ?? ''), b.quadro)
      : acao === 'limite' ? await salvarLimiteDeVagas(user, b.limite, b.cicloInicio)
      : acao === 'base' ? await carregarBaseDaPlanilha(user)
      : acao === 'alocar' ? await alocarNoQuadro(user, String(b.unitId ?? ''), String(b.collaboratorId ?? ''), b.funcao ?? null)
      : null;
    if (!r) return NextResponse.json({ error: 'Requisição inválida' }, { status: 400 });
    if (r.ok) return NextResponse.json(r);
    if (r.reason === 'FORBIDDEN') return NextResponse.json({ error: acao === 'alocar' ? 'Só a Supervisão, a Coordenação e a administração alocam pessoas no quadro.' : 'Só a administração altera o quadro ideal e o limite de vagas.' }, { status: 403 });
    if (r.reason === 'NOT_FOUND') return NextResponse.json({ error: acao === 'alocar' ? 'Colaborador não encontrado nesta unidade.' : 'Unidade não encontrada.' }, { status: 404 });
    return NextResponse.json({ error: r.message ?? 'Dados inválidos.' }, { status: 422 });
  } catch {
    return NextResponse.json({ error: 'Não foi possível salvar agora. Tente de novo.' }, { status: 500 });
  }
}
