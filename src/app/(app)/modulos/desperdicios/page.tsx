import Link from 'next/link';
import { getSessionUser } from '@/lib/auth/session';
import { permissaoDeRota } from '@/lib/permissions/links';
import { prisma } from '@/lib/db/prisma';
import { unitScopeWhere } from '@/lib/scope/unit-scope';
import { currentOperationalDate } from '@/lib/date/operational';
import { getActiveCategories, getEntryForDay, getWasteSeries, getCrossUnitWaste } from '@/lib/waste/query';
import { SalgadosDia } from '@/components/waste/salgados-dia';
import { ensureDefaultSnackOptions, getSnackOptions, getSnackDay, getSnackRecent } from '@/lib/waste/salgados';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { WasteForm } from '@/components/waste/waste-form';
import { SalgadosForm } from '@/components/waste/salgados-form';
import { WasteDatePicker } from '@/components/waste/waste-date-picker';
import { DeleteOpButton } from '@/components/admin/delete-op-button';
import { UnitSelectNav } from '@/components/ui/unit-select-nav';
import { LargeTitle } from '@/components/layout/page-chrome';
import { SgoBar } from '@/components/sgo/sgo-bar';
import { Group } from '@/components/ui/ds/group';
import { BarChart3, Download, Utensils, Cookie, CameraOff, ClipboardCheck } from 'lucide-react';
import { FotosDoLancamento } from '@/components/waste/fotos-do-lancamento';
import { getWastePhotoRequired } from '@/lib/waste/foto-config';
import { dataBR } from '@/lib/waste/painel-calculo';
import { tipoPorCodigo } from '@/lib/waste/tipos';
import { podeLancarDiaAnterior } from '@/lib/waste/dia-anterior';
import { SemSobraHoje } from '@/components/waste/sem-sobra-hoje';
import { diaTemLancamento, semSobraDoDia } from '@/lib/waste/sem-sobra';

export const dynamic = 'force-dynamic';

type Aba = 'restaurante' | 'salgados';

/**
 * DESPERDÍCIOS em DUAS FRENTES (v1.121.0): Sobras Restaurante (kg) e Sobras
 * Salgados (unidades). Abas separadas porque são indicadores separados — kg e
 * unidades nunca se somam, nem no lançamento, nem no consolidado.
 */
