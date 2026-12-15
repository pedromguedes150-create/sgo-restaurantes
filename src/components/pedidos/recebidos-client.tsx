'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRightLeft, Check, ChevronDown, ChevronUp, Clock, Inbox, PackageCheck, PackageOpen, Printer, ExternalLink, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/ds/select';
import { Card } from '@/components/sgo/panel';
import { BlocosDoPedido, CabecalhoDoPedido } from '@/components/pedidos/bloco-do-pedido';
import { buscarInsumo, linhaCasa, rotuloDoDestino, tempoDeAtendimento, termosDaBusca, type SetorParaPedido } from '@/lib/pedidos/regras';
import type { PedidoDaTela, SecaoDoPedido } from '@/lib/pedidos/pedidos';

/**
 * Caixa de entrada do CD/Fábrica/Almoxarifado (v1.185.0 · v1.188.0 · v1.189.0):
 * cada pedido com os blocos do(s) setor(es) de quem olha (o Admin vê todos), os
 * botões "Em separação" / "Atendido" por bloco, Abrir / Imprimir por pedido e,
 * em cada linha, "Mover" — o item escrito no setor errado vai para o setor
 * certo do mesmo pedido, e o separador de lá é avisado. O pedido atendido NÃO
 * some: fica na lista com a situação. Marcar e mover são da lib: o separador
 * só mexe nos setores dele.
 *
 * v1.251.0 — `recolherAtendidos` (a aba Atendidos): o pedido já ATENDIDO nasce
 * recolhido, com os setores e a contagem à vista e os itens num toque; a
 * faixa lateral diz a situação e o tempo do envio ao atendimento aparece ao
 * lado. Pedido com algo em aberto continua inteiro na tela. Só apresentação.
 */
const FAIXA: Record<PedidoDaTela['status'], string> = { ENVIADO: 'bg-info', EM_SEPARACAO: 'bg-warning', ATENDIDO: 'bg-success' };

