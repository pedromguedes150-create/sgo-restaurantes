'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Banknote, Droplets, FileDown, Gauge, Truck } from 'lucide-react';
import { SgoKpi, SgoKpis } from '@/components/sgo/sgo-kpi';
import { Card, PanelHeader } from '@/components/sgo/panel';
import { Table } from '@/components/ui/ds/table';
import { EmptyState } from '@/components/ui/ds/empty-state';
import { FilterBar, FilterDate, FilterSelect } from '@/components/ui/filter-bar';
import { shortUnitName } from '@/lib/unit-name';
import { formatBr } from '@/lib/ds/date';
import { formatBRL } from '@/lib/utils';
import { coletoresDoMes, filtrarColetas, litrosBR, mesPorExtenso, queryDoPeriodo, resumoDoMes, rotuloDoPeriodo, type ColetaDoMes, type GrupoDoMes, type PeriodoDoRelatorio } from '@/lib/oil/relatorio';

interface MonthPoint { month: string; liters: number; total: number }

const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const mesCurto = (m: string) => { const [a, mm] = m.split('-'); return `${MESES_CURTOS[Number(mm) - 1]}/${a.slice(2)}`; };
const porLitro = (n: number) => (n > 0 ? `R$ ${n.toFixed(4).replace(/0{1,2}$/, '').replace('.', ',')}/L` : '—');
const litros = (n: number) => `${litrosBR(n)} L`;

/**
 * RESUMO DO MÊS (v1.259.0): tudo o que foi lançado no mês escolhido — litros e
 * valor —, por unidade e coleta a coleta, com o PDF para mandar a quem coleta.
 *
 * O mês vem do servidor (URL `?mes=`); unidade e coletora filtram AQUI, sobre
 * as coletas do mês, e o PDF recebe os mesmos três filtros. A conta é a de
 * `resumoDoMes`, a mesma que o PDF escreve.
 */
