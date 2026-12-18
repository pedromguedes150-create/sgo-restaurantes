/**
 * QUADRO IDEAL DE FUNCIONÁRIOS — servidor (v1.250.0).
 *
 * Nada novo é cadastrado: o quadro ATUAL sai dos colaboradores ativos que o RH
 * sincroniza, e as vagas saem de Solicitação de Vagas. O que se grava é só o
 * que a administração decide — o ideal por unidade × função, o limite de vagas
 * da rede e o início do ciclo — num AppSetting (sem migração).
 *
 * Quem altera: ADMIN e CEO, conferido AQUI (a rota só exige ver o módulo).
 */

import { prisma } from '@/lib/db/prisma';
import { unitScopeWhere } from '@/lib/scope/unit-scope';
import { audit } from '@/lib/audit';
import { shortUnitName } from '@/lib/unit-name';
import { hojeNaOperacao } from '@/lib/controle-gerentes-dados';
import { codigoDaVaga } from '@/lib/vagas/regras';
import type { SessionUser } from '@/lib/auth/session';
import { canAccessUnit } from '@/lib/scope/unit-scope';
import {
  controleDoLimite, ehAlocacao, funcaoDoCargo, lerConfig, rotuloDaAlocacao, montarQuadro, normalizarQuadro, totalDoQuadro, unidadeDaBase, validarLimite,
  type ConfigDoQuadro, type PosicaoEntrada, type QuadroDaUnidade, type TelaDoQuadro,
} from './regras';

const KEY = 'QUADRO_IDEAL';
const EM_ANDAMENTO = ['PENDENTE_APROVACAO', 'DEVOLVIDA', 'APROVADA'];

export const podeAlterarQuadro = (user: Pick<SessionUser, 'role'>) => user.role === 'ADMIN' || user.role === 'CEO';

/**
 * Quem ALOCA uma pessoa numa função diferente da do cargo (v1.255.0): quem
 * conhece a operação e não é a própria unidade pedindo vaga — Supervisão,
 * Coordenação e a administração. O gerente vê a alocação, não a altera.
 */
export const podeAlocarNoQuadro = (user: Pick<SessionUser, 'role'>) => ['ADMIN', 'CEO', 'SUPERVISOR', 'COORDINATOR'].includes(user.role);

export async function getConfigDoQuadro(): Promise<ConfigDoQuadro> {
  const s = await prisma.appSetting.findUnique({ where: { key: KEY } });
  return lerConfig(s?.value);
}

async function gravar(cfg: ConfigDoQuadro) {
  const value = JSON.stringify(cfg);
  await prisma.appSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
}


/**
 * A tela inteira numa leitura. As UNIDADES e os COLABORADORES respeitam o alcance
 * do usuário; o LIMITE conta a rede toda (é global — um gerente precisa saber se
 * ainda há vaga autorizada, mesmo sem enxergar as outras unidades).
 */
