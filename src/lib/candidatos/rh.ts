import { prisma } from '@/lib/db/prisma';
import { audit } from '@/lib/audit';
import type { SessionUser } from '@/lib/auth/session';
import type { RequestContext } from '@/lib/auth/service';
import { canAccessUnit, unitScopeWhere } from '@/lib/scope/unit-scope';
import { canEditModule, isFullAccess, permissoesEfetivasDoRequest } from '@/lib/permissions';
import { rhSaidaBase, rhSaidaToken } from '@/lib/rh/saida/config';
import { emLotes } from '@/lib/async/em-lotes';
import {
  cnpjValido, lerDetalhe, lerErroDoRh, lerListas, lerResumo, limparValores, ordenarCandidatos, ROTA_DO_RH, soDigitos, validarAcao,
  type CandidatoDetalhe, type CandidatoResumo, type ErroDoRh, type Opcao, esconderOndeParou } from '@/lib/candidatos/regras';

/**
 * CANDIDATOS — a ponte com o GBF-RH (v1.254.0). Só servidor.
 *
 * - O token é o MESMO do envio de vagas (`rhSaidaToken`) e nunca sai daqui.
 * - A UNIDADE (CNPJ + nome) e o NOME do gerente saem do login e do cadastro,
 *   nunca do que a tela manda: a tela só diz QUAL das unidades do usuário, e
 *   `unidadeDoUsuario` confere o alcance antes de qualquer chamada.
 * - Chamadas NA HORA (sem fila). Nenhum valor de ficha é gravado em banco nem
 *   em log: a auditoria guarda só QUAIS campos foram enviados.
 */

export const MODULO = 'CANDIDATOS';
const TIMEOUT_MS = 20_000;

export interface Permissoes { ver: boolean; editar: boolean }
export async function permissoesDeCandidatos(user: SessionUser): Promise<Permissoes> {
  if (isFullAccess(user.role)) return { ver: true, editar: true };
  const p = await permissoesEfetivasDoRequest(user.role);
  return { ver: Boolean(p[MODULO]?.canView), editar: Boolean(p[MODULO]?.canEdit) };
}

export interface UnidadeDoRh { id: string; nome: string; cnpj: string; nomeNoRh: string }

/** As unidades do alcance do usuário que TÊM CNPJ (sem CNPJ o RH não tem como recortar). */
export async function unidadesDoUsuario(user: SessionUser): Promise<{ comCnpj: UnidadeDoRh[]; semCnpj: string[] }> {
  const us = await prisma.unit.findMany({ where: { active: true, ...unitScopeWhere(user, 'id') }, orderBy: { name: 'asc' }, select: { id: true, name: true, cnpj: true, rhUnitName: true } });
  const comCnpj: UnidadeDoRh[] = [];
  const semCnpj: string[] = [];
  for (const u of us) {
    if (cnpjValido(u.cnpj)) comCnpj.push({ id: u.id, nome: u.name, cnpj: soDigitos(u.cnpj), nomeNoRh: u.rhUnitName?.trim() || u.name });
    else semCnpj.push(u.name);
  }
  return { comCnpj, semCnpj };
}

/** UMA unidade, conferida contra o alcance do usuário. Nulo = não é dele (ou sem CNPJ). */
export async function unidadeDoUsuario(user: SessionUser, unitId: string): Promise<UnidadeDoRh | null> {
  if (!unitId || !canAccessUnit(user, unitId)) return null;
  const u = await prisma.unit.findFirst({ where: { id: unitId, active: true }, select: { id: true, name: true, cnpj: true, rhUnitName: true } });
  if (!u || !cnpjValido(u.cnpj)) return null;
  return { id: u.id, nome: u.name, cnpj: soDigitos(u.cnpj), nomeNoRh: u.rhUnitName?.trim() || u.name };
}

/* ─────────────── transporte ─────────────── */

type Resposta = { ok: true; corpo: unknown } | { ok: false; erro: ErroDoRh };

const erroLocal = (status: number, error: string): Resposta => ({ ok: false, erro: { status, error, erros: {}, faltando: [], recarregar: false } });

async function chamar(metodo: 'GET' | 'POST', caminho: string, body?: unknown, timeout = TIMEOUT_MS): Promise<Resposta> {
  const token = await rhSaidaToken();
  if (!token) return erroLocal(503, 'A ligação com o RH ainda não foi configurada (token de envio ao RH). Avise o administrador.');
  let res: Response;
  try {
    res = await fetch(`${rhSaidaBase()}${ROTA_DO_RH}${caminho}`, {
      method: metodo,
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeout),
      cache: 'no-store',
    });
  } catch {
    return erroLocal(502, 'O RH não respondeu. Tente de novo em instantes.');
  }
  const txt = await res.text().catch(() => '');
  let corpo: unknown = null;
  try { corpo = txt ? JSON.parse(txt) : null; } catch { corpo = null; }
  if (!res.ok) return { ok: false, erro: lerErroDoRh(res.status, corpo) };
  /* 200 que não é JSON = o RH ainda não publicou a rota (cai na página do sistema). */
  if (!corpo || typeof corpo !== 'object') return erroLocal(502, 'O RH respondeu em formato inesperado. A integração de candidatos pode não estar publicada.');
  if ((corpo as { ok?: unknown }).ok === false) return { ok: false, erro: lerErroDoRh(422, corpo) };
  return { ok: true, corpo };
}

