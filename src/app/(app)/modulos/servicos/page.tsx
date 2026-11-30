import Link from 'next/link';
import { Building2, Plus, User } from 'lucide-react';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';
import { unitScopeWhere } from '@/lib/scope/unit-scope';
import { LargeTitle } from '@/components/layout/page-chrome';
import { ListaDePedidos, type PedidoDTO } from '@/components/servicos/lista-pedidos';
import { listarPedidos, permissoesDeServicos } from '@/lib/servicos/pedidos';
import { avaliado, codigoDoPedido, juntarLocal } from '@/lib/servicos/regras';

export const dynamic = 'force-dynamic';

/**
 * PEDIDOS DE SERVIÇO (v1.233.0) — Manutenção, TI e Meio ambiente. O SGO manda
 * o pedido ao sistema da área, mostra o andamento e devolve a avaliação.
 * "Meus pedidos" = os que eu abri; "Da unidade" = todos do meu alcance.
 */
export default async function ServicosPage({ searchParams }: { searchParams: { aba?: string } }) {
  const user = (await getSessionUser())!;
  const perm = await permissoesDeServicos(user);
  if (!perm.ver) return <p className="text-sm text-ink-500">Você não tem acesso aos Pedidos de serviço.</p>;
  const daUnidade = searchParams.aba === 'unidade';
  const agora = new Date();
  const [pedidos, unidades, destinos] = await Promise.all([
    listarPedidos(user, { meus: !daUnidade }),
    prisma.unit.findMany({ where: { active: true, ...unitScopeWhere(user, 'id') }, orderBy: { name: 'asc' }, select: { id: true, name: true } }),
    prisma.servicoDestino.findMany({ select: { tipo: true, prazoAvaliacaoDias: true } }),
  ]);
  const prazo = new Map(destinos.map((d) => [d.tipo, d.prazoAvaliacaoDias]));
  const dto: PedidoDTO[] = pedidos.map((p) => ({
    id: p.id, codigo: codigoDoPedido(p.number), tipo: p.tipo, unitId: p.unitId, unidade: p.unit.name,
    resumo: p.descricao.length > 140 ? `${p.descricao.slice(0, 140)}…` : p.descricao, local: juntarLocal(p.setor ?? p.tipoServico, p.onde), prioridade: p.prioridade,
    situacao: p.situacao, numeroDestino: p.numeroDestino, solicitante: p.solicitanteNome, criadoEm: p.createdAt.toISOString(),
    avaliado: avaliado(p, prazo.get(p.tipo) ?? 7, agora), meu: p.solicitanteId === user.id,
  }));

  return (
    <div className="space-y-4">
      <LargeTitle
        title="Pedidos de serviço"
        subtitle="Manutenção, TI e Meio ambiente: você pede aqui, a área atende no sistema dela e o andamento volta para esta tela."
        tabs={[
          { label: 'Meus pedidos', icon: <User className="h-3.5 w-3.5" />, href: '/modulos/servicos', active: !daUnidade, testId: 'aba-meus' },
          { label: unidades.length > 1 ? 'Das unidades' : 'Da unidade', icon: <Building2 className="h-3.5 w-3.5" />, href: '/modulos/servicos?aba=unidade', active: daUnidade, testId: 'aba-unidade' },
        ]}
        actions={perm.pedir ? <Link href="/modulos/servicos/novo" className="sgo-btn sgo-btn--primary" data-testid="novo-pedido-link"><Plus className="h-4 w-4" /> Novo pedido</Link> : undefined}
      />
      <ListaDePedidos pedidos={dto} unidades={unidades} daUnidade={daUnidade} />
    </div>
  );
}
