import 'dotenv/config';
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';

vi.mock('@/lib/rh/saida/config', () => ({ rhSaidaBase: () => 'http://rh.teste', rhSaidaToken: async () => '' }));

import { prisma } from '@/lib/db/prisma';
import { aprovarVaga, confirmarVaga, conferirVagaNoQuadro, corrigirVaga, criarVaga, devolverVaga, manterVaga, pedirCancelamentoDaVaga } from '@/lib/vagas/acoes';
import { getVaga, listarVagas } from '@/lib/vagas/dados';
import { pendenciasDeVagas, perguntarSeAindaPrecisa } from '@/lib/vagas/rotina';
import { acimaSemDecisao } from '@/lib/vagas/quadro';
import { perguntaAberta } from '@/lib/vagas/confirmacao';
import { lerConfig } from '@/lib/quadro-ideal/regras';
import type { SessionUser } from '@/lib/auth/session';

/**
 * VAGA × QUADRO e "AINDA PRECISA DESTA VAGA?" (v1.258.0) contra o banco.
 *
 * O Quadro Ideal mora num AppSetting GLOBAL: o teste acrescenta só a SUA
 * unidade e a tira no fim, sem tocar no que já estiver gravado.
 */
const sfx = `vq${process.pid.toString(36)}`;
let unitId: string; let semQuadroId: string; let gerId: string; let supId: string; const colabs: string[] = [];
const ger = (): SessionUser => ({ id: gerId, name: 'Gerente Quadro', role: 'MANAGER', unitIds: [unitId, semQuadroId], seesAllUnits: false, needsTerms: false });
const sup = (): SessionUser => ({ id: supId, name: 'Supervisora Quadro', role: 'SUPERVISOR', unitIds: [unitId, semQuadroId], seesAllUnits: false, needsTerms: false });

const inicio = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10);
const pessoa = (cargo = 'Garçom') => ({ cargo, motivo: 'AUMENTO_QUADRO', escala: '5x2', horario: '11:00 às 19:20', inicioDesejado: inicio });
const corpo = (over: Record<string, unknown> = {}) => ({ unitId, prioridade: 'NORMAL', pessoas: [pessoa()], ...over });

async function mexerNoQuadro(fn: (unidades: Record<string, Record<string, number>>) => void) {
  const s = await prisma.appSetting.findUnique({ where: { key: 'QUADRO_IDEAL' } });
  const cfg = lerConfig(s?.value);
  fn(cfg.unidades as Record<string, Record<string, number>>);
  const value = JSON.stringify(cfg);
  await prisma.appSetting.upsert({ where: { key: 'QUADRO_IDEAL' }, create: { key: 'QUADRO_IDEAL', value }, update: { value } });
}

beforeAll(async () => {
  unitId = (await prisma.unit.create({ data: { code: `VQ-${sfx}`, name: 'U Quadro', timezone: 'America/Sao_Paulo', cutoffHour: 4 } })).id;
  semQuadroId = (await prisma.unit.create({ data: { code: `VQ2-${sfx}`, name: 'U Sem Quadro', timezone: 'America/Sao_Paulo', cutoffHour: 4 } })).id;
  gerId = (await prisma.user.create({ data: { name: 'Gerente Quadro', email: `${sfx}-g@e.com`, role: 'MANAGER', passwordHash: 'x' } })).id;
  supId = (await prisma.user.create({ data: { name: 'Supervisora Quadro', email: `${sfx}-s@e.com`, role: 'SUPERVISOR', passwordHash: 'x' } })).id;
  await prisma.unitMembership.createMany({ data: [gerId, supId].flatMap((userId) => [{ userId, unitId }, { userId, unitId: semQuadroId }]) });
  /* Atendimento: ideal 2, um garçom ativo → cabe pedir 1. */
  colabs.push((await prisma.collaborator.create({ data: { name: `Garçom ${sfx}`, jobTitle: 'Garçom', active: true, units: { create: { unitId } } } })).id);
  await mexerNoQuadro((u) => { u[unitId] = { ATENDIMENTO: 2 }; });
});

afterAll(async () => {
  await mexerNoQuadro((u) => { delete u[unitId]; delete u[semQuadroId]; }).catch(() => {});
  await prisma.vagaSolicitacao.deleteMany({ where: { unitId: { in: [unitId, semQuadroId] } } }).catch(() => {});
  await prisma.notification.deleteMany({ where: { userId: { in: [gerId, supId] } } }).catch(() => {});
  await prisma.collaborator.deleteMany({ where: { id: { in: colabs } } }).catch(() => {});
  await prisma.unitMembership.deleteMany({ where: { userId: { in: [gerId, supId] } } }).catch(() => {});
  await prisma.unit.deleteMany({ where: { id: { in: [unitId, semQuadroId] } } }).catch(() => {});
  await prisma.user.deleteMany({ where: { id: { in: [gerId, supId] } } }).catch(() => {});
  await prisma.$disconnect();
});

