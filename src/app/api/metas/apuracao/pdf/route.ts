import { getSessionUser } from '@/lib/auth/session';
import { guardaDaRota } from '@/lib/permissions/guarda-rota-api';
import { getApuracao } from '@/lib/metas/apuracao-dados';
import { aplicarAjustes, lerAjustes, lerRecolhidos, lerValorCheio } from '@/lib/metas/apuracao';
import { folhaDeBonificacao, gerarPdfDaBonificacao, nomeDoArquivoDaBonificacao } from '@/lib/metas/bonificacao-pdf';

export const dynamic = 'force-dynamic';

/**
 * PDF de bonificações (v1.242.0): Nome × Valor, ordem alfabética, total.
 * Lê os MESMOS parâmetros da aba Apuração (month, base, valor, foraU, foraG, aj)
 * e monta a apuração pelo mesmo caminho da tela — nenhuma conta nova.
 * Mesma porta da aba: quem vê a rede (Admin/CEO) ou Supervisão, e a matriz de Metas.
 */
export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return new Response('Não autenticado', { status: 401 });
  const negado = await guardaDaRota(user.role, req);
  if (negado) return negado;
  if (!(user.seesAllUnits || user.role === 'SUPERVISOR')) return new Response('Sem acesso à apuração da bonificação', { status: 403 });

  const sp = new URL(req.url).searchParams;
  const ym = sp.get('month') ?? '';
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(ym)) return new Response('Mês inválido', { status: 400 });
  const valorCheio = lerValorCheio(sp.get('valor') ?? undefined);
  if (valorCheio == null) return new Response('Informe o valor da bonificação com 100% na apuração antes de baixar o PDF.', { status: 400 });

  const calculada = await getApuracao(user, ym, {
    base: sp.get('base') ?? undefined, valorCheio,
    foraUnidades: lerRecolhidos(sp.get('foraU')), foraGerentes: lerRecolhidos(sp.get('foraG')),
  });
  const apuracao = aplicarAjustes(calculada, lerAjustes(sp.get('aj')));
  const pdf = gerarPdfDaBonificacao({ ym, folha: folhaDeBonificacao(apuracao) });

  return new Response(Buffer.from(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${nomeDoArquivoDaBonificacao(ym)}"`,
      'Cache-Control': 'no-store',
    },
  });
}
