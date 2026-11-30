'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { RefreshCw, Star, XCircle } from 'lucide-react';
import { Banner } from '@/components/ui/ds/banner';

const AREA = 'w-full rounded-control border border-line-strong bg-surface px-3 py-2 text-sm text-ink-900 placeholder:text-ink-400 focus:border-brand focus:outline-none';

/**
 * As ações de quem pediu (avaliar, cancelar) e do administrador (tentar de
 * novo). O servidor confere quem pode; aqui só se mostra o que faz sentido.
 */
export function AcoesDoPedido({ id, avaliar, notaMinima, cancelar, tentar, area }: { id: string; avaliar: boolean; notaMinima: number; cancelar: boolean; tentar: boolean; area: string }) {
  const router = useRouter();
  const [nota, setNota] = useState(0);
  const [comentario, setComentario] = useState('');
  const [motivo, setMotivo] = useState('');
  const [cancelando, setCancelando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [ok, setOk] = useState('');

  async function agir(corpo: Record<string, unknown>, feito: string) {
    setOcupado(true); setErro(''); setOk('');
    try {
      const res = await fetch(`/api/servicos/${id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { setErro(d.error ?? 'Não foi possível concluir.'); return; }
      setOk(feito); setCancelando(false);
      router.refresh();
    } catch {
      setErro('Sem conexão. Tente de novo.');
    } finally {
      setOcupado(false);
    }
  }

  if (!avaliar && !cancelar && !tentar) return null;
  const baixa = nota > 0 && nota < notaMinima;

  return (
    <section className="space-y-3" data-testid="acoes-do-pedido">
      {erro && <Banner tone="danger" title={erro} />}
      {ok && <Banner tone="success" title={ok} />}

      {avaliar && (
        <div className="sgo-panel sgo-panel--solid space-y-3 border-brand p-4" data-testid="avaliacao">
          <p className="sgo-type-17 font-semibold text-ink-900">Serviço concluído: avalie, por favor</p>
          <div className="flex gap-1" role="radiogroup" aria-label="Nota de 1 a 5">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={nota === n} aria-label={`${n} estrela${n > 1 ? 's' : ''}`} onClick={() => setNota(n)} className="p-2" data-testid={`estrela-${n}`}>
                <Star className={`h-8 w-8 ${n <= nota ? 'fill-current text-warning' : 'text-ink-400'}`} />
              </button>
            ))}
          </div>
          <textarea className={AREA} rows={3} maxLength={1000} value={comentario} onChange={(e) => setComentario(e.target.value)} placeholder={baixa ? 'Conte o que ficou errado para a equipe voltar e resolver' : 'Comentário (opcional)'} aria-label="Comentário da avaliação" />
          {baixa && <p className="text-xs text-warning">Com nota abaixo de {notaMinima} o comentário é obrigatório e o pedido volta para {area}.</p>}
          <button type="button" className="sgo-btn sgo-btn--primary" disabled={ocupado || nota === 0} onClick={() => agir({ acao: 'avaliar', nota, comentario }, 'Avaliação enviada. Obrigado!')} data-testid="enviar-avaliacao">Enviar avaliação</button>
        </div>
      )}

      {tentar && (
        <button type="button" className="sgo-btn" disabled={ocupado} onClick={() => agir({ acao: 'tentar' }, 'De volta na fila: o SGO tenta agora.')} data-testid="tentar-de-novo"><RefreshCw className="h-4 w-4" /> Tentar de novo</button>
      )}

      {cancelar && !cancelando && (
        <button type="button" className="sgo-btn" disabled={ocupado} onClick={() => setCancelando(true)} data-testid="abrir-cancelar"><XCircle className="h-4 w-4" /> Cancelar pedido</button>
      )}
      {cancelar && cancelando && (
        <div className="sgo-panel sgo-panel--solid space-y-2 p-4">
          <p className="text-sm font-semibold text-ink-900">Por que cancelar?</p>
          <textarea className={AREA} rows={2} maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} aria-label="Motivo do cancelamento" />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="sgo-btn sgo-btn--primary" disabled={ocupado || motivo.trim().length < 5} onClick={() => agir({ acao: 'cancelar', motivo }, 'Pedido cancelado.')} data-testid="confirmar-cancelar">Confirmar cancelamento</button>
            <button type="button" className="sgo-btn" disabled={ocupado} onClick={() => setCancelando(false)}>Voltar</button>
          </div>
        </div>
      )}
    </section>
  );
}
