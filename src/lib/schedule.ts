import { prisma } from '@/lib/db/prisma';
import { efeitoNaEscala } from '@/lib/certificates/catalogo';
import { canAccessUnit } from '@/lib/scope/unit-scope';
import { audit } from '@/lib/audit';
import type { SessionUser } from '@/lib/auth/session';
import type { ScheduleType, DayStatus, VacationStatus } from '@prisma/client';
import { vigenciaNaData } from './schedule/vigencia';
import { planejadoDoDia } from './schedule/planned';

/**
 * Escala (Fase D) — PLANEJADO (gerado do padrão + ajustes) × REALIZADO (editável).
 * Datas tratadas como dia de calendário em UTC ao meio-dia (evita drift de fuso).
 */

type Ctx = { ip?: string | null; userAgent?: string | null };
export type SchedResult = { ok: true; id?: string } | { ok: false; reason: 'FORBIDDEN' | 'INVALID' | 'NOT_FOUND' };

/* ───────── Rótulos ───────── */
export const TYPE_LABELS: Record<ScheduleType, string> = {
  TWELVE36_ODD: '12x36 — Turno Ímpar',
  TWELVE36_EVEN: '12x36 — Turno Par',
  SIX_ONE: '6x1',
  FIVE_TWO: '5x2',
  CUSTOM: 'Personalizada',
};
export const STATUS_CODE: Record<DayStatus, string> = {
  WORK: 'T', OFF: 'F', FALTA_INJUST: 'FI', FALTA_JUST: 'FJ', ATESTADO: 'A', FERIAS: 'FE', ATRASO: 'AT', AFASTADO: 'AF', LICENCA: 'LI',
};
export const STATUS_LABEL: Record<DayStatus, string> = {
  WORK: 'Trabalho', OFF: 'Folga', FALTA_INJUST: 'Falta injustificada',
  FALTA_JUST: 'Falta justificada', ATESTADO: 'Atestado', FERIAS: 'Férias', ATRASO: 'Atraso', AFASTADO: 'Afastado', LICENCA: 'Licença',
};
export const ABSENCE_TYPES: DayStatus[] = ['FALTA_INJUST', 'FALTA_JUST', 'ATESTADO', 'FERIAS', 'AFASTADO', 'LICENCA'];

/* ───────── Datas (UTC ao meio-dia) ───────── */
export function dayUTC(y: number, m: number, d: number): Date {
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
}
function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}
function diffDays(a: Date, b: Date): number {
  return Math.round((a.getTime() - b.getTime()) / 86_400_000);
}

/* ───────── Geração do PLANEJADO ───────── */
export function plannedStatus(
  pattern: { scheduleType: ScheduleType; anchorDate: Date; customMask: string | null },
  date: Date,
): DayStatus {
  const dom = date.getUTCDate();
  switch (pattern.scheduleType) {
    case 'TWELVE36_ODD':
      return dom % 2 === 1 ? 'WORK' : 'OFF';
    case 'TWELVE36_EVEN':
      return dom % 2 === 0 ? 'WORK' : 'OFF';
    case 'SIX_ONE': {
      const pos = ((diffDays(date, pattern.anchorDate) % 7) + 7) % 7;
      return pos < 6 ? 'WORK' : 'OFF';
    }
    case 'FIVE_TWO': {
      const pos = ((diffDays(date, pattern.anchorDate) % 7) + 7) % 7;
      return pos < 5 ? 'WORK' : 'OFF';
    }
    case 'CUSTOM': {
      const mask = (pattern.customMask || 'T').toUpperCase().replace(/[^TF]/g, '') || 'T';
      const pos = ((diffDays(date, pattern.anchorDate) % mask.length) + mask.length) % mask.length;
      return mask[pos] === 'T' ? 'WORK' : 'OFF';
    }
  }
}

/* ───────── Montagem da grade do mês ───────── */
/** Status de férias que a grade considera concedidos (REQUESTED ainda não é). */
export const FERIAS_QUE_CONTAM: VacationStatus[] = ['CONFIRMED', 'APPROVED', 'CHANGE_REQUESTED'];
/** 'AAAA-MM-DD' da data gravada: a Escala grava ao meio-dia UTC (`dayUTC`) e Pessoas → Férias à meia-noite — nos dois casos o dia UTC é o dia certo. */
const isoDe = (d: Date) => d.toISOString().slice(0, 10);
export interface ScheduleCell { planned: DayStatus; actual: DayStatus | null }
export interface ScheduleRow {
  collaboratorId: string;
  name: string;
  jobTitle: string | null;
  typeLabel: string;
  scheduleType: ScheduleType;
  shiftLabel: string | null;
  days: ScheduleCell[]; // índice 0 = dia 1
}
export interface ScheduleGrid {
  year: number; month: number; daysCount: number;
  rows: ScheduleRow[];
  withoutSchedule: { id: string; name: string }[];
}

