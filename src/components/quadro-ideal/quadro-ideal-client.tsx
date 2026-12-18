'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Briefcase, CircleGauge, Hand, Pencil, Shuffle, SlidersHorizontal, Target, UserCheck, UserPlus, Users } from 'lucide-react';
import { SgoDrawer } from '@/components/sgo/sgo-drawer';
import { SgoModal } from '@/components/sgo/sgo-modal';
import { SgoKpi, SgoKpis } from '@/components/sgo/sgo-kpi';
import { Select } from '@/components/ui/ds/select';
import { Input } from '@/components/ui/input';
import {
  comSinal, FUNCOES, ROTULO_DO_STATUS, rotuloDaAlocacao, rotuloDaFuncao,
  type Alocacao, type CartaoDaUnidade, type Funcao, type LinhaDaFuncao, type PessoaDoQuadro, type QuadroDaUnidade, type StatusDoQuadro, type TelaDoQuadro,
} from '@/lib/quadro-ideal/regras';

/* Verde = completo · vermelho = déficit · amarelo = excedente · cinza = não parametrizada. */
const COR: Record<StatusDoQuadro, { faixa: string; texto: string; selo: string; barra: string }> = {
  COMPLETO: { faixa: 'bg-success', texto: 'text-success', selo: 'sgo-tag sgo-tag--green', barra: 'bg-success' },
  DEFICIT: { faixa: 'bg-danger', texto: 'text-danger', selo: 'sgo-tag sgo-tag--red', barra: 'bg-danger' },
  EXCEDENTE: { faixa: 'bg-warning', texto: 'text-warning', selo: 'sgo-tag sgo-tag--amber', barra: 'bg-warning' },
  SEM_PARAMETRO: { faixa: 'bg-line-strong', texto: 'text-ink-500', selo: 'sgo-tag sgo-tag--gray', barra: 'bg-line-strong' },
};
type Filtro = 'TODAS' | StatusDoQuadro;
const pctBR = (n: number | null) => (n === null ? '—' : `${String(n).replace('.', ',')}%`);
const dataBR = (iso: string) => iso.split('-').reverse().join('/');
const iniciais = (nome: string) => { const p = nome.trim().split(/\s+/); return ((p[0]?.[0] ?? '') + (p.length > 1 ? p[p.length - 1]?.[0] ?? '' : '')).toUpperCase() || '?'; };
const SEGUIR_O_CARGO = 'CARGO';

/**
 * QUADRO IDEAL DE FUNCIONÁRIOS — todas as unidades de uma vez: indicadores da
 * rede, o limite de vagas e um cartão por unidade (ideal × atual × vagas). O
 * clique abre o detalhe por função, com as PESSOAS — e, para quem pode, a
 * alocação à mão de quem tem na carteira um cargo diferente da função real
 * (v1.255.0). Tudo já vem calculado do servidor; aqui só se filtra e se abre.
 */
