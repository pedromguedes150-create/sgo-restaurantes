'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Banner } from '@/components/ui/ds/banner';
import { StatusBadge } from '@/components/ui/ds/status-badge';
import { shortUnitName } from '@/lib/unit-name';
import { rotuloDoTipo, sistemaDoTipo, type TipoDePedido } from '@/lib/servicos/regras';

export interface DestinoAdmin {
  tipo: TipoDePedido; ativo: boolean; urlBase: string | null; temChave: boolean; chaveEm: string | null;
  fotoObrigatoria: boolean; prazoAvaliacaoDias: number; notaMinima: number;
  dePara: Record<string, string>;
}

const emBR = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

async function postar(corpo: Record<string, unknown>): Promise<string | null> {
  try {
    const res = await fetch('/api/servicos/destinos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
    const d = await res.json().catch(() => ({}));
    return res.ok ? null : (d.error ?? 'Não foi possível salvar.');
  } catch {
    return 'Sem conexão. Tente de novo.';
  }
}

function Destino({ d, unidades, podeEditar }: { d: DestinoAdmin; unidades: { id: string; name: string }[]; podeEditar: boolean }) {
  const router = useRouter();
  const [ativo, setAtivo] = useState(d.ativo);
  const [urlBase, setUrlBase] = useState(d.urlBase ?? '');
  const [chave, setChave] = useState('');
  const [foto, setFoto] = useState(d.fotoObrigatoria);
  const [prazo, setPrazo] = useState(String(d.prazoAvaliacaoDias));
  const [minima, setMinima] = useState(String(d.notaMinima));
  const [nomes, setNomes] = useState<Record<string, string>>(d.dePara);
  const [msg, setMsg] = useState<{ tom: 'success' | 'danger'; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function salvar() {
    setOcupado(true); setMsg(null);
    const erro = await postar({ tipo: d.tipo, ativo, urlBase, chave, fotoObrigatoria: foto, prazoAvaliacaoDias: Number(prazo), notaMinima: Number(minima) });
    setOcupado(false);
    if (erro) { setMsg({ tom: 'danger', texto: erro }); return; }
    setChave(''); setMsg({ tom: 'success', texto: 'Destino salvo.' });
    router.refresh();
  }
  async function salvarNome(unitId: string) {
    const erro = await postar({ acao: 'depara', tipo: d.tipo, unitId, nome: nomes[unitId] ?? '' });
    setMsg(erro ? { tom: 'danger', texto: erro } : { tom: 'success', texto: 'De-para salvo.' });
    if (!erro) router.refresh();
  }

  return (
    <section className="sgo-panel sgo-panel--solid space-y-4 p-4" data-testid={`destino-${d.tipo}`}>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="sgo-type-17 font-semibold text-ink-900">{rotuloDoTipo(d.tipo)} <span className="font-normal text-ink-500">→ {sistemaDoTipo(d.tipo)}</span></h2>
        <StatusBadge tone={d.ativo ? 'success' : 'neutral'}>{d.ativo ? 'Ligado' : 'Desligado — aparece como "Em breve"'}</StatusBadge>
      </header>
      {msg && <Banner tone={msg.tom} title={msg.texto} />}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div>
          <Label>URL base</Label>
          <Input value={urlBase} disabled={!podeEditar} onChange={(e) => setUrlBase(e.target.value)} placeholder="https://sge.sgogeral.com/api/publico/sgo" />
        </div>
        <div>
          <Label>Chave</Label>
          <Input type="password" autoComplete="new-password" value={chave} disabled={!podeEditar} onChange={(e) => setChave(e.target.value)} placeholder={d.temChave ? 'Deixe em branco para manter a atual' : 'Cole a chave recebida da área'} />
          <p className="mt-1 text-xs text-ink-500">{d.temChave && d.chaveEm ? `Chave cadastrada em ${emBR(d.chaveEm)}. Ela fica cifrada e não é mostrada de novo.` : 'Nenhuma chave cadastrada.'}</p>
        </div>
        <div>
          <Label>Prazo de avaliação (dias)</Label>
          <Input inputMode="numeric" value={prazo} disabled={!podeEditar} onChange={(e) => setPrazo(e.target.value)} />
        </div>
        <div>
          <Label>Nota mínima (abaixo dela o pedido reabre)</Label>
          <Input inputMode="numeric" value={minima} disabled={!podeEditar} onChange={(e) => setMinima(e.target.value)} />
        </div>
      </div>

      <div className="flex flex-wrap gap-4">
        <label className="flex min-h-12 items-center gap-2 text-sm text-ink-900"><input type="checkbox" checked={ativo} disabled={!podeEditar} onChange={(e) => setAtivo(e.target.checked)} data-testid={`ativo-${d.tipo}`} /> Destino ligado</label>
        <label className="flex min-h-12 items-center gap-2 text-sm text-ink-900"><input type="checkbox" checked={foto} disabled={!podeEditar} onChange={(e) => setFoto(e.target.checked)} /> Foto obrigatória</label>
      </div>
      {podeEditar && <button type="button" className="sgo-btn sgo-btn--primary" disabled={ocupado} onClick={salvar} data-testid={`salvar-${d.tipo}`}>{ocupado ? 'Salvando…' : 'Salvar destino'}</button>}

      <details>
        <summary className="cursor-pointer text-sm font-semibold text-brand">De-para de unidades ({Object.keys(d.dePara).length} de {unidades.length} com nome próprio)</summary>
        <p className="mt-2 text-xs text-ink-500">Como cada unidade se chama no {sistemaDoTipo(d.tipo)}. Em branco, vai o nome do cadastro do SGO (e o CNPJ, quando a unidade tem).</p>
        <ul className="mt-2 space-y-2">
          {unidades.map((u) => (
            <li key={u.id} className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[minmax(10rem,1fr)_2fr_auto]">
              <span className="break-words text-sm text-ink-900">{shortUnitName(u.name)}</span>
              <Input aria-label={`Nome de ${shortUnitName(u.name)} no destino`} value={nomes[u.id] ?? ''} disabled={!podeEditar} onChange={(e) => setNomes((x) => ({ ...x, [u.id]: e.target.value }))} placeholder="Nome no sistema de destino" />
              {podeEditar && <button type="button" className="sgo-btn sgo-btn--sm" onClick={() => salvarNome(u.id)}>Salvar</button>}
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}

/** Configurações → Destinos dos pedidos de serviço: uma linha por tipo, com URL, chave, regras e o de-para. */
export function DestinosAdmin({ destinos, unidades, podeEditar }: { destinos: DestinoAdmin[]; unidades: { id: string; name: string }[]; podeEditar: boolean }) {
  return <div className="space-y-4">{destinos.map((d) => <Destino key={d.tipo} d={d} unidades={unidades} podeEditar={podeEditar} />)}</div>;
}
