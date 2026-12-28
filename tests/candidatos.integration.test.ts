import 'dotenv/config';
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';

/* O token é SINTÉTICO e vive só neste arquivo: nada é gravado em `app_settings`. */
const token = { valor: 'token-sintetico-candidatos-000' };
vi.mock('@/lib/rh/saida/config', async (orig) => {
  const real = await orig<typeof import('@/lib/rh/saida/config')>();
  return { ...real, rhSaidaToken: async () => token.valor, rhSaidaBase: () => 'https://rh.teste' };
});

import { prisma } from '@/lib/db/prisma';
import { executarAcao, getCandidato, gravarFicha, listarCandidatos, candidatosDaVagaNoRh, unidadesDoUsuario } from '@/lib/candidatos/rh';
import type { SessionUser } from '@/lib/auth/session';

/**
 * CANDIDATOS — a ponte com o RH, com o RH simulado. O que este arquivo protege:
 * a UNIDADE e o GERENTE saem do login; trocar o endereço não abre candidato de
 * outra unidade; nenhum valor de ficha fica no SGO.
 */
const sfx = `${process.pid.toString(36)}${Date.now().toString(36).slice(-4)}`;
const CNPJ_A = '11222333000181'; const CNPJ_B = '44555666000199';
let uA: string; let uB: string; let uSem: string; let gerenteId: string; let caixaId: string;

const gerente = (): SessionUser => ({ id: gerenteId, name: 'Gerente da A', role: 'MANAGER', unitIds: [uA, uSem], seesAllUnits: false, needsTerms: false });
const caixa = (): SessionUser => ({ id: caixaId, name: 'Caixa', role: 'CASHIER', unitIds: [uA], seesAllUnits: false, needsTerms: false });

/** O "RH": só entrega o candidato do CNPJ certo e guarda tudo o que recebeu. */
const rh = { chamadas: [] as { metodo: string; url: string; auth: string | null; corpo: Record<string, unknown> | null }[], status: 200 };
const cand = (id: string, extra: Record<string, unknown> = {}) => ({ candidatoId: id, nome: `Candidato ${id}`, cargo: 'Garçom', etapa: 'Documentação', situacao: 'Em Andamento', precisaDoGerente: false, etapas: [], vaga: null, ...extra });
function instalarRh() {
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    const u = new URL(String(url));
    const corpo = init?.body ? JSON.parse(String(init.body)) as Record<string, unknown> : null;
    rh.chamadas.push({ metodo: init?.method ?? 'GET', url: u.pathname + u.search, auth: new Headers(init?.headers).get('authorization'), corpo });
    const json = (c: unknown, status = 200) => new Response(JSON.stringify(c), { status, headers: { 'Content-Type': 'application/json' } });
    if (rh.status !== 200) return json({ ok: false, error: 'recusado pelo RH', erros: { cpf: 'CPF inválido' } }, rh.status);
    const cnpj = u.searchParams.get('unidadeCnpj') ?? String(corpo?.unidadeCnpj ?? '');
    const resto = u.pathname.replace('/api/integracoes/sgo/candidatos', '');
    if (resto === '' && cnpj === CNPJ_A) return json({ ok: true, candidatos: u.searchParams.get('encerrados') ? [cand('a-fim', { vaga: { sgoVagaId: 'rest-vaga-77' } })] : [cand('a-2'), cand('a-1', { precisaDoGerente: true, vaga: { sgoVagaId: 'rest-vaga-77' } })] });
    if (resto === '') return json({ ok: true, candidatos: [cand('b-1')] });
    if (resto === '/listas') return json({ ok: true, setores: [{ id: '1', nome: 'Salão' }] });
    const id = resto.split('/')[1]!;
    if (!(cnpj === CNPJ_A && id.startsWith('a-'))) return json({ ok: false, error: 'Candidato não é desta unidade.' }, 404);
    const det = { ...cand(id), podePreencher: true, campos: [{ chave: 'email', rotulo: 'E-mail', grupo: 'Contato', tipo: 'email', valor: null }], acoes: [{ acao: 'avancar', faltando: [] }] };
    if (resto.endsWith('/ficha')) return json({ ok: true, gravados: Object.keys((corpo?.valores ?? {}) as object), ignorados: [], candidato: det });
    if (resto.endsWith('/acao')) return json({ ok: true, candidato: { ...det, etapa: 'Exames' } });
    return json({ ok: true, candidato: det });
  }));
}

