'use client';

import { useMemo, useState } from 'react';
import { Calculator, CheckCircle2, Download, Eraser, Printer, Save } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/ds/button';
import { Input } from '@/components/ui/ds/field';
import { DatePicker } from '@/components/ui/ds/date-picker';
import { Banner } from '@/components/ui/ds/banner';
import {
  calcularReceita, formatarFator, formatarPeso, formatarQuantidade, nomeDoResponsavel, parametrosDaFormulacao, validarPedido,
  type LinhaCalculada, type ReceitaDeMassa,
} from '@/lib/pizzas/receita-massa';

/**
 * CALCULADORA DE PRODUÇÃO DE MASSA — a tela do link (sem login).
 *
 * O responsável informa quantas bolas quer de cada tamanho e a tela escala a
 * receita padrão. A conta é a de `receita-massa.ts` (a mesma que o servidor
 * refaz ao registrar e ao gerar o PDF). A formulação chega pronta e NÃO é
 * editável aqui: não há campo de ingrediente nesta tela.
 */

interface Props {
  token: string;
  hoje: string;
  /** Limites do seletor de data (a mesma janela que o servidor aceita). */
  dataMin: string; dataMax: string;
  versao: number;
  receita: ReceitaDeMassa;
  /** Valores com que a tela já abre calculada (os testes de tela usam; o link abre em branco). */
  inicial?: { responsavel?: string; grandes: number; brotinhos: number; malte?: boolean };
  ultimas: { id: string; responsavel: string; data: string; grandes: number; brotinhos: number; pesoTotalG: number }[];
}

const emBR = (iso: string) => iso.split('-').reverse().join('/');

