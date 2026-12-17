'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Users, UserCheck, Palmtree, CalendarX, FileSignature, Eye, Clock, Building2, History, Search } from 'lucide-react';
import { SgoKpi, SgoKpis } from '@/components/sgo/sgo-kpi';
import { SgoModal } from '@/components/sgo/sgo-modal';
import { ActionMenu, type ActionMenuItem } from '@/components/ui/ds/action-menu';
import { StatusBadge } from '@/components/ui/status-badge';
import { EmployeeScheduleForm, type TipoDeEscala, type Turno, type EscalaAtual } from '@/components/schedule/employee-schedule-form';
import { dataBR, ROTULO_DO_TERMO, TOM_DO_TERMO, type StatusDoTermo } from '@/lib/termos-escala/regras';

export interface ColabDaLista {
  id: string; name: string; jobTitle: string | null; units: string[]; unitIds: string[];
  /** CPF já no formato que o perfil pode ver (cheio ou só o fim). */
  cpf?: string | null;
  emFerias?: boolean;
  /** Termo de horário aguardando assinatura. */
  termo?: { id: string; number: number } | null;
}
export interface InativoDaLista { id: string; name: string; jobTitle: string | null; units: string[]; desde: string | null }
export interface ConfigDaLista { tipo: string | null; folga: string; desde: string; horario: string | null; atual: EscalaAtual }
interface Unidade { id: string; name: string }

interface Historico {
  vigencias: { id: string; unitName: string; tipo: string; folga: string; horario: string | null; de: string; ate: string | null }[];
  termos: { id: string; number: number; status: StatusDoTermo; textoPara: string; valeDe: string; appliedFrom: string | null; createdAt: string }[];
}

const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/**
 * ABA COLABORADORES (v1.253.0) — no formato do SGO dos postos: números no
 * topo, Ativos × Inativos, busca, uma linha por pessoa e as ações na linha
 * (ver perfil, mudar horário, histórico de escala, unidades).
 *
 * "Mudar horário / escala" usa o MESMO formulário de sempre; o que muda é o
 * que acontece ao salvar: quem já tem escala gera um TERMO para assinatura, e
 * o horário atual continua valendo até os dois assinarem.
 */
