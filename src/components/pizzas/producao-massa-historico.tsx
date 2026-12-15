import { EmptyState } from '@/components/ui/ds/empty-state';
import { Wheat } from 'lucide-react';
import { formatarFator, formatarPeso, formatarQuantidade, type TipoDeInsumo } from '@/lib/pizzas/receita-massa';
import type { ProducaoRegistrada } from '@/lib/pizzas/producao-massa';

const emBR = (iso: string) => iso.split('-').reverse().join('/');

/** Histórico das produções registradas (servidor). Cada linha abre os insumos gravados no dia. */
export function ProducaoMassaHistorico({ linhas, variasUnidades }: { linhas: ProducaoRegistrada[]; variasUnidades: boolean }) {
  if (linhas.length === 0) return <EmptyState icon={Wheat} title="Nenhuma produção registrada" description="Os registros feitos pelo link da calculadora aparecem aqui, com os insumos de cada produção." />;
  const bolas = linhas.reduce((s, l) => s + l.grandes + l.brotinhos, 0);
  const massa = linhas.reduce((s, l) => s + l.pesoTotalG, 0);
  const farinha = linhas.reduce((s, l) => s + l.farinhaTotalG, 0);
  return (
    <div className="sgo-panel sgo-panel--solid p-4" data-testid="historico-de-producao">
      <p className="sgo-panel__title">Histórico de produção</p>
      <p className="text-xs text-ink-500">{linhas.length} registro(s) · {bolas} bola(s) · {formatarPeso(massa)} de massa · {formatarPeso(farinha)} de farinha</p>
      <ul className="mt-3 divide-y divide-line">
        {linhas.map((l) => (
          <li key={l.id} className="py-2" data-testid="producao-registrada">
            <details>
              <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 text-sm">
                <span className="min-w-[10rem] flex-1 font-semibold text-ink-900">{emBR(l.data)} · {l.responsavel}{variasUnidades ? ` · ${l.unitName}` : ''}</span>
                <span className="text-ink-700">{l.grandes} grande(s) · {l.brotinhos} brotinho(s) · {formatarPeso(l.pesoTotalG)}</span>
              </summary>
              <div className="mt-2 rounded-control bg-sunken p-3 text-xs text-ink-700">
                <p>
                  Receita v{l.versao} · fator {formatarFator(l.fator)} · rendimento {l.rendimentoOrigem === 'REAL' ? 'real aferido' : 'teórico'} · malte {l.malte ? 'sim' : 'não'} · biga {formatarPeso(l.pesoDaBigaG)} ·
                  registrado em {new Date(l.registradoEm).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' })} {l.origem === 'LINK' ? 'pelo link' : 'pelo painel'}
                </p>
                <ul className="mt-2 grid grid-cols-1 gap-x-6 sm:grid-cols-2">
                  {l.resumo.map((r) => (
                    <li key={r.nome} className="flex justify-between gap-2 border-b border-line py-1">
                      <span>{r.nome}</span>
                      <span className="font-semibold tabular-nums text-ink-900">{formatarQuantidade({ quantidade: r.quantidade, unidade: r.unidade, tipo: r.tipo as TipoDeInsumo })}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
