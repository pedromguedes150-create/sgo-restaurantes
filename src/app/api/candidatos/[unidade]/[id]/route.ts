import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { requestContext } from '@/lib/auth/service';
import { guardaDaRota } from '@/lib/permissions/guarda-rota-api';
import { executarAcao, getCandidato, gravarFicha } from '@/lib/candidatos/rh';
import { definirVagaDoCandidato, sincronizarUnidade } from '@/lib/vagas/candidatos-da-vaga';

export const dynamic = 'force-dynamic';

/**
 * UM candidato. A unidade vai no CAMINHO (v1.256.0), como ID de unidade do SGO, e é conferida contra o
 * alcance de quem está logado; o CNPJ e o nome do gerente saem do servidor.
 * Nenhum valor da ficha vai para log (o `catch` não imprime o corpo).
 */
export async function GET(req: Request, { params }: { params: { unidade: string; id: string } }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  const negado = await guardaDaRota(user.role, req);
  if (negado) return negado;
  const unidade = params.unidade;
  try {
    const r = await getCandidato(user, unidade, params.id);
    if (!r.ok) return NextResponse.json({ error: r.erro.error }, { status: r.erro.status });
    return NextResponse.json(r);
  } catch {
    return NextResponse.json({ error: 'Não foi possível consultar o RH. Tente de novo.' }, { status: 500 });
  }
}

export async function POST(req: Request, { params }: { params: { unidade: string; id: string } }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  const negado = await guardaDaRota(user.role, req);
  if (negado) return negado;
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return NextResponse.json({ error: 'Requisição inválida' }, { status: 400 });
  const unidade = params.unidade;
  const ctx = requestContext(req);
  try {
    /* v1.261.0 — qual vaga este candidato preenche (escolha do gerente). */
    if (b.tipo === 'vaga') {
      const d = await definirVagaDoCandidato(user, unidade, params.id, typeof b.vagaId === 'string' && b.vagaId ? b.vagaId : null, ctx);
      return d.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: d.error }, { status: d.status });
    }
    const r = b.tipo === 'ficha'
      ? await gravarFicha(user, unidade, params.id, b.valores, ctx)
      : b.tipo === 'acao'
        ? await executarAcao(user, unidade, params.id, b, ctx)
        : null;
    if (!r) return NextResponse.json({ error: 'Pedido desconhecido' }, { status: 400 });
    if (!r.ok) return NextResponse.json({ error: r.erro.error, erros: r.erro.erros, faltando: r.erro.faltando, recarregar: r.erro.recarregar }, { status: r.erro.status });
    /* Depois de uma ação, a vaga acompanha na hora (sem segurar a resposta da tela). */
    if (b.tipo === 'acao') void sincronizarUnidade(unidade).catch(() => {});
    return NextResponse.json(r);
  } catch {
    return NextResponse.json({ error: 'Não foi possível concluir. Tente de novo.' }, { status: 500 });
  }
}
