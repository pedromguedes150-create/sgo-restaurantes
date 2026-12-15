import { randomBytes } from 'node:crypto';
import { prisma } from '@/lib/db/prisma';
import { audit } from '@/lib/audit';
import { canAccessUnit } from '@/lib/scope/unit-scope';
import { currentOperationalDate } from '@/lib/date/operational';
import type { SessionUser } from '@/lib/auth/session';
import {
  FORMATO_DE_DATA, RECEITA_PADRAO, VERSAO_PADRAO, calcularReceita, diferencasDaReceita, lerReceita, nomeDoResponsavel, validarPedido,
  type ReceitaCalculada, type ReceitaDeMassa,
} from '@/lib/pizzas/receita-massa';

/**
 * Calculadora de Produção de Massa — servidor (v1.252.0).
 *
 * O link público tem um token PRÓPRIO (`Unit.pizzaDoughCalcToken`), separado do
 * link de fechamento de pizzas: a unidade sai dele, nunca do corpo. O cálculo
 * que vale é o DAQUI: a tela calcula para mostrar, mas ao registrar o servidor
 * refaz a conta com a receita vigente e grava o retrato — número que passou
 * pelo navegador não é gravado.
 */

type Ctx = { ip?: string | null; userAgent?: string | null };
export type RecusaDaProducao = 'TOKEN' | 'FORBIDDEN' | 'RESPONSAVEL' | 'DATA' | 'QUANTIDADE' | 'ZERO' | 'RECEITA' | 'MOTIVO' | 'NADA_MUDOU';

export const PODE_ALTERAR_RECEITA = ['ADMIN', 'CEO'];
/** Datas aceitas no registro: até 7 dias para trás (produção anotada depois) e 7 para a frente (planejada). */
export const JANELA_DE_DIAS = 7;

export interface UnidadeDaCalculadora { id: string; name: string; timezone: string; cutoffHour: number }

export async function garantirTokenDaCalculadora(unitId: string): Promise<string> {
  const unit = await prisma.unit.findUnique({ where: { id: unitId }, select: { pizzaDoughCalcToken: true } });
  if (unit?.pizzaDoughCalcToken) return unit.pizzaDoughCalcToken;
  const token = randomBytes(24).toString('hex');
  await prisma.unit.update({ where: { id: unitId }, data: { pizzaDoughCalcToken: token } });
  return token;
}

export async function unidadeDaCalculadora(token: string): Promise<UnidadeDaCalculadora | null> {
  if (!token || token.length < 32) return null;
  return prisma.unit.findFirst({
    where: { pizzaDoughCalcToken: token, hasPizzeria: true, active: true },
    select: { id: true, name: true, timezone: true, cutoffHour: true },
  });
}

export const hojeDaUnidade = (u: { timezone: string; cutoffHour: number }) => currentOperationalDate({ timezone: u.timezone, cutoffHour: u.cutoffHour });

/** A receita em vigor: a última versão gravada ou, sem nenhuma (ou com dado ilegível), a padrão do código. */
export async function receitaVigente(): Promise<{ versao: number; receita: ReceitaDeMassa }> {
  const v = await prisma.pizzaDoughRecipeVersion.findFirst({ orderBy: { version: 'desc' }, select: { version: true, data: true } });
  const lida = v ? lerReceita(v.data) : null;
  return lida && v ? { versao: v.version, receita: lida } : { versao: VERSAO_PADRAO, receita: RECEITA_PADRAO };
}

export async function versoesDaReceita() {
  const xs = await prisma.pizzaDoughRecipeVersion.findMany({ orderBy: { version: 'desc' }, take: 30, select: { version: true, changes: true, reason: true, createdByName: true, createdAt: true } });
  return xs.map((x) => ({ versao: x.version, mudancas: x.changes, motivo: x.reason, por: x.createdByName, em: x.createdAt.toISOString() }));
}

