'use client';

import { useState, useMemo, Fragment } from 'react';
import { useRouter } from 'next/navigation';
import { abaInicial, podeAba, type AcessoAbas } from '@/lib/permissions/abas';
import { Wand2, CopyCheck, FileSpreadsheet, Printer, CalendarPlus, Settings2, Trash2, Filter, X, ArrowRightLeft, BellRing, CalendarCheck, CalendarDays, GitCompare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/ds/select';
import { SgoModal } from '@/components/sgo/sgo-modal';
import { SgoKpis } from '@/components/sgo/sgo-kpi';
import { LargeTitle } from '@/components/layout/page-chrome';
import { DatePicker } from '@/components/ui/ds/date-picker';
import { StatCard } from '@/components/ui/ds/stat-card';
import { shortUnitName } from '@/lib/unit-name';
import { cn } from '@/lib/utils';
import {
  filtrarLinhas, opcoesDosFiltros, resumoDaGrade, totaisDaLinha, detalheDasAusencias, celulaDivergente, diaDeHoje,
  type FiltrosDaGrade, type ModoDaGrade,
} from '@/lib/schedule/grade-filtros';
import { PaletaDeStatus } from './paleta-de-status';
import { STATUS, STATUS_ORDER } from './status-visual';

type DayStatus = 'WORK' | 'OFF' | 'FALTA_INJUST' | 'FALTA_JUST' | 'ATESTADO' | 'FERIAS' | 'ATRASO' | 'AFASTADO' | 'LICENCA';
type ScheduleType = 'TWELVE36_ODD' | 'TWELVE36_EVEN' | 'SIX_ONE' | 'FIVE_TWO' | 'CUSTOM';
interface Cell { planned: DayStatus; actual: DayStatus | null }
interface Row {
  collaboratorId: string; name: string; jobTitle: string | null; typeLabel: string; scheduleType: ScheduleType; shiftLabel: string | null;
  /** Setor(es) do Mapa de Funções — é por onde o gerente filtra a grade. */
  setores?: string[];
  days: Cell[];
}
interface Grid { year: number; month: number; daysCount: number; rows: Row[]; withoutSchedule: { id: string; name: string }[] }
interface Unit { id: string; name: string }
interface Turno { id: string; name: string; startTime: string | null; endTime: string | null }
interface Pattern { collaboratorId: string; scheduleType: ScheduleType; anchorDate: string; shiftId: string | null; customMask: string | null }

/**
 * Fundo pelos tokens `-bg`, não por tinta da própria cor: a 15-25% o par
 * texto/fundo ficava em 5,57-6,63:1, abaixo do AAA. Atestado usava
 * bg-blue-100/text-blue-700 — cor crua do Tailwind, fora do sistema — e passou
 * a usar `info`, que é o token para o que é informativo e não é alerta.
 */
/* `STATUS` e `STATUS_ORDER` vivem em ./status-visual (v1.173.0): a grade, a
   legenda, os totais e a paleta de edição leem a MESMA tabela de cores. */
const ABSENCE: DayStatus[] = ['FALTA_INJUST', 'FALTA_JUST', 'ATESTADO', 'FERIAS', 'AFASTADO', 'LICENCA'];
const TYPE_OPTIONS: { value: ScheduleType; label: string }[] = [
  { value: 'TWELVE36_ODD', label: '12x36 — Turno Ímpar' },
  { value: 'TWELVE36_EVEN', label: '12x36 — Turno Par' },
  { value: 'SIX_ONE', label: '6x1' },
  { value: 'FIVE_TWO', label: '5x2' },
  { value: 'CUSTOM', label: 'Personalizada' },
];
const WD = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

/**
 * O PAPEL DA ESCALA (v1.173.1): A4 paisagem com 5mm de margem, só enquanto
 * esta tela está montada — um `@page` global mudaria a impressão de TODO
 * relatório do sistema. As regras da grade uniforme (borda por célula, miolo
 * de status sem borda, faixa de grupo, nome que quebra, larguras 176 + 31×26
 * + 76 = 1058px) vivem em `src/styles/globals.css` sob `.escala-grade`.
 */
const CSS_IMPRESSAO = '@page { size: A4 landscape; margin: 5mm; }';
const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

import { EmployeeScheduleForm, type TipoDeEscala } from './employee-schedule-form';
import { MigrateLegacyPanel } from './migrate-legacy-panel';
import Link from 'next/link';
import { CalendarRange } from 'lucide-react';

export function ScheduleClient({ units, selectedUnitId, year, month, grid, collaborators, turnos, patterns, tiposDeEscala = [], escalasLegadas = 0, isAdmin = false, podeVerFolgas = true, abas = {}, preenchimento = null, podePreencher = false, podeLimpar = false, nomeDaUnidade = '', resumoDoMes = null, links = { trocas: true, avisos: true } }: {
  units: Unit[]; selectedUnitId: string; year: number; month: number; grid: Grid; collaborators: Unit[]; turnos: Turno[]; patterns: Pattern[];
  /** Tipos cadastrados em Configurações → Tipos de escala. */
  tiposDeEscala?: TipoDeEscala[];
  /** A tela de Folgas da unidade é uma parte própria na matriz de perfis. */
  podeVerFolgas?: boolean;
  /** Quais atalhos do módulo o perfil pode abrir (Trocas de escala, Avisos ao RH). */
  links?: { trocas: boolean; avisos: boolean };
  /** Quem preencheu o Planejado deste mês, e quando (nulo = ainda calculado). */
  preenchimento?: { por: string; em: string; primeiro: string } | null;
  /** O perfil pode congelar o mês (aba Planejado com Editar). */
  podePreencher?: boolean;
  /** Só o Administrador limpa o mês inteiro da unidade. */
  podeLimpar?: boolean;
  /** Nome exato da unidade — é o que se digita para confirmar a limpeza. */
  nomeDaUnidade?: string;
  /** Quanto existe no mês, para a confirmação dizer o tamanho do estrago. */
  resumoDoMes?: { congelados: number; realizados: number; avisosPendentes: number } | null;
  /** Abas liberadas para o perfil (Configurações → Perfis de acesso). */
  abas?: AcessoAbas;
  /** Quantas escalas ainda usam o gerador antigo (só Admin migra). */
  escalasLegadas?: number;
  isAdmin?: boolean;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<ModoDaGrade>(abaInicial(abas, 'SCHEDULE', 'realizado') as ModoDaGrade);
  const [busy, setBusy] = useState(false);
  /* Filtros da grade (fase 2). Vivem só na tela: são um jeito de OLHAR o mês,
     não uma consulta diferente — o servidor manda a unidade inteira. */
  const [filtros, setFiltros] = useState<FiltrosDaGrade>({});
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const opcoes = useMemo(() => opcoesDosFiltros(grid.rows), [grid.rows]);
  const linhasVisiveis = useMemo(() => filtrarLinhas(grid.rows, filtros, mode) as Row[], [grid.rows, filtros, mode]);
  const resumo = useMemo(() => resumoDaGrade(linhasVisiveis, mode), [linhasVisiveis, mode]);
  const filtrosAtivos = Object.values(filtros).filter((v) => v !== undefined && v !== '' && v !== false).length;
  /* A célula em edição e o botão que a abriu — a paleta se posiciona por ele. */
  const [edit, setEdit] = useState<{ key: string; el: HTMLElement } | null>(null); // key = `${collabId}:${day}`
  const hoje = useMemo(() => diaDeHoje(year, month), [year, month]);
  const [showAbsence, setShowAbsence] = useState(false);
  const [showPattern, setShowPattern] = useState(grid.rows.length === 0);
  /** Folha de limpeza do mês: guarda o que a pessoa digitou para confirmar. */
  const [limpando, setLimpando] = useState(false);
  const [confirmacao, setConfirmacao] = useState('');

  /** Como o postJson, mas devolve o resumo do preenchimento para a tela contar. */
  async function postResumo(body: Record<string, unknown>): Promise<{ preenchidos: number; semConfiguracao: string[]; dias: number } | null> {
    setBusy(true);
    try {
      const res = await fetch('/api/schedule', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { alert(d.error ?? 'Falha'); return null; }
      router.refresh();
      return d.resumo ?? null;
    } finally { setBusy(false); }
  }

  function nav(params: Record<string, string | number>) {
    const sp = new URLSearchParams({ unit: selectedUnitId, year: String(year), month: String(month), ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])) });
    router.push(`/modulos/escala?${sp.toString()}`);
  }

  async function postJson(payload: Record<string, unknown>): Promise<boolean> {
    setBusy(true);
    try {
      const res = await fetch('/api/schedule', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { alert(data.error ?? 'Falha'); return false; }
      /* v1.253.0 — a mudança de quem já tem escala vira um termo: leva para a tela das assinaturas. */
      if (data.termo?.id) { router.push(`/modulos/pessoas/termos/${data.termo.id}`); return true; }
      router.refresh(); return true;
    } finally { setBusy(false); }
  }

  async function setCell(collaboratorId: string, day: number, status: DayStatus | 'CLEAR') {
    const date = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    setEdit(null);
    if (status === 'CLEAR') await postJson({ action: 'clearActual', collaboratorId, unitId: selectedUnitId, date });
    else await postJson({ action: 'setActual', collaboratorId, unitId: selectedUnitId, date, status });
  }

  const wdOf = (d: number) => WD[new Date(Date.UTC(year, month - 1, d, 12)).getUTCDay()];
  const isWeekend = (d: number) => { const w = new Date(Date.UTC(year, month - 1, d, 12)).getUTCDay(); return w === 0 || w === 6; };

  const exportUrl = (m: 'realizado' | 'planejado') => `/api/schedule/export?unit=${selectedUnitId}&year=${year}&month=${month}&mode=${m}`;

  const unitName = units.find((u) => u.id === selectedUnitId)?.name ?? '';
  const modeLabel = mode === 'planejado' ? 'Planejado' : mode === 'realizado' ? 'Realizado' : 'Comparação';

  return (
    <div className="space-y-4">
      {/* A4 paisagem, numa folha só: sem isto o print cai no padrão do
          navegador (retrato) e a grade de até 31 colunas nasce pedindo mais
          largura do que a folha tem. Um `<style>` dentro do componente vale
          só enquanto esta tela está montada — não afeta a impressão de mais
          nenhum outro relatório do sistema. */}
      {/* Margem enxuta: com 25+ linhas numa unidade, cada mm de margem é
          espaço que sai das linhas da grade — 5mm ainda imprime sem cortar
          nada na maioria das impressoras. */}
      {/* O CSS de impressão (`CSS_IMPRESSAO`, acima) também desliga o quadro
          de rolagem da tela — altura limitada, cabeçalho e nomes fixos — que
          no papel não faz sentido. */}
      <style>{CSS_IMPRESSAO}</style>

      {/* Cabeçalho só de impressão: os seletores de unidade/mês/ano ficam
          `print:hidden` (fazem parte da barra de ações), e sem isto a folha
          impressa — que vai para o quadro da unidade — não diria nem de qual
          unidade nem de qual mês ela é. */}
      {/* `print:mt-0`: o `space-y-4` do container conta QUALQUER irmão
          anterior no DOM para decidir a margem — inclusive o `<style>` acima
          e as barras `print:hidden` — então sem isto sobrariam ~3×16px de
          espaço em branco na impressão antes de cada bloco visível, espaço
          que falta exatamente para a última linha da grade caber. */}
      <div className="hidden print:mt-0 print:block">
        {/* Só aparece na impressão — usa um tamanho pequeno e fixo (não a
            escala tipográfica da tela), porque aqui cada px conta para caber
            a grade inteira numa folha só. */}
        <p className="text-xs font-bold leading-tight text-ink-900">Escala — {shortUnitName(unitName)} · {MONTHS[month - 1]}/{year} · {modeLabel}</p>
      </div>

      {/* Cabeçalho do kit (Fase 4): [título] — [Planejado · Realizado ·
          Comparação, abas de ESTADO com o nº de pessoas divergentes] — [ações
          do módulo: Trocas, Avisos ao RH, Excel, PDF]. */}
      <div className="print:hidden">
        <LargeTitle
          title="Escala de funcionários"
          subtitle="Controle de presença mensal — Planejado, Realizado e Comparação."
          tabs={(['planejado', 'realizado', 'comparacao'] as const).filter((m) => podeAba(abas, m)).map((m) => ({
            label: m === 'planejado' ? 'Planejado' : m === 'realizado' ? 'Realizado' : 'Comparação',
            icon: m === 'planejado' ? <CalendarDays className="h-3.5 w-3.5" /> : m === 'realizado' ? <CalendarCheck className="h-3.5 w-3.5" /> : <GitCompare className="h-3.5 w-3.5" />,
            active: mode === m,
            badge: m === 'comparacao' ? resumo.pessoasDivergentes : undefined,
            testId: `aba-${m}`,
            onClick: () => setMode(m),
          }))}
          actions={(
            <div className="flex flex-wrap items-center gap-2">
              {links.trocas && <Link href={`/modulos/escala/trocas?unit=${selectedUnitId}`} className="sgo-btn"><ArrowRightLeft className="h-3.5 w-3.5" /> Trocas de escala (RH)</Link>}
              {links.avisos && <Link href={`/modulos/escala/avisos-rh?unit=${selectedUnitId}`} className="sgo-btn"><BellRing className="h-3.5 w-3.5" /> Avisos ao RH</Link>}
              <a href={exportUrl(mode === 'planejado' ? 'planejado' : 'realizado')} className="sgo-btn"><FileSpreadsheet className="h-3.5 w-3.5" /> Excel</a>
              <button type="button" className="sgo-btn" onClick={() => window.print()}><Printer className="h-3.5 w-3.5" /> PDF</button>
            </div>
          )}
        />
      </div>

      {/* Linha de filtros do kit: unidade, mês, ano e o botão que abre os
          filtros da grade. */}
      <div className="sgo-filtros -mx-4 items-end print:hidden">
        <div className="w-44"><Select label="Unidade" size="sm" value={selectedUnitId} onValueChange={(v) => nav({ unit: v })} options={units.map((u) => ({ value: u.id, label: shortUnitName(u.name) }))} /></div>
        <div className="w-36"><Select label="Mês" size="sm" value={String(month)} onValueChange={(v) => nav({ month: v })} options={MONTHS.map((mn, i) => ({ value: String(i + 1), label: mn }))} /></div>
        <div className="w-28"><Select label="Ano" size="sm" value={String(year)} onValueChange={(v) => nav({ year: v })} options={[year - 1, year, year + 1].map((y) => ({ value: String(y), label: String(y) }))} /></div>
        <button type="button" className={cn('sgo-btn ml-auto', filtrosAtivos > 0 && 'sgo-btn--primary')} aria-expanded={mostrarFiltros} onClick={() => setMostrarFiltros((v) => !v)}>
          <Filter className="h-3.5 w-3.5" /> Filtros{filtrosAtivos > 0 ? ` (${filtrosAtivos})` : ''}
        </button>
      </div>

      {mostrarFiltros && (
        <div className="sgo-panel sgo-panel--solid flex flex-wrap items-end gap-2 p-3 print:hidden">
          <div className="w-48">
            <Label htmlFor="esc-nome" className="text-xs">Nome ou função</Label>
            <Input id="esc-nome" value={filtros.nome ?? ''} onChange={(e) => setFiltros((f) => ({ ...f, nome: e.target.value || undefined }))} placeholder="Procurar…" className="mt-1 h-9 text-sm" />
          </div>
          {opcoes.tipos.length > 1 && (
            <div className="w-44"><Select label="Tipo de escala" size="sm" value={filtros.tipo ?? ''} onValueChange={(v) => setFiltros((f) => ({ ...f, tipo: v || undefined }))} options={[{ value: '', label: 'Todos' }, ...opcoes.tipos.map((t) => ({ value: t, label: t }))]} /></div>
          )}
          {opcoes.setores.length > 0 && (
            <div className="w-44"><Select label="Setor (Mapa de Funções)" size="sm" value={filtros.setor ?? ''} onValueChange={(v) => setFiltros((f) => ({ ...f, setor: v || undefined }))} options={[{ value: '', label: 'Todos' }, ...opcoes.setores.map((t) => ({ value: t, label: t }))]} /></div>
          )}
          {opcoes.horarios.length > 1 && (
            <div className="w-40"><Select label="Horário" size="sm" value={filtros.horario ?? ''} onValueChange={(v) => setFiltros((f) => ({ ...f, horario: v || undefined }))} options={[{ value: '', label: 'Todos' }, ...opcoes.horarios.map((t) => ({ value: t, label: t }))]} /></div>
          )}
          {mode === 'comparacao' && (
            <label className="flex h-9 items-center gap-2 text-sm text-ink-900">
              <input type="checkbox" checked={Boolean(filtros.soDivergentes)} onChange={(e) => setFiltros((f) => ({ ...f, soDivergentes: e.target.checked || undefined }))} className="h-4 w-4 accent-brand" />
              Só quem divergiu do planejado
            </label>
          )}
          {filtrosAtivos > 0 && (
            <Button size="sm" variant="ghost" onClick={() => setFiltros({})}><X className="h-4 w-4" /> Limpar filtros</Button>
          )}
        </div>
      )}

      {/* Os quatro blocos (fase 2): a soma das linhas VISÍVEIS. Filtrou a
          Cozinha, os números são da Cozinha — um bloco da unidade inteira ao
          lado de uma grade filtrada diria dois números que não conversam. */}
      {grid.rows.length > 0 && (
        <SgoKpis className="grid-cols-2 sm:grid-cols-4 print:hidden" flush>
          <StatCard label="Na grade" value={resumo.pessoas} hint={filtrosAtivos > 0 ? `de ${grid.rows.length} na unidade` : 'colaboradores com escala'} />
          <StatCard label="Dias de trabalho" value={resumo.trabalho} hint={mode === 'realizado' && resumo.vazios > 0 ? `${resumo.vazios} dia(s) sem marcação` : mode === 'planejado' ? 'previstos no mês' : 'registrados'} />
          <StatCard label="Folgas" value={resumo.folgas} hint={mode === 'planejado' ? 'previstas no mês' : 'registradas'} />
          {mode === 'comparacao'
            ? <StatCard label="Divergências" value={resumo.divergencias} tone={resumo.divergencias > 0 ? 'danger' : 'default'} hint={resumo.pessoasDivergentes > 0 ? `em ${resumo.pessoasDivergentes} pessoa(s)` : 'realizado = planejado'} />
            : <StatCard label="Ausências" value={resumo.ausencias} tone={resumo.ausencias > 0 ? 'warning' : 'default'} hint={detalheDasAusencias(resumo) || 'faltas, atestados e férias'} />}
        </SgoKpis>
      )}

      {/* Ações da aba */}
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        {mode === 'realizado' && (
          <>
            {/* Antes se chamava "Preencher automaticamente", nome que sugeria
                planejar — e planejar é o que o PLANEJADO faz sozinho. Aqui o
                que se faz é registrar presença, e o nome tem de dizer isso. */}
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => { if (confirm('Completar os dias VAZIOS do Realizado com o Planejado?\n\nO que você já marcou não é tocado.')) postJson({ action: 'fill', unitId: selectedUnitId, year, month, mode: 'empty' }); }}><Wand2 className="h-4 w-4" /> Completar dias vazios</Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => { if (confirm('Copiar TODO o Planejado para o Realizado do mês?\n\nISTO SOBRESCREVE o que já foi marcado — faltas e atrasos do mês serão substituídos pelo previsto. Dias com ATESTADO/LICENÇA (Central de Atestados e Afins) e com FÉRIAS ficam como estão.')) postJson({ action: 'fill', unitId: selectedUnitId, year, month, mode: 'all' }); }}><CopyCheck className="h-4 w-4" /> Puxar Realizado = Planejado</Button>
            <Button size="sm" variant="outline" onClick={() => setShowAbsence((v) => !v)}><CalendarPlus className="h-4 w-4" /> Registrar ausência</Button>
          </>
        )}
        {podePreencher && (
          /* O que dá sentido ao Planejado: ele deixa de ser recalculado a cada
             visita e passa a ser o que foi montado neste momento. */
          <Button
            size="sm" variant="outline" disabled={busy}
            onClick={async () => {
              const aviso = preenchimento
                ? 'Refazer o Planejado deste mês a partir da configuração atual de cada colaborador?\n\nO que estava congelado é substituído. O Realizado não é tocado.'
                : 'Montar o Planejado deste mês a partir da configuração de cada colaborador?\n\nDepois disso o mês para de mudar sozinho quando alguém alterar um cadastro. O Realizado não é tocado.';
              if (!confirm(aviso)) return;
              const r = await postResumo({ action: 'fillPlanned', unitId: selectedUnitId, year, month });
              if (r) {
                const fora = r.semConfiguracao.length;
                alert(`Planejado montado para ${r.preenchidos} colaborador(es) em ${r.dias} dias.` +
                  (fora > 0 ? `\n\n${fora} ficaram de fora por não ter escala cadastrada:\n` + r.semConfiguracao.slice(0, 12).join(', ') + (fora > 12 ? '…' : '') : ''));
              }
            }}
          ><Wand2 className="h-4 w-4" /> Preencher automaticamente</Button>
        )}
        <Button size="sm" variant="outline" onClick={() => setShowPattern((v) => !v)}><Settings2 className="h-4 w-4" /> Cadastrar escala</Button>
        {podeLimpar && (
          /* Destrutivo: fica por último, em vermelho, e não abre nada sozinho —
             a confirmação é uma folha em que se digita o nome da unidade. */
          <Button size="sm" variant="outline" disabled={busy} onClick={() => { setConfirmacao(''); setLimpando(true); }} className="border-danger/40 text-danger hover:bg-danger/5">
            <Trash2 className="h-4 w-4" /> Limpar o mês
          </Button>
        )}
        {/* O caminho rápido: uma linha por pessoa, em vez de um formulário por
            pessoa. É o que tira a escala de "todo mundo folga no mesmo dia". */}
        {podeVerFolgas && (
          <Link href={`/modulos/escala/folgas?unit=${selectedUnitId}`}>
            <Button size="sm" variant="outline"><CalendarRange className="h-4 w-4" /> Folgas da unidade</Button>
          </Link>
        )}
      </div>

      {/* Legenda */}
      {/* Legenda compacta na impressão: numa unidade com 25+ colaboradores, cada
          px daqui é um px a menos para as linhas da grade — é o que faz a
          folha sobrar para a SEGUNDA página, mesmo com a largura já resolvida. */}
      <div className="flex flex-wrap gap-2 text-xs print:gap-2 print:leading-none" data-testid="legenda-escala">
        {STATUS_ORDER.map((s) => (
          <span key={s} className="inline-flex items-center gap-1 print:text-[8px]">
            <span className={cn('inline-flex h-5 w-6 items-center justify-center rounded text-[11px] font-bold print:h-4 print:w-5 print:text-[8px]', STATUS[s].cls)}>{STATUS[s].code}</span>
            {STATUS[s].label}
          </span>
        ))}
      </div>

      {showAbsence && mode === 'realizado' && <AbsencePanel unitId={selectedUnitId} collaborators={collaborators} onDone={() => { setShowAbsence(false); router.refresh(); }} />}
      {limpando && (
        <SgoModal
          open
          onClose={() => setLimpando(false)}
          title="Limpar o mês desta unidade"
          subtitle={`${MONTHS[month - 1]} de ${year} · ${nomeDaUnidade}`}
          icon={<Trash2 className="h-4 w-4" />}
          tone="red"
          size="sm"
        >
          <div className="space-y-3">
            <p className="rounded-md bg-danger/10 p-2 text-sm text-danger">
              <strong>Isto apaga o mês e não tem desfazer.</strong> Vai sumir:
            </p>
            <ul className="list-disc space-y-1 pl-5 text-sm text-ink-900">
              <li><b>{resumoDoMes?.congelados ?? 0}</b> dia(s) de <b>Planejado congelado</b></li>
              <li><b>{resumoDoMes?.realizados ?? 0}</b> marcação(ões) de <b>Realizado</b> (presença, faltas, atestados, férias)</li>
              <li><b>{resumoDoMes?.avisosPendentes ?? 0}</b> aviso(s) ao RH deste mês <b>ainda não enviados</b> — os já enviados ficam, porque registram o que a unidade informou</li>
            </ul>
            <p className="text-sm text-ink-500">
              O <b>cadastro de escala dos colaboradores não é tocado</b>: sem o congelado, a grade volta a ser
              calculada por ele, e você pode montar o mês de novo em “Preencher automaticamente”.
            </p>
            <div>
              <Label className="text-xs">Para confirmar, digite o nome da unidade: <b>{nomeDaUnidade}</b></Label>
              <Input value={confirmacao} onChange={(e) => setConfirmacao(e.target.value)} placeholder={nomeDaUnidade} className="mt-1" />
            </div>
            <div className="flex justify-end gap-2 border-t border-line pt-3">
              <Button size="sm" variant="ghost" onClick={() => setLimpando(false)}>Cancelar</Button>
              <Button
                size="sm"
                /* O servidor confere o nome de novo: a tela é conveniência,
                   a recusa é o controle. */
                disabled={busy || confirmacao.trim().toLocaleLowerCase('pt-BR') !== nomeDaUnidade.trim().toLocaleLowerCase('pt-BR')}
                className="bg-danger text-on-brand hover:bg-danger/90"
                onClick={async () => {
                  const r = await postJson({ action: 'clearMonth', unitId: selectedUnitId, year, month, confirmacao });
                  if (r) { setLimpando(false); setConfirmacao(''); }
                }}
              ><Trash2 className="h-4 w-4" /> Limpar o mês</Button>
            </div>
          </div>
        </SgoModal>
      )}

      {showPattern && (
        <div className="sgo-panel sgo-panel--solid space-y-3 p-3 print:hidden">
          {isAdmin && <MigrateLegacyPanel unitId={selectedUnitId} quantidade={escalasLegadas} busy={busy} />}
          {/* A configuração NOVA vem primeiro: é a que tem dia de folga e
              vigência. A antiga fica abaixo, para quem já usava. */}
          {tiposDeEscala.length > 0 ? (
            <EmployeeScheduleForm unitId={selectedUnitId} pessoas={collaborators} tipos={tiposDeEscala} turnos={turnos} post={postJson} busy={busy} />
          ) : (
            <p className="rounded-lg bg-warning-bg px-3 py-2 text-sm text-warning">
              Nenhum tipo de escala cadastrado. Peça ao Admin para criar em <b>Configurações → Tipos de escala</b>.
            </p>
          )}
          <details className="sgo-panel sgo-panel--solid p-2">
            <summary className="cursor-pointer text-xs font-semibold text-ink-500">Cadastro antigo (sem dia de folga)</summary>
            <div className="mt-2">
              <PatternPanel unitId={selectedUnitId} collaborators={collaborators} turnos={turnos} patterns={patterns} onDone={() => router.refresh()} busy={busy} post={postJson} />
            </div>
          </details>
        </div>
      )}

      {/* QUEM FALTA — em TODAS as abas. Sem escala cadastrada a pessoa não
          aparece em nenhuma delas, e o gerente vive no Realizado: mostrar só no
          Planejado esconderia o aviso justamente de quem precisa vê-lo. */}
      {grid.withoutSchedule.length > 0 && (
        <div className="sgo-aviso sgo-aviso--bloqueio block print:hidden">
          <span className="block font-semibold">
            {grid.withoutSchedule.length} colaborador(es) fora da grade, por não terem escala cadastrada:
          </span>
          <span className="block" style={{ color: 'var(--sgo-ink)' }}>{grid.withoutSchedule.map((c) => c.name).join(' · ')}</span>
          <button onClick={() => setShowPattern(true)} className="mt-1 font-semibold underline">
            Cadastrar a escala deles
          </button>
        </div>
      )}

      {mode === 'planejado' && (
        <p className="sgo-aviso print:hidden" style={{ background: 'var(--sgo-panel-2)', color: 'var(--sgo-ink-2)' }}>
          {preenchimento ? (
            <>
              Planejado <b>montado por {preenchimento.por}</b> em {preenchimento.em}
              {preenchimento.primeiro !== preenchimento.em && <> (a primeira vez foi em {preenchimento.primeiro})</>}.
              {' '}A partir daqui o mês <b>não muda sozinho</b> quando alguém altera um cadastro — para refazer, use “Preencher automaticamente”.
            </>
          ) : (
            <>
              O Planejado é a <b>escala inicial do mês</b>, montada a partir da configuração de cada colaborador.
              {podePreencher
                ? <> Enquanto não for preenchido, ele é <b>recalculado a cada visita</b> — e muda se alguém alterar um cadastro. Use <b>“Preencher automaticamente”</b> para fixar o mês.</>
                : <> Para registrar o que de fato aconteceu, use a aba <b>Realizado</b>.</>}
            </>
          )}
        </p>
      )}

      {mode === 'comparacao' && <p className="sgo-aviso print:hidden" style={{ background: 'var(--sgo-panel-2)', color: 'var(--sgo-ink-2)' }}>Em cada dia: <b>linha de cima = Planejado</b>, <b>linha de baixo = Realizado</b>. Células destacadas indicam divergência.</p>}

      {/* Grade */}
      {grid.rows.length === 0 ? (
        <p className="text-sm text-ink-500">Nenhum colaborador com escala cadastrada nesta unidade. Use “Cadastrar escala”.</p>
      ) : linhasVisiveis.length === 0 ? (
        <p className="sgo-panel sgo-panel--solid px-3 py-4 text-center text-sm" style={{ color: 'var(--sgo-ink-2)' }}>
          Ninguém corresponde aos filtros. <button onClick={() => setFiltros({})} className="font-semibold text-brand underline">Limpar filtros</button>
        </p>
      ) : (
        <div className="escala-grade sgo-panel overflow-auto print:overflow-visible print:border-0" style={{ maxHeight: 'calc(100vh - 220px)' }} data-testid="grade-escala">
          {/* O quadro ROLA POR DENTRO (altura limitada à janela) — é o que faz o
              cabeçalho dos dias ficar fixo na vertical (`sticky top-0`) ao mesmo
              tempo que os nomes ficam fixos na horizontal (`sticky left-0`):
              sticky só gruda dentro do ancestral que rola, e com a página
              rolando o cabeçalho sumia no 8º colaborador.
              `print:table-fixed` + uma largura fixa por coluna (declarada na
              PRIMEIRA linha, aqui no `thead`, pelas classes col-* do <style>
              acima) é o que faz até 31 colunas de dia caberem na largura de
              uma A4 paisagem — sem isto o navegador paginava a mesma grade
              larga do celular em 4 folhas lado a lado. `print:min-w-0` cancela
              o `min-w-[…]` de tela nas duas colunas fixas (nome e totais), que
              senão venceria a largura menor do print. */}
          <table className="min-w-full border-collapse text-center text-xs print:w-full print:table-fixed">
            <thead>
              <tr className="bg-brand text-on-brand">
                <th className="col-nome sticky left-0 top-0 z-30 min-w-[184px] bg-brand px-2 py-2 text-left print:static print:min-w-0 print:px-1 print:py-0 print:text-[9px]">Colaborador</th>
                {Array.from({ length: grid.daysCount }, (_, i) => i + 1).map((d) => {
                  const fds = isWeekend(d);
                  const eHoje = d === hoje;
                  return (
                    <th key={d} data-hoje={eHoje ? d : undefined} className="col-dia sticky top-0 z-20 bg-brand px-0.5 py-1 font-medium print:static print:px-0 print:py-0">
                      {/* Fim de semana e HOJE são marcados num miolo próprio: o th
                          precisa de fundo opaco para o sticky, e dois fundos no
                          mesmo elemento não se somam. */}
                      <div className={cn('mx-auto rounded px-0.5 py-0.5 print:rounded-none', fds && 'bg-white/15', eHoje && 'bg-white/30 ring-1 ring-inset ring-white/80 print:bg-white/15')} title={eHoje ? 'Hoje' : undefined}>
                        <div className="text-[10px] opacity-80 print:text-[7px]">{wdOf(d)}</div>
                        <div className={cn('print:text-[9px]', eHoje && 'font-bold')}>{d}</div>
                      </div>
                    </th>
                  );
                })}
                {/* Totais por pessoa (fase 2): T · F · ausências — no mês, na aba. */}
                <th className="col-tot sticky top-0 z-20 min-w-[120px] bg-brand px-2 py-1 font-medium print:static print:min-w-0 print:px-0.5 print:py-0" title="Trabalho · Folgas · Ausências no mês">
                  <div className="text-[10px] opacity-80 print:text-[7px]">{mode === 'comparacao' ? 'Diverg.' : 'Totais'}</div>
                  <div className="print:text-[8px]">{mode === 'comparacao' ? 'dias' : 'T · F · Aus'}</div>
                </th>
              </tr>
            </thead>
            <tbody>
              {linhasVisiveis.map((row, idx) => {
                const showGroup = idx === 0 || linhasVisiveis[idx - 1].typeLabel !== row.typeLabel;
                const tot = totaisDaLinha(row, mode);
                return (
                  <Fragment key={row.collaboratorId}>
                    {showGroup && (
                      <tr className="escala-grupo bg-sunken">
                        <td colSpan={grid.daysCount + 2} className="px-2 py-1 text-left sgo-type-11 font-semibold tracking-wide text-ink-500 print:px-1 print:py-0">{row.typeLabel}</td>
                      </tr>
                    )}
                    <tr className="group border-t transition-colors duration-sgo-1 hover:bg-sunken/60">
                      <td className="col-nome sticky left-0 z-10 min-w-[184px] bg-surface px-2 py-1.5 text-left transition-colors duration-sgo-1 group-hover:bg-sunken print:static print:min-w-0 print:px-1 print:py-0">
                        <div className="escala-nome font-semibold text-ink-900">{row.name}</div>
                        {/* O cargo/turno/setor ajuda na tela; na folha do quadro o
                            que importa é o dia-a-dia — tirá-lo dá mais espaço à
                            grade sem perder nenhuma informação da letra do dia. */}
                        <div className="text-[10px] text-ink-500 print:hidden">
                          {row.jobTitle ?? ''}{row.shiftLabel ? ` · ${row.shiftLabel}` : ''}
                          {row.setores && row.setores.length > 0 ? ` · ${row.setores.join(', ')}` : ''}
                        </div>
                      </td>
                      {row.days.map((cell, i) => {
                        const day = i + 1;
                        const key = `${row.collaboratorId}:${day}`;
                        const fds = isWeekend(day);
                        const eHoje = day === hoje;
                        /* Coluna de hoje em tinta da marca; fim de semana em cinza
                           leve — na tela e no papel, para o olho achar o dia. */
                        const fundoDoDia = eHoje ? 'bg-brand-tint/60' : fds ? 'bg-sunken/70' : undefined;
                        if (mode === 'comparacao') {
                          const act = cell.actual;
                          const diff = celulaDivergente(cell);
                          return (
                            <td key={day} className={cn('col-dia px-0.5 py-0.5 print:px-0 print:py-0', diff ? 'bg-danger/10' : fundoDoDia)}>
                              <div className={cn('mx-auto flex h-5 w-6 items-center justify-center rounded text-[10px] font-bold print:h-3 print:w-full print:rounded-none print:text-[8px]', STATUS[cell.planned].cls)}>{STATUS[cell.planned].code}</div>
                              <div className={cn('mx-auto mt-0.5 flex h-5 w-6 items-center justify-center rounded text-[10px] font-bold print:mt-0 print:h-3 print:w-full print:rounded-none print:text-[8px]', act ? STATUS[act].cls : 'text-ink-500')}>{act ? STATUS[act].code : '—'}</div>
                            </td>
                          );
                        }
                        const st = mode === 'planejado' ? cell.planned : cell.actual;
                        const editando = edit?.key === key;
                        return (
                          <td key={day} className={cn('col-dia px-0.5 py-0.5 print:px-0 print:py-0', fundoDoDia)}>
                            {/* No Realizado o clique abre a PALETA (um popover por
                                cima da tela, ver paleta-de-status.tsx) — não mais um
                                Select dentro da célula, que o painel cortava. */}
                            <button
                              type="button"
                              disabled={mode !== 'realizado'}
                              aria-label={mode === 'realizado' ? `${row.name}, dia ${day}: ${st ? STATUS[st].label : 'sem marcação'}. Clique para alterar` : undefined}
                              onClick={(e) => mode === 'realizado' && setEdit(editando ? null : { key, el: e.currentTarget })}
                              className={cn(
                                'mx-auto flex h-6 w-7 items-center justify-center rounded text-[11px] font-bold transition-shadow duration-sgo-1 print:h-4 print:w-full print:rounded-none print:text-[9px]',
                                st ? STATUS[st].cls : 'border border-dashed border-line-strong text-ink-500',
                                mode === 'realizado' && 'cursor-pointer hover:ring-2 hover:ring-brand',
                                editando && 'ring-2 ring-brand ring-offset-1',
                              )}
                            >
                              {st ? STATUS[st].code : ''}
                            </button>
                          </td>
                        );
                      })}
                      <td className="col-tot px-1.5 py-1 tabular-nums text-ink-700 print:px-0.5 print:py-0 print:text-[8px]">
                        {mode === 'comparacao'
                          ? <span className={cn('font-semibold', tot.divergencias > 0 ? 'text-danger' : 'text-ink-500')}>{tot.divergencias}</span>
                          : (
                            /* Três pílulas com a cor do status que contam — os
                               MESMOS números de `totaisDaLinha`, só a roupa mudou. */
                            <>
                              <span className="inline-flex items-center gap-1 whitespace-nowrap print:hidden" data-testid="totais-linha">
                                <span className="rounded bg-brand px-1 text-[10px] font-bold text-on-brand">T {tot.trabalho}</span>
                                <span className="rounded border border-line-strong bg-sunken px-1 text-[10px] font-extrabold text-ink-900">F {tot.folgas}</span>
                                <span className={cn('rounded px-1 text-[10px] font-bold', tot.ausencias > 0 ? 'bg-warning-bg text-warning' : 'bg-sunken text-ink-500')}>Aus {tot.ausencias}</span>
                              </span>
                              {/* No papel as pílulas não cabem em 76px: saem os três números
                                  na ordem do cabeçalho (T · F · Aus), inteiros. */}
                              <span className="hidden whitespace-nowrap tabular-nums text-ink-900 print:inline" data-testid="totais-impressao">{tot.trabalho} · {tot.folgas} · {tot.ausencias}</span>
                            </>
                          )}
                      </td>
                    </tr>
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {edit && mode === 'realizado' && (() => {
        const corte = edit.key.lastIndexOf(':');
        const collaboratorId = edit.key.slice(0, corte);
        const day = Number(edit.key.slice(corte + 1));
        const row = grid.rows.find((r) => r.collaboratorId === collaboratorId);
        if (!row) return null;
        return (
          <PaletaDeStatus
            ancora={edit.el}
            nome={row.name}
            dia={day}
            valor={row.days[day - 1]?.actual ?? null}
            onClose={() => setEdit(null)}
            onEscolher={(s) => setCell(collaboratorId, day, s)}
          />
        );
      })()}
    </div>
  );
}

/* ───────── Painel: registrar ausência ───────── */
function AbsencePanel({ unitId, collaborators, onDone }: { unitId: string; collaborators: Unit[]; onDone: () => void }) {
  const [collaboratorId, setCollaboratorId] = useState('');
  const [status, setStatus] = useState<DayStatus>('FALTA_INJUST');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function submit() {
    if (!collaboratorId || !start || !end) { setMsg('Selecione colaborador e período.'); return; }
    setBusy(true); setMsg(null);
    try {
      const fd = new FormData();
      fd.set('unitId', unitId); fd.set('collaboratorId', collaboratorId); fd.set('status', status);
      fd.set('start', start); fd.set('end', end || start); fd.set('reason', reason); fd.set('note', note);
      if (file) fd.set('attachment', file);
      const res = await fetch('/api/schedule/absence', { method: 'POST', body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setMsg(data.error ?? 'Falha'); return; }
      onDone();
    } finally { setBusy(false); }
  }

  return (
    <div className="sgo-panel sgo-panel--solid p-3 print:hidden">
      <h3 className="mb-2 text-sm font-bold text-ink-900">Registrar ausência</h3>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
        <div className="col-span-2 md:col-span-1">
          <Select label="Colaborador" size="sm" placeholder="Selecione…" value={collaboratorId} onValueChange={setCollaboratorId} options={collaborators.map((c) => ({ value: c.id, label: c.name }))} />
        </div>
        <Select
          label="Tipo" size="sm" value={status} onValueChange={(v) => setStatus(v as DayStatus)}
          options={ABSENCE.map((s) => ({
            value: s,
            label: STATUS[s].label,
            hint: STATUS[s].code,
          }))}
        />
        <DatePicker label="Início" size="sm" value={start || null} onValueChange={(v) => setStart(v ?? '')} />
        <DatePicker label="Fim" size="sm" value={end || null} onValueChange={(v) => setEnd(v ?? '')} min={start || undefined} />
        <div className="col-span-2 md:col-span-1"><Label className="text-xs">Motivo (opcional)</Label><Input value={reason} onChange={(e) => setReason(e.target.value)} className="h-10 text-sm" /></div>
        <div className="col-span-2"><Label className="text-xs">Observações (opcional)</Label><Input value={note} onChange={(e) => setNote(e.target.value)} className="h-10 text-sm" /></div>
        <div className="col-span-2 md:col-span-1"><Label className="text-xs">Anexo (foto/PDF do atestado)</Label><Input type="file" accept="image/*,application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="h-10 text-sm" /></div>
      </div>
      {msg && <p className="mt-2 text-sm font-medium text-danger">{msg}</p>}
      <Button className="mt-2" size="sm" disabled={busy} onClick={submit}>Salvar ausência</Button>
    </div>
  );
}

/* ───────── Painel: cadastrar/editar escala (padrão) ───────── */
function PatternPanel({ unitId, collaborators, turnos, patterns, post, busy }: { unitId: string; collaborators: Unit[]; turnos: Turno[]; patterns: Pattern[]; post: (p: Record<string, unknown>) => Promise<boolean>; busy: boolean; onDone: () => void }) {
  const existing = new Map(patterns.map((p) => [p.collaboratorId, p]));
  const [collaboratorId, setCollaboratorId] = useState('');
  const [type, setType] = useState<ScheduleType>('TWELVE36_ODD');
  const [anchor, setAnchor] = useState('');
  const [shiftId, setShiftId] = useState('');
  const [mask, setMask] = useState('TTTTTFF');

  function load(id: string) {
    setCollaboratorId(id);
    const p = existing.get(id);
    if (p) { setType(p.scheduleType); setAnchor(p.anchorDate); setShiftId(p.shiftId ?? ''); setMask(p.customMask ?? 'TTTTTFF'); }
    else { setType('TWELVE36_ODD'); setAnchor(''); setShiftId(''); setMask('TTTTTFF'); }
  }

  const needsAnchor = type !== 'TWELVE36_ODD' && type !== 'TWELVE36_EVEN';

  async function save() {
    if (!collaboratorId) return alert('Selecione o colaborador.');
    if (needsAnchor && !anchor) return alert('Informe a data de início do ciclo.');
    await post({ action: 'savePattern', collaboratorId, unitId, scheduleType: type, anchorDate: anchor || `${new Date().getFullYear()}-01-01`, shiftId: shiftId || null, customMask: type === 'CUSTOM' ? mask : null });
  }

  return (
    <div className="sgo-panel sgo-panel--solid p-3 print:hidden">
      <h3 className="mb-2 text-sm font-bold text-ink-900">Cadastrar / editar escala do colaborador</h3>
      <p className="mb-2 text-xs text-ink-500">O padrão gera o <b>Planejado</b>. 12x36 usa dias pares/ímpares do mês; 6x1/5x2/personalizada usam a data de início do ciclo.</p>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
        <div className="col-span-2 md:col-span-1">
          <Select
            label="Colaborador" size="sm" placeholder="Selecione…" value={collaboratorId} onValueChange={load}
            options={collaborators.map((c) => ({ value: c.id, label: c.name, hint: existing.has(c.id) ? 'já tem padrão' : undefined }))}
          />
        </div>
        <Select label="Tipo de escala" size="sm" value={type} onValueChange={(v) => setType(v as ScheduleType)} options={TYPE_OPTIONS.map((t) => ({ value: t.value, label: t.label }))} />
        <Select
          label="Turno (opcional)" size="sm" value={shiftId} onValueChange={setShiftId}
          options={[{ value: '', label: 'Sem turno' }, ...turnos.map((t) => ({ value: t.id, label: t.name, hint: t.startTime && t.endTime ? `${t.startTime}-${t.endTime}` : undefined }))]}
        />
        {needsAnchor && <DatePicker label="Início do ciclo" size="sm" value={anchor || null} onValueChange={(v) => setAnchor(v ?? '')} />}
        {type === 'CUSTOM' && <div className="col-span-2"><Label className="text-xs">Padrão (T=trabalha, F=folga)</Label><Input value={mask} onChange={(e) => setMask(e.target.value.toUpperCase())} placeholder="ex: TTTTTFF" className="h-10 text-sm" /></div>}
      </div>
      <div className="mt-2 flex gap-2">
        <Button size="sm" disabled={busy} onClick={save}>Salvar escala</Button>
        {collaboratorId && existing.has(collaboratorId) && (
          <Button size="sm" variant="ghost" className="text-danger" disabled={busy} onClick={() => { if (confirm('Remover a escala cadastrada deste colaborador?')) post({ action: 'deletePattern', collaboratorId, unitId }); }}>Remover escala</Button>
        )}
      </div>
    </div>
  );
}