export function ResumoDoMesDeOleo({ periodo, hoje, meses, coletas, tendencia, dias }: {
  /** Mês inteiro ou intervalo escolhido (v1.260.0) — vem da URL. */
  periodo: PeriodoDoRelatorio;
  /** Hoje em Brasília: teto das datas. */
  hoje: string;
  meses: { value: string; label: string }[];
  coletas: ColetaDoMes[];
  /** Os últimos 6 meses (o painel de sempre). */
  tendencia: MonthPoint[];
  /** Janela do Histórico, mantida na URL ao trocar o mês. */
  dias: number;
}) {
  const router = useRouter();
  const [unitId, setUnitId] = useState('');
  const [coletor, setColetor] = useState('');

  const unidades = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of coletas) m.set(c.unitId, c.unit);
    return [...m.entries()].map(([id, name]) => ({ id, name })).sort((a, b) => shortUnitName(a.name).localeCompare(shortUnitName(b.name), 'pt-BR'));
  }, [coletas]);
  const coletores = useMemo(() => coletoresDoMes(coletas), [coletas]);
  /* Filtro que deixou de existir no mês novo não pode ficar valendo escondido. */
  const unidadeValida = unidades.some((u) => u.id === unitId) ? unitId : '';
  const coletorValido = coletores.includes(coletor) ? coletor : '';
  const r = useMemo(() => resumoDoMes(filtrarColetas(coletas, { unitId: unidadeValida, coletor: coletorValido })), [coletas, unidadeValida, coletorValido]);

  const ativos = (unidadeValida ? 1 : 0) + (coletorValido ? 1 : 0);
  const mes = periodo.mes;
  const rotulo = rotuloDoPeriodo(periodo);
  const pdf = `/api/oil/relatorio?${new URLSearchParams({ ...queryDoPeriodo(periodo), ...(unidadeValida ? { unit: unidadeValida } : {}), ...(coletorValido ? { coletor: coletorValido } : {}) }).toString()}`;
  const sufixo = dias !== 90 ? `&dias=${dias}` : '';
  const trocarMes = (v: string) => { if (v) router.push(`/modulos/oleo?mes=${v}${sufixo}`); };
  /* Mexer numa data sai do mês e liga o intervalo escolhido; a outra ponta fica onde estava. */
  const trocarDatas = (de: string | null, ate: string | null) => {
    if (!de || !ate) return;
    router.push(`/modulos/oleo?de=${de}&ate=${ate < de ? de : ate}${sufixo}`);
  };
  const variasUnidades = unidades.length > 1;
  const maxTend = Math.max(...tendencia.map((m) => m.liters), 1);

  return (
    <div className="space-y-4" data-testid="resumo-do-mes">
      <FilterBar
        onClear={ativos > 0 ? () => { setUnitId(''); setColetor(''); } : undefined}
        active={ativos}
        result={
          <a href={pdf} className="sgo-btn sgo-btn--primary" data-testid="pdf-do-mes">
            <FileDown className="h-4 w-4" /> {mes ? 'Baixar PDF do mês' : 'Baixar PDF do período'}
          </a>
        }
      >
        <FilterSelect label="Mês" value={mes ?? ''} onValueChange={trocarMes} options={mes ? meses : [{ value: '', label: 'Período escolhido' }, ...meses]} />
        <FilterDate label="De" value={periodo.de} max={hoje} onValueChange={(v) => trocarDatas(v, periodo.ate)} />
        <FilterDate label="Até" value={periodo.ate} min={periodo.de} onValueChange={(v) => trocarDatas(periodo.de, v)} />
        {variasUnidades && (
          <FilterSelect
            label="Unidade" value={unidadeValida} onValueChange={setUnitId}
            options={[{ value: '', label: 'Todas' }, ...unidades.map((u) => ({ value: u.id, label: shortUnitName(u.name) }))]}
          />
        )}
        {coletores.length > 1 && (
          <FilterSelect
            label="Coletora" value={coletorValido} onValueChange={setColetor}
            options={[{ value: '', label: 'Todas' }, ...coletores.map((c) => ({ value: c, label: c }))]}
          />
        )}
      </FilterBar>

      <SgoKpis>
        <SgoKpi label={mes ? 'Coletas no mês' : 'Coletas no período'} value={r.coletas} meta={rotulo} icon={Truck} tone="blue" testId="kpi-coletas" />
        <SgoKpi label="Litros coletados" value={litros(r.litros)} meta={r.coletas > 0 ? `${litros(r.litros / r.coletas)} por coleta` : undefined} icon={Droplets} tone="amber" testId="kpi-litros" />
        <SgoKpi label="Valor total" value={formatBRL(r.valor)} meta={r.semValor > 0 ? `${r.semValor} coleta(s) sem valor` : 'a receber pela coleta'} metaTone={r.semValor > 0 ? 'warn' : undefined} icon={Banknote} tone="green" testId="kpi-valor" />
        <SgoKpi label="Valor médio por litro" value={porLitro(r.precoMedio)} icon={Gauge} tone="violet" />
      </SgoKpis>

      {r.coletas === 0 ? (
        <Card>
          <EmptyState icon={Droplets} title={`Nenhuma coleta lançada em ${rotulo}`} description="Escolha outro período ou limpe os filtros." />
        </Card>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <PanelHeader title="Por unidade" count={r.porUnidade.length} />
              <Barras grupos={r.porUnidade} nome={(g) => shortUnitName(g.name)} testId="por-unidade" />
            </Card>
            <div className="space-y-4">
              <Card>
                <PanelHeader title="Por coletora" />
                <Barras grupos={r.porColetor} nome={(g) => g.name} compacto />
              </Card>
              <Card>
                <PanelHeader title="Como recebemos" />
                <Barras grupos={r.porForma} nome={(g) => g.name} compacto />
              </Card>
            </div>
          </div>

          <div>
            <h2 className="mb-2 text-sm font-semibold text-ink-900">Coletas de {rotulo}</h2>
            <Table
              caption={`Coletas de óleo de ${rotulo}`}
              rows={r.linhas}
              getRowKey={(c) => c.id}
              footer={{ data: 'Total', unidade: `${r.coletas} coleta(s)`, coletora: variasUnidades ? null : `${r.coletas} coleta(s)`, litros: litros(r.litros), preco: porLitro(r.precoMedio), valor: formatBRL(r.valor) }}
              columns={[
                { key: 'data', header: 'Data', width: '7rem', cell: (c: ColetaDoMes) => formatBr(c.date) },
                ...(variasUnidades ? [{ key: 'unidade', header: 'Unidade', cell: (c: ColetaDoMes) => shortUnitName(c.unit) }] : []),
                { key: 'coletora', header: 'Coletora', hideOnMobile: true, cell: (c: ColetaDoMes) => c.collector || '—' },
                { key: 'forma', header: 'Recebimento', hideOnMobile: true, cell: (c: ColetaDoMes) => c.method || '—' },
                { key: 'litros', header: 'Litros', numeric: true, cell: (c: ColetaDoMes) => litros(c.liters) },
                { key: 'preco', header: 'R$/litro', numeric: true, hideOnMobile: true, cell: (c: ColetaDoMes) => porLitro(c.price) },
                { key: 'valor', header: 'Valor', numeric: true, cell: (c: ColetaDoMes) => (c.total > 0 ? formatBRL(c.total) : '—') },
              ]}
            />
          </div>
        </>
      )}

      {tendencia.length > 0 && (
        <Card>
          <PanelHeader title="Últimos 6 meses" />
          <div className="flex items-end gap-2 px-4 pb-4 pt-2" data-testid="tendencia">
            {tendencia.map((m) => (
              <button
                key={m.month}
                type="button"
                onClick={() => trocarMes(m.month)}
                title={`Abrir ${mesPorExtenso(m.month)}`}
                className="flex min-w-0 flex-1 flex-col items-center gap-1 rounded-control p-1 outline-none hover:bg-sunken focus-visible:shadow-sgo-focus"
              >
                <span className="text-xs font-semibold text-ink-900">{litrosBR(Math.round(m.liters))} L</span>
                <span className="flex h-24 w-full items-end">
                  <span className={m.month === mes ? 'w-full rounded-t bg-brand' : 'w-full rounded-t bg-brand/40'} style={{ height: `${Math.max(4, (m.liters / maxTend) * 100)}%` }} />
                </span>
                <span className="text-xs text-ink-500">{mesCurto(m.month)}</span>
                <span className="hidden text-xs text-ink-500 sm:block">{formatBRL(m.total)}</span>
              </button>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

/** Lista com barra proporcional aos LITROS; litros e valor lado a lado. */
function Barras({ grupos, nome, compacto, testId }: { grupos: GrupoDoMes[]; nome: (g: GrupoDoMes) => string; compacto?: boolean; testId?: string }) {
  const max = Math.max(...grupos.map((g) => g.litros), 1);
  return (
    <ul className="divide-y divide-line px-4 pb-2" data-testid={testId}>
      {grupos.map((g) => (
        <li key={g.key} className="py-2">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="min-w-[8rem] flex-1 break-words text-sm font-semibold text-ink-900">{nome(g)}</span>
            <span className="whitespace-nowrap text-sm font-semibold text-ink-900">{litros(g.litros)}</span>
            <span className={compacto ? 'whitespace-nowrap text-sm text-ink-500' : 'w-28 whitespace-nowrap text-right text-sm font-semibold text-ink-900'}>{formatBRL(g.valor)}</span>
          </div>
          <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-sunken">
            <div className="h-full rounded-full bg-brand" style={{ width: `${(g.litros / max) * 100}%` }} />
          </div>
          {!compacto && <p className="mt-1 text-xs text-ink-500">{g.coletas} coleta(s) · {porLitro(g.precoMedio)}</p>}
        </li>
      ))}
    </ul>
  );
}
