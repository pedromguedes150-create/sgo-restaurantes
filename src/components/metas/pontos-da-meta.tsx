import Link from 'next/link';
import { shortUnitName } from '@/lib/unit-name';
import { COR_FAIXA, faixaDaMeta } from '@/lib/metas/graficos';
import { contaPorExtenso, pontosBR, type LinhaDaUnidade, type LinhaDoGerente, type PontosDaNota, type SomaDePontos } from '@/lib/metas/pontos';
import type { ModoIndividual } from '@/lib/metas/nota-individual';

/**
 * PONTOS DA META NA TELA (v1.236.0) — três quadros que respondem, sem conta de
 * cabeça: quantos pontos a unidade podia fazer, quantos fez, quantos perdeu e
 * como isso vira a nota; a mesma soma unidade por unidade; e o desempenho de
 * cada gerente. Componentes de servidor: só apresentam o que `pontos.ts` soma.
 */

const corDaNota = (pct: number) => COR_FAIXA[faixaDaMeta(pct)];

function Caixa({ rotulo, valor, apoio, cor, testId }: { rotulo: string; valor: string; apoio?: string; cor?: string; testId?: string }) {
  return (
    <div className="min-w-[8rem] flex-1 rounded-lg border border-line bg-surface px-3 py-2" data-testid={testId}>
      <span className="sgo-type-11 block uppercase text-ink-500">{rotulo}</span>
      <span className="block text-lg font-bold tabular-nums text-ink-900" style={cor ? { color: cor } : undefined}>{valor}</span>
      {apoio && <span className="sgo-type-11 block text-ink-500">{apoio}</span>}
    </div>
  );
}

/** A conta da unidade (ou da pessoa) em seis caixas, da esquerda para a direita, + a frase por extenso. */
export function ResumoDePontos({ p }: { p: PontosDaNota }) {
  return (
    <div className="space-y-2" data-testid="resumo-de-pontos">
      <div className="flex flex-wrap gap-2">
        <Caixa rotulo="Pontos possíveis" valor={pontosBR(p.possiveis)} apoio="soma dos pesos medidos" testId="pontos-possiveis" />
        <Caixa rotulo="Pontos obtidos" valor={pontosBR(p.obtidos)} cor="var(--sgo-success)" testId="pontos-obtidos" />
        <Caixa rotulo="Pontos perdidos" valor={pontosBR(p.perdidos)} cor={p.perdidos > 0 ? 'var(--sgo-danger)' : undefined} apoio={p.maiorPerda ? `mais em: ${p.maiorPerda.name}` : undefined} testId="pontos-perdidos" />
        <Caixa rotulo="Aproveitamento" valor={`${p.aproveitamentoPct}%`} apoio="obtidos ÷ possíveis" testId="pontos-aproveitamento" />
        <Caixa rotulo="Descontos" valor={p.descontoPct > 0 ? `−${p.descontoPct}` : '0'} cor={p.descontoPct > 0 ? 'var(--sgo-danger)' : undefined} apoio={p.descontos.map((d) => d.name).join(' · ') || 'nenhum'} testId="pontos-descontos" />
        <Caixa rotulo="Nota final" valor={`${p.notaPct}%`} cor={corDaNota(p.notaPct)} testId="pontos-nota" />
      </div>
      <p className="text-xs text-ink-700" data-testid="conta-por-extenso"><b>A conta:</b> {contaPorExtenso(p)}</p>
      {p.descontos.length > 0 && (
        <ul className="text-xs text-danger">
          {p.descontos.map((d) => <li key={d.name}>{d.name}: −{d.total} na nota{d.detalhe ? ` — ${d.detalhe}` : ''}</li>)}
        </ul>
      )}
    </div>
  );
}

const th = 'text-right';
const num = 'text-right tabular-nums';

