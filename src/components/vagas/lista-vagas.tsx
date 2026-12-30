'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Briefcase, CalendarDays, ChevronDown, ChevronRight, FileText, MapPin, Search, UserRound } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/ds/select';
import { EmptyState } from '@/components/ui/ds/empty-state';
import { Andamento, ComQuemEsta, Selo, TrilhaDeFases } from '@/components/vagas/andamento';
import { acimaSemDecisao } from '@/lib/vagas/quadro';
import { cancelamentoPedido, perguntaAberta } from '@/lib/vagas/confirmacao';
import { shortUnitName } from '@/lib/unit-name';
import { ROTULO_DO_MOTIVO, type Motivo } from '@/lib/vagas/regras';
import { alertasDaVaga, caminhoDaVaga, cartoesDaLista, casaComABusca, curriculosParaAvaliar, diasEntre, FILTROS, filtroPadrao, ordenarVagas, passaNoFiltro, piorNivel, posicaoDaVaga, semCurriculo, type Filtro } from '@/lib/vagas/acompanhamento';
import { seloDoCurriculo, triagemDosCurriculos } from '@/lib/vagas/curriculo-situacao';
import { rotuloDaFase, tomDaFase } from '@/lib/vagas/vaga-candidatos';

const primeiroNome = (n: string) => n.trim().split(/\s+/).slice(0, 2).join(' ');
import type { VagaDTO } from '@/lib/vagas/tipos';

const emBR = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');
const diaEHora = (iso: string) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

/**
 * A LISTA de vagas (v1.249.0): um cartão por vaga com a TRILHA das fases, com
 * quem a vaga está, o que se espera e a triagem dos currículos — tudo à vista,
 * sem abrir a vaga. "Ver etapas e currículos" abre o detalhe ali mesmo. Tudo é
 * derivado da mesma lista que o servidor já recortou pelo alcance do usuário.
 */