export function CalculadoraDeMassa({ token, hoje, dataMin, dataMax, versao, receita, ultimas, inicial }: Props) {
  const [responsavel, setResponsavel] = useState(inicial?.responsavel ?? '');
  const [data, setData] = useState<string | null>(hoje);
  const [grandes, setGrandes] = useState(inicial ? String(inicial.grandes) : '');
  const [brotinhos, setBrotinhos] = useState(inicial ? String(inicial.brotinhos) : '');
  const [malte, setMalte] = useState(inicial?.malte ?? false);
  const [mostrar, setMostrar] = useState(!!inicial);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [registrado, setRegistrado] = useState<string | null>(null);

  const pedido = useMemo(() => validarPedido({ grandes, brotinhos }), [grandes, brotinhos]);
  /* Recalcula sozinho a cada mudança: depois do primeiro "Calcular", a receita acompanha os campos. */
  const calculo = useMemo(() => (pedido.ok ? calcularReceita(receita, { grandes: pedido.grandes, brotinhos: pedido.brotinhos, malte }) : null), [pedido, malte, receita]);
  const params = useMemo(() => parametrosDaFormulacao(receita), [receita]);
  const erroDeQuantidade = !pedido.ok && pedido.reason === 'QUANTIDADE' ? 'Use números inteiros, sem negativos.' : null;

  function calcular() {
    setRegistrado(null);
    if (!pedido.ok) { setErro(pedido.reason === 'ZERO' ? 'Informe ao menos uma bola para produzir.' : 'Quantidade inválida: use números inteiros, sem negativos.'); setMostrar(false); return; }
    setErro(null); setMostrar(true);
  }
  function limpar() {
    setResponsavel(''); setData(hoje); setGrandes(''); setBrotinhos(''); setMalte(false); setMostrar(false); setErro(null); setRegistrado(null);
  }
  const mudou = () => { setRegistrado(null); setErro(null); };

  const urlDoPdf = calculo
    ? `/api/pizzas/producao?${new URLSearchParams({ token, grandes: String(calculo.grandes), brotinhos: String(calculo.brotinhos), malte: malte ? '1' : '0', data: data ?? hoje, responsavel: responsavel.trim() }).toString()}`
    : '#';

  async function registrar() {
    if (!calculo) return;
    if (!nomeDoResponsavel(responsavel)) { setErro('Informe o nome do responsável para registrar.'); return; }
    if (!data) { setErro('Informe a data da produção.'); return; }
    setEnviando(true); setErro(null);
    try {
      const res = await fetch('/api/pizzas/producao', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, responsavel, data, grandes: calculo.grandes, brotinhos: calculo.brotinhos, malte }) });
      const b = await res.json().catch(() => ({}));
      if (!res.ok) { setErro(b.error ?? 'Não foi possível registrar. Tente de novo.'); return; }
      setRegistrado(`Produção registrada: ${calculo.bolas} bola(s), ${formatarPeso(calculo.pesoTotalG)} de massa.`);
    } catch {
      setErro('Sem conexão. Confira a internet e tente de novo.');
    } finally { setEnviando(false); }
  }

  const visivel = mostrar && calculo;

  return (
    <div className="space-y-4">
      <section className="rounded-card border border-line bg-surface p-4 print:hidden" data-testid="planejamento">
        <h2 className="text-base font-semibold text-ink-900">Planejamento da produção</h2>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input label="Nome do responsável" value={responsavel} maxLength={80} onChange={(e) => { setResponsavel(e.target.value); mudou(); }} data-testid="campo-responsavel" />
          <DatePicker label="Data da produção" value={data} onValueChange={(v) => { setData(v); mudou(); }} min={dataMin} max={dataMax} />
          <Input label={`Bolas de pizza grande — ${receita.pesoGrandeG} g`} inputMode="numeric" placeholder="0" value={grandes} error={erroDeQuantidade ?? undefined} onChange={(e) => { setGrandes(e.target.value); mudou(); }} data-testid="campo-grandes" />
          <Input label={`Bolas de pizza brotinho — ${receita.pesoBrotinhoG} g`} inputMode="numeric" placeholder="0" value={brotinhos} onChange={(e) => { setBrotinhos(e.target.value); mudou(); }} data-testid="campo-brotinhos" />
        </div>
        <label className="mt-3 flex min-h-11 items-center gap-3 text-sm text-ink-900">
          <input type="checkbox" className="h-5 w-5 accent-[var(--sgo-brand)]" checked={malte} onChange={(e) => { setMalte(e.target.checked); mudou(); }} data-testid="campo-malte" />
          Utilizar malte? <span className="text-ink-500">(opcional)</span>
        </label>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={calcular} data-testid="calcular"><Calculator className="h-4 w-4" /> Calcular receita</Button>
          <Button variant="ghost" onClick={limpar} data-testid="limpar"><Eraser className="h-4 w-4" /> Limpar</Button>
        </div>
        {erro && <Banner className="mt-3" tone="danger" title={erro} />}
      </section>

      {visivel && calculo && (
        <div className="space-y-4" data-testid="receita-calculada">
          <div className="hidden print:block">
            <p className="text-lg font-bold">Receita de massa de pizza · Beija Flor</p>
            <p className="text-sm">Produção de {emBR(data ?? hoje)} · Responsável: {responsavel.trim() || '—'}</p>
          </div>

          <section className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-testid="resumo-da-producao">
            <Cartao rotulo="Bolas grandes" valor={String(calculo.grandes)} />
            <Cartao rotulo="Bolas brotinho" valor={String(calculo.brotinhos)} />
            <Cartao rotulo="Total de bolas" valor={String(calculo.bolas)} />
            <Cartao rotulo="Massa necessária" valor={formatarPeso(calculo.pesoTotalG)} destaque />
            <Cartao rotulo="Farinha total" valor={formatarPeso(calculo.farinhaTotalG)} />
            <Cartao rotulo="Fator da receita" valor={formatarFator(calculo.fator)} />
            <Cartao rotulo="Peso da biga" valor={formatarPeso(calculo.pesoDaBigaG)} />
            <Cartao rotulo="Malte" valor={calculo.malte ? 'Sim' : 'Não'} />
          </section>

          <div data-testid="aviso-rendimento" data-origem={calculo.rendimentoOrigem}>
          {calculo.rendimentoOrigem === 'TEORICO' ? (
            <Banner tone="warning" title="Cálculo pelo rendimento TEÓRICO" description={`A receita padrão rende cerca de ${formatarPeso(calculo.rendimentoG)} (estimativa nominal). O rendimento real ainda não foi aferido — pese a massa pronta e avise o administrador.`} />
          ) : (
            <Banner tone="success" title="Cálculo pelo rendimento REAL aferido" description={`A receita padrão rende ${formatarPeso(calculo.rendimentoG)} (massa pesada).`} />
          )}
          </div>

          <Secao numero="1" titulo="Preparação da biga" testId="secao-biga">
            <Tabela linhas={calculo.biga} extras={[['Peso estimado da biga', formatarPeso(calculo.pesoDaBigaG)]]} />
            <p className="mt-3 text-sm font-semibold text-ink-900">Fermentação: cerca de {receita.fermentacaoHoras} h a {receita.fermentacaoTempC} °C</p>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-ink-700">
              {receita.preparoDaBiga.map((p) => <li key={p}>{p}</li>)}
            </ol>
          </Secao>

          <Secao numero="2" titulo="Preparação da massa final" testId="secao-final">
            <Tabela linhas={calculo.final} antes={[['Biga preparada (toda a da etapa 1)', formatarPeso(calculo.pesoDaBigaG)]]} />
          </Secao>

          <Secao numero="3" titulo="Resumo geral dos insumos" testId="secao-resumo">
            <p className="mb-2 text-xs text-ink-500">Separe tudo antes de começar. Soma das duas etapas.</p>
            <Tabela linhas={calculo.resumo} extras={[['Farinha total (as duas etapas)', formatarPeso(calculo.farinhaTotalG)]]} />
          </Secao>

          <Secao titulo="Ordem de mistura da massa final" testId="secao-mistura">
            <ol className="list-decimal space-y-1 pl-5 text-sm text-ink-700">
              {receita.ordemDeMistura.map((p) => <li key={p}>{p}</li>)}
            </ol>
            {receita.fechoDaMistura && <p className="mt-2 text-sm font-semibold text-ink-900">{receita.fechoDaMistura}</p>}
            {calculo.malte && (
              <p className="mt-2 text-sm text-ink-700" data-testid="orientacao-malte">
                Malte: {formatarQuantidade(calculo.final.find((l) => l.tipo === 'malte') ?? { quantidade: 0, unidade: 'g', tipo: 'malte' })} — a etapa de incorporação segue a orientação técnica da produção.
              </p>
            )}
          </Secao>

          <p className="text-center text-xs text-ink-500">
            Receita v{versao} · biga {params.bigaPct}% da farinha · hidratação da biga {params.hidratacaoDaBigaPct}% · hidratação total {params.hidratacaoTotalPct}% (água + cerveja)
          </p>

          <div className="flex flex-wrap gap-2 print:hidden">
            <Button variant="secondary" onClick={() => window.print()} data-testid="imprimir"><Printer className="h-4 w-4" /> Imprimir receita</Button>
            <a href={urlDoPdf} className={buttonVariants({ variant: 'secondary' })} data-testid="baixar-pdf"><Download className="h-4 w-4" /> Baixar receita em PDF</a>
            <Button onClick={registrar} loading={enviando} disabled={!!registrado} data-testid="registrar"><Save className="h-4 w-4" /> Registrar produção</Button>
          </div>
          {registrado && <Banner className="print:hidden" tone="success" title={registrado} description="Para outra produção, altere as quantidades ou toque em Limpar." />}
        </div>
      )}

      {ultimas.length > 0 && (
        <section className="rounded-card border border-line bg-surface p-4 print:hidden" data-testid="ultimas-producoes">
          <h2 className="text-sm font-semibold text-ink-900">Últimas produções registradas</h2>
          <ul className="mt-2 divide-y divide-line text-sm">
            {ultimas.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="flex items-center gap-2 text-ink-900"><CheckCircle2 className="h-4 w-4 text-success" aria-hidden /> {emBR(u.data)} · {u.responsavel}</span>
                <span className="text-ink-500">{u.grandes} grande(s) · {u.brotinhos} brotinho(s) · {formatarPeso(u.pesoTotalG)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Cartao({ rotulo, valor, destaque }: { rotulo: string; valor: string; destaque?: boolean }) {
  return (
    <div className={`rounded-card border p-3 ${destaque ? 'border-brand bg-brand/10' : 'border-line bg-surface'}`}>
      <p className="sgo-type-11 font-semibold text-ink-500">{rotulo}</p>
      <p className={`mt-1 text-base font-bold tabular-nums ${destaque ? 'text-brand' : 'text-ink-900'}`}>{valor}</p>
    </div>
  );
}

function Secao({ numero, titulo, testId, children }: { numero?: string; titulo: string; testId: string; children: React.ReactNode }) {
  return (
    <section className="break-inside-avoid overflow-hidden rounded-card border border-line bg-surface" data-testid={testId}>
      <h3 className="flex items-center gap-2 bg-brand px-4 py-2 text-sm font-semibold text-on-brand">
        {numero && <span className="flex h-6 w-6 items-center justify-center rounded-full bg-surface text-xs font-bold text-brand">{numero}</span>}
        {titulo}
      </h3>
      <div className="p-4">{children}</div>
    </section>
  );
}

function Tabela({ linhas, antes = [], extras = [] }: { linhas: LinhaCalculada[]; antes?: [string, string][]; extras?: [string, string][] }) {
  const todas: [string, string, boolean][] = [...antes.map(([a, b]) => [a, b, false] as [string, string, boolean]), ...linhas.map((l) => [l.nome, formatarQuantidade(l), false] as [string, string, boolean]), ...extras.map(([a, b]) => [a, b, true] as [string, string, boolean])];
  return (
    <dl className="divide-y divide-line">
      {todas.map(([nome, valor, total]) => (
        <div key={nome} className="flex items-baseline justify-between gap-3 py-2">
          <dt className={`text-sm ${total ? 'font-semibold text-ink-900' : 'text-ink-700'}`}>{nome}</dt>
          <dd className="whitespace-nowrap text-base font-bold tabular-nums text-ink-900">{valor}</dd>
        </div>
      ))}
    </dl>
  );
}
