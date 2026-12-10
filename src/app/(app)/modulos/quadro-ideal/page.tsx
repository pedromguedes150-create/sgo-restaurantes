import Link from 'next/link';
import { Briefcase } from 'lucide-react';
import { getSessionUser } from '@/lib/auth/session';
import { LargeTitle } from '@/components/layout/page-chrome';
import { QuadroIdealClient } from '@/components/quadro-ideal/quadro-ideal-client';
import { getQuadroIdeal } from '@/lib/quadro-ideal/dados';

export const dynamic = 'force-dynamic';

/**
 * QUADRO IDEAL DE FUNCIONÁRIOS (v1.250.0) — quantas pessoas cada unidade deveria
 * ter, por função, ao lado de quantas tem (ativos do RH) e do que está em aberto
 * em Solicitação de Vagas. As unidades são as do alcance do usuário; o limite de
 * vagas é o da rede.
 */
export default async function QuadroIdealPage() {
  const user = (await getSessionUser())!;
  const tela = await getQuadroIdeal(user);
  return (
    <div className="space-y-4">
      <LargeTitle
        title="Quadro Ideal de Funcionários"
        subtitle="O quadro previsto de cada unidade, por função, comparado com os colaboradores ativos do RH e com as vagas em andamento."
        actions={<Link href="/modulos/vagas" className="sgo-btn" data-testid="ir-para-vagas"><Briefcase className="h-4 w-4" /> Solicitação de Vagas</Link>}
      />
      {tela.cartoes.length === 0
        ? <p className="text-sm text-ink-500">Você não está vinculado a nenhuma unidade ativa.</p>
        : <QuadroIdealClient tela={tela} />}
    </div>
  );
}