export function ListaDeVagas({ vagas, aprovador, agoraISO, unidades }: { vagas: VagaDTO[]; aprovador: boolean; agoraISO: string; unidades: { id: string; name: string }[] }) {
  const agora = useMemo(() => new Date(agoraISO), [agoraISO]);
  const [filtro, setFiltro] = useState<Filtro>(() => filtroPadrao(vagas, aprovador));
  const [unidade, setUnidade] = useState('');
  const [busca, setBusca] = useState('');

  const daUnidade = useMemo(() => (unidade ? vagas.filter((v) => v.unitId === unidade) : vagas), [vagas, unidade]);
  const cartoes = useMemo(() => cartoesDaLista(daUnidade, agora), [daUnidade, agora]);
  const visiveis = useMemo(() => ordenarVagas(daUnidade.filter((v) => passaNoFiltro(v, filtro, agora) && casaComABusca(v, busca)), agora), [daUnidade, filtro, busca, agora]);
  const alternar = (f: Filtro) => setFiltro((atual) => (atual === f ? 'todas' : f));

  return (
    <div className="space-y-4" data-testid="lista-de-vagas">
      {/* Os números, compactos: tocar filtra; tocar de novo volta a "Todas". */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5" data-testid="resumo-das-vagas">
        <Numero rotulo="Aguardando aprovação" valor={cartoes.aguardando} apoio={cartoes.aguardandoForaDoPrazo ? `${cartoes.aguardandoForaDoPrazo} fora do prazo` : 'prazo: 1 dia útil'} tom={cartoes.aguardandoForaDoPrazo ? 'danger' : undefined} ativo={filtro === 'aguardando'} onClick={() => alternar('aguardando')} testId="cartao-aguardando" />
        <Numero rotulo="Devolvidas ao gerente" valor={cartoes.devolvidas} ativo={filtro === 'devolvidas'} onClick={() => alternar('devolvidas')} testId="cartao-devolvidas" />
        <Numero rotulo="No RH" valor={cartoes.noRh} apoio={[cartoes.semChegar ? `${cartoes.semChegar} sem chegar` : '', cartoes.curriculosParaAvaliar ? `${cartoes.curriculosParaAvaliar} currículo(s) p/ avaliar` : ''].filter(Boolean).join(' · ') || undefined} ativo={filtro === 'no-rh'} onClick={() => alternar('no-rh')} testId="cartao-no-rh" />
        <Numero rotulo="Precisam de atenção" valor={cartoes.atencao} apoio={cartoes.atrasadas ? `${cartoes.atrasadas} atrasada(s)` : undefined} tom={cartoes.atrasadas ? 'danger' : cartoes.atencao ? 'warning' : undefined} ativo={filtro === 'atencao'} onClick={() => alternar('atencao')} testId="cartao-atencao" />
        <Numero rotulo="Concluídas" valor={cartoes.concluidas} ativo={filtro === 'encerradas'} onClick={() => alternar('encerradas')} testId="cartao-concluidas" className="col-span-2 sm:col-span-1" />
      </div>

      {cartoes.porEtapa.length > 0 && (
        <p className="flex flex-wrap items-center gap-1 text-xs text-ink-700" data-testid="no-rh-por-etapa">
          <b className="text-ink-900">No RH, por etapa:</b>
          {cartoes.porEtapa.map((e) => <span key={e.nome} className="rounded-pill bg-sunken px-2 py-0.5 font-semibold text-ink-700">{e.nome} · {e.n}</span>)}
        </p>
      )}

      <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-3">
        <Select label="Mostrar" value={filtro} onValueChange={(v) => setFiltro(v as Filtro)} options={FILTROS} />
        {unidades.length > 1 && <Select label="Unidade" searchable value={unidade} onValueChange={setUnidade} options={[{ value: '', label: 'Todas' }, ...unidades.map((u) => ({ value: u.id, label: shortUnitName(u.name) }))]} />}
        <label className="block text-xs text-ink-500">Buscar
          <span className="relative mt-1 block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="código, nº do RH, unidade, cargo, quem pediu" className="h-10 pl-9 text-sm" />
          </span>
        </label>
      </div>

      {visiveis.length === 0 ? (
        <EmptyState icon={Briefcase} title="Nenhuma vaga neste filtro" description={vagas.length === 0 ? 'Use "Nova vaga" para pedir a primeira.' : 'Mude o filtro ou limpe a busca.'} />
      ) : (
        <ul className="space-y-3">
          {visiveis.map((v) => <li key={v.id}><CartaoDaVaga v={v} agora={agora} /></li>)}
        </ul>
      )}
      <p className="text-xs text-ink-500">{visiveis.length} de {daUnidade.length} vaga(s).</p>
    </div>
  );
}

function Numero({ rotulo, valor, apoio, tom, ativo, onClick, testId, className }: { rotulo: string; valor: number; apoio?: string; tom?: 'danger' | 'warning'; ativo: boolean; onClick: () => void; testId: string; className?: string }) {
  const cor = tom === 'danger' && valor > 0 ? 'text-danger' : tom === 'warning' && valor > 0 ? 'text-warning' : 'text-ink-900';
  return (
    <button
      type="button" onClick={onClick} aria-pressed={ativo} data-testid={testId}
      className={`sgo-panel sgo-panel--solid flex items-center gap-3 px-3 py-2 text-left outline-none transition-shadow hover:shadow-sgo-card-hover focus-visible:shadow-sgo-focus ${ativo ? 'border-brand ring-2 ring-brand/15' : ''} ${className ?? ''}`}
    >
      <span className={`sgo-type-24 font-bold tabular-nums ${cor}`}>{valor}</span>
      <span className="min-w-0">
        <span className="block text-xs font-semibold leading-tight text-ink-900">{rotulo}</span>
        {apoio && <span className={`block sgo-type-11 leading-tight ${tom === 'danger' ? 'text-danger' : 'text-ink-500'}`}>{apoio}</span>}
      </span>
    </button>
  );
}

const CLASSE_DO_PASSO: Record<string, string> = { feita: 'bg-success', atual: 'bg-brand', parada: 'bg-danger', pendente: 'bg-line-strong' };

function CartaoDaVaga({ v, agora }: { v: VagaDTO; agora: Date }) {
  const [aberto, setAberto] = useState(false);
  const p = posicaoDaVaga(v);
  const alertas = alertasDaVaga(v, agora);
  const nivel = piorNivel(alertas);
  const novos = curriculosParaAvaliar(v);
  const motivos = [...new Set(v.posicoes.map((x) => ROTULO_DO_MOTIVO[x.motivo as Motivo] ?? x.motivo).filter(Boolean))].join(' · ') || '—';
  const triagem = triagemDosCurriculos(v.curriculos, v);
  const aberta = v.status !== 'CONCLUIDA' && v.status !== 'CANCELADA';
  const dias = diasEntre(new Date(v.createdAt), agora);
  const faixa = nivel === 'vermelho' ? 'bg-danger' : nivel === 'ambar' ? 'bg-warning' : p.estado === 'concluida' ? 'bg-success' : p.estado === 'cancelada' ? 'bg-line-strong' : 'bg-brand';

  return (
    <article className="sgo-panel sgo-panel--solid relative overflow-hidden" data-testid="cartao-da-vaga" data-nivel={nivel ?? 'ok'}>
      <span aria-hidden className={`absolute inset-y-0 left-0 w-1 ${faixa}`} />
      <div className="grid grid-cols-1 gap-4 p-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        {/* Quem é a vaga. */}
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/modulos/vagas/${v.id}`} className="text-sm font-bold text-brand hover:underline" data-testid="link-da-vaga">{v.codigo}</Link>
            {v.codigoRh && <span className="text-xs text-ink-500">RH: {v.codigoRh}</span>}
            {v.prioridade === 'URGENTE' && <Selo tom="danger">Urgente</Selo>}
            <ComQuemEsta p={p} />
          </div>
          <p className="sgo-type-17 font-bold leading-tight text-ink-900 break-words">{v.cargoResumo}</p>
          <p className="text-xs text-ink-700">{v.quantidade} pessoa(s) · {motivos}</p>
          <dl className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-700">
            <div className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-ink-400" aria-hidden /><dt className="sr-only">Unidade</dt><dd>{shortUnitName(v.unitName)}</dd></div>
            <div className="flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5 text-ink-400" aria-hidden /><dt>Início:</dt><dd className="font-semibold tabular-nums text-ink-900">{emBR(v.inicioDesejado)}</dd></div>
            <div className="flex items-center gap-1"><UserRound className="h-3.5 w-3.5 text-ink-400" aria-hidden /><dt className="sr-only">Solicitado por</dt><dd>{v.createdByName} · {emBR(v.createdAt)}{aberta ? ` · há ${dias} dia(s)` : ''}</dd></div>
          </dl>
        </div>

        {/* Onde está e o que se espera. */}
        <div className="min-w-0 space-y-3">
          <TrilhaDeFases p={p} />
          <div className="rounded-card bg-sunken px-3 py-2">
            <Andamento p={p} alertas={alertas} agora={agora.getTime()} candidato={v.rhCandidato} extra={novos ? `${novos} currículo(s) novo(s) para o supervisor avaliar` : null} />
          </div>
        </div>
      </div>

      {/* v1.261.0 — os candidatos do RH que acompanham esta vaga. */}
      {v.candidatos && v.candidatos.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-2" data-testid="candidatos-na-linha">
          <span className="flex items-center gap-1 text-xs font-semibold text-ink-900"><UserRound className="h-3.5 w-3.5 text-ink-400" aria-hidden /> Candidatos:</span>
          {v.candidatos.slice(0, 4).map((c) => (
            <Link key={c.candidatoId} href={`/modulos/candidatos/${c.unitId}/${encodeURIComponent(c.candidatoId)}`} className="hover:underline">
              <Selo tom={tomDaFase(c.fase)}>{primeiroNome(c.nome)} · {rotuloDaFase(c.fase)}</Selo>
            </Link>
          ))}
          {v.candidatos.length > 4 && <span className="text-xs text-ink-500">+{v.candidatos.length - 4}</span>}
        </div>
      )}

      {/* A triagem dos currículos + abrir o detalhe ali mesmo. */}
      <div className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-2">
        <span className="flex items-center gap-1 text-xs font-semibold text-ink-900"><FileText className="h-3.5 w-3.5 text-ink-400" aria-hidden /> Currículos:</span>
        {acimaSemDecisao(v, v.quadro?.acima ?? 0) && <Selo tom="danger" testId="selo-acima-do-quadro">Acima do quadro em {v.quadro?.acima}</Selo>}
        {cancelamentoPedido(v) && <Selo tom="danger" testId="selo-cancelamento-pedido">Cancelamento pedido</Selo>}
        {perguntaAberta(v) && <Selo tom="warning" testId="selo-ainda-precisa">Ainda precisa?</Selo>}
        {semCurriculo(v) && <Selo tom="neutral" testId="selo-sem-curriculo">Sem currículo · CapacitaRH</Selo>}
        {triagem.map((t) => <Selo key={t.rotulo} tom={t.tom} testId="selo-da-triagem">{t.n} {t.rotulo}</Selo>)}
        <span className="ml-auto flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setAberto((a) => !a)} aria-expanded={aberto} className="sgo-btn sgo-btn--sm" data-testid="ver-etapas">
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${aberto ? 'rotate-180' : ''}`} /> {aberto ? 'Recolher' : 'Ver etapas e currículos'}
          </button>
          <Link href={`/modulos/vagas/${v.id}`} className="sgo-btn sgo-btn--sm" data-testid="abrir-vaga">Abrir vaga <ChevronRight className="h-3.5 w-3.5" /></Link>
        </span>
      </div>

      {aberto && <DetalheNaLista v={v} />}
    </article>
  );
}

