import { prisma } from '@/lib/db/prisma';
import { getConfigDoQuadro } from '@/lib/quadro-ideal/dados';
import { quadroDasUnidades, vagasNoQuadro, pedidoNoQuadro, type QuadroPorUnidade, type SituacaoNoQuadro, type VagaNoQuadro } from '@/lib/vagas/quadro';

/**
 * VAGA × QUADRO — leitura (servidor, v1.258.0).
 *
 * O quadro é da UNIDADE, não de quem olha: todas as vagas abertas dela entram
 * na conta, mesmo as que o usuário não pediu. Nada é gravado aqui.
 *
 * "Em aviso" = colaborador ainda ativo com pedido de desligamento APROVADO
 * (Pessoas → Desligamentos). É o dado mais próximo que o Restaurante tem.
 */

const ABERTAS = ['PENDENTE_APROVACAO', 'DEVOLVIDA', 'APROVADA'];

export interface LeituraDoQuadro { quadro: QuadroPorUnidade; abertas: VagaNoQuadro[] }

export async function lerQuadro(unitIds: string[]): Promise<LeituraDoQuadro> {
  const ids = [...new Set(unitIds)].filter(Boolean);
  if (ids.length === 0) return { quadro: {}, abertas: [] };
  const cfg = await getConfigDoQuadro();
  const ideais = Object.fromEntries(ids.filter((id) => cfg.unidades[id]).map((id) => [id, cfg.unidades[id]]));
  /* Unidade sem quadro ideal: a regra não se aplica — nem vale a pena ler o resto. */
  const comQuadro = Object.keys(ideais);
  if (comQuadro.length === 0) return { quadro: {}, abertas: [] };

  const [colaboradores, desligamentos, vagas] = await Promise.all([
    prisma.collaborator.findMany({
      where: { active: true, units: { some: { unitId: { in: comQuadro } } } },
      select: { id: true, jobTitle: true, units: { select: { unitId: true } } },
    }),
    prisma.termination.findMany({
      where: { status: 'APPROVED', unitId: { in: comQuadro }, collaborator: { active: true } },
      select: { collaboratorId: true },
    }),
    prisma.vagaSolicitacao.findMany({
      where: { excluidaEm: null, status: { in: ABERTAS }, unitId: { in: comQuadro } },
      select: { id: true, unitId: true, createdAt: true, quantidade: true, cargoResumo: true, posicoes: { select: { cargo: true }, orderBy: { ordem: 'asc' } } },
    }),
  ]);

  const quadro = quadroDasUnidades({
    ideais,
    alocacoes: cfg.alocacoes,
    colaboradores: colaboradores.map((c) => ({ id: c.id, cargo: c.jobTitle, unitIds: c.units.map((u) => u.unitId) })),
    emAviso: desligamentos.map((d) => d.collaboratorId),
  });
  const abertas: VagaNoQuadro[] = vagas.map((v) => ({
    id: v.id, unitId: v.unitId, criadaEm: v.createdAt.toISOString(),
    cargos: v.posicoes.length ? v.posicoes.map((p) => p.cargo) : Array.from({ length: Math.max(1, v.quantidade) }, () => v.cargoResumo),
  }));
  return { quadro, abertas };
}

/** A situação de cada vaga ABERTA das unidades. Vaga fora do mapa = a regra não se aplica. */
export async function situacoesNoQuadro(unitIds: string[]): Promise<Record<string, SituacaoNoQuadro>> {
  const { quadro, abertas } = await lerQuadro(unitIds);
  return vagasNoQuadro(quadro, abertas);
}

/** A situação de um pedido (novo, ou a correção da vaga `vagaId`) antes de gravar. */
export async function conferirPedidoNoQuadro(unitId: string, cargos: string[], vagaId?: string | null): Promise<SituacaoNoQuadro> {
  const { quadro, abertas } = await lerQuadro([unitId]);
  return pedidoNoQuadro(quadro, abertas, { unitId, cargos, vagaId });
}