const q = (u: UnidadeDoRh, extra: Record<string, string> = {}) => `?${new URLSearchParams({ unidadeCnpj: u.cnpj, unidadeNome: u.nomeNoRh, ...extra }).toString()}`;

/* ─────────────── leituras ─────────────── */

export interface CandidatoNaLista extends CandidatoResumo { unitId: string; unitName: string }
export interface ListaDeCandidatos { candidatos: CandidatoNaLista[]; falhas: { unidade: string; erro: string }[] }

async function listarDaUnidade(u: UnidadeDoRh, encerrados: boolean, timeout?: number): Promise<{ ok: true; xs: CandidatoNaLista[] } | { ok: false; erro: string }> {
  const r = await chamar('GET', q(u, encerrados ? { encerrados: '1' } : {}), undefined, timeout);
  if (!r.ok) return { ok: false, erro: r.erro.error };
  const bruto = (r.corpo as { candidatos?: unknown }).candidatos;
  const xs = (Array.isArray(bruto) ? bruto : []).map(lerResumo).filter((c): c is CandidatoResumo => c !== null);
  /* Encerrado reprovado: não se mostra onde ele parou. */
  return { ok: true, xs: xs.map((c) => ({ ...(encerrados ? esconderOndeParou(c) : c), unitId: u.id, unitName: u.nome })) };
}

/** A lista de UMA unidade ou de todas as do alcance (em paralelo limitado). Falha de uma unidade não derruba as outras. */
export async function listarCandidatos(user: SessionUser, opts: { unitId?: string; encerrados?: boolean } = {}): Promise<ListaDeCandidatos> {
  const { comCnpj } = await unidadesDoUsuario(user);
  const alvo = opts.unitId ? comCnpj.filter((u) => u.id === opts.unitId) : comCnpj;
  const rs = await emLotes(alvo, 4, (u) => listarDaUnidade(u, opts.encerrados === true));
  const candidatos: CandidatoNaLista[] = [];
  const falhas: ListaDeCandidatos['falhas'] = [];
  const vistos = new Set<string>();
  rs.forEach((r, i) => {
    if (!r.ok) { falhas.push({ unidade: alvo[i]!.nome, erro: r.erro }); return; }
    for (const c of r.xs) { if (vistos.has(c.candidatoId)) continue; vistos.add(c.candidatoId); candidatos.push(c); }
  });
  return { candidatos: ordenarCandidatos(candidatos), falhas };
}

/** Para a tela da VAGA: os candidatos ligados a ela. Teto curto e nunca lança — a vaga abre mesmo com o RH fora. */
export async function candidatosDaVagaNoRh(user: SessionUser, unitId: string, sgoVagaId: string): Promise<CandidatoNaLista[] | null> {
  try {
    const perm = await permissoesDeCandidatos(user);
    if (!perm.ver) return null;
    const u = await unidadeDoUsuario(user, unitId);
    if (!u) return null;
    const [a, b] = await Promise.all([listarDaUnidade(u, false, 6000), listarDaUnidade(u, true, 6000)]);
    if (!a.ok && !b.ok) return null;
    const todos = [...(a.ok ? a.xs : []), ...(b.ok ? b.xs : [])];
    const vistos = new Set<string>();
    return todos.filter((c) => c.vaga?.sgoVagaId === sgoVagaId && !vistos.has(c.candidatoId) && vistos.add(c.candidatoId));
  } catch { return null; }
}

export type Detalhe = { ok: true; candidato: CandidatoDetalhe; listas: Record<string, Opcao[]>; unidade: { id: string; nome: string } } | { ok: false; erro: ErroDoRh };

const NAO_E_SEU: ErroDoRh = { status: 404, error: 'Candidato não encontrado nesta unidade.', erros: {}, faltando: [], recarregar: false };
const idValido = (id: string) => /^[\w-]{1,120}$/.test(id);

export async function getCandidato(user: SessionUser, unitId: string, candidatoId: string): Promise<Detalhe> {
  const u = await unidadeDoUsuario(user, unitId);
  if (!u || !idValido(candidatoId)) return { ok: false, erro: NAO_E_SEU };
  const [r, l] = await Promise.all([chamar('GET', `/${candidatoId}${q(u)}`), chamar('GET', `/listas${q(u)}`)]);
  if (!r.ok) return { ok: false, erro: r.erro };
  const corpo = r.corpo as { candidato?: unknown };
  const candidato = lerDetalhe(corpo.candidato ?? corpo);
  if (!candidato) return { ok: false, erro: { ...NAO_E_SEU, status: 502, error: 'O RH respondeu em formato inesperado.' } };
  return { ok: true, candidato, listas: l.ok ? lerListas(l.corpo) : {}, unidade: { id: u.id, nome: u.nome } };
}

