'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Input } from '@/components/ui/input';
import { MODELO_SUGERIDO, VARIAVEIS_DO_TERMO, VARIAVEIS_OBRIGATORIAS, validarModelo } from '@/lib/termos-escala/regras';

/**
 * ZapSign pela tela (v1.253.0): token, teste de conexão e o TEXTO do termo de
 * mudança de horário. O token nunca volta inteiro — só a máscara. Sem os dois
 * (token + texto) a exigência do termo fica desligada.
 */
export function ZapsignConfigClient({ origem, mascarado, modelo, pode }: { origem: 'servidor' | 'tela' | 'nenhum'; mascarado: string; modelo: string; pode: boolean }) {
  const router = useRouter();
  const [token, setToken] = useState('');
  const [texto, setTexto] = useState(modelo);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tom: 'ok' | 'erro'; texto: string } | null>(null);

  async function chamar(corpo: Record<string, unknown>, sucesso: string) {
    setBusy(true); setMsg(null);
    try {
      const res = await fetch('/api/zapsign/config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { setMsg({ tom: 'erro', texto: d.error ?? 'Falha.' }); return; }
      if (corpo.acao === 'testar') { setMsg({ tom: d.aceito ? 'ok' : 'erro', texto: d.mensagem ?? '' }); return; }
      setMsg({ tom: 'ok', texto: sucesso });
      setToken('');
      router.refresh();
    } finally { setBusy(false); }
  }

  const erroDoTexto = texto.trim() ? validarModelo(texto) : null;
  const mudou = texto.trim() !== modelo.trim();

  return (
    <div className="space-y-3" data-testid="zapsign-config">
      <div className="rounded-lg border border-line bg-canvas p-3">
        <p className="text-sm text-ink-900"><b>Token:</b> <span className="font-mono">{mascarado}</span> · {{ servidor: 'definido no servidor (.env) — ele vence o da tela', tela: 'definido por esta tela', nenhum: 'não configurado' }[origem]}</p>
        {pode && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Input type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} placeholder="Cole o token de acesso do ZapSign" className="h-10 min-w-[16rem] flex-1 text-sm" data-testid="campo-token-zapsign" />
            <button type="button" className="sgo-btn sgo-btn--primary" disabled={busy || token.trim().length < 16} onClick={() => chamar({ acao: 'definirToken', token }, 'Token gravado.')} data-testid="gravar-token-zapsign">Gravar</button>
            <button type="button" className="sgo-btn" disabled={busy || origem === 'nenhum'} onClick={() => chamar({ acao: 'testar' }, '')} data-testid="testar-zapsign">Testar conexão</button>
            {origem === 'tela' && <button type="button" className="sgo-btn" disabled={busy} onClick={() => chamar({ acao: 'removerToken' }, 'Token removido.')}>Remover</button>}
          </div>
        )}
        <p className="mt-2 text-xs text-ink-500">O token fica em ZapSign → Configurações → Integrações → Token de acesso. O teste só lista documentos; não cria nada.</p>
      </div>

      <div className="rounded-lg border border-line bg-canvas p-3">
        <p className="text-sm font-semibold text-ink-900">Texto do termo de mudança de horário</p>
        <p className="mt-1 text-xs text-ink-500">
          A primeira linha é o título. Campos que o SGO preenche: {VARIAVEIS_DO_TERMO.map((v) => `{{${v}}}`).join(' · ')}. Obrigatórios: {VARIAVEIS_OBRIGATORIAS.map((v) => `{{${v}}}`).join(', ')}.
          Sem texto salvo, nenhum termo é gerado e a escala muda na hora, como antes.
        </p>
        <textarea
          value={texto} onChange={(e) => setTexto(e.target.value)} disabled={!pode} rows={12}
          className="sgo-input mt-2 w-full font-mono text-xs" style={{ height: 'auto', padding: 10 }} placeholder="Cole aqui o texto do termo aprovado pelo RH…" data-testid="campo-modelo-do-termo"
        />
        {erroDoTexto && <p className="mt-1 text-xs text-danger" data-testid="erro-do-modelo">{erroDoTexto}</p>}
        {pode && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button type="button" className="sgo-btn sgo-btn--primary" disabled={busy || !mudou || Boolean(erroDoTexto)} onClick={() => chamar({ acao: 'salvarModelo', modelo: texto }, texto.trim() ? 'Texto do termo salvo.' : 'Texto removido: o termo está desligado.')} data-testid="salvar-modelo-do-termo">Salvar texto</button>
            {!texto.trim() && <button type="button" className="sgo-btn" disabled={busy} onClick={() => setTexto(MODELO_SUGERIDO)} data-testid="usar-sugestao">Preencher com uma sugestão</button>}
            <span className="text-xs text-ink-500">A sugestão é só um rascunho: revise com o RH antes de salvar.</span>
          </div>
        )}
      </div>
      {msg && <p className={`text-sm ${msg.tom === 'ok' ? 'text-success' : 'text-danger'}`} role="status" data-testid="mensagem-zapsign">{msg.texto}</p>}
    </div>
  );
}
