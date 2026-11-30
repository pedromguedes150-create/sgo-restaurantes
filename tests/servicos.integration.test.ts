import 'dotenv/config';
import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import { rm } from 'node:fs/promises';
import path from 'node:path';
import { prisma } from '@/lib/db/prisma';
import { avaliarPedido, cancelarPedido, criarPedido, getPedido, listarPedidos, tentarDeNovo } from '@/lib/servicos/pedidos';
import { credencialDe, listarDestinos, salvarDestino } from '@/lib/servicos/destinos';
import { despacharServicos, sincronizarServicos } from '@/lib/servicos/fila';
import { idExterno } from '@/lib/servicos/regras';
import type { SessionUser } from '@/lib/auth/session';

/**
 * PEDIDOS DE SERVIÇO — de ponta a ponta contra o banco, com o destino simulado:
 * abrir, a fila (falha → repete → entrega), o andamento que volta, a avaliação
 * que reabre, o erro que para e o destino desligado que não perde o pedido.
 */
process.env.SERVICOS_CHAVE_MESTRA = 'chave-mestra-de-teste-0123456789';
const CHAVE = 'chave-sintetica-de-teste';
const BASE = 'https://destino.teste/api/publico/sgo';
const sfx = `ps${process.pid.toString(36)}`;
let unitId: string; let outraId: string; let gerId: string; let outroId: string; let admId: string;
const ger = (): SessionUser => ({ id: gerId, name: 'Gerente Serviço', role: 'MANAGER', unitIds: [unitId], seesAllUnits: false, needsTerms: false });
const outro = (): SessionUser => ({ id: outroId, name: 'Outro Gerente', role: 'MANAGER', unitIds: [unitId], seesAllUnits: false, needsTerms: false });
const deFora = (): SessionUser => ({ id: outroId, name: 'Outro Gerente', role: 'MANAGER', unitIds: [outraId], seesAllUnits: false, needsTerms: false });
const adm = (): SessionUser => ({ id: admId, name: 'Admin Serviço', role: 'ADMIN', unitIds: [], seesAllUnits: true, needsTerms: false });

const png = () => new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1])], 'foto.png', { type: 'image/png' });
const corpo = (over: Record<string, unknown> = {}) => ({ tipo: 'MANUTENCAO', unitId, setor: 'Cozinha', onde: 'freezer 2', descricao: 'Freezer 2 da cozinha parou de gelar.', prioridade: 'alta', telefone: '31999990000', ...over });

type Chamada = { url: string; init: RequestInit };
const chamadas: Chamada[] = [];
function destino(responder: (c: Chamada) => { status: number; corpo: unknown } | 'rede') {
  chamadas.length = 0;
  vi.stubGlobal('fetch', vi.fn(async (url: string | URL, init: RequestInit = {}) => {
    const c = { url: String(url), init };
    chamadas.push(c);
    const r = responder(c);
    if (r === 'rede') throw new TypeError('fetch failed');
    return new Response(JSON.stringify(r.corpo), { status: r.status, headers: { 'Content-Type': 'application/json' } });
  }));
}
const ler = (id: string) => prisma.servicoPedido.findUniqueOrThrow({ where: { id } });
const ligar = (ativo = true) => salvarDestino(adm(), { tipo: 'MANUTENCAO', ativo, urlBase: BASE, chave: CHAVE, fotoObrigatoria: true, prazoAvaliacaoDias: 7, notaMinima: 3 });
async function novo(over: Record<string, unknown> = {}) {
  const r = await criarPedido(ger(), corpo(over), [png()]);
  if (!r.ok) throw new Error(r.error);
  return r.id;
}

beforeAll(async () => {
  unitId = (await prisma.unit.create({ data: { code: `PS-${sfx}`, name: 'U Serviços', cnpj: '12.345.678/0001-90', timezone: 'America/Sao_Paulo', cutoffHour: 4 } })).id;
  outraId = (await prisma.unit.create({ data: { code: `PS2-${sfx}`, name: 'U Outra Serviços', timezone: 'America/Sao_Paulo', cutoffHour: 4 } })).id;
  gerId = (await prisma.user.create({ data: { name: 'Gerente Serviço', email: `${sfx}-g@e.com`, role: 'MANAGER', passwordHash: 'x' } })).id;
  outroId = (await prisma.user.create({ data: { name: 'Outro Gerente', email: `${sfx}-o@e.com`, role: 'MANAGER', passwordHash: 'x' } })).id;
  admId = (await prisma.user.create({ data: { name: 'Admin Serviço', email: `${sfx}-a@e.com`, role: 'ADMIN', passwordHash: 'x' } })).id;
  await prisma.unitMembership.createMany({ data: [{ userId: gerId, unitId }, { userId: outroId, unitId }] });
  const r = await ligar();
  if (!r.ok) throw new Error(r.error);
});

