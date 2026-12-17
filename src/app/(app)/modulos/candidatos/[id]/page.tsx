import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { getSessionUser } from '@/lib/auth/session';
import { LargeTitle } from '@/components/layout/page-chrome';
import { StatusBadge } from '@/components/ui/ds/status-badge';
import { CandidatoClient } from '@/components/candidatos/candidato-client';
import { getCandidato, permissoesDeCandidatos } from '@/lib/candidatos/rh';
import { shortUnitName } from '@/lib/unit-name';

export const dynamic = 'force-dynamic';

/**
 * O DETALHE do candidato. `?unidade=` é o id da unidade no SGO e é conferido
 * contra o alcance do usuário; candidato de outra unidade = 404 (o RH só
 * entrega o que é do CNPJ que o SERVIDOR mandou).
 */
export default async function CandidatoPage({ params, searchParams }: { params: { id: string }; searchParams: { unidade?: string } }) {
  const user = (await getSessionUser())!;
  const perm = await permissoesDeCandidatos(user);
  if (!perm.ver) notFound();
  const r = await getCandidato(user, searchParams.unidade ?? '', decodeURIComponent(params.id));
  if (!r.ok && r.erro.status === 404) notFound();

  const voltar = <Link href="/modulos/candidatos" className="inline-flex items-center gap-1 text-sm font-semibold text-brand"><ArrowLeft className="h-4 w-4" /> Candidatos</Link>;
  if (!r.ok) {
    return (
      <div className="space-y-4">
        {voltar}
        <p className="rounded-card border border-danger bg-danger-bg p-3 text-sm text-ink-900" data-testid="falha-do-rh">{r.erro.error}</p>
      </div>
    );
  }
  const c = r.candidato;
  return (
    <div className="space-y-4">
      {voltar}
      <LargeTitle
        title={c.nome}
        subtitle={<span className="flex flex-wrap items-center gap-2">
          {c.precisaDoGerente && <StatusBadge tone="brand">É com você</StatusBadge>}
          <StatusBadge tone="info">{c.etapa || c.situacao || '—'}</StatusBadge>
          <span>{[c.cargo, shortUnitName(r.unidade.nome)].filter(Boolean).join(' · ')}</span>
          {c.vaga?.codigoSgo && <span>Vaga <b>{c.vaga.codigoSgo}</b></span>}
        </span>}
      />
      {!perm.editar && <p className="rounded-card border border-line bg-sunken p-3 text-sm text-ink-900">Seu perfil só consulta os candidatos.</p>}
      <CandidatoClient inicial={c} listas={r.listas} unidadeId={r.unidade.id} podeEditar={perm.editar} />
    </div>
  );
}
