import { Check, X } from 'lucide-react';
import { ETAPAS, comQuemEsta, duracao, fasesDaVaga, tituloDoMomento, type Alerta, type Posicao } from '@/lib/vagas/acompanhamento';
import type { Tom } from '@/lib/vagas/curriculo-situacao';

/**
 * A barra das 11 etapas (sem estado, serve à lista e ao detalhe): verde = feita,
 * bordô = onde está, vermelho = devolvida / não chegou, cinza = pendente.
 */
export function BarraDeAndamento({ p }: { p: Posicao }) {
  return (
    <div className="flex gap-0.5" role="img" aria-label={`Etapa ${p.etapa} de ${ETAPAS.length}: ${p.nome}`} data-testid="barra-de-andamento">
      {ETAPAS.map((e) => {
        const feita = p.estado === 'concluida' || e.n < p.etapa;
        const atual = p.estado !== 'concluida' && e.n === p.etapa;
        const cor = feita ? 'bg-success' : atual ? (p.estado === 'devolvida' || p.estado === 'nao-chegou' ? 'bg-danger' : p.estado === 'cancelada' ? 'bg-ink-400' : 'bg-brand') : 'bg-line-strong';
        return <span key={e.n} title={`${e.n}. ${e.nome}`} className={`h-2 min-w-0 flex-1 rounded-pill ${cor}`} />;
      })}
    </div>
  );
}

export function SelosDeAlerta({ alertas }: { alertas: Alerta[] }) {
  if (alertas.length === 0) return null;
  return (
    <span className="flex flex-wrap gap-1">
      {alertas.map((a) => (
        <span key={a.chave} data-testid={`alerta-${a.chave}`} className={`rounded-pill px-2 py-0.5 text-xs font-semibold ${a.nivel === 'vermelho' ? 'bg-danger-bg text-danger' : 'bg-warning-bg text-warning'}`}>{a.texto}</span>
      ))}
    </span>
  );
}

const TOM: Record<Tom | 'brand', string> = {
  info: 'bg-info-bg text-info',
  brand: 'bg-brand-tint text-brand',
  success: 'bg-success-bg text-success',
  danger: 'bg-danger-bg text-danger',
  warning: 'bg-warning-bg text-warning',
  neutral: 'bg-sunken text-ink-700',
};

/** Selo colorido pelo tom (situação do currículo, "com quem está"). */
export function Selo({ tom, children, testId }: { tom: Tom; children: React.ReactNode; testId?: string }) {
  return <span data-testid={testId} className={`inline-flex items-center gap-1 whitespace-nowrap rounded-pill px-2 py-0.5 text-xs font-semibold ${TOM[tom]}`}>{children}</span>;
}

/** "Com o RH", "Com o supervisor", "Concluída"… */
export function ComQuemEsta({ p }: { p: Posicao }) {
  const c = comQuemEsta(p);
  return <Selo tom={c.tom} testId="com-quem-esta">{c.texto}</Selo>;
}

/**
 * v1.249.0 — A TRILHA: as 7 fases com nome, uma ao lado da outra. Diz onde a
 * vaga está sem abrir o detalhe. No celular os nomes somem das fases que não
 * são a atual (a bolinha fica), para caber numa linha.
 */
export function TrilhaDeFases({ p }: { p: Posicao }) {
  const fases = fasesDaVaga(p);
  return (
    <ol className="flex w-full items-start" aria-label={`Fase atual: ${p.nome}`} data-testid="trilha-de-fases">
      {fases.map((f, i) => {
        const bola =
          f.situacao === 'feita' ? 'bg-success text-on-brand border-success'
          : f.situacao === 'atual' ? 'bg-brand text-on-brand border-brand ring-4 ring-brand/15'
          : f.situacao === 'parada' ? 'bg-danger text-on-brand border-danger ring-4 ring-danger/15'
          : f.situacao === 'cancelada' ? 'bg-ink-400 text-on-brand border-ink-400'
          : 'bg-surface text-ink-400 border-line-strong';
        const linha = f.situacao === 'feita' ? 'bg-success' : 'bg-line-strong';
        const ativa = f.situacao === 'atual' || f.situacao === 'parada' || f.situacao === 'cancelada';
        return (
          <li key={f.chave} className="relative flex min-w-0 flex-1 flex-col items-center" data-fase={f.chave} data-situacao={f.situacao}>
            {i < fases.length - 1 && <span aria-hidden className={`absolute left-1/2 top-3 h-0.5 w-full ${linha}`} />}
            <span className={`relative z-[1] flex h-6 w-6 items-center justify-center rounded-pill border-2 text-xs font-bold ${bola}`}>
              {f.situacao === 'feita' ? <Check className="h-3.5 w-3.5" /> : f.situacao === 'parada' || f.situacao === 'cancelada' ? <X className="h-3.5 w-3.5" /> : i + 1}
            </span>
            <span className={`mt-1 px-0.5 text-center sgo-type-11 leading-tight ${ativa ? 'font-bold text-ink-900' : f.situacao === 'feita' ? 'hidden text-ink-700 sm:block' : 'hidden text-ink-500 sm:block'}`}>{f.nome}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** O quadro "Agora": o momento, há quanto tempo, o que se espera de quem, e os alertas. */
export function Andamento({ p, alertas, agora, extra, candidato }: { p: Posicao; alertas: Alerta[]; agora: number; extra?: string | null; candidato?: string | null }) {
  const ha = duracao(agora - new Date(p.desde).getTime());
  return (
    <div className="space-y-1" data-testid="andamento">
      <p className="text-sm text-ink-900"><b>{tituloDoMomento(p)}</b> <span className="text-xs text-ink-500">· há {ha}</span></p>
      {p.aguardando && <p className="text-xs text-ink-700">Aguardando — <b>{p.aguardando.quem}</b>: {p.aguardando.oQue}</p>}
      {candidato && <p className="text-xs text-ink-700">Candidato: <b>{candidato}</b></p>}
      <SelosDeAlerta alertas={alertas} />
      {extra && <p className="text-xs font-semibold text-warning">{extra}</p>}
    </div>
  );
}
