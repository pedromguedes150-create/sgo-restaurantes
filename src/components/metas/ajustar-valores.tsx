'use client';

import { useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { PencilLine } from 'lucide-react';
import { escreverAjustes, lerValorCheio } from '@/lib/metas/apuracao';
import { formatBRL } from '@/lib/utils';

export interface LinhaDoAjuste { userId: string; name: string; unidades: string; notaPct: number; calculado: number; ajustado: number | null }

/**
 * AJUSTAR O VALOR DE UM GERENTE (v1.241.0). O sistema propõe valor cheio × nota;
 * aqui se troca o valor final de quem for preciso. Campo vazio = fica o
 * calculado. Os ajustes moram na URL (`aj`), como os recolhidos: valem para a
 * tela, o link e o PDF; para guardar, "Salvar para este mês" (v1.243.0).
 */
export function AjustarValores({ linhas }: { linhas: LinhaDoAjuste[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const inicial = Object.fromEntries(linhas.map((l) => [l.userId, l.ajustado != null ? String(l.ajustado).replace('.', ',') : '']));
  const [valores, setValores] = useState<Record<string, string>>(inicial);
  const ajustados = linhas.filter((l) => l.ajustado != null).length;
  const invalidos = linhas.filter((l) => valores[l.userId]?.trim() && valores[l.userId].trim() !== '0' && lerValorCheio(valores[l.userId]) == null);
  const mudou = linhas.some((l) => (valores[l.userId] ?? '') !== inicial[l.userId]);

  function aplicar(vs: Record<string, string>) {
    const mapa = new Map<string, number>();
    for (const l of linhas) {
      const txt = (vs[l.userId] ?? '').trim();
      if (!txt) continue;
      const n = txt === '0' ? 0 : lerValorCheio(txt);
      if (n != null) mapa.set(l.userId, n);
    }
    const p = new URLSearchParams(sp?.toString() ?? '');
    p.delete('imprimir');
    const aj = escreverAjustes(mapa);
    if (aj) p.set('aj', aj); else p.delete('aj');
    router.push(`${pathname}?${p.toString()}`);
  }

  return (
    <details className="sgo-panel sgo-panel--solid print:hidden" open={ajustados > 0} data-testid="ajustar-valores">
      <summary className="flex cursor-pointer flex-wrap items-center gap-2 p-4">
        <PencilLine className="h-4 w-4 shrink-0 text-ink-500" />
        <span className="sgo-type-13 font-semibold text-ink-900">Ajustar valores</span>
        <span className="sgo-type-11 text-ink-500">Troque o valor final de quem precisar; em branco fica o calculado pelo sistema.</span>
        {ajustados > 0 && <span className="sgo-tag sgo-tag--amber" data-testid="qtd-ajustados">{ajustados} ajustado(s)</span>}
      </summary>
      <div className="border-t border-line p-4">
        <ul className="grid gap-x-6 gap-y-2 md:grid-cols-2">
          {linhas.map((l) => (
            <li key={l.userId} className="flex flex-wrap items-center gap-2" data-testid="linha-do-ajuste">
              <div className="min-w-[10rem] flex-1">
                <div className="sgo-type-13 font-semibold text-ink-900">{l.name}</div>
                <div className="sgo-type-11 text-ink-500">{l.unidades} · nota {l.notaPct}% · calculado {formatBRL(l.calculado)}</div>
              </div>
              <label className="sr-only" htmlFor={`aj-${l.userId}`}>Valor final de {l.name}</label>
              <input
                id={`aj-${l.userId}`}
                inputMode="decimal"
                value={valores[l.userId] ?? ''}
                onChange={(e) => setValores((v) => ({ ...v, [l.userId]: e.target.value }))}
                placeholder={formatBRL(l.calculado)}
                className="w-32 rounded-control border border-line bg-surface px-3 py-2 text-sm text-ink-900"
              />
            </li>
          ))}
        </ul>
        {invalidos.length > 0 && <p className="mt-3 sgo-type-11 text-danger" role="alert">Valor inválido em: {invalidos.map((l) => l.name).join(', ')}. Use só números, como 350 ou 412,50.</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className="sgo-btn sgo-btn--primary" disabled={!mudou || invalidos.length > 0} onClick={() => aplicar(valores)} data-testid="aplicar-ajustes">Aplicar valores</button>
          {ajustados > 0 && <button type="button" className="sgo-btn" onClick={() => aplicar({})} data-testid="desfazer-ajustes">Voltar aos valores do sistema</button>}
        </div>
      </div>
    </details>
  );
}
