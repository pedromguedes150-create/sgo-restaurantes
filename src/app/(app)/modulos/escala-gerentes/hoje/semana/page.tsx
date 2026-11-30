import Link from 'next/link';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { getSessionUser } from '@/lib/auth/session';
import { getSemanaDaRede } from '@/lib/manager-schedule-rede';
import { hojeNaOperacao } from '@/lib/controle-gerentes-dados';
import { DIA_ABREV, ddmm, ddmmaaaa } from '@/lib/controle-gerentes';
import { lerSemana, nomeDaLoja, periodoPorExtenso, semanaAnterior, semanaSeguinte, statusDaSemana, textoDosDias, type StatusDaSemana } from '@/lib/manager-schedule-semana';
import { LargeTitle } from '@/components/layout/page-chrome';
import { PrintButton } from '@/components/ui/print-button';
import { AutoPrint } from '@/components/shared/auto-print';

export const dynamic = 'force-dynamic';

/* A folha é deitada (A4 paisagem): unidade, gerente, sete dias e status numa linha só. */
const CSS_IMPRESSAO = '@page { size: A4 landscape; margin: 8mm; }';

const wd = (iso: string) => new Date(`${iso}T00:00:00Z`).getUTCDay();

const COR_DO_STATUS: Record<StatusDaSemana, string> = {
  LANCADA: 'text-success',
  FERIAS: 'text-info',
  PENDENTE: 'text-brand',
};
const ROTULO_DO_STATUS: Record<StatusDaSemana, string> = { LANCADA: 'LANÇADA', FERIAS: 'FÉRIAS', PENDENTE: 'PEND.' };

function Numero({ valor, rotulo, testId }: { valor: number; rotulo: string; testId?: string }) {
  return (
    <div className="bg-sunken px-4 py-3" data-testid={testId}>
      <p className="sgo-type-24 font-bold tabular-nums text-brand">{valor}</p>
      <p className="text-sm text-ink-900">{rotulo}</p>
    </div>
  );
}

/**
 * ESCALA SEMANAL DE FOLGAS GERENCIAIS (v1.230.0) — PDF pela impressão.
 *
 * O documento que a diretoria manda toda segunda-feira, no formato do modelo
 * do Daniel: faixa bordô, cinco números, e UMA tabela unidade · gerente · os
 * sete dias (segunda a domingo) · status. Só as lojas (sem Centro de
 * Distribuição e Produtos). Mora sob "Hoje na rede"; não grava nada.
 */
