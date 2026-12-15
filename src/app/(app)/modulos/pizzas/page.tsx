import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Calculator, Pizza, Wheat } from 'lucide-react';
import { SgoKpi, SgoKpis } from '@/components/sgo/sgo-kpi';
import { SgoBar } from '@/components/sgo/sgo-bar';
import { getSessionUser } from '@/lib/auth/session';
import { currentOperationalDate } from '@/lib/date/operational';
import { Card, CardContent } from '@/components/ui/card';
import { LargeTitle } from '@/components/layout/page-chrome';
import { UnitSelectNav } from '@/components/ui/unit-select-nav';
import { EmptyState } from '@/components/ui/ds/empty-state';
import { PizzaLinkCard } from '@/components/pizzas/pizza-link-card';
import { FechamentoEditor } from '@/components/pizzas/fechamento-editor';
import { MassasPainel } from '@/components/pizzas/massas-painel';
import { garantirTokenPublico, unidadesComPizzaria } from '@/lib/pizzas/acesso';
import { ehPeriodo, inicioDoPeriodo, painelDePizzas, PERIODOS_EM_DIAS } from '@/lib/pizzas/painel';
import { painelDeMassas } from '@/lib/pizzas/massas';
import { emBR, rotuloDoCanal } from '@/lib/pizzas/tipos';
import { PODE_ALTERAR_RECEITA, garantirTokenDaCalculadora, historicoDeProducao, receitaVigente, versoesDaReceita } from '@/lib/pizzas/producao-massa';
import { FORMATO_DE_DATA } from '@/lib/pizzas/receita-massa';
import { ReceitaDeMassaConfig } from '@/components/pizzas/receita-massa-config';
import { ProducaoMassaHistorico } from '@/components/pizzas/producao-massa-historico';
import { FormDatePicker } from '@/components/ui/ds/form-controls';

export const dynamic = 'force-dynamic';

/**
 * Painel do Controle de Pizzas.
 *
 * PORTA DA TELA: a matriz de perfis é por perfil e não sabe de unidade, então
 * quem não alcança nenhuma unidade com pizzaria cai em 404 aqui. Sem isto,
 * bastaria digitar o endereço para abrir o painel de outra unidade — esconder
 * o item do menu nunca foi controle de acesso.
 */
