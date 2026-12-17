import 'dotenv/config';
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';

/* A integração é ligada SÓ neste arquivo, por simulação do módulo de config:
   nada é gravado em `app_settings` (chave global do banco de dev) e nenhum
   token de verdade entra no teste. */
const ligada = { valor: true };
vi.mock('@/lib/zapsign/config', async (orig) => {
  const real = await orig<typeof import('@/lib/zapsign/config')>();
  const { MODELO_SUGERIDO } = await import('@/lib/termos-escala/regras');
  return { ...real, zapsignToken: async () => 'token-sintetico-de-teste-000', modeloDoTermo: async () => MODELO_SUGERIDO, integracaoLigada: async () => ligada.valor, zapsignUrl: () => 'https://zapsign.teste/api/v1' };
});

import { prisma } from '@/lib/db/prisma';
import { solicitarMudancaDeEscala, verificarTermo, cancelarTermo, getTermo, listarTermos, historicoDoColaborador, termosPendentesPorColaborador } from '@/lib/termos-escala/termos';
import type { SessionUser } from '@/lib/auth/session';

/**
 * TERMO DE MUDANÇA DE HORÁRIO — o fluxo inteiro, com o ZapSign simulado.
 *
 * A regra que tudo protege: mudar a escala de quem JÁ tem escala NÃO muda nada
 * na hora; a escala nova só entra quando colaborador e gestor assinam.
 */
const sfx = `${process.pid.toString(36)}${Date.now().toString(36).slice(-4)}`;
let unidade: string; let outraUnidade: string; let colab: string; let gerenteId: string; let adminId: string;
let t6x1: string; let t5x2: string;

const gerente = (): SessionUser => ({ id: gerenteId, name: 'Gestor Teste', role: 'MANAGER', unitIds: [unidade], seesAllUnits: false, needsTerms: false });
const admin = (): SessionUser => ({ id: adminId, name: 'Admin Teste', role: 'ADMIN', unitIds: [], seesAllUnits: true, needsTerms: false });
const deFora = (): SessionUser => ({ id: gerenteId, name: 'Outro', role: 'MANAGER', unitIds: [outraUnidade], seesAllUnits: false, needsTerms: false });

/** O "ZapSign": guarda o documento criado e responde ao detalhe com a situação que o teste mandar. */
const zap = { criados: [] as Record<string, unknown>[], situacao: ['new', 'new'] as string[], docStatus: 'pending', recusas: 0, falharCriacao: false };
function instalarZapsign() {
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    const u = String(url);
    const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });
    const signers = () => [0, 1].map((i) => ({ token: `sig-${i}`, sign_url: `https://app.zapsign.teste/verificar/sig-${i}`, status: zap.situacao[i], name: i === 0 ? 'Colab' : 'Gestor', signed_at: zap.situacao[i] === 'signed' ? '2026-12-18T12:00:00Z' : null }));
    if (u.endsWith('/docs/') && init?.method === 'POST') {
      if (zap.falharCriacao) return json({ detail: 'token inválido' }, 401);
      zap.criados.push(JSON.parse(String(init.body)));
      return json({ token: `doc-${sfx}-${zap.criados.length}`, status: 'pending', signed_file: null, signers: signers() });
    }
    if (u.includes('/docs/doc-')) return json({ token: 'x', status: zap.docStatus, signed_file: null, rejected_reason: zap.docStatus === 'recusado' ? 'Não concordo' : null, signers: signers() });
    if (u.endsWith('/refuse/')) { zap.recusas++; return json({ message: 'ok' }); }
    return json({}, 404);
  }));
}

const pedido = (templateId: string, over: Record<string, unknown> = {}) => ({
  collaboratorId: colab, unitId: unidade, templateId, startDate: '2026-12-20', offMode: 'FIXED_WEEKLY' as const, weeklyOffDay: 4,
  startTime: '14:00', breakTime: '18:00', endTime: '22:00', ...over,
});
const vigentes = () => prisma.employeeSchedule.findMany({ where: { collaboratorId: colab, unitId: unidade }, orderBy: { startDate: 'asc' } });