/** O detalhe sem sair da lista: as 11 etapas com data e quem fez, e cada currículo com a situação. */
function DetalheNaLista({ v }: { v: VagaDTO }) {
  const { passos, notas } = caminhoDaVaga(v);
  const curriculos = v.curriculos.filter((c) => !c.removido);
  return (
    <div className="grid grid-cols-1 gap-4 border-t border-line bg-sunken/50 p-4 lg:grid-cols-2" data-testid="detalhe-na-lista">
      <div>
        <p className="mb-2 text-xs font-bold text-ink-900">As etapas</p>
        <ol className="space-y-1">
          {passos.map((s) => (
            <li key={s.n} className="flex items-start gap-2 text-xs" data-situacao={s.situacao}>
              <span aria-hidden className={`mt-1 h-2 w-2 shrink-0 rounded-pill ${CLASSE_DO_PASSO[s.situacao]}`} />
              <span className="min-w-0">
                <span className={s.situacao === 'pendente' ? 'text-ink-500' : 'font-semibold text-ink-900'}>{s.n}. {s.nome}</span>
                <span className="text-ink-500"> — {s.quem}</span>
                {s.quando && <span className="block text-ink-500">{diaEHora(s.quando)}{s.porQuem ? ` · ${s.porQuem}` : ''}</span>}
                {s.situacao === 'atual' && <span className="block text-ink-700">{s.oQue}</span>}
              </span>
            </li>
          ))}
        </ol>
        {notas.length > 0 && <p className="mt-2 text-xs font-semibold text-warning">{notas.join(' · ')}</p>}
      </div>
      <div>
        <p className="mb-2 text-xs font-bold text-ink-900">Currículos ({curriculos.length})</p>
        {curriculos.length === 0 ? (
          <p className="text-xs text-ink-700">Nenhum currículo enviado pela unidade. A seleção é feita pelo RH (CapacitaRH).</p>
        ) : (
          <ul className="space-y-2">
            {curriculos.map((c) => {
              const s = seloDoCurriculo(c, v);
              return (
                <li key={c.id} className="rounded-card border border-line bg-surface px-3 py-2 text-xs" data-testid="curriculo-na-lista">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="min-w-0 break-words font-semibold text-ink-900">{c.nomeArquivo}</span>
                    <Selo tom={s.tom}>{s.rotulo}</Selo>
                  </div>
                  <p className="mt-0.5 text-ink-700">{s.frase}</p>
                  {s.observacao && <p className="mt-0.5 text-ink-700">RH: {s.observacao}</p>}
                  {s.quando && <p className="mt-0.5 text-ink-500">{diaEHora(s.quando)}</p>}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
