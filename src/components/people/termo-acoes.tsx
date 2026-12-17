'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { RefreshCw, XCircle, Copy, Check } from 'lucide-react';
import { SgoModal } from '@/components/sgo/sgo-modal';
import { Input } from '@/components/ui/input';

/** Copia o link de assinatura — para mandar ao colaborador pelo WhatsApp da unidade. */
export function CopiarLink({ url, rotulo = 'Copiar link' }: { url: string; rotulo?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button" className="sgo-btn sgo-btn--sm" data-testid="copiar-link"
      onClick={async () => { try { await navigator.clipboard.writeText(url); setOk(true); setTimeout(() => setOk(false), 2500); } catch { window.prompt('Copie o link:', url); } }}
    >
      {ok ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} {ok ? 'Copiado' : rotulo}
    </button>
  );
}

/** Ações do termo pendente: perguntar ao ZapSign agora e cancelar (com motivo). */
export function TermoAcoes({ id, podeCancelar }: { id: string; podeCancelar: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [cancelando, setCancelando] = useState(false);
  const [motivo, setMotivo] = useState('');

  async function chamar(corpo: Record<string, unknown>): Promise<boolean> {
    setBusy(true); setMsg(null);
    try {
      const res = await fetch('/api/termos-escala', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, ...corpo }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { setMsg(d.error ?? 'Falha.'); return false; }
      if (corpo.acao === 'atualizar') setMsg(d.mudou ? 'Situação atualizada.' : 'Nada mudou desde a última consulta.');
      router.refresh();
      return true;
    } finally { setBusy(false); }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 print:hidden">
      <button type="button" className="sgo-btn sgo-btn--sm" disabled={busy} onClick={() => chamar({ acao: 'atualizar' })} data-testid="atualizar-termo">
        <RefreshCw className="h-3.5 w-3.5" /> Atualizar situação
      </button>
      {podeCancelar && (
        <button type="button" className="sgo-btn sgo-btn--sm" disabled={busy} onClick={() => setCancelando(true)} data-testid="abrir-cancelar-termo">
          <XCircle className="h-3.5 w-3.5" /> Cancelar termo
        </button>
      )}
      {msg && <span className="text-xs text-ink-500" role="status">{msg}</span>}
      {cancelando && (
        <SgoModal
          open onClose={() => setCancelando(false)} title="Cancelar este termo?" tone="amber" size="sm"
          subtitle="O documento é cancelado no ZapSign e a escala do colaborador continua como está."
          footer={(
            <>
              <button type="button" className="sgo-btn" onClick={() => setCancelando(false)} disabled={busy}>Voltar</button>
              <button type="button" className="sgo-btn sgo-btn--primary" disabled={busy || motivo.trim().length < 5} data-testid="confirmar-cancelar-termo"
                onClick={async () => { if (await chamar({ acao: 'cancelar', motivo })) setCancelando(false); }}>Cancelar termo</button>
            </>
          )}
        >
          <Input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Por que está cancelando? (obrigatório)" autoFocus />
        </SgoModal>
      )}
    </div>
  );
}