beforeAll(async () => {
  unidade = (await prisma.unit.create({ data: { code: `TE-${sfx}`, name: `Termo Unidade ${sfx}`, cnpj: '11222333000181' } })).id;
  outraUnidade = (await prisma.unit.create({ data: { code: `TF-${sfx}`, name: `Termo Outra ${sfx}` } })).id;
  colab = (await prisma.collaborator.create({ data: { name: `Colab Termo ${sfx}`, jobTitle: 'Cozinheiro', cpf: '52998224725', units: { create: { unitId: unidade } } } })).id;
  gerenteId = (await prisma.user.create({ data: { name: 'Gestor Teste', email: `te-g-${sfx}@t.local`, role: 'MANAGER', passwordHash: 'x' } })).id;
  adminId = (await prisma.user.create({ data: { name: 'Admin Teste', email: `te-a-${sfx}@t.local`, role: 'ADMIN', passwordHash: 'x' } })).id;
  t6x1 = (await prisma.scheduleTemplate.create({ data: { name: `6x1 termo ${sfx}`, workDays: 6, offDays: 1 } })).id;
  t5x2 = (await prisma.scheduleTemplate.create({ data: { name: `5x2 termo ${sfx}`, workDays: 5, offDays: 2 } })).id;
});

beforeEach(async () => {
  await prisma.scheduleTerm.deleteMany({ where: { unitId: unidade } });
  await prisma.employeeSchedule.deleteMany({ where: { collaboratorId: colab } });
  Object.assign(zap, { criados: [], situacao: ['new', 'new'], docStatus: 'pending', recusas: 0, falharCriacao: false });
  ligada.valor = true;
  instalarZapsign();
});

afterAll(async () => {
  vi.unstubAllGlobals();
  await prisma.scheduleTerm.deleteMany({ where: { unitId: unidade } });
  await prisma.notification.deleteMany({ where: { userId: { in: [gerenteId, adminId] } } });
  await prisma.auditLog.deleteMany({ where: { unitId: unidade } });
  await prisma.collaborator.delete({ where: { id: colab } }).catch(() => {});
  await prisma.scheduleTemplate.deleteMany({ where: { id: { in: [t6x1, t5x2] } } });
  await prisma.unit.deleteMany({ where: { id: { in: [unidade, outraUnidade] } } });
  await prisma.user.deleteMany({ where: { id: { in: [gerenteId, adminId] } } });
  await prisma.$disconnect();
});

/** Deixa a pessoa com a 6x1 já valendo (primeiro cadastro: entra direto). */
async function comEscala() {
  const r = await solicitarMudancaDeEscala(gerente(), pedido(t6x1, { startDate: '2026-11-01' }));
  expect(r.ok && r.aplicado).toBe(true);
}

describe('Quando NÃO há termo', () => {
  it('o primeiro cadastro da pessoa entra direto, sem chamar o ZapSign', async () => {
    await comEscala();
    expect(zap.criados).toHaveLength(0);
    expect(await vigentes()).toHaveLength(1);
  });

  it('com a integração desligada, a mudança aplica na hora, como sempre foi', async () => {
    await comEscala();
    ligada.valor = false;
    const r = await solicitarMudancaDeEscala(gerente(), pedido(t5x2));
    expect(r.ok && r.aplicado).toBe(true);
    expect(await vigentes()).toHaveLength(2);
    expect(zap.criados).toHaveLength(0);
  });

  it('mudança que não altera nada do que o termo descreve (só o turno do Mapa) aplica direto', async () => {
    await comEscala();
    const r = await solicitarMudancaDeEscala(gerente(), pedido(t6x1, { startDate: '2026-11-01', shiftId: null }));
    expect(r.ok && r.aplicado).toBe(true);
    expect(zap.criados).toHaveLength(0);
  });

  it('o Administrador pode aplicar sem termo — e isso fica na Auditoria; o gerente não pode', async () => {
    await comEscala();
    const g = await solicitarMudancaDeEscala(gerente(), pedido(t5x2), { semTermo: true });
    expect(g.ok && !g.aplicado).toBe(true); // o pedido do gerente virou termo mesmo assim
    await prisma.scheduleTerm.deleteMany({ where: { unitId: unidade } });
    const a = await solicitarMudancaDeEscala(admin(), pedido(t5x2), { semTermo: true });
    expect(a.ok && a.aplicado).toBe(true);
    expect(await prisma.auditLog.count({ where: { unitId: unidade, action: 'SCHEDULE_TERM_WAIVED' } })).toBe(1);
  });
});