export default async function RelatorioSemanalPage({ searchParams }: { searchParams: { semana?: string; imprimir?: string } }) {
  const user = (await getSessionUser())!;
  const hoje = hojeNaOperacao();
  const segunda = lerSemana(searchParams.semana, hoje);
  const s = await getSemanaDaRede(user, segunda, { semApoio: true });
  const { resumo: r } = s;
  const base = '/modulos/escala-gerentes/hoje/semana';

  return (
    <div className="space-y-4">
      <style>{CSS_IMPRESSAO}</style>
      <div className="print:hidden">
        <Link href="/modulos/escala-gerentes/hoje" className="inline-flex items-center gap-1 text-sm font-semibold text-brand"><ArrowLeft className="h-4 w-4" /> Hoje na rede</Link>
        <LargeTitle
          title="Escala semanal de folgas gerenciais"
          subtitle="De segunda a domingo: cada gerente, o dia da folga e quem ainda não lançou. Sem o Centro de Distribuição e a unidade Produtos."
          actions={<PrintButton label="Salvar PDF" />}
        />
        <div className="sgo-filtros -mx-4 mt-3 flex flex-wrap items-center gap-2">
          <Link href={`${base}?semana=${semanaAnterior(segunda)}`} className="sgo-btn sgo-btn--sm" data-testid="semana-anterior"><ChevronLeft className="h-4 w-4" /> Semana anterior</Link>
          <span className="text-sm font-semibold text-ink-900">{ddmmaaaa(s.de)} a {ddmmaaaa(s.ate)}</span>
          <Link href={`${base}?semana=${semanaSeguinte(segunda)}`} className="sgo-btn sgo-btn--sm" data-testid="semana-seguinte">Próxima semana <ChevronRight className="h-4 w-4" /></Link>
          {segunda !== lerSemana(undefined, hoje) && <Link href={base} className="sgo-btn sgo-btn--sm">Semana atual</Link>}
        </div>
      </div>

      <div
        className="sgo-print mx-auto max-w-6xl bg-surface text-ink-900"
        style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}
        data-testid="relatorio-semanal"
      >
        {searchParams.imprimir === '1' && <AutoPrint />}

        {/* ── Faixa do título ── */}
        <header className="bg-brand px-6 py-4 text-on-brand">
          <p className="sgo-type-13 font-bold">GRUPO BEIJA-FLOR / SGO</p>
          <h1 className="sgo-type-24 font-bold">Escala semanal de folgas gerenciais</h1>
          <p className="text-sm">{periodoPorExtenso(s.de, s.ate)}</p>
        </header>

        <div className="space-y-3 px-6 py-4 print:px-0">
          {/* ── Os cinco números ── */}
          <section className="grid grid-cols-2 gap-2 sm:grid-cols-5 print:grid-cols-5" data-testid="numeros-da-semana">
            <Numero valor={r.gerentes} rotulo="Gerentes na rede" testId="num-gerentes" />
            <Numero valor={r.comFolga} rotulo="Com folga lançada" testId="num-com-folga" />
            <Numero valor={r.semFolga} rotulo="Sem folga/férias" testId="num-sem-folga" />
            <Numero valor={r.emFerias} rotulo="Em férias" />
            <Numero valor={r.unidadesComDiaDescoberto} rotulo={r.unidadesComDiaDescoberto === 1 ? 'Unidade descoberta' : 'Unidades descobertas'} testId="num-descobertas" />
          </section>

          {/* ── Legenda ── */}
          <p className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-ink-900">
            <span><b className="text-success">FOLGA</b> = folga registrada</span>
            <span><b className="text-info">FÉRIAS</b> = férias no dia</span>
            <span>— = sem folga registrada no dia (não confirma trabalho)</span>
            <span className="font-bold text-brand">PEND. = sem lançamento na semana</span>
          </p>

          {/* ── A tabela ── */}
          <div className="overflow-x-auto print:overflow-visible">
            <table className="w-full border-collapse text-xs" data-testid="escala-semanal">
              <thead>
                <tr className="bg-ink-900 text-surface">
                  <th className="px-2 py-2 text-left font-bold">UNIDADE</th>
                  <th className="px-2 py-2 text-left font-bold">GERENTE</th>
                  {s.dias.map((iso) => (
                    <th key={iso} className="whitespace-nowrap px-1 py-2 text-center sgo-type-11 font-bold">{DIA_ABREV[wd(iso)].toUpperCase()} {ddmm(iso)}</th>
                  ))}
                  <th className="px-2 py-2 text-center font-bold">STATUS</th>
                </tr>
              </thead>
              {s.unidades.map((u) => (
                <tbody key={u.unitId} className="border-b border-line-strong" data-testid={`loja-${u.unitId}`}>
                  {u.linhas.length === 0 ? (
                    <tr>
                      <td className="bg-brand-tint-2 px-2 py-1 align-top font-bold text-brand">{nomeDaLoja(u.unitName)}</td>
                      <td className="px-2 py-1 text-ink-500" colSpan={9}>Nenhum gerente vinculado.</td>
                    </tr>
                  ) : u.linhas.map((l, i) => {
                    const st = statusDaSemana(l);
                    return (
                      <tr key={l.userId} className={`break-inside-avoid ${i % 2 === 0 ? 'bg-sunken' : ''}`}>
                        {i === 0 && <td rowSpan={u.linhas.length} className="bg-brand-tint-2 px-2 py-1 align-top font-bold text-brand">{nomeDaLoja(u.unitName)}</td>}
                        <td className="whitespace-nowrap px-2 py-1 text-ink-900">{l.name}</td>
                        {l.dias.map((sit, d) => (
                          <td key={d} className="px-1 py-1 text-center">
                            {sit === 'FOLGA' ? <span className="block bg-success-bg px-1 font-bold text-success">FOLGA</span>
                              : sit === 'FERIAS' ? <span className="block bg-info-bg px-1 font-bold text-info">FÉRIAS</span>
                              : <span className="text-ink-500">—</span>}
                          </td>
                        ))}
                        <td className={`whitespace-nowrap px-2 py-1 text-center font-bold ${COR_DO_STATUS[st]}`} data-status={st}>{ROTULO_DO_STATUS[st]}</td>
                      </tr>
                    );
                  })}
                </tbody>
              ))}
            </table>
          </div>

          {/* ── Atenção ── */}
          <section className="space-y-1 text-xs" data-testid="atencao-da-semana">
            {s.descobertos.map((d) => (
              <p key={d.unitName} className="font-bold text-brand">
                ATENÇÃO: {nomeDaLoja(d.unitName)} aparece sem cobertura gerencial em {textoDosDias(d.dias)}.
              </p>
            ))}
            {r.semHorario > 0 && (
              <p className="text-ink-900">{r.semHorario} gerente(s) sem horário cadastrado na rede. Conferir a cobertura após os lançamentos.</p>
            )}
            <p className="text-ink-500">
              {r.unidades} unidade(s) · {r.gerentes} gerente(s) · emitido em {ddmmaaaa(hoje)} pelo SGO Beija Flor · não inclui o Centro de Distribuição nem a unidade Produtos
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
