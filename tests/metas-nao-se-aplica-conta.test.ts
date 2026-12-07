import { describe, it, expect, vi } from 'vitest';

/**
 * A dispensa de ponta a ponta na CONTA (v1.248.1): `componentesDaMeta` de verdade,
 * com o banco simulado vazio — só o AppSetting das dispensas responde. Relato do
 * Daniel (07/12): marcou as unidades e "a nota consta a mesma".
 */
const MAPA = JSON.stringify({ igarape: { COMMANDS: '2026-11', CASH: '2026-11' } });

vi.mock('@/lib/db/prisma', () => {
  const metodo = (modelo: string, nome: string) => async (args?: { where?: { key?: string } }) => {
    if (modelo === 'appSetting' && nome === 'findUnique') return args?.where?.key === 'META_NOT_APPLICABLE' ? { key: 'META_NOT_APPLICABLE', value: MAPA } : null;
    if (nome === 'count') return 0;
    if (nome === 'findMany' || nome === 'groupBy') return [];
    if (nome === 'aggregate') return { _sum: {}, _count: { _all: 0 }, _avg: {} };
    return null;
  };
  const prisma = new Proxy({}, {
    get: (_t, modelo: string) => (modelo === '$queryRaw' || modelo === '$queryRawUnsafe' ? async () => [] : new Proxy({}, { get: (_m, nome: string) => metodo(modelo, nome) })),
  });
  return { prisma };
});

import { componentesDaMeta } from '@/lib/metas/componentes';

describe('Meta: a dispensa chega na conta de verdade', () => {
  it('a unidade marcada perde os componentes dispensados; a outra unidade e o mês anterior não', async () => {
    const chaves = async (unitId: string, ym: string) => (await componentesDaMeta(unitId, ym)).map((c) => c.key);
    const marcada = await chaves('igarape', '2026-11');
    expect(marcada).not.toContain('COMMANDS');
    expect(marcada).not.toContain('CASH');
    expect(marcada).toContain('TASKS');
    expect(marcada).toContain('WASTE');
    expect(await chaves('igarape', '2026-12')).not.toContain('CASH');
    expect(await chaves('outra', '2026-11')).toContain('COMMANDS');
    expect(await chaves('igarape', '2026-10')).toContain('COMMANDS');
  });
});
