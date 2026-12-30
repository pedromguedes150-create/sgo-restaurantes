'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Select } from '@/components/ui/ds/select';
import { Button } from '@/components/ui/button';
import { ROTULO_DA_ORIGEM, type Origem } from '@/lib/vagas/vaga-candidatos';

/**
 * QUAL VAGA este candidato preenche (v1.261.0). O SGO liga sozinho (o que o RH
 * mandou, ou a vaga da mesma unidade e cargo); aqui o gerente confere e, se
 * estiver errado, escolhe — a escolha dele vence as outras duas.
 */
export function VagaDoCandidato({ unidadeId, candidatoId, atual, opcoes, podeEditar }: {
  unidadeId: string; candidatoId: string;
  atual: { vagaId: string; origem: Origem } | null;
  opcoes: { id: string; rotulo: string }[];
  podeEditar: boolean;
}) {
  const router = useRouter();
  const [vagaId, setVagaId] = useState(atual?.vagaId ?? '');
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const mudou = vagaId !== (atual?.vagaId ?? '');
  const ligada = opcoes.find((o) => o.id === atual?.vagaId);

  async function salvar() {
    setOcupado(true); setErro(null); setOk(false);
    try {
      const res = await fetch(`/api/candidatos/${unidadeId}/${encodeURIComponent(candidatoId)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tipo: 'vaga', vagaId: vagaId || null }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { setErro(d.error ?? 'Não foi possível salvar.'); return; }
      setOk(true);
      router.refresh();
    } catch { setErro('Não foi possível salvar. Tente de novo.'); } finally { setOcupado(false); }
  }

  if (opcoes.length === 0 && !atual) return null;
  return (
    <section className="sgo-panel sgo-panel--solid space-y-2 p-4" data-testid="vaga-do-candidato">
      <h2 className="text-sm font-bold text-ink-900">Vaga que este candidato preenche</h2>
      {atual ? (
        <p className="text-xs text-ink-500">
          Ligado a {ligada ? <Link href={`/modulos/vagas/${atual.vagaId}`} className="font-semibold text-brand">{ligada.rotulo}</Link> : 'uma vaga'} — {ROTULO_DA_ORIGEM[atual.origem]}.
        </p>
      ) : (
        <p className="text-xs text-ink-500">Ainda sem vaga ligada. O SGO liga sozinho quando há uma vaga da mesma unidade e cargo; você também pode escolher.</p>
      )}
      {podeEditar && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <Select label="Vaga" value={vagaId} onValueChange={(v) => { setVagaId(v); setOk(false); }} options={[{ value: '', label: '— deixar o SGO decidir —' }, ...opcoes.map((o) => ({ value: o.id, label: o.rotulo }))]} />
          </div>
          <Button onClick={salvar} disabled={!mudou || ocupado} data-testid="salvar-vaga-do-candidato">{ocupado ? 'Salvando…' : 'Salvar'}</Button>
        </div>
      )}
      {erro && <p role="alert" className="text-xs font-semibold text-danger">{erro}</p>}
      {ok && <p className="text-xs font-semibold text-success">Salvo. A vaga já acompanha este candidato.</p>}
    </section>
  );
}