/** Unidade por unidade: possíveis, obtidos, perdidos, aproveitamento, descontos e nota — com a soma da rede no rodapé. */
export function PontosPorUnidade({ linhas, soma, selecionada, hrefDe }: { linhas: LinhaDaUnidade[]; soma: SomaDePontos; selecionada?: string | null; hrefDe: (unitId: string) => string }) {
  return (
    <div className="overflow-x-auto p-4">
      <table className="sgo-tbl w-full text-sm" data-testid="pontos-por-unidade">
        <thead>
          <tr><th className="text-left">Unidade</th><th className={th}>Possíveis</th><th className={th}>Obtidos</th><th className={th}>Perdidos</th><th className={th}>Aproveit.</th><th className={th}>Descontos</th><th className={th}>Nota final</th><th className="text-left">Onde mais perdeu</th></tr>
        </thead>
        <tbody>
          {linhas.map((l) => (
            <tr key={l.unitId} className={l.unitId === selecionada ? 'bg-brand-tint' : undefined} data-testid="linha-da-unidade">
              <td className="whitespace-normal"><Link href={hrefDe(l.unitId)} className="font-semibold text-ink-900 hover:text-brand">{shortUnitName(l.unitName)}</Link></td>
              <td className={num}>{pontosBR(l.possiveis)}</td>
              <td className={`${num} text-success`}>{pontosBR(l.obtidos)}</td>
              <td className={`${num} ${l.perdidos > 0 ? 'text-danger' : ''}`}>{pontosBR(l.perdidos)}</td>
              <td className={num}>{l.possiveis > 0 ? `${l.aproveitamentoPct}%` : '—'}</td>
              <td className={`${num} ${l.descontoPct > 0 ? 'text-danger' : ''}`} title={l.descontos.map((d) => `${d.name}: −${d.total}${d.detalhe ? ` (${d.detalhe.replace('você está', 'está')})` : ''}`).join('\n') || undefined}>{l.descontoPct > 0 ? `−${l.descontoPct}` : '0'}</td>
              <td className={`${num} font-bold`} style={{ color: corDaNota(l.notaPct) }}>{l.notaPct}%</td>
              <td className="whitespace-normal text-xs text-ink-700">{l.maiorPerda ? `${l.maiorPerda.name} (−${pontosBR(l.maiorPerda.perdidos)})` : '—'}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="font-semibold" data-testid="soma-da-rede">
            <td>Soma das {soma.linhas} unidade(s)</td>
            <td className={num}>{pontosBR(soma.possiveis)}</td>
            <td className={`${num} text-success`}>{pontosBR(soma.obtidos)}</td>
            <td className={`${num} text-danger`}>{pontosBR(soma.perdidos)}</td>
            <td className={num}>{soma.aproveitamentoPct == null ? '—' : `${soma.aproveitamentoPct}%`}</td>
            <td />
            <td className={num}>{soma.notaMediaPct == null ? '—' : `média ${soma.notaMediaPct}%`}</td>
            <td />
          </tr>
        </tfoot>
      </table>
      <p className="sgo-type-11 mt-2 text-ink-500">Possíveis = soma dos pesos dos componentes que tiveram algo a medir no mês. Aproveitamento = obtidos ÷ possíveis. Nota final = aproveitamento menos os descontos. Na soma, o aproveitamento é o da rede inteira e a nota é a média simples das unidades.</p>
    </div>
  );
}

const TEXTO_DO_MODO: Record<ModoIndividual, string> = {
  OFICIAL: 'Nota individual: checklists, desperdício, comandas e cofre contam pelos dias de plantão de cada gerente (com a participação dele); comunicados e a folga, pelo que é dele. Os demais componentes vêm da unidade.',
  SIMULACAO: 'Neste mês a nota do gerente é a da unidade, com o desconto de folga só para quem está sem folga cadastrada. A nota individual por plantão vale a partir de dezembro/2026.',
  DESLIGADA: 'Neste mês a nota do gerente é a da unidade, com o desconto de folga só para quem está sem folga cadastrada.',
};

/** Um gerente por linha (por unidade): pontos, descontos, nota e onde mais perdeu. */
export function DesempenhoDosGerentes({ linhas, modo, selecionada }: { linhas: LinhaDoGerente[]; modo: ModoIndividual; selecionada?: string | null }) {
  if (linhas.length === 0) return <p className="p-4 text-sm text-ink-500">Nenhum gerente ou coordenador vinculado às unidades.</p>;
  const daUnidade = selecionada ? linhas.filter((l) => l.unitId === selecionada) : [];
  const ordenadas = [...daUnidade, ...linhas.filter((l) => l.unitId !== selecionada)];
  return (
    <div className="overflow-x-auto p-4">
      <p className="mb-2 text-xs text-ink-700">{TEXTO_DO_MODO[modo]}</p>
      <table className="sgo-tbl w-full text-sm" data-testid="desempenho-dos-gerentes">
        <thead>
          <tr><th className="text-left">Gerente</th><th className="text-left">Unidade</th><th className={th}>Possíveis</th><th className={th}>Obtidos</th><th className={th}>Perdidos</th><th className={th}>Aproveit.</th><th className={th}>Descontos</th><th className={th}>Nota</th><th className="text-left">Onde mais perdeu</th></tr>
        </thead>
        <tbody>
          {ordenadas.map((l) => (
            <tr key={`${l.userId}:${l.unitId}`} className={l.unitId === selecionada ? 'bg-brand-tint' : undefined} data-testid="linha-do-gerente">
              <td className="whitespace-normal">
                <span className="block font-semibold text-ink-900">{l.name}</span>
                <span className="sgo-type-11 block text-ink-500">{l.roleLabel}{l.leitura === 'INDIVIDUAL' ? ' · nota individual' : ' · nota da unidade'}{l.semHorario ? ' · sem horário na Escala de gerentes' : ''}</span>
              </td>
              <td className="whitespace-normal">{shortUnitName(l.unitName)}</td>
              <td className={num}>{pontosBR(l.possiveis)}</td>
              <td className={`${num} text-success`}>{pontosBR(l.obtidos)}</td>
              <td className={`${num} ${l.perdidos > 0 ? 'text-danger' : ''}`}>{pontosBR(l.perdidos)}</td>
              <td className={num}>{l.possiveis > 0 ? `${l.aproveitamentoPct}%` : '—'}</td>
              <td className={`${num} ${l.descontoPct > 0 ? 'text-danger' : ''}`} title={l.descontos.map((d) => `${d.name}: −${d.total}${d.detalhe ? ` (${d.detalhe.replace('você está', 'está')})` : ''}`).join('\n') || undefined}>{l.descontoPct > 0 ? `−${l.descontoPct}` : '0'}</td>
              <td className={`${num} font-bold`} style={{ color: corDaNota(l.notaPct) }}>{l.notaPct}%</td>
              <td className="whitespace-normal text-xs text-ink-700">{l.maiorPerda ? `${l.maiorPerda.name} (−${pontosBR(l.maiorPerda.perdidos)})` : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="sgo-type-11 mt-2 text-ink-500">Quem cuida de mais de uma unidade aparece uma vez em cada. O detalhe componente a componente de cada pessoa está na aba Uso do SGO → Meta por usuário.</p>
    </div>
  );
}
