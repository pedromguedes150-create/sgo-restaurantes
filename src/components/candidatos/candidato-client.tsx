'use client';

import { useMemo, useState } from 'react';
import { Check, FileText, Lock, Plus, Trash2 } from 'lucide-react';
import { Input, Textarea } from '@/components/ui/ds/field';
import { Select } from '@/components/ui/ds/select';
import { DatePicker } from '@/components/ui/ds/date-picker';
import { SgoModal } from '@/components/sgo/sgo-modal';
import { Assinatura } from '@/components/candidatos/assinatura';
import {
  acoesNaTela, agruparCampos, campoVisivel, MOTIVO_MIN, passoAberto, proximaEtapa, rotuloDaAcao, semPrefixoDaImagem, valorInicial, valoresAlterados,
  type Acao, type Campo, type CandidatoDetalhe, type Grupo, type Opcao, type Valores,
} from '@/lib/candidatos/regras';

/**
 * O candidato na mão do gerente: UM CARTÃO POR ETAPA (v1.256.0), aberto no passo
 * em que ele está; a ficha, DESENHADA A PARTIR DOS CAMPOS QUE O RH MANDA (nenhuma
 * lista de campos mora aqui — campo novo no RH aparece sozinho), abre numa
 * janela; e um botão por ação. Aprovar e recusar só na Entrevista Técnica.
 *
 * A ficha fica só no RH: salvar manda só o que mudou e a resposta do RH
 * substitui o que a tela mostrava.
 */
export interface CandidatoClientProps {
  inicial: CandidatoDetalhe;
  listas: Record<string, Opcao[]>;
  unidadeId: string;
  podeEditar: boolean;
}

type Aviso = { tom: 'ok' | 'erro' | 'alerta'; texto: string } | null;
const iniciais = (campos: Campo[]): Valores => Object.fromEntries(campos.map((c) => [c.chave, valorInicial(c)]));