afterEach(() => { vi.unstubAllGlobals(); chamadas.length = 0; });

afterAll(async () => {
  await prisma.servicoPedido.deleteMany({ where: { unitId: { in: [unitId, outraId] } } }).catch(() => {});
  await prisma.servicoDestinoUnidade.deleteMany({ where: { unitId: { in: [unitId, outraId] } } }).catch(() => {});
  await prisma.servicoDestino.updateMany({ where: { tipo: 'MANUTENCAO' }, data: { ativo: false, urlBase: null, chaveCifrada: null, chaveEm: null, consultadoAte: null } }).catch(() => {});
  await prisma.notification.deleteMany({ where: { userId: { in: [gerId, outroId, admId] } } }).catch(() => {});
  await prisma.auditLog.deleteMany({ where: { userId: { in: [gerId, outroId, admId] } } }).catch(() => {});
  await prisma.unitMembership.deleteMany({ where: { userId: { in: [gerId, outroId] } } }).catch(() => {});
  await prisma.user.deleteMany({ where: { id: { in: [gerId, outroId, admId] } } }).catch(() => {});
  await prisma.unit.deleteMany({ where: { id: { in: [unitId, outraId] } } }).catch(() => {});
  await rm(path.join(process.cwd(), 'uploads', unitId), { recursive: true, force: true }).catch(() => {});
});

describe('destino', () => {
  it('a chave é guardada cifrada e nunca volta para a tela; só o Administrador configura', async () => {
    const d = (await listarDestinos()).find((x) => x.tipo === 'MANUTENCAO')!;
    expect(d).toMatchObject({ ativo: true, urlBase: BASE, temChave: true, fotoObrigatoria: true });
    expect(JSON.stringify(d)).not.toContain(CHAVE);
    const linha = await prisma.servicoDestino.findUniqueOrThrow({ where: { tipo: 'MANUTENCAO' } });
    expect(linha.chaveCifrada).not.toContain(CHAVE);
    expect((await credencialDe('MANUTENCAO'))?.chave).toBe(CHAVE);
    expect(await salvarDestino(ger(), { tipo: 'MANUTENCAO', ativo: false })).toMatchObject({ ok: false, status: 403 });
    expect(await salvarDestino(adm(), { tipo: 'TI', ativo: true })).toMatchObject({ ok: false, status: 400 });
    expect(await salvarDestino(adm(), { tipo: 'MANUTENCAO', ativo: true, urlBase: 'http://inseguro.teste' })).toMatchObject({ ok: false, status: 400 });
  });
});