export function QuadroIdealClient({ tela }: { tela: TelaDoQuadro }) {
  const router = useRouter();
  const [filtro, setFiltro] = useState<Filtro>('TODAS');
  const [aberta, setAberta] = useState<string | null>(null);
  const [editando, setEditando] = useState(false);
  const [limiteAberto, setLimiteAberto] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const { rede, limite, cartoes, remanejamentos } = tela;
  const visiveis = useMemo(() => (filtro === 'TODAS' ? cartoes : cartoes.filter((c) => c.status === filtro)), [cartoes, filtro]);
  const cartao = cartoes.find((c) => c.unitId === aberta) ?? null;
  const ativosNaRede = useMemo(() => cartoes.reduce((s, c) => s + c.atual + c.foraDoQuadro.length + c.lideranca.length, 0), [cartoes]);
  const nadaParametrizado = rede.parametrizadas === 0;

  async function enviar(corpo: Record<string, unknown>): Promise<Record<string, unknown> | null> {
    setOcupado(true); setErro(null);
    try {
      const res = await fetch('/api/quadro-ideal', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
      const j = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) { setErro(String(j.error ?? 'Não foi possível salvar.')); return null; }
      router.refresh();
      return j;
    } catch {
      setErro('Sem conexão. Tente de novo.');
      return null;
    } finally {
      setOcupado(false);
    }
  }

  const usoPct = limite.limite > 0 ? Math.min(100, (limite.usadas / limite.limite) * 100) : limite.usadas > 0 ? 100 : 0;
  const andPct = limite.limite > 0 ? Math.min(100, (limite.emAndamento / limite.limite) * 100) : 0;
  const tomDaDiferenca = nadaParametrizado ? 'gray' as const : rede.diferenca < 0 ? 'red' as const : rede.diferenca > 0 ? 'amber' as const : 'green' as const;

  return (
    <div className="space-y-4" data-testid="quadro-ideal">
      {/* Primeiro passo: sem quadro nenhum, a tela inteira fica em traços — o convite vem antes dos números. */}
      {tela.podeAlterar && tela.daBase.length > 0 && (
        <section className={`sgo-panel sgo-panel--solid relative overflow-hidden p-4 pl-5 ${nadaParametrizado ? 'border-brand' : ''}`} data-testid="aviso-da-base">
          <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-brand" />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-[12rem] flex-1">
              <h2 className="text-sm font-bold text-ink-900">{nadaParametrizado ? 'Comece definindo o quadro ideal' : `${tela.daBase.length} unidade(s) ainda sem quadro ideal`}</h2>
              <p className="mt-1 text-xs text-ink-700">
                A planilha de escalas de dezembro/2026 já tem o quadro de: {tela.daBase.map((b) => `${b.nome} (${b.total})`).join(' · ')}. Carregar preenche só quem está sem quadro; depois você ajusta unidade por unidade.
              </p>
            </div>
            <button type="button" className="sgo-btn sgo-btn--primary" disabled={ocupado} data-testid="carregar-base"
              onClick={async () => { const r = await enviar({ acao: 'base' }); if (r) setAviso(`${String(r.alteradas ?? 0)} unidade(s) preenchida(s) com a base da planilha.`); }}>
              Carregar a base da planilha
            </button>
          </div>
        </section>
      )}
      {aviso && <p className="text-xs font-semibold text-success" role="status">{aviso}</p>}
      {erro && !aberta && !limiteAberto && <p className="text-xs font-semibold text-danger" role="alert">{erro}</p>}

      {/* Indicadores da rede + limite de vagas */}
      <div className="grid gap-3 xl:grid-cols-3">
        <section data-testid="consolidado-da-rede" className="min-w-0 xl:col-span-2">
          <SgoKpis flush className="!grid-cols-2 md:!grid-cols-3">
            <SgoKpi label="Quadro ideal" value={nadaParametrizado ? '—' : rede.ideal} icon={Target} tone="blue" meta={`${rede.parametrizadas} de ${rede.unidades} unidade(s) com quadro`} />
            <SgoKpi label="Quadro atual" value={nadaParametrizado ? ativosNaRede : rede.atual} icon={Users} tone="sky" meta={nadaParametrizado ? 'ativos no RH' : 'ativos no RH, nas unidades com quadro'} />
            <SgoKpi label={rede.diferenca < 0 ? 'Déficit' : rede.diferenca > 0 ? 'Excedente' : 'Diferença'} value={nadaParametrizado ? '—' : comSinal(rede.diferenca)} icon={UserCheck} tone={tomDaDiferenca} meta={rede.faltam || rede.sobram ? `faltam ${rede.faltam} · sobram ${rede.sobram}` : nadaParametrizado ? 'sem quadro para comparar' : 'quadro fechado'} />
            <SgoKpi label="Ocupação" value={pctBR(rede.ocupacaoPct)} icon={CircleGauge} tone={tomDaDiferenca} meta="atual ÷ ideal" />
            <SgoKpi label="Vagas em andamento" value={rede.emAndamento} icon={Briefcase} tone="violet" meta="em Solicitação de Vagas" href="/modulos/vagas" />
            <SgoKpi label="Unidades em déficit" value={nadaParametrizado ? '—' : rede.deficit} icon={Hand} tone={rede.deficit > 0 ? 'red' : 'green'} meta={nadaParametrizado ? 'sem quadro para comparar' : `${rede.excedente} com excedente · ${rede.completas} completa(s)`} />
          </SgoKpis>
        </section>

        <section className="sgo-panel sgo-panel--solid p-4" data-testid="limite-de-vagas">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="sgo-type-13 font-bold text-ink-900">Limite de vagas da rede</h2>
              <p className="text-xs text-ink-500">Ciclo desde {dataBR(limite.cicloInicio)}</p>
            </div>
            {tela.podeAlterar && (
              <button type="button" className="sgo-btn sgo-btn--sm" onClick={() => { setErro(null); setLimiteAberto(true); }} data-testid="alterar-limite"><SlidersHorizontal className="h-3.5 w-3.5" /> Alterar</button>
            )}
          </div>
          <p className="mt-2 flex items-baseline gap-2">
            <span className={`sgo-type-28 font-bold tabular-nums ${limite.estourado ? 'text-danger' : limite.saldo === 0 ? 'text-warning' : 'text-ink-900'}`} data-testid="saldo-do-limite">{limite.saldo}</span>
            <span className="text-xs text-ink-700">disponíveis de <b className="text-ink-900">{limite.limite}</b> autorizadas</span>
          </p>
          <div className="mt-2 flex h-2 overflow-hidden rounded-pill bg-sunken" aria-hidden="true">
            <div className="h-full bg-brand" style={{ width: `${andPct}%` }} />
            <div className="h-full bg-success" style={{ width: `${Math.max(0, usoPct - andPct)}%` }} />
          </div>
          <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-700">
            <span><i className="mr-1 inline-block h-2 w-2 rounded-pill bg-brand" />{limite.emAndamento} em andamento</span>
            <span><i className="mr-1 inline-block h-2 w-2 rounded-pill bg-success" />{limite.contratadas} contratada(s) no ciclo</span>
          </p>
          {limite.estourado && <p className="mt-1 text-xs font-semibold text-danger">Limite ultrapassado em {limite.usadas - limite.limite} vaga(s).</p>}
        </section>
      </div>

      {/* Filtro por situação — no celular rola de lado dentro da faixa */}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Filtrar por situação">
        {([['TODAS', 'Todas', rede.unidades], ['DEFICIT', 'Déficit', rede.deficit], ['EXCEDENTE', 'Excedente', rede.excedente], ['COMPLETO', 'Completo', rede.completas], ['SEM_PARAMETRO', 'Sem quadro', rede.semParametro]] as [Filtro, string, number][]).map(([f, rotulo, n]) => (
          <button key={f} type="button" aria-pressed={filtro === f} onClick={() => setFiltro(f)} data-testid={`filtro-${f}`}
            className={`inline-flex min-h-[2.5rem] shrink-0 items-center gap-2 whitespace-nowrap rounded-pill border px-4 text-xs font-semibold outline-none transition-colors focus-visible:shadow-sgo-focus ${filtro === f ? 'border-brand bg-brand text-on-brand' : 'border-line bg-surface text-ink-700 hover:border-brand'}`}>
            {f !== 'TODAS' && filtro !== f && <i className={`h-2 w-2 rounded-pill ${COR[f].faixa}`} aria-hidden="true" />}
            {rotulo} <span className="tabular-nums opacity-80">{n}</span>
          </button>
        ))}
      </div>

      {/* Um cartão por unidade */}
      {visiveis.length === 0 ? (
        <p className="sgo-panel sgo-panel--solid p-6 text-center text-sm text-ink-500">Nenhuma unidade nesta situação.</p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4" data-testid="cartoes-das-unidades">
          {visiveis.map((c) => <li key={c.unitId}><Cartao c={c} onAbrir={() => { setErro(null); setEditando(false); setAberta(c.unitId); }} /></li>)}
        </ul>
      )}

      {/* Remanejamento */}
      {remanejamentos.length > 0 && (
        <section className="sgo-panel sgo-panel--solid p-4" data-testid="remanejamentos">
          <h2 className="flex items-center gap-2 text-sm font-bold text-ink-900"><Shuffle className="h-4 w-4 text-brand" /> Oportunidades de remanejamento</h2>
          <p className="text-xs text-ink-500">Onde sobra gente de uma função e falta a mesma função em outra unidade. É sugestão: nada é movido, e a distância entre as unidades não entra na conta.</p>
          <ul className="mt-3 grid gap-2 md:grid-cols-2">
            {remanejamentos.map((r, i) => (
              <li key={i} className="flex flex-wrap items-center gap-2 rounded-card bg-sunken px-3 py-2 text-xs text-ink-900" data-testid="remanejamento">
                <span className="sgo-tag sgo-tag--blue">{r.quantidade}× {r.label}</span>
                <b>{r.de}</b><ArrowRight className="h-3.5 w-3.5 text-ink-400" aria-label="para" /><b>{r.para}</b>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="text-xs text-ink-500">
        Quadro atual = colaboradores ativos sincronizados do RH. Cada pessoa conta na função do CARGO do RH — ou na função em que foi alocada à mão, quando o cargo da carteira não é a função real. Colaborador ligado a duas unidades conta nas duas.
      </p>

      {/* Detalhe da unidade */}
      <SgoDrawer
        open={Boolean(cartao)} onClose={() => setAberta(null)} size="lg" data-testid="detalhe-da-unidade"
        icon={<Users className="h-5 w-5" />} tone={cartao?.status === 'DEFICIT' ? 'red' : cartao?.status === 'EXCEDENTE' ? 'amber' : cartao?.status === 'COMPLETO' ? 'green' : 'blue'}
        title={cartao?.nome ?? ''}
        subtitle={cartao ? (cartao.status === 'SEM_PARAMETRO' ? 'Quadro ideal ainda não parametrizado' : `${cartao.atual} de ${cartao.ideal} · ${ROTULO_DO_STATUS[cartao.status]}${cartao.diferenca ? ` (${comSinal(cartao.diferenca)})` : ''}`) : ''}
        footer={cartao && (
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            {tela.podeAlterar && !editando
              ? <button type="button" className="sgo-btn" onClick={() => { setErro(null); setEditando(true); }} data-testid="editar-quadro"><Pencil className="h-4 w-4" /> {cartao.status === 'SEM_PARAMETRO' ? 'Definir quadro ideal' : 'Alterar quadro ideal'}</button>
              : <span />}
            <Link href={`/modulos/vagas/nova?unidade=${cartao.unitId}`} className="sgo-btn sgo-btn--primary" data-testid="solicitar-vaga"><UserPlus className="h-4 w-4" /> Solicitar vaga</Link>
          </div>
        )}
      >
        {cartao && (editando
          ? <EditorDoQuadro
              inicial={tela.quadros[cartao.unitId] ?? {}} ocupado={ocupado} erro={erro}
              onCancelar={() => setEditando(false)}
              onSalvar={async (quadro) => { const r = await enviar({ acao: 'quadro', unitId: cartao.unitId, quadro }); if (r) setEditando(false); }}
            />
          : <DetalheDaUnidade
              c={cartao} saldo={limite.saldo} podeAlocar={tela.podeAlocar} ocupado={ocupado} erro={erro}
              onAlocar={(collaboratorId, funcao) => { void enviar({ acao: 'alocar', unitId: cartao.unitId, collaboratorId, funcao }); }}
            />)}
      </SgoDrawer>

      {/* Limite e ciclo */}
      {limiteAberto && (
        <EditorDoLimite
          limite={limite.limite} cicloInicio={limite.cicloInicio} ocupado={ocupado} erro={erro}
          onFechar={() => setLimiteAberto(false)}
          onSalvar={async (l, c) => { const r = await enviar({ acao: 'limite', limite: l, cicloInicio: c }); if (r) setLimiteAberto(false); }}
        />
      )}
    </div>
  );
}

function Cartao({ c, onAbrir }: { c: CartaoDaUnidade; onAbrir: () => void }) {
  const cor = COR[c.status];
  const sem = c.status === 'SEM_PARAMETRO';
  const ativos = c.atual + c.foraDoQuadro.length + c.lideranca.length;
  /* O que chama a atenção primeiro: onde falta (ou sobra) gente; sem quadro, as funções com mais gente. */
  const destaques = sem
    ? [...c.funcoes].sort((a, b) => b.atual - a.atual).slice(0, 4).map((l) => ({ k: l.funcao, texto: `${l.label} ${l.atual}`, classe: 'sgo-tag sgo-tag--gray' }))
    : [...c.funcoes].filter((l) => l.diferenca !== 0).sort((a, b) => a.diferenca - b.diferenca).slice(0, 4).map((l) => ({ k: l.funcao, texto: `${l.label} ${comSinal(l.diferenca)}`, classe: l.diferenca < 0 ? 'sgo-tag sgo-tag--red' : 'sgo-tag sgo-tag--amber' }));
  return (
    <button
      type="button" onClick={onAbrir} data-testid="cartao-da-unidade" data-status={c.status}
      className="sgo-panel sgo-panel--solid relative flex h-full w-full flex-col overflow-hidden p-4 pl-5 text-left outline-none transition-shadow hover:shadow-sgo-card-hover focus-visible:shadow-sgo-focus"
    >
      <span className={`absolute inset-y-0 left-0 w-1 ${cor.faixa}`} aria-hidden="true" />
      <span className="flex items-start justify-between gap-2">
        <span className="min-w-0 break-words text-sm font-bold leading-tight text-ink-900">{c.nome}</span>
        <span className={`${cor.selo} shrink-0`}>{sem ? 'Sem quadro' : ROTULO_DO_STATUS[c.status]}</span>
      </span>

      <span className="mt-3 flex items-end gap-2">
        <span className={`sgo-type-24 font-bold tabular-nums leading-none ${sem ? 'text-ink-900' : cor.texto}`}>{sem ? ativos : c.atual}</span>
        <span className="text-xs text-ink-500">{sem ? 'ativo(s) no RH' : <>de <b className="tabular-nums text-ink-900">{c.ideal}</b> no quadro ideal</>}</span>
        {!sem && c.diferenca !== 0 && <span className={`ml-auto text-sm font-bold tabular-nums ${cor.texto}`}>{comSinal(c.diferenca)}</span>}
      </span>
      {!sem && (
        <span className="mt-2 block h-2 overflow-hidden rounded-pill bg-sunken" aria-hidden="true">
          <span className={`block h-full rounded-pill ${cor.barra}`} style={{ width: `${Math.min(100, c.ocupacaoPct ?? 0)}%` }} />
        </span>
      )}

      {destaques.length > 0 && (
        <span className="mt-3 flex flex-wrap gap-1" data-testid="destaques-da-unidade">
          {destaques.map((d) => <span key={d.k} className={d.classe}>{d.texto}</span>)}
        </span>
      )}

      <span className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-3 text-xs text-ink-500" style={{ marginTop: 'auto' }}>
        {!sem && <span><b className="tabular-nums text-ink-900">{pctBR(c.ocupacaoPct)}</b> ocupação</span>}
        <span title="Vagas em andamento"><b className={`tabular-nums ${c.emAndamento > 0 ? 'text-ink-900' : ''}`}>{c.emAndamento}</b> vaga(s)</span>
        {!sem && <span title="Vagas disponíveis para solicitação"><b className={`tabular-nums ${c.disponiveis > 0 ? 'text-danger' : ''}`}>{c.disponiveis}</b> a pedir</span>}
        {c.lideranca.length > 0 && <span><b className="tabular-nums text-ink-900">{c.lideranca.length}</b> liderança</span>}
        {c.alocadasAMao > 0 && <span className="inline-flex items-center gap-1" data-testid="selo-alocadas"><Hand className="h-3 w-3" aria-hidden /> {c.alocadasAMao} alocada(s) à mão</span>}
      </span>
      {c.desequilibrio && <span className="mt-2 text-xs text-ink-500">Desbalanceado entre funções</span>}
    </button>
  );
}

interface DetalheProps {
  c: CartaoDaUnidade;
  saldo: number;
  podeAlocar?: boolean;
  ocupado?: boolean;
  erro?: string | null;
  onAlocar?: (collaboratorId: string, funcao: Alocacao | null) => void;
}

/** O miolo do detalhe (exportado: o drawer é portal e não aparece no render de servidor dos testes). */
export function DetalheDaUnidade({ c, saldo, podeAlocar = false, ocupado = false, erro = null, onAlocar }: DetalheProps) {
  const sem = c.status === 'SEM_PARAMETRO';
  const aloca = podeAlocar && onAlocar ? onAlocar : null;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6" data-testid="numeros-da-unidade">
        <Caixa rotulo="Ideal" valor={sem ? '—' : c.ideal} />
        <Caixa rotulo="Atual (RH)" valor={c.atual} />
        <Caixa rotulo={c.diferenca < 0 ? 'Déficit' : c.diferenca > 0 ? 'Excedente' : 'Diferença'} valor={sem ? '—' : comSinal(c.diferenca)} cor={sem ? undefined : COR[c.status].texto} />
        <Caixa rotulo="Ocupação" valor={pctBR(c.ocupacaoPct)} />
        <Caixa rotulo="Vagas" valor={c.emAndamento} />
        <Caixa rotulo="A pedir" valor={sem ? '—' : c.disponiveis} />
      </div>
      {sem && <p className="rounded-card bg-sunken px-3 py-2 text-xs text-ink-900">Esta unidade ainda não tem quadro ideal: abaixo está só quem trabalha nela hoje, por função. A administração define o quadro em <b>Definir quadro ideal</b>.</p>}
      {!sem && c.aPedir > c.disponiveis && (
        <p className="rounded-card bg-warning-bg px-3 py-2 text-xs text-ink-900">Faltam <b>{c.aPedir}</b> pessoa(s) por pedir, mas o limite da rede só tem <b>{saldo}</b> vaga(s) disponível(is).</p>
      )}
      {c.codigosEmAndamento.length > 0 && (
        <p className="text-xs text-ink-700"><Briefcase className="mr-1 inline h-3.5 w-3.5 text-ink-400" />Vagas em andamento: <Link href="/modulos/vagas" className="font-semibold text-brand">{c.codigosEmAndamento.join(' · ')}</Link>{c.vagasSemFuncao > 0 && ` · ${c.vagasSemFuncao} com cargo fora das funções do quadro`}</p>
      )}
      {aloca && <p className="flex items-start gap-2 rounded-card border border-line bg-surface px-3 py-2 text-xs text-ink-700" data-testid="dica-de-alocacao"><Hand className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" aria-hidden /><span>A função da carteira não é a função real? Toque em <b className="text-ink-900">Alocar</b> ao lado da pessoa e escolha onde ela conta. O cargo no RH não muda.</span></p>}
      {erro && <p className="text-xs font-semibold text-danger" role="alert">{erro}</p>}

      <div data-testid="detalhe-por-funcao">
        <h3 className="mb-2 text-sm font-bold text-ink-900">Por função</h3>
        {c.funcoes.length === 0 ? <p className="text-xs text-ink-500">Nenhum colaborador ativo nas funções do quadro.</p> : (
          <ul className="space-y-2">
            {c.funcoes.map((l) => <LinhaFuncao key={l.funcao} l={l} aloca={aloca} ocupado={ocupado} />)}
          </ul>
        )}
      </div>

      {c.lideranca.length > 0 && (
        <details className="rounded-card border border-line bg-surface" data-testid="lideranca-da-unidade" open>
          <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 px-3 py-3 outline-none focus-visible:shadow-sgo-focus">
            <span className="flex-1 text-sm font-semibold text-ink-900">Liderança <span className="font-normal text-ink-500">· gerentes e encarregados</span></span>
            <span className="sgo-tag sgo-tag--violet">{c.lideranca.length} · não entram no total</span>
          </summary>
          <div className="border-t border-line px-3 py-2">
            <p className="mb-2 text-xs text-ink-500">O quadro desta unidade não prevê Liderança, então eles não somam no ideal × atual. Quem na prática faz outra função pode ser alocado nela; para a liderança contar, a administração informa o ideal de Liderança no quadro.</p>
            <Pessoas pessoas={c.lideranca} aloca={aloca} ocupado={ocupado} naFuncao="LIDERANCA" />
          </div>
        </details>
      )}

      {c.foraDoQuadro.length > 0 && (
        <details className="rounded-card border border-line bg-surface" data-testid="fora-do-quadro">
          <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 px-3 py-3 outline-none focus-visible:shadow-sgo-focus">
            <span className="flex-1 text-sm font-semibold text-ink-900">Fora do quadro <span className="font-normal text-ink-500">· cargo sem função do quadro</span></span>
            <span className="sgo-tag sgo-tag--gray">{c.foraDoQuadro.length} · não entram na conta</span>
          </summary>
          <div className="border-t border-line px-3 py-2"><Pessoas pessoas={c.foraDoQuadro} aloca={aloca} ocupado={ocupado} naFuncao={null} /></div>
        </details>
      )}
    </div>
  );
}

type Aloca = ((collaboratorId: string, funcao: Alocacao | null) => void) | null;

function LinhaFuncao({ l, aloca, ocupado }: { l: LinhaDaFuncao; aloca: Aloca; ocupado: boolean }) {
  const tom = l.ideal === 0 ? 'text-ink-500' : l.diferenca < 0 ? 'text-danger' : l.diferenca > 0 ? 'text-warning' : 'text-success';
  const barra = l.ideal === 0 ? 'bg-line-strong' : l.diferenca < 0 ? 'bg-danger' : l.diferenca > 0 ? 'bg-warning' : 'bg-success';
  const largura = l.ideal > 0 ? Math.min(100, (l.atual / l.ideal) * 100) : l.atual > 0 ? 100 : 0;
  return (
    <li className="rounded-card border border-line bg-surface" data-testid="linha-da-funcao" data-funcao={l.funcao}>
      <details>
        <summary className="cursor-pointer list-none px-3 py-3 outline-none focus-visible:shadow-sgo-focus">
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="min-w-[7rem] flex-1 text-sm font-semibold text-ink-900">{l.label}</span>
            <span className="text-xs tabular-nums text-ink-700"><b className="text-sm text-ink-900">{l.atual}</b> / {l.ideal || '—'}</span>
            <span className={`w-8 text-right text-xs font-bold tabular-nums ${tom}`}>{l.ideal ? comSinal(l.diferenca) : '—'}</span>
          </span>
          <span className="mt-2 block h-1.5 overflow-hidden rounded-pill bg-sunken" aria-hidden="true"><span className={`block h-full rounded-pill ${barra}`} style={{ width: `${largura}%` }} /></span>
          {(l.emAndamento > 0 || l.aPedir > 0) && (
            <span className="mt-2 flex flex-wrap gap-1">
              {l.emAndamento > 0 && <span className="sgo-tag sgo-tag--blue">{l.emAndamento} em andamento</span>}
              {l.aPedir > 0 && <span className="sgo-tag sgo-tag--red">faltam {l.aPedir}</span>}
            </span>
          )}
        </summary>
        <div className="border-t border-line px-3 py-2">
          {l.pessoas.length === 0 ? <p className="text-xs text-ink-500">Ninguém ativo nesta função.</p> : <Pessoas pessoas={l.pessoas} aloca={aloca} ocupado={ocupado} naFuncao={l.funcao} />}
        </div>
      </details>
    </li>
  );
}

function Pessoas({ pessoas, aloca, ocupado, naFuncao }: { pessoas: PessoaDoQuadro[]; aloca: Aloca; ocupado: boolean; naFuncao: Funcao | null }) {
  return (
    <ul className="divide-y divide-line">
      {pessoas.map((p) => <Pessoa key={p.id} p={p} aloca={aloca} ocupado={ocupado} naFuncao={naFuncao} />)}
    </ul>
  );
}

/** Uma pessoa: quem é, o cargo do RH, se foi alocada à mão — e o controle de alocar. */
function Pessoa({ p, aloca, ocupado, naFuncao }: { p: PessoaDoQuadro; aloca: Aloca; ocupado: boolean; naFuncao: Funcao | null }) {
  const [escolhendo, setEscolhendo] = useState(false);
  const atual = p.alocadaEm ?? SEGUIR_O_CARGO;
  const opcoes = [
    { value: SEGUIR_O_CARGO, label: 'Seguir o cargo do RH', hint: p.peloCargo ? `conta em ${rotuloDaFuncao(p.peloCargo)}` : 'cargo fora das funções do quadro' },
    ...FUNCOES.map((f) => ({ value: f.key as string, label: f.label, hint: f.cargos })),
    { value: 'FORA', label: 'Fora do quadro', hint: 'não entra na conta desta unidade' },
  ];
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2" data-testid="pessoa-do-quadro" data-alocada={p.alocadaEm ?? undefined}>
      <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-tint sgo-type-11 font-semibold text-brand">{iniciais(p.nome)}</span>
      <span className="min-w-[9rem] flex-1">
        <Link href={`/modulos/pessoas/colaborador/${p.id}`} className="block break-words text-xs font-semibold text-ink-900 hover:text-brand">{p.nome}</Link>
        <span className="block break-words text-xs text-ink-500">{p.cargo}</span>
        {p.alocadaEm && (
          <span className="mt-1 inline-flex items-center gap-1 sgo-tag sgo-tag--violet" data-testid="alocada-a-mao">
            <Hand className="h-3 w-3" aria-hidden /> alocada em {rotuloDaAlocacao(p.alocadaEm)}{naFuncao !== p.peloCargo && p.peloCargo ? ` · pelo cargo seria ${rotuloDaFuncao(p.peloCargo)}` : ''}
          </span>
        )}
      </span>
      {aloca && (escolhendo ? (
        <span className="w-full sm:w-64">
          <Select
            aria-label={`Função de ${p.nome} no quadro`} options={opcoes} value={atual} size="sm" defaultOpen disabled={ocupado}
            onClose={() => setEscolhendo(false)}
            onValueChange={(v) => { setEscolhendo(false); if (v !== atual) aloca(p.id, v === SEGUIR_O_CARGO ? null : (v as Alocacao)); }}
          />
        </span>
      ) : (
        <button type="button" className="sgo-btn sgo-btn--sm" disabled={ocupado} onClick={() => setEscolhendo(true)} data-testid="alocar-pessoa"><Shuffle className="h-3.5 w-3.5" aria-hidden /> Alocar</button>
      ))}
    </li>
  );
}

function Caixa({ rotulo, valor, cor }: { rotulo: string; valor: number | string; cor?: string }) {
  return (
    <div className="rounded-card bg-sunken px-2 py-2 text-center">
      <p className={`sgo-type-17 font-bold tabular-nums ${cor ?? 'text-ink-900'}`}>{valor}</p>
      <p className="sgo-type-11 leading-tight text-ink-500">{rotulo}</p>
    </div>
  );
}

function EditorDoQuadro({ inicial, ocupado, erro, onCancelar, onSalvar }: { inicial: QuadroDaUnidade; ocupado: boolean; erro: string | null; onCancelar: () => void; onSalvar: (q: Record<string, number>) => void }) {
  const [valores, setValores] = useState<Record<string, string>>(() => Object.fromEntries(FUNCOES.map((f) => [f.key, inicial[f.key] ? String(inicial[f.key]) : ''])));
  const total = FUNCOES.reduce((s, f) => s + (Number.parseInt(valores[f.key] || '0', 10) || 0), 0);
  return (
    <form className="space-y-3" data-testid="editor-do-quadro" onSubmit={(e) => { e.preventDefault(); onSalvar(Object.fromEntries(FUNCOES.map((f) => [f.key, Number.parseInt(valores[f.key] || '0', 10) || 0]))); }}>
      <p className="text-xs text-ink-700">Quantas pessoas a unidade deve ter em cada função, somando todos os turnos e as duas turmas do 12x36. Em branco = a função não faz parte do quadro desta unidade.</p>
      <ul className="space-y-2">
        {FUNCOES.map((f) => (
          <li key={f.key} className="flex items-center gap-3">
            <label htmlFor={`qi-${f.key}`} className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-ink-900">{f.label}</span>
              <span className="block text-xs text-ink-500">{f.cargos}</span>
            </label>
            <Input id={`qi-${f.key}`} inputMode="numeric" value={valores[f.key]} onChange={(e) => setValores((v) => ({ ...v, [f.key as Funcao]: e.target.value.replace(/\D/g, '').slice(0, 3) }))} className="h-10 w-20 text-center tabular-nums" placeholder="0" />
          </li>
        ))}
      </ul>
      <p className="text-sm text-ink-900">Quadro ideal da unidade: <b className="tabular-nums">{total}</b></p>
      {erro && <p className="text-xs font-semibold text-danger" role="alert">{erro}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="sgo-btn" onClick={onCancelar} disabled={ocupado}>Cancelar</button>
        <button type="submit" className="sgo-btn sgo-btn--primary" disabled={ocupado} data-testid="salvar-quadro">{ocupado ? 'Salvando…' : 'Salvar quadro ideal'}</button>
      </div>
    </form>
  );
}

function EditorDoLimite({ limite, cicloInicio, ocupado, erro, onFechar, onSalvar }: { limite: number; cicloInicio: string; ocupado: boolean; erro: string | null; onFechar: () => void; onSalvar: (limite: number, ciclo: string) => void }) {
  const [l, setL] = useState(String(limite));
  const [c, setC] = useState(cicloInicio);
  return (
    <SgoModal
      open onClose={onFechar} size="sm" title="Limite de vagas da rede" subtitle="Só a administração altera" icon={<SlidersHorizontal className="h-5 w-5" />}
      onSubmit={(e) => { e.preventDefault(); onSalvar(Number.parseInt(l || '0', 10) || 0, c); }}
      footer={<><button type="button" className="sgo-btn" onClick={onFechar} disabled={ocupado}>Cancelar</button><button type="submit" className="sgo-btn sgo-btn--primary" disabled={ocupado} data-testid="salvar-limite">{ocupado ? 'Salvando…' : 'Salvar'}</button></>}
    >
      <div className="space-y-3">
        <label className="block text-sm font-semibold text-ink-900">Vagas autorizadas no ciclo
          <Input inputMode="numeric" value={l} onChange={(e) => setL(e.target.value.replace(/\D/g, '').slice(0, 4))} className="mt-1 h-10 w-28 tabular-nums" />
        </label>
        <label className="block text-sm font-semibold text-ink-900">Início do ciclo
          <Input type="date" value={c} onChange={(e) => setC(e.target.value)} className="mt-1 h-10 w-44" />
        </label>
        <p className="text-xs text-ink-500">Consomem o limite: as vagas em andamento (aguardando aprovação, devolvidas e no RH) e as contratações concluídas desde o início do ciclo. Vaga cancelada devolve o saldo.</p>
        {erro && <p className="text-xs font-semibold text-danger" role="alert">{erro}</p>}
      </div>
    </SgoModal>
  );
}
