import { Building2, Inbox, LayoutList, ListChecks, PackageCheck, ShoppingBasket } from 'lucide-react';
import { getSessionUser } from '@/lib/auth/session';
import { canEditModule } from '@/lib/permissions';
import { listarRecebidos, nomesDosSetoresDoUsuario, setoresParaPedido, unidadesDaCaixa, type SituacaoDaCaixa } from '@/lib/pedidos/pedidos';
import { DESTINOS, normalizarDestino, podeAtender, resumoDaCaixa } from '@/lib/pedidos/regras';
import { shortUnitName } from '@/lib/unit-name';
import { LargeTitle } from '@/components/layout/page-chrome';
import { SgoKpi, SgoKpis } from '@/components/sgo/sgo-kpi';
import { UnitSelectNav } from '@/components/ui/unit-select-nav';
import { RecebidosClient } from '@/components/pedidos/recebidos-client';

export const dynamic = 'force-dynamic';

const TODAS = 'todas';

/**
 * CAIXA DE ENTRADA do CD/Fábrica/Almoxarifado (v1.185.0 · v1.188.0): o
 * separador vê os blocos do seu setor; Admin/CEO veem tudo. A aba padrão é
 * TODOS — o pedido atendido não some da lista (decisão do Pedro); "Em aberto"
 * e "Atendidos" são recortes.
 *
 * v1.251.0 (pedido do Daniel, 15/12, print): filtro por UNIDADE (`?unidade=`,
 * só as que têm pedido no recorte), resumo no topo e, na aba Atendidos, o
 * pedido já resolvido nasce RECOLHIDO (setores e contagem à vista, itens num
 * toque). Só apresentação e um AND na consulta: nenhuma regra mudou.
 */
export default async function PedidosRecebidosPage({ searchParams }: { searchParams: { situacao?: string; destino?: string; unidade?: string } }) {
  const user = (await getSessionUser())!;
  const situacao: SituacaoDaCaixa = searchParams.situacao === 'abertos' ? 'abertos' : searchParams.situacao === 'atendidos' ? 'atendidos' : 'todos';
  const destino = normalizarDestino(searchParams.destino) ?? undefined;
  const [unidades, podeEditar, setores, meusSetores] = await Promise.all([unidadesDaCaixa(user, { situacao, destino }), canEditModule(user.role, 'ORDERS_INBOX'), setoresParaPedido(), nomesDosSetoresDoUsuario(user)]);
  /* A unidade da URL só vale se estiver entre as que têm pedido no recorte: trocar de aba/destino não deixa um filtro "fantasma" esvaziando a tela. */
  const unitId = unidades.some((u) => u.id === searchParams.unidade) ? searchParams.unidade : undefined;
  const pedidos = await listarRecebidos(user, { situacao, destino, unitId });
  const resumo = resumoDaCaixa(pedidos);
  /* v1.195.1 — a tela DIZ quais setores o separador atende (principal + adicionais): "só aparece câmara fria" virou pergunta que a tela responde. */
  const subtituloDoSeparador = meusSetores.length
    ? `Seus setores: ${meusSetores.join(' · ')}. Os pedidos das unidades com itens desses setores. Marque "Em separação" ao começar (o gerente deixa de poder alterar) e "Atendido" ao terminar. Abrir mostra o pedido inteiro; Imprimir gera a folha.`
    : 'Sua conta ainda não tem setor do CD vinculado — peça ao Administrador (Configurações → Usuários) para definir o setor; sem ele nenhum pedido aparece aqui.';
  const link = (s: string, d?: string) => {
    const q = new URLSearchParams({ situacao: s });
    if (d) q.set('destino', d);
    if (unitId) q.set('unidade', unitId);
    return `/modulos/pedidos/recebidos?${q.toString()}`;
  };
  const opcoesDeUnidade = [{ id: TODAS, name: `Todas as unidades (${unidades.length})` }, ...unidades.map((u) => ({ id: u.id, name: shortUnitName(u.name) }))];

  return (
    <div className="space-y-4">
      <LargeTitle
        title="Pedidos recebidos"
        subtitle={user.role === 'SEPARATOR' ? subtituloDoSeparador : 'Tudo que as unidades pediram à Fábrica, ao CD e ao Almoxarifado, por setor.'}
        tabs={[
          { label: 'Todos', icon: <LayoutList className="h-3.5 w-3.5" />, href: link('todos', destino), active: situacao === 'todos', testId: 'aba-todos' },
          { label: 'Em aberto', icon: <Inbox className="h-3.5 w-3.5" />, href: link('abertos', destino), active: situacao === 'abertos', testId: 'aba-abertos' },
          { label: 'Atendidos', icon: <PackageCheck className="h-3.5 w-3.5" />, href: link('atendidos', destino), active: situacao === 'atendidos', testId: 'aba-atendidos' },
        ]}
      />
      <div className="sgo-filtros -mx-4" data-testid="filtros-da-caixa">
        {unidades.length > 0 && (
          <>
            <span className="sgo-label">Unidade</span>
            <UnitSelectNav units={opcoesDeUnidade} selected={unitId ?? TODAS} paramName="unidade" label="Filtrar por unidade" className="w-64 max-w-full" />
          </>
        )}
        {user.role !== 'SEPARATOR' && (
          <>
            <span className="sgo-label">Destino</span>
            <span className="inline-flex flex-wrap gap-1">
              <a className={`sgo-btn sgo-btn--sm${!destino ? ' sgo-btn--primary' : ''}`} href={link(situacao)}>Todos</a>
              {DESTINOS.map((d) => <a key={d.key} className={`sgo-btn sgo-btn--sm${destino === d.key ? ' sgo-btn--primary' : ''}`} href={link(situacao, d.key)}>{d.curto}</a>)}
            </span>
          </>
        )}
      </div>
      {pedidos.length > 0 && (
        <SgoKpis>
          <SgoKpi label="Pedidos" value={resumo.pedidos} meta={pedidos.length === 300 ? 'os 300 mais recentes' : 'nesta lista'} icon={ShoppingBasket} testId="kpi-pedidos" />
          <SgoKpi label="Unidades" value={resumo.unidades} meta={unitId ? 'filtro ligado' : 'com pedido na lista'} icon={Building2} testId="kpi-unidades" />
          <SgoKpi label="Setores" value={resumo.setores} meta="blocos de setor" icon={LayoutList} testId="kpi-setores" />
          <SgoKpi label="Itens" value={resumo.itens} meta="linhas pedidas" icon={ListChecks} testId="kpi-itens" />
        </SgoKpis>
      )}
      <RecebidosClient pedidos={pedidos} podeMarcar={podeAtender(user.role) && podeEditar} setores={setores} recolherAtendidos={situacao === 'atendidos'} />
    </div>
  );
}
