import { randomUUID } from 'node:crypto';
import { mkdir, writeFile, stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { Readable } from 'node:stream';
import path from 'node:path';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db/prisma';
import { audit } from '@/lib/audit';
import { canAccessUnit, unitScopeWhere } from '@/lib/scope/unit-scope';
import { notifyAdmins, notifyUsers } from '@/lib/notifications';
import { salvarEscalaDoColaborador, type EscalaInput, type EscalaResult } from '@/lib/schedule/employee';
import { hojeNaOperacao } from '@/lib/controle-gerentes-dados';
import type { SessionUser } from '@/lib/auth/session';
import { integracaoLigada, modeloDoTermo } from '@/lib/zapsign/config';
import { baixarArquivo, criarDocumento, detalharDocumento, recusarDocumento, ZapsignErro } from '@/lib/zapsign/client';
import { gerarPdfDoTermo } from './termo-pdf';
import {
  cnpjFormatado, cpfFormatado, dataBR, dataDeAplicacao, descreverEscala, limiteParaAssinar, PODE_CANCELAR, PODE_DISPENSAR_TERMO,
  prazoVencido, precisaDeTermo, preencherModelo, ROTULO_DO_PAPEL, situacaoDoDocumento, situacaoDoSignatario,
  type EscalaDescrita, type Signatario, type StatusDoTermo,
} from './regras';

/**
 * TERMO DE MUDANÇA DE HORÁRIO/ESCALA — servidor (v1.253.0).
 *
 * `solicitarMudancaDeEscala` é a porta ÚNICA de quem grava a escala do
 * colaborador pela tela: decide se a mudança aplica na hora (como sempre foi)
 * ou vira um termo no ZapSign. `verificarTermos` roda de tempos em tempos e
 * aplica a escala quando todos assinaram.
 */
type Ctx = { ip?: string | null; userAgent?: string | null };

export type ResultadoDaMudanca =
  | { ok: true; aplicado: true; id: string; substituiu: boolean }
  | { ok: true; aplicado: false; termo: { id: string; number: number } }
  | { ok: false; reason: 'FORBIDDEN' | 'INVALID' | 'PENDENTE' | 'ZAPSIGN'; message?: string; termoId?: string };

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** A vigência em aberto da pessoa na unidade, na forma que o texto do termo lê. */
async function escalaVigente(collaboratorId: string, unitId: string): Promise<EscalaDescrita | null> {
  const v = await prisma.employeeSchedule.findFirst({
    where: { collaboratorId, unitId, active: true, endDate: null },
    orderBy: { startDate: 'desc' },
    include: { template: { select: { name: true, workDays: true, offDays: true } } },
  });
  if (!v) return null;
  const ciclo = v.template
    ? { workDays: v.template.workDays, offDays: v.template.offDays }
    : v.scheduleType === 'SIX_ONE' ? { workDays: 6, offDays: 1 }
      : v.scheduleType === 'FIVE_TWO' ? { workDays: 5, offDays: 2 }
        : v.scheduleType === 'CUSTOM' && v.customMask ? { workDays: (v.customMask.match(/T/g) ?? []).length, offDays: (v.customMask.match(/F/g) ?? []).length }
          : { workDays: 1, offDays: 1 }; // 12x36: um dia sim, um não
  return {
    tipoNome: v.template?.name ?? null, ...ciclo,
    offMode: v.offMode, weeklyOffDay: v.weeklyOffDay, sundayOfMonth: v.sundayOfMonth,
    sundayRefDate: v.sundayRefDate ? iso(v.sundayRefDate) : null, rotationMask: v.rotationMask,
    anchorDate: iso(v.anchorDate), startTime: v.startTime, breakTime: v.breakTime, endTime: v.endTime,
  };
}

async function escalaPedida(input: EscalaInput): Promise<EscalaDescrita | null> {
  const t = await prisma.scheduleTemplate.findUnique({ where: { id: input.templateId }, select: { name: true, workDays: true, offDays: true } });
  if (!t) return null;
  const semanal = t.workDays + t.offDays === 7;
  return {
    tipoNome: t.name, workDays: t.workDays, offDays: t.offDays,
    offMode: semanal ? (input.offMode ?? 'FIXED_WEEKLY') : 'CYCLE_ONLY',
    weeklyOffDay: semanal ? Number(input.weeklyOffDay ?? 0) : null,
    sundayOfMonth: semanal && input.offMode === 'FIXED_PLUS_SUNDAY' ? Number(input.sundayOfMonth ?? 1) : null,
    ...(semanal && input.offMode === 'FIXED_PLUS_SUNDAY_ROTATION'
      ? { sundayRefDate: input.sundayRefDate ?? null, rotationMask: input.rotationMask ?? null }
      : {}),
    anchorDate: semanal ? null : input.anchorDate ?? null,
    startTime: input.startTime || null, breakTime: input.breakTime || null, endTime: input.endTime || null,
  };
}

/** Só os campos do pedido que o servidor conhece — nada do corpo passa adiante sem nome. */
function limparPedido(b: EscalaInput): EscalaInput {
  return {
    collaboratorId: String(b.collaboratorId ?? ''), unitId: String(b.unitId ?? ''), templateId: String(b.templateId ?? ''),
    startDate: String(b.startDate ?? ''), offMode: b.offMode, weeklyOffDay: b.weeklyOffDay ?? null,
    sundayOfMonth: b.sundayOfMonth ?? null, sundayRefDate: b.sundayRefDate ?? null, rotationMask: b.rotationMask ?? null, anchorDate: b.anchorDate ?? null, shiftId: b.shiftId ?? null,
    startTime: b.startTime ?? null, breakTime: b.breakTime ?? null, endTime: b.endTime ?? null,
  };
}

export async function solicitarMudancaDeEscala(
  user: SessionUser,
  bruto: EscalaInput,
  opts: { semTermo?: boolean } = {},
  ctx: Ctx = {},
): Promise<ResultadoDaMudanca> {
  const input = limparPedido(bruto);
  /* A conferência é a MESMA de sempre (permissão, tipo, folga, horários) — sem gravar. */
  const ensaio = await salvarEscalaDoColaborador(user, input, ctx, { simular: true });
  if (!ensaio.ok) return ensaio;

  const [ligada, atual, nova] = await Promise.all([integracaoLigada(), escalaVigente(input.collaboratorId, input.unitId), escalaPedida(input)]);
  const textoDe = atual ? descreverEscala(atual) : '';
  const textoPara = nova ? descreverEscala(nova) : '';
  const dispensado = Boolean(opts.semTermo) && PODE_DISPENSAR_TERMO.includes(user.role);

  if (!precisaDeTermo({ integracaoLigada: ligada, temEscalaVigente: Boolean(atual), textoDe, textoPara, dispensado })) {
    const r: EscalaResult = await salvarEscalaDoColaborador(user, input, ctx);
    if (!r.ok) return r;
    if (dispensado && ligada && atual) {
      await audit({ userId: user.id, unitId: input.unitId, action: 'SCHEDULE_TERM_WAIVED', module: 'SCHEDULE', entity: 'employee_schedule', entityId: r.id, metadata: { de: textoDe, para: textoPara }, ...ctx });
    }
    return { ok: true, aplicado: true, id: r.id, substituiu: r.substituiu };
  }

  const pendente = await prisma.scheduleTerm.findFirst({ where: { collaboratorId: input.collaboratorId, unitId: input.unitId, status: 'AGUARDANDO' }, select: { id: true, number: true } });
  if (pendente) {
    return { ok: false, reason: 'PENDENTE', termoId: pendente.id, message: `Já existe o termo nº ${pendente.number} aguardando assinatura para este colaborador. Acompanhe ou cancele esse termo antes de pedir outra mudança.` };
  }

  const [colab, unidade, modelo] = await Promise.all([
    prisma.collaborator.findUnique({ where: { id: input.collaboratorId }, select: { name: true, cpf: true, jobTitle: true } }),
    prisma.unit.findUnique({ where: { id: input.unitId }, select: { name: true, cnpj: true, rhUnitName: true } }),
    modeloDoTermo(),
  ]);
  if (!colab || !unidade) return { ok: false, reason: 'INVALID', message: 'Colaborador ou unidade não encontrados.' };

  const hoje = hojeNaOperacao();
  const limite = limiteParaAssinar(hoje);
  const id = randomUUID();
  const texto = preencherModelo(modelo, {
    NOME: colab.name, CPF: cpfFormatado(colab.cpf), FUNCAO: colab.jobTitle ?? '',
    EMPRESA: unidade.rhUnitName || unidade.name, CNPJ: cnpjFormatado(unidade.cnpj), UNIDADE: unidade.name,
    HORARIO_ATUAL: textoDe, HORARIO_NOVO: textoPara, A_PARTIR_DE: dataBR(input.startDate), DATA: dataBR(hoje),
  });
  const pdf = gerarPdfDoTermo({
    texto,
    assinaturas: [
      { nome: colab.name, papel: ROTULO_DO_PAPEL.COLABORADOR },
      { nome: user.name, papel: `${ROTULO_DO_PAPEL.GESTOR} — ${unidade.name}` },
    ],
    rodape: `SGO Beija Flor · termo de horário ${id.slice(0, 8)}`,
  });

  let doc;
  try {
    doc = await criarDocumento({
      nome: `Termo de horário — ${colab.name} — ${dataBR(input.startDate)}`,
      pdfBase64: Buffer.from(pdf).toString('base64'),
      externalId: `sgo-rest-termo-${id}`,
      limite,
      signatarios: [
        { nome: colab.name, externalId: 'COLABORADOR' },
        { nome: user.name, externalId: 'GESTOR' },
      ],
    });
  } catch (e) {
    return { ok: false, reason: 'ZAPSIGN', message: e instanceof ZapsignErro ? e.message : 'Falha ao gerar o termo no ZapSign.' };
  }

  /* A ordem dos signatários na resposta é a do pedido: [colaborador, gestor]. */
  const signers: Signatario[] = doc.signers.map((s, i) => ({
    papel: i === 0 ? 'COLABORADOR' : 'GESTOR', nome: s.name, token: s.token, signUrl: s.sign_url,
    status: situacaoDoSignatario(s.status, s.signed_at), signedAt: s.signed_at,
  }));

  const termo = await prisma.scheduleTerm.create({
    data: {
      id, unitId: input.unitId, unitName: unidade.name, collaboratorId: input.collaboratorId, collaboratorName: colab.name,
      input: input as unknown as Prisma.InputJsonValue, textoDe, textoPara, valeDe: input.startDate, limite,
      zapDocToken: doc.token, signers: signers as unknown as Prisma.InputJsonValue,
      requestedById: user.id, requestedByName: user.name,
    },
    select: { id: true, number: true },
  });

  await audit({ userId: user.id, unitId: input.unitId, action: 'SCHEDULE_TERM_CREATE', module: 'SCHEDULE', entity: 'schedule_term', entityId: termo.id, metadata: { numero: termo.number, de: textoDe, para: textoPara, valeDe: input.startDate }, ...ctx });
  await notifyAdmins({
    title: `Mudança de horário aguardando assinatura — ${colab.name}`,
    body: `${unidade.name}: de "${textoDe}" para "${textoPara}", a partir de ${dataBR(input.startDate)}. Termo nº ${termo.number} gerado no ZapSign por ${user.name}.`,
    link: `/modulos/pessoas/termos/${termo.id}`, module: 'PEOPLE',
  });
  return { ok: true, aplicado: false, termo };
}

/* ───────── Leitura ───────── */

export interface TermoNaTela {
  id: string; number: number; unitId: string; unitName: string; collaboratorId: string; collaboratorName: string;
  status: StatusDoTermo; textoDe: string; textoPara: string; valeDe: string; limite: string; appliedFrom: string | null;
  signers: Signatario[]; temArquivo: boolean; requestedById: string; requestedByName: string; motivo: string | null;
  createdAt: string; signedAt: string | null; checkedAt: string | null;
}

type Linha = Awaited<ReturnType<typeof prisma.scheduleTerm.findMany>>[number];
function paraATela(t: Linha, comLinks: boolean): TermoNaTela {
  const signers = (Array.isArray(t.signers) ? (t.signers as unknown as Signatario[]) : []).map((s) => ({ ...s, signUrl: comLinks && t.status === 'AGUARDANDO' ? s.signUrl : '', token: '' }));
  return {
    id: t.id, number: t.number, unitId: t.unitId, unitName: t.unitName, collaboratorId: t.collaboratorId, collaboratorName: t.collaboratorName,
    status: t.status, textoDe: t.textoDe, textoPara: t.textoPara, valeDe: t.valeDe, limite: t.limite, appliedFrom: t.appliedFrom,
    signers, temArquivo: Boolean(t.signedFilePath), requestedById: t.requestedById, requestedByName: t.requestedByName, motivo: t.motivo,
    createdAt: t.createdAt.toISOString(), signedAt: t.signedAt?.toISOString() ?? null, checkedAt: t.checkedAt?.toISOString() ?? null,
  };
}

export async function listarTermos(user: SessionUser, f: { unitIds?: string[]; status?: StatusDoTermo; collaboratorId?: string } = {}): Promise<TermoNaTela[]> {
  const linhas = await prisma.scheduleTerm.findMany({
    where: {
      AND: [unitScopeWhere(user, 'unitId'), f.unitIds?.length ? { unitId: { in: f.unitIds } } : {}],
      ...(f.status ? { status: f.status } : {}),
      ...(f.collaboratorId ? { collaboratorId: f.collaboratorId } : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: 300,
  });
  return linhas.map((t) => paraATela(t, false));
}

export async function getTermo(user: SessionUser, id: string): Promise<TermoNaTela | null> {
  const t = await prisma.scheduleTerm.findUnique({ where: { id } });
  if (!t || !canAccessUnit(user, t.unitId)) return null;
  return paraATela(t, true);
}

/** Quantos termos aguardam assinatura, por colaborador (para a lista de Pessoas). */
export async function termosPendentesPorColaborador(user: SessionUser, unitIds?: string[]): Promise<Record<string, { id: string; number: number }>> {
  const linhas = await prisma.scheduleTerm.findMany({
    where: { status: 'AGUARDANDO', AND: [unitScopeWhere(user, 'unitId'), unitIds?.length ? { unitId: { in: unitIds } } : {}] },
    select: { id: true, number: true, collaboratorId: true },
    orderBy: { createdAt: 'desc' },
  });
  const out: Record<string, { id: string; number: number }> = {};
  for (const l of linhas) if (!out[l.collaboratorId]) out[l.collaboratorId] = { id: l.id, number: l.number };
  return out;
}

export interface VigenciaNaTela { id: string; unitName: string; tipo: string; folga: string; horario: string | null; de: string; ate: string | null }

/** Histórico de escala do colaborador: as vigências (no alcance) e os termos. */
export async function historicoDoColaborador(user: SessionUser, collaboratorId: string): Promise<{ vigencias: VigenciaNaTela[]; termos: TermoNaTela[] } | null> {
  const colab = await prisma.collaborator.findFirst({ where: { id: collaboratorId, units: { some: unitScopeWhere(user, 'unitId') } }, select: { id: true } });
  if (!colab) return null;
  const { resumoDaFolga } = await import('@/lib/schedule/vigencia');
  const [vig, termos] = await Promise.all([
    prisma.employeeSchedule.findMany({
      where: { collaboratorId, ...unitScopeWhere(user, 'unitId') },
      orderBy: { startDate: 'desc' }, take: 60,
      include: { template: { select: { name: true } }, unit: { select: { name: true } } },
    }),
    listarTermos(user, { collaboratorId }),
  ]);
  return {
    vigencias: vig.map((v) => ({
      id: v.id, unitName: v.unit.name, tipo: v.template?.name ?? 'Escala',
      folga: resumoDaFolga(v.offMode, v.weeklyOffDay, v.sundayOfMonth, { sundayRefDate: v.sundayRefDate, rotationMask: v.rotationMask }),
      horario: v.startTime && v.endTime ? `${v.startTime}–${v.endTime}` : null,
      de: iso(v.startDate), ate: v.endDate ? iso(v.endDate) : null,
    })),
    termos,
  };
}

/* ───────── Arquivo assinado ───────── */

const RAIZ = path.join(process.cwd(), 'uploads');
const seguro = (v: string) => (v ?? '').replace(/[^a-zA-Z0-9_-]/g, '');

async function guardarAssinado(unitId: string, termoId: string, buf: Buffer): Promise<string> {
  const dir = path.join(RAIZ, '_privado', 'termos-escala', seguro(unitId));
  await mkdir(dir, { recursive: true });
  const nome = `termo-${seguro(termoId)}.pdf`;
  await writeFile(path.join(dir, nome), buf);
  return path.posix.join('uploads', '_privado', 'termos-escala', seguro(unitId), nome);
}

/** O PDF assinado em fluxo. Quem chama já passou pela guarda da rota; aqui confere a unidade. */
export async function respostaComTermoAssinado(user: SessionUser, id: string): Promise<Response> {
  const t = await prisma.scheduleTerm.findUnique({ where: { id }, select: { unitId: true, signedFilePath: true, number: true } });
  if (!t || !canAccessUnit(user, t.unitId) || !t.signedFilePath) return new Response('Não encontrado', { status: 404 });
  const segs = t.signedFilePath.split('/').filter((s) => s && s !== 'uploads');
  if (segs.length !== 4 || segs[0] !== '_privado' || segs[1] !== 'termos-escala' || segs.some((s) => s.includes('..'))) return new Response('Não encontrado', { status: 404 });
  const full = path.join(RAIZ, ...segs);
  try {
    const info = await stat(full);
    return new Response(Readable.toWeb(createReadStream(full)) as unknown as ReadableStream, {
      headers: { 'Content-Type': 'application/pdf', 'Content-Length': String(info.size), 'Content-Disposition': `inline; filename="termo-horario-${t.number}.pdf"`, 'Cache-Control': 'private, no-store' },
    });
  } catch { return new Response('Não encontrado', { status: 404 }); }
}

/* ───────── Verificação (assinou? recusou? venceu?) ───────── */

export interface ResultadoDaVerificacao { id: string; status: StatusDoTermo; mudou: boolean; erro?: string }

/** Quem pediu, como sessão: a escala é aplicada em nome de quem a solicitou. */
async function sessaoDeQuemPediu(userId: string, nome: string): Promise<SessionUser> {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  /* A permissão foi conferida no PEDIDO. Aqui a sessão só carrega a autoria; o
     alcance é total porque o gestor pode ter mudado de unidade até a assinatura. */
  return { id: userId, name: nome, role: u?.role ?? 'MANAGER', unitIds: [], seesAllUnits: true, needsTerms: false };
}

export async function verificarTermo(id: string, agora = new Date()): Promise<ResultadoDaVerificacao> {
  const t = await prisma.scheduleTerm.findUnique({ where: { id } });
  if (!t) return { id, status: 'CANCELADO', mudou: false, erro: 'Termo não encontrado.' };
  if (t.status !== 'AGUARDANDO' || !t.zapDocToken) return { id, status: t.status, mudou: false };
  const hoje = hojeNaOperacao(agora);

  let doc;
  try { doc = await detalharDocumento(t.zapDocToken); }
  catch (e) {
    await prisma.scheduleTerm.update({ where: { id }, data: { checkedAt: agora } });
    return { id, status: 'AGUARDANDO', mudou: false, erro: e instanceof ZapsignErro ? e.message : 'Falha ao consultar o ZapSign.' };
  }

  const antigos = Array.isArray(t.signers) ? (t.signers as unknown as Signatario[]) : [];
  const signers: Signatario[] = antigos.map((s) => {
    const d = doc.signers.find((x) => x.token === s.token);
    return d ? { ...s, status: situacaoDoSignatario(d.status, d.signed_at), signedAt: d.signed_at } : s;
  });
  const situacao = situacaoDoDocumento(doc.status, signers);
  const base = { signers: signers as unknown as Prisma.InputJsonValue, checkedAt: agora };

  if (situacao === 'RECUSADO') {
    /* `updateMany` com a situação na condição: duas verificações ao mesmo tempo não decidem duas vezes. */
    const r = await prisma.scheduleTerm.updateMany({ where: { id, status: 'AGUARDANDO' }, data: { ...base, status: 'RECUSADO', motivo: doc.rejected_reason ?? 'Recusado na assinatura.' } });
    if (r.count) {
      await audit({ userId: null, unitId: t.unitId, action: 'SCHEDULE_TERM_REFUSED', module: 'SCHEDULE', entity: 'schedule_term', entityId: id, metadata: { numero: t.number } });
      await notifyUsers([t.requestedById], { title: `Termo de horário recusado — ${t.collaboratorName}`, body: `O termo nº ${t.number} foi recusado. A escala NÃO mudou.`, link: `/modulos/pessoas/termos/${id}`, module: 'PEOPLE', nivel: 'IMPORTANTE' });
    }
    return { id, status: 'RECUSADO', mudou: r.count > 0 };
  }

  if (situacao === 'ASSINADO') {
    const r = await prisma.scheduleTerm.updateMany({ where: { id, status: 'AGUARDANDO' }, data: { ...base, status: 'ASSINADO', signedAt: agora } });
    if (!r.count) return { id, status: 'ASSINADO', mudou: false };
    const aplicarEm = dataDeAplicacao(t.valeDe, hoje);
    const pedido = { ...(t.input as unknown as EscalaInput), startDate: aplicarEm };
    const quem = await sessaoDeQuemPediu(t.requestedById, t.requestedByName);
    const aplicada = await salvarEscalaDoColaborador(quem, pedido);
    let arquivo: string | null = null;
    if (doc.signed_file) {
      const buf = await baixarArquivo(doc.signed_file);
      if (buf) arquivo = await guardarAssinado(t.unitId, id, buf).catch(() => null);
    }
    await prisma.scheduleTerm.update({
      where: { id },
      data: {
        signedFilePath: arquivo, appliedFrom: aplicada.ok ? aplicarEm : null, appliedScheduleId: aplicada.ok ? aplicada.id : null,
        motivo: aplicada.ok ? null : `Assinado, mas a escala não pôde ser aplicada: ${aplicada.message ?? 'confira o cadastro e aplique manualmente.'}`,
      },
    });
    await audit({ userId: null, unitId: t.unitId, action: 'SCHEDULE_TERM_SIGNED', module: 'SCHEDULE', entity: 'schedule_term', entityId: id, metadata: { numero: t.number, aplicadoEm: aplicada.ok ? aplicarEm : null, comArquivo: Boolean(arquivo) } });
    const aviso = {
      title: `Termo de horário assinado — ${t.collaboratorName}`,
      body: aplicada.ok
        ? `${t.unitName}: a escala nova ("${t.textoPara}") vale a partir de ${dataBR(aplicarEm)}. Termo nº ${t.number}.`
        : `${t.unitName}: o termo nº ${t.number} foi assinado, mas a escala NÃO foi aplicada. Abra o termo para ver o motivo.`,
      link: `/modulos/pessoas/termos/${id}`, module: 'PEOPLE', ...(aplicada.ok ? {} : { nivel: 'IMPORTANTE' as const }),
    };
    await notifyUsers([t.requestedById], aviso);
    await notifyAdmins(aviso);
    return { id, status: 'ASSINADO', mudou: true };
  }

  if (prazoVencido(t.limite, hoje)) {
    const r = await prisma.scheduleTerm.updateMany({ where: { id, status: 'AGUARDANDO' }, data: { ...base, status: 'EXPIRADO', motivo: `Ninguém concluiu a assinatura até ${dataBR(t.limite)}.` } });
    if (r.count) {
      await recusarDocumento(t.zapDocToken, 'Prazo de assinatura vencido (SGO).');
      await audit({ userId: null, unitId: t.unitId, action: 'SCHEDULE_TERM_EXPIRED', module: 'SCHEDULE', entity: 'schedule_term', entityId: id, metadata: { numero: t.number } });
      await notifyUsers([t.requestedById], { title: `Termo de horário venceu — ${t.collaboratorName}`, body: `O termo nº ${t.number} não foi assinado no prazo. A escala NÃO mudou; peça a mudança de novo se ainda for o caso.`, link: `/modulos/pessoas/termos/${id}`, module: 'PEOPLE', nivel: 'IMPORTANTE' });
    }
    return { id, status: 'EXPIRADO', mudou: r.count > 0 };
  }

  await prisma.scheduleTerm.update({ where: { id }, data: base });
  return { id, status: 'AGUARDANDO', mudou: false };
}

let rodando = false;
/** Rodada do agendador: confere os termos pendentes, do mais antigo para o mais novo. */
export async function verificarTermos(limite = 40): Promise<{ conferidos: number; mudaram: number }> {
  if (rodando) return { conferidos: 0, mudaram: 0 };
  rodando = true;
  try {
    const pendentes = await prisma.scheduleTerm.findMany({ where: { status: 'AGUARDANDO' }, orderBy: [{ checkedAt: { sort: 'asc', nulls: 'first' } }], take: limite, select: { id: true } });
    let mudaram = 0;
    for (const p of pendentes) { const r = await verificarTermo(p.id).catch(() => null); if (r?.mudou) mudaram++; }
    return { conferidos: pendentes.length, mudaram };
  } finally { rodando = false; }
}

/** "Atualizar situação" pela tela — escopo por unidade. */
export async function atualizarTermo(user: SessionUser, id: string): Promise<ResultadoDaVerificacao | null> {
  const t = await prisma.scheduleTerm.findUnique({ where: { id }, select: { unitId: true } });
  if (!t || !canAccessUnit(user, t.unitId)) return null;
  return verificarTermo(id);
}

export async function cancelarTermo(user: SessionUser, id: string, motivo: string, ctx: Ctx = {}): Promise<{ ok: true } | { ok: false; reason: 'FORBIDDEN' | 'NOT_FOUND' | 'ESTADO' | 'INVALID'; message?: string }> {
  const t = await prisma.scheduleTerm.findUnique({ where: { id } });
  if (!t || !canAccessUnit(user, t.unitId)) return { ok: false, reason: 'NOT_FOUND' };
  if (t.requestedById !== user.id && !PODE_CANCELAR.includes(user.role)) return { ok: false, reason: 'FORBIDDEN' };
  const m = String(motivo ?? '').trim();
  if (m.length < 5) return { ok: false, reason: 'INVALID', message: 'Diga em poucas palavras por que o termo está sendo cancelado.' };
  const r = await prisma.scheduleTerm.updateMany({ where: { id, status: 'AGUARDANDO' }, data: { status: 'CANCELADO', motivo: `${m} (cancelado por ${user.name})` } });
  if (!r.count) return { ok: false, reason: 'ESTADO', message: 'Este termo já não está aguardando assinatura.' };
  if (t.zapDocToken) await recusarDocumento(t.zapDocToken, `Cancelado no SGO: ${m}`);
  await audit({ userId: user.id, unitId: t.unitId, action: 'SCHEDULE_TERM_CANCEL', module: 'SCHEDULE', entity: 'schedule_term', entityId: id, metadata: { numero: t.number, motivo: m }, ...ctx });
  if (t.requestedById !== user.id) await notifyUsers([t.requestedById], { title: `Termo de horário cancelado — ${t.collaboratorName}`, body: `${user.name} cancelou o termo nº ${t.number}. A escala não mudou.`, link: `/modulos/pessoas/termos/${id}`, module: 'PEOPLE' });
  return { ok: true };
}
