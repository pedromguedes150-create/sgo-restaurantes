import { Check, X } from 'lucide-react';
import type { Etapa } from '@/lib/candidatos/regras';

/**
 * A linha de etapas do candidato (sem "use client": lista e detalhe usam a mesma).
 * `compacta` = só as bolinhas, para o cartão; a completa traz o nome e a data.
 */
const COR: Record<Etapa['situacao'], string> = {
  concluida: 'bg-success text-on-brand border-success',
  atual: 'bg-warning-bg text-ink-900 border-warning',
  pendente: 'bg-surface text-ink-400 border-line',
  reprovada: 'bg-danger text-on-brand border-danger',
};
const NOME: Record<Etapa['situacao'], string> = { concluida: 'concluída', atual: 'em andamento', pendente: 'pendente', reprovada: 'reprovada' };
const dia = (iso: string | null) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10).split('-').reverse().join('/') : '');

export function LinhaDeEtapas({ etapas, compacta = false }: { etapas: Etapa[]; compacta?: boolean }) {
  if (etapas.length === 0) return null;
  if (compacta) {
    return (
      <ol className="flex flex-wrap items-center gap-1" data-testid="linha-de-etapas" aria-label="Etapas do candidato">
        {etapas.map((e, i) => (
          <li key={i} title={`${e.nome}: ${NOME[e.situacao]}`} data-situacao={e.situacao} className={`h-2 w-6 rounded-full border ${COR[e.situacao]}`}>
            <span className="sr-only">{e.nome}: {NOME[e.situacao]}</span>
          </li>
        ))}
      </ol>
    );
  }
  return (
    <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4" data-testid="linha-do-tempo">
      {etapas.map((e, i) => (
        <li key={i} data-situacao={e.situacao} className="flex items-start gap-2 rounded-card border border-line bg-surface p-2">
          <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold ${COR[e.situacao]}`} aria-hidden>
            {e.situacao === 'concluida' ? <Check className="h-3.5 w-3.5" /> : e.situacao === 'reprovada' ? <X className="h-3.5 w-3.5" /> : i + 1}
          </span>
          <span className="min-w-0">
            <span className="block break-words text-sm font-semibold text-ink-900">{e.nome}</span>
            <span className="block text-xs text-ink-500">{NOME[e.situacao]}{dia(e.em) ? ` · ${dia(e.em)}` : ''}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