export default async function DesperdiciosPage({
  searchParams,
}: {
  searchParams: { unit?: string; date?: string; aba?: string };
}) {
  const user = (await getSessionUser())!;
  const now = new Date();
  const aba: Aba = searchParams.aba === 'salgados' ? 'salgados' : 'restaurante';

  const units = await prisma.unit.findMany({
    where: { active: true, ...unitScopeWhere(user, 'id') },
    orderBy: { name: 'asc' },
  });
  if (units.length === 0) return <p className="text-sm text-ink-500">Nenhuma unidade vinculada.</p>;

  const selected = units.find((u) => u.id === searchParams.unit) ?? units[0];
  const today = currentOperationalDate({ timezone: selected.timezone, cutoffHour: selected.cutoffHour }, now);
  /* Dia anterior: só o Admin (decisão do Pedro, 14/10/2026). Para os demais o
     `?date=` é ignorado e a folha é sempre a de HOJE — e o servidor recusa
     igual (`podeLancarDiaAnterior` em saveWasteEntry/saveSnackDay). */
  const podeEscolherDia = podeLancarDiaAnterior(user);
  const operationalDate = podeEscolherDia && searchParams.date && /^\d{4}-\d{2}-\d{2}$/.test(searchParams.date) && searchParams.date <= today ? searchParams.date : today;
  const isBackdated = operationalDate !== today;
  /* v1.248.0 — "Sem sobra hoje": o dia sem desperdício é declarado, não deixado em branco. */
  const [declaracao, temLancamento] = await Promise.all([semSobraDoDia(selected.id, operationalDate), diaTemLancamento(selected.id, operationalDate)]);
  const semSobra = (
    <SemSobraHoje
      unitId={selected.id}
      operationalDate={operationalDate}
      temLancamento={temLancamento}
      rotuloDoDia={isBackdated ? `em ${operationalDate.slice(8, 10)}/${operationalDate.slice(5, 7)}` : 'hoje'}
      declarado={declaracao ? { porQuem: declaracao.porQuem, hora: new Date(declaracao.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }) } : null}
    />
  );
  const seletorDeDia = (aba: Aba) =>
    podeEscolherDia
      ? <WasteDatePicker unitId={selected.id} date={operationalDate} max={today} aba={aba} />
      : <p className="text-xs text-ink-500">Dia do lançamento: <b className="text-ink-700">{dataBR(today)}</b> — o desperdício é lançado no dia; dias anteriores só o Administrador corrige.</p>;
  const podeVerConsolidado = (await permissaoDeRota(user.role))('/modulos/desperdicios/consolidado');

  const linkAba = (a: Aba) => `/modulos/desperdicios?aba=${a}&unit=${selected.id}${isBackdated ? `&date=${operationalDate}` : ''}`;

  /* Cabeçalho do kit (Fase 4): as duas frentes são as sub-abas (links que
     preservam unidade e data; a ativa pela URL), as ações à direita e a
     unidade na linha de filtros. kg e unidades continuam separados. */
  const cabecalho = (
    <>
      <LargeTitle
        title="Desperdícios"
        subtitle={`Dia operacional ${dataBR(operationalDate)} · ${aba === 'restaurante' ? 'Sobras Restaurantes em kg' : 'Sobras Lanchonete em unidades'}`}
        tabs={[
          { label: 'Sobras Restaurantes', icon: <Utensils className="h-3.5 w-3.5" />, href: linkAba('restaurante'), active: aba === 'restaurante', testId: 'aba-restaurante' },
          { label: 'Sobras Lanchonete', icon: <Cookie className="h-3.5 w-3.5" />, href: linkAba('salgados'), active: aba === 'salgados', testId: 'aba-salgados' },
        ]}
        actions={
          <>
            {podeVerConsolidado && (
              <>
                <Link href={`/modulos/desperdicios/consolidado?aba=${aba}&visao=conferencia&unidade=${selected.id}`} className="sgo-btn"><ClipboardCheck className="h-3.5 w-3.5" /> Conferência (fotos)</Link>
                <Link href={`/modulos/desperdicios/consolidado?aba=${aba}`} className="sgo-btn"><BarChart3 className="h-3.5 w-3.5" /> Painel consolidado</Link>
              </>
            )}
            {aba === 'restaurante' && (
              <a href={`/api/waste/export?unit=${selected.id}&year=${operationalDate.slice(0, 4)}&month=${Number(operationalDate.slice(5, 7))}`} className="sgo-btn"><Download className="h-3.5 w-3.5" /> Exportar (Excel)</a>
            )}
          </>
        }
      />
      {units.length > 1 && (
        <div className="sgo-filtros -mx-4">
          <span className="sgo-label">Unidade</span>
          <UnitSelectNav units={units.map((u) => ({ id: u.id, name: u.name }))} selected={selected.id} />
        </div>
      )}
    </>
  );

  /* ───────────────────────── SOBRAS SALGADOS ───────────────────────── */
  if (aba === 'salgados') {
    await ensureDefaultSnackOptions().catch(() => {});
    const [opcoes, dia, recentes] = await Promise.all([getSnackOptions(), getSnackDay(selected.id, operationalDate), getSnackRecent(selected.id, 30)]);
    const totalPeriodo = recentes.reduce((s, d) => s + d.total, 0);
    return (
      <div className="space-y-4">
        {cabecalho}
        <Card>
          <CardHeader>
            <CardTitle>{isBackdated ? `Sobras Lanchonete de ${dataBR(operationalDate)}` : 'Sobras Lanchonete de hoje'} — {selected.name}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {seletorDeDia('salgados')}
            {isBackdated && <p className="sgo-aviso sgo-aviso--atencao">Lançando para um dia anterior ({dataBR(operationalDate)}).</p>}
            {semSobra}
            <p className="text-xs text-ink-500">A lanchonete pode lançar mais de uma vez no dia (manhã e noite): cada lançamento tem as suas linhas e a sua foto, e um não apaga o outro.</p>
            <SalgadosDia
              unitId={selected.id}
              operationalDate={operationalDate}
              titulo={isBackdated ? `Lançamento de ${dataBR(operationalDate)}` : 'Lançamento de hoje'}
              tipos={opcoes.tipos}
              motivos={opcoes.motivos}
              totalDoDia={dia.total}
              lancamentos={dia.lancamentos.map((l) => ({ id: l.id, hora: new Date(l.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }), porQuem: l.porQuem, total: l.total, evidencePath: l.evidencePath, rows: l.rows }))}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Últimos 30 dias — {totalPeriodo} un.</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {recentes.length === 0 && <p className="text-sm text-ink-500">Nenhum descarte de salgado lançado no período.</p>}
            <Group>
            {recentes.map((d) => (
              <details key={d.operationalDate} className="p-2.5">
                <summary className="flex cursor-pointer items-center justify-between gap-2 text-sm">
                  <span className="font-semibold text-ink-900">{dataBR(d.operationalDate)}</span>
                  {d.lancamentos > 1 && <span className="sgo-tag sgo-tag--blue">{d.lancamentos} lançamentos</span>}
                  <span className="ml-auto">{d.evidencePaths.length > 0 ? <span className="sgo-tag sgo-tag--green">{d.evidencePaths.length > 1 ? `${d.evidencePaths.length} fotos` : 'Com foto'}</span> : <span className="sgo-tag sgo-tag--amber">Sem foto</span>}</span>
                  <span className="font-bold tabular-nums text-brand">{d.total} un.</span>
                </summary>
                <ul className="mt-1.5 space-y-0.5">
                  {d.itens.map((i, idx) => (
                    <li key={idx} className="flex justify-between text-xs text-ink-700">
                      <span>{i.typeName} <span className="text-ink-500">· {i.reasonName}</span></span>
                      <span className="font-medium tabular-nums">{i.quantity} un.</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-2">
                  {d.evidencePaths.length > 0
                    ? <FotosDoLancamento fotos={d.evidencePaths.map((p, n) => ({ rotulo: d.evidencePaths.length > 1 ? `Lançamento ${n + 1}` : 'Recipiente de descarte', path: p }))} titulo={`Salgados · ${dataBR(d.operationalDate)}`} tamanho="sm" />
                    : <p className="flex items-center gap-1.5 text-xs text-ink-500"><CameraOff className="h-3.5 w-3.5" /> Sem foto neste dia.</p>}
                </div>
              </details>
            ))}
            </Group>
            <p className="pt-1 text-xs text-ink-500">Toque num dia para ver os itens e a foto. {podeEscolherDia ? 'Para lançar/corrigir um dia, escolha a data acima.' : 'Dias anteriores só o Administrador corrige.'} A conferência de todas as unidades e os gráficos ficam no Painel consolidado.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  /* ───────────────────────── SOBRAS RESTAURANTE ───────────────────────── */
  const [categories, entry, series, fotoObrigatoria] = await Promise.all([
    getActiveCategories(),
    getEntryForDay(selected.id, operationalDate),
    getWasteSeries(selected.id, 30, now),
    getWastePhotoRequired(),
  ]);

  const canCompare = user.seesAllUnits || user.role === 'SUPERVISOR';
  const cross = canCompare ? await getCrossUnitWaste(user, 30, now) : [];
  const maxCat = Math.max(1, ...series.byCategory.map((c) => c.total));

  /* Histórico com as fotos: visível a quem abre a unidade (era só do Admin, e
     com o link da foto quebrado). Excluir continua só do Admin. */
  const isAdmin = user.role === 'ADMIN';
  const recent = await prisma.wasteEntry.findMany({
    where: { unitId: selected.id },
    orderBy: { operationalDate: 'desc' },
    take: 30,
    include: { items: { select: { kg: true, category: { select: { name: true } } } }, createdBy: { select: { name: true } }, photos: { select: { typeCode: true, path: true } } },
  });

  return (
    <div className="space-y-4">
      {cabecalho}

      <Card>
        <CardHeader>
          <CardTitle>{isBackdated ? `Sobras Restaurantes de ${dataBR(operationalDate)}` : 'Sobras Restaurantes de hoje'} — {selected.name}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {seletorDeDia('restaurante')}
          {isBackdated && <p className="sgo-aviso sgo-aviso--atencao">Lançando para um dia anterior ({dataBR(operationalDate)}).</p>}
          {semSobra}
          {!fotoObrigatoria && <p className="text-xs text-ink-500">Foto dos procedimentos: <b>opcional</b> por enquanto — se tirar, ela aparece na conferência.</p>}
          {entry?.createdBy && (
            <p className="mb-3 text-xs text-ink-500">Registrado por {entry.createdBy} · total atual {entry.total.toFixed(2)} KG</p>
          )}
          <WasteForm
            unitId={selected.id}
            operationalDate={operationalDate}
            categories={categories.map((c) => ({ id: c.id, code: c.code, name: c.name, measure: (c.measure === 'un' ? 'un' : 'kg') as 'kg' | 'un' }))}
            initialKg={entry?.kgByCategory ?? {}}
            initialObservation={entry?.observation ?? null}
            fotoObrigatoria={fotoObrigatoria}
            initialPhotos={entry?.photosByCode ?? {}}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Últimos lançamentos — {selected.name}</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {recent.length === 0 && <p className="text-sm text-ink-500">Nenhum lançamento.</p>}
          <Group>
          {recent.map((e) => {
            const total = e.items.reduce((s, i) => s + Number(i.kg), 0);
            const fotos = [
              ...e.photos.map((p) => ({ rotulo: tipoPorCodigo(p.typeCode)?.name ?? p.typeCode, path: p.path })),
              ...(e.evidencePath ? [{ rotulo: 'Foto da balança (antiga)', path: e.evidencePath }] : []),
            ];
            return (
              <details key={e.id} className="p-2.5">
                <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2">
                  <div className="min-w-[10rem] flex-1">
                    <p className="text-sm font-semibold text-ink-900">{dataBR(e.operationalDate)}</p>
                    <p className="text-xs text-ink-500">{total.toFixed(2)} KG · {e.items.length} item(ns){e.createdBy ? ` · ${e.createdBy.name}` : ''}</p>
                  </div>
                  <span className="ml-auto">{fotos.length ? <span className="sgo-tag sgo-tag--green">{fotos.length} foto(s)</span> : <span className="sgo-tag sgo-tag--gray">Sem foto</span>}</span>
                  {isAdmin && <DeleteOpButton entity="waste" id={e.id} label={`o desperdício de ${dataBR(e.operationalDate)}`} />}
                </summary>
                <ul className="mt-1.5 space-y-0.5">
                  {e.items.map((i, idx) => (
                    <li key={idx} className="flex justify-between text-xs">
                      <span>{i.category?.name ?? 'Categoria'}</span>
                      <span className="font-medium">{Number(i.kg).toFixed(2)} KG</span>
                    </li>
                  ))}
                </ul>
                {e.observation && <p className="mt-1 text-xs text-ink-500">Obs.: {e.observation}</p>}
                <div className="mt-2">
                  {fotos.length
                    ? <FotosDoLancamento fotos={fotos} titulo={`Restaurante · ${dataBR(e.operationalDate)}`} tamanho="sm" />
                    : <p className="flex items-center gap-1.5 text-xs text-ink-500"><CameraOff className="h-3.5 w-3.5" /> Sem foto neste dia.</p>}
                </div>
              </details>
            );
          })}
          </Group>
          <p className="pt-1 text-xs text-ink-500">Toque num dia para ver os itens e as fotos. {podeEscolherDia ? 'Para lançar/corrigir um dia específico, escolha a data no formulário acima.' : 'Dias anteriores só o Administrador corrige.'}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Por categoria (30 dias)</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-ink-500">Total no período</span>
            <span className="font-bold text-ink-900">{series.grandTotal.toFixed(2)} KG</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-ink-500">Dias com registro</span>
            <span className="font-semibold">{series.daysWithRecord}/{series.windowDays} ({series.recordRatePct}%)</span>
          </div>
          <div className="space-y-2 pt-1">
            {series.byCategory.length === 0 && <p className="text-sm text-ink-500">Sem dados no período.</p>}
            {series.byCategory.map((c) => (
              <div key={c.categoryId}>
                <div className="mb-0.5 flex justify-between text-xs">
                  <span>{c.name}</span>
                  <span className="font-semibold">{c.total.toFixed(1)} KG</span>
                </div>
                <SgoBar value={(c.total / maxCat) * 100} tone="blue" height={8} />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {canCompare && cross.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Comparativo entre unidades (30 dias)</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {cross.map((u) => (
              <div key={u.unitId} className="flex items-center justify-between text-sm">
                <span className="font-medium">{u.name}</span>
                <span className="text-ink-500">{u.total.toFixed(1)} KG · {u.recordRatePct}% dias</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
