import 'dotenv/config';
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';

/* Token SINTÉTICO, só neste arquivo: nada é gravado em `app_settings`. */
vi.mock('@/lib/rh/saida/config', async (orig) => {
  const real = await orig<typeof import('@/lib/rh/saida/config')>();
  return { ...real, rhSaidaToken: async () => 'token-sintetico-vaga-candidato-000', rhSaidaBase: () => 'https://rh.teste' };
});

import { prisma } from '@/lib/db/prisma';
import { candidatosDasVagas, definirVagaDoCandidato, sincronizarCandidatosDasVagas, sincronizarUnidade } from '@/lib/vagas/candidatos-da-vaga';
import { handleVagaSituacao } from '@/lib/vagas/retorno';
import { getVaga } from '@/lib/vagas/dados';
import type { SessionUser } from '@/lib/auth/session';

/**
 * A VAGA ACOMPANHA O CANDIDATO (v1.261.0), com o RH simulado: a rotina lê as
 * duas listas, liga cada candidato a uma vaga e move a vaga. Leitura com falha
 * não grava nada; a escolha do gerente vence; o passo já visto não avisa de novo.
 */
const sfx = `${process.pid.toString(36)}${Date.now().toString(36).slice(-4)}`;
const CNPJ_A = '55444333000122';
let uA: string; let uB: string; let gerenteId: string; let supId: string; let foraId: string;
let v1: { id: string; number: number }; let v2: { id: string; number: number };
const AGORA = new Date('2026-12-30T15:00:00.000Z');

const gerente = (): SessionUser => ({ id: gerenteId, name: 'Gerente VC', role: 'MANAGER', unitIds: [uA], seesAllUnits: false, needsTerms: false });
const forasteiro = (): SessionUser => ({ id: foraId, name: 'Outro', role: 'MANAGER', unitIds: [uB], seesAllUnits: false, needsTerms: false });

const rh = { status: 200, andamento: [] as Record<string, unknown>[], encerrados: [] as Record<string, unknown>[], chamadas: 0 };
const etapa = (nome: string, situacao: string, em: string | null = '2026-12-29T12:00:00.000Z') => ({ nome, situacao, em });
const cand = (id: string, nome: string, extra: Record<string, unknown> = {}) => ({ candidatoId: id, nome, cargo: 'Garçom', etapa: '', situacao: 'Em Andamento', precisaDoGerente: false, etapas: [], vaga: null, ...extra });

function instalarRh() {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const u = new URL(String(url));
    rh.chamadas++;
    const json = (c: unknown, status = 200) => new Response(JSON.stringify(c), { status, headers: { 'Content-Type': 'application/json' } });
    if (rh.status !== 200) return json({ ok: false, error: 'fora do ar' }, rh.status);
    const resto = u.pathname.replace('/api/integracoes/sgo/candidatos', '');
    if (u.searchParams.get('unidadeCnpj') !== CNPJ_A) return json({ ok: true, candidatos: [] });
    if (resto === '') return json({ ok: true, candidatos: u.searchParams.get('encerrados') ? rh.encerrados : rh.andamento });
    if (resto === '/listas') return json({ ok: true });
    const id = resto.split('/')[1]!;
    const c = [...rh.andamento, ...rh.encerrados].find((x) => x.candidatoId === id);
    return c ? json({ ok: true, candidato: { ...c, podePreencher: false, campos: [], acoes: [] } }) : json({ ok: false, error: 'não é desta unidade' }, 404);
  }));
}

async function criarVaga(quantidade: number, criadaEm: string) {
  const v = await prisma.vagaSolicitacao.create({
    data: {
      unitId: uA, cargoResumo: `${quantidade}× Garçom`, quantidade, inicioDesejado: '2027-01-10', status: 'APROVADA', createdById: gerenteId, createdByName: 'Gerente VC',
      decididoPorId: supId, decididoPorNome: 'Supervisor VC', decididoEm: new Date(criadaEm), createdAt: new Date(criadaEm), rhChegouEm: new Date(criadaEm), rhEnvioSituacao: 'ENVIADO',
      posicoes: { create: Array.from({ length: quantidade }, (_, i) => ({ ordem: i + 1, cargo: 'Garçom', motivo: 'AUMENTO_QUADRO', escala: '5x2', horario: '11:00 às 20:00', inicioDesejado: '2027-01-10' })) },
    },
    select: { id: true, number: true },
  });
  return v;
}
const vaga = (id: string) => prisma.vagaSolicitacao.findUniqueOrThrow({ where: { id }, select: { status: true, rhSituacao: true, rhSituacaoOrigem: true, rhCandidato: true } });
const avisos = () => prisma.notification.count({ where: { userId: { in: [gerenteId, supId] }, module: 'VAGAS' } });