export async function getQuadroIdeal(user: SessionUser): Promise<TelaDoQuadro> {
  const [cfg, unidades] = await Promise.all([
    getConfigDoQuadro(),
    prisma.unit.findMany({ where: { active: true, ...unitScopeWhere(user, 'id') }, orderBy: { name: 'asc' }, select: { id: true, name: true, rhUnitName: true } }),
  ]);
  const ids = unidades.map((u) => u.id);
  const inicioDoCiclo = new Date(`${cfg.cicloInicio}T03:00:00Z`); // meia-noite de Brasília

  const [colaboradores, vagas] = await Promise.all([
    prisma.collaborator.findMany({
      where: { active: true, units: { some: { unitId: { in: ids } } } },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, jobTitle: true, units: { select: { unitId: true } } },
    }),
    // TODAS as unidades: o limite é da rede. O recorte por alcance é feito abaixo, na montagem.
    prisma.vagaSolicitacao.findMany({
      where: {
        excluidaEm: null,
        OR: [{ status: { in: EM_ANDAMENTO } }, { status: 'CONCLUIDA', OR: [{ rhSituacaoEm: { gte: inicioDoCiclo } }, { rhSituacaoEm: null, updatedAt: { gte: inicioDoCiclo } }] }],
      },
      select: { number: true, unitId: true, status: true, quantidade: true, posicoes: { select: { cargo: true } } },
    }),
  ]);

  const posicoes: PosicaoEntrada[] = [];
  let emAndamento = 0;
  let contratadas = 0;
  for (const v of vagas) {
    const situacao = v.status === 'CONCLUIDA' ? 'CONTRATADA' as const : 'ANDAMENTO' as const;
    // A solicitação antiga pode não ter as linhas por pessoa: vale a quantidade do cabeçalho.
    const cargos = v.posicoes.length > 0 ? v.posicoes.map((p) => p.cargo) : Array.from({ length: Math.max(1, v.quantidade) }, () => '');
    if (situacao === 'CONTRATADA') contratadas += cargos.length; else emAndamento += cargos.length;
    for (const cargo of cargos) posicoes.push({ unitId: v.unitId, cargo, codigo: codigoDaVaga(v.number), situacao });
  }

  const limite = controleDoLimite(cfg, emAndamento, contratadas);
  const quadro = montarQuadro({
    unidades: unidades.map((u) => ({ id: u.id, nome: shortUnitName(u.name) })),
    colaboradores: colaboradores.map((c) => ({ id: c.id, nome: c.name, cargo: c.jobTitle, unitIds: c.units.map((x) => x.unitId) })),
    posicoes,
    config: cfg,
    saldoDaRede: limite.saldo,
  });

  const daBase = unidades
    .filter((u) => totalDoQuadro(cfg.unidades[u.id]) === 0)
    .map((u) => ({ u, b: unidadeDaBase(u) }))
    .filter((x) => x.b)
    .map((x) => ({ unitId: x.u.id, nome: shortUnitName(x.u.name), total: totalDoQuadro(x.b!.quadro) }));

  const quadros: Record<string, QuadroDaUnidade> = {};
  for (const u of unidades) quadros[u.id] = cfg.unidades[u.id] ?? {};

  return { ...quadro, limite, podeAlterar: podeAlterarQuadro(user), podeAlocar: podeAlocarNoQuadro(user), daBase, quadros };
}

type Resultado = { ok: true; alteradas?: number } | { ok: false; reason: 'FORBIDDEN' | 'NOT_FOUND' | 'INVALID'; message?: string };

/**
 * Aloca UMA pessoa numa função do quadro NESTA unidade — ou a tira da conta
 * ('FORA'), ou devolve ao cargo do RH (`null`). Não muda o cargo no cadastro
 * nem avisa o RH: é só onde ela CONTA no quadro. Alocar igual ao cargo apaga a
 * alocação (não há o que lembrar).
 */
export async function alocarNoQuadro(user: SessionUser, unitId: string, collaboratorId: string, funcao: unknown): Promise<Resultado> {
  if (!podeAlocarNoQuadro(user) || !canAccessUnit(user, unitId)) return { ok: false, reason: 'FORBIDDEN' };
  if (funcao !== null && !ehAlocacao(funcao)) return { ok: false, reason: 'INVALID', message: 'Função desconhecida.' };
  const c = await prisma.collaborator.findFirst({ where: { id: collaboratorId, active: true, units: { some: { unitId } } }, select: { id: true, name: true, jobTitle: true } });
  if (!c) return { ok: false, reason: 'NOT_FOUND' };

  const cfg = await getConfigDoQuadro();
  const daUnidade = { ...(cfg.alocacoes[unitId] ?? {}) };
  const antes = daUnidade[c.id] ?? null;
  const peloCargo = funcaoDoCargo(c.jobTitle);
  const depois = funcao === null || funcao === peloCargo ? null : funcao;
  if (depois) daUnidade[c.id] = depois; else delete daUnidade[c.id];
  if (Object.keys(daUnidade).length > 0) cfg.alocacoes[unitId] = daUnidade; else delete cfg.alocacoes[unitId];
  await gravar(cfg);
  await audit({ userId: user.id, unitId, action: 'QUADRO_IDEAL_ALOCACAO', module: 'PEOPLE', entity: 'Collaborator', entityId: c.id, metadata: { colaborador: c.name, cargo: c.jobTitle, antes: antes ? rotuloDaAlocacao(antes) : 'cargo do RH', depois: depois ? rotuloDaAlocacao(depois) : 'cargo do RH' } });
  return { ok: true };
}

