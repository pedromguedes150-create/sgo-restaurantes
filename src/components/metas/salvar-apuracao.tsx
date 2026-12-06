'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Save } from 'lucide-react';
import type { EstadoDaApuracao } from '@/lib/metas/apuracao';

/**
 * SALVAR A APURAÇÃO DO MÊS (v1.243.0). Mostra se o que está na tela é o que
 * está salvo para aquele mês e deixa o Administrador salvar, voltar ao salvo ou
 * apagar. Salva só as escolhas (valor com 100%, base, recolhidos e ajustes).
 */
export function SalvarApuracao({ ym, mesLabel, atual, vazio, igual, salvo, voltarAoSalvo, podeSalvar }: {
  ym: string;
  mesLabel: string;
  atual: EstadoDaApuracao;
  /** Nada escolhido na tela (sem valor, sem recolhidos, sem ajustes, base padrão). */
  vazio: boolean;
  /** A tela é exatamente o que está salvo. */
  igual: boolean;
  salvo: { por: string; em: string } | null;
  voltarAoSalvo: string | null;
  podeSalvar: boolean;
}) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [feito, setFeito] = useState('');
  const [confirmando, setConfirmando] = useState(false);

  async function enviar(acao: 'salvar' | 'apagar') {
    setOcupado(true); setErro(''); setFeito('');
    try {
      const res = await fetch('/api/metas/apuracao', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ month: ym, acao, estado: atual }) });
      if (!res.ok) {
        const j = (await res.json().catch(() => null)) as { error?: string } | null;
        setErro(j?.error ?? 'Não foi possível concluir. Tente de novo.');
      } else {
        setFeito(acao === 'salvar' ? `Apuração de ${mesLabel} salva.` : `O salvo de ${mesLabel} foi apagado.`);
        setConfirmando(false);
        router.refresh();
      }
    } catch {
      setErro('Sem conexão. Tente de novo.');
    } finally {
      setOcupado(false);
    }
  }

  const situacao = salvo
    ? igual ? `Salvo para ${mesLabel}${salvo.por ? ` por ${salvo.por}` : ''}${salvo.em ? ` em ${salvo.em}` : ''}.` : `A tela está diferente do que foi salvo para ${mesLabel}${salvo.por ? ` (por ${salvo.por}${salvo.em ? `, em ${salvo.em}` : ''})` : ''}.`
    : vazio ? `Nada salvo para ${mesLabel}.` : `Estas escolhas ainda não estão salvas para ${mesLabel}: ao reabrir a aba, elas somem.`;

  return (
    <div className="sgo-panel sgo-panel--solid flex flex-wrap items-center gap-3 p-4 print:hidden" data-testid="salvar-apuracao" data-situacao={salvo ? (igual ? 'salvo' : 'diferente') : 'nao-salvo'}>
      <Save className="h-4 w-4 shrink-0 text-ink-500" />
      <div className="min-w-[12rem] flex-1">
        <div className="sgo-type-13 font-semibold text-ink-900">Apuração do mês</div>
        <div className={`sgo-type-11 ${salvo && !igual ? 'text-danger' : 'text-ink-500'}`} data-testid="situacao-do-salvo">{situacao}</div>
        {erro && <div className="sgo-type-11 text-danger" role="alert">{erro}</div>}
        {feito && !erro && <div className="sgo-type-11 text-ink-700" role="status">{feito}</div>}
      </div>
      <div className="flex flex-wrap gap-2">
        {salvo && !igual && voltarAoSalvo && <a href={voltarAoSalvo} className="sgo-btn" data-testid="voltar-ao-salvo">Voltar ao salvo</a>}
        {podeSalvar && !(salvo && igual) && !vazio && (
          <button type="button" className="sgo-btn sgo-btn--primary" disabled={ocupado} onClick={() => enviar('salvar')} data-testid="salvar-o-mes">{salvo ? 'Salvar por cima' : 'Salvar para este mês'}</button>
        )}
        {podeSalvar && salvo && (confirmando
          ? <button type="button" className="sgo-btn" disabled={ocupado} onClick={() => enviar('apagar')} data-testid="confirmar-apagar-salvo">Confirmar: apagar o salvo</button>
          : <button type="button" className="sgo-btn" disabled={ocupado} onClick={() => setConfirmando(true)} data-testid="apagar-salvo">Apagar o salvo</button>)}
      </div>
    </div>
  );
}