export function CandidatoClient({ inicial, listas, unidadeId, podeEditar }: CandidatoClientProps) {
  const [cand, setCand] = useState(inicial);
  const [valores, setValores] = useState<Valores>(() => iniciais(inicial.campos));
  const [erros, setErros] = useState<Record<string, string>>({});
  const [aviso, setAviso] = useState<Aviso>(null);
  const [busy, setBusy] = useState(false);
  const [acaoAberta, setAcaoAberta] = useState<Acao | null>(null);
  const [motivo, setMotivo] = useState('');
  const [assinatura, setAssinatura] = useState<string | null>(null);
  const [erroDaAcao, setErroDaAcao] = useState('');
  const [fichaAberta, setFichaAberta] = useState(false);

  const editavel = podeEditar && cand.podePreencher;
  const grupos = useMemo(() => agruparCampos(cand.campos.filter((c) => campoVisivel(c, valores))), [cand.campos, valores]);
  const alterados = useMemo(() => valoresAlterados(cand.campos, valores), [cand.campos, valores]);
  const nAlterados = Object.keys(alterados).length;

  /* A unidade vai no CAMINHO, nunca em `?x=` nem no corpo. */
  const ROTA = `/api/candidatos/${encodeURIComponent(unidadeId)}/${encodeURIComponent(cand.candidatoId)}`;

  function aplicar(novo: CandidatoDetalhe) {
    setCand(novo);
    setValores(iniciais(novo.campos));
    setErros({});
  }

  async function recarregar(): Promise<boolean> {
    const res = await fetch(ROTA, { cache: 'no-store' }).catch(() => null);
    const d = res ? await res.json().catch(() => null) : null;
    if (res?.ok && d?.candidato) { aplicar(d.candidato as CandidatoDetalhe); return true; }
    return false;
  }

  async function enviar(corpo: Record<string, unknown>) {
    const res = await fetch(ROTA, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo),
    }).catch(() => null);
    const d = res ? await res.json().catch(() => null) : null;
    return { ok: Boolean(res?.ok), status: res?.status ?? 0, d: (d ?? {}) as { candidato?: CandidatoDetalhe | null; error?: string; erros?: Record<string, string>; faltando?: string[]; recarregar?: boolean; ignorados?: string[] } };
  }

  async function salvar() {
    if (busy || nAlterados === 0) return;
    setBusy(true); setAviso(null); setErros({});
    const r = await enviar({ tipo: 'ficha', valores: alterados });
    if (r.ok) {
      if (r.d.candidato) aplicar(r.d.candidato); else await recarregar();
      /* Salvou: a janela fecha e o passo mostra o que ainda falta e o botão de enviar. */
      setFichaAberta(false);
      const ign = r.d.ignorados?.length ?? 0;
      setAviso({ tom: 'ok', texto: ign ? `Ficha salva no RH. ${ign} campo(s) não foram aceitos nesta etapa.` : 'Ficha salva no RH.' });
    } else if (r.status === 409) {
      await recarregar();
      setAviso({ tom: 'alerta', texto: r.d.error ?? 'A etapa mudou. Recarregamos o candidato.' });
    } else {
      setErros(r.d.erros ?? {});
      setAviso({ tom: 'erro', texto: r.d.error ?? 'Não foi possível salvar. Nada foi gravado.' });
    }
    setBusy(false);
  }

  function abrirAcao(a: Acao) {
    setMotivo(''); setAssinatura(null); setErroDaAcao(''); setAcaoAberta(a);
  }

  async function confirmarAcao() {
    if (!acaoAberta || busy) return;
    setBusy(true); setErroDaAcao('');
    const r = await enviar({ tipo: 'acao', acao: acaoAberta.acao, etapaAtual: cand.etapa, motivo: motivo.trim() || undefined, assinatura: assinatura ? semPrefixoDaImagem(assinatura) : undefined });
    if (r.ok) {
      if (r.d.candidato) aplicar(r.d.candidato); else await recarregar();
      setAviso({ tom: 'ok', texto: acaoAberta.acao === 'recusar' ? 'Candidato recusado. O RH foi avisado.' : 'Feito. O RH já recebeu.' });
      setAcaoAberta(null);
    } else if (r.status === 409) {
      await recarregar();
      setAcaoAberta(null);
      setAviso({ tom: 'alerta', texto: r.d.error ?? 'A etapa mudou. Recarregamos o candidato.' });
    } else {
      const falta = r.d.faltando?.length ? ` Falta: ${r.d.faltando.join(', ')}.` : '';
      setErroDaAcao(`${r.d.error ?? 'Não foi possível concluir.'}${falta}`);
      if (r.d.erros && Object.keys(r.d.erros).length) setErros(r.d.erros);
    }
    setBusy(false);
  }

  const set = (chave: string, v: unknown) => setValores((s) => ({ ...s, [chave]: v }));
  const recusando = acaoAberta?.acao === 'recusar';
  const aprovando = acaoAberta?.acao === 'aprovar_entrevista_tecnica';
  const podeConfirmar = !busy && (!recusando || motivo.replace(/[^\p{L}]/gu, '').length >= MOTIVO_MIN) && (!aprovando || Boolean(assinatura));
  const acoes = podeEditar ? acoesNaTela(cand) : [];
  const aberto = passoAberto(cand);
  const faltando = cand.campos.filter((c) => c.faltando && campoVisivel(c, valores)).length;
  const temFicha = cand.campos.length > 0;

  /* O que o gerente faz AGORA: a ficha (numa janela) e um botão por ação. No celular a barra fica presa acima da barra de abas. */
  const agora = (temFicha || acoes.length > 0) && (
    <div data-testid="acoes-do-candidato" className="space-y-3">
      {temFicha && (
        <p className="text-sm text-ink-900" data-testid="resumo-da-ficha">
          {faltando > 0 ? <><b>{faltando} campo(s)</b> da ficha faltando.</> : 'Ficha sem campo faltando.'}
          {nAlterados > 0 && <span className="text-ink-500"> Há alterações não salvas.</span>}
        </p>
      )}
      {acoes.filter((a) => a.faltando.length > 0).map((a) => (
        <div key={a.acao} data-testid={`falta-${a.acao}`}>
          <p className="text-xs font-semibold text-ink-700">Para {rotuloDaAcao(a, cand).toLowerCase()} falta:</p>
          <ul className="mt-1 list-disc pl-5 text-xs text-danger">{a.faltando.map((f, i) => <li key={i} className="break-words">{f}</li>)}</ul>
        </div>
      ))}
      <div className="sticky bottom-20 z-10 -mx-1 flex flex-col gap-2 rounded-card border border-line bg-surface p-2 shadow-sgo-card sm:flex-row sm:flex-wrap md:static md:mx-0 md:border-0 md:bg-transparent md:p-0 md:shadow-none" data-testid="barra-de-acoes">
        {temFicha && (
          <button type="button" className="sgo-btn justify-center" onClick={() => setFichaAberta(true)} data-testid="abrir-ficha">
            <FileText className="h-4 w-4" aria-hidden /> {editavel ? 'Preencher ficha' : 'Ver ficha'}
          </button>
        )}
        {acoes.map((a) => (
          <button key={a.acao} type="button" data-testid={`acao-${a.acao}`} disabled={a.faltando.length > 0 || busy} onClick={() => abrirAcao(a)}
            className={`sgo-btn justify-center ${a.acao === 'recusar' ? '' : 'sgo-btn--primary'}`}>
            {rotuloDaAcao(a, cand)}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-4" data-testid="candidato">
      {aviso && (
        <p role="status" data-testid="aviso-do-candidato" data-tom={aviso.tom}
          className={`rounded-card border p-3 text-sm text-ink-900 ${aviso.tom === 'ok' ? 'border-success bg-success-bg' : aviso.tom === 'erro' ? 'border-danger bg-danger-bg' : 'border-warning bg-warning-bg'}`}>
          {aviso.texto}
        </p>
      )}
      {cand.motivo && <p className="rounded-card border border-line bg-sunken p-3 text-sm text-ink-900" data-testid="motivo-do-candidato"><b>Motivo:</b> {cand.motivo}</p>}

      {/* ── Um cartão por etapa, aberto no passo em que o candidato está ── */}
      {cand.etapas.length > 0 ? (
        <ol className="space-y-2" data-testid="passos-do-candidato">
          {cand.etapas.map((e, i) => {
            const atual = i === aberto;
            return (
              <li key={i} data-testid="passo" data-situacao={e.situacao} data-aberto={atual || undefined}>
                <details open={atual} className={`sgo-panel sgo-panel--solid ${atual ? 'border-brand' : ''}`}>
                  <summary className="flex cursor-pointer list-none items-center gap-3 p-3">
                    <span aria-hidden className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold ${e.situacao === 'concluida' ? 'border-success bg-success text-on-brand' : atual ? 'border-brand bg-brand text-on-brand' : 'border-line bg-sunken text-ink-500'}`}>
                      {e.situacao === 'concluida' ? <Check className="h-4 w-4" /> : i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block break-words text-sm leading-tight ${e.situacao === 'pendente' && !atual ? 'text-ink-500' : 'font-bold text-ink-900'}`}>{e.nome}</span>
                      <span className="block text-[11px] text-ink-500">{e.situacao === 'concluida' ? `concluída${dia(e.em) ? ` · ${dia(e.em)}` : ''}` : atual ? 'o candidato está aqui' : 'ainda não chegou'}</span>
                    </span>
                    {atual && (cand.precisaDoGerente ? <span className="sgo-tag sgo-tag--blue">É com você</span> : <span className="sgo-tag sgo-tag--gray">Com o RH</span>)}
                  </summary>
                  <div className="border-t border-line p-3">
                    {atual
                      ? agora || <p className="text-sm text-ink-500">Esta etapa é do RH. Aqui é só acompanhar.</p>
                      : <p className="text-sm text-ink-500">{e.situacao === 'concluida' ? 'Etapa concluída.' : 'O candidato ainda não chegou nesta etapa.'}</p>}
                  </div>
                </details>
              </li>
            );
          })}
        </ol>
      ) : agora ? <section className="sgo-panel sgo-panel--solid p-4">{agora}</section> : null}

      {/* ── A ficha abre numa janela ── */}
      <SgoModal
        open={fichaAberta} onClose={() => { if (!busy) setFichaAberta(false); }} size="xl"
        title="Ficha do candidato" subtitle={`${cand.nome}${cand.etapa ? ` · etapa ${cand.etapa}` : ''}`} data-testid="janela-da-ficha"
        onSubmit={(e) => { e.preventDefault(); void salvar(); }}
        footerLeft={editavel ? <span className="text-xs text-ink-500">{nAlterados > 0 ? `${nAlterados} campo(s) alterado(s). Pode salvar pela metade.` : 'Nenhuma alteração para salvar.'}</span> : undefined}
        footer={<>
          <button type="button" className="sgo-btn" onClick={() => setFichaAberta(false)} disabled={busy}>Fechar</button>
          {editavel && <button type="submit" className="sgo-btn sgo-btn--primary" disabled={busy || nAlterados === 0} data-testid="salvar-ficha">{busy ? 'Salvando…' : 'Salvar ficha'}</button>}
        </>}
      >
        {aviso && aviso.tom !== 'ok' && <p role="alert" className="mb-3 rounded-card border border-danger bg-danger-bg p-3 text-sm text-ink-900">{aviso.texto}</p>}
        <CorpoDaFicha grupos={grupos} valores={valores} onChange={set} erros={erros} listas={listas} desligado={!editavel || busy} />
      </SgoModal>

      <SgoModal
        open={acaoAberta !== null} onClose={() => { if (!busy) setAcaoAberta(null); }}
        title={acaoAberta ? rotuloDaAcao(acaoAberta, cand) : ''} subtitle={`${cand.nome} · etapa ${cand.etapa}`} data-testid="janela-da-acao"
        footer={<>
          <button type="button" className="sgo-btn" onClick={() => setAcaoAberta(null)} disabled={busy}>Voltar</button>
          <button type="button" className="sgo-btn sgo-btn--primary" disabled={!podeConfirmar} onClick={() => void confirmarAcao()} data-testid="confirmar-acao">{busy ? 'Enviando…' : recusando ? 'Confirmar recusa' : 'Confirmar'}</button>
        </>}
      >
        <div className="space-y-3">
          {recusando && <p className="rounded-card border border-danger bg-danger-bg p-3 text-sm text-ink-900">A recusa encerra este candidato no RH. Só o RH consegue desfazer.</p>}
          {acaoAberta?.acao === 'avancar' && <p className="text-sm text-ink-900">O candidato sai de <b>{cand.etapa}</b>{proximaEtapa(cand) ? <> e segue para <b>{proximaEtapa(cand)}</b></> : ' e segue para a próxima etapa'}.</p>}
          {aprovando && <Assinatura onChange={setAssinatura} />}
          {(recusando || aprovando) && (
            <Textarea label={recusando ? 'Motivo da recusa (obrigatório)' : 'Observação (opcional)'} value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={3} maxLength={1000} data-testid="motivo-da-acao" />
          )}
          {erroDaAcao && <p role="alert" className="text-sm text-danger" data-testid="erro-da-acao">{erroDaAcao}</p>}
        </div>
      </SgoModal>
    </div>
  );
}

const dia = (iso: string | null) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10).split('-').reverse().join('/') : '');