/** Só Administrador/CEO. Cada alteração vira VERSÃO nova, com o que mudou e o motivo. */
export async function salvarReceita(user: SessionUser, input: { receita: unknown; motivo: unknown }, ctx: Ctx = {}): Promise<{ ok: true; versao: number; mudancas: string[] } | { ok: false; reason: RecusaDaProducao }> {
  if (!PODE_ALTERAR_RECEITA.includes(user.role)) return { ok: false, reason: 'FORBIDDEN' };
  const nova = lerReceita(input.receita);
  if (!nova) return { ok: false, reason: 'RECEITA' };
  const motivo = typeof input.motivo === 'string' ? input.motivo.trim() : '';
  if (motivo.length < 5 || motivo.length > 300) return { ok: false, reason: 'MOTIVO' };
  const atual = await receitaVigente();
  const mudancas = diferencasDaReceita(atual.receita, nova);
  if (mudancas.length === 0) return { ok: false, reason: 'NADA_MUDOU' };
  const versao = atual.versao + 1;
  await prisma.pizzaDoughRecipeVersion.create({ data: { version: versao, data: nova as unknown as object, changes: mudancas, reason: motivo, createdById: user.id, createdByName: user.name } });
  await audit({ userId: user.id, action: 'PIZZA_DOUGH_RECIPE_SET', module: 'PIZZAS', entity: 'pizza_dough_recipe', entityId: String(versao), metadata: { versaoAnterior: atual.versao, versao, mudancas, motivo }, ...ctx });
  return { ok: true, versao, mudancas };
}

export interface ProducaoInput { responsavel: unknown; data: unknown; grandes: unknown; brotinhos: unknown; malte: unknown }

