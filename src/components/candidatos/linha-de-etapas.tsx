import { Check, X } from 'lucide-react';
import { progressoDasEtapas, type Etapa } from '@/lib/candidatos/regras';

/**
 * As etapas do candidato (sem "use client": lista, vaga e detalhe usam a mesma).
 * `compacta` = a barra em segmentos do cartão, com "N de M etapas";
 * a completa é o passo a passo: em linha no computador, em coluna no celular.
 */
const COR: Record<Etapa['situacao'], string> = {
  concluida: 'bg-success border-success',
  atual: 'bg-warning border-warning',
  pendente: 'bg-sunken border-line',
  reprovada: 'bg-danger border-danger',
};
const BOLA: Record<Etapa['situacao'], string> = {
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
    const p = progressoDasEtapas(etapas);
    return (
      <div data-testid="linha-de-etapas">
        <ol className="flex items-center gap-1" aria-label="Etapas do candidato">
          {etapas.map((e, i) => (
            <li key={i} title={`${e.nome}: ${NOME[e.situacao]}`} data-situacao={e.situacao} className={`h-2 min-w-0 flex-1 rounded-full border ${COR[e.situacao]}`}>
              <span className="sr-only">{e.nome}: {NOME[e.situacao]}</span>
            </li>
          ))}
        </ol>
        <p className="mt-1 text-[11px] text-ink-500" data-testid="progresso-das-etapas">{p.feitas} de {p.total} etapas concluídas</p>
      </div>
    );
  }
  return (
    <ol className="flex flex-col gap-0 md:flex-row md:gap-0" data-testid="linha-do-tempo">
      {etapas.map((e, i) => {
        const ultima = i === etapas.length - 1;
        return (
          <li key={i} data-situacao={e.situacao} className="relative flex min-w-0 flex-1 gap-3 pb-4 md:flex-col md:items-center md:gap-2 md:pb-0 md:text-center">
            {/* o fio que liga uma etapa à seguinte: vertical no celular, horizontal no computador */}
            {!ultima && <span aria-hidden className={`absolute left-4 top-8 bottom-0 w-px md:left-1/2 md:top-4 md:bottom-auto md:h-px md:w-full ${e.situacao === 'concluida' ? 'bg-success' : 'bg-line'}`} />}
            <span className={`relative z-[1] flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold ${BOLA[e.situacao]} ${e.situacao === 'atual' ? 'shadow-sgo-card' : ''}`} aria-hidden>
              {e.situacao === 'concluida' ? <Check className="h-4 w-4" /> : e.situacao === 'reprovada' ? <X className="h-4 w-4" /> : i + 1}
            </span>
            <span className="min-w-0 md:px-1">
              <span className={`block break-words text-xs leading-tight ${e.situacao === 'pendente' ? 'text-ink-500' : 'font-semibold text-ink-900'}`}>{e.nome}</span>
              <span className={`block text-[11px] ${e.situacao === 'atual' ? 'font-semibold text-warning' : e.situacao === 'reprovada' ? 'font-semibold text-danger' : 'text-ink-500'}`}>{NOME[e.situacao]}{dia(e.em) ? ` · ${dia(e.em)}` : ''}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** A cápsula com as iniciais (lista e cabeçalho do detalhe). */
export function Iniciais({ texto, destaque = false, grande = false }: { texto: string; destaque?: boolean; grande?: boolean }) {
  return (
    <span aria-hidden className={`flex shrink-0 items-center justify-center rounded-full font-bold ${grande ? 'h-12 w-12 text-sm' : 'h-10 w-10 text-xs'} ${destaque ? 'bg-brand text-on-brand' : 'bg-brand-tint text-brand'}`}>
      {texto}
    </span>
  );
}
