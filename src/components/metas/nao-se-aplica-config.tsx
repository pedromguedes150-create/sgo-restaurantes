'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/ds/select';
import { MultiSelect } from '@/components/ui/multi-select';
import { MOTIVO_MIN_DISPENSA, mesesDaDispensa } from '@/lib/metas/nao-se-aplica-regras';

/**
 * Configuração da Meta — o que NÃO SE APLICA a cada unidade (v1.247.0).
 * Ex.: a lanchonete de Igarapé não tem comandas nem cofre. O componente marcado
 * sai da conta daquela unidade e o peso dele se redistribui entre os demais.
 */
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const rotuloDoMes = (ym: string) => { const [y, m] = ym.split('-').map(Number); return `${MESES[m - 1]}/${y}`; };

export interface DispensaDaUnidade { unitId: string; unitName: string; itens: { key: string; name: string; desde: string }[] }

export function NaoSeAplicaConfig({ unidades, componentes, dispensas, canEdit, mesAtual }: {
  unidades: { id: string; name: string }[];
  /** Só os componentes que hoje têm peso: dispensar o que não pesa não muda nota nenhuma. */
  componentes: { key: string; name: string; peso: number }[];
  dispensas: DispensaDaUnidade[];
  canEdit: boolean;
  mesAtual: string;
}) {
  const router = useRouter();
  const meses = useMemo(() => mesesDaDispensa(mesAtual), [mesAtual]);
  const [unitId, setUnitId] = useState('');
  const [marcados, setMarcados] = useState<string[]>([]);
  const [desde, setDesde] = useState(meses[0]);
  const [motivo, setMotivo] = useState('');
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  function escolherUnidade(id: string) {
    setUnitId(id); setErro(null); setOk(false);
    setMarcados(dispensas.find((d) => d.unitId === id)?.itens.map((i) => i.key) ?? []);
  }

  async function salvar() {
    setBusy(true); setErro(null); setOk(false);
    try {
      const res = await fetch('/api/metas/nao-se-aplica', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ unitId, componentes: marcados, desde, motivo: motivo.trim() }) });
      if (res.ok) { setOk(true); setMotivo(''); router.refresh(); return; }
      const d = await res.json().catch(() => ({}));
      setErro(d.error ?? 'Não foi possível gravar.');
    } catch { setErro('Falha de conexão.'); } finally { setBusy(false); }
  }

  const pesoTotal = componentes.reduce((n, c) => n + c.peso, 0);
  const pesoFora = componentes.filter((c) => marcados.includes(c.key)).reduce((n, c) => n + c.peso, 0);

  return (
    <div className="space-y-4" data-testid="nao-se-aplica-config">
      {dispensas.length === 0 ? (
        <p className="text-sm text-ink-500" data-testid="sem-dispensas">Hoje todos os componentes valem para todas as unidades.</p>
      ) : (
        <ul className="space-y-2" data-testid="lista-de-dispensas">
          {dispensas.map((d) => (
            <li key={d.unitId} className="rounded-lg border border-line p-3 text-sm">
              <span className="font-semibold text-ink-900">{d.unitName}</span>
              <span className="text-ink-700"> — não se aplica: {d.itens.map((i) => `${i.name} (desde ${rotuloDoMes(i.desde)})`).join(' · ')}</span>
            </li>
          ))}
        </ul>
      )}

      {canEdit && (
        <div className="grid grid-cols-1 gap-3 rounded-lg border border-line bg-sunken p-3 md:grid-cols-2">
          <Select label="Unidade" size="sm" value={unitId} onValueChange={escolherUnidade} searchable placeholder="Escolha a unidade"
            options={unidades.map((u) => ({ value: u.id, label: u.name }))} />
          <div>
            <p className="mb-1 text-xs font-semibold text-ink-700">O que NÃO se aplica a ela</p>
            <MultiSelect options={componentes.map((c) => ({ value: c.key, label: `${c.name} · peso ${c.peso}` }))} selected={marcados} onChange={setMarcados}
              placeholder="Tudo se aplica" allLabel="todos" disabled={!unitId} />
          </div>
          <Select label="Vale a partir de" size="sm" value={desde} onValueChange={setDesde}
            options={meses.map((m) => ({ value: m, label: rotuloDoMes(m) }))} />
          <div>
            <p className="mb-1 text-xs font-semibold text-ink-700">Motivo (fica no histórico)</p>
            <Input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: lanchonete não usa comandas nem cofre" maxLength={500} aria-label="Motivo" />
          </div>
          <p className="text-xs text-ink-500 md:col-span-2" data-testid="efeito-da-dispensa">
            {unitId && pesoFora > 0
              ? <>A unidade passa a ser medida sobre <b>{pesoTotal - pesoFora}</b> dos {pesoTotal} pontos em vigor: o peso do que não se aplica é repartido entre os demais componentes.</>
              : <>O componente marcado sai da conta da unidade e o peso dele é repartido entre os demais. Componente que já estava marcado mantém o mês em que começou.</>}
          </p>
          {erro && <p className="text-sm text-danger md:col-span-2" role="alert">{erro}</p>}
          {ok && <p className="text-sm text-success md:col-span-2" data-testid="dispensa-gravada">Gravado. As notas da unidade já são calculadas sem esses componentes.</p>}
          <div className="md:col-span-2">
            <Button size="sm" disabled={busy || !unitId || motivo.trim().length < MOTIVO_MIN_DISPENSA} onClick={salvar} data-testid="salvar-dispensa">
              {busy ? 'Gravando…' : 'Salvar para esta unidade'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
