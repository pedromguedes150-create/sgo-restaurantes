import { BarChart3, CheckCircle2, Hand, Hourglass, List, Users } from 'lucide-react';
import { SegmentedNav } from '@/components/ui/ds/segmented-nav';
import { abasDeVagasECandidatos, TITULO_VAGAS_E_CANDIDATOS } from '@/lib/vagas/abas-do-menu';
import { permissoesDeVagas } from '@/lib/vagas/dados';
import { getSessionUser } from '@/lib/auth/session';
import { LargeTitle } from '@/components/layout/page-chrome';
import { SgoKpi, SgoKpis } from '@/components/sgo/sgo-kpi';
import { UnitSelectNav } from '@/components/ui/unit-select-nav';
import { ListaDeCandidatos } from '@/components/candidatos/lista-candidatos';
import { listarCandidatos, permissoesDeCandidatos, unidadesDoUsuario } from '@/lib/candidatos/rh';
import { shortUnitName } from '@/lib/unit-name';

export const dynamic = 'force-dynamic';

const ICONE_DA_ABA = { vagas: <List className="h-3.5 w-3.5" />, candidatos: <Users className="h-3.5 w-3.5" />, painel: <BarChart3 className="h-3.5 w-3.5" /> };

/**
 * CANDIDATOS (v1.254.0) — os candidatos do RH nas unidades do usuário, na mesma
 * proposta do SGO dos postos. A lista vem do RH NA HORA; o SGO não guarda cópia.
 * v1.254.1 — só apresentação: indicadores, busca, filtros por etapa e cartões novos.
 */
export default async function CandidatosPage({ searchParams }: { searchParams: { aba?: string; unidade?: string } }) {
  const user = (await getSessionUser())!;
  const [perm, permVagas] = await Promise.all([permissoesDeCandidatos(user), permissoesDeVagas(user)]);
  if (!perm.ver) return <p className="text-sm text-ink-500">Você não tem acesso aos Candidatos.</p>;

  const { comCnpj, semCnpj } = await unidadesDoUsuario(user);
  const encerrados = searchParams.aba === 'encerrados';
  const unidade = comCnpj.some((u) => u.id === searchParams.unidade) ? searchParams.unidade! : '';
  const { candidatos, falhas } = comCnpj.length > 0 ? await listarCandidatos(user, { unitId: unidade || undefined, encerrados }) : { candidatos: [], falhas: [] };
  const link = (aba: string) => { const q = new URLSearchParams({ ...(aba ? { aba } : {}), ...(unidade ? { unidade } : {}) }).toString(); return `/modulos/candidatos${q ? `?${q}` : ''}`; };
  const variasUnidades = comCnpj.length > 1;

  const comVoce = candidatos.filter((c) => c.precisaDoGerente).length;
  const quaseLa = candidatos.filter((c) => c.etapas.length > 0 && c.etapas.filter((e) => e.situacao === 'concluida').length >= c.etapas.length - 2).length;
  const unidadesNaLista = new Set(candidatos.map((c) => c.unitId)).size;
  const lista = candidatos.map((c) => ({ ...c, unitName: shortUnitName(c.unitName) }));

  return (
    <div className="space-y-4" data-testid="candidatos">
      <LargeTitle
        title={TITULO_VAGAS_E_CANDIDATOS}
        subtitle="Quem está no processo de contratação da sua unidade. A ficha fica no RH: aqui você acompanha e faz a sua parte."
        tabs={abasDeVagasECandidatos({ vagas: permVagas.ver, candidatos: true }, 'candidatos').map((a) => ({ label: a.label, icon: ICONE_DA_ABA[a.id], href: a.href, active: a.active, testId: a.testId }))}
      />

      <div className="sgo-filtros -mx-4">
        <SegmentedNav aria-label="Situação dos candidatos" value={encerrados ? 'encerrados' : ''} options={[{ value: '', label: 'Em andamento', href: link('') }, { value: 'encerrados', label: 'Encerrados', href: link('encerrados') }]} />
        {variasUnidades && <UnitSelectNav units={[{ id: '', name: 'Todas as minhas unidades' }, ...comCnpj.map((u) => ({ id: u.id, name: shortUnitName(u.nome) }))]} selected={unidade} paramName="unidade" label="Unidade" />}
      </div>

      {!encerrados && candidatos.length > 0 && (
        /* No celular, dois por linha: empilhados, os quatro empurravam a lista para fora da primeira tela. */
        <SgoKpis className="!grid-cols-2 lg:!grid-cols-4">
          <SgoKpi label="Em andamento" value={candidatos.length} icon={Users} tone="blue" meta={variasUnidades ? `${unidadesNaLista} unidade(s)` : undefined} testId="kpi-em-andamento" />
          <SgoKpi label="É com você" value={comVoce} icon={Hand} tone={comVoce > 0 ? 'amber' : 'green'} meta={comVoce > 0 ? 'esperando uma ação sua' : 'nada pendente com você'} testId="kpi-com-voce" />
          <SgoKpi label="Com o RH" value={candidatos.length - comVoce} icon={Hourglass} tone="sky" meta="só acompanhar" testId="kpi-com-o-rh" />
          <SgoKpi label="Perto de contratar" value={quaseLa} icon={CheckCircle2} tone="green" meta="nas duas últimas etapas" testId="kpi-perto" />
        </SgoKpis>
      )}

      {semCnpj.length > 0 && (
        <details className="rounded-card border border-warning bg-warning-bg p-3 text-sm text-ink-900" data-testid="aviso-sem-cnpj">
          <summary className="cursor-pointer font-semibold">{semCnpj.length} unidade(s) sem CNPJ no cadastro não são consultadas</summary>
          <p className="mt-2">{semCnpj.map(shortUnitName).join(', ')}. O administrador preenche em Configurações → Unidades.</p>
        </details>
      )}
      {falhas.map((f) => (
        <p key={f.unidade} className="rounded-card border border-danger bg-danger-bg p-3 text-sm text-ink-900" data-testid="falha-do-rh">
          <b>{shortUnitName(f.unidade)}:</b> {f.erro}
        </p>
      ))}

      {(comCnpj.length > 0 && falhas.length === 0) || candidatos.length > 0
        ? <ListaDeCandidatos candidatos={lista} encerrados={encerrados} variasUnidades={variasUnidades} />
        : null}
    </div>
  );
}