function somarDias(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Registra a produção: valida, RECALCULA com a receita vigente e grava o retrato. */
export async function registrarProducao(
  unit: UnidadeDaCalculadora, input: ProducaoInput, autor: { tipo: 'link' } | { tipo: 'usuario'; user: SessionUser }, ctx: Ctx = {},
): Promise<{ ok: true; id: string; versao: number; calculo: ReceitaCalculada } | { ok: false; reason: RecusaDaProducao }> {
  const responsavel = nomeDoResponsavel(input.responsavel);
  if (!responsavel) return { ok: false, reason: 'RESPONSAVEL' };
  const hoje = hojeDaUnidade(unit);
  const data = typeof input.data === 'string' && FORMATO_DE_DATA.test(input.data) ? input.data : '';
  if (!data || data < somarDias(hoje, -JANELA_DE_DIAS) || data > somarDias(hoje, JANELA_DE_DIAS)) return { ok: false, reason: 'DATA' };
  const pedido = validarPedido({ grandes: input.grandes, brotinhos: input.brotinhos });
  if (!pedido.ok) return { ok: false, reason: pedido.reason };

  const { versao, receita } = await receitaVigente();
  const calculo = calcularReceita(receita, { grandes: pedido.grandes, brotinhos: pedido.brotinhos, malte: input.malte === true });
  const userId = autor.tipo === 'usuario' ? autor.user.id : null;
  const linha = await prisma.pizzaDoughProduction.create({
    data: {
      unitId: unit.id, responsible: responsavel, productionDate: data,
      largeBalls: calculo.grandes, smallBalls: calculo.brotinhos, malt: calculo.malte,
      largeWeightG: calculo.pesoGrandeG, smallWeightG: calculo.pesoBrotinhoG,
      totalWeightG: calculo.pesoTotalG, factor: calculo.fator, yieldG: calculo.rendimentoG, yieldSource: calculo.rendimentoOrigem,
      recipeVersion: versao,
      ingredients: { biga: calculo.biga, final: calculo.final, resumo: calculo.resumo, pesoDaBigaG: calculo.pesoDaBigaG, farinhaTotalG: calculo.farinhaTotalG } as unknown as object,
      origin: autor.tipo === 'link' ? 'LINK' : 'PAINEL', createdById: userId,
    },
    select: { id: true },
  });
  await audit({
    userId, unitId: unit.id, action: 'PIZZA_DOUGH_PRODUCTION', module: 'PIZZAS', entity: 'pizza_dough_production', entityId: linha.id,
    metadata: { responsavel, data, grandes: calculo.grandes, brotinhos: calculo.brotinhos, malte: calculo.malte, pesoTotalG: calculo.pesoTotalG, versaoDaReceita: versao, rendimento: calculo.rendimentoOrigem, origem: autor.tipo === 'link' ? 'link-publico' : 'sgo' },
    ...ctx,
  });
  return { ok: true, id: linha.id, versao, calculo };
}

export interface ProducaoRegistrada {
  id: string; unitId: string; unitName: string; responsavel: string; data: string; registradoEm: string;
  grandes: number; brotinhos: number; malte: boolean; pesoTotalG: number; fator: number; rendimentoOrigem: string; versao: number; origem: string;
  resumo: { nome: string; quantidade: number; unidade: 'g' | 'ml'; tipo: string }[];
  pesoDaBigaG: number; farinhaTotalG: number;
}

export const LIMITE_DO_HISTORICO = 300;

/** Histórico do painel: escopo do usuário em AND com os filtros (unidade, responsável, período). */
export async function historicoDeProducao(user: SessionUser, f: { unitIds: string[]; responsavel?: string; de?: string; ate?: string }): Promise<ProducaoRegistrada[]> {
  const unitIds = f.unitIds.filter((id) => canAccessUnit(user, id));
  if (unitIds.length === 0) return [];
  const resp = (f.responsavel ?? '').trim();
  const xs = await prisma.pizzaDoughProduction.findMany({
    where: {
      unitId: { in: unitIds },
      ...(resp ? { responsible: { contains: resp, mode: 'insensitive' as const } } : {}),
      ...(f.de || f.ate ? { productionDate: { ...(f.de ? { gte: f.de } : {}), ...(f.ate ? { lte: f.ate } : {}) } } : {}),
    },
    orderBy: [{ productionDate: 'desc' }, { createdAt: 'desc' }], take: LIMITE_DO_HISTORICO,
    include: { unit: { select: { name: true } } },
  });
  return xs.map((x) => {
    const ing = (x.ingredients ?? {}) as { resumo?: ProducaoRegistrada['resumo']; pesoDaBigaG?: number; farinhaTotalG?: number };
    return {
      id: x.id, unitId: x.unitId, unitName: x.unit.name, responsavel: x.responsible, data: x.productionDate, registradoEm: x.createdAt.toISOString(),
      grandes: x.largeBalls, brotinhos: x.smallBalls, malte: x.malt, pesoTotalG: x.totalWeightG, fator: x.factor, rendimentoOrigem: x.yieldSource, versao: x.recipeVersion, origem: x.origin,
      resumo: Array.isArray(ing.resumo) ? ing.resumo : [], pesoDaBigaG: ing.pesoDaBigaG ?? 0, farinhaTotalG: ing.farinhaTotalG ?? 0,
    };
  });
}

/** Últimos registros da unidade, para o rodapé do link (sem login: só o essencial). */
export async function ultimasProducoes(unitId: string, n = 5) {
  const xs = await prisma.pizzaDoughProduction.findMany({ where: { unitId }, orderBy: { createdAt: 'desc' }, take: n, select: { id: true, responsible: true, productionDate: true, largeBalls: true, smallBalls: true, totalWeightG: true } });
  return xs.map((x) => ({ id: x.id, responsavel: x.responsible, data: x.productionDate, grandes: x.largeBalls, brotinhos: x.smallBalls, pesoTotalG: x.totalWeightG }));
}

export const RECUSAS_DA_PRODUCAO: Record<RecusaDaProducao, { msg: string; status: number }> = {
  TOKEN: { msg: 'Link inválido ou desativado', status: 404 },
  FORBIDDEN: { msg: 'Sem permissão', status: 403 },
  RESPONSAVEL: { msg: 'Informe o nome do responsável', status: 400 },
  DATA: { msg: `Data da produção inválida (até ${JANELA_DE_DIAS} dias para trás ou para a frente)`, status: 400 },
  QUANTIDADE: { msg: 'Quantidade de bolas inválida: use números inteiros, sem negativos', status: 400 },
  ZERO: { msg: 'Informe ao menos uma bola para produzir', status: 400 },
  RECEITA: { msg: 'Receita inválida: confira as quantidades, pesos e procedimentos', status: 400 },
  MOTIVO: { msg: 'Escreva o motivo da alteração (5 a 300 caracteres)', status: 422 },
  NADA_MUDOU: { msg: 'Nada foi alterado', status: 409 },
};