describe('A mudança de quem já tem escala vira termo', () => {
  it('gera o documento com os dois signatários e NÃO mexe na escala', async () => {
    await comEscala();
    const r = await solicitarMudancaDeEscala(gerente(), pedido(t5x2));
    expect(r.ok && !r.aplicado).toBe(true);
    expect(await vigentes()).toHaveLength(1); // a 6x1 segue sozinha e aberta
    expect((await vigentes())[0].endDate).toBeNull();

    const corpo = zap.criados[0] as { signers: { name: string; send_automatic_email: boolean }[]; base64_pdf: string; date_limit_to_sign: string };
    expect(corpo.signers.map((s) => s.name)).toEqual([`Colab Termo ${sfx}`, 'Gestor Teste']);
    expect(corpo.signers.every((s) => s.send_automatic_email === false)).toBe(true);
    const pdf = Buffer.from(corpo.base64_pdf, 'base64').toString('latin1');
    expect(pdf.startsWith('%PDF-1.4')).toBe(true);
    expect(pdf).toContain('escala 5x2');
    expect(pdf).toContain('529.982.247-25'); // o CPF vai no documento, não na tela

    if (!r.ok || r.aplicado) throw new Error('esperava termo');
    const t = (await getTermo(gerente(), r.termo.id))!;
    expect(t.status).toBe('AGUARDANDO');
    expect(t.textoDe).toContain('escala 6x1');
    expect(t.textoPara).toContain('escala 5x2');
    expect(t.signers.map((s) => s.papel)).toEqual(['COLABORADOR', 'GESTOR']);
    expect(t.signers.every((s) => s.signUrl.startsWith('https://') && s.token === '')).toBe(true); // o token do signatário não sai do servidor
  });

  it('segundo pedido com um termo pendente é recusado, apontando o termo', async () => {
    await comEscala();
    await solicitarMudancaDeEscala(gerente(), pedido(t5x2));
    const r = await solicitarMudancaDeEscala(gerente(), pedido(t5x2, { weeklyOffDay: 2 }));
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.reason).toBe('PENDENTE');
    expect(r.termoId).toBeTruthy();
    expect(zap.criados).toHaveLength(1);
  });

  it('se o ZapSign recusa (token inválido), nada é gravado e o erro explica', async () => {
    await comEscala();
    zap.falharCriacao = true;
    const r = await solicitarMudancaDeEscala(gerente(), pedido(t5x2));
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.reason).toBe('ZAPSIGN');
    expect(r.message).toContain('token');
    expect(await prisma.scheduleTerm.count({ where: { unitId: unidade } })).toBe(0);
    expect(await vigentes()).toHaveLength(1);
  });

  it('pedido inválido é barrado pela conferência de sempre, antes de qualquer termo', async () => {
    await comEscala();
    const r = await solicitarMudancaDeEscala(gerente(), pedido(t5x2, { startTime: '25:99' }));
    expect(r.ok).toBe(false);
    expect(zap.criados).toHaveLength(0);
    const f = await solicitarMudancaDeEscala(deFora(), pedido(t5x2));
    expect(f.ok === false && f.reason).toBe('FORBIDDEN');
  });
});

