import { getSessionUser } from '@/lib/auth/session';
import { permissaoDeRota } from '@/lib/permissions/links';

import { FamilyTabs } from '@/components/layout/family-tabs';
import { prisma } from '@/lib/db/prisma';
import { unitScopeWhere } from '@/lib/scope/unit-scope';
import { getMetaBreakdown } from '@/lib/metas/query';
import { getQuadroDePontos } from '@/lib/metas/pontos-dados';
import { ResumoDePontos } from '@/components/metas/pontos-da-meta';
import { getApuracao } from '@/lib/metas/apuracao-dados';
import { aplicarAjustes, enderecoDoEstado, escreverAjustes, estadoVazio, lerAjustes, lerRecolhidos, lerValorCheio, mesmoEstado, normalizarEstado, CHAVES_DO_ESTADO } from '@/lib/metas/apuracao';
import { lerApuracaoSalva, podeSalvarApuracao } from '@/lib/metas/apuracao-salva';
import { SalvarApuracao } from '@/components/metas/salvar-apuracao';
import { redirect } from 'next/navigation';
import { AjustarValores } from '@/components/metas/ajustar-valores';
import { RecolherNaApuracao } from '@/components/metas/recolher-na-apuracao';
import { ApuracaoExecutiva } from '@/components/metas/apuracao-executiva';
import { ApuracaoPainel } from '@/components/metas/apuracao-painel';
import { lerTamanho } from '@/lib/metas/apuracao-painel';
import { AutoPrint } from '@/components/shared/auto-print';
import { getUnitMonthScore } from '@/lib/tasks/summary';
import { getLateEntryPenaltyPct } from '@/lib/late-entry';
import { LateEntryConfig } from '@/components/metas/late-entry-config';
import { PrintButton } from '@/components/ui/print-button';
import { UnitSelectNav } from '@/components/ui/unit-select-nav';
import { LargeTitle } from '@/components/layout/page-chrome';
import { Card, PanelHeader } from '@/components/sgo/panel';
import { List, ListRow } from '@/components/ui/ds/list-row';
import { ProgressBar } from '@/components/ui/ds/progress-bar';
import { shortUnitName } from '@/lib/unit-name';
import { Trophy, Download, Settings, PieChart, Target, ListChecks, Activity, Award, Printer, LayoutGrid } from 'lucide-react';
import { getUsoDoSgo } from '@/lib/metas/uso';
import { UsoDoSgoView } from '@/components/metas/uso-do-sgo';
import { comporMeta, resumirRanking } from '@/lib/metas/graficos';
import { RoscaDaMeta, RoscaDasTarefas, RoscaDaComposicao, RankingDeMetas } from '@/components/metas/graficos-metas';

export const dynamic = 'force-dynamic';