describe('a vaga conferida contra o quadro', () => {
  let dentro: string; let acima: string;

  it('a conta que a tela mostra antes de enviar', async () => {
    const c = await conferirVagaNoQuadro(ger(), corpo());
    expect(c.ok).toBe(true);
    if (!c.ok) return;
    expect(c.quadro.acima).toBe(0);
    expect(c.quadro.linhas[0]).toMatchObject({ funcao: 'ATENDIMENTO', ideal: 2, ativos: 1, cabe: 1, pedindo: 1 });
  });

  it('dentro do quadro entra sem justificativa', async () => {
    const r = await criarVaga(ger(), corpo(), []);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    dentro = r.id;
    const v = await getVaga(ger(), dentro);
    expect(v?.quadro?.acima).toBe(0);
    expect(v?.quadroJustificativa).toBeNull();
  });

  it('acima do quadro sem justificativa: 409 ACIMA_DO_QUADRO com a conta', async () => {
    const r = await criarVaga(ger(), corpo(), []);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.status).toBe(409);
    expect(r.codigo).toBe('ACIMA_DO_QUADRO');
    expect(r.quadro?.acima).toBe(1);
    expect(r.quadro?.linhas[0]).toMatchObject({ pedidasAntes: 1, cabe: 0 });
    expect(r.error).toContain('justificativa');
    /* Nada foi gravado. */
    expect(await prisma.vagaSolicitacao.count({ where: { unitId } })).toBe(1);
  });

  it('com justificativa entra, e o supervisor é avisado do "acima do quadro"', async () => {
    const r = await criarVaga(ger(), corpo({ justificativa: 'Evento de fim de ano na unidade' }), []);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    acima = r.id;
    const v = await getVaga(sup(), acima);
    expect(v?.quadro?.acima).toBe(1);
    expect(v?.quadroJustificativa).toBe('Evento de fim de ano na unidade');
    expect(acimaSemDecisao(v!, v!.quadro!.acima)).toBe(true);
    expect(v?.eventos[0].descricao).toContain('ACIMA DO QUADRO em 1');
    const aviso = await prisma.notification.findFirst({ where: { userId: supId, body: { contains: 'ACIMA DO QUADRO em 1' } } });
    expect(aviso).not.toBeNull();
  });

  it('a mais antiga continua dentro; a lista traz a situação de cada uma', async () => {
    const lista = await listarVagas(sup());
    expect(lista.find((x) => x.id === dentro)?.quadro?.acima).toBe(0);
    expect(lista.find((x) => x.id === acima)?.quadro?.acima).toBe(1);
  });

  it('cargo fora do quadro e unidade sem quadro ficam livres', async () => {
    const vigia = await criarVaga(ger(), corpo({ pessoas: [pessoa('Vigia'), pessoa('Vigia'), pessoa('Vigia')] }), []);
    expect(vigia.ok).toBe(true);
    const outra = await criarVaga(ger(), corpo({ unitId: semQuadroId, pessoas: [pessoa(), pessoa(), pessoa()] }), []);
    expect(outra.ok).toBe(true);
    if (outra.ok) expect((await getVaga(ger(), outra.id))?.quadro?.linhas ?? []).toEqual([]);
  });

  it('a devolvida em correção guarda a vez; acrescentar gente além do quadro pede justificativa', async () => {
    expect((await devolverVaga(sup(), dentro, 'Ajuste o horário da pessoa')).ok).toBe(true);
    const mesma = await corrigirVaga(ger(), dentro, corpo());
    expect(mesma.ok).toBe(true);
    expect((await devolverVaga(sup(), dentro, 'Ajuste de novo o horário')).ok).toBe(true);
    const maior = await corrigirVaga(ger(), dentro, corpo({ pessoas: [pessoa(), pessoa()] }));
    expect(maior.ok).toBe(false);
    if (!maior.ok) expect(maior.codigo).toBe('ACIMA_DO_QUADRO');
    expect((await corrigirVaga(ger(), dentro, corpo())).ok).toBe(true);
  });

  it('aprovar sabendo que está acima já vale como manter', async () => {
    expect((await aprovarVaga(sup(), acima)).ok).toBe(true);
    const v = await getVaga(sup(), acima);
    expect(v?.quadroRevisadoAcima).toBe(1);
    expect(v?.quadroRevisadoPorNome).toBe('Supervisora Quadro');
    expect(acimaSemDecisao(v!, v!.quadro!.acima)).toBe(false);
  });
});

