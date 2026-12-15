import 'dotenv/config';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { prisma } from '@/lib/db/prisma';
import {
  garantirTokenDaCalculadora, historicoDeProducao, hojeDaUnidade, receitaVigente, registrarProducao, salvarReceita, unidadeDaCalculadora,
} from '@/lib/pizzas/producao-massa';
import { garantirTokenPublico } from '@/lib/pizzas/acesso';
import type { SessionUser } from '@/lib/auth/session';

/**
 * CALCULADORA DE PRODUÇÃO DE MASSA — token próprio, registro e receita.
 * ⚠️ `pizza_dough_recipe_versions` é tabela GLOBAL: o teste apaga no fim as
 * versões que criou (pelo autor).
 */

const sfx = `${process.pid.toString(36)}${Date.now().toString(36).slice(-4)}`;
let unitId: string; let outraId: string; let adminId: string; let gerId: string;
let token: string; let hoje: string;

const admin = (): SessionUser => ({ id: adminId, name: 'Admin', role: 'ADMIN', unitIds: [], seesAllUnits: true, needsTerms: false });
const gerente = (): SessionUser => ({ id: gerId, name: 'Ger', role: 'MANAGER', unitIds: [unitId], seesAllUnits: false, needsTerms: false });

beforeAll(async () => {
  const u = await prisma.unit.create({ data: { code: `PCM-${sfx}`, name: `Pizzaria calc ${sfx}`, timezone: 'America/Sao_Paulo', cutoffHour: 4, hasPizzeria: true } });
  unitId = u.id;
  outraId = (await prisma.unit.create({ data: { code: `PCO-${sfx}`, name: `Outra calc ${sfx}`, timezone: 'America/Sao_Paulo', cutoffHour: 4, hasPizzeria: true } })).id;
  adminId = (await prisma.user.create({ data: { name: 'Admin', email: `pcm-ad-${sfx}@t.local`, role: 'ADMIN', passwordHash: 'x' } })).id;
  gerId = (await prisma.user.create({ data: { name: 'Ger', email: `pcm-ge-${sfx}@t.local`, role: 'MANAGER', passwordHash: 'x' } })).id;
  token = await garantirTokenDaCalculadora(unitId);
  hoje = hojeDaUnidade(u);
});

afterAll(async () => {
  await prisma.pizzaDoughRecipeVersion.deleteMany({ where: { createdById: adminId } });
  await prisma.pizzaDoughProduction.deleteMany({ where: { unitId: { in: [unitId, outraId] } } });
  await prisma.unit.deleteMany({ where: { id: { in: [unitId, outraId] } } });
  await prisma.user.deleteMany({ where: { id: { in: [adminId, gerId] } } });
  await prisma.$disconnect();
});