describe('abrir e enviar', () => {
  it('manutenção sem foto não entra; tipo desligado não aceita pedido novo; outra unidade é recusada', async () => {
    expect(await criarPedido(ger(), corpo(), [])).toMatchObject({ ok: false, status: 400 });
    expect(await criarPedido(ger(), corpo({ tipo: 'TI' }), [])).toMatchObject({ ok: false, status: 409 });
    expect(await criarPedido(ger(), corpo({ unitId: outraId }), [png()])).toMatchObject({ ok: false, status: 403 });
    const naoImagem = new File([new Uint8Array(32).fill(65)], 'foto.jpg', { type: 'image/jpeg' });
    expect(await criarPedido(ger(), corpo(), [naoImagem])).toMatchObject({ ok: false, status: 400 });
  });

  it('o pedido nasce no SGO; destino fora do ar repete; quando volta, entrega uma vez, com a chave no cabeçalho e a foto em multipart', async () => {
    const id = await novo();
    const p0 = await ler(id);
    expect(p0).toMatchObject({ situacao: 'ENVIANDO', envioSituacao: 'NA_FILA', solicitanteId: gerId, telefone: '31999990000' });
    expect(p0.fotos).toHaveLength(1);

    destino(() => ({ status: 503, corpo: { erro: 'fora do ar' } }));
    const t0 = new Date();
    await despacharServicos(t0);
    const p1 = await ler(id);
    expect(p1).toMatchObject({ situacao: 'ENVIANDO', envioSituacao: 'FALHA', envioTentativas: 1, envioHttp: 503 });
    expect(p1.envioProximaEm!.getTime() - t0.getTime()).toBe(60_000);

    /* Antes da hora, a fila não tenta de novo. */
    chamadas.length = 0;
    await despacharServicos(new Date(t0.getTime() + 30_000));
    expect(chamadas).toHaveLength(0);

    destino(() => ({ status: 201, corpo: { ok: true, criado: true, numero: 'CH-2026-00001', situacao: 'ABERTO' } }));
    await despacharServicos(new Date(t0.getTime() + 61_000));
    const p2 = await ler(id);
    expect(p2).toMatchObject({ situacao: 'RECEBIDO', envioSituacao: 'ENVIADO', numeroDestino: 'CH-2026-00001' });
    expect(chamadas).toHaveLength(1);
    expect(chamadas[0].url).toBe(`${BASE}/chamados`);
    expect((chamadas[0].init.headers as Record<string, string>)['x-sge-chave']).toBe(CHAVE);
    const form = chamadas[0].init.body as FormData;
    expect(form).toBeInstanceOf(FormData);
    expect(JSON.parse(String(form.get('dados')))).toMatchObject({ idExterno: idExterno(p2.number), unidade: 'U Serviços', cnpj: '12345678000190', prioridade: 'alta', local: 'Cozinha · freezer 2', solicitante: { nome: 'Gerente Serviço', contato: '31999990000' } });
    expect(form.getAll('fotos')).toHaveLength(1);

    /* Entregue: não volta para a fila e quem pediu já não cancela. */
    chamadas.length = 0;
    await despacharServicos(new Date(t0.getTime() + 600_000));
    expect(chamadas).toHaveLength(0);
    expect(await cancelarPedido(ger(), id, 'Não preciso mais')).toMatchObject({ ok: false, status: 409 });
  });

  it('422 (unidade sem de-para) para em "Erro no envio"; o Administrador corrige e manda tentar de novo', async () => {
    const id = await novo();
    destino(() => ({ status: 422, corpo: { erro: 'Unidade "U Serviços" não encontrada.' } }));
    await despacharServicos();
    expect(await ler(id)).toMatchObject({ situacao: 'ERRO_NO_ENVIO', envioSituacao: 'ERRO', envioMotivo: 'Unidade "U Serviços" não encontrada.' });
    expect(await tentarDeNovo(ger(), id)).toMatchObject({ ok: false, status: 403 });
    expect(await tentarDeNovo(adm(), id)).toMatchObject({ ok: true });
    expect(await ler(id)).toMatchObject({ situacao: 'ENVIANDO', envioSituacao: 'NA_FILA', envioTentativas: 0 });
    /* Ainda no SGO: quem pediu pode cancelar, com motivo. */
    expect(await cancelarPedido(ger(), id, '')).toMatchObject({ ok: false, status: 400 });
    expect(await cancelarPedido(outro(), id, 'Não é meu')).toMatchObject({ ok: false, status: 403 });
    expect(await cancelarPedido(ger(), id, 'Resolvido aqui mesmo')).toMatchObject({ ok: true });
    expect(await ler(id)).toMatchObject({ situacao: 'CANCELADO_NO_SGO' });
    destino(() => ({ status: 201, corpo: {} }));
    await despacharServicos();
    expect(chamadas).toHaveLength(0); // cancelado não é enviado
  });
});