/** O miolo da ficha — os grupos e campos QUE O RH MANDOU. Exportado para o teste (a janela nasce fechada). */
export function CorpoDaFicha({ grupos, valores, onChange, erros, listas, desligado }: { grupos: Grupo[]; valores: Valores; onChange: (chave: string, v: unknown) => void; erros: Record<string, string>; listas: Record<string, Opcao[]>; desligado: boolean }) {
  if (grupos.length === 0) return <p className="text-sm text-ink-500">O RH não mandou campos para esta etapa.</p>;
  return (
    <div className="space-y-4" data-testid="ficha-do-candidato">
      {grupos.map((g) => (
        <fieldset key={g.nome} className="rounded-card border border-line p-3" data-testid="grupo-da-ficha">
          <legend className="sr-only">{g.nome}</legend>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
            <h3 className="text-sm font-bold text-ink-900">{g.nome}</h3>
            {g.campos.some((c) => c.faltando)
              ? <span className="sgo-tag sgo-tag--red" data-testid="grupo-faltando">{g.campos.filter((c) => c.faltando).length} faltando</span>
              : <span className="sgo-tag sgo-tag--green">completo</span>}
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {g.campos.map((c) => (
              <div key={c.chave} className={c.tipo === 'lista' ? 'md:col-span-2' : ''} data-testid={`campo-${c.chave}`} data-faltando={c.faltando || undefined}>
                <CampoDaFicha campo={c} valor={valores[c.chave]} onChange={(v) => onChange(c.chave, v)} erro={erros[c.chave]} listas={listas} desligado={desligado || !c.editavel} />
              </div>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}

/* ─────────────── um campo ─────────────── */

const TIPO_DE_INPUT: Record<string, { type: string; inputMode?: 'numeric' | 'tel' | 'email' }> = {
  email: { type: 'email', inputMode: 'email' }, telefone: { type: 'tel', inputMode: 'tel' }, cpf: { type: 'text', inputMode: 'numeric' },
};

function opcoesDo(c: Campo, listas: Record<string, Opcao[]>): Opcao[] {
  return c.opcoes.length > 0 ? c.opcoes : c.lista ? listas[c.lista] ?? [] : [];
}

export function CampoDaFicha({ campo: c, valor, onChange, erro, listas, desligado }: { campo: Campo; valor: unknown; onChange: (v: unknown) => void; erro?: string; listas: Record<string, Opcao[]>; desligado: boolean }) {
  const rotulo = `${c.rotulo}${c.precisaParaExame ? ' (necessário para o exame)' : ''}`;
  const dica = c.oculto ? 'Já preenchido. Só digite se for corrigir.' : c.faltando ? 'Falta preencher.' : undefined;
  const erroOuFalta = erro ?? (c.faltando && (valor == null || valor === '' ) ? 'Falta preencher.' : undefined);
  const selo = c.oculto ? <span className="mb-1 inline-flex items-center gap-1 text-[11px] font-semibold text-ink-500" data-testid="ja-preenchido"><Lock className="h-3 w-3" aria-hidden /> já preenchido</span> : null;

  if (c.tipo === 'sim_nao') {
    return (
      <div>
        <span className="mb-1 block text-xs font-semibold text-ink-700">{rotulo}</span>
        {selo}
        <div className="flex gap-2" role="radiogroup" aria-label={c.rotulo}>
          {([['Sim', true], ['Não', false]] as const).map(([t, v]) => (
            <button key={t} type="button" role="radio" aria-checked={valor === v} disabled={desligado} onClick={() => onChange(v)}
              className={`sgo-btn sgo-btn--sm ${valor === v ? 'sgo-btn--primary' : ''}`}>{t}</button>
          ))}
        </div>
        {erroOuFalta && <p className="mt-1 text-xs text-danger">{erroOuFalta}</p>}
      </div>
    );
  }
  if (c.tipo === 'opcao') {
    const ops = opcoesDo(c, listas);
    const atual = valor == null ? '' : String(valor);
    const opcoes = ops.some((o) => o.valor === atual) || !atual ? ops : [...ops, { valor: atual, rotulo: atual }];
    return (
      <div>
        {selo}
        <Select label={rotulo} hint={dica} error={erroOuFalta} disabled={desligado} searchable={opcoes.length > 8}
          options={opcoes.map((o) => ({ value: o.valor, label: o.rotulo }))} value={atual || null} onValueChange={onChange} />
      </div>
    );
  }
  if (c.tipo === 'data') {
    const v = typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}/.test(valor) ? valor.slice(0, 10) : null;
    return <div>{selo}<DatePicker label={rotulo} hint={dica} error={erroOuFalta} disabled={desligado} value={v} onValueChange={(d) => onChange(d ?? '')} /></div>;
  }
  if (c.tipo === 'lista') return <ListaDeLinhas campo={c} valor={valor} onChange={onChange} erro={erroOuFalta} listas={listas} desligado={desligado} selo={selo} />;

  const t = TIPO_DE_INPUT[c.tipo] ?? { type: 'text' };
  return (
    <div>
      {selo}
      <Input label={rotulo} hint={dica} error={erroOuFalta} disabled={desligado} type={t.type} inputMode={t.inputMode} autoComplete="off"
        placeholder={c.oculto ? '••••••' : undefined} value={valor == null ? '' : String(valor)} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

/** Campo do tipo `lista`: linhas com subcampos (ex.: dependentes). */
function ListaDeLinhas({ campo: c, valor, onChange, erro, listas, desligado, selo }: { campo: Campo; valor: unknown; onChange: (v: unknown) => void; erro?: string; listas: Record<string, Opcao[]>; desligado: boolean; selo: React.ReactNode }) {
  const linhas = (Array.isArray(valor) ? valor : []) as Record<string, unknown>[];
  const nova = () => Object.fromEntries(c.subcampos.map((s) => [s.chave, s.tipo === 'sim_nao' ? null : '']));
  const trocar = (i: number, chave: string, v: unknown) => onChange(linhas.map((l, j) => (j === i ? { ...l, [chave]: v } : l)));
  return (
    <div>
      <span className="mb-1 block text-xs font-semibold text-ink-700">{c.rotulo}</span>
      {selo}
      {linhas.length === 0 && <p className="text-xs text-ink-500">Nenhuma linha.</p>}
      <ul className="space-y-2">
        {linhas.map((l, i) => (
          <li key={i} className="rounded-card border border-line p-3">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {c.subcampos.map((s) => (
                <CampoDaFicha key={s.chave} campo={{ ...s, oculto: false, faltando: false }} valor={l[s.chave]} onChange={(v) => trocar(i, s.chave, v)} listas={listas} desligado={desligado} />
              ))}
            </div>
            {!desligado && <button type="button" className="sgo-btn sgo-btn--sm mt-2" onClick={() => onChange(linhas.filter((_, j) => j !== i))}><Trash2 className="h-3.5 w-3.5" aria-hidden /> Remover</button>}
          </li>
        ))}
      </ul>
      {!desligado && c.subcampos.length > 0 && <button type="button" className="sgo-btn sgo-btn--sm mt-2" onClick={() => onChange([...linhas, nova()])}><Plus className="h-3.5 w-3.5" aria-hidden /> Adicionar</button>}
      {erro && <p className="mt-1 text-xs text-danger">{erro}</p>}
    </div>
  );
}