describe('"Ainda precisa desta vaga?"', () => {
  let id: string;
  /* Uma quarta-feira, 10h de Brasília, já PASSADA (pelo menos 10 dias atrás): as ações gravam a hora
     real, e a pergunta simulada precisa ter acontecido antes delas. */
  const agora = (() => {
    const d = new Date(Date.now() - 10 * 86_400_000);
    d.setUTCHours(13, 0, 0, 0);
    while (d.getUTCDay() !== 3) d.setUTCDate(d.getUTCDate() - 1);
    return d;
  })();
  /* O próximo dia útil, 10h de Brasília, a partir de amanhã. */
  const proximoDiaUtil = (() => {
    const d = new Date(Date.now() + 86_400_000);
    d.setUTCHours(13, 0, 0, 0);
    while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() + 1);
    return d;
  })();
  const dias = (n: number) => new Date(agora.getTime() + n * 86_400_000);
  const so = { unitIds: [] as string[] };

  it('30 dias no RH sem candidato: pergunta UMA vez ao gerente que pediu', async () => {
    so.unitIds = [semQuadroId];
    const r = await criarVaga(ger(), corpo({ unitId: semQuadroId }), []);
    if (!r.ok) throw new Error(r.error);
    id = r.id;
    await aprovarVaga(sup(), id);
    await prisma.vagaSolicitacao.update({ where: { id }, data: { decididoEm: dias(-31), rhSituacao: 'em_selecao' } });

    expect((await perguntarSeAindaPrecisa(agora, so)).perguntadas).toBe(1);
    expect((await perguntarSeAindaPrecisa(agora, so)).perguntadas).toBe(0);
    const v = await getVaga(ger(), id);
    expect(perguntaAberta(v!)).toBe(true);
    expect(v?.eventos.some((e) => e.tipo === 'CONFIRMACAO_PEDIDA')).toBe(true);
    expect(await prisma.notification.count({ where: { userId: gerId, title: 'Ainda precisa desta vaga?' } })).toBe(1);
    /* Conta no número do menu de quem pediu. */
    expect(await pendenciasDeVagas(ger())).toBeGreaterThanOrEqual(1);
  });

  it('fora do horário (fim de semana) não pergunta', async () => {
    expect(await perguntarSeAindaPrecisa(dias(3), so)).toEqual({ perguntadas: 0, avisadas: 0 }); // sábado
  });

  it('3 dias sem resposta: o supervisor é avisado, uma vez', async () => {
    expect((await perguntarSeAindaPrecisa(dias(2), so)).avisadas).toBe(0);
    /* +5 dias = segunda-feira (o 3º dia cai no sábado, fora do horário). */
    expect((await perguntarSeAindaPrecisa(dias(5), so)).avisadas).toBe(1);
    expect((await perguntarSeAindaPrecisa(dias(6), so)).avisadas).toBe(0);
    expect(await prisma.notification.count({ where: { userId: supId, title: 'Vaga sem confirmação do gerente' } })).toBe(1);
  });

  it('"Sim, ainda preciso": a pergunta some e não volta antes de 30 dias', async () => {
    const r = await confirmarVaga(ger(), id);
    expect(r.ok).toBe(true);
    const v = await getVaga(ger(), id);
    expect(perguntaAberta(v!)).toBe(false);
    expect(v?.eventos.some((e) => e.tipo === 'CONFIRMADA')).toBe(true);
    expect((await perguntarSeAindaPrecisa(proximoDiaUtil, so)).perguntadas).toBe(0);
  });

  it('"Não preciso mais" só PEDE o cancelamento; o supervisor mantém', async () => {
    expect((await pedirCancelamentoDaVaga(ger(), id, 'curto')).ok).toBe(false);
    expect((await pedirCancelamentoDaVaga(ger(), id, 'A unidade reorganizou a equipe')).ok).toBe(true);
    expect((await pedirCancelamentoDaVaga(ger(), id, 'A unidade reorganizou a equipe')).ok).toBe(false);
    let v = await getVaga(sup(), id);
    expect(v?.status).toBe('APROVADA');
    expect(v?.cancelamentoPedidoMotivo).toBe('A unidade reorganizou a equipe');
    expect(await pendenciasDeVagas(sup())).toBeGreaterThanOrEqual(1);
    /* Com o pedido aberto, o gerente não confirma. */
    expect((await confirmarVaga(ger(), id)).ok).toBe(false);

    expect((await manterVaga(ger(), id)).ok).toBe(false);
    expect((await manterVaga(sup(), id)).ok).toBe(true);
    v = await getVaga(sup(), id);
    expect(v?.status).toBe('APROVADA');
    expect(v?.cancelamentoPedidoEm).toBeNull();
    expect(v?.confirmadaEm).not.toBeNull();
    expect(v?.eventos.some((e) => e.tipo === 'MANTIDA')).toBe(true);
  });
});
