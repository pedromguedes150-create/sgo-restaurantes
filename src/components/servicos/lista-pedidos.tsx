'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ClipboardList } from 'lucide-react';
import { Select } from '@/components/ui/ds/select';
import { EmptyState } from '@/components/ui/ds/empty-state';
import { StatusBadge } from '@/components/ui/ds/status-badge';
import { SgoKpi, SgoKpis } from '@/components/sgo/sgo-kpi';
import { shortUnitName } from '@/lib/unit-name';
import { ANTES_DO_DESTINO, emAberto, PRIORIDADES, ROTULO_DA_SITUACAO, rotuloDaSituacao, rotuloDoTipo, TIPOS, tomDaSituacao } from '@/lib/servicos/regras';

export interface PedidoDTO {
  id: string; codigo: string; tipo: string; unitId: string; unidade: string; resumo: string; local: string | null; prioridade: string;
  situacao: string; numeroDestino: string | null; solicitante: string; criadoEm: string; avaliado: string; meu: boolean;
}

const emBR = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

/** A lista de pedidos de serviço: cartões que filtram, filtros de tipo/situação/unidade e a tabela (cartões no celular). */
export function ListaDePedidos({ pedidos, unidades, daUnidade }: { pedidos: PedidoDTO[]; unidades: { id: string; name: string }[]; daUnidade: boolean }) {
  const [tipo, setTipo] = useState('');
  const [situacao, setSituacao] = useState('');
  const [unidade, setUnidade] = useState('');

  const base = useMemo(() => pedidos.filter((p) => (!tipo || p.tipo === tipo) && (!unidade || p.unitId === unidade)), [pedidos, tipo, unidade]);
  const visiveis = useMemo(() => base.filter((p) => {
    if (!situacao) return true;
    if (situacao === 'ABERTOS') return emAberto(p.situacao);
    if (situacao === 'NO_SGO') return ANTES_DO_DESTINO.includes(p.situacao);
    return p.situacao === situacao;
  }), [base, situacao]);
  const n = (f: (p: PedidoDTO) => boolean) => base.filter(f).length;
  const prioridade = (v: string) => PRIORIDADES.find((p) => p.valor === v)?.rotulo ?? v;

  return (
    <div className="space-y-4" data-testid="lista-de-pedidos">
      <SgoKpis>
        <SgoKpi label="Em aberto" value={n((p) => emAberto(p.situacao))} onClick={() => setSituacao('ABERTOS')} testId="cartao-abertos" />
        <SgoKpi label="Para avaliar" value={n((p) => p.situacao === 'AGUARDANDO_AVALIACAO')} onClick={() => setSituacao('AGUARDANDO_AVALIACAO')} valueColor={n((p) => p.situacao === 'AGUARDANDO_AVALIACAO') ? 'var(--sgo-brand)' : undefined} meta="serviço concluído, falta a nota" testId="cartao-avaliar" />
        <SgoKpi label="Ainda não chegaram" value={n((p) => ANTES_DO_DESTINO.includes(p.situacao))} onClick={() => setSituacao('NO_SGO')} valueColor={n((p) => p.situacao === 'ERRO_NO_ENVIO') ? 'var(--sgo-bad)' : undefined} meta={n((p) => p.situacao === 'ERRO_NO_ENVIO') ? `${n((p) => p.situacao === 'ERRO_NO_ENVIO')} com erro no envio` : 'enviando ou aguardando o destino'} testId="cartao-no-sgo" />
        <SgoKpi label="Encerrados" value={n((p) => p.situacao === 'ENCERRADO')} onClick={() => setSituacao('ENCERRADO')} testId="cartao-encerrados" />
      </SgoKpis>

      <div className="sgo-filtros -mx-4 px-4">
        <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-3">
          <Select label="Tipo" value={tipo} onValueChange={setTipo} options={[{ value: '', label: 'Todos' }, ...TIPOS.map((t) => ({ value: t.tipo, label: t.rotulo }))]} />
          <Select label="Situação" value={situacao} onValueChange={setSituacao} options={[{ value: '', label: 'Todas' }, { value: 'ABERTOS', label: 'Em aberto' }, { value: 'NO_SGO', label: 'Ainda não chegaram ao destino' }, ...Object.entries(ROTULO_DA_SITUACAO).map(([value, label]) => ({ value, label }))]} />
          {unidades.length > 1 && <Select label="Unidade" searchable value={unidade} onValueChange={setUnidade} options={[{ value: '', label: 'Todas' }, ...unidades.map((u) => ({ value: u.id, label: shortUnitName(u.name) }))]} />}
        </div>
      </div>

      {visiveis.length === 0 ? (
        <EmptyState icon={ClipboardList} title="Nenhum pedido neste filtro" description={pedidos.length === 0 ? 'Use "Novo pedido" para abrir o primeiro.' : 'Mude o filtro para ver os demais.'} />
      ) : (
        <>
          <section className="sgo-panel sgo-panel--solid hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="sgo-tbl w-full text-sm">
                <thead>
                  <tr>
                    <th className="text-left">Pedido</th><th className="text-left">Tipo</th><th className="text-left">Unidade</th><th className="text-left">O que é</th>
                    <th className="text-left">Prioridade</th><th className="text-left">Aberto em</th><th className="text-left">Situação</th>{daUnidade && <th className="text-left">Avaliado?</th>}
                  </tr>
                </thead>
                <tbody>
                  {visiveis.map((p) => (
                    <tr key={p.id} data-testid={`pedido-${p.id}`}>
                      <td><Link href={`/modulos/servicos/${p.id}`} className="font-semibold text-brand">{p.codigo}</Link>{p.numeroDestino && <span className="block text-xs text-ink-500">{p.numeroDestino}</span>}</td>
                      <td>{rotuloDoTipo(p.tipo)}</td>
                      <td>{shortUnitName(p.unidade)}</td>
                      <td className="max-w-md whitespace-normal break-words"><span className="text-ink-900">{p.resumo}</span>{(p.local || daUnidade) && <span className="block text-xs text-ink-500">{[p.local, daUnidade ? `por ${p.solicitante}` : ''].filter(Boolean).join(' · ')}</span>}</td>
                      <td>{prioridade(p.prioridade)}</td>
                      <td className="tabular-nums">{emBR(p.criadoEm)}</td>
                      <td><StatusBadge tone={tomDaSituacao(p.situacao)}>{rotuloDaSituacao(p.situacao)}</StatusBadge></td>
                      {daUnidade && <td>{p.avaliado}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <ul className="space-y-2 md:hidden">
            {visiveis.map((p) => (
              <li key={p.id}>
                <Link href={`/modulos/servicos/${p.id}`} className="sgo-panel sgo-panel--solid block space-y-1 p-3">
                  <span className="flex flex-wrap items-center justify-between gap-2">
                    <b className="text-brand">{p.codigo} · {rotuloDoTipo(p.tipo)}</b>
                    <StatusBadge tone={tomDaSituacao(p.situacao)}>{rotuloDaSituacao(p.situacao)}</StatusBadge>
                  </span>
                  <span className="block break-words text-sm text-ink-900">{p.resumo}</span>
                  <span className="block text-xs text-ink-500">{[shortUnitName(p.unidade), p.local, emBR(p.criadoEm), p.numeroDestino].filter(Boolean).join(' · ')}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