export function ColaboradoresTab({
  collaborators, inativos = [], configs, unidades, tipos, turnos, podeConfigurar, podeEditarUnidades, termoLigado = false, podeDispensarTermo = false, onEditarUnidades,
}: {
  collaborators: ColabDaLista[]; inativos?: InativoDaLista[]; configs: Record<string, ConfigDaLista>;
  unidades: Unidade[]; tipos: TipoDeEscala[]; turnos: Turno[];
  podeConfigurar: boolean; podeEditarUnidades: boolean;
  /** A assinatura pelo ZapSign está ligada (token + texto do termo). */
  termoLigado?: boolean;
  /** Administrador pode aplicar sem termo (correção de cadastro). */
  podeDispensarTermo?: boolean;
  onEditarUnidades: (c: ColabDaLista) => void;
}) {
  const router = useRouter();
  const [lista, setLista] = useState<'ativos' | 'inativos'>('ativos');
  const [busca, setBusca] = useState('');
  const [aberto, setAberto] = useState<ColabDaLista | null>(null);
  const [semTermo, setSemTermo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [aviso, setAviso] = useState<{ texto: string; termoId?: string } | null>(null);
  const [historico, setHistorico] = useState<{ de: ColabDaLista; dados: Historico | null; erro?: string } | null>(null);

  const termos = collaborators.filter((c) => c.termo).length;
  const semEscala = collaborators.filter((c) => !configs[c.id]).length;
  const emFerias = collaborators.filter((c) => c.emFerias).length;

  const q = semAcento(busca.trim());
  const casa = (c: { name: string; jobTitle: string | null; units: string[]; cpf?: string | null }) =>
    !q || semAcento(`${c.name} ${c.jobTitle ?? ''} ${c.units.join(' ')}`).includes(q) || (c.cpf ?? '').replace(/\D/g, '').includes(q.replace(/\D/g, '') || '§');
  const ativosVisiveis = useMemo(() => collaborators.filter(casa), [collaborators, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const inativosVisiveis = useMemo(() => inativos.filter(casa), [inativos, q]); // eslint-disable-line react-hooks/exhaustive-deps

  function abrirMudanca(c: ColabDaLista) { setAviso(null); setSemTermo(false); setAberto(c); }

  async function abrirHistorico(c: ColabDaLista) {
    setHistorico({ de: c, dados: null });
    try {
      const res = await fetch(`/api/termos-escala/historico?colaborador=${encodeURIComponent(c.id)}`);
      const d = await res.json().catch(() => ({}));
      setHistorico(res.ok ? { de: c, dados: d as Historico } : { de: c, dados: null, erro: d.error ?? 'Falha ao carregar.' });
    } catch { setHistorico({ de: c, dados: null, erro: 'Falha ao carregar.' }); }
  }

  const cfgDoAberto = aberto ? configs[aberto.id] : undefined;
  /* Com a integração ligada, quem JÁ tem escala gera termo (salvo dispensa do Admin). */
  const vaiGerarTermo = Boolean(aberto && termoLigado && cfgDoAberto && !semTermo);

  return (
    <div className="space-y-3" data-testid="aba-colaboradores">
      {termos > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-warning/40 bg-warning-bg p-3" data-testid="aviso-termos-pendentes">
          <p className="min-w-[10rem] flex-1 text-sm text-ink-900"><b>{termos} colaborador{termos > 1 ? 'es' : ''}</b> com termo de mudança de horário esperando assinatura. O horário novo só vale depois de assinado.</p>
          <Link href="/modulos/pessoas/termos" className="sgo-btn sgo-btn--sm sgo-btn--primary">Ver termos</Link>
        </div>
      )}

      <SgoKpis>
        <SgoKpi label="Total" value={collaborators.length + inativos.length} icon={Users} testId="kpi-total" />
        <SgoKpi label="Ativos" value={collaborators.length} icon={UserCheck} tone="green" testId="kpi-ativos" />
        <SgoKpi label="Em férias" value={emFerias} icon={Palmtree} tone="sky" testId="kpi-ferias-hoje" />
        <SgoKpi label="Sem escala" value={semEscala} icon={CalendarX} tone="amber" testId="kpi-sem-escala" />
        <SgoKpi label="Termo aguardando" value={termos} icon={FileSignature} tone="amber" href={termos ? '/modulos/pessoas/termos' : undefined} testId="kpi-termos" />
      </SgoKpis>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1" role="tablist" aria-label="Situação do colaborador">
          {([['ativos', `Ativos (${collaborators.length})`], ['inativos', `Inativos (${inativos.length})`]] as const).map(([v, r]) => (
            <button key={v} type="button" role="tab" aria-selected={lista === v} onClick={() => setLista(v)} className={`sgo-btn sgo-btn--sm ${lista === v ? 'sgo-btn--primary' : ''}`} data-testid={`lista-${v}`}>{r}</button>
          ))}
        </div>
        <label className="relative ml-auto min-w-[12rem] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" aria-hidden />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome, função ou CPF…" aria-label="Buscar colaborador" className="sgo-input w-full pl-9" data-testid="busca-colaborador" />
        </label>
      </div>

      {lista === 'ativos' && (
        <div className="sgo-panel sgo-panel--solid overflow-x-auto">
          {ativosVisiveis.length === 0 ? (
            <p className="p-4 text-sm text-ink-500">{collaborators.length === 0 ? 'Nenhum colaborador.' : 'Ninguém encontrado com essa busca.'}</p>
          ) : (
            <table className="sgo-tbl w-full text-sm" data-testid="tabela-colaboradores">
              <thead><tr><th>Nome</th><th>Função</th><th>CPF</th><th>Status</th><th>Unidade</th><th>Escala</th><th>Ações</th></tr></thead>
              <tbody>
                {ativosVisiveis.map((c) => {
                  const cfg = configs[c.id];
                  const itens: ActionMenuItem[] = [
                    ...(podeConfigurar ? [{ label: 'Mudar horário / escala', icon: <Clock className="h-4 w-4" />, onSelect: () => abrirMudanca(c) }] : []),
                    { label: 'Histórico de escala', icon: <History className="h-4 w-4" />, onSelect: () => { void abrirHistorico(c); } },
                    ...(c.termo ? [{ label: `Ver termo nº ${c.termo.number}`, icon: <FileSignature className="h-4 w-4" />, onSelect: () => router.push(`/modulos/pessoas/termos/${c.termo!.id}`) }] : []),
                  ];
                  return (
                    <tr key={c.id} data-testid="linha-colaborador">
                      <td className="font-semibold text-ink-900">{c.name}</td>
                      <td>{c.jobTitle ?? '—'}</td>
                      <td className="tabular-nums">{c.cpf ?? '—'}</td>
                      <td>
                        <StatusBadge tone={c.emFerias ? 'neutral' : 'success'}>{c.emFerias ? 'Em férias' : 'Ativo'}</StatusBadge>
                        {c.termo && <Link href={`/modulos/pessoas/termos/${c.termo.id}`} className="ml-1" data-testid="selo-termo"><StatusBadge tone="medium">Termo aguardando</StatusBadge></Link>}
                      </td>
                      <td>{c.units.join(', ')}</td>
                      <td className="whitespace-normal">
                        {cfg
                          ? <><span className="font-semibold text-ink-900">{cfg.tipo ?? 'Escala'}</span>{cfg.horario ? ` · ${cfg.horario}` : ''} · {cfg.folga} · desde {cfg.desde}</>
                          : <span className="text-warning">Sem escala cadastrada</span>}
                      </td>
                      <td>
                        <div className="flex items-center gap-1">
                          <Link href={`/modulos/pessoas/colaborador/${c.id}`} title="Ver perfil" aria-label={`Ver perfil de ${c.name}`} className="sgo-btn sgo-btn--icon sgo-btn--ghost" data-testid="ver-perfil"><Eye className="h-4 w-4" /></Link>
                          {podeConfigurar && (
                            <button type="button" title={termoLigado && cfg ? 'Mudar horário / escala (gera o termo para assinatura)' : 'Configurar escala'} aria-label={`Mudar horário de ${c.name}`} onClick={() => abrirMudanca(c)} className="sgo-btn sgo-btn--icon sgo-btn--ghost" data-testid="mudar-horario"><Clock className="h-4 w-4" /></button>
                          )}
                          {podeEditarUnidades && (
                            <button type="button" title="Editar unidades" aria-label={`Editar unidades de ${c.name}`} onClick={() => onEditarUnidades(c)} className="sgo-btn sgo-btn--icon sgo-btn--ghost"><Building2 className="h-4 w-4" /></button>
                          )}
                          <ActionMenu items={itens} label={`Ações de ${c.name}`} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {lista === 'inativos' && (
        <div className="sgo-panel sgo-panel--solid overflow-x-auto">
          {inativosVisiveis.length === 0 ? (
            <p className="p-4 text-sm text-ink-500">Nenhum colaborador inativo{q ? ' com essa busca' : ''}.</p>
          ) : (
            <table className="sgo-tbl w-full text-sm" data-testid="tabela-inativos">
              <thead><tr><th>Nome</th><th>Função</th><th>Status</th><th>Unidade</th><th>Inativo desde</th><th>Ações</th></tr></thead>
              <tbody>
                {inativosVisiveis.map((c) => (
                  <tr key={c.id}>
                    <td className="font-semibold text-ink-900">{c.name}</td>
                    <td>{c.jobTitle ?? '—'}</td>
                    <td><StatusBadge tone="neutral">Inativo</StatusBadge></td>
                    <td>{c.units.join(', ') || '—'}</td>
                    <td className="tabular-nums">{c.desde ? dataBR(c.desde) : '—'}</td>
                    <td><Link href={`/modulos/pessoas/colaborador/${c.id}`} title="Ver perfil" aria-label={`Ver perfil de ${c.name}`} className="sgo-btn sgo-btn--icon sgo-btn--ghost"><Eye className="h-4 w-4" /></Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {aberto && (
        <SgoModal
          open onClose={() => setAberto(null)} icon={<Clock className="h-4 w-4" />} tone="brand" size="sm"
          title={`${cfgDoAberto ? 'Mudar horário / escala' : 'Configurar escala'} — ${aberto.name}`}
          subtitle={vaiGerarTermo ? 'Gera o termo aditivo. O horário NÃO muda agora: só depois que o colaborador e o gestor assinarem.' : 'Configuração de escala do colaborador'}
        >
          <div className="mb-3 rounded-lg border border-line bg-canvas p-3 text-sm" data-testid="horario-atual">
            <p className="sgo-type-11 font-semibold text-ink-500">HORÁRIO ATUAL</p>
            <p className="text-ink-900">{cfgDoAberto ? <>{cfgDoAberto.tipo ?? 'Escala'}{cfgDoAberto.horario ? ` · ${cfgDoAberto.horario}` : ''} · {cfgDoAberto.folga} · desde {cfgDoAberto.desde}</> : 'Sem escala cadastrada — o primeiro cadastro entra direto, sem termo.'}</p>
          </div>
          {aberto.termo && (
            <p className="mb-3 rounded-lg border border-warning/40 bg-warning-bg p-2 text-sm text-ink-900">
              Já existe o <Link href={`/modulos/pessoas/termos/${aberto.termo.id}`} className="font-semibold underline">termo nº {aberto.termo.number}</Link> aguardando assinatura. Acompanhe ou cancele esse termo antes de pedir outra mudança.
            </p>
          )}
          {vaiGerarTermo && (
            <p className="mb-3 rounded-lg border border-warning/40 bg-warning-bg p-2 text-sm text-ink-900" data-testid="aviso-termo">
              O horário atual <b>continua valendo</b>. O novo só passa a valer quando o colaborador e o gestor assinarem o termo.
            </p>
          )}
          {termoLigado && cfgDoAberto && podeDispensarTermo && (
            <label className="mb-3 flex items-start gap-2 text-sm text-ink-900">
              <input type="checkbox" className="mt-1" checked={semTermo} onChange={(e) => setSemTermo(e.target.checked)} data-testid="aplicar-sem-termo" />
              <span>Aplicar sem termo (só para corrigir um cadastro errado — fica registrado na Auditoria).</span>
            </label>
          )}
          <EmployeeScheduleForm
            unitId={aberto.unitIds[0] ?? ''}
            unidades={unidades.filter((u) => aberto.unitIds.includes(u.id))}
            pessoaFixa={{ id: aberto.id, name: aberto.name }}
            /* Com o termo ligado, a mudança é sempre "daqui para a frente": a folha abre em hoje,
               e não na vigência antiga (que faria parecer uma correção do que já vale). */
            atual={cfgDoAberto ? (termoLigado && !semTermo ? { ...cfgDoAberto.atual, startDate: null } : cfgDoAberto.atual) : null}
            pessoas={[{ id: aberto.id, name: aberto.name }]}
            tipos={tipos}
            turnos={turnos}
            busy={busy}
            rotuloSalvar={vaiGerarTermo ? 'Gerar termo para assinatura' : undefined}
            post={async (p) => {
              setBusy(true); setAviso(null);
              try {
                const r = await fetch('/api/schedule', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...p, semTermo }) });
                const d = await r.json().catch(() => ({}));
                if (!r.ok) { setAviso({ texto: d.error ?? 'Falha ao salvar.', termoId: d.termoId ?? undefined }); return false; }
                setAberto(null);
                /* Com termo, a pessoa vai direto para a tela do QR e dos links de assinatura. */
                if (d.termo?.id) router.push(`/modulos/pessoas/termos/${d.termo.id}`); else router.refresh();
                return true;
              } finally { setBusy(false); }
            }}
          />
          {aviso && (
            <p className="mt-2 text-sm font-medium text-danger" role="alert" data-testid="erro-da-mudanca">
              {aviso.texto} {aviso.termoId && <Link href={`/modulos/pessoas/termos/${aviso.termoId}`} className="underline">Abrir o termo</Link>}
            </p>
          )}
        </SgoModal>
      )}

      {historico && (
        <SgoModal open onClose={() => setHistorico(null)} title="Histórico de escala" subtitle={`${historico.de.name} — vigências e termos de mudança de horário`} icon={<History className="h-4 w-4" />} size="md">
          {!historico.dados && !historico.erro && <p className="text-sm text-ink-500">Carregando…</p>}
          {historico.erro && <p className="text-sm text-danger">{historico.erro}</p>}
          {historico.dados && (
            <div className="space-y-4" data-testid="historico-de-escala">
              <div>
                <p className="mb-1 sgo-type-11 font-semibold text-ink-500">VIGÊNCIAS</p>
                {historico.dados.vigencias.length === 0 ? <p className="text-sm text-ink-500">Nenhum histórico de escala registrado.</p> : (
                  <ul className="space-y-1">
                    {historico.dados.vigencias.map((v) => (
                      <li key={v.id} className="rounded-lg border border-line p-2 text-sm">
                        <span className="font-semibold text-ink-900">{v.tipo}</span>{v.horario ? ` · ${v.horario}` : ''} · {v.folga}
                        <span className="block text-xs text-ink-500">{v.unitName} · de {dataBR(v.de)} {v.ate ? `até ${dataBR(v.ate)}` : '— vigente'}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {historico.dados.termos.length > 0 && (
                <div>
                  <p className="mb-1 sgo-type-11 font-semibold text-ink-500">TERMOS DE MUDANÇA DE HORÁRIO</p>
                  <ul className="space-y-1">
                    {historico.dados.termos.map((t) => (
                      <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line p-2 text-sm">
                        <span className="min-w-[10rem] flex-1">
                          <Link href={`/modulos/pessoas/termos/${t.id}`} className="font-semibold text-brand hover:underline">Termo nº {t.number}</Link> · {t.textoPara}
                          <span className="block text-xs text-ink-500">a partir de {dataBR(t.appliedFrom ?? t.valeDe)}</span>
                        </span>
                        <StatusBadge tone={TOM_DO_TERMO[t.status]}>{ROTULO_DO_TERMO[t.status]}</StatusBadge>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </SgoModal>
      )}
    </div>
  );
}
