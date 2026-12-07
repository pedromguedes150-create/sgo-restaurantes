import type { CSSProperties, ReactNode } from 'react';
import { shortUnitName } from '@/lib/unit-name';
import { formatBRL } from '@/lib/utils';
import { COR_FAIXA, faixaDaMeta } from '@/lib/metas/graficos';
import { pontosBR } from '@/lib/metas/pontos';
import { META_DA_BONIFICACAO, type Apuracao, type UnidadeApurada } from '@/lib/metas/apuracao';
import { analiseDaUnidade, destaquesDaRede, medirPainel, MEDIDAS as M, type ComponenteDaRede, type TamanhoDoPainel } from '@/lib/metas/apuracao-painel';

/**
 * PAINEL DA APURAÇÃO EM UMA PÁGINA (v1.244.0 — pedido do Daniel, 06/12/2026):
 * a rede inteira numa A4 deitada — capa com os números, um cartão por unidade
 * (componentes, descontos, análise e gerentes) e onde a rede mais pontuou e
 * mais perdeu. Componente de servidor; só apresenta o que a apuração compôs.
 *
 * As medidas são FIXAS em pixels (estilo inline, fora da escala da tela de
 * propósito): é o que deixa `medirPainel` saber a altura do desenho e escolher
 * o número de colunas e a escala em que tudo cabe numa página, com 6, 9 ou 12 unidades.
 */
const CSS_IMPRESSAO = '@page { size: A4 landscape; margin: 6mm; }';