describe('Calculadora de massa — link, registro e receita', () => {
  it('o token é próprio, estável e resolve a unidade; o token do fechamento NÃO abre a calculadora', async () => {
    expect(token).toHaveLength(48);
    expect(await garantirTokenDaCalculadora(unitId)).toBe(token);
    expect((await unidadeDaCalculadora(token))?.id).toBe(unitId);
    expect(await unidadeDaCalculadora(await garantirTokenPublico(unitId))).toBeNull();
    expect(await unidadeDaCalculadora('curto')).toBeNull();
  });

  it('registrar grava o retrato calculado no servidor: bolas, peso, insumos, malte e versão da receita', async () => {
    const unit = (await unidadeDaCalculadora(token))!;
    const { versao } = await receitaVigente();
    const r = await registrarProducao(unit, { responsavel: '  João  Silva ', data: hoje, grandes: 30, brotinhos: 20, malte: true }, { tipo: 'link' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const linha = await prisma.pizzaDoughProduction.findUniqueOrThrow({ where: { id: r.id } });
    expect(linha).toMatchObject({ unitId, responsible: 'João Silva', productionDate: hoje, largeBalls: 30, smallBalls: 20, malt: true, totalWeightG: 15400, recipeVersion: versao, origin: 'LINK', createdById: null });
    const ing = linha.ingredients as { biga: unknown[]; final: { tipo: string }[]; resumo: unknown[] };
    expect(ing.biga).toHaveLength(3);
    expect(ing.final.some((l) => l.tipo === 'malte')).toBe(true);
    expect(ing.resumo.length).toBeGreaterThan(5);
  });

  it('recusas: sem responsável, zero bolas, fração e data fora da janela', async () => {
    const unit = (await unidadeDaCalculadora(token))!;
    const base = { responsavel: 'João', data: hoje, grandes: 10, brotinhos: 0, malte: false };
    expect(await registrarProducao(unit, { ...base, responsavel: ' ' }, { tipo: 'link' })).toEqual({ ok: false, reason: 'RESPONSAVEL' });
    expect(await registrarProducao(unit, { ...base, grandes: 0 }, { tipo: 'link' })).toEqual({ ok: false, reason: 'ZERO' });
    expect(await registrarProducao(unit, { ...base, grandes: 2.5 }, { tipo: 'link' })).toEqual({ ok: false, reason: 'QUANTIDADE' });
    expect(await registrarProducao(unit, { ...base, grandes: -1 }, { tipo: 'link' })).toEqual({ ok: false, reason: 'QUANTIDADE' });
    expect(await registrarProducao(unit, { ...base, data: '2020-01-01' }, { tipo: 'link' })).toEqual({ ok: false, reason: 'DATA' });
  });

  it('histórico: escopo do usuário em AND com os filtros (unidade fora do alcance devolve vazio; responsável filtra)', async () => {
    expect((await historicoDeProducao(gerente(), { unitIds: [unitId] })).length).toBe(1);
    expect(await historicoDeProducao(gerente(), { unitIds: [outraId] })).toEqual([]);
    expect((await historicoDeProducao(admin(), { unitIds: [unitId], responsavel: 'joão' })).length).toBe(1);
    expect(await historicoDeProducao(admin(), { unitIds: [unitId], responsavel: 'ninguém' })).toEqual([]);
    expect(await historicoDeProducao(admin(), { unitIds: [unitId], de: '2099-01-01' })).toEqual([]);
  });

  it('receita: só Administrador altera, com motivo; vira versão nova com o que mudou, e o próximo registro a usa', async () => {
    const antes = await receitaVigente();
    const nova = { ...antes.receita, rendimentoRealG: 15400 };
    expect(await salvarReceita(gerente(), { receita: nova, motivo: 'Pesagem da massa' })).toEqual({ ok: false, reason: 'FORBIDDEN' });
    expect(await salvarReceita(admin(), { receita: nova, motivo: 'x' })).toEqual({ ok: false, reason: 'MOTIVO' });
    expect(await salvarReceita(admin(), { receita: { ...nova, pesoGrandeG: -1 }, motivo: 'Pesagem da massa' })).toEqual({ ok: false, reason: 'RECEITA' });
    expect(await salvarReceita(admin(), { receita: antes.receita, motivo: 'Pesagem da massa' })).toEqual({ ok: false, reason: 'NADA_MUDOU' });
    const r = await salvarReceita(admin(), { receita: nova, motivo: 'Pesagem da massa' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.versao).toBe(antes.versao + 1);
    expect(r.mudancas.some((m) => m.startsWith('Rendimento real'))).toBe(true);

    const unit = (await unidadeDaCalculadora(token))!;
    const p = await registrarProducao(unit, { responsavel: 'Maria', data: hoje, grandes: 30, brotinhos: 20, malte: false }, { tipo: 'link' });
    expect(p.ok && p.versao).toBe(r.versao);
    expect(p.ok && p.calculo.rendimentoOrigem).toBe('REAL');
    expect(p.ok && p.calculo.fator).toBe(1);
    // O registro anterior segue com a versão e os números que tinha.
    const antiga = await prisma.pizzaDoughProduction.findFirstOrThrow({ where: { unitId, responsible: 'João Silva' } });
    expect(antiga.recipeVersion).toBe(antes.versao);
    expect(antiga.yieldSource).toBe(antes.receita.rendimentoRealG ? 'REAL' : 'TEORICO');
  });
});
