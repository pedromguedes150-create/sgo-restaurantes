import { prisma } from '@/lib/db/prisma';
import { approverRolesFor } from '@/lib/payments/approve';
import { podePagarPorPerfil, TIPOS_DA_OPERACAO } from '@/lib/payments/aprovadores';
import type { SessionUser } from '@/lib/auth/session';
import type { Prisma, Role } from '@prisma/client';

const REQUEST_INCLUDE = {
  unit: { select: { name: true, code: true } },
  requestedBy: { select: { name: true } },
  approvedBy: { select: { name: true } },
  paidBy: { select: { name: true } },
  freelancer: { select: { name: true, pixKey: true } },
  miscType: { select: { name: true } },
  supplier: { select: { name: true } },
  workSector: { select: { id: true, name: true } },
} satisfies Prisma.PaymentRequestInclude;

/**
 * Teto de linhas por lista.
 *
 * Existe para a página não tentar desenhar milhares de linhas de uma vez. O que
 * NÃO pode acontecer é o teto virar o número que a tela mostra: o contador de
 * cada aba vem de um `count` de verdade, e quando a lista chega no teto a tela
 * diz "mostrando X de Y". Antes o crachá exibia o tamanho do array — com 340
 * pendências ele dizia 100, e ninguém tinha como saber das outras 240.
 */
export const LIMITE_DA_LISTA = 1000;

/** Escopo de pagamentos: FINANCE e CEO/ADMIN veem toda a rede; demais, suas unidades. */
function paymentScope(user: SessionUser): Prisma.PaymentRequestWhereInput {
  if (user.seesAllUnits || user.role === 'FINANCE') return {};
  return { unitId: { in: user.unitIds } };
}

/**
 * Filtro de TELA por unidade (seletor do cabeçalho), por cima do escopo. Sem
 * ele, o Admin via a rede inteira misturada enquanto o chip dizia uma unidade.
 */
const porUnidade = (unitIds?: string[]): Prisma.PaymentRequestWhereInput => (unitIds ? { unitId: { in: unitIds } } : {});

/** "Minhas Solicitações" */
export async function getMyRequests(user: SessionUser, unitIds?: string[]) {
  return prisma.paymentRequest.findMany({
    where: { requestedById: user.id, ...porUnidade(unitIds) },
    orderBy: { createdAt: 'desc' },
    take: LIMITE_DA_LISTA,
    include: REQUEST_INCLUDE,
  });
}

/**
 * "Solicitações da UNIDADE" (v1.130.0, gerente): TODAS as solicitações da(s)
 * unidade(s) selecionada(s), de qualquer solicitante e status. O recorte é a
 * UNIDADE DA SOLICITAÇÃO, dentro do escopo do usuário — outra unidade não
 * entra nem por URL: `paymentScope` é o limite, `porUnidade` o filtro —
 * combinados com AND, porque os dois escrevem em `unitId` e um spread deixaria
 * o filtro (que vem da URL) vencer o escopo.
 */
export async function getUnitRequests(user: SessionUser, unitIds?: string[]) {
  return prisma.paymentRequest.findMany({
    where: { AND: [paymentScope(user), porUnidade(unitIds)] },
    orderBy: { createdAt: 'desc' },
    take: LIMITE_DA_LISTA,
    include: REQUEST_INCLUDE,
  });
}

/**
 * A mesma pergunta de `papeisQueAprovam`, em forma de filtro do banco: o que o
 * usuário aprova é o que tem o aprovador gravado entre os papéis dele — e,
 * para Freelancer/Hora Extra do Supervisor, também o Coordenador (v1.133.0).
 */
function filtroDeAprovador(roles: Set<Role>): Prisma.PaymentRequestWhereInput {
  const lista = [...roles];
  if (!roles.has('COORDINATOR')) return { approverRole: { in: lista } };
  return { OR: [{ approverRole: { in: lista } }, { approverRole: 'SUPERVISOR', type: { in: TIPOS_DA_OPERACAO } }] };
}

