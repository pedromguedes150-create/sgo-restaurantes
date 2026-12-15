'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Pencil, Save } from 'lucide-react';
import { Button } from '@/components/ui/ds/button';
import { Input, Textarea } from '@/components/ui/ds/field';
import { Banner } from '@/components/ui/ds/banner';
import { formatarPeso, parametrosDaFormulacao, rendimentoTeorico, type Ingrediente, type ReceitaDeMassa } from '@/lib/pizzas/receita-massa';

/**
 * RECEITA PADRÃO da massa — o que o Administrador pode alterar: formulação,
 * peso das bolas, rendimento real aferido, procedimentos e fermentação. Cada
 * gravação vira uma VERSÃO nova, com motivo. Quem não é Administrador só lê.
 */

interface Versao { versao: number; mudancas: string[]; motivo: string | null; por: string; em: string }

const num = (s: string) => { const n = Number(s.replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) ? n : NaN; };
const txt = (n: number) => String(n).replace('.', ',');

export function ReceitaDeMassaConfig({ versao, receita, versoes, podeEditar }: { versao: number; receita: ReceitaDeMassa; versoes: Versao[]; podeEditar: boolean }) {
  const router = useRouter();
  const [editando, setEditando] = useState(false);
  const [q, setQ] = useState<Record<string, string>>(() => Object.fromEntries([...receita.biga, ...receita.final].map((i) => [i.chave, txt(i.quantidade)])));
  const [grande, setGrande] = useState(String(receita.pesoGrandeG));
  const [brotinho, setBrotinho] = useState(String(receita.pesoBrotinhoG));
  const [real, setReal] = useState(receita.rendimentoRealG === null ? '' : txt(receita.rendimentoRealG));
  const [horas, setHoras] = useState(txt(receita.fermentacaoHoras));
  const [temp, setTemp] = useState(txt(receita.fermentacaoTempC));
  const [preparo, setPreparo] = useState(receita.preparoDaBiga.join('\n'));
  const [ordem, setOrdem] = useState(receita.ordemDeMistura.join('\n'));
  const [fecho, setFecho] = useState(receita.fechoDaMistura);
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const p = parametrosDaFormulacao(receita);
  const teorico = rendimentoTeorico(receita, false);

  async function salvar() {
    setErro(null); setOk(null);
    const etapa = (xs: Ingrediente[]) => xs.map((i) => ({ chave: i.chave, quantidade: num(q[i.chave] ?? '') }));
    const nova = {
      biga: etapa(receita.biga), final: etapa(receita.final),
      pesoGrandeG: num(grande), pesoBrotinhoG: num(brotinho), rendimentoRealG: real.trim() === '' ? null : num(real),
      fermentacaoHoras: num(horas), fermentacaoTempC: num(temp),
      preparoDaBiga: preparo.split('\n'), ordemDeMistura: ordem.split('\n'), fechoDaMistura: fecho,
    };
    setSalvando(true);
    try {
      const res = await fetch('/api/pizzas/producao/gestao', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'receita', receita: nova, motivo }) });
      const b = await res.json().catch(() => ({}));
      if (!res.ok) { setErro(b.error ?? 'Não foi possível salvar'); return; }
      setOk(`Receita v${b.versao} gravada.`); setEditando(false); setMotivo(''); router.refresh();
    } catch { setErro('Sem conexão. Tente de novo.'); } finally { setSalvando(false); }
  }

  return (
    <div className="sgo-panel sgo-panel--solid p-4" data-testid="receita-padrao">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="sgo-panel__title">Receita padrão da massa · v{versao}</p>
          <p className="text-xs text-ink-500">
            Farinha total {formatarPeso(p.farinhaTotalG)} · biga {p.bigaPct}% · hidratação da biga {p.hidratacaoDaBigaPct}% · hidratação total {p.hidratacaoTotalPct}% (água + cerveja)
          </p>
        </div>
        {podeEditar && !editando && <Button size="sm" variant="secondary" onClick={() => setEditando(true)} data-testid="editar-receita"><Pencil className="h-4 w-4" /> Alterar receita</Button>}
      </div>

      <div className="mt-3" data-testid="situacao-do-rendimento">
        {receita.rendimentoRealG === null ? (
          <Banner tone="warning" title={`Rendimento em uso: TEÓRICO (${formatarPeso(teorico)} sem malte)`} description="Estimativa nominal: soma os líquidos em ml como se fossem gramas. Pese a massa pronta de uma receita padrão e grave o rendimento real — ele passa a valer no cálculo." />
        ) : (
          <Banner tone="success" title={`Rendimento em uso: REAL aferido (${formatarPeso(receita.rendimentoRealG)} sem malte)`} description={`A estimativa teórica é ${formatarPeso(teorico)}.`} />
        )}
      </div>
      {ok && <Banner className="mt-3" tone="success" title={ok} />}

      {!editando ? (
        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Lista titulo="Etapa 1 — Biga" itens={receita.biga} />
          <Lista titulo="Etapa 2 — Massa final" itens={receita.final} />
          <p className="text-xs text-ink-700 sm:col-span-2">
            Bola grande {receita.pesoGrandeG} g · brotinho {receita.pesoBrotinhoG} g · fermentação da biga cerca de {receita.fermentacaoHoras} h a {receita.fermentacaoTempC} °C
          </p>
        </div>
      ) : (
        <div className="mt-3 space-y-4" data-testid="formulario-da-receita">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[...receita.biga, ...receita.final].map((i) => (
              <Input key={i.chave} label={`${receita.biga.includes(i) ? 'Biga' : 'Final'} · ${i.nome} (${i.unidade})`} inputMode="decimal" value={q[i.chave] ?? ''} onChange={(e) => setQ((v) => ({ ...v, [i.chave]: e.target.value }))} />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input label="Peso da bola grande (g)" inputMode="numeric" value={grande} onChange={(e) => setGrande(e.target.value)} />
            <Input label="Peso da bola brotinho (g)" inputMode="numeric" value={brotinho} onChange={(e) => setBrotinho(e.target.value)} />
            <Input label="Rendimento real da receita, sem malte (g)" hint="Em branco = usar a estimativa teórica" inputMode="decimal" value={real} onChange={(e) => setReal(e.target.value)} data-testid="campo-rendimento-real" />
            <Input label="Fermentação da biga (horas)" inputMode="decimal" value={horas} onChange={(e) => setHoras(e.target.value)} />
            <Input label="Temperatura de fermentação (°C)" inputMode="decimal" value={temp} onChange={(e) => setTemp(e.target.value)} />
          </div>
          <Textarea label="Modo de preparo da biga (um passo por linha)" rows={5} value={preparo} onChange={(e) => setPreparo(e.target.value)} />
          <Textarea label="Ordem de mistura da massa final (um passo por linha)" rows={7} value={ordem} onChange={(e) => setOrdem(e.target.value)} />
          <Input label="Frase final da mistura" value={fecho} maxLength={240} onChange={(e) => setFecho(e.target.value)} />
          <Textarea label="Motivo da alteração" required rows={2} value={motivo} maxLength={300} onChange={(e) => setMotivo(e.target.value)} data-testid="motivo-da-receita" />
          {erro && <Banner tone="danger" title={erro} />}
          <div className="flex flex-wrap gap-2">
            <Button onClick={salvar} loading={salvando} data-testid="salvar-receita"><Save className="h-4 w-4" /> Salvar como nova versão</Button>
            <Button variant="ghost" onClick={() => { setEditando(false); setErro(null); }}>Cancelar</Button>
          </div>
        </div>
      )}

      <details className="mt-4" data-testid="historico-da-receita">
        <summary className="cursor-pointer text-sm font-semibold text-ink-900">Histórico de alterações ({versoes.length})</summary>
        {versoes.length === 0 ? (
          <p className="mt-2 text-xs text-ink-500">Nenhuma alteração: está valendo a receita original (v1).</p>
        ) : (
          <ul className="mt-2 space-y-2 text-xs text-ink-700">
            {versoes.map((v) => (
              <li key={v.versao} className="rounded-control bg-sunken p-2">
                <p className="font-semibold text-ink-900">v{v.versao} · {new Date(v.em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' })} · {v.por}</p>
                {v.motivo && <p>Motivo: {v.motivo}</p>}
                <ul className="list-disc pl-4">{v.mudancas.map((m) => <li key={m}>{m}</li>)}</ul>
              </li>
            ))}
          </ul>
        )}
      </details>
    </div>
  );
}

function Lista({ titulo, itens }: { titulo: string; itens: Ingrediente[] }) {
  return (
    <div>
      <p className="sgo-type-11 font-semibold text-ink-900">{titulo}</p>
      <ul className="mt-1 divide-y divide-line text-sm">
        {itens.map((i) => (
          <li key={i.chave} className="flex justify-between gap-2 py-1">
            <span className="text-ink-700">{i.nome}{i.opcional ? ' (opcional)' : ''}</span>
            <span className="font-semibold tabular-nums text-ink-900">{i.quantidade.toLocaleString('pt-BR')} {i.unidade}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
