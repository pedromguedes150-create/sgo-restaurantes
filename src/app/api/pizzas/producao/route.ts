import { NextResponse } from 'next/server';
import { requestContext } from '@/lib/auth/service';
import { reasonResponse } from '@/lib/api/reason';
import { RECUSAS_DA_PRODUCAO, hojeDaUnidade, receitaVigente, registrarProducao, unidadeDaCalculadora } from '@/lib/pizzas/producao-massa';
import { FORMATO_DE_DATA, calcularReceita, nomeDoResponsavel, validarPedido } from '@/lib/pizzas/receita-massa';
import { gerarPdfDaReceita, nomeDoArquivoDaReceita } from '@/lib/pizzas/receita-pdf';

/**
 * PÚBLICA — Calculadora de Produção de Massa pelo link próprio, sem login.
 *
 * O token da URL é a credencial e define a unidade. Esta porta só CALCULA
 * (PDF) e REGISTRA produção: a formulação não passa por aqui — quem a altera
 * é o Administrador, em /api/pizzas/producao/gestao.
 */

/** PDF da receita calculada. O servidor refaz a conta com a receita vigente. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const unit = await unidadeDaCalculadora(q.get('token') ?? '');
  if (!unit) return reasonResponse(RECUSAS_DA_PRODUCAO, 'TOKEN');
  const pedido = validarPedido({ grandes: q.get('grandes') ?? '', brotinhos: q.get('brotinhos') ?? '' });
  if (!pedido.ok) return reasonResponse(RECUSAS_DA_PRODUCAO, pedido.reason);
  const data = FORMATO_DE_DATA.test(q.get('data') ?? '') ? q.get('data')! : hojeDaUnidade(unit);
  const { versao, receita } = await receitaVigente();
  const calculo = calcularReceita(receita, { grandes: pedido.grandes, brotinhos: pedido.brotinhos, malte: q.get('malte') === '1' });
  const pdf = gerarPdfDaReceita({ unidade: unit.name, responsavel: nomeDoResponsavel(q.get('responsavel')) ?? '', data, versao, receita, calculo });
  return new NextResponse(Buffer.from(pdf), {
    headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${nomeDoArquivoDaReceita(data)}"`, 'Cache-Control': 'no-store' },
  });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body.token !== 'string') return NextResponse.json({ error: 'Requisição inválida' }, { status: 400 });
  const unit = await unidadeDaCalculadora(body.token);
  if (!unit) return reasonResponse(RECUSAS_DA_PRODUCAO, 'TOKEN');
  const r = await registrarProducao(unit, { responsavel: body.responsavel, data: body.data, grandes: body.grandes, brotinhos: body.brotinhos, malte: body.malte }, { tipo: 'link' }, requestContext(req));
  if (!r.ok) return reasonResponse(RECUSAS_DA_PRODUCAO, r.reason);
  return NextResponse.json({ ok: true, id: r.id, versao: r.versao });
}
