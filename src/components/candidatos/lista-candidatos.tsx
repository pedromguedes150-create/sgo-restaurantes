'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ChevronRight, Hand } from 'lucide-react';
import { SearchField } from '@/components/ui/ds/field';
import { Iniciais, LinhaDeEtapas } from '@/components/candidatos/linha-de-etapas';
import { contagemPorEtapa, filtrarCandidatos, iniciaisDoNome, type CandidatoResumo } from '@/lib/candidatos/regras';

/**
 * A LISTA de candidatos (v1.254.1 — só apresentação). Busca e filtros são NA
 * TELA, sobre o que o RH já devolveu: nenhuma chamada nova, nenhuma regra nova.
 * Em andamento, os que dependem do gerente ficam num bloco próprio no topo.
 */
export interface CandidatoDaLista extends CandidatoResumo { unitId: string; unitName: string }

export function ListaDeCandidatos({ candidatos, encerrados, variasUnidades }: { candidatos: CandidatoDaLista[]; encerrados: boolean; variasUnidades: boolean }) {
  const [busca, setBusca] = useState('');
  const [etapa, setEtapa] = useState('');
  const [soComVoce, setSoComVoce] = useState(false);

  const etapas = useMemo(() => contagemPorEtapa(candidatos), [candidatos]);
  const comVoce = useMemo(() => candidatos.filter((c) => c.precisaDoGerente).length, [candidatos]);
  const vistos = useMemo(() => filtrarCandidatos(candidatos, { busca, etapa, soComVoce }), [candidatos, busca, etapa, soComVoce]);
  const seus = encerrados ? [] : vistos.filter((c) => c.precisaDoGerente);
  const resto = encerrados ? vistos : vistos.filter((c) => !c.precisaDoGerente);
  const filtrando = Boolean(busca.trim() || etapa || soComVoce);
  const limpar = () => { setBusca(''); setEtapa(''); setSoComVoce(false); };

  const chip = (ativo: boolean) => `inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-3 py-2 text-xs font-semibold transition-colors ${ativo ? 'border-brand bg-brand text-on-brand' : 'border-line bg-surface text-ink-700 hover:border-brand'}`;

  return (
    <div className="space-y-4" data-testid="lista-de-candidatos">
      <div className="sgo-panel sgo-panel--solid space-y-3 p-3">
        <SearchField value={busca} onValueChange={setBusca} placeholder="Buscar por nome, cargo ou unidade…" aria-label="Buscar candidato" data-testid="busca-de-candidato" />
        {/* No celular os filtros rolam de lado dentro da própria faixa — a página não rola. */}
        <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1" data-testid="filtros-de-etapa">
          <button type="button" className={chip(!etapa && !soComVoce)} aria-pressed={!etapa && !soComVoce} onClick={() => { setEtapa(''); setSoComVoce(false); }}>Todos <span className="opacity-80">{candidatos.length}</span></button>
          {!encerrados && comVoce > 0 && (
            <button type="button" className={chip(soComVoce)} aria-pressed={soComVoce} onClick={() => setSoComVoce((v) => !v)} data-testid="filtro-com-voce"><Hand className="h-3.5 w-3.5" aria-hidden /> É com você <span className="opacity-80">{comVoce}</span></button>
          )}
          {etapas.map((e) => (
            <button key={e.etapa} type="button" className={chip(etapa === e.etapa)} aria-pressed={etapa === e.etapa} onClick={() => setEtapa((v) => (v === e.etapa ? '' : e.etapa))}>{e.etapa} <span className="opacity-80">{e.qtd}</span></button>
          ))}
        </div>
        {filtrando && (
          <p className="flex flex-wrap items-center gap-2 text-xs text-ink-500" data-testid="resultado-do-filtro">
            Mostrando <b className="text-ink-900">{vistos.length}</b> de {candidatos.length}.
            <button type="button" className="font-semibold text-brand" onClick={limpar}>Limpar filtros</button>
          </p>
        )}
      </div>

      {vistos.length === 0 && (
        <p className="sgo-panel sgo-panel--solid p-6 text-center text-sm text-ink-500" data-testid="lista-vazia">
          {filtrando ? 'Nenhum candidato com esse filtro.' : encerrados ? 'Nenhum candidato encerrado nos últimos 90 dias.' : 'Nenhum candidato em andamento.'}
        </p>
      )}

      {seus.length > 0 && (
        <section data-testid="bloco-com-voce">
          <h2 className="mb-2 flex items-center gap-2 sgo-type-11 font-semibold text-brand"><Hand className="h-4 w-4" aria-hidden /> É com você <span className="sgo-count">{seus.length}</span></h2>
          <Grade xs={seus} encerrados={encerrados} variasUnidades={variasUnidades} />
        </section>
      )}
      {resto.length > 0 && (
        <section data-testid="bloco-acompanhando">
          {seus.length > 0 && <h2 className="mb-2 sgo-type-11 font-semibold text-ink-500">Com o RH — só acompanhar <span className="font-normal">({resto.length})</span></h2>}
          <Grade xs={resto} encerrados={encerrados} variasUnidades={variasUnidades} />
        </section>
      )}
    </div>
  );
}