export async function getScheduleGrid(unitId: string, year: number, month: number): Promise<ScheduleGrid> {
  const daysCount = daysInMonth(year, month);
  const last = dayUTC(year, month, daysCount);
  /* A faixa do mês inteiro, INDEPENDENTE da hora gravada: do dia 1 às 00:00 ao
     dia 1 do mês seguinte. Com limites ao meio-dia (o `dayUTC`), uma linha
     gravada à meia-noite no dia 1 ficava DE FORA da consulta — foi o que
     aconteceu com o Planejado congelado da v1.68.0, cujo dia 1 nunca era
     aplicado. Data é dia; a hora dentro dele não pode decidir nada. */
  const doMes = { gte: new Date(Date.UTC(year, month - 1, 1)), lt: new Date(Date.UTC(year, month, 1)) };

  const primeiroISO = `${year}-${String(month).padStart(2, '0')}-01`;
  /* Só ATIVOS (v1.171.1, decisão do Pedro): quem o RH desligou sai da grade
     inteira. A data que o SGO conhece é a da DETECÇÃO (sincronização), não a
     da saída real — mostrar "saiu em dd/mm" afirmaria uma data que ninguém
     confirmou. Os dias trabalhados seguem gravados em schedule_actuals. */
  const collabs = await prisma.collaborator.findMany({ where: { active: true, units: { some: { unitId } } }, orderBy: { name: 'asc' }, select: { id: true, name: true, jobTitle: true } });
  const collabIds = collabs.map((c) => c.id);
  const ultimoISO = `${year}-${String(month).padStart(2, '0')}-${String(daysCount).padStart(2, '0')}`;
  const [patterns, overrides, actuals, atestados, ferias, afastamentos] = await Promise.all([
    prisma.employeeSchedule.findMany({ where: { unitId, active: true }, orderBy: { startDate: 'asc' }, include: { shift: true, template: true } }),
    prisma.schedulePlanOverride.findMany({ where: { unitId, date: doMes } }),
    /* O Realizado é da PESSOA (chave única colaborador+dia), não da unidade:
       lido pela unidade, um atestado registrado pelo vínculo da outra unidade
       ficava invisível aqui — e "Completar dias vazios" ainda o sobrescrevia
       com T, porque a grade jurava que o dia estava vazio. */
    prisma.scheduleActual.findMany({ where: { collaboratorId: { in: collabIds }, date: doMes } }),
    /* Atestado na Escala é DERIVADO da Central de Atestados (v1.130.1): a
       gravação em `schedule_actuals` continua existindo (anexo, aviso ao RH),
       mas quem monta a grade pergunta ao documento. Assim um "Puxar Realizado =
       Planejado", um mês limpo ou uma falha calada no lançamento não apagam
       um afastamento que está registrado — o mesmo desenho da variação do gás
       e da faixa de validade do estoque: quem pergunta calcula. */
    prisma.medicalCertificate.findMany({
      /* v1.197.0 — "Não aceito" pelo RH deixa de valer para a Escala. */
      where: { collaboratorId: { in: collabIds }, status: { not: 'NAO_ACEITO' }, startDate: { lte: ultimoISO }, endDate: { gte: primeiroISO } },
      select: { collaboratorId: true, startDate: true, endDate: true, type: true, nomenclature: true },
    }),
    /* Férias também é DERIVADA do período (v1.142.1), em Planejado E Realizado.
       Até aqui o FE só existia como marcação solta em `schedule_actuals` —
       o sync do RH gravava um dia só, o Planejado nunca o via, e "Puxar
       Realizado = Planejado" o apagava. O período de férias (lançado em
       Pessoas → Férias, ou aberto/estendido pela sincronização do RH) é o
       documento; quem monta a grade pergunta a ele. REQUESTED fica de fora:
       pedido ao RH ainda não é férias concedida. */
    prisma.vacation.findMany({
      where: { collaboratorId: { in: collabIds }, status: { in: FERIAS_QUE_CONTAM }, startDate: { lt: doMes.lt }, endDate: { gte: doMes.gte } },
      select: { collaboratorId: true, startDate: true, endDate: true },
    }),
    /* Afastamento visto no RH (v1.166.0) — também derivado do período. */
    prisma.rhAfastamento.findMany({
      where: { collaboratorId: { in: collabIds }, startDate: { lt: doMes.lt }, endDate: { gte: doMes.gte } },
      select: { collaboratorId: true, startDate: true, endDate: true },
    }),
  ]);

  /* Um colaborador tem VÁRIAS vigências desde a parte 2. Um Map de uma versão
     por pessoa ficaria com qualquer uma delas — a ordem do banco decidiria a
     grade, o que é o mesmo que não decidir. */
  const versoesPorColab = new Map<string, typeof patterns>();
  for (const p of patterns) {
    const lista = versoesPorColab.get(p.collaboratorId) ?? [];
    lista.push(p);
    versoesPorColab.set(p.collaboratorId, lista);
  }
  const overrideMap = new Map<string, DayStatus>(); // key collab|dom
  for (const o of overrides) overrideMap.set(`${o.collaboratorId}|${o.date.getUTCDate()}`, o.status);
  const actualMap = new Map<string, DayStatus>();
  for (const a of actuals) actualMap.set(`${a.collaboratorId}|${a.date.getUTCDate()}`, a.status);
  /* v1.196.0 — o documento diz o que marca: Atestado, Afastado (INSS), Licença
     (LI) ou Falta justificada (comparecimento de dia inteiro); declaração de
     horas não marca nada. Registro antigo sem nomenclatura segue a regra de
     sempre (HOURS não afasta, o resto é Atestado). */
  const derivados = new Set<string>();
  for (const at of atestados) {
    const efeito = efeitoNaEscala(at);
    if (!efeito) continue;
    for (let d = 1; d <= daysCount; d++) {
      const iso = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      if (iso >= at.startDate && iso <= at.endDate) { actualMap.set(`${at.collaboratorId}|${d}`, efeito); derivados.add(`${at.collaboratorId}|${d}`); }
    }
  }
  /* Férias vence o padrão e o que estiver gravado nos dois níveis: no
     Planejado (é conhecida de antemão — cobertura e Mapa precisam saber) e no
     Realizado. Atestado dentro de férias continua atestado (afastamento
     documentado vence). */
  const feriasMap = new Set<string>();
  for (const f of ferias) {
    const de = isoDe(f.startDate); const ate = isoDe(f.endDate);
    for (let d = 1; d <= daysCount; d++) {
      const iso = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      if (iso >= de && iso <= ate) feriasMap.add(`${f.collaboratorId}|${d}`);
    }
  }

  /* Afastamento: mesma regra das férias (vence o padrão nos dois níveis;
     atestado dentro do período continua atestado). Férias vence afastamento. */
  const afastadoMap = new Set<string>();
  for (const f of afastamentos) {
    const de = isoDe(f.startDate); const ate = isoDe(f.endDate);
    for (let d = 1; d <= daysCount; d++) {
      const iso = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      if (iso >= de && iso <= ate) afastadoMap.add(`${f.collaboratorId}|${d}`);
    }
  }

  const rows: ScheduleRow[] = [];
  const withoutSchedule: { id: string; name: string }[] = [];

  for (const c of collabs) {
    const versoes = versoesPorColab.get(c.id);
    if (!versoes || versoes.length === 0) { withoutSchedule.push({ id: c.id, name: c.name }); continue; }

    /* Antes da primeira vigência vale a versão mais antiga. É o que o sistema
       já fazia (um padrão só, valendo para sempre): mudar isso para "sem
       escala" apagaria o passado que hoje aparece — o oposto do objetivo. */
    const maisAntiga = versoes[0];

    const days: ScheduleCell[] = [];
    for (let d = 1; d <= daysCount; d++) {
      const date = dayUTC(year, month, d);
      const v = vigenciaNaData(versoes, date) ?? maisAntiga;
      /* Versão cadastrada pela parte 2 (tem TIPO) usa o gerador novo: ciclo em
         dias corridos e folga ancorada no dia da semana. As linhas antigas
         seguem no gerador de antes — trocar o motor delas mudaria grades já
         vistas, e isso é decisão da parte 3, não efeito colateral desta. */
      const planejado = v.template
        ? planejadoDoDia({
            workDays: v.template.workDays,
            offDays: v.template.offDays,
            anchorDate: v.anchorDate,
            startDate: v.startDate,
            weeklyOffDay: v.weeklyOffDay,
            offMode: v.offMode,
            sundayEveryWeeks: v.sundayEveryWeeks,
            sundayOfMonth: v.sundayOfMonth,
            sundayRefDate: v.sundayRefDate,
            rotationMask: v.rotationMask,
          }, date)
        : plannedStatus(v, date);
      const deFerias = feriasMap.has(`${c.id}|${d}`);
      const afastado = !deFerias && afastadoMap.has(`${c.id}|${d}`);
      const planned = deFerias ? 'FERIAS' : afastado ? 'AFASTADO' : (overrideMap.get(`${c.id}|${d}`) ?? planejado);
      const gravado = actualMap.get(`${c.id}|${d}`) ?? null;
      /* Documento da Central (atestado, licença…) vence férias e afastamento do RH —
         e um "Atestado" marcado à mão em Registrar ausência também, como sempre venceu. */
      const documentado = derivados.has(`${c.id}|${d}`) || gravado === 'ATESTADO';
      const actual = deFerias && !documentado ? 'FERIAS' : afastado && !documentado ? 'AFASTADO' : gravado;
      days.push({ planned, actual });
    }

    /* O rótulo da linha é o da versão do ÚLTIMO dia do mês: é a que descreve
       como a pessoa está hoje, e o mês inteiro cabe nos dias, não no rótulo. */
    const doFim = vigenciaNaData(versoes, last) ?? versoes[versoes.length - 1];
    const shiftLabel = doFim.shift ? (doFim.shift.startTime && doFim.shift.endTime ? `${doFim.shift.startTime}-${doFim.shift.endTime}` : doFim.shift.name) : null;
    /* O nome cadastrado ("6x1 Tarde") diz mais que "6x1" — é o que a equipe
       usa para falar da escala. */
    const typeLabel = doFim.template?.name ?? TYPE_LABELS[doFim.scheduleType];
    /* Horário do colaborador, herdando o do tipo quando em branco — é a regra
       que a tela promete no cadastro, e ela precisa valer aqui também. */
    const entrada = doFim.startTime ?? doFim.template?.startTime ?? null;
    const saida = doFim.endTime ?? doFim.template?.endTime ?? null;
    const horario = entrada && saida ? `${entrada}–${saida}` : entrada ?? saida ?? null;
    rows.push({ collaboratorId: c.id, name: c.name, jobTitle: c.jobTitle, typeLabel, scheduleType: doFim.scheduleType, shiftLabel: horario ?? shiftLabel, days });
  }

  // ordena por tipo de escala (agrupamento) depois por nome
  rows.sort((a, b) => a.typeLabel.localeCompare(b.typeLabel) || a.name.localeCompare(b.name));
  return { year, month, daysCount, rows, withoutSchedule };
}

