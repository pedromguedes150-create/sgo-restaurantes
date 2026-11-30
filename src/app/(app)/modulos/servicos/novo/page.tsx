import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';
import { unitScopeWhere } from '@/lib/scope/unit-scope';
import { LargeTitle } from '@/components/layout/page-chrome';
import { NovoPedido } from '@/components/servicos/novo-pedido';
import { destinosParaATela } from '@/lib/servicos/destinos';
import { permissoesDeServicos, ultimoTelefone } from '@/lib/servicos/pedidos';

export const dynamic = 'force-dynamic';

export default async function NovoPedidoPage() {
  const user = (await getSessionUser())!;
  const perm = await permissoesDeServicos(user);
  if (!perm.pedir) return <p className="text-sm text-ink-500">Você não tem permissão para abrir pedido de serviço.</p>;
  const [destinos, unidades, telefone] = await Promise.all([
    destinosParaATela(),
    prisma.unit.findMany({ where: { active: true, ...unitScopeWhere(user, 'id') }, orderBy: { name: 'asc' }, select: { id: true, name: true } }),
    ultimoTelefone(user.id),
  ]);
  return (
    <div className="space-y-4">
      <Link href="/modulos/servicos" className="inline-flex items-center gap-1 text-sm font-semibold text-brand"><ArrowLeft className="h-4 w-4" /> Pedidos de serviço</Link>
      <LargeTitle title="Novo pedido" subtitle="Escolha o tipo, conte o que está acontecendo e envie. Você recebe o número na hora e acompanha por aqui." />
      {unidades.length === 0
        ? <p className="text-sm text-ink-500">Você não está vinculado a nenhuma unidade ativa.</p>
        : <NovoPedido destinos={destinos} unidades={unidades} telefoneInicial={telefone ?? ''} nome={user.name} />}
    </div>
  );
}
