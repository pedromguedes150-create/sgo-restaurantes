'use client';

import { useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { EyeOff } from 'lucide-react';
import { MultiSelect, type MultiOption } from '@/components/ui/multi-select';

/**
 * RECOLHER UNIDADES E GERENTES DA APURAÇÃO (v1.241.0). Quem é marcado aqui sai
 * do relatório e de todos os números dele (médias, pontos, bonificação). O que
 * está recolhido mora na URL (`foraU`, `foraG`): o PDF e o link que se manda
 * saem iguais à tela. Para guardar, "Salvar para este mês" (v1.243.0).
 */
export function RecolherNaApuracao({ unidades, gerentes, foraUnidades, foraGerentes }: {
  unidades: MultiOption[];
  gerentes: MultiOption[];
  foraUnidades: string[];
  foraGerentes: string[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [u, setU] = useState(foraUnidades);
  const [g, setG] = useState(foraGerentes);
  const mudou = u.join() !== foraUnidades.join() || g.join() !== foraGerentes.join();

  function aplicar(us: string[], gs: string[]) {
    const p = new URLSearchParams(sp?.toString() ?? '');
    p.delete('imprimir');
    if (us.length) p.set('foraU', us.join(',')); else p.delete('foraU');
    if (gs.length) p.set('foraG', gs.join(',')); else p.delete('foraG');
    router.push(`${pathname}?${p.toString()}`);
  }

  return (
    <div className="sgo-panel sgo-panel--solid print:hidden" data-testid="recolher-na-apuracao">
      <div className="flex flex-wrap items-end gap-3 p-4">
        <div className="flex min-w-[10rem] flex-1 items-center gap-2 self-center">
          <EyeOff className="h-4 w-4 shrink-0 text-ink-500" />
          <div>
            <div className="sgo-type-13 font-semibold text-ink-900">Recolher da apuração</div>
            <div className="sgo-type-11 text-ink-500">Quem for marcado sai do relatório, das médias e do total da bonificação.</div>
          </div>
        </div>
        <div className="w-full sm:w-64" data-testid="recolher-unidades">
          <span className="sgo-label">Unidades</span>
          <MultiSelect options={unidades} selected={u} onChange={setU} placeholder="Nenhuma recolhida" searchable />
        </div>
        <div className="w-full sm:w-72" data-testid="recolher-gerentes">
          <span className="sgo-label">Gerentes</span>
          <MultiSelect options={gerentes} selected={g} onChange={setG} placeholder="Nenhum recolhido" searchable allLabel="todos" />
        </div>
        <div className="flex gap-2">
          <button type="button" className="sgo-btn sgo-btn--primary" disabled={!mudou} onClick={() => aplicar(u, g)} data-testid="aplicar-recolher">Aplicar</button>
          {(foraUnidades.length > 0 || foraGerentes.length > 0) && (
            <button type="button" className="sgo-btn" onClick={() => { setU([]); setG([]); aplicar([], []); }} data-testid="mostrar-todos">Mostrar todos</button>
          )}
        </div>
      </div>
    </div>
  );
}