beforeAll(async () => {
  uA = (await prisma.unit.create({ data: { code: `VC-${sfx}`, name: `VagaCand A ${sfx}`, cnpj: CNPJ_A } })).id;
  uB = (await prisma.unit.create({ data: { code: `VD-${sfx}`, name: `VagaCand B ${sfx}`, cnpj: '66777888000133' } })).id;
  gerenteId = (await prisma.user.create({ data: { name: 'Gerente VC', email: `vc-g-${sfx}@t.local`, role: 'MANAGER', passwordHash: 'x' } })).id;
  supId = (await prisma.user.create({ data: { name: 'Supervisor VC', email: `vc-s-${sfx}@t.local`, role: 'SUPERVISOR', passwordHash: 'x' } })).id;
  foraId = (await prisma.user.create({ data: { name: 'Outro', email: `vc-f-${sfx}@t.local`, role: 'MANAGER', passwordHash: 'x' } })).id;
  v1 = await criarVaga(2, '2026-12-01T12:00:00.000Z');
  v2 = await criarVaga(1, '2026-12-10T12:00:00.000Z');
});
beforeEach(() => { rh.status = 200; rh.chamadas = 0; instalarRh(); });
afterAll(async () => {
  vi.unstubAllGlobals();
  const s = await prisma.appSetting.findUnique({ where: { key: 'VAGAS_CANDIDATOS_LIDAS' } });
  if (s) { const o = JSON.parse(s.value) as Record<string, string>; delete o[uA]; delete o[uB]; await prisma.appSetting.update({ where: { key: 'VAGAS_CANDIDATOS_LIDAS' }, data: { value: JSON.stringify(o) } }); }
  await prisma.notification.deleteMany({ where: { userId: { in: [gerenteId, supId, foraId] } } });
  await prisma.auditLog.deleteMany({ where: { unitId: { in: [uA, uB] } } });
  await prisma.vagaSolicitacao.deleteMany({ where: { unitId: { in: [uA, uB] } } });
  await prisma.user.deleteMany({ where: { id: { in: [gerenteId, supId, foraId] } } });
  await prisma.unit.deleteMany({ where: { id: { in: [uA, uB] } } });
});

describe('a rotina lê o RH e liga o candidato à vaga', () => {
  it('RH fora do ar: nada é gravado', async () => {
    rh.status = 500;
    rh.andamento = [cand('a1', 'Ana Paula Reis', { etapas: [etapa('Documentação', 'atual')] })];
    const r = await sincronizarUnidade(uA, AGORA);
    expect(r.lida).toBe(false);
    expect(await prisma.vagaCandidato.count({ where: { unitId: uA } })).toBe(0);
    expect((await vaga(v1.id)).rhSituacao).toBeNull();
  });

  it('liga pelo que o RH mandou e pela mesma unidade e cargo; a vaga anda sozinha', async () => {
    rh.andamento = [
      cand('a1', 'Ana Paula Reis', { etapas: [etapa('Triagem', 'concluida', '2026-12-20T12:00:00.000Z'), etapa('Documentação', 'atual')], vaga: { sgoVagaId: `rest-vaga-${v2.number}` } }),
      cand('a2', 'Bruno Costa', { etapas: [etapa('Triagem', 'atual')] }),
      cand('a3', 'Cozinheiro Qualquer', { cargo: 'Cozinheiro', etapas: [etapa('Triagem', 'atual')] }),
    ];
    rh.encerrados = [];
    const antes = await avisos();
    const r = await sincronizarUnidade(uA, AGORA);
    expect(r).toMatchObject({ lida: true, ligados: 2, movidas: 2 });
    const ls = await prisma.vagaCandidato.findMany({ where: { unitId: uA }, orderBy: { candidatoId: 'asc' } });
    expect(ls.map((l) => [l.candidatoId, l.vagaId, l.origem, l.fase])).toEqual([['a1', v2.id, 'RH', 'APROVADO'], ['a2', v1.id, 'AUTO', 'SELECAO']]);
    expect(await vaga(v2.id)).toMatchObject({ status: 'APROVADA', rhSituacao: 'candidato_aprovado', rhSituacaoOrigem: 'CANDIDATOS', rhCandidato: 'Ana Paula Reis' });
    expect((await vaga(v1.id)).rhSituacao).toBe('em_selecao');
    /* Primeira leitura: avisa (o movimento é de ontem). */
    expect(await avisos()).toBeGreaterThan(antes);
    const tipos = (await prisma.vagaEvento.findMany({ where: { vagaId: v2.id }, select: { tipo: true, origem: true } })).map((e) => `${e.tipo}/${e.origem}`);
    expect(tipos).toEqual(expect.arrayContaining(['CANDIDATO_LIGADO/CANDIDATOS', 'RH_CANDIDATO_APROVADO/CANDIDATOS']));
  });

  it('rodar de novo sem mudança não duplica ligação, evento nem aviso', async () => {
    const [eventos, n] = [await prisma.vagaEvento.count({ where: { vagaId: { in: [v1.id, v2.id] } } }), await avisos()];
    const r = await sincronizarUnidade(uA, AGORA);
    expect(r).toMatchObject({ lida: true, ligados: 0, movidas: 0 });
    expect(await prisma.vagaEvento.count({ where: { vagaId: { in: [v1.id, v2.id] } } })).toBe(eventos);
    expect(await avisos()).toBe(n);
  });

  it('o mesmo passo mandado pelo RH (rota 2) não avisa de novo', async () => {
    const n = await avisos();
    const r = await handleVagaSituacao({ sgoVagaId: `rest-vaga-${v2.number}`, situacao: 'candidato_aprovado', rhEventoId: `ev-${sfx}-1` });
    expect(r.httpStatus).toBe(200);
    expect(await avisos()).toBe(n);
    expect((await vaga(v2.id)).rhSituacaoOrigem).toBe('RH');
  });

  it('os candidatos aparecem na vaga (do banco) e no detalhe do gerente', async () => {
    const mapa = await candidatosDasVagas([v1.id, v2.id]);
    expect(mapa[v2.id]!.map((c) => c.nome)).toEqual(['Ana Paula Reis']);
    const dto = await getVaga(gerente(), v1.id);
    expect(dto?.candidatos?.map((c) => [c.nome, c.fase, c.origem])).toEqual([['Bruno Costa', 'SELECAO', 'AUTO']]);
  });
});