export function RecebidosClient({ pedidos: todos, podeMarcar, setores, recolherAtendidos = false, buscaInicial = '' }: { pedidos: PedidoDaTela[]; podeMarcar: boolean; setores: SetorParaPedido[]; recolherAtendidos?: boolean; buscaInicial?: string }) {
  const router = useRouter();
  /* Busca por insumo (v1.252.0): filtra o que JÁ está na tela — pedidos, setores e linhas com o texto. */
  const [busca, setBusca] = useState(buscaInicial);
  const termos = termosDaBusca(busca);
  const buscando = termos.length > 0;
  const achado = buscarInsumo(todos, busca);
  const pedidos = achado.pedidos;
  const mostrarLinha = buscando ? (l: string) => linhaCasa(l, termos) : undefined;
  const [busy, setBusy] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  /* Na aba Atendidos guardamos quem foi ABERTO; fora dela, nada recolhe. */
  const [abertos, setAbertos] = useState<Set<string>>(new Set());
  const recolhiveis = recolherAtendidos && !buscando ? pedidos.filter((p) => p.status === 'ATENDIDO' && p.secoes.length > 0) : [];
  const todosAbertos = recolhiveis.length > 0 && recolhiveis.every((p) => abertos.has(p.id));
  const alternar = (id: string) => setAbertos((a) => { const n = new Set(a); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  async function chamar(body: Record<string, unknown>, chave: string) {
    setBusy(chave); setErro(null);
    try {
      const res = await fetch('/api/pedidos/recebidos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { setErro(d.error ?? 'Falha'); return false; }
      router.refresh();
      return true;
    } catch { setErro('Falha de conexão'); return false; } finally { setBusy(''); }
  }

  if (todos.length === 0) {
    return <p className="rounded-lg border border-dashed border-line p-6 text-center text-sm text-ink-500" data-testid="sem-pedidos"><Inbox className="mx-auto mb-1 h-5 w-5" /> Nenhum pedido nesta situação.</p>;
  }
  return (
    <div className="space-y-3" data-testid="recebidos">
      <div className="sgo-panel sgo-panel--solid flex flex-wrap items-center gap-3 px-3 py-2 print:hidden" data-testid="busca-por-insumo">
        <label className="flex min-w-[14rem] flex-1 items-center gap-2">
          <Search className="h-4 w-4 shrink-0 text-ink-500" aria-hidden />
          <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar insumo nos pedidos (ex.: coxinha, luva G)" aria-label="Buscar insumo nos pedidos" className="h-10 w-full rounded-control border border-line-strong bg-surface px-3 text-sm text-ink-900" data-testid="campo-busca-insumo" />
        </label>
        {buscando && (
          <>
            <span className="text-sm text-ink-700" data-testid="resultado-da-busca">
              {achado.linhas === 0 ? 'Nenhum item com esse texto nesta lista.' : <><b>{achado.linhas}</b> {achado.linhas === 1 ? 'item' : 'itens'} em <b>{pedidos.length}</b> {pedidos.length === 1 ? 'pedido' : 'pedidos'} · {achado.setores} {achado.setores === 1 ? 'setor' : 'setores'}</>}
            </span>
            <button type="button" className="sgo-btn sgo-btn--sm" onClick={() => setBusca('')} data-testid="limpar-busca"><X className="h-3.5 w-3.5" /> Limpar</button>
          </>
        )}
      </div>
      {erro && <p className="text-sm font-medium text-danger">{erro}</p>}
      {recolhiveis.length > 1 && (
        <div className="flex justify-end print:hidden">
          <button type="button" className="sgo-btn sgo-btn--sm" onClick={() => setAbertos(todosAbertos ? new Set() : new Set(recolhiveis.map((p) => p.id)))} data-testid="alternar-todos">
            {todosAbertos ? <><ChevronUp className="h-3.5 w-3.5" /> Recolher todos</> : <><ChevronDown className="h-3.5 w-3.5" /> Mostrar os itens de todos</>}
          </button>
        </div>
      )}
      {pedidos.map((p) => {
        const recolhivel = recolherAtendidos && !buscando && p.status === 'ATENDIDO' && p.secoes.length > 0;
        const aberto = !recolhivel || abertos.has(p.id);
        const tempo = tempoDeAtendimento(p.sentAt, p.attendedAt);
        const itens = p.secoes.reduce((n, s) => n + s.lines.length, 0);
        return (
        <Card key={p.id} className="relative overflow-hidden p-3 pl-5 sm:p-4 sm:pl-6" data-testid="pedido-recebido" data-status={p.status}>
          <span aria-hidden className={`absolute inset-y-0 left-0 w-1.5 ${FAIXA[p.status]}`} />
          <CabecalhoDoPedido pedido={p} />
          <div className="mt-2 flex flex-wrap gap-2 print:hidden">
            <Link href={`/modulos/pedidos/recebidos/${p.id}`} className="sgo-btn sgo-btn--sm" data-testid={`abrir-${p.id}`}><ExternalLink className="h-3.5 w-3.5" /> Abrir</Link>
            <Link href={`/modulos/pedidos/recebidos/${p.id}?imprimir=1`} target="_blank" className="sgo-btn sgo-btn--sm" data-testid={`imprimir-${p.id}`}><Printer className="h-3.5 w-3.5" /> Imprimir</Link>
            {recolhivel && (
              <button type="button" className="sgo-btn sgo-btn--sm" aria-expanded={aberto} onClick={() => alternar(p.id)} data-testid={`ver-itens-${p.id}`}>
                {aberto ? <><ChevronUp className="h-3.5 w-3.5" /> Recolher</> : <><ChevronDown className="h-3.5 w-3.5" /> Ver os {itens} {itens === 1 ? 'item' : 'itens'}</>}
              </button>
            )}
            {tempo && <span className="sgo-tag" data-testid="tempo-de-atendimento" title="Do envio ao atendimento de todos os setores"><Clock className="h-3 w-3" /> atendido em {tempo}</span>}
          </div>
          {recolhivel && !aberto && (
            <ul className="mt-3 flex flex-wrap gap-2" data-testid="resumo-dos-setores">
              {p.secoes.map((s) => (
                <li key={s.id} className="rounded-lg border border-line bg-sunken px-3 py-1.5 text-xs text-ink-700">
                  <span className="font-semibold text-ink-900">{s.sectorName.toUpperCase()}</span> · {rotuloDoDestino(s.destination)} · {s.lines.length} {s.lines.length === 1 ? 'item' : 'itens'}{s.attendedByName ? ` · ${s.attendedByName}` : ''}
                </li>
              ))}
            </ul>
          )}
          {aberto && (
          <div className="mt-3">
            <BlocosDoPedido
              pedido={p}
              mostrarLinha={mostrarLinha}
              acoesDaSecao={podeMarcar ? (s) => (
                <span className="inline-flex gap-1">
                  {s.status === 'ENVIADO' && <Button size="sm" variant="outline" disabled={busy !== ''} onClick={() => chamar({ acao: 'separar', sectionId: s.id }, s.id)} data-testid={`separar-${s.id}`}><PackageOpen className="h-3.5 w-3.5" /> Em separação</Button>}
                  {s.status !== 'ATENDIDO' && <Button size="sm" disabled={busy !== ''} onClick={() => chamar({ acao: 'atender', sectionId: s.id }, s.id)} data-testid={`atender-${s.id}`}><PackageCheck className="h-3.5 w-3.5" /> Atendido</Button>}
                </span>
              ) : undefined}
              acaoDaLinha={podeMarcar && setores.length > 1 ? (s, i) => (s.status === 'ATENDIDO' ? null : (
                <MoverLinha secao={s} indice={i} setores={setores} busy={busy !== ''} onMover={(paraSectorId) => chamar({ acao: 'mover', sectionId: s.id, linha: i, paraSectorId }, `${s.id}:${i}`)} />
              )) : undefined}
            />
          </div>
          )}
        </Card>
        );
      })}
    </div>
  );
}

/** "Mover" numa linha: abre a escolha do setor de destino (os outros setores ativos) e confirma. */
function MoverLinha({ secao, indice, setores, busy, onMover }: { secao: SecaoDoPedido; indice: number; setores: SetorParaPedido[]; busy: boolean; onMover: (paraSectorId: string) => Promise<boolean> }) {
  const [aberto, setAberto] = useState(false);
  const [alvo, setAlvo] = useState('');
  const opcoes = setores.filter((s) => s.id !== secao.sectorId).map((s) => ({ value: s.id, label: s.name, hint: rotuloDoDestino(s.destination) }));
  if (!aberto) {
    return <button type="button" className="ml-2 inline-flex items-center gap-1 align-middle text-xs font-semibold text-brand hover:underline print:hidden" onClick={() => setAberto(true)} data-testid={`mover-${secao.id}-${indice}`} title="Este item está no setor errado? Mova para o setor certo"><ArrowRightLeft className="h-3 w-3" /> Mover</button>;
  }
  return (
    <span className="mt-1 flex flex-wrap items-center gap-2 print:hidden" data-testid={`mover-form-${secao.id}-${indice}`}>
      <span className="w-56"><Select aria-label="Setor de destino" size="sm" value={alvo || null} onValueChange={setAlvo} placeholder="Para qual setor?" options={opcoes} searchable={opcoes.length > 6} /></span>
      <Button size="sm" disabled={busy || !alvo} onClick={async () => { if (await onMover(alvo)) { setAberto(false); setAlvo(''); } }} data-testid={`confirmar-mover-${secao.id}-${indice}`}><Check className="h-3.5 w-3.5" /> Mover</Button>
      <Button size="sm" variant="ghost" disabled={busy} onClick={() => { setAberto(false); setAlvo(''); }} aria-label="Cancelar"><X className="h-3.5 w-3.5" /></Button>
    </span>
  );
}