/* ───────── Cadastro do padrão da escala ───────── */
export async function saveSchedulePattern(
  user: SessionUser,
  input: { collaboratorId: string; unitId: string; scheduleType: ScheduleType; anchorDate: string; shiftId?: string | null; customMask?: string | null },
  ctx: Ctx = {},
): Promise<SchedResult> {
  if (!canAccessUnit(user, input.unitId)) return { ok: false, reason: 'FORBIDDEN' };
  if (!input.collaboratorId || !input.scheduleType || !input.anchorDate) return { ok: false, reason: 'INVALID' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.anchorDate)) return { ok: false, reason: 'INVALID' };
  if (input.scheduleType === 'CUSTOM' && !(input.customMask || '').match(/[TF]/i)) return { ok: false, reason: 'INVALID' };
  const [y, m, d] = input.anchorDate.split('-').map(Number);
  const anchor = dayUTC(y, m, d);
  const data = {
    scheduleType: input.scheduleType,
    anchorDate: anchor,
    shiftId: input.shiftId || null,
    customMask: input.scheduleType === 'CUSTOM' ? (input.customMask || '').toUpperCase().replace(/[^TF]/g, '') : null,
    active: true,
  };
  /* O caminho antigo (sem tipo cadastrado) continua existindo, mas agora
     grava uma VIGÊNCIA começando na própria data-âncora — que é o que o
     gerente informou como início do ciclo. */
  const jaExiste = await prisma.employeeSchedule.findFirst({
    where: { collaboratorId: input.collaboratorId, unitId: input.unitId, startDate: anchor },
    select: { id: true },
  });
  const saved = jaExiste
    ? await prisma.employeeSchedule.update({ where: { id: jaExiste.id }, data: { ...data, endDate: null } })
    : await prisma.employeeSchedule.create({ data: { collaboratorId: input.collaboratorId, unitId: input.unitId, ...data, startDate: anchor } });
  await audit({ userId: user.id, unitId: input.unitId, action: 'SCHEDULE_PATTERN_SAVE', module: 'SCHEDULE', entity: 'employee_schedule', entityId: saved.id, metadata: { type: input.scheduleType }, ...ctx });
  return { ok: true, id: saved.id };
}