describe('a escolha do gerente vence', () => {
  it('quem não alcança a unidade não escolhe; vaga de outra unidade não serve', async () => {
    expect(await definirVagaDoCandidato(forasteiro(), uA, 'a2', v2.id)).toMatchObject({ ok: false, status: 404 });
    expect(await definirVagaDoCandidato(gerente(), uA, 'a2', 'vaga-que-nao-existe')).toMatchObject({ ok: false, status: 400 });
  });
  it('o gerente move o candidato de vaga e a rotina não desfaz', async () => {
    expect(await definirVagaDoCandidato(gerente(), uA, 'a2', v2.id)).toEqual({ ok: true });
    await sincronizarUnidade(uA, AGORA);
    const l = await prisma.vagaCandidato.findUniqueOrThrow({ where: { unitId_candidatoId: { unitId: uA, candidatoId: 'a2' } } });
    expect([l.vagaId, l.origem]).toEqual([v2.id, 'MANUAL']);
    /* Desfazer a escolha devolve a decisão ao SGO (mesma unidade e cargo: a mais antiga com lugar). */
    expect(await definirVagaDoCandidato(gerente(), uA, 'a2', null)).toEqual({ ok: true });
    const d = await prisma.vagaCandidato.findUniqueOrThrow({ where: { unitId_candidatoId: { unitId: uA, candidatoId: 'a2' } } });
    expect([d.vagaId, d.origem]).toEqual([v1.id, 'AUTO']);
  });
});

describe('contratado fecha a vaga; quem sai libera o lugar', () => {
  it('quem sai do processo fica no histórico e a vaga volta à seleção', async () => {
    rh.andamento = [cand('a2', 'Bruno Costa', { etapas: [etapa('Documentação', 'atual')] }), cand('a4', 'Carla Dias', { etapas: [etapa('Triagem', 'atual')] })];
    rh.encerrados = [cand('a1', 'Ana Paula Reis', { situacao: 'Desistência' })];
    await sincronizarUnidade(uA, new Date(AGORA.getTime() + 60_000));
    const a1 = await prisma.vagaCandidato.findUniqueOrThrow({ where: { unitId_candidatoId: { unitId: uA, candidatoId: 'a1' } } });
    expect([a1.vagaId, a1.fase]).toEqual([v2.id, 'SAIU']);
    expect((await prisma.vagaEvento.findMany({ where: { vagaId: v2.id, tipo: 'CANDIDATO_SAIU' } })).length).toBe(1);
    /* v1 tem o Bruno aprovado; a Carla (seleção) entra na mais antiga com lugar. */
    expect((await vaga(v1.id)).rhSituacao).toBe('candidato_aprovado');
  });

  it('todos os lugares com contratado = vaga CONCLUÍDA', async () => {
    const depois = '2026-12-15T12:00:00.000Z';
    rh.andamento = [];
    rh.encerrados = [
      cand('a2', 'Bruno Costa', { situacao: 'Contratado', etapas: [etapa('Triagem', 'concluida', depois)] }),
      cand('a4', 'Carla Dias', { situacao: 'Contratado', etapas: [etapa('Triagem', 'concluida', depois)] }),
    ];
    const r = await sincronizarCandidatosDasVagas({ unitIds: [uA], agora: new Date(AGORA.getTime() + 120_000) });
    expect(r.lidas).toBe(1);
    expect(await vaga(v1.id)).toMatchObject({ status: 'CONCLUIDA', rhSituacao: 'concluida', rhSituacaoOrigem: 'CANDIDATOS' });
    /* A outra vaga, sem ninguém em processo, segue aberta. */
    expect((await vaga(v2.id)).status).toBe('APROVADA');
  });

  it('unidade sem vaga aberta no RH nem chama o RH', async () => {
    const r = await sincronizarUnidade(uB, AGORA);
    expect(r.lida).toBe(false);
    expect(rh.chamadas).toBe(0);
  });
});
