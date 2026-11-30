import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';
import { LargeTitle } from '@/components/layout/page-chrome';
import { DestinosAdmin } from '@/components/servicos/destinos-admin';
import { listarDePara, listarDestinos } from '@/lib/servicos/destinos';

export const dynamic = 'force-dynamic';

/** Configurações → Destinos dos pedidos de serviço: para onde vai cada tipo (SGE, TI, Meio Ambiente). */
export default async function DestinosPage() {
  const user = (await getSessionUser())!;
  const [destinos, dePara, unidades] = await Promise.all([
    listarDestinos(),
    listarDePara(),
    prisma.unit.findMany({ where: { active: true }, orderBy: { name: 'asc' }, select: { id: true, name: true } }),
  ]);
  return (
    <div className="space-y-4">
      <Link href="/modulos/servicos" className="inline-flex items-center gap-1 text-sm text-ink-500 hover:text-ink-900"><ArrowLeft className="h-4 w-4" /> Pedidos de serviço</Link>
      <LargeTitle title="Destinos dos pedidos de serviço" subtitle="Para onde vai cada tipo de pedido. Tipo desligado aparece como “Em breve” para quem pede; a chave fica cifrada e não é mostrada de novo." />
      <DestinosAdmin
        destinos={destinos.map((d) => ({ ...d, dePara: Object.fromEntries(dePara.filter((x) => x.tipo === d.tipo).map((x) => [x.unitId, x.nomeNoDestino])) }))}
        unidades={unidades}
        podeEditar={user.role === 'ADMIN' || user.role === 'CEO'}
      />
    </div>
  );
}