export async function deleteSchedulePattern(user: SessionUser, collaboratorId: string, unitId: string, ctx: Ctx = {}): Promise<SchedResult> {
  if (!canAccessUnit(user, unitId)) return { ok: false, reason: 'FORBIDDEN' };
  await prisma.employeeSchedule.deleteMany({ where: { collaboratorId, unitId } });
  await audit({ userId: user.id, unitId, action: 'SCHEDULE_PATTERN_DELETE', module: 'SCHEDULE', entity: 'employee_schedule', entityId: collaboratorId, ...ctx });
  return { ok: true };
}

/* ───────── REALIZADO (única coisa editável) ───────── */
export async function setActual(
  user: SessionUser,
  input: { collaboratorId: string; unitId: string; date: string; status: DayStatus; note?: string },
  ctx: Ctx = {},
): Promise<SchedResult> {
  if (!canAccessUnit(user, input.unitId)) return { ok: false, reason: 'FORBIDDEN' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) return { ok: false, reason: 'INVALID' };
  const [y, m, d] = input.date.split('-').map(Number);
  const date = dayUTC(y, m, d);
  await prisma.scheduleActual.upsert({
    where: { collaboratorId_date: { collaboratorId: input.collaboratorId, date } },
    create: { collaboratorId: input.collaboratorId, unitId: input.unitId, date, status: input.status, note: input.note?.trim() || null, createdById: user.id },
    update: { status: input.status, note: input.note?.trim() || null, createdById: user.id },
  });
  // Variação (≠ trabalho/folga) → aviso automático ao RH (registro local; API futura)
  if (input.status !== 'WORK' && input.status !== 'OFF') {
    await recordRhNotice(user, input.collaboratorId, input.unitId, [input.date], input.status).catch(() => {});
  }
  return { ok: true };
}

