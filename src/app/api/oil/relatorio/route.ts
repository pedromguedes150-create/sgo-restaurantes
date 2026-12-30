import { getSessionUser } from '@/lib/auth/session';
import { permissoesEfetivasDoRequest } from '@/lib/permissions';
import { guardaDaRota } from '@/lib/permissions/guarda-rota-api';
import { hojeNaOperacao } from '@/lib/controle-gerentes-dados';
import { getColetasDoPeriodo } from '@/lib/oil/query';
import { filtrarColetas, lerPeriodo, nomeDoPdfDoPeriodo, resumoDoMes } from '@/lib/oil/relatorio';
import { gerarPdfDoMesDeOleo } from '@/lib/oil/relatorio-pdf';

export const dynamic = 'force-dynamic';

/**
 * PDF do mês da coleta de óleo (v1.259.0): o que a tela "Resumo do mês" mostra,
 * com os mesmos filtros (`mes` ou `de`/`ate`, `unit`, `coletor`), para mandar a quem coleta.
 * Só leitura: a porta é VER a Coleta de Óleo (e a aba do painel, se fechada na
 * matriz); o escopo por unidade vem de `getColetasDoMes`.
 */
export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return new Response('Não autenticado', { status: 401 });
  const negado = await guardaDaRota(user.role, req);
  if (negado) return negado;
  const perms = await permissoesEfetivasDoRequest(user.role);
  if (perms.OIL_TAB_PANEL?.canView === false) return new Response('Sem acesso à Coleta de Óleo', { status: 403 });

  const sp = new URL(req.url).searchParams;
  const periodo = lerPeriodo({ mes: sp.get('mes'), de: sp.get('de'), ate: sp.get('ate') }, hojeNaOperacao());
  const unitId = sp.get('unit') ?? '';
  const coletor = sp.get('coletor') ?? '';

  const doMes = await getColetasDoPeriodo(user, periodo.de, periodo.ate);
  const linhas = filtrarColetas(doMes, { unitId, coletor });
  const pdf = gerarPdfDoMesDeOleo({
    periodo,
    resumo: resumoDoMes(linhas),
    coletor: coletor || undefined,
    unidade: unitId ? doMes.find((c) => c.unitId === unitId)?.unit : undefined,
  });

  return new Response(Buffer.from(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${nomeDoPdfDoPeriodo(periodo)}"`,
      'Cache-Control': 'no-store',
    },
  });
}