describe('andamento e avaliação', () => {
  it('o destino conclui → o pedido pede avaliação e quem pediu é avisado; nota baixa reabre; nota boa encerra', async () => {
    const id = await novo();
    destino(() => ({ status: 201, corpo: { numero: 'CH-2026-00002', situacao: 'RECEBIDO' } }));
    await despacharServicos();
    const n = (await ler(id)).number;

    const item = (over: Record<string, unknown>) => ({ idExterno: idExterno(n), numero: 'CH-2026-00002', os: 'OS-9', situacao: 'AGUARDANDO_AVALIACAO', tecnico: 'Lucas Almeida', iniciadoEm: new Date(Date.now() - 3_600_000).toISOString(), executadoEm: new Date().toISOString(), servicoExecutado: 'Trocado o termostato.', nota: null, comentario: null, motivoCancelamento: null, atualizadoEm: new Date().toISOString(), ...over });
    destino((c) => (c.url.includes('/chamados?desde=') ? { status: 200, corpo: { ok: true, pedidos: [item({}), { idExterno: '4521', situacao: 'RECEBIDO' }] } } : { status: 404, corpo: {} }));
    await sincronizarServicos();
    expect(await ler(id)).toMatchObject({ situacao: 'AGUARDANDO_AVALIACAO', tecnico: 'Lucas Almeida', os: 'OS-9', servicoExecutado: 'Trocado o termostato.' });
    expect(await prisma.notification.count({ where: { userId: gerId, title: { contains: 'avalie' } } })).toBeGreaterThanOrEqual(1);

    expect(await avaliarPedido(outro(), id, { nota: 5 })).toMatchObject({ ok: false, status: 403 });
    expect(await avaliarPedido(ger(), id, { nota: 2 })).toMatchObject({ ok: false, status: 400 });
    expect(await avaliarPedido(ger(), id, { nota: 2, comentario: 'Voltou a parar no mesmo dia.' })).toMatchObject({ ok: true });
    expect(await avaliarPedido(ger(), id, { nota: 5 })).toMatchObject({ ok: false, status: 409 }); // já enviada

    destino((c) => (c.url.endsWith(`/chamados/${idExterno(n)}/avaliacao`) ? { status: 200, corpo: { ok: true, situacao: 'REABERTO' } } : { status: 404, corpo: {} }));
    await despacharServicos();
    expect(JSON.parse(String(chamadas[0].init.body))).toEqual({ nota: 2, comentario: 'Voltou a parar no mesmo dia.' });
    expect(await ler(id)).toMatchObject({ situacao: 'RECEBIDO', ciclo: 2, servicoExecutado: null, executadoEm: null, avaliacaoSituacao: null, nota: null });

    /* Segundo ciclo: conclui de novo e a nota 5 encerra. */
    destino(() => ({ status: 200, corpo: { pedidos: [item({ atualizadoEm: new Date(Date.now() + 1000).toISOString() })] } }));
    await sincronizarServicos();
    expect(await avaliarPedido(ger(), id, { nota: 5 })).toMatchObject({ ok: true });
    destino(() => ({ status: 200, corpo: { ok: true, situacao: 'ENCERRADO' } }));
    await despacharServicos();
    expect(await ler(id)).toMatchObject({ situacao: 'ENCERRADO', nota: 5, avaliacaoSituacao: 'ENVIADO' });
  });
});

describe('alcance e destino desligado', () => {
  it('"meus" traz só os que abri; outra unidade não vê nem pelo id', async () => {
    const id = await novo();
    expect((await listarPedidos(ger(), { meus: true })).some((p) => p.id === id)).toBe(true);
    expect((await listarPedidos(outro(), { meus: true })).some((p) => p.id === id)).toBe(false);
    expect((await listarPedidos(outro(), { meus: false })).some((p) => p.id === id)).toBe(true);
    expect((await listarPedidos(deFora(), { meus: false })).some((p) => p.id === id)).toBe(false);
    expect(await getPedido(deFora(), id)).toBeNull();
    expect(await cancelarPedido(deFora(), id, 'Tentativa de fora')).toMatchObject({ ok: false, status: 404 });
  });

  it('destino desligado depois de o pedido nascer: espera sem se perder e sai sozinho quando religa', async () => {
    const id = await novo();
    expect(await ligar(false)).toMatchObject({ ok: true });
    destino(() => ({ status: 201, corpo: {} }));
    await despacharServicos();
    expect(chamadas).toHaveLength(0);
    expect(await ler(id)).toMatchObject({ situacao: 'AGUARDANDO_DESTINO', envioSituacao: 'NA_FILA', envioTentativas: 0 });
    expect(await ligar(true)).toMatchObject({ ok: true });
    expect(await ler(id)).toMatchObject({ situacao: 'ENVIANDO' });
    destino(() => ({ status: 200, corpo: { criado: false, numero: 'CH-2026-00003', situacao: 'RECEBIDO' } }));
    await despacharServicos();
    expect(await ler(id)).toMatchObject({ situacao: 'RECEBIDO', numeroDestino: 'CH-2026-00003' });
  });
});
