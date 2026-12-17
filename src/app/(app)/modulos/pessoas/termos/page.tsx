import Link from 'next/link';
import { getSessionUser } from '@/lib/auth/session';
import { listarTermos } from '@/lib/termos-escala/termos';
import { dataBR, ROTULO_DO_TERMO, TOM_DO_TERMO, type StatusDoTermo } from '@/lib/termos-escala/regras';
import { integracaoLigada } from '@/lib/zapsign/config';
import { LargeTitle } from '@/components/layout/page-chrome';
import { StatusBadge } from '@/components/ui/status-badge';
import { shortUnitName } from '@/lib/unit-name';

export const dynamic = 'force-dynamic';

const FILTROS: { valor: string; rotulo: string }[] = [
  { valor: 'AGUARDANDO', rotulo: 'Aguardando assinatura' },
  { valor: 'ASSINADO', rotulo: 'Assinados' },
  { valor: 'encerrados', rotulo: 'Recusados, cancelados e vencidos' },
  { valor: 'todos', rotulo: 'Todos' },
];

/**
 * TERMOS DE MUDANÇA DE HORÁRIO (v1.253.0) — todos os termos do alcance do
 * usuário. Abre em "Aguardando assinatura": é a fila de quem precisa cobrar.
 */
export default async function TermosDeEscalaPage({ searchParams }: { searchParams: { situacao?: string } }) {
  const user = (await getSessionUser())!;
  const situacao = FILTROS.some((f) => f.valor === searchParams.situacao) ? searchParams.situacao! : 'AGUARDANDO';
  const [todos, ligada] = await Promise.all([listarTermos(user), integracaoLigada()]);
  const termos = todos.filter((t) => situacao === 'todos' ? true : situacao === 'encerrados' ? ['RECUSADO', 'CANCELADO', 'EXPIRADO'].includes(t.status) : t.status === (situacao as StatusDoTermo));
  const conta = (v: string) => todos.filter((t) => v === 'todos' ? true : v === 'encerrados' ? ['RECUSADO', 'CANCELADO', 'EXPIRADO'].includes(t.status) : t.status === v).length;

  return (
    <div className="space-y-4">
      <LargeTitle
        title="Termos de mudança de horário"
        subtitle={<>O horário novo só passa a valer quando o colaborador e o gestor assinam. <Link href="/modulos/pessoas" className="font-semibold text-brand hover:underline">← Gestão de Pessoas</Link></>}
        tabs={FILTROS.map((f) => ({ label: `${f.rotulo} (${conta(f.valor)})`, href: `/modulos/pessoas/termos?situacao=${f.valor}`, active: situacao === f.valor, testId: `filtro-${f.valor}` }))}
      />
      {!ligada && (
        <p className="rounded-lg border border-warning/40 bg-warning-bg p-3 text-sm text-ink-900" data-testid="aviso-integracao-desligada">
          A assinatura pelo ZapSign está <b>desligada</b> (falta o token ou o texto do termo em Configurações → APIs & Integrações). Enquanto isso, a mudança de escala é aplicada na hora, sem termo.
        </p>
      )}
      <div className="sgo-panel sgo-panel--solid overflow-x-auto">
        {termos.length === 0 ? (
          <p className="p-4 text-sm text-ink-500">Nenhum termo nesta situação.</p>
        ) : (
          <table className="sgo-tbl w-full text-sm" data-testid="tabela-termos">
            <thead><tr><th>Nº</th><th>Colaborador</th><th>Unidade</th><th>Mudança</th><th>A partir de</th><th>Assinaturas</th><th>Situação</th><th /></tr></thead>
            <tbody>
              {termos.map((t) => (
                <tr key={t.id}>
                  <td className="tabular-nums">{t.number}</td>
                  <td className="font-semibold text-ink-900">{t.collaboratorName}</td>
                  <td>{shortUnitName(t.unitName)}</td>
                  <td className="whitespace-normal"><span className="text-ink-500">{t.textoDe}</span> → <b>{t.textoPara}</b></td>
                  <td className="tabular-nums">{dataBR(t.appliedFrom ?? t.valeDe)}</td>
                  <td className="tabular-nums">{t.signers.filter((s) => s.status === 'ASSINOU').length} de {t.signers.length}</td>
                  <td><StatusBadge tone={TOM_DO_TERMO[t.status]}>{ROTULO_DO_TERMO[t.status]}</StatusBadge></td>
                  <td><Link href={`/modulos/pessoas/termos/${t.id}`} className="sgo-btn sgo-btn--sm" data-testid="abrir-termo">Abrir</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