/** Registra aviso(s) ao RH de variação na escala (pacote 07/07 — relatório por período). */
async function recordRhNotice(user: SessionUser, collaboratorId: string, unitId: string, dates: string[], status: DayStatus): Promise<void> {
  const collab = await prisma.collaborator.findUnique({ where: { id: collaboratorId }, select: { name: true } });
  if (!collab) return;
  await prisma.rhScheduleNotice.createMany({
    data: dates.map((date) => ({
      unitId, collaboratorId, collaboratorName: collab.name, date,
      status: STATUS_LABEL[status] ?? String(status),
      createdById: user.id, createdByName: user.name,
    })),
  });
}

/** Registrar ausência num período (FI/FJ/A/FE) — preenche o Realizado. */
export async function registerAbsence(
  user: SessionUser,
  input: { collaboratorId: string; unitId: string; status: DayStatus; start: string; end: string; reason?: string; note?: string; attachmentPath?: string },
  ctx: Ctx = {},
): Promise<SchedResult> {
  if (!canAccessUnit(user, input.unitId)) return { ok: false, reason: 'FORBIDDEN' };
  if (!ABSENCE_TYPES.includes(input.status)) return { ok: false, reason: 'INVALID' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.start) || !/^\d{4}-\d{2}-\d{2}$/.test(input.end)) return { ok: false, reason: 'INVALID' };
  const [ys, ms, ds] = input.start.split('-').map(Number);
  const [ye, me, de] = input.end.split('-').map(Number);
  const start = dayUTC(ys, ms, ds);
  const end = dayUTC(ye, me, de);
  if (end < start) return { ok: false, reason: 'INVALID' };

  for (let cur = new Date(start); cur <= end; cur = new Date(cur.getTime() + 86_400_000)) {
    const date = new Date(cur);
    await prisma.scheduleActual.upsert({
      where: { collaboratorId_date: { collaboratorId: input.collaboratorId, date } },
      create: { collaboratorId: input.collaboratorId, unitId: input.unitId, date, status: input.status, reason: input.reason?.trim() || null, note: input.note?.trim() || null, attachmentPath: input.attachmentPath || null, createdById: user.id },
      update: { status: input.status, reason: input.reason?.trim() || null, note: input.note?.trim() || null, ...(input.attachmentPath ? { attachmentPath: input.attachmentPath } : {}), createdById: user.id },
    });
  }
  await audit({ userId: user.id, unitId: input.unitId, action: 'SCHEDULE_ABSENCE', module: 'SCHEDULE', entity: 'collaborator', entityId: input.collaboratorId, metadata: { status: input.status, start: input.start, end: input.end }, ...ctx });
  // Ausência por período → um aviso ao RH por dia (registro local; API futura)
  {
    const dates: string[] = [];
    for (let cur = new Date(start); cur <= end; cur = new Date(cur.getTime() + 86_400_000)) dates.push(cur.toISOString().slice(0, 10));
    await recordRhNotice(user, input.collaboratorId, input.unitId, dates, input.status).catch(() => {});
  }
  return { ok: true };
}

