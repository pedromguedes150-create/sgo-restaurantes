import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { getSessionUser } from '@/lib/auth/session';
import { LargeTitle } from '@/components/layout/page-chrome';
import { StatusBadge } from '@/components/ui/ds/status-badge';
import { UnitSelectNav } from '@/components/ui/unit-select-nav';
import { LinhaDeEtapas } from '@/components/candidatos/linha-de-etapas';
import { listarCandidatos, permissoesDeCandidatos, unidadesDoUsuario } from '@/lib/candidatos/rh';
import { shortUnitName } from '@/lib/unit-name';

export const dynamic = 'force-dynamic';

/**
 * CANDIDATOS (v1.254.0) — os candidatos do RH nas unidades do usuário, na mesma
 * proposta do SGO dos postos. A lista vem do RH NA HORA; o SGO não guarda cópia.
 */
export default async function CandidatosPage({ searchParams }: { searchParams: { aba?: string; unidade?: string } }) {
  const user = (await getSessionUser())!;
  const perm = await permissoesDeCandidatos(user);
  if (!perm.ver) return <p className="text-sm text-ink-500">Você não tem acesso aos Candidatos.</p>;

  const { comCnpj, semCnpj } = await unidadesDoUsuario(user);
  const encerrados = searchParams.aba === 'encerrados';
  const unidade = comCnpj.some((u) => u.id === searchParams.unidade) ? searchParams.unidade! : '';
  const { candidatos, falhas } = comCnpj.length > 0 ? await listarCandidatos(user, { unitId: unidade || undefined, encerrados }) : { candidatos: [], falhas: [] };
  const comVoce = candidatos.filter((c) => c.precisaDoGerente).length;
  const link = (aba: string) => { const q = new URLSearchParams({ ...(aba ? { aba } : {}), ...(unidade ? { unidade } : {}) }).toString(); return `/modulos/candidatos${q ? `?${q}` : ''}`; };
  const variasUnidades = comCnpj.length > 1;

  return (
    <div className="space-y-4" data-testid="candidatos">
      <LargeTitle
        title="Candidatos"
        subtitle="Quem está no processo de contratação da sua unidade. A ficha fica no RH: aqui você acompanha e faz a sua parte."
        tabs={[
          { label: 'Em andamento', href: link(''), active: !encerrados },
          { label: 'Encerrados', href: link('encerrados'), active: encerrados },
        ]}
      />

      {variasUnidades && (
        <div className="sgo-filtros -mx-4">
          <UnitSelectNav units={[{ id: '', name: 'Todas as minhas unidades' }, ...comCnpj.map((u) => ({ id: u.id, name: shortUnitName(u.nome) }))]} selected={unidade} paramName="unidade" label="Unidade" />
        </div>
      )}

      {semCnpj.length > 0 && (
        <p className="rounded-card border border-warning bg-warning-bg p-3 text-sm text-ink-900" data-testid="aviso-sem-cnpj">
          Sem CNPJ no cadastro, o RH não tem como localizar os candidatos de: <b>{semCnpj.map(shortUnitName).join(', ')}</b>. O administrador preenche em Configurações → Unidades.
        </p>
      )}
      {falhas.map((f) => (
        <p key={f.unidade} className="rounded-card border border-danger bg-danger-bg p-3 text-sm text-ink-900" data-testid="falha-do-rh">
          <b>{shortUnitName(f.unidade)}:</b> {f.erro}
        </p>
      ))}

      {!encerrados && comVoce > 0 && (
        <p className="rounded-card border border-brand bg-brand-tint p-3 text-sm text-ink-900" data-testid="aviso-com-voce">
          <b>{comVoce} candidato(s)</b> esperando uma ação sua.
        </p>
      )}

      {candidatos.length === 0 && falhas.length === 0 && comCnpj.length > 0 && (
        <p className="sgo-panel sgo-panel--solid p-6 text-center text-sm text-ink-500" data-testid="lista-vazia">
          {encerrados ? 'Nenhum candidato encerrado nos últimos 90 dias.' : 'Nenhum candidato em andamento.'}
        </p>
      )}

      <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {candidatos.map((c) => (
          <li key={c.candidatoId}>
            <Link href={`/modulos/candidatos/${encodeURIComponent(c.candidatoId)}?unidade=${c.unitId}`} data-testid="cartao-do-candidato" data-com-voce={c.precisaDoGerente || undefined}
              className={`sgo-panel sgo-panel--solid block p-4 transition-shadow hover:shadow-sgo-card-hover ${c.precisaDoGerente ? 'border-brand' : ''}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="break-words text-sm font-bold text-ink-900">{c.nome}</p>
                  <p className="break-words text-xs text-ink-500">{[c.cargo, variasUnidades ? shortUnitName(c.unitName) : '', c.vaga?.codigoSgo ?? ''].filter(Boolean).join(' · ') || '—'}</p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-ink-400" aria-hidden />
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {c.precisaDoGerente && <StatusBadge tone="brand">É com você</StatusBadge>}
                <StatusBadge tone={encerrados ? 'neutral' : 'info'}>{c.etapa || c.situacao || '—'}</StatusBadge>
                {encerrados && c.situacao && c.situacao !== c.etapa && <span className="text-xs text-ink-500">{c.situacao}</span>}
              </div>
              <div className="mt-3"><LinhaDeEtapas etapas={c.etapas} compacta /></div>
              {c.motivo && <p className="mt-2 break-words text-xs text-ink-500">Motivo: {c.motivo}</p>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