function Grade({ xs, encerrados, variasUnidades }: { xs: CandidatoDaLista[]; encerrados: boolean; variasUnidades: boolean }) {
  return (
    <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      {xs.map((c) => <li key={c.candidatoId}><Cartao c={c} encerrados={encerrados} variasUnidades={variasUnidades} /></li>)}
    </ul>
  );
}

function Cartao({ c, encerrados, variasUnidades }: { c: CandidatoDaLista; encerrados: boolean; variasUnidades: boolean }) {
  const reprovado = c.reprovado;
  const faixa = c.precisaDoGerente ? 'bg-brand' : reprovado ? 'bg-danger' : encerrados ? 'bg-line-strong' : 'bg-success';
  const linha = [c.cargo, variasUnidades ? c.unitName : ''].filter(Boolean).join(' · ');
  return (
    <Link
      href={`/modulos/candidatos/${c.unitId}/${encodeURIComponent(c.candidatoId)}`}
      data-testid="cartao-do-candidato" data-com-voce={c.precisaDoGerente || undefined}
      className="sgo-panel sgo-panel--solid relative block h-full overflow-hidden p-4 pl-5 transition-shadow hover:shadow-sgo-card-hover"
    >
      <span aria-hidden className={`absolute inset-y-0 left-0 w-1 ${faixa}`} />
      <div className="flex items-start gap-3">
        <Iniciais texto={iniciaisDoNome(c.nome)} destaque={c.precisaDoGerente} />
        <div className="min-w-0 flex-1">
          <p className="break-words text-sm font-bold leading-tight text-ink-900">{c.nome}</p>
          <p className="mt-0.5 break-words text-xs text-ink-500">{linha || '—'}</p>
        </div>
        <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-ink-400" aria-hidden />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {c.precisaDoGerente && <span className="sgo-tag sgo-tag--blue">É com você</span>}
        {/* Reprovado: só o selo. Em qual etapa foi, a tela não diz. */}
        {reprovado && <span className="sgo-tag sgo-tag--red" data-testid="selo-reprovado">Reprovado</span>}
        {(c.etapa || !reprovado) && <span className={`sgo-tag ${encerrados ? 'sgo-tag--gray' : 'sgo-tag--sky'}`}>{c.etapa || c.situacao || '—'}</span>}
        {encerrados && !reprovado && c.situacao && c.situacao !== c.etapa && <span className="text-[11px] font-semibold text-ink-500">{c.situacao}</span>}
        {c.vaga?.codigoSgo && <span className="text-[11px] text-ink-500">Vaga {c.vaga.codigoSgo}</span>}
      </div>

      <div className="mt-3"><LinhaDeEtapas etapas={c.etapas} compacta /></div>
      {c.motivo && <p className="mt-2 break-words text-[11px] text-ink-500">Motivo: {c.motivo}</p>}
    </Link>
  );
}