export default async function PizzasPage({
  searchParams,
}: {
  searchParams: { unit?: string; periodo?: string; aba?: string; responsavel?: string; de?: string; ate?: string; todas?: string };
}) {
  const user = (await getSessionUser())!;
  const unidades = await unidadesComPizzaria(user);
  if (unidades.length === 0) notFound();

  const unidade = unidades.find((u) => u.id === searchParams.unit) ?? unidades[0];
  const dias = ehPeriodo(searchParams.periodo) ? Number(searchParams.periodo) : 30;
  /* Aba "Pizzas" é a tela de sempre; "Massas" entrou AO LADO dela. */
  const aba = searchParams.aba === 'massas' ? 'massas' : searchParams.aba === 'producao' ? 'producao' : 'pizzas';
  const podeCorrigirMassas = ['MANAGER', 'SUPERVISOR', 'ADMIN', 'CEO'].includes(user.role);
  const podeCorrigirFechamento = ['MANAGER', 'SUPERVISOR', 'ADMIN', 'CEO'].includes(user.role);

  const token = unidade.pizzaPublicToken ?? (await garantirTokenPublico(unidade.id));
  const hoje = currentOperationalDate({ timezone: unidade.timezone, cutoffHour: unidade.cutoffHour });
  const janela = { de: inicioDoPeriodo(hoje, dias), ate: hoje, hoje };
  const [painel, massas] = await Promise.all([
    painelDePizzas(unidade.id, janela),
    aba === 'massas' ? painelDeMassas(unidade.id, janela) : null,
  ]);

  /* Aba "Produção de massa" (v1.252.0): link próprio da calculadora, histórico e receita. */
  const filtroProd = {
    responsavel: (searchParams.responsavel ?? '').trim().slice(0, 80),
    de: FORMATO_DE_DATA.test(searchParams.de ?? '') ? searchParams.de! : janela.de,
    ate: FORMATO_DE_DATA.test(searchParams.ate ?? '') ? searchParams.ate! : '',
    todas: searchParams.todas === '1' && unidades.length > 1,
  };
  const producao = aba === 'producao'
    ? await Promise.all([
        garantirTokenDaCalculadora(unidade.id),
        receitaVigente(),
        versoesDaReceita(),
        historicoDeProducao(user, { unitIds: filtroProd.todas ? unidades.map((u) => u.id) : [unidade.id], responsavel: filtroProd.responsavel, de: filtroProd.de, ate: filtroProd.ate || undefined }),
      ])
    : null;

  const maiorSabor = painel.porSabor[0]?.total ?? 0;
  const maiorTamanho = Math.max(...painel.porTamanho.map((t) => t.total), 0);
  const tamanhosOrdenados = [...painel.porTamanho].sort((a, b) => b.total - a.total);
  const teknisa = painel.porCanal.find((c) => c.canal === 'TEKNISA')!;
  const ifood = painel.porCanal.find((c) => c.canal === 'IFOOD')!;

  return (
    <div className="space-y-4">
      {/* A unidade vai no subtítulo porque o seletor do cabeçalho pode estar em
          OUTRA unidade: o módulo existe só onde há pizzaria, e ler "Centro" no
          topo enquanto a tela mostra os números da pizzaria confundiria. */}
      {/* Cabeçalho do kit (Fase 4): Pizzas / Massas como sub-abas (links que
          preservam unidade e período; a ativa pela URL); unidade e período na
          linha de filtros. */}
      <LargeTitle
        title="Controle de Pizzas"
        subtitle={`${unidade.name} — fechamento diário por canal e tamanho, preenchido pelo link interno da pizzaria.`}
        tabs={[
          { label: 'Pizzas', icon: <Pizza className="h-3.5 w-3.5" />, href: `/modulos/pizzas?unit=${unidade.id}&periodo=${dias}&aba=pizzas`, active: aba === 'pizzas', testId: 'aba-pizzas' },
          { label: 'Massas e desperdícios', icon: <Wheat className="h-3.5 w-3.5" />, href: `/modulos/pizzas?unit=${unidade.id}&periodo=${dias}&aba=massas`, active: aba === 'massas', testId: 'aba-massas' },
          { label: 'Produção de massa', icon: <Calculator className="h-3.5 w-3.5" />, href: `/modulos/pizzas?unit=${unidade.id}&periodo=${dias}&aba=producao`, active: aba === 'producao', testId: 'aba-producao' },
        ]}
      />

      <div className="sgo-filtros -mx-4">
        {unidades.length > 1 && (
          <>
            <span className="sgo-label">Unidade</span>
            <UnitSelectNav className="w-56" units={unidades.map((u) => ({ id: u.id, name: u.name }))} selected={unidade.id} />
          </>
        )}
        <span className="sgo-label ml-auto">Período</span>
        {PERIODOS_EM_DIAS.map((d) => (
          <Link
            key={d}
            href={`/modulos/pizzas?unit=${unidade.id}&periodo=${d}&aba=${aba}`}
            scroll={false}
            className={`sgo-btn sgo-btn--sm ${d === dias ? 'sgo-btn--primary' : ''}`}
          >
            {d} dias
          </Link>
        ))}
      </div>

      {aba !== 'producao' && <PizzaLinkCard token={token} />}

      {producao && (
        <>
          <PizzaLinkCard
            token={producao[0]}
            caminho="/pizzas/producao"
            titulo="Link da Calculadora de Produção de Massa"
            descricao="Link próprio, sem login e já amarrado a esta unidade. Quem produz informa as bolas e recebe a receita calculada; a formulação não pode ser alterada por ele."
          />
          <form method="get" className="sgo-panel sgo-panel--solid flex flex-wrap items-end gap-3 p-3" data-testid="filtros-da-producao">
            <input type="hidden" name="unit" value={unidade.id} />
            <input type="hidden" name="aba" value="producao" />
            <input type="hidden" name="periodo" value={dias} />
            <label className="flex min-w-[12rem] flex-1 flex-col gap-1">
              <span className="sgo-label">Responsável</span>
              <input name="responsavel" defaultValue={filtroProd.responsavel} maxLength={80} placeholder="Nome" className="h-10 rounded-control border border-line-strong bg-surface px-3 text-sm text-ink-900" />
            </label>
            <FormDatePicker name="de" label="De" defaultValue={filtroProd.de} />
            <FormDatePicker name="ate" label="Até" defaultValue={filtroProd.ate} />
            {unidades.length > 1 && (
              <label className="flex min-h-10 items-center gap-2 text-sm text-ink-900">
                <input type="checkbox" name="todas" value="1" defaultChecked={filtroProd.todas} className="h-4 w-4" /> Todas as unidades
              </label>
            )}
            <button type="submit" className="sgo-btn sgo-btn--primary">Filtrar</button>
          </form>
          <ProducaoMassaHistorico linhas={producao[3]} variasUnidades={filtroProd.todas} />
          <ReceitaDeMassaConfig versao={producao[1].versao} receita={producao[1].receita} versoes={producao[2]} podeEditar={PODE_ALTERAR_RECEITA.includes(user.role)} />
        </>
      )}

      {massas && (
        <MassasPainel painel={massas} unitId={unidade.id} hoje={hoje} dias={dias} podeCorrigir={podeCorrigirMassas} />
      )}

      {aba === 'pizzas' && (<>
      {podeCorrigirFechamento && (
        <div className="sgo-panel sgo-panel--solid flex items-center justify-between gap-2 px-3 py-2">
          <span className="sgo-type-11 text-ink-700">Funcionário lançou errado? Audite e corrija o fechamento de qualquer dia.</span>
          <FechamentoEditor unitId={unidade.id} hoje={hoje} dataInicial={hoje} />
        </div>
      )}
      <SgoKpis className="grid-cols-2 sm:grid-cols-3 lg:grid-cols-6" flush>
        <SgoKpi label="Pizzas hoje" value={String(painel.hoje)} valueColor="var(--sgo-accent)" />
        <SgoKpi label={`Total em ${dias} dias`} value={String(painel.total)} />
        <SgoKpi label="Teknisa" value={String(teknisa.total)} />
        <SgoKpi label="iFood" value={String(ifood.total)} />
        <SgoKpi label="Média por dia lançado" value={painel.mediaDiaria.toLocaleString('pt-BR')} />
        <SgoKpi label="Dias lançados" value={String(painel.diasComRegistro)} />
      </SgoKpis>

      {painel.total === 0 ? (
        <EmptyState
          icon={Pizza}
          title="Nenhum fechamento no período"
          description="Assim que a pizzaria enviar o primeiro fechamento pelo link, os números aparecem aqui."
        />
      ) : (
        <>
          {/* COMPARAÇÃO TEKNISA × IFOOD — uma barra só, dividida: é assim que se
              lê "qual canal puxa a venda" de relance. A soma dos dois pode ser
              MENOR que o total quando há fechamento antigo no período: venda
              anterior à separação não pertence a canal nenhum. */}
          <Card>
            <CardContent className="pt-4">
              <p className="sgo-type-11 mb-2 font-semibold text-ink-900">Teknisa x iFood</p>
              {/* Bordô para o Teknisa e CINZA para o iFood: a paleta da churrascaria não
                  tem uma segunda cor de marca, e usar vermelho ou verde aqui
                  roubaria o significado do semáforo de status. */}
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-sunken">
                <div className="h-full bg-brand" style={{ width: `${teknisa.pct}%` }} />
                <div className="h-full bg-ink-400" style={{ width: `${ifood.pct}%` }} />
              </div>
              <div className="mt-2 flex flex-wrap justify-between gap-2 text-sm">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-pill bg-brand" aria-hidden />
                  <span className="text-ink-700">{teknisa.rotulo}</span>
                  <b className="tabular-nums text-ink-900">{teknisa.total}</b>
                  <span className="text-xs text-ink-500">({teknisa.pct.toLocaleString('pt-BR')}%)</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-pill bg-ink-400" aria-hidden />
                  <span className="text-ink-700">{ifood.rotulo}</span>
                  <b className="tabular-nums text-ink-900">{ifood.total}</b>
                  <span className="text-xs text-ink-500">({ifood.pct.toLocaleString('pt-BR')}%)</span>
                </span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-4">
              <p className="sgo-type-11 mb-2 font-semibold text-ink-900">Tamanhos mais vendidos</p>
              <p className="mb-2 text-xs text-ink-500">O total soma os dois canais; abaixo de cada barra, de onde veio cada pizza.</p>
              <div className="space-y-2.5">
                {tamanhosOrdenados.map((t) => (
                  <div key={t.size}>
                    <Barra rotulo={`${t.comercial} (${t.rotulo})`} valor={t.total} maximo={maiorTamanho} />
                    <p className="mt-0.5 text-xs text-ink-500">
                      {rotuloDoCanal('TEKNISA')} <b className="tabular-nums text-ink-700">{t.porCanal.TEKNISA}</b>
                      {' · '}
                      {rotuloDoCanal('IFOOD')} <b className="tabular-nums text-ink-700">{t.porCanal.IFOOD}</b>
                    </p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Só enquanto houver fechamento ANTIGO no período: o formulário não
              pede mais sabor, e um cartão permanentemente vazio é pior do que
              cartão nenhum. */}
          {painel.porSabor.length > 0 && (
            <Card>
              <CardContent className="pt-4">
                <p className="sgo-type-11 mb-2 font-semibold text-ink-900">Sabores (fechamentos anteriores)</p>
                <p className="mb-2 text-xs text-ink-500">Lançamentos feitos antes de o fechamento passar a ser por canal.</p>
                <div className="space-y-1.5">
                  {painel.porSabor.map((s) => (
                    <Barra key={s.flavorName} rotulo={s.flavorName} valor={s.total} maximo={maiorSabor} />
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardContent className="pt-4">
              <p className="sgo-type-11 mb-2 font-semibold text-ink-900">Histórico diário</p>
              <div className="divide-y divide-line">
                {painel.dias.map((d) => (
                  <div key={d.operationalDate} className="flex items-center justify-between gap-2 py-2">
                    <span className="min-w-0 text-sm text-ink-700">
                      {emBR(d.operationalDate)}
                      {d.operationalDate === hoje && <span className="ml-2 text-xs text-brand">hoje</span>}
                    </span>
                    <span className="flex items-baseline gap-2 text-right">
                      <span className="text-xs text-ink-500">
                        Teknisa <b className="tabular-nums text-ink-700">{d.teknisa}</b>
                        {' · '}
                        iFood <b className="tabular-nums text-ink-700">{d.ifood}</b>
                      </span>
                      <span className="text-sm font-semibold tabular-nums text-ink-900">{d.total}</span>
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </>
      )}
      </>)}
    </div>
  );
}

function Barra({ rotulo, valor, maximo }: { rotulo: string; valor: number; maximo: number }) {
  return (
    <div>
      <div className="mb-0.5 flex justify-between text-xs">
        <span className="text-ink-700">{rotulo}</span>
        <span className="font-semibold tabular-nums text-ink-900">{valor}</span>
      </div>
      <SgoBar value={maximo > 0 ? (valor / maximo) * 100 : 0} tone="blue" height={8} />
    </div>
  );
}
