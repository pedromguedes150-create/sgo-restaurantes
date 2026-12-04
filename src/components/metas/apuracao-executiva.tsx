import type { CSSProperties, ReactNode } from 'react';
import { shortUnitName } from '@/lib/unit-name';
import { formatBRL } from '@/lib/utils';
import { COR_FAIXA, faixaDaMeta } from '@/lib/metas/graficos';
import { pontosBR } from '@/lib/metas/pontos';
import { META_DA_BONIFICACAO, type Apuracao, type ComponenteApurado, type GerenteApurado, type UnidadeApurada } from '@/lib/metas/apuracao';

/**
 * APURAÇÃO DA BONIFICAÇÃO — o relatório executivo (v1.238.0). Componente de
 * servidor: só apresenta o que `montarApuracao` compôs. Feito para a tela e
 * para o PDF (cada bloco não quebra no meio da página; as cores imprimem).
 */

const cor = (pct: number) => COR_FAIXA[faixaDaMeta(pct)];
const tinta = (c: string, pct = 14) => `color-mix(in srgb, ${c} ${pct}%, transparent)`;
const imprime: CSSProperties = { printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' };
const larg = (pct: number) => `${Math.max(0, Math.min(100, pct))}%`;

function Nota({ pct, grande = false }: { pct: number; grande?: boolean }) {
  const c = cor(pct);
  return <span className={`inline-block rounded-pill px-2 py-0.5 text-center font-bold tabular-nums ${grande ? 'sgo-type-17' : 'text-xs'}`} style={{ color: c, background: tinta(c), ...imprime }}>{pct}%</span>;
}

/** Barra de 0 a 100 com a linha da meta (80%) e, se houver, um marcador de referência (a nota da unidade). */
function Barra({ pct, referencia, fina = false }: { pct: number; referencia?: number | null; fina?: boolean }) {
  return (
    <span className={`relative block overflow-hidden rounded-pill bg-sunken ${fina ? 'h-1.5' : 'h-2.5'}`} style={imprime} aria-hidden>
      <span className="block h-full rounded-pill" style={{ width: larg(pct), background: cor(pct), ...imprime }} />
      <span className="absolute inset-y-0 w-px" style={{ left: `${META_DA_BONIFICACAO}%`, background: 'var(--sgo-ink-500)' }} />
      {referencia != null && <span className="absolute inset-y-0 w-0.5" style={{ left: larg(referencia), background: 'var(--sgo-ink-900)' }} />}
    </span>
  );
}

function Bloco({ titulo, apoio, children, testId }: { titulo: string; apoio?: ReactNode; children: ReactNode; testId?: string }) {
  return (
    <section className="sgo-panel sgo-panel--solid break-inside-avoid" data-testid={testId}>
      <header className="border-b border-line px-4 py-3">
        <h3 className="sgo-type-15 font-bold text-ink-900">{titulo}</h3>
        {apoio && <p className="mt-0.5 text-xs text-ink-500">{apoio}</p>}
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}

function Numero({ rotulo, valor, apoio }: { rotulo: string; valor: string; apoio?: string }) {
  return (
    <div className="rounded-lg px-4 py-3" style={{ background: tinta('var(--sgo-on-brand)', 14), ...imprime }}>
      <span className="sgo-type-11 block uppercase opacity-80">{rotulo}</span>
      <span className="sgo-type-24 block font-bold tabular-nums">{valor}</span>
      {apoio && <span className="sgo-type-11 block opacity-80">{apoio}</span>}
    </div>
  );
}

function Diferenca({ d }: { d: number | null }) {
  if (d == null || d === 0) return <span className="text-xs text-ink-500">{d == null ? '—' : '= unidade'}</span>;
  const c = d > 0 ? 'var(--sgo-success)' : 'var(--sgo-danger)';
  return <span className="text-xs font-semibold tabular-nums" style={{ color: c }}>{d > 0 ? '▲' : '▼'} {Math.abs(d)} p.p.</span>;
}

function LinhaDoGerente({ g, i, a }: { g: GerenteApurado; i: number; a: Apuracao }) {
  return (
    <li className="grid grid-cols-[2rem_1fr_auto] items-center gap-x-3 gap-y-1 py-2 md:grid-cols-[2rem_15rem_1fr_auto]" data-testid="gerente-apurado">
      <span className="flex h-7 w-7 items-center justify-center rounded-pill bg-sunken text-xs font-bold tabular-nums text-ink-700">{i + 1}</span>
      <span className="min-w-0">
        <span className="block break-words text-sm font-semibold text-ink-900">{g.name}</span>
        <span className="sgo-type-11 block break-words text-ink-500">{g.unidades.map((u) => shortUnitName(u.unitName)).join(' · ')}</span>
      </span>
      <span className="order-last col-span-3 md:order-none md:col-span-1">
        <Barra pct={g.notaPct} referencia={a.temIndividual ? g.notaUnidadePct : null} />
        <span className="sgo-type-11 mt-1 flex flex-wrap gap-x-3 text-ink-500">
          <span>Unidade <b className="text-ink-700">{g.notaUnidadePct}%</b></span>
          {a.temIndividual && <span>Individual <b className="text-ink-700">{g.notaIndividualPct == null ? '—' : `${g.notaIndividualPct}%`}</b></span>}
          {a.temIndividual && <Diferenca d={g.diferenca} />}
          {g.maiorPerda && <span>mais perdeu em: {g.maiorPerda}</span>}
        </span>
      </span>
      <span className="text-right">
        <Nota pct={g.notaPct} grande />
        {g.bonus != null && <span className="mt-0.5 block text-xs font-semibold tabular-nums text-ink-900" data-testid="bonus-do-gerente">{formatBRL(g.bonus)}</span>}
        {g.ajustado && g.bonusCalculado != null && <span className="block sgo-type-11 text-ink-500" data-testid="bonus-ajustado">ajustado · sistema {formatBRL(g.bonusCalculado)}</span>}
      </span>
    </li>
  );
}

function Componentes({ itens }: { itens: ComponenteApurado[] }) {
  return (
    <ul className="space-y-1.5">
      {itens.map((c) => (
        <li key={c.key} className="grid grid-cols-[7rem_1fr_2.5rem] items-center gap-2">
          <span className="sgo-type-11 truncate-sempre truncate text-ink-700" title={`${c.rotulo} · peso ${c.weight}`}>{c.rotulo} <span className="text-ink-500">· {c.weight}</span></span>
          <Barra pct={c.scorePct} fina />
          <span className="sgo-type-11 text-right font-semibold tabular-nums" style={{ color: cor(c.scorePct) }}>{c.scorePct}%</span>
        </li>
      ))}
    </ul>
  );
}

function CartaoDaUnidade({ u, a }: { u: UnidadeApurada; a: Apuracao }) {
  const p = u.pontos;
  return (
    <article className="sgo-panel sgo-panel--solid break-inside-avoid p-4" data-testid="unidade-apurada">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h4 className="break-words text-sm font-bold text-ink-900">{shortUnitName(u.unitName)}</h4>
          <p className="sgo-type-11 text-ink-500">{pontosBR(p.obtidos)} de {pontosBR(p.possiveis)} pontos{p.descontoPct > 0 ? ` · desconto −${p.descontoPct}` : ''}</p>
        </div>
        <Nota pct={p.notaPct} grande />
      </header>
      <div className="mt-3">{u.componentes.length ? <Componentes itens={u.componentes} /> : <p className="text-xs text-ink-500">Nada a medir no mês.</p>}</div>
      {p.descontos.length > 0 && <p className="sgo-type-11 mt-2 text-danger">{p.descontos.map((d) => `${d.name}: −${d.total}${d.detalhe ? ` (${d.detalhe})` : ''}`).join(' · ')}</p>}
      <div className="mt-3 border-t border-line pt-3">
        <span className="sgo-type-11 block uppercase text-ink-500">Gerentes{a.base === 'INDIVIDUAL' ? ' — nota individual' : ''}</span>
        {u.gerentes.length === 0 ? <p className="mt-1 text-xs text-ink-500">Nenhum gerente vinculado.</p> : (
          <ul className="mt-1 space-y-1">
            {u.gerentes.map((g) => (
              <li key={g.userId} className="flex items-center justify-between gap-2">
                <span className="min-w-0 break-words text-sm text-ink-900">{g.name}</span>
                <span className="flex shrink-0 items-center gap-2">{a.temIndividual && <Diferenca d={a.base === 'INDIVIDUAL' ? g.diferenca : null} />}<Nota pct={g.notaPct} /></span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}

export function ApuracaoExecutiva({ a, mesLabel, acaoDaBonificacao }: { a: Apuracao; mesLabel: string; acaoDaBonificacao?: ReactNode }) {
  const r = a.resumo;
  const textoDaBase = a.base === 'INDIVIDUAL'
    ? 'Bonificação pela nota INDIVIDUAL de cada gerente: o que ele deixou de fazer nos seus dias de plantão desconta só dele.'
    : a.temIndividual ? 'Bonificação pela nota da UNIDADE: os gerentes da mesma unidade recebem a mesma nota (com o desconto de folga só de quem está sem folga).' : 'Neste mês só existe a nota da unidade: a nota individual por plantão começa em novembro/2026.';
  return (
    <div className="space-y-4" data-testid="apuracao-executiva">
      <section className="overflow-hidden rounded-card p-6 text-on-brand" style={{ background: 'linear-gradient(135deg, var(--sgo-brand) 0%, color-mix(in srgb, var(--sgo-brand) 72%, var(--sgo-ink-900)) 100%)', ...imprime }} data-testid="capa-da-apuracao">
        <span className="sgo-type-11 block uppercase opacity-80">Grupo Beija Flor · Apuração da bonificação dos gerentes</span>
        <h2 className="sgo-type-28 font-bold">{mesLabel}</h2>
        <p className="mt-1 max-w-3xl text-sm opacity-90">{textoDaBase}</p>
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Numero rotulo="Nota média das unidades" valor={r.notaMediaUnidades == null ? '—' : `${r.notaMediaUnidades}%`} apoio={`${r.unidadesNaMeta} de ${r.unidades} na meta (${META_DA_BONIFICACAO}%)`} />
          <Numero rotulo="Nota média dos gerentes" valor={r.notaMediaGerentes == null ? '—' : `${r.notaMediaGerentes}%`} apoio={`${r.gerentesNaMeta} de ${r.gerentes} na meta`} />
          <Numero rotulo="Pontos da rede" valor={`${pontosBR(r.pontos.obtidos)} / ${pontosBR(r.pontos.possiveis)}`} apoio={r.pontos.aproveitamentoPct == null ? undefined : `aproveitamento de ${r.pontos.aproveitamentoPct}%`} />
          {r.bonusTotal != null
            ? <Numero rotulo="Bonificação apurada" valor={formatBRL(r.bonusTotal)} apoio={`de ${formatBRL(r.bonusCheio ?? 0)} possíveis${r.ajustes ? ` · ${r.ajustes} ajustado(s) à mão` : ''}`} />
            : <Numero rotulo="Pontos perdidos" valor={pontosBR(r.pontos.perdidos)} apoio="o que a rede deixou de pontuar" />}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Bloco titulo="Leitura executiva" testId="leitura-da-apuracao">
          <ul className="space-y-2 text-sm text-ink-900">{a.leituras.map((l, i) => <li key={i} className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-pill bg-brand" style={imprime} aria-hidden /><span>{l}</span></li>)}</ul>
        </Bloco>
        <Bloco titulo="Onde a rede ganha e perde pontos" apoio="Média de cada componente entre as unidades, do pior para o melhor. O número ao lado do nome é o peso." testId="componentes-da-rede">
          {r.componentes.length ? <Componentes itens={r.componentes.map((c) => ({ key: c.key, rotulo: c.rotulo, weight: c.weight, scorePct: c.mediaPct, proprio: false }))} /> : <p className="text-sm text-ink-500">Nenhum componente com peso foi medido no mês.</p>}
        </Bloco>
      </div>

      {acaoDaBonificacao && <div className="-mb-2 flex flex-wrap items-center justify-end gap-2 print:hidden" data-testid="acao-da-bonificacao">{acaoDaBonificacao}</div>}
      <Bloco
        titulo="Bonificação por gerente"
        apoio={<>A barra é a nota que vale para a bonificação{a.temIndividual ? '; o traço escuro marca a nota da unidade' : ''} e o traço cinza, a meta de {META_DA_BONIFICACAO}%.{a.valorCheio != null ? ` Valor = ${formatBRL(a.valorCheio)} × nota.` : ''} Quem cuida de mais de uma unidade recebe a média.</>}
        testId="bonificacao-por-gerente"
      >
        {a.gerentes.length === 0 ? <p className="text-sm text-ink-500">Nenhum gerente ou coordenador vinculado às unidades.</p> : (
          <ol className="divide-y divide-line">{a.gerentes.map((g, i) => <LinhaDoGerente key={g.userId} g={g} i={i} a={a} />)}</ol>
        )}
      </Bloco>

      <div>
        <h3 className="sgo-type-15 mb-2 font-bold text-ink-900">Unidade por unidade</h3>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{a.unidades.map((u) => <CartaoDaUnidade key={u.unitId} u={u} a={a} />)}</div>
      </div>

      <Bloco titulo="Como ler esta apuração" testId="como-ler">
        <ul className="space-y-1 text-xs text-ink-700">
          <li><b>Nota da unidade</b> = pontos obtidos ÷ pontos possíveis (a soma dos pesos medidos), menos os descontos. É o resultado coletivo — a mesma nota de Metas.</li>
          <li><b>Nota individual do gerente</b>: checklists, desperdício, comandas e cofre contam pelos dias em que ele estava de plantão (Escala de gerentes), com a participação dele no que foi feito; comunicados e folga do mês contam pelo que é dele. O que não tem dono individual segue o da unidade.</li>
          <li>Supervisores não entram na bonificação. Componentes em monitoramento são medidos, mas não pontuam.</li>
          <li>Verde = {META_DA_BONIFICACAO}% ou mais · amarelo = de 50% a {META_DA_BONIFICACAO - 1}% · vermelho = abaixo de 50%.</li>
        </ul>
      </Bloco>
    </div>
  );
}
