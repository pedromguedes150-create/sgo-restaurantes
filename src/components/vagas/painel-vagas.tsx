import { ETAPAS } from '@/lib/vagas/acompanhamento';
import { BarrasDeParticipacao } from '@/components/shared/leitura-executiva';
import { shortUnitName } from '@/lib/unit-name';
import type { Barra, Painel } from '@/lib/vagas/painel';

const n1 = (v: number | null, sufixo: string) => (v === null ? '—' : `${v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${sufixo}`);
const itens = (bs: Barra[], rotulo: (s: string) => string = (s) => s) => bs.map((b) => ({ rotulo: rotulo(b.rotulo), valor: String(b.n), pct: b.pct }));

function Numero({ rotulo, valor, apoio, cor, testId }: { rotulo: string; valor: number; apoio?: string; cor?: string; testId?: string }) {
  return (
    <div className="sgo-panel sgo-panel--solid px-3 py-2" data-testid={testId}>
      <p className="text-xs font-semibold leading-tight text-ink-500">{rotulo}</p>
      <p className={`sgo-type-24 font-bold tabular-nums ${cor ?? 'text-ink-900'}`}>{valor}</p>
      {apoio && <p className="sgo-type-11 leading-tight text-ink-500">{apoio}</p>}
    </div>
  );
}

/**
 * v1.249.0 — O FUNIL: as 11 etapas em ordem, com quantas vagas em aberto estão
 * paradas em cada uma. Etapa sem vaga fica apagada — o gargalo salta à vista.
 */