/** Limpa o Realizado de um dia (volta a vazio). */
export async function clearActual(user: SessionUser, collaboratorId: string, unitId: string, date: string, ctx: Ctx = {}): Promise<SchedResult> {
  if (!canAccessUnit(user, unitId)) return { ok: false, reason: 'FORBIDDEN' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, reason: 'INVALID' };
  const [y, m, d] = date.split('-').map(Number);
  await prisma.scheduleActual.deleteMany({ where: { collaboratorId, date: dayUTC(y, m, d) } });
  return { ok: true };
}

/**
 * Preenche o Realizado a partir do Planejado para o mês inteiro.
 * mode 'empty' = só onde ainda não há realizado · 'all' = sobrescreve tudo.
 */
export async function fillActualFromPlan(
  user: SessionUser,
  input: { unitId: string; year: number; month: number; mode: 'empty' | 'all' },
  ctx: Ctx = {},
): Promise<SchedResult & { filled?: number }> {
  if (!canAccessUnit(user, input.unitId)) return { ok: false, reason: 'FORBIDDEN' };
  const grid = await getScheduleGrid(input.unitId, input.year, input.month);
  let filled = 0;
  for (const row of grid.rows) {
    for (let i = 0; i < row.days.length; i++) {
      const cell = row.days[i];
      if (input.mode === 'empty' && cell.actual !== null) continue;
      /* Atestado vem da Central de Atestados: copiar o Planejado por cima
         diria "trabalhou" num dia com afastamento documentado. Para tirar,
         exclui-se o atestado — não se sobrescreve a Escala. */
      if (cell.actual === 'ATESTADO') continue;
      /* Férias: derivada do período (vem no próprio Planejado) ou marcada à
         mão em "Registrar ausência" — nos dois casos não é para ser pisada. */
      if (cell.actual === 'FERIAS') continue;
      /* Afastamento do RH (v1.166.0): idem — derivado do período, não se pisa. */
      if (cell.actual === 'AFASTADO') continue;
      /* Licença (v1.196.0): derivada do documento da Central de Atestados e Afins. */
      if (cell.actual === 'LICENCA') continue;
      const date = dayUTC(input.year, input.month, i + 1);
      await prisma.scheduleActual.upsert({
        where: { collaboratorId_date: { collaboratorId: row.collaboratorId, date } },
        create: { collaboratorId: row.collaboratorId, unitId: input.unitId, date, status: cell.planned, createdById: user.id },
        update: { status: cell.planned, createdById: user.id },
      });
      filled++;
    }
  }
  await audit({ userId: user.id, unitId: input.unitId, action: 'SCHEDULE_FILL', module: 'SCHEDULE', metadata: { year: input.year, month: input.month, mode: input.mode, filled }, ...ctx });
  return { ok: true, filled };
}

/** Disponibilidade no Mapa de Funções: quem está de Trabalho (planejado) num dia. */
export async function availabilityForDate(unitId: string, dateISO: string): Promise<{ working: string[]; off: string[] }> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return { working: [], off: [] };
  const [y, m, d] = dateISO.split('-').map(Number);
  const grid = await getScheduleGrid(unitId, y, m);
  const working: string[] = []; const off: string[] = [];
  for (const row of grid.rows) {
    const cell = row.days[d - 1];
    if (!cell) continue;
    // considera o realizado se houver, senão o planejado
    const status = cell.actual ?? cell.planned;
    if (status === 'WORK') working.push(row.name);
    else off.push(`${row.name} (${STATUS_CODE[status]})`);
  }
  return { working, off };
}
