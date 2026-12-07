'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CircleCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * "Sem sobra hoje" (v1.248.0): o dia em que não houve desperdício é DECLARADO —
 * conta como dia lançado na meta, com o nome de quem declarou. Dois toques para
 * declarar (não é botão para apertar por engano) e um "Desfazer" no mesmo dia.
 * Some quando o dia já tem lançamento: aí não há o que declarar.
 */
export function SemSobraHoje({ unitId, operationalDate, declarado, temLancamento, rotuloDoDia = 'hoje' }: {
  unitId: string;
  operationalDate: string;
  declarado: { porQuem: string; hora: string } | null;
  temLancamento: boolean;
  rotuloDoDia?: string;
}) {
  const router = useRouter();
  const [confirmando, setConfirmando] = useState(false);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(acao: 'declarar' | 'desfazer') {
    setBusy(true); setErro(null);
    try {
      const res = await fetch('/api/waste/sem-sobra', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ unitId, acao, operationalDate }) });
      if (res.ok) { setConfirmando(false); router.refresh(); return; }
      const d = await res.json().catch(() => ({}));
      setErro(d.error ?? 'Não foi possível gravar.');
    } catch { setErro('Falha de conexão.'); } finally { setBusy(false); }
  }

  if (temLancamento) return null;

  if (declarado) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-success-bg p-3" data-testid="sem-sobra-declarado">
        <p className="flex min-w-[10rem] flex-1 items-center gap-2 text-sm text-ink-900">
          <CircleCheck className="h-4 w-4 shrink-0 text-success" />
          <span><b>Sem sobra {rotuloDoDia}</b> — declarado por {declarado.porQuem} às {declarado.hora}. O dia conta como lançado.</span>
        </p>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => enviar('desfazer')} data-testid="desfazer-sem-sobra">Desfazer</Button>
        {erro && <p className="w-full text-sm text-danger" role="alert">{erro}</p>}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-line-strong p-3" data-testid="sem-sobra-hoje">
      <p className="min-w-[10rem] flex-1 text-sm text-ink-700">
        {confirmando
          ? <><b>Confirma que não houve nenhuma sobra {rotuloDoDia}?</b> Fica registrado no seu nome e aparece na conferência.</>
          : <>Não teve sobra {rotuloDoDia}? Declare aqui em vez de deixar o dia em branco — dia em branco conta como não lançado.</>}
      </p>
      <span className="flex gap-2">
        {confirmando && <Button size="sm" variant="outline" disabled={busy} onClick={() => setConfirmando(false)}>Cancelar</Button>}
        <Button size="sm" variant={confirmando ? 'default' : 'outline'} disabled={busy} data-testid={confirmando ? 'confirmar-sem-sobra' : 'abrir-sem-sobra'}
          onClick={() => (confirmando ? enviar('declarar') : setConfirmando(true))}>
          {confirmando ? 'Sim, sem sobra' : `Sem sobra ${rotuloDoDia}`}
        </Button>
      </span>
      {erro && <p className="w-full text-sm text-danger" role="alert">{erro}</p>}
    </div>
  );
}