beforeAll(async () => {
  uA = (await prisma.unit.create({ data: { code: `CA-${sfx}`, name: `Cand A ${sfx}`, cnpj: '11.222.333/0001-81', rhUnitName: `RAZAO A ${sfx}` } })).id;
  uB = (await prisma.unit.create({ data: { code: `CB-${sfx}`, name: `Cand B ${sfx}`, cnpj: CNPJ_B } })).id;
  uSem = (await prisma.unit.create({ data: { code: `CS-${sfx}`, name: `Cand Sem CNPJ ${sfx}` } })).id;
  gerenteId = (await prisma.user.create({ data: { name: 'Gerente da A', email: `ca-g-${sfx}@t.local`, role: 'MANAGER', passwordHash: 'x' } })).id;
  caixaId = (await prisma.user.create({ data: { name: 'Caixa', email: `ca-c-${sfx}@t.local`, role: 'CASHIER', passwordHash: 'x' } })).id;
});
beforeEach(() => { rh.chamadas = []; rh.status = 200; token.valor = 'token-sintetico-candidatos-000'; instalarRh(); });
afterAll(async () => {
  vi.unstubAllGlobals();
  await prisma.auditLog.deleteMany({ where: { unitId: { in: [uA, uB, uSem] } } });
  await prisma.user.deleteMany({ where: { id: { in: [gerenteId, caixaId] } } });
  await prisma.unit.deleteMany({ where: { id: { in: [uA, uB, uSem] } } });
});

describe('a unidade sai do login', () => {
  it('só as unidades do usuário com CNPJ são consultadas; a sem CNPJ é avisada', async () => {
    const us = await unidadesDoUsuario(gerente());
    expect(us.comCnpj.map((u) => u.id)).toEqual([uA]);
    expect(us.comCnpj[0]!.cnpj).toBe(CNPJ_A);
    expect(us.semCnpj).toHaveLength(1);
  });
  it('a lista leva o CNPJ do CADASTRO (só números), o nome no RH e o token no cabeçalho', async () => {
    const r = await listarCandidatos(gerente());
    expect(r.candidatos.map((c) => c.candidatoId)).toEqual(['a-1', 'a-2']); // "é com você" primeiro
    expect(rh.chamadas).toHaveLength(1);
    expect(rh.chamadas[0]!.url).toContain(`unidadeCnpj=${CNPJ_A}`);
    expect(rh.chamadas[0]!.url).toContain('unidadeNome=RAZAO+A');
    expect(rh.chamadas[0]!.auth).toBe('Bearer token-sintetico-candidatos-000');
  });
  it('pedir a unidade de outro pelo filtro não consulta nada', async () => {
    const r = await listarCandidatos(gerente(), { unitId: uB });
    expect(r.candidatos).toEqual([]);
    expect(rh.chamadas).toHaveLength(0);
  });
  it('trocar a unidade no endereço não abre o candidato: 404 sem chamar o RH', async () => {
    const r = await getCandidato(gerente(), uB, 'b-1');
    expect(r.ok).toBe(false);
    expect(!r.ok && r.erro.status).toBe(404);
    expect(rh.chamadas).toHaveLength(0);
  });
  it('trocar o candidato no endereço: o RH responde 404 porque o CNPJ enviado é o da unidade do gerente', async () => {
    const r = await getCandidato(gerente(), uA, 'b-1');
    expect(!r.ok && r.erro.status).toBe(404);
    expect(rh.chamadas[0]!.url).toContain(`unidadeCnpj=${CNPJ_A}`);
  });
  it('id de candidato com barra ou ponto não vira caminho', async () => {
    const r = await getCandidato(gerente(), uA, '../contrato');
    expect(!r.ok && r.erro.status).toBe(404);
    expect(rh.chamadas).toHaveLength(0);
  });
});

