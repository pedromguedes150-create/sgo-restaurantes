import 'dotenv/config';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { prisma } from '@/lib/db/prisma';
import type { SessionUser } from '@/lib/auth/session';
import { apagarApuracaoSalva, lerApuracaoSalva, salvarApuracao } from '@/lib/metas/apuracao-salva';

/**
 * APURAÇÃO SALVA POR MÊS (v1.243.0) contra o banco: cada mês tem o seu salvo;
 * só Administrador/CEO grava; salvar por cima substitui; apagar limpa; tudo
 * auditado. Meses de 2099 para não tocar em nada real (a chave é global).
 */
const sfx = `aps${process.pid.toString(36)}`;
const MES_A = '2099-01';
const MES_B = '2099-02';
let adminId = ''; let supId = '';
const u = (id: string, role: SessionUser['role'], seesAll = false): SessionUser => ({ id, name: `${role} ${sfx}`, role, unitIds: [], seesAllUnits: seesAll, needsTerms: false });

const limpar = () => prisma.appSetting.deleteMany({ where: { key: { in: [`METAS_APURACAO_${MES_A}`, `METAS_APURACAO_${MES_B}`] } } });

beforeAll(async () => {
  await limpar();
  adminId = (await prisma.user.create({ data: { name: `Admin ${sfx}`, email: `admin.${sfx}@e.com`, role: 'ADMIN', passwordHash: 'x' } })).id;
  supId = (await prisma.user.create({ data: { name: `Sup ${sfx}`, email: `sup.${sfx}@e.com`, role: 'SUPERVISOR', passwordHash: 'x' } })).id;
});
afterAll(async () => {
  await limpar();
  await prisma.auditLog.deleteMany({ where: { userId: { in: [adminId, supId] } } }).catch(() => {});
  await prisma.user.deleteMany({ where: { id: { in: [adminId, supId] } } }).catch(() => {});
});

describe('Apuração salva por mês', () => {
  it('salva as escolhas na forma canônica e lê de volta; outro mês não é afetado', async () => {
    const r = await salvarApuracao(u(adminId, 'ADMIN', true), MES_A, { base: '', valor: '500,00', foraU: 'u2,u1', foraG: '', aj: 'zeca:300;ana:412.5' });
    expect(r.ok).toBe(true);
    const lida = await lerApuracaoSalva(MES_A);
    expect(lida?.estado).toEqual({ base: '', valor: '500', foraU: 'u1,u2', foraG: '', aj: 'ana:412.5;zeca:300' });
    expect(lida?.salvoPorNome).toBe(`ADMIN ${sfx}`);
    expect(lida?.salvoEm).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(await lerApuracaoSalva(MES_B)).toBeNull();
  });

  it('salvar por cima substitui o do mês e fica na Auditoria com antes e depois', async () => {
    const r = await salvarApuracao(u(adminId, 'ADMIN', true), MES_A, { valor: '600', aj: 'ana:100' });
    expect(r.ok).toBe(true);
    expect((await lerApuracaoSalva(MES_A))?.estado).toEqual({ base: '', valor: '600', foraU: '', foraG: '', aj: 'ana:100' });
    const logs = await prisma.auditLog.findMany({ where: { userId: adminId, action: 'METAS_APURACAO_SALVA', entityId: MES_A }, orderBy: { createdAt: 'asc' } });
    expect(logs).toHaveLength(2);
    const meta = logs[1].metadata as { antes: { valor: string }; depois: { valor: string } };
    expect(meta.antes.valor).toBe('500');
    expect(meta.depois.valor).toBe('600');
  });

  it('Supervisão não salva nem apaga; estado vazio e mês inválido são recusados', async () => {
    expect(await salvarApuracao(u(supId, 'SUPERVISOR'), MES_B, { valor: '500' })).toMatchObject({ ok: false, reason: 'FORBIDDEN' });
    expect(await apagarApuracaoSalva(u(supId, 'SUPERVISOR'), MES_A)).toMatchObject({ ok: false, reason: 'FORBIDDEN' });
    expect(await lerApuracaoSalva(MES_A)).not.toBeNull();
    expect(await salvarApuracao(u(adminId, 'ADMIN', true), MES_B, { valor: 'abc', aj: 'ana:1' })).toMatchObject({ ok: false, reason: 'VAZIO' });
    expect(await salvarApuracao(u(adminId, 'ADMIN', true), '2099-13', { valor: '500' })).toMatchObject({ ok: false, reason: 'INVALID' });
    expect(await lerApuracaoSalva(MES_B)).toBeNull();
  });

  it('o CEO também salva; apagar limpa só aquele mês', async () => {
    expect((await salvarApuracao(u(adminId, 'CEO', true), MES_B, { foraG: 'g1' })).ok).toBe(true);
    expect((await apagarApuracaoSalva(u(adminId, 'ADMIN', true), MES_A)).ok).toBe(true);
    expect(await lerApuracaoSalva(MES_A)).toBeNull();
    expect((await lerApuracaoSalva(MES_B))?.estado.foraG).toBe('g1');
  });

  it('valor gravado corrompido não derruba a tela: é como não ter salvo', async () => {
    await prisma.appSetting.upsert({ where: { key: `METAS_APURACAO_${MES_A}` }, create: { key: `METAS_APURACAO_${MES_A}`, value: '{nao é json' }, update: { value: '{nao é json' } });
    expect(await lerApuracaoSalva(MES_A)).toBeNull();
  });
});
