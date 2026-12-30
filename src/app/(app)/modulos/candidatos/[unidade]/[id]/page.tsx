import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { getSessionUser } from '@/lib/auth/session';
import { LargeTitle } from '@/components/layout/page-chrome';
import { StatusBadge } from '@/components/ui/ds/status-badge';
import { CandidatoClient } from '@/components/candidatos/candidato-client';
import { getCandidato, permissoesDeCandidatos } from '@/lib/candidatos/rh';
import { iniciaisDoNome, progressoDasEtapas } from '@/lib/candidatos/regras';
import { Iniciais } from '@/components/candidatos/linha-de-etapas';
import { shortUnitName } from '@/lib/unit-name';
import { VagaDoCandidato } from '@/components/candidatos/vaga-do-candidato';
import { vagaDoCandidato } from '@/lib/vagas/candidatos-da-vaga';

export const dynamic = 'force-dynamic';

/**
 * O DETALHE do candidato. A unidade vai no CAMINHO (v1.256.0, nunca em `?x=`): é o id da unidade no SGO, conferido
 * contra o alcance do usuário; candidato de outra unidade = 404 (o RH só
 * entrega o que é do CNPJ que o SERVIDOR mandou).
 */
export default async function CandidatoPage({ params }: { params: { unidade: string; id: string } }) {
  const user = (await getSessionUser())!;
  const perm = await permissoesDeCandidatos(user);
  if (!perm.ver) notFound();
  const r = await getCandidato(user, params.unidade, decodeURIComponent(params.id));
  if (!r.ok && r.erro.status === 404) notFound();

  const voltar = <Link href="/modulos/candidatos" className="inline-flex items-center gap-1 text-sm font-semibold text-brand"><ArrowLeft className="h-4 w-4" /> Vagas e Candidatos</Link>;
  if (!r.ok) {
    return (
      <div className="space-y-4">
        {voltar}
        <p className="rounded-card border border-danger bg-danger-bg p-3 text-sm text-ink-900" data-testid="falha-do-rh">{r.erro.error}</p>
      </div>
    );
  }
  const c = r.candidato;
  const p = progressoDasEtapas(c.etapas);
  /* v1.261.0 — qual vaga ele preenche (do banco; falha não derruba a ficha). */
  const ligacao = await vagaDoCandidato(r.unidade.id, c.candidatoId).catch(() => null);
  return (
    <div className="space-y-4">
      {voltar}
      <LargeTitle title={c.nome} subtitle={[c.cargo, shortUnitName(r.unidade.nome)].filter(Boolean).join(' · ')} />

      {/* ── Cabeçalho: quem é, onde está e quanto falta ── */}
      <section className="sgo-panel sgo-panel--solid relative overflow-hidden p-4 pl-5" data-testid="cabecalho-do-candidato">
        <span aria-hidden className={`absolute inset-y-0 left-0 w-1 ${c.precisaDoGerente ? 'bg-brand' : 'bg-success'}`} />
        <div className="flex flex-wrap items-center gap-3">
          <Iniciais texto={iniciaisDoNome(c.nome)} destaque={c.precisaDoGerente} grande />
          <div className="min-w-[10rem] flex-1">
            <p className="sgo-type-11 font-semibold text-ink-500">{c.etapa ? 'Etapa atual' : 'Situação'}</p>
            <p className="break-words sgo-type-17 font-bold leading-tight text-ink-900">{c.etapa || c.situacao || '—'}</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              {c.precisaDoGerente ? <StatusBadge tone="brand">É com você</StatusBadge> : <StatusBadge tone="neutral">Com o RH</StatusBadge>}
              {c.reprovado && c.etapa && <StatusBadge tone="danger">Reprovado</StatusBadge>}
              {c.vaga?.codigoSgo && <span className="text-xs text-ink-500">Vaga <b className="text-ink-900">{c.vaga.codigoSgo}</b></span>}
            </div>
          </div>
          {p.total > 0 && (
            <div className="w-full sm:w-56" data-testid="progresso-do-candidato">
              <div className="flex items-baseline justify-between text-[11px] text-ink-500"><span>{p.feitas} de {p.total} etapas</span><b className="text-sm text-ink-900">{p.pct}%</b></div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-sunken"><div className="h-full rounded-full bg-success" style={{ width: `${p.pct}%` }} /></div>
            </div>
          )}
        </div>
      </section>

      {!perm.editar && <p className="rounded-card border border-line bg-sunken p-3 text-sm text-ink-900">Seu perfil só consulta os candidatos.</p>}
      {ligacao && <VagaDoCandidato unidadeId={r.unidade.id} candidatoId={c.candidatoId} atual={ligacao.atual} opcoes={ligacao.opcoes} podeEditar={perm.editar} />}
      <CandidatoClient inicial={c} listas={r.listas} unidadeId={r.unidade.id} podeEditar={perm.editar} />
    </div>
  );
}