describe('detalhe, ficha e ações', () => {
  it('o detalhe vem com os campos e as listas', async () => {
    const r = await getCandidato(gerente(), uA, 'a-1');
    expect(r.ok && r.candidato.campos[0]!.chave).toBe('email');
    expect(r.ok && r.listas.setores).toEqual([{ valor: '1', rotulo: 'Salão' }]);
  });
  it('gravar manda só os valores, com a unidade e o gerente DO SERVIDOR; a auditoria guarda só os nomes dos campos', async () => {
    const r = await gravarFicha(gerente(), uA, 'a-1', { email: 'novo@teste.local', unidadeCnpj: 'x' });
    expect(r.ok).toBe(true);
    const c = rh.chamadas.at(-1)!.corpo!;
    expect(c.unidadeCnpj).toBe(CNPJ_A);
    expect(c.gerente).toEqual({ nome: 'Gerente da A' });
    expect(c.valores).toEqual({ email: 'novo@teste.local', unidadeCnpj: 'x' }); // dentro de `valores` é campo da ficha; o CNPJ de fora é o do servidor
    const log = await prisma.auditLog.findFirst({ where: { unitId: uA, action: 'CANDIDATO_FICHA' }, orderBy: { createdAt: 'desc' } });
    expect(JSON.stringify(log?.metadata)).not.toContain('novo@teste.local');
    expect(JSON.stringify(log?.metadata)).toContain('email');
  });
  it('422 do RH: os erros por campo voltam e nada é auditado como salvo', async () => {
    const antes = await prisma.auditLog.count({ where: { unitId: uA, action: 'CANDIDATO_FICHA' } });
    rh.status = 422;
    const r = await gravarFicha(gerente(), uA, 'a-1', { cpf: '111' });
    expect(!r.ok && r.erro.erros).toEqual({ cpf: 'CPF inválido' });
    expect(await prisma.auditLog.count({ where: { unitId: uA, action: 'CANDIDATO_FICHA' } })).toBe(antes);
  });
  it('409: a tela é mandada recarregar', async () => {
    rh.status = 409;
    const r = await executarAcao(gerente(), uA, 'a-1', { acao: 'avancar', etapaAtual: 'Documentação' });
    expect(!r.ok && r.erro.recarregar).toBe(true);
  });
  it('avançar leva a etapa da tela; recusar sem motivo nem chega ao RH', async () => {
    const r = await executarAcao(gerente(), uA, 'a-1', { acao: 'avancar', etapaAtual: 'Documentação', gerente: { nome: 'Impostor' } });
    expect(r.ok && r.candidato?.etapa).toBe('Exames');
    expect(rh.chamadas.at(-1)!.corpo).toMatchObject({ acao: 'avancar', etapaAtual: 'Documentação', gerente: { nome: 'Gerente da A' } });
    const n = rh.chamadas.length;
    const rec = await executarAcao(gerente(), uA, 'a-1', { acao: 'recusar', etapaAtual: 'Entrevista Técnica', motivo: 'ab' });
    expect(rec.ok).toBe(false);
    expect(rh.chamadas).toHaveLength(n);
  });
  it('quem não pode editar o módulo (Caixa) não grava nem age', async () => {
    const r = await gravarFicha(caixa(), uA, 'a-1', { email: 'x@y.z' });
    expect(!r.ok && r.erro.status).toBe(403);
    expect(rh.chamadas).toHaveLength(0);
  });
});

describe('borda', () => {
  it('sem token configurado: avisa e não chama o RH', async () => {
    token.valor = '';
    const r = await listarCandidatos(gerente());
    expect(r.falhas[0]!.erro).toMatch(/não foi configurada/);
    expect(rh.chamadas).toHaveLength(0);
  });
  it('na vaga: só os candidatos ligados a ela, em andamento e encerrados', async () => {
    const xs = await candidatosDaVagaNoRh(gerente(), uA, 'rest-vaga-77');
    expect(xs?.map((c) => c.candidatoId).sort()).toEqual(['a-1', 'a-fim']);
    expect(await candidatosDaVagaNoRh(gerente(), uB, 'rest-vaga-77')).toBeNull();
  });
  it('401 do RH vira aviso para o administrador, sem o texto do RH', async () => {
    rh.status = 401;
    const r = await getCandidato(gerente(), uA, 'a-1');
    expect(!r.ok && r.erro.error).toMatch(/administrador/);
  });
});
