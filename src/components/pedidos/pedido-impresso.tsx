import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowLeft, Printer } from 'lucide-react';
import { textoDoPedido } from '@/lib/pedidos/regras';
import type { PedidoDaTela } from '@/lib/pedidos/pedidos';
import { AutoPrint } from '@/components/shared/auto-print';
import { PrintButton } from '@/components/ui/print-button';
import { CopiarTexto } from '@/components/pedidos/copiar-texto';
import { BlocosDoPedido, CabecalhoDoPedido } from '@/components/pedidos/bloco-do-pedido';

/**
 * IMPRESSÃO SEM PERDER LINHA (v1.246.0). Relato de 07/12: "Pão de sal" estava no
 * pedido e não saiu no papel do separador; no mesmo papel o "10." saiu "0.".
 * A folha não tinha margem própria: com "Margens: nenhuma" na impressora o
 * conteúdo encosta na borda e a linha que cai no corte da página fica na faixa
 * que a impressora não imprime. Três travas, que não dependem do ajuste de quem
 * imprime: (1) `@page` com margem; (2) a folha é uma TABELA cujo cabeçalho e
 * rodapé vazios se repetem em toda página — respiro em cima e embaixo mesmo com
 * margem zero; (3) nenhuma linha é partida entre páginas (no bloco).
 */
const CSS_IMPRESSAO = '@page { margin: 10mm; }';
const RESPIRO = { height: '7mm' } as const;

/**
 * O pedido inteiro, para conferir, imprimir (`imprimir`) ou copiar como texto
 * (v1.188.0: a mesma folha serve ao gerente em /modulos/pedidos/[id] e ao
 * separador em /modulos/pedidos/recebidos/[id] — a porta é a página, a folha é uma só).
 */
export function PedidoImpresso({ pedido, imprimir, voltarHref, voltarLabel, pdfHref, aviso, acoes }: {
  pedido: PedidoDaTela; imprimir: boolean; voltarHref: string; voltarLabel: string; pdfHref: string; aviso?: ReactNode; acoes?: ReactNode;
}) {
  const texto = textoDoPedido({ number: pedido.number, unitName: pedido.unitName, sentAt: pedido.sentAt, createdByName: pedido.createdByName, note: pedido.note, blocos: pedido.secoes.map((s) => ({ sectorName: s.sectorName, destination: s.destination, lines: s.lines })) });
  const itens = pedido.secoes.reduce((n, s) => n + s.lines.length, 0);
  return (
    <div className="sgo-print mx-auto max-w-4xl space-y-4 bg-surface p-4 text-ink-900 print:px-6 print:py-0" data-testid="pedido-impresso">
      <style>{CSS_IMPRESSAO}</style>
      {imprimir && <AutoPrint />}
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href={voltarHref} className="inline-flex items-center gap-1 text-sm font-semibold text-brand"><ArrowLeft className="h-4 w-4" /> {voltarLabel}</Link>
        <span className="flex flex-wrap gap-2">
          {acoes}
          <CopiarTexto texto={texto} />
          <Link href={pdfHref} target="_blank" className="sgo-btn sgo-btn--sm"><Printer className="h-4 w-4" /> PDF</Link>
          <PrintButton label="Imprimir" />
        </span>
      </div>
      {aviso}
      <table className="w-full border-collapse" data-testid="folha-do-pedido">
        <thead className="hidden print:table-header-group"><tr><td className="p-0" style={RESPIRO} /></tr></thead>
        <tfoot className="hidden print:table-footer-group"><tr><td className="p-0" style={RESPIRO} /></tr></tfoot>
        <tbody>
          <tr>
            <td className="space-y-4 p-0">
              <header className="border-b-4 border-brand pb-3">
                <p className="sgo-type-11 font-semibold text-brand">GRUPO BEIJA-FLOR · PEDIDO POR SETOR</p>
                <CabecalhoDoPedido pedido={pedido} />
                <p className="mt-1 text-sm font-semibold text-ink-900" data-testid="total-do-pedido">Total do pedido: {itens} {itens === 1 ? 'item' : 'itens'} em {pedido.secoes.length} {pedido.secoes.length === 1 ? 'setor' : 'setores'}</p>
              </header>
              <BlocosDoPedido pedido={pedido} />
              <p className="break-inside-avoid border-t-2 border-brand pt-2 text-sm font-semibold text-ink-900" data-testid="fim-do-pedido">Fim do pedido nº {pedido.number} — {itens} {itens === 1 ? 'item' : 'itens'}. Se a contagem do papel não bater, confira na tela antes de separar.</p>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