const cor = (pct: number) => COR_FAIXA[faixaDaMeta(pct)];
const tinta = (c: string, pct = 14) => `color-mix(in srgb, ${c} ${pct}%, transparent)`;
const imprime: CSSProperties = { printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' };
const larg = (pct: number) => `${Math.max(0, Math.min(100, pct))}%`;
const umaLinha: CSSProperties = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
const INK9 = 'var(--sgo-ink-900)';
const INK7 = 'var(--sgo-ink-700)';
const INK5 = 'var(--sgo-ink-500)';
const LINHA = 'var(--sgo-line)';

function Nota({ pct, tamanho = 10 }: { pct: number; tamanho?: number }) {
  const c = cor(pct);
  return <span style={{ display: 'inline-block', borderRadius: 999, padding: '1px 7px', fontSize: tamanho, fontWeight: 700, color: c, background: tinta(c), fontVariantNumeric: 'tabular-nums', ...imprime }}>{pct}%</span>;
}

function Barra({ pct }: { pct: number }) {
  return (
    <span style={{ position: 'relative', display: 'block', height: 5, borderRadius: 999, overflow: 'hidden', background: 'var(--sgo-sunken)', ...imprime }} aria-hidden>
      <span style={{ display: 'block', height: '100%', borderRadius: 999, width: larg(pct), background: cor(pct), ...imprime }} />
      <span style={{ position: 'absolute', top: 0, bottom: 0, width: 1, left: `${META_DA_BONIFICACAO}%`, background: INK5 }} />
    </span>
  );
}

function LinhaDeComponente({ rotulo, peso, pct, altura }: { rotulo: string; peso: ReactNode; pct: number; altura: number }) {
  return (
    <li style={{ display: 'grid', gridTemplateColumns: '108px 1fr 32px', alignItems: 'center', columnGap: 6, height: altura, fontSize: 10 }}>
      <span style={{ ...umaLinha, color: INK7 }}>{rotulo} <span style={{ color: INK5 }}>· {peso}</span></span>
      <Barra pct={pct} />
      <span style={{ textAlign: 'right', fontWeight: 600, color: cor(pct), fontVariantNumeric: 'tabular-nums' }}>{pct}%</span>
    </li>
  );
}

function Numero({ rotulo, valor, apoio }: { rotulo: string; valor: string; apoio?: string }) {
  return (
    <div style={{ height: 44, borderRadius: 8, padding: '4px 12px', background: tinta('var(--sgo-on-brand)', 14), overflow: 'hidden', ...imprime }}>
      <span style={{ display: 'block', fontSize: 9, letterSpacing: '0.04em', opacity: 0.85, ...umaLinha }}>{rotulo.toLocaleUpperCase('pt-BR')}</span>
      <span style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
        <span style={{ fontSize: 19, lineHeight: '24px', fontWeight: 700, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{valor}</span>
        {apoio && <span style={{ fontSize: 9.5, opacity: 0.85, ...umaLinha }}>{apoio}</span>}
      </span>
    </div>
  );
}

function Cartao({ u, a, altura }: { u: UnidadeApurada; a: Apuracao; altura: number }) {
  const p = u.pontos;
  const analise = analiseDaUnidade(u);
  return (
    <article style={{ height: altura, padding: M.cartaoRespiro / 2, border: `1px solid ${LINHA}`, borderRadius: 10, background: 'var(--sgo-surface)', overflow: 'hidden', breakInside: 'avoid', ...imprime }} data-testid="painel-unidade">
      <header style={{ height: M.cartaoCabecalho, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ ...umaLinha, fontSize: 13.5, lineHeight: '17px', fontWeight: 700, color: INK9 }}>{shortUnitName(u.unitName)}</div>
          <div style={{ ...umaLinha, fontSize: 10, lineHeight: '14px', color: INK5 }}>{pontosBR(p.obtidos)} de {pontosBR(p.possiveis)} pontos{p.descontoPct > 0 ? ` · desconto −${p.descontoPct}` : ''}</div>
        </div>
        <Nota pct={p.notaPct} tamanho={14} />
      </header>
      {u.componentes.length
        ? <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>{u.componentes.map((c) => <LinhaDeComponente key={c.key} rotulo={c.rotulo} peso={c.weight} pct={c.scorePct} altura={M.componente} />)}</ul>
        : <p style={{ height: M.componente, margin: 0, fontSize: 10, color: INK5 }}>Nada a medir no mês.</p>}
      {p.descontos.length > 0 && (
        <p style={{ ...umaLinha, height: M.desconto, lineHeight: `${M.desconto}px`, margin: 0, fontSize: 10, color: 'var(--sgo-danger)' }} data-testid="painel-desconto">
          {p.descontos.map((d) => `${d.name}: −${d.total}${d.detalhe ? ` (${d.detalhe})` : ''}`).join(' · ')}
        </p>
      )}
      <div style={{ height: M.analise, paddingTop: 5 }}>
        <p style={{ height: M.analise - 7, margin: 0, padding: '0 7px', borderRadius: 6, overflow: 'hidden', fontSize: 9.8, lineHeight: '13px', color: INK9, background: tinta(cor(p.notaPct), 9), ...imprime }} data-testid="painel-analise">
          {analise.texto}
        </p>
      </div>
      <div style={{ height: M.gerentesTitulo, marginTop: 0, paddingTop: 5, borderTop: `1px solid ${LINHA}`, fontSize: 9, letterSpacing: '0.04em', color: INK5 }}>
        {`Gerentes${a.base === 'INDIVIDUAL' ? ' — nota individual' : ''}`.toLocaleUpperCase('pt-BR')}
      </div>
      {u.gerentes.length === 0
        ? <p style={{ height: M.gerente, margin: 0, fontSize: 10.5, color: INK5 }}>Nenhum gerente vinculado.</p>
        : (
          <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
            {u.gerentes.map((g) => {
              const d = a.temIndividual && a.base === 'INDIVIDUAL' ? g.diferenca : null;
              return (
                <li key={g.userId} style={{ height: M.gerente, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <span style={{ ...umaLinha, minWidth: 0, fontSize: 11, color: INK9 }}>{g.name}</span>
                  <span style={{ display: 'flex', flexShrink: 0, alignItems: 'center', gap: 6 }}>
                    {d != null && d !== 0 && <span style={{ fontSize: 9.5, fontWeight: 600, color: d > 0 ? 'var(--sgo-success)' : 'var(--sgo-danger)', fontVariantNumeric: 'tabular-nums' }}>{d > 0 ? '▲' : '▼'} {Math.abs(d)} p.p.</span>}
                    {d === 0 && <span style={{ fontSize: 9.5, color: INK5 }}>= unidade</span>}
                    <Nota pct={g.notaPct} />
                  </span>
                </li>
              );
            })}
          </ul>
        )}
    </article>
  );
}

function Destaque({ titulo, tom, itens, valor, rodape, testId }: { titulo: string; tom: string; itens: ComponenteDaRede[]; valor: (c: ComponenteDaRede) => string; rodape: string | null; testId: string }) {
  return (
    <div style={{ minWidth: 0 }} data-testid={testId}>
      <div style={{ height: M.redeLinha, fontSize: 9, letterSpacing: '0.04em', fontWeight: 700, color: tom }}>{titulo.toLocaleUpperCase('pt-BR')}</div>
      {itens.length === 0 && <div style={{ height: M.redeLinha, fontSize: 10.5, color: INK5 }}>—</div>}
      {itens.map((c, i) => (
        <div key={c.key} style={{ height: M.redeLinha, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontSize: 10.5 }}>
          <span style={{ ...umaLinha, minWidth: 0, color: INK9 }}>{i + 1}. {c.rotulo} <span style={{ color: INK5 }}>({c.aproveitamentoPct}%)</span></span>
          <span style={{ flexShrink: 0, fontWeight: 700, color: tom, fontVariantNumeric: 'tabular-nums' }}>{valor(c)}</span>
        </div>
      ))}
      {rodape && <div style={{ ...umaLinha, height: M.redeLinha, lineHeight: `${M.redeLinha}px`, fontSize: 10, color: INK7 }}>{rodape}</div>}
    </div>
  );
}

export function ApuracaoPainel({ a, mesLabel, fora = [], tamanho = 'grande' }: { a: Apuracao; mesLabel: string; /** Nomes das unidades e gerentes tirados do relatório. */ fora?: string[]; /** v1.245.0 — "grande" (padrão, continua em outras páginas) ou tudo numa página. */ tamanho?: TamanhoDoPainel }) {
  const r = a.resumo;
  const d = destaquesDaRede(a.unidades);
  const m = medirPainel(a, d.componentes.length, tamanho);
  const base = a.base === 'INDIVIDUAL' ? 'nota individual do gerente' : 'nota da unidade';
  const metade = Math.ceil(d.componentes.length / 2);
  const colunasDeBarras = [d.componentes.slice(0, metade), d.componentes.slice(metade)];
  const numeros: { rotulo: string; valor: string; apoio?: string }[] = [
    { rotulo: 'Nota média das unidades', valor: r.notaMediaUnidades == null ? '—' : `${r.notaMediaUnidades}%`, apoio: `${r.unidadesNaMeta} de ${r.unidades} na meta (${META_DA_BONIFICACAO}%)` },
    { rotulo: 'Nota média dos gerentes', valor: r.notaMediaGerentes == null ? '—' : `${r.notaMediaGerentes}%`, apoio: `${r.gerentesNaMeta} de ${r.gerentes} na meta` },
    { rotulo: 'Pontos da rede', valor: `${pontosBR(r.pontos.obtidos)} / ${pontosBR(r.pontos.possiveis)}`, apoio: r.pontos.aproveitamentoPct == null ? undefined : `aproveitamento de ${r.pontos.aproveitamentoPct}%` },
    { rotulo: 'Pontos perdidos', valor: pontosBR(r.pontos.perdidos), apoio: 'o que a rede deixou de pontuar' },
    ...(r.bonusTotal != null ? [{ rotulo: 'Bonificação apurada', valor: formatBRL(r.bonusTotal), apoio: `de ${formatBRL(r.bonusCheio ?? 0)}` }] : []),
  ];
  return (
    <div className="overflow-x-auto print:overflow-visible" data-testid="apuracao-painel" data-escala={m.escala} data-colunas={m.colunas} data-uma-pagina={m.cabeEmUmaPagina ? 'sim' : 'nao'} data-tamanho={tamanho}>
      <style>{CSS_IMPRESSAO}</style>
      <div style={{ width: m.largura, zoom: m.escala, fontFamily: 'inherit', color: INK9 }}>
        <section style={{ height: M.capa, padding: '12px 16px', borderRadius: 12, color: 'var(--sgo-on-brand)', background: 'linear-gradient(135deg, var(--sgo-brand) 0%, color-mix(in srgb, var(--sgo-brand) 72%, var(--sgo-ink-900)) 100%)', overflow: 'hidden', ...imprime }} data-testid="painel-capa">
          <div style={{ ...umaLinha, height: 13, fontSize: 9.5, letterSpacing: '0.04em', opacity: 0.85 }}>
            {`Grupo Beija Flor · Apuração da bonificação dos gerentes · ${base}`.toLocaleUpperCase('pt-BR')}
            {fora.length > 0 && <span data-testid="painel-fora"> · FORA DESTE RELATÓRIO: {fora.join(', ')}</span>}
          </div>
          <div style={{ height: 30, fontSize: 23, lineHeight: '30px', fontWeight: 700 }}>{mesLabel}</div>
          <div style={{ marginTop: 7, display: 'grid', gridTemplateColumns: `repeat(${numeros.length}, minmax(0, 1fr))`, gap: 10 }}>
            {numeros.map((n) => <Numero key={n.rotulo} {...n} />)}
          </div>
        </section>

        {m.linhas.map((altura, i) => (
          <div key={i} style={{ marginTop: M.vao, display: 'grid', gridTemplateColumns: `repeat(${m.colunas}, minmax(0, 1fr))`, gap: M.vao, breakInside: 'avoid' }}>
            {a.unidades.slice(i * m.colunas, (i + 1) * m.colunas).map((u) => <Cartao key={u.unitId} u={u} a={a} altura={altura} />)}
          </div>
        ))}
        {a.unidades.length === 0 && <p style={{ marginTop: M.vao, fontSize: 12, color: INK5 }}>Nenhuma unidade neste relatório.</p>}

        <section style={{ marginTop: M.vao, height: m.alturaDaRede, padding: '10px 14px', border: `1px solid ${LINHA}`, borderRadius: 10, background: 'var(--sgo-surface)', overflow: 'hidden', breakInside: 'avoid', ...imprime }} data-testid="painel-rede">
          <div style={{ height: 26, display: 'flex', alignItems: 'baseline', gap: 10 }}>
            <span style={{ fontSize: 13.5, fontWeight: 700, color: INK9, whiteSpace: 'nowrap' }}>Onde a rede ganha e perde pontos</span>
            <span style={{ ...umaLinha, fontSize: 9.8, color: INK5 }}>Aproveitamento de cada componente na soma das unidades deste relatório, do pior para o melhor. O número ao lado do nome são os pontos possíveis.</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 0.9fr 0.9fr', columnGap: 22 }}>
            {colunasDeBarras.map((col, i) => (
              <ul key={i} style={{ margin: 0, padding: 0, listStyle: 'none', minWidth: 0 }}>
                {col.map((c) => <LinhaDeComponente key={c.key} rotulo={c.rotulo} peso={pontosBR(c.possiveis)} pct={c.aproveitamentoPct} altura={M.redeLinha} />)}
              </ul>
            ))}
            <Destaque titulo="Onde a rede mais pontuou" tom="var(--sgo-success)" itens={d.maisPontuou} valor={(c) => `+${pontosBR(c.obtidos)} pts`} rodape={d.melhorUnidade ? `Melhor unidade: ${shortUnitName(d.melhorUnidade.unitName)} (${d.melhorUnidade.notaPct}%)` : null} testId="painel-mais-pontuou" />
            <Destaque titulo="Onde a rede mais perdeu" tom="var(--sgo-danger)" itens={d.maisPerdeu} valor={(c) => `−${pontosBR(c.perdidos)} pts`} rodape={d.piorUnidade ? `Menor nota: ${shortUnitName(d.piorUnidade.unitName)} (${d.piorUnidade.notaPct}%)` : null} testId="painel-mais-perdeu" />
          </div>
        </section>
      </div>
    </div>
  );
}