/** Grava o quadro ideal de UMA unidade (substitui o anterior; tudo zerado = unidade sem parâmetro). */
export async function salvarQuadroDaUnidade(user: SessionUser, unitId: string, quadro: unknown): Promise<Resultado> {
  if (!podeAlterarQuadro(user)) return { ok: false, reason: 'FORBIDDEN' };
  const unidade = await prisma.unit.findFirst({ where: { id: unitId, active: true }, select: { id: true, name: true } });
  if (!unidade) return { ok: false, reason: 'NOT_FOUND' };

  const cfg = await getConfigDoQuadro();
  const antes = cfg.unidades[unitId] ?? {};
  const depois = normalizarQuadro(quadro);
  if (totalDoQuadro(depois) > 0) cfg.unidades[unitId] = depois; else delete cfg.unidades[unitId];
  await gravar(cfg);
  await audit({ userId: user.id, unitId, action: 'QUADRO_IDEAL_SET', module: 'PEOPLE', entity: 'Unit', entityId: unitId, metadata: { unidade: unidade.name, antes, depois } });
  return { ok: true };
}

/** Grava o limite de vagas da rede e o início do ciclo. */
export async function salvarLimiteDeVagas(user: SessionUser, limite: unknown, cicloInicio: unknown): Promise<Resultado> {
  if (!podeAlterarQuadro(user)) return { ok: false, reason: 'FORBIDDEN' };
  const v = validarLimite(limite, cicloInicio, hojeNaOperacao());
  if (!v.ok) return { ok: false, reason: 'INVALID', message: v.erro };
  const cfg = await getConfigDoQuadro();
  const antes = { limite: cfg.limite, cicloInicio: cfg.cicloInicio };
  cfg.limite = v.limite;
  cfg.cicloInicio = v.cicloInicio;
  await gravar(cfg);
  await audit({ userId: user.id, action: 'QUADRO_IDEAL_LIMITE', module: 'PEOPLE', entity: 'AppSetting', entityId: KEY, metadata: { antes, depois: { limite: v.limite, cicloInicio: v.cicloInicio } } });
  return { ok: true };
}

/**
 * Preenche com a base da planilha de dezembro/2026 as unidades que AINDA não
 * têm quadro. Nunca sobrescreve o que a administração já parametrizou.
 */
export async function carregarBaseDaPlanilha(user: SessionUser): Promise<Resultado> {
  if (!podeAlterarQuadro(user)) return { ok: false, reason: 'FORBIDDEN' };
  const [cfg, unidades] = await Promise.all([
    getConfigDoQuadro(),
    prisma.unit.findMany({ where: { active: true }, select: { id: true, name: true, rhUnitName: true } }),
  ]);
  const preenchidas: string[] = [];
  for (const u of unidades) {
    if (totalDoQuadro(cfg.unidades[u.id]) > 0) continue;
    const b = unidadeDaBase(u);
    if (!b) continue;
    cfg.unidades[u.id] = { ...b.quadro };
    preenchidas.push(u.name);
  }
  if (preenchidas.length === 0) return { ok: true, alteradas: 0 };
  await gravar(cfg);
  await audit({ userId: user.id, action: 'QUADRO_IDEAL_BASE', module: 'PEOPLE', entity: 'AppSetting', entityId: KEY, metadata: { base: 'Escalas Dezembro/2026 42h', unidades: preenchidas } });
  return { ok: true, alteradas: preenchidas.length };
}