/* ─────────────── gravações ─────────────── */

type Ctx = Partial<RequestContext>;
export type Gravado = { ok: true; candidato: CandidatoDetalhe | null; gravados: string[]; ignorados: string[] } | { ok: false; erro: ErroDoRh };

const PROIBIDO: ErroDoRh = { status: 403, error: 'Seu perfil só pode consultar os candidatos.', erros: {}, faltando: [], recarregar: false };
const nomes = (v: unknown) => (Array.isArray(v) ? v.map((x) => String(x).slice(0, 80)).slice(0, 200) : []);

function resposta(corpo: unknown): { candidato: CandidatoDetalhe | null; gravados: string[]; ignorados: string[] } {
  const o = corpo as { candidato?: unknown; gravados?: unknown; ignorados?: unknown };
  return { candidato: lerDetalhe(o.candidato), gravados: nomes(o.gravados), ignorados: nomes(o.ignorados) };
}

export async function gravarFicha(user: SessionUser, unitId: string, candidatoId: string, valoresBrutos: unknown, ctx: Ctx = {}): Promise<Gravado> {
  if (!(await canEditModule(user.role, MODULO))) return { ok: false, erro: PROIBIDO };
  const u = await unidadeDoUsuario(user, unitId);
  if (!u || !idValido(candidatoId)) return { ok: false, erro: NAO_E_SEU };
  const valores = limparValores(valoresBrutos);
  if (!valores || Object.keys(valores).length === 0) return { ok: false, erro: { status: 400, error: 'Nada para salvar.', erros: {}, faltando: [], recarregar: false } };
  const r = await chamar('POST', `/${candidatoId}/ficha`, { unidadeCnpj: u.cnpj, unidadeNome: u.nomeNoRh, gerente: { nome: user.name }, valores });
  if (!r.ok) return { ok: false, erro: r.erro };
  /* Auditoria SEM valores: só quais campos foram enviados. */
  await audit({ userId: user.id, unitId: u.id, action: 'CANDIDATO_FICHA', module: MODULO, entity: 'candidato', entityId: candidatoId, metadata: { campos: Object.keys(valores) }, ...ctx }).catch(() => {});
  return { ok: true, ...resposta(r.corpo) };
}

export async function executarAcao(user: SessionUser, unitId: string, candidatoId: string, dados: Record<string, unknown>, ctx: Ctx = {}): Promise<Gravado> {
  if (!(await canEditModule(user.role, MODULO))) return { ok: false, erro: PROIBIDO };
  const u = await unidadeDoUsuario(user, unitId);
  if (!u || !idValido(candidatoId)) return { ok: false, erro: NAO_E_SEU };
  const v = validarAcao(dados);
  if (!v.ok) return { ok: false, erro: { status: 400, error: v.erro, erros: {}, faltando: [], recarregar: false } };
  const r = await chamar('POST', `/${candidatoId}/acao`, { unidadeCnpj: u.cnpj, unidadeNome: u.nomeNoRh, gerente: { nome: user.name }, ...v.corpo });
  if (!r.ok) return { ok: false, erro: r.erro };
  await audit({ userId: user.id, unitId: u.id, action: 'CANDIDATO_ACAO', module: MODULO, entity: 'candidato', entityId: candidatoId, metadata: { acao: v.corpo.acao, etapa: v.corpo.etapaAtual ?? null, comMotivo: Boolean(v.corpo.motivo) }, ...ctx }).catch(() => {});
  return { ok: true, ...resposta(r.corpo) };
}

/* ─────────────── leitura da rotina (sem sessão) ─────────────── */

/**
 * As DUAS listas de uma unidade (em andamento e encerrados), para a rotina
 * vaga ⇄ candidato (v1.261.0). Sem usuário: quem chama é o agendador. Falha em
 * QUALQUER uma das duas devolve nulo — leitura do RH com falha não grava nada.
 */
export async function lerCandidatosDaUnidade(unitId: string, timeout = 15_000): Promise<{ emAndamento: CandidatoNaLista[]; encerrados: CandidatoNaLista[] } | null> {
  const u = await prisma.unit.findFirst({ where: { id: unitId, active: true }, select: { id: true, name: true, cnpj: true, rhUnitName: true } });
  if (!u || !cnpjValido(u.cnpj)) return null;
  const unidade: UnidadeDoRh = { id: u.id, nome: u.name, cnpj: soDigitos(u.cnpj), nomeNoRh: u.rhUnitName?.trim() || u.name };
  const [a, b] = await Promise.all([listarDaUnidade(unidade, false, timeout), listarDaUnidade(unidade, true, timeout)]);
  if (!a.ok || !b.ok) return null;
  return { emAndamento: a.xs, encerrados: b.xs };
}