describe('A verificação: assinou, recusou, venceu', () => {
  async function termoPendente() {
    await comEscala();
    const r = await solicitarMudancaDeEscala(gerente(), pedido(t5x2));
    if (!r.ok || r.aplicado) throw new Error('esperava termo');
    return r.termo.id;
  }

  it('uma assinatura só NÃO aplica a escala', async () => {
    const id = await termoPendente();
    zap.situacao = ['signed', 'new']; zap.docStatus = 'pending';
    const v = await verificarTermo(id, new Date('2026-12-18T15:00:00Z'));
    expect(v.status).toBe('AGUARDANDO');
    expect(await vigentes()).toHaveLength(1);
    expect((await getTermo(gerente(), id))!.signers[0].status).toBe('ASSINOU');
  });

  it('as DUAS assinaturas aplicam a escala na data pedida e fecham a anterior na véspera', async () => {
    const id = await termoPendente();
    zap.situacao = ['signed', 'signed']; zap.docStatus = 'signed';
    const v = await verificarTermo(id, new Date('2026-12-18T15:00:00Z'));
    expect(v).toMatchObject({ status: 'ASSINADO', mudou: true });
    const vs = await vigentes();
    expect(vs).toHaveLength(2);
    expect(vs[0].endDate?.toISOString().slice(0, 10)).toBe('2026-12-19');
    expect(vs[1].startDate.toISOString().slice(0, 10)).toBe('2026-12-20');
    expect(vs[1].scheduleType).toBe('FIVE_TWO');
    const t = (await getTermo(gerente(), id))!;
    expect(t.appliedFrom).toBe('2026-12-20');
    expect(t.signers.every((s) => s.signUrl === '')).toBe(true); // assinado: os links saem da tela
    /* Verificar de novo não aplica duas vezes. */
    expect((await verificarTermo(id)).mudou).toBe(false);
    expect(await vigentes()).toHaveLength(2);
  });

  it('assinado DEPOIS da data pedida: vale do dia da assinatura, nunca para trás', async () => {
    const id = await termoPendente();
    zap.situacao = ['signed', 'signed'];
    await verificarTermo(id, new Date('2026-12-23T15:00:00Z'));
    const vs = await vigentes();
    expect(vs[1].startDate.toISOString().slice(0, 10)).toBe('2026-12-23');
    expect((await getTermo(gerente(), id))!.appliedFrom).toBe('2026-12-23');
  });

  it('recusa: o termo fecha como recusado e a escala não muda', async () => {
    const id = await termoPendente();
    zap.docStatus = 'recusado';
    const v = await verificarTermo(id, new Date('2026-12-18T15:00:00Z'));
    expect(v.status).toBe('RECUSADO');
    expect(await vigentes()).toHaveLength(1);
    expect((await getTermo(gerente(), id))!.motivo).toContain('Não concordo');
  });

  it('prazo vencido: fecha como vencido, cancela no ZapSign e a escala não muda', async () => {
    const id = await termoPendente();
    const limite = (await prisma.scheduleTerm.findUnique({ where: { id } }))!.limite;
    const depois = new Date(`${limite}T15:00:00Z`); depois.setUTCDate(depois.getUTCDate() + 1);
    const v = await verificarTermo(id, depois);
    expect(v.status).toBe('EXPIRADO');
    expect(zap.recusas).toBe(1);
    expect(await vigentes()).toHaveLength(1);
  });
});

describe('Cancelar, escopo e histórico', () => {
  it('cancelar exige motivo, cancela no ZapSign e libera um novo pedido', async () => {
    await comEscala();
    const r = await solicitarMudancaDeEscala(gerente(), pedido(t5x2));
    if (!r.ok || r.aplicado) throw new Error('esperava termo');
    expect((await cancelarTermo(gerente(), r.termo.id, '')).ok).toBe(false);
    expect((await cancelarTermo(gerente(), r.termo.id, 'Horário combinado errado')).ok).toBe(true);
    expect(zap.recusas).toBe(1);
    const de_novo = await cancelarTermo(gerente(), r.termo.id, 'Horário combinado errado');
    expect(de_novo.ok === false && de_novo.reason).toBe('ESTADO');
    const outro = await solicitarMudancaDeEscala(gerente(), pedido(t5x2));
    expect(outro.ok && !outro.aplicado).toBe(true);
  });

  it('gerente de OUTRA unidade não vê, não lista e não cancela', async () => {
    await comEscala();
    const r = await solicitarMudancaDeEscala(gerente(), pedido(t5x2));
    if (!r.ok || r.aplicado) throw new Error('esperava termo');
    expect(await getTermo(deFora(), r.termo.id)).toBeNull();
    expect((await listarTermos(deFora())).some((t) => t.id === r.termo.id)).toBe(false);
    expect((await listarTermos(deFora(), { unitIds: [unidade] })).length).toBe(0); // filtro da URL não fura o escopo
    expect((await cancelarTermo(deFora(), r.termo.id, 'tentativa de fora')).ok).toBe(false);
    expect(await historicoDoColaborador(deFora(), colab)).toBeNull();
  });

  it('a lista de Pessoas sabe quem tem termo pendente; o histórico traz vigências e termos', async () => {
    await comEscala();
    const r = await solicitarMudancaDeEscala(gerente(), pedido(t5x2));
    if (!r.ok || r.aplicado) throw new Error('esperava termo');
    expect((await termosPendentesPorColaborador(gerente()))[colab]?.id).toBe(r.termo.id);
    const h = (await historicoDoColaborador(gerente(), colab))!;
    expect(h.vigencias).toHaveLength(1);
    expect(h.termos.map((t) => t.status)).toEqual(['AGUARDANDO']);
  });
});
