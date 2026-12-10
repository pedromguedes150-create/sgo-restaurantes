'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Briefcase, Pencil, Shuffle, SlidersHorizontal, UserPlus, Users } from 'lucide-react';
import { SgoDrawer } from '@/components/sgo/sgo-drawer';
import { SgoModal } from '@/components/sgo/sgo-modal';
import { Input } from '@/components/ui/input';
import { comSinal, FUNCOES, ROTULO_DO_STATUS, type CartaoDaUnidade, type Funcao, type QuadroDaUnidade, type StatusDoQuadro, type TelaDoQuadro } from '@/lib/quadro-ideal/regras';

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

/**
 * QUADRO IDEAL DE FUNCIONÁRIOS (v1.250.0) — todas as unidades de uma vez: um
 * cartão compacto por unidade (ideal × atual × vagas), o consolidado da rede e
 * o limite de vagas no topo. O clique abre o detalhe por função. Tudo já vem
 * calculado do servidor; aqui só se filtra e se abre.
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

  return (
    <div className="space-y-4" data-testid="quadro-ideal">
      {/* Consolidado da rede + limite de vagas */}
      <div className="grid gap-3 lg:grid-cols-3">
        <section className="sgo-panel sgo-panel--solid p-4 lg:col-span-2" data-testid="consolidado-da-rede">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="sgo-type-13 font-bold text-ink-900">{rede.unidades > 1 ? 'Rede' : 'Unidade'}</h2>
            <p className="text-xs text-ink-500">{rede.parametrizadas} de {rede.unidades} unidade(s) com quadro parametrizado</p>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-5">
            <Numero rotulo="Quadro ideal" valor={rede.ideal} />
            <Numero rotulo="Quadro atual" valor={rede.atual} apoio="ativos no RH" />
            <Numero rotulo={rede.diferenca < 0 ? 'Déficit' : rede.diferenca > 0 ? 'Excedente' : 'Diferença'} valor={comSinal(rede.diferenca)} cor={rede.parametrizadas === 0 ? undefined : rede.diferenca < 0 ? 'text-danger' : rede.diferenca > 0 ? 'text-warning' : 'text-success'} apoio={rede.faltam || rede.sobram ? `faltam ${rede.faltam} · sobram ${rede.sobram}` : undefined} />
            <Numero rotulo="Ocupação" valor={pctBR(rede.ocupacaoPct)} />
            <Numero rotulo="Vagas em andamento" valor={rede.emAndamento} apoio="em Solicitação de Vagas" />
          </div>
          {rede.ocupacaoPct !== null && (
            <div className="mt-3 h-2 overflow-hidden rounded-pill bg-sunken" aria-hidden="true">
              <div className={`h-full rounded-pill ${rede.diferenca < 0 ? 'bg-danger' : rede.diferenca > 0 ? 'bg-warning' : 'bg-success'}`} style={{ width: `${Math.min(100, rede.ocupacaoPct)}%` }} />
            </div>
          )}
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

      {tela.podeAlterar && tela.daBase.length > 0 && (
        <div className="sgo-panel sgo-panel--solid flex flex-wrap items-center justify-between gap-3 p-3" data-testid="aviso-da-base">
          <p className="min-w-[12rem] flex-1 text-xs text-ink-700">
            <b className="text-ink-900">{tela.daBase.length} unidade(s) sem quadro</b> têm base na planilha de escalas de dezembro/2026: {tela.daBase.map((b) => `${b.nome} (${b.total})`).join(' · ')}. Carregar não altera unidade já parametrizada.
          </p>
          <button type="button" className="sgo-btn sgo-btn--primary sgo-btn--sm" disabled={ocupado} data-testid="carregar-base"
            onClick={async () => { const r = await enviar({ acao: 'base' }); if (r) setAviso(`${String(r.alteradas ?? 0)} unidade(s) preenchida(s) com a base da planilha.`); }}>
            Carregar a base da planilha
          </button>
        </div>
      )}
      {aviso && <p className="text-xs font-semibold text-success" role="status">{aviso}</p>}
      {erro && !aberta && !limiteAberto && <p className="text-xs font-semibold text-danger" role="alert">{erro}</p>}

      {/* Filtro por situação */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por situação">
        {([['TODAS', 'Todas', rede.unidades], ['DEFICIT', 'Déficit', rede.deficit], ['EXCEDENTE', 'Excedente', rede.excedente], ['COMPLETO', 'Completo', rede.completas], ['SEM_PARAMETRO', 'Não parametrizada', rede.semParametro]] as [Filtro, string, number][]).map(([f, rotulo, n]) => (
          <button key={f} type="button" aria-pressed={filtro === f} onClick={() => setFiltro(f)} data-testid={`filtro-${f}`}
            className={`inline-flex min-h-[2rem] items-center gap-2 rounded-pill border px-3 text-xs font-semibold outline-none transition-colors focus-visible:shadow-sgo-focus ${filtro === f ? 'border-brand bg-brand-tint text-brand' : 'border-line bg-surface text-ink-700 hover:border-line-strong'}`}>
            {f !== 'TODAS' && <i className={`h-2 w-2 rounded-pill ${COR[f].faixa}`} aria-hidden="true" />}
            {rotulo} <span className="tabular-nums text-ink-500">{n}</span>
          </button>
        ))}
      </div>

      {/* Um cartão por unidade */}
      {visiveis.length === 0 ? (
        <p className="sgo-panel sgo-panel--solid p-4 text-sm text-ink-500">Nenhuma unidade nesta situação.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5" data-testid="cartoes-das-unidades">
          {visiveis.map((c) => <li key={c.unitId}><Cartao c={c} onAbrir={() => { setErro(null); setEditando(false); setAberta(c.unitId); }} /></li>)}
        </ul>
      )}

      {/* Remanejamento */}
      {remanejamentos.length > 0 && (
        <section className="sgo-panel sgo-panel--solid p-4" data-testid="remanejamentos">
          <h2 className="flex items-center gap-2 sgo-type-13 font-bold text-ink-900"><Shuffle className="h-4 w-4 text-brand" /> Oportunidades de remanejamento</h2>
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
        Quadro atual = colaboradores ativos sincronizados do RH, alocados na função pelo cargo. Quem tem cargo fora das funções do quadro (ex.: vigia) aparece no detalhe da unidade e não entra na conta. Colaborador ligado a duas unidades conta nas duas.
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
              ? <button type="button" className="sgo-btn" onClick={() => { setErro(null); setEditando(true); }} data-testid="editar-quadro"><Pencil className="h-4 w-4" /> Alterar quadro ideal</button>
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
          : <DetalheDaUnidade c={cartao} saldo={limite.saldo} />)}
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

function Numero({ rotulo, valor, apoio, cor }: { rotulo: string; valor: number | string; apoio?: string; cor?: string }) {
  return (
    <div className="min-w-0">
      <p className="sgo-type-11 font-semibold text-ink-500">{rotulo}</p>
      <p className={`sgo-type-24 font-bold tabular-nums leading-tight ${cor ?? 'text-ink-900'}`}>{valor}</p>
      {apoio && <p className="text-xs leading-tight text-ink-500">{apoio}</p>}
    </div>
  );
}

function Cartao({ c, onAbrir }: { c: CartaoDaUnidade; onAbrir: () => void }) {
  const cor = COR[c.status];
  const sem = c.status === 'SEM_PARAMETRO';
  return (
    <button
      type="button" onClick={onAbrir} data-testid="cartao-da-unidade" data-status={c.status}
      className="sgo-panel sgo-panel--solid relative flex h-full w-full flex-col overflow-hidden p-3 pt-4 text-left outline-none transition-shadow hover:shadow-sgo-card-hover focus-visible:shadow-sgo-focus"
    >
      <span className={`absolute inset-x-0 top-0 h-1 ${cor.faixa}`} aria-hidden="true" />
      <span className="flex items-start justify-between gap-2">
        <span className="min-w-0 break-words sgo-type-13 font-bold leading-tight text-ink-900">{c.nome}</span>
        <span className={`${cor.selo} shrink-0`}>{sem ? 'Sem quadro' : ROTULO_DO_STATUS[c.status]}</span>
      </span>

      <span className="mt-2 flex items-baseline gap-1">
        <span className={`sgo-type-24 font-bold tabular-nums leading-none ${sem ? 'text-ink-700' : cor.texto}`}>{c.atual}</span>
        <span className="text-xs tabular-nums text-ink-500">/ {sem ? '—' : c.ideal}</span>
        {!sem && c.diferenca !== 0 && <span className={`ml-auto text-xs font-bold tabular-nums ${cor.texto}`}>{comSinal(c.diferenca)}</span>}
      </span>
      <span className="mt-2 block h-1.5 overflow-hidden rounded-pill bg-sunken" aria-hidden="true">
        <span className={`block h-full rounded-pill ${cor.barra}`} style={{ width: `${sem ? 0 : Math.min(100, c.ocupacaoPct ?? 0)}%` }} />
      </span>

      <span className="mt-2 flex justify-between gap-2 text-xs text-ink-500">
        <Mini rotulo="Ocupação" valor={pctBR(c.ocupacaoPct)} />
        <Mini rotulo="Vagas" titulo="Vagas em andamento" valor={c.emAndamento} destaque={c.emAndamento > 0} />
        <Mini rotulo="A pedir" titulo="Vagas disponíveis para solicitação" valor={sem ? '—' : c.disponiveis} destaque={c.disponiveis > 0} />
      </span>
      {c.desequilibrio && <span className="mt-2 text-xs text-ink-500">Desbalanceado entre funções</span>}
      {sem && <span className="mt-2 text-xs text-ink-500">{c.atual + c.foraDoQuadro.length} ativo(s) no RH</span>}
    </button>
  );
}

function Mini({ rotulo, titulo, valor, destaque }: { rotulo: string; titulo?: string; valor: number | string; destaque?: boolean }) {
  return (
    <span className="min-w-0" title={titulo}>
      <span className={`block text-xs font-bold tabular-nums ${destaque ? 'text-ink-900' : 'text-ink-700'}`}>{valor}</span>
      <span className="block leading-tight">{rotulo}</span>
    </span>
  );
}

/** O miolo do detalhe (exportado: o drawer é portal e não aparece no render de servidor dos testes). */
export function DetalheDaUnidade({ c, saldo }: { c: CartaoDaUnidade; saldo: number }) {
  const sem = c.status === 'SEM_PARAMETRO';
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
      {!sem && c.aPedir > c.disponiveis && (
        <p className="rounded-card bg-warning-bg px-3 py-2 text-xs text-ink-900">Faltam <b>{c.aPedir}</b> pessoa(s) por pedir, mas o limite da rede só tem <b>{saldo}</b> vaga(s) disponível(is).</p>
      )}
      {c.codigosEmAndamento.length > 0 && (
        <p className="text-xs text-ink-700"><Briefcase className="mr-1 inline h-3.5 w-3.5 text-ink-400" />Vagas em andamento: <Link href="/modulos/vagas" className="font-semibold text-brand">{c.codigosEmAndamento.join(' · ')}</Link>{c.vagasSemFuncao > 0 && ` · ${c.vagasSemFuncao} com cargo fora das funções do quadro`}</p>
      )}

      <div data-testid="detalhe-por-funcao">
        <h3 className="mb-2 sgo-type-13 font-bold text-ink-900">Por função</h3>
        {c.funcoes.length === 0 ? <p className="text-xs text-ink-500">Nenhum colaborador ativo nas funções do quadro.</p> : (
          <ul className="space-y-2">
            {c.funcoes.map((l) => {
              const tom = l.ideal === 0 ? 'text-ink-500' : l.diferenca < 0 ? 'text-danger' : l.diferenca > 0 ? 'text-warning' : 'text-success';
              return (
                <li key={l.funcao} className="rounded-card border border-line bg-surface" data-testid="linha-da-funcao" data-funcao={l.funcao}>
                  <details>
                    <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 outline-none focus-visible:shadow-sgo-focus">
                      <span className="min-w-[7rem] flex-1 text-sm font-semibold text-ink-900">{l.label}</span>
                      <span className="text-xs tabular-nums text-ink-700"><b className="text-ink-900">{l.atual}</b> / {l.ideal || '—'}</span>
                      <span className={`w-8 text-right text-xs font-bold tabular-nums ${tom}`}>{l.ideal ? comSinal(l.diferenca) : '—'}</span>
                      {l.emAndamento > 0 && <span className="sgo-tag sgo-tag--blue">{l.emAndamento} em andamento</span>}
                      {l.aPedir > 0 && <span className="sgo-tag sgo-tag--red">faltam {l.aPedir}</span>}
                    </summary>
                    <div className="border-t border-line px-3 py-2">
                      {l.pessoas.length === 0 ? <p className="text-xs text-ink-500">Ninguém ativo nesta função.</p> : (
                        <ul className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
                          {l.pessoas.map((p) => (
                            <li key={p.id} className="min-w-0 text-xs">
                              <Link href={`/modulos/pessoas/colaborador/${p.id}`} className="font-semibold text-ink-900 hover:text-brand">{p.nome}</Link>
                              <span className="block text-xs text-ink-500">{p.cargo}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {c.foraDoQuadro.length > 0 && (
        <details className="rounded-card border border-line bg-surface" data-testid="fora-do-quadro">
          <summary className="cursor-pointer list-none px-3 py-2 text-sm font-semibold text-ink-900 outline-none focus-visible:shadow-sgo-focus">
            Fora do quadro <span className="font-normal text-ink-500">· {c.foraDoQuadro.length} ativo(s) que não entram na conta</span>
          </summary>
          <ul className="grid gap-x-4 gap-y-1 border-t border-line px-3 py-2 sm:grid-cols-2">
            {c.foraDoQuadro.map((p) => <li key={p.id} className="text-xs"><span className="font-semibold text-ink-900">{p.nome}</span><span className="block text-xs text-ink-500">{p.cargo}</span></li>)}
          </ul>
        </details>
      )}
    </div>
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