/** "Para Aprovar" — pendentes que este usuário pode aprovar (inclui delegação). */
export async function getToApprove(user: SessionUser, unitIds?: string[]) {
  const roles = await approverRolesFor(user);
  const isAdminLike = user.role === 'ADMIN' || user.role === 'CEO';
  return prisma.paymentRequest.findMany({
    where: {
      AND: [
        { status: 'PENDING' },
        paymentScope(user),
        porUnidade(unitIds),
        isAdminLike ? {} : filtroDeAprovador(roles),
      ],
    },
    orderBy: { createdAt: 'asc' },
    take: LIMITE_DA_LISTA,
    include: REQUEST_INCLUDE,
  });
}

/** Fila de quem paga (Coordenador, Financeiro, Admin/CEO): aprovadas aguardando pagamento. */
export async function getToPay(user: SessionUser, unitIds?: string[]) {
  if (!podePagarPorPerfil(user.role)) return [];
  return prisma.paymentRequest.findMany({
    where: { status: 'APPROVED', ...paymentScope(user), ...porUnidade(unitIds) },
    orderBy: { approvedAt: 'asc' },
    take: LIMITE_DA_LISTA,
    include: REQUEST_INCLUDE,
  });
}

/** Histórico (resolvidas) — ordenado pela data da SOLICITAÇÃO, mais nova primeiro (pedido 07/07). */
export async function getHistory(user: SessionUser, unitIds?: string[]) {
  return prisma.paymentRequest.findMany({
    where: { status: { in: ['APPROVED', 'REJECTED', 'PAID'] }, ...paymentScope(user), ...porUnidade(unitIds) },
    orderBy: { createdAt: 'desc' },
    take: LIMITE_DA_LISTA,
    include: REQUEST_INCLUDE,
  });
}

export async function getToApproveCount(user: SessionUser, unitIds?: string[]): Promise<number> {
  const roles = await approverRolesFor(user);
  const isAdminLike = user.role === 'ADMIN' || user.role === 'CEO';
  return prisma.paymentRequest.count({
    where: { AND: [{ status: 'PENDING' }, paymentScope(user), porUnidade(unitIds), isAdminLike ? {} : filtroDeAprovador(roles)] },
  });
}

/** Quantas há DE VERDADE em cada fila — é isto que os crachás mostram. */
export async function getPaymentCounts(user: SessionUser, unitIds?: string[]): Promise<{ mine: number; toApprove: number; toPay: number; history: number; unit: number }> {
  const podePagar = podePagarPorPerfil(user.role);
  const [mine, toApprove, toPay, history, unit] = await Promise.all([
    prisma.paymentRequest.count({ where: { requestedById: user.id, ...porUnidade(unitIds) } }),
    getToApproveCount(user, unitIds),
    podePagar ? prisma.paymentRequest.count({ where: { status: 'APPROVED', ...paymentScope(user), ...porUnidade(unitIds) } }) : Promise.resolve(0),
    prisma.paymentRequest.count({ where: { status: { in: ['APPROVED', 'REJECTED', 'PAID'] }, ...paymentScope(user), ...porUnidade(unitIds) } }),
    prisma.paymentRequest.count({ where: { AND: [paymentScope(user), porUnidade(unitIds)] } }),
  ]);
  return { mine, toApprove, toPay, history, unit };
}

export async function getFreelancersForUnit(unitId: string) {
  return prisma.freelancer.findMany({
    where: { active: true, units: { some: { unitId } } },
    select: { id: true, name: true, defaultValue: true },
    orderBy: { name: 'asc' },
  });
}

export async function getMiscTypes() {
  return prisma.miscPaymentType.findMany({ where: { active: true }, orderBy: { order: 'asc' }, select: { id: true, name: true } });
}

