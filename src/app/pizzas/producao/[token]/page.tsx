import { CabecalhoPublico, LinkInvalido } from '@/components/pizzas/cabecalho-publico';
import { CalculadoraDeMassa } from '@/components/pizzas/calculadora-massa';
import { JANELA_DE_DIAS, hojeDaUnidade, receitaVigente, ultimasProducoes, unidadeDaCalculadora } from '@/lib/pizzas/producao-massa';

export const dynamic = 'force-dynamic';

const somarDias = (iso: string, n: number) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

/**
 * Calculadora de Produção de Massa pelo LINK próprio — sem login, fora do
 * grupo (app). A unidade sai do token, no servidor; a receita chega pronta.
 */
export default async function CalculadoraDeMassaPage({ params }: { params: { token: string } }) {
  const unit = await unidadeDaCalculadora(params.token);
  if (!unit) return <LinkInvalido />;
  const hoje = hojeDaUnidade(unit);
  const [{ versao, receita }, ultimas] = await Promise.all([receitaVigente(), ultimasProducoes(unit.id)]);

  return (
    <div className="mx-auto min-h-dvh max-w-3xl bg-canvas p-4 print:max-w-none print:p-0">
      <div className="print:hidden">
        <CabecalhoPublico titulo="Calculadora de Produção de Massa" unidade={unit.name} />
      </div>
      <CalculadoraDeMassa token={params.token} hoje={hoje} dataMin={somarDias(hoje, -JANELA_DE_DIAS)} dataMax={somarDias(hoje, JANELA_DE_DIAS)} versao={versao} receita={receita} ultimas={ultimas} />
    </div>
  );
}