function Funil({ porEtapa, emAberto }: { porEtapa: Barra[]; emAberto: number }) {
  const n = new Map(porEtapa.map((b) => [b.rotulo, b.n]));
  const maior = Math.max(1, ...porEtapa.map((b) => b.n));
  return (
    <section className="sgo-panel sgo-panel--solid p-4" data-testid="painel-funil">
      <h2 className="text-sm font-bold text-ink-900">Onde estão as vagas em aberto</h2>
      <p className="mb-3 text-xs text-ink-500">{emAberto === 0 ? 'Nenhuma vaga em aberto no período.' : 'Cada etapa do caminho e quantas vagas estão paradas nela agora.'}</p>
      <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
        {ETAPAS.filter((e) => e.n > 1 && e.n < 11).map((e) => {
          const q = n.get(e.nome) ?? 0;
          return (
            <li key={e.n} className={`rounded-card border px-3 py-2 ${q > 0 ? 'border-brand bg-brand-tint' : 'border-line bg-sunken'}`} data-etapa={e.n} data-vagas={q}>
              <p className="flex items-baseline justify-between gap-2">
                <span className={`min-w-0 break-words text-xs font-semibold leading-tight ${q > 0 ? 'text-ink-900' : 'text-ink-500'}`}>{e.n}. {e.nome}</span>
                <span className={`sgo-type-17 font-bold tabular-nums ${q > 0 ? 'text-brand' : 'text-ink-400'}`}>{q}</span>
              </p>
              <p className="sgo-type-11 text-ink-500">{e.quem}</p>
              <div className="mt-1 h-1 overflow-hidden rounded-pill bg-line" aria-hidden>
                {q > 0 && <div className="h-full rounded-pill bg-brand" style={{ width: `${(q / maior) * 100}%` }} />}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** O PAINEL de vagas (sem estado): cartões, tempos, origem dos candidatos, barras e a tabela por unidade. */
export function PainelDeVagas({ p }: { p: Painel }) {
  return (
    <div className="space-y-4" data-testid="painel-de-vagas">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6" data-testid="painel-numeros">
        <Numero rotulo="Solicitações" valor={p.solicitacoes} apoio={`${p.pessoas} pessoa(s)`} testId="painel-solicitacoes" />
        <Numero rotulo="Em aberto" valor={p.emAberto} apoio={p.urgentes ? `${p.urgentes} urgente(s)` : undefined} />
        <Numero rotulo="Precisam de atenção" valor={p.atencao} apoio={p.atrasadas ? `${p.atrasadas} atrasada(s)` : undefined} cor={p.atrasadas ? 'text-danger' : p.atencao ? 'text-warning' : undefined} />
        <Numero rotulo="Com o supervisor" valor={p.comOSupervisor} apoio={p.devolvidas ? `+ ${p.devolvidas} devolvida(s)` : undefined} />
        <Numero rotulo="No RH" valor={p.noRh} />
        <Numero rotulo="Concluídas" valor={p.concluidas} apoio={p.canceladas ? `${p.canceladas} cancelada(s)` : undefined} cor={p.concluidas ? 'text-success' : undefined} />
      </div>

      <Funil porEtapa={p.porEtapa} emAberto={p.emAberto} />

      <section className="sgo-panel sgo-panel--solid grid grid-cols-1 gap-3 p-4 sm:grid-cols-3" data-testid="painel-tempos">
        <div className="rounded-card bg-sunken p-3">
          <p className="text-xs font-semibold text-ink-500">Aprovação do supervisor</p>
          <p className="sgo-type-24 font-bold tabular-nums text-ink-900">{n1(p.aprovacaoMediaH, 'h')}</p>
          <p className="text-xs text-ink-500">{p.aprovacaoNoPrazoPct === null ? 'nenhuma aprovada no período' : `${Math.round(p.aprovacaoNoPrazoPct)}% dentro de 1 dia útil`}</p>
        </div>
        <div className="rounded-card bg-sunken p-3">
          <p className="text-xs font-semibold text-ink-500">No RH até concluir</p>
          <p className="sgo-type-24 font-bold tabular-nums text-ink-900">{n1(p.rhAteConcluirDias, 'dias')}</p>
          <p className="text-xs text-ink-500">da aprovação à contratação concluída</p>
        </div>
        <div className="rounded-card bg-sunken p-3">
          <p className="text-xs font-semibold text-ink-500">Do pedido à contratação</p>
          <p className="sgo-type-24 font-bold tabular-nums text-ink-900">{n1(p.pedidoAteContratacaoDias, 'dias')}</p>
          <p className="text-xs text-ink-500">média das concluídas</p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <BarrasDeParticipacao titulo="Origem dos candidatos" itens={itens(p.origem)} vazio="Nenhuma solicitação no período." />
        <BarrasDeParticipacao titulo="Quem trouxe o candidato aprovado" itens={itens(p.quemTrouxeOAprovado)} vazio="Nenhum candidato aprovado no período." />
        <BarrasDeParticipacao titulo="Em aberto, por etapa" itens={itens(p.porEtapa)} vazio="Nenhuma vaga em aberto." />
        <BarrasDeParticipacao titulo="Currículos por situação" itens={itens(p.curriculosPorSituacao)} vazio="Nenhum currículo no período." />
        <BarrasDeParticipacao titulo="Pessoas por motivo" itens={itens(p.pessoasPorMotivo)} vazio="Nenhuma pessoa pedida no período." />
        <BarrasDeParticipacao titulo="Pessoas por cargo" itens={itens(p.pessoasPorCargo)} vazio="Nenhuma pessoa pedida no período." />
      </div>

      {p.porUnidade.length > 0 && (
        <section className="sgo-panel sgo-panel--solid overflow-hidden" data-testid="painel-por-unidade">
          <p className="sgo-panel__title px-4 pt-3">Por unidade</p>
          <div className="overflow-x-auto">
            <table className="sgo-tbl w-full text-sm">
              <thead>
                <tr>
                  <th className="text-left">Unidade</th><th className="text-right">Solicitações</th><th className="text-right">Pessoas</th><th className="text-right">Em aberto</th>
                  <th className="text-right">Atenção</th><th className="text-right">Concluídas</th><th className="text-right">Canceladas</th><th className="text-right">Sem currículo</th><th className="text-right">Aprovação média</th>
                </tr>
              </thead>
              <tbody>
                {p.porUnidade.map((u) => (
                  <tr key={u.unitId}>
                    <td className="font-semibold text-ink-900">{shortUnitName(u.unidade)}</td>
                    <td className="text-right tabular-nums">{u.solicitacoes}</td>
                    <td className="text-right tabular-nums">{u.pessoas}</td>
                    <td className="text-right tabular-nums">{u.emAberto}</td>
                    <td className={`text-right tabular-nums ${u.atencao ? 'font-semibold text-warning' : ''}`}>{u.atencao}</td>
                    <td className="text-right tabular-nums">{u.concluidas}</td>
                    <td className="text-right tabular-nums">{u.canceladas}</td>
                    <td className="text-right tabular-nums">{Math.round(u.semCurriculoPct)}%</td>
                    <td className="text-right tabular-nums">{n1(u.aprovacaoMediaH, 'h')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