/* ───────────────────────── Consolidação mensal de freelancers ───────────────────────── */
export interface FreelancerPayLine { id: string; date: string; unit: string; status: string; amount: number; divergent: boolean; standardValue: number | null; motivo: string | null }
export interface FreelancerConsolidationGroup { freelancerId: string; name: string; cpf: string | null; pixKey: string | null; count: number; total: number; lines: FreelancerPayLine[] }
export interface FreelancerConsolidation { yearMonth: string; groups: FreelancerConsolidationGroup[]; grandTotal: number; grandCount: number }

const PAY_STATUS_LABEL: Record<string, string> = { PENDING: 'Pendente', APPROVED: 'Aprovada', PAID: 'Paga', REJECTED: 'Rejeitada' };

/**
 * Consolidação mensal de pagamentos de freelancers para envio ao Financeiro.
 * Considera solicitações APROVADAS e PAGAS (o que será/foi pago), agrupadas por
 * freelancer com a chave PIX e o total. Filtra pelo mês de lançamento (createdAt).
 */
/**
 * Consolidação de freelancers por MÊS ou por PERÍODO (semana, 16/07):
 * passe range {from,to} (YYYY-MM-DD, inclusivo) para fechamento semanal
 * (segunda→domingo, pago na segunda). Filtra pelo DIA DO TRABALHO quando
 * houver (workDate), senão pela criação.
 */
export async function getFreelancerConsolidation(user: SessionUser, yearMonth: string, unitId?: string, range?: { from: string; to: string }): Promise<FreelancerConsolidation> {
  let start: Date; let end: Date;
  if (range) {
    start = new Date(range.from + 'T00:00:00Z');
    end = new Date(new Date(range.to + 'T00:00:00Z').getTime() + 86400000);
  } else {
    const [y, m] = yearMonth.split('-').map(Number);
    start = new Date(Date.UTC(y, m - 1, 1));
    end = new Date(Date.UTC(y, m, 1));
  }
  const rows = await prisma.paymentRequest.findMany({
    where: {
      type: 'FREELANCER',
      status: { in: ['APPROVED', 'PAID'] },
      OR: [
        { workDate: { gte: start, lt: end } },
        { workDate: null, createdAt: { gte: start, lt: end } },
      ],
      ...paymentScope(user),
      ...(unitId ? { unitId } : {}),
    },
    orderBy: { createdAt: 'asc' },
    include: { unit: { select: { name: true } }, freelancer: { select: { id: true, name: true, cpf: true, pixKey: true } } },
  });

  const map = new Map<string, FreelancerConsolidationGroup>();
  let grandTotal = 0;
  for (const r of rows) {
    const key = r.freelancerId ?? r.id;
    const name = r.freelancer?.name ?? 'Freelancer';
    const g = map.get(key) ?? { freelancerId: key, name, cpf: r.freelancer?.cpf ?? null, pixKey: r.freelancer?.pixKey ?? null, count: 0, total: 0, lines: [] };
    const amount = Number(r.amount);
    g.lines.push({
      id: r.id,
      /* O DIA DO TRABALHO, não a criação. O período deste fechamento é filtrado
         por `workDate`, então mostrar `createdAt` na linha punha na folha uma
         data fora da semana que o cabeçalho anuncia — três lançamentos feitos
         hoje apareciam todos com a data de hoje numa folha de outra semana. */
      date: (r.workDate ?? r.createdAt).toISOString().slice(0, 10),
      unit: r.unit.name,
      status: PAY_STATUS_LABEL[r.status] ?? r.status,
      amount,
      divergent: r.divergent,
      /* Motivo (v1.160.1): a cobertura de setor ou a observação — o "porquê" na folha do Financeiro. */
      motivo: r.coverageSector ? `Cobertura: ${r.coverageSector}` : (r.description ?? null),
      standardValue: r.standardValue != null ? Number(r.standardValue) : null,
    });
    g.count++;
    g.total += amount;
    grandTotal += amount;
    map.set(key, g);
  }

  const groups = [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  return { yearMonth, groups, grandTotal, grandCount: rows.length };
}