const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
function lastMonths(n: number): { value: string; label: string }[] {
  const now = new Date();
  const out: { value: string; label: string }[] = [];
  for (let i = 0; i < n; i++) {
    const d = new Date(Date.UTC(now.getFullYear(), now.getMonth() - i, 1));
    out.push({ value: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`, label: `${MONTHS[d.getUTCMonth()]}/${d.getUTCFullYear()}` });
  }
  return out;
}

export default async function MetasPage({ searchParams }: { searchParams: { unit?: string; month?: string; aba?: string; base?: string; valor?: string; imprimir?: string; foraU?: string; foraG?: string; aj?: string; formato?: string; folha?: string } }) {
  const user = (await getSessionUser())!;
  const podeVer = await permissaoDeRota(user.role);
  const months = lastMonths(12);
  const ym = /^\d{4}-\d{2}$/.test(searchParams.month ?? '') ? searchParams.month! : months[0].value;
  const monthLabel = months.find((m) => m.value === ym)?.label ?? ym;

  const units = await prisma.unit.findMany({ where: { active: true, ...unitScopeWhere(user, 'id') }, orderBy: { name: 'asc' } });
  const selected = units.find((u) => u.id === searchParams.unit) ?? units[0];

  const isAdminView = user.seesAllUnits || user.role === 'SUPERVISOR';
  /* Aba "Uso do SGO" (v1.164.0): só para quem vê a rede (Admin/CEO/Supervisor). */
  const aba = isAdminView && searchParams.aba === 'uso' ? 'uso' : isAdminView && searchParams.aba === 'apuracao' ? 'apuracao' : 'metas';
  const tabs = isAdminView ? [
    { label: 'Metas', icon: <Target className="h-3.5 w-3.5" />, href: `/modulos/metas?month=${ym}${searchParams.unit ? `&unit=${searchParams.unit}` : ''}`, active: aba === 'metas', testId: 'aba-metas' },
    { label: 'Apuração da bonificação', icon: <Award className="h-3.5 w-3.5" />, href: `/modulos/metas?aba=apuracao&month=${ym}`, active: aba === 'apuracao', testId: 'aba-apuracao' },
    { label: 'Uso do SGO', icon: <Activity className="h-3.5 w-3.5" />, href: `/modulos/metas?aba=uso&month=${ym}`, active: aba === 'uso', testId: 'aba-uso' },
  ] : undefined;
  /* v1.238.0 — APURAÇÃO DA BONIFICAÇÃO: o relatório executivo (nota da unidade × nota individual do gerente). */
  if (aba === 'apuracao') {
    /* v1.243.0 — APURAÇÃO SALVA POR MÊS: sem nenhuma escolha na URL, a aba abre no que foi salvo para o mês. */
    const salva = await lerApuracaoSalva(ym);
    if (salva && !CHAVES_DO_ESTADO.some((k) => searchParams[k])) redirect(enderecoDoEstado(ym, salva.estado, { imprimir: searchParams.imprimir === '1' ? '1' : '', formato: searchParams.formato === 'painel' ? 'painel' : '', folha: searchParams.folha === 'uma' ? 'uma' : '' }));
    const valorCheio = lerValorCheio(searchParams.valor);
    /* v1.241.0 — unidades e gerentes recolhidos (na URL): saem do relatório e de todos os números. */
    const calculada = await getApuracao(user, ym, { base: searchParams.base, valorCheio, foraUnidades: lerRecolhidos(searchParams.foraU), foraGerentes: lerRecolhidos(searchParams.foraG) });
    /* v1.241.0 — valor final ajustado à mão por gerente (na URL): o do sistema vira proposta. */
    const apuracao = aplicarAjustes(calculada, lerAjustes(searchParams.aj));
    const aj = escreverAjustes(new Map(apuracao.gerentes.filter((g) => g.ajustado).map((g) => [g.userId, g.bonus ?? 0])));
    const foraU = apuracao.fora.unidades.map((u) => u.id).join(',');
    const foraG = apuracao.fora.gerentes.map((g) => g.id).join(',');
    const haRecolhidos = foraU !== '' || foraG !== '';
    /* O que está VALENDO na tela, na forma canônica — é isto que se salva e que se compara com o salvo. */
    const estadoAtual = normalizarEstado({ base: apuracao.base === 'UNIDADE' && apuracao.temIndividual ? 'unidade' : '', valor: valorCheio != null ? String(valorCheio) : '', foraU, foraG, aj });
    const salvoEm = salva?.salvoEm ? new Date(salva.salvoEm).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
    /* v1.242.0 — PDF de bonificações (Nome × Valor final): os MESMOS parâmetros da tela, lidos pela rota. */
    const pdfDeBonificacoes = valorCheio != null && apuracao.gerentes.length > 0
      ? `/api/metas/apuracao/pdf?${new URLSearchParams(Object.entries({ month: ym, base: apuracao.base === 'UNIDADE' && apuracao.temIndividual ? 'unidade' : '', valor: String(valorCheio), foraU, foraG, aj }).filter(([, v]) => v !== '')).toString()}`
      : null;
    const q = (p: Record<string, string | undefined>) => {
      const sp = new URLSearchParams({ aba: 'apuracao', month: ym });
      const tudo = { base: apuracao.base === 'UNIDADE' && apuracao.temIndividual ? 'unidade' : undefined, valor: valorCheio != null ? String(valorCheio) : undefined, foraU: foraU || undefined, foraG: foraG || undefined, aj: aj || undefined, ...p };
      for (const [k, v] of Object.entries(tudo)) if (v) sp.set(k, v);
      return `/modulos/metas?${sp.toString()}`;
    };
    /* v1.244.0 — PAINEL EM UMA PÁGINA: a mesma apuração (mesmo mês, base e recolhidos) numa A4 deitada.
       A prévia traz o "Recolher" para tirar ou devolver unidades antes de imprimir. */
    if (searchParams.formato === 'painel') {
      /* v1.245.0 — letra GRANDE por padrão (continua em outras páginas); "?folha=uma" espreme numa página só. */
      const tamanho = lerTamanho(searchParams.folha);
      const folha = tamanho === 'uma-pagina' ? 'uma' : undefined;
      return (
        <div className="space-y-4">
          {searchParams.imprimir === '1' && <AutoPrint />}
          <div className="sgo-panel sgo-panel--solid flex flex-wrap items-center gap-3 p-4 print:hidden" data-testid="barra-do-painel">
            <div className="min-w-[12rem] flex-1">
              <div className="sgo-type-13 font-semibold text-ink-900">Painel da apuração em uma página · {monthLabel}</div>
              <div className="sgo-type-11 text-ink-500">Para tirar ou devolver uma unidade, use “Recolher da apuração” abaixo e toque em Aplicar: os números da rede são refeitos sem ela. Na impressão, escolha “Salvar como PDF”.</div>
            </div>
            <div className="flex items-center gap-2" data-testid="tamanho-da-folha">
              <span className="sgo-label">Tamanho</span>
              <a href={q({ formato: 'painel' })} className={`sgo-btn sgo-btn--sm${tamanho === 'grande' ? ' sgo-btn--primary' : ''}`} data-testid="folha-grande">Letra maior (mais páginas)</a>
              <a href={q({ formato: 'painel', folha: 'uma' })} className={`sgo-btn sgo-btn--sm${tamanho === 'uma-pagina' ? ' sgo-btn--primary' : ''}`} data-testid="folha-uma">Tudo em uma página</a>
            </div>
            <a href={q({})} className="sgo-btn" data-testid="voltar-da-folha">Voltar à apuração</a>
            <a href={q({ formato: 'painel', folha, imprimir: '1' })} className="sgo-btn sgo-btn--primary" data-testid="imprimir-painel"><Printer className="h-3.5 w-3.5" /> Imprimir / salvar PDF</a>
          </div>
          <RecolherNaApuracao
            key={`${foraU}|${foraG}`}
            unidades={apuracao.opcoes.unidades.map((u) => ({ value: u.id, label: u.name }))}
            gerentes={apuracao.opcoes.gerentes.map((g) => ({ value: g.id, label: g.unidades.length ? `${g.name} · ${g.unidades.join(', ')}` : g.name }))}
            foraUnidades={apuracao.fora.unidades.map((u) => u.id)}
            foraGerentes={apuracao.fora.gerentes.map((g) => g.id)}
          />
          <ApuracaoPainel a={apuracao} mesLabel={monthLabel} tamanho={tamanho} fora={[...apuracao.fora.unidades.map((u) => shortUnitName(u.name)), ...apuracao.fora.gerentes.map((g) => g.name)]} />
        </div>
      );
    }
    return (
      <div className="space-y-4">
        {searchParams.imprimir === '1' && <AutoPrint />}
        <div className="print:hidden">
          <LargeTitle
            title="Metas e Performance"
            subtitle={<>Mês {monthLabel}<span className="block"><FamilyTabs active="/modulos/metas" /></span></>}
            tabs={tabs}
            actions={<>
              <a href={q({ formato: 'painel' })} target="_blank" rel="noreferrer" className="sgo-btn sgo-btn--primary" data-testid="painel-em-uma-pagina"><LayoutGrid className="h-3.5 w-3.5" /> Painel das unidades (PDF)</a>
              <a href={q({ imprimir: '1' })} target="_blank" rel="noreferrer" className="sgo-btn" data-testid="pdf-da-apuracao"><Printer className="h-3.5 w-3.5" /> PDF para apresentação</a>
            </>}
          />
        </div>
        <div className="sgo-filtros -mx-4 print:hidden" data-testid="filtros-da-apuracao">
          <span className="sgo-label">Mês</span>
          <UnitSelectNav className="w-48" units={months.map((m) => ({ id: m.value, name: m.label }))} selected={ym} paramName="month" />
          {apuracao.temIndividual && (
            <>
              <span className="sgo-label ml-2">Bonificar pela</span>
              <a href={q({ base: undefined })} className={`sgo-btn sgo-btn--sm${apuracao.base === 'INDIVIDUAL' ? ' sgo-btn--primary' : ''}`} data-testid="base-individual">Nota individual</a>
              <a href={q({ base: 'unidade' })} className={`sgo-btn sgo-btn--sm${apuracao.base === 'UNIDADE' ? ' sgo-btn--primary' : ''}`} data-testid="base-unidade">Nota da unidade</a>
            </>
          )}
          <form method="get" action="/modulos/metas" className="ml-2 flex items-center gap-2">
            <input type="hidden" name="aba" value="apuracao" />
            <input type="hidden" name="month" value={ym} />
            {apuracao.base === 'UNIDADE' && apuracao.temIndividual && <input type="hidden" name="base" value="unidade" />}
            {foraU && <input type="hidden" name="foraU" value={foraU} />}
            {foraG && <input type="hidden" name="foraG" value={foraG} />}
            {aj && <input type="hidden" name="aj" value={aj} />}
            <label className="sgo-label" htmlFor="valor-cheio">Bonificação com 100% (R$)</label>
            <input id="valor-cheio" name="valor" inputMode="decimal" defaultValue={valorCheio != null ? String(valorCheio).replace('.', ',') : ''} placeholder="opcional" className="w-28 rounded-control border border-line bg-surface px-3 py-2 text-sm text-ink-900" />
            <button type="submit" className="sgo-btn sgo-btn--sm">Calcular</button>
          </form>
        </div>
        <SalvarApuracao
          ym={ym}
          mesLabel={monthLabel}
          atual={estadoAtual}
          vazio={estadoVazio(estadoAtual)}
          igual={salva != null && mesmoEstado(estadoAtual, salva.estado)}
          salvo={salva ? { por: salva.salvoPorNome, em: salvoEm } : null}
          voltarAoSalvo={salva ? enderecoDoEstado(ym, salva.estado) : null}
          podeSalvar={podeSalvarApuracao(user)}
        />
        <RecolherNaApuracao
          key={`${foraU}|${foraG}`}
          unidades={apuracao.opcoes.unidades.map((u) => ({ value: u.id, label: u.name }))}
          gerentes={apuracao.opcoes.gerentes.map((g) => ({ value: g.id, label: g.unidades.length ? `${g.name} · ${g.unidades.join(', ')}` : g.name }))}
          foraUnidades={apuracao.fora.unidades.map((u) => u.id)}
          foraGerentes={apuracao.fora.gerentes.map((g) => g.id)}
        />
        {valorCheio != null && apuracao.gerentes.length > 0 && (
          <AjustarValores
            key={`${aj}|${valorCheio}|${apuracao.base}|${foraU}|${foraG}`}
            linhas={apuracao.gerentes.map((g) => ({
              userId: g.userId, name: g.name, unidades: g.unidades.map((u) => shortUnitName(u.unitName)).join(', '), notaPct: g.notaPct,
              calculado: g.bonusCalculado ?? g.bonus ?? 0, ajustado: g.ajustado ? g.bonus : null,
            }))}
          />
        )}
        {(apuracao.resumo.ajustes ?? 0) > 0 && (
          <div className="sgo-panel sgo-panel--solid p-4 sgo-type-13 text-ink-700" data-testid="valores-ajustados">
            <span className="font-semibold text-ink-900">Valores ajustados à mão: </span>
            {apuracao.gerentes.filter((g) => g.ajustado).map((g) => g.name).join(', ')}. O valor proposto pelo sistema aparece ao lado de cada um.
          </div>
        )}
        {haRecolhidos && (
          <div className="sgo-panel sgo-panel--solid p-4 sgo-type-13 text-ink-700" data-testid="fora-da-apuracao">
            <span className="font-semibold text-ink-900">Fora desta apuração: </span>
            {[
              apuracao.fora.unidades.length ? `${apuracao.fora.unidades.length === 1 ? 'unidade' : 'unidades'} ${apuracao.fora.unidades.map((u) => u.name).join(', ')}` : '',
              apuracao.fora.gerentes.length ? `${apuracao.fora.gerentes.length === 1 ? 'gerente' : 'gerentes'} ${apuracao.fora.gerentes.map((g) => g.name).join(', ')}` : '',
            ].filter(Boolean).join(' · ')}
            . Médias, pontos e bonificação abaixo consideram só quem ficou.
          </div>
        )}
        <ApuracaoExecutiva
          a={apuracao}
          mesLabel={monthLabel}
          acaoDaBonificacao={pdfDeBonificacoes
            ? (
              <span className="flex flex-wrap justify-end gap-2">
                <a href={`${pdfDeBonificacoes}&formato=xlsx`} download className="sgo-btn" data-testid="excel-de-bonificacoes"><Download className="h-3.5 w-3.5" /> Baixar Excel (nome e valor)</a>
                <a href={pdfDeBonificacoes} download className="sgo-btn sgo-btn--primary" data-testid="pdf-de-bonificacoes"><Download className="h-3.5 w-3.5" /> Baixar PDF de bonificações</a>
              </span>
            )
            : apuracao.gerentes.length > 0 ? <span className="sgo-type-11 text-ink-500" data-testid="pdf-de-bonificacoes-sem-valor">Informe a bonificação com 100% (R$) para baixar o PDF de bonificações.</span> : undefined}
        />
      </div>
    );
  }
  if (aba === 'uso') {
    const dados = await getUsoDoSgo(user, ym);
    return (
      <div className="space-y-4">
        <LargeTitle title="Metas e Performance" subtitle={<>Mês {monthLabel}<span className="block"><FamilyTabs active="/modulos/metas" /></span></>} tabs={tabs} />
        <div className="sgo-filtros -mx-4 print:hidden">
          <span className="sgo-label">Mês de referência</span>
          <UnitSelectNav className="w-48" units={months.map((m) => ({ id: m.value, name: m.label }))} selected={ym} paramName="month" />
        </div>
        <UsoDoSgoView dados={dados} mesLabel={monthLabel} />
      </div>
    );
  }
  /* v1.236.0 — o quadro de pontos: a meta de cada unidade do alcance aberta em pontos (a MESMA conta da nota) e,
     para quem vê a rede, o desempenho de cada gerente. O ranking sai daqui — é o mesmo scorePct, sem segunda passada. */
  const quadro = await getQuadroDePontos(user, ym, { comGerentes: false });
  const ranking = isAdminView ? quadro.unidades.map((u) => ({ unitId: u.unitId, name: u.unitName, scorePct: u.notaPct })) : [];
  const pontosDaSelecionada = selected ? quadro.unidades.find((u) => u.unitId === selected.id) : undefined;
  const breakdown = selected ? await getMetaBreakdown(selected.id, ym) : [];
  /* v1.248.1 — o que NÃO SE APLICA à unidade no mês: fora da conta, e dito na tela. */
  const dispensados = selected
    ? await Promise.all([import('@/lib/metas/nao-se-aplica'), import('@/lib/metas/nao-se-aplica-regras')]).then(async ([d, r]) => [...(await d.dispensadosDaUnidade(selected.id, ym))].map(r.nomeDoComponente))
    : [];
  const score = selected ? await getUnitMonthScore(selected.id, ym) : null;
  const lateEntryPct = user.role === 'ADMIN' ? await getLateEntryPenaltyPct() : null;

  const linkFor = (p: Record<string, string>) => {
    const sp = new URLSearchParams({ month: ym, ...(selected ? { unit: selected.id } : {}), ...p });
    return `/modulos/metas?${sp.toString()}`;
  };
  const exportHref = `/api/metas/export?month=${ym}${selected ? `&unit=${selected.id}` : ''}`;
  /* Gráficos (v1.163.0): composição PURA do que já foi calculado acima. */
  const resumoRanking = resumirRanking(ranking);
  const composicao = comporMeta(breakdown);
  const posicao = selected ? resumoRanking.posicaoDe(selected.id) : null;

  return (
    <div className="space-y-4">
      {/* Cabeçalho do kit (Fase 4). A família do módulo estava, por engano,
          dentro da linha de ações — passou ao subtítulo, onde vive nas demais telas. */}
      <LargeTitle
        title="Metas e Performance"
        subtitle={<>Mês {monthLabel}<span className="block"><FamilyTabs active="/modulos/metas" /></span></>}
        tabs={tabs}
        actions={
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <a href={exportHref} className="sgo-btn"><Download className="h-3.5 w-3.5" /> Excel</a>
            <PrintButton label="PDF" />
          </div>
        }
      />

      {(user.role === 'ADMIN' || user.role === 'SUPERVISOR') && podeVer('/modulos/metas/config') && (
        <div className="print:hidden">
          <List>
            <ListRow
              href="/modulos/metas/config"
              leading={<span className="sgo-ric sgo-ric--blue" aria-hidden><Settings className="h-4 w-4" /></span>}
              title="Configuração da Meta"
              subtitle="Todos os componentes e seus pesos"
            />
          </List>
        </div>
      )}
      {lateEntryPct != null && <LateEntryConfig current={lateEntryPct} />}

      {/* Linha de filtros do kit: mês de referência e unidade. */}
      <div className="sgo-filtros -mx-4 print:hidden">
        <span className="sgo-label">Mês de referência</span>
        <UnitSelectNav className="w-48" units={months.map((m) => ({ id: m.value, name: m.label }))} selected={ym} paramName="month" />
        {units.length > 1 && (
          <>
            <span className="sgo-label ml-2">Unidade</span>
            <UnitSelectNav className="w-64" units={units} selected={selected?.id ?? ''} />
          </>
        )}
      </div>

      {isAdminView && ranking.length > 0 && (
        <Card>
          <PanelHeader title="Ranking de metas" icon={<span className="sgo-panel__ic sgo-panel__ic--amber" aria-hidden><Trophy className="h-4 w-4" /></span>} count={ranking.length} />
          {/* v1.223.0 — o ranking em gráfico: rosca da rede por faixa + uma barra por unidade com a linha da meta. */}
          <RankingDeMetas ranking={ranking.map((r) => ({ unitId: r.unitId, name: r.name, scorePct: r.scorePct, href: linkFor({ unit: r.unitId }) }))} resumo={resumoRanking} selecionada={selected?.id} />
        </Card>
      )}

      {isAdminView && (
        <div className="print:hidden">
          <List>
            <ListRow
              href={`/modulos/metas?aba=apuracao&month=${ym}`}
              leading={<span className="sgo-ric sgo-ric--blue" aria-hidden><Award className="h-4 w-4" /></span>}
              title="Apuração da bonificação"
              subtitle="Nota de cada unidade e de cada gerente, lado a lado — relatório para a diretoria"
            />
          </List>
        </div>
      )}

      {selected && score && (
        <>
          {/* Roscas (v1.163.0): a meta da unidade, a rede por faixa e as tarefas do mês. */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <Card>
              <PanelHeader title={isAdminView ? 'Meta da unidade' : 'Minha Meta do Mês'} icon={<span className="sgo-panel__ic sgo-panel__ic--brand" aria-hidden><Target className="h-4 w-4" /></span>} />
              <div className="p-4">
                <RoscaDaMeta scorePct={score.scorePct} rotulo={`${shortUnitName(selected.name)}${posicao ? ` · ${posicao}º de ${resumoRanking.unidades}` : ''}`} pontos={composicao.pesoTotal > 0 ? { ganhos: composicao.pontosGanhos, total: composicao.pesoTotal } : undefined} />
              </div>
            </Card>
            <Card>
              <PanelHeader title="Tarefas do mês" icon={<span className="sgo-panel__ic sgo-panel__ic--blue" aria-hidden><ListChecks className="h-4 w-4" /></span>} />
              <div className="p-4"><RoscaDasTarefas composicao={composicao} /></div>
            </Card>
          </div>

          {/* Composição: cada componente com seu peso e o quanto rendeu — a mesma conta de sempre, agora em rosca + tabela. */}
          <Card>
            <PanelHeader title="Composição da meta" icon={<span className="sgo-panel__ic sgo-panel__ic--amber" aria-hidden><PieChart className="h-4 w-4" /></span>} count={composicao.fatias.length} />
            <div className="p-4">
              {breakdown.length === 0 ? (
                <p className="text-sm text-ink-500">Sem tarefas resolvidas no mês ainda.</p>
              ) : (
                <>
                  {pontosDaSelecionada && <div className="mb-4"><ResumoDePontos p={pontosDaSelecionada} /></div>}
                  <ProgressBar
                    className="mb-4"
                    label={isAdminView ? shortUnitName(selected.name) : 'Minha Meta do Mês'}
                    value={score.scorePct}
                    valueLabel={`${score.scorePct}%`}
                    tone={score.scorePct >= 80 ? 'success' : score.scorePct >= 50 ? 'warning' : 'danger'}
                  />
                  <RoscaDaComposicao composicao={composicao} />
                  {dispensados.length > 0 && (
                    <p className="mt-2 rounded-lg border border-line bg-sunken px-3 py-2 text-xs text-ink-700" data-testid="nao-se-aplica-na-unidade">
                      <b>Não se aplica a esta unidade (fora da conta):</b> {dispensados.join(' · ')}. O peso foi repartido entre os demais componentes.
                    </p>
                  )}
                </>
              )}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
