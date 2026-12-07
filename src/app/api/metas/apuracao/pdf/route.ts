import * as XLSX from 'xlsx';
import { getSessionUser } from '@/lib/auth/session';
import { guardaDaRota } from '@/lib/permissions/guarda-rota-api';
import { getApuracao } from '@/lib/metas/apuracao-dados';
import { aplicarAjustes, lerAjustes, lerRecolhidos, lerValorCheio } from '@/lib/metas/apuracao';
import { competenciaPorExtenso, folhaDeBonificacao, gerarPdfDaBonificacao, linhasDaPlanilhaDeBonificacao, nomeDaPlanilhaDaBonificacao, nomeDoArquivoDaBonificacao } from '@/lib/metas/bonificacao-pdf';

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
  const folha = folhaDeBonificacao(apuracao);

  /* v1.248.0 — a MESMA folha em Excel (`?formato=xlsx`): Nome × Valor a receber, com o total. */
  if (sp.get('formato') === 'xlsx') {
    const ws = XLSX.utils.aoa_to_sheet(linhasDaPlanilhaDeBonificacao(folha));
    ws['!cols'] = [{ wch: 44 }, { wch: 22 }];
    for (let i = 1; i <= folha.linhas.length + 1; i += 1) { const c = ws[`B${i + 1}`]; if (c) c.z = '#,##0.00'; }
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, competenciaPorExtenso(ym).replace('/', ' ').slice(0, 31));
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
    return new Response(new Uint8Array(buf), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${nomeDaPlanilhaDaBonificacao(ym)}"`,
        'Cache-Control': 'no-store',
      },
    });
  }
  const pdf = gerarPdfDaBonificacao({ ym, folha });

  return new Response(Buffer.from(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${nomeDoArquivoDaBonificacao(ym)}"`,
      'Cache-Control': 'no-store',
    },
  });
}
