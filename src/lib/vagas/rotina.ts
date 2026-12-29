import { prisma } from '@/lib/db/prisma';
import { notifyUsers } from '@/lib/notifications';
import { unitScopeWhere } from '@/lib/scope/unit-scope';
import { codigoDaVaga } from '@/lib/vagas/regras';
import { diaBR, duracao, foraDoPrazo } from '@/lib/vagas/acompanhamento';
import { RESUMO_VAZIO, type ResumoDeVagasNoInicio } from '@/lib/vagas/inicio';
import { aprovadoresDaUnidade, permissoesDeVagas } from '@/lib/vagas/dados';
import { deveAvisarSupervisor, devePerguntar, diasAberta, DIAS_PARA_PERGUNTAR, DIAS_SEM_RESPOSTA, perguntaAberta } from '@/lib/vagas/confirmacao';
import type { SessionUser } from '@/lib/auth/session';

/**
 * LEMBRETE do prazo de 1 dia útil (v1.227.0): de hora em hora, uma vez por dia
 * por vaga, só em dia útil das 8h às 18h (Brasília). Vira evento LEMBRETE na
 * linha do tempo. Excluída, devolvida e decidida não lembram.
 */
export function horaDeLembrar(agora: Date): boolean {
  const partes = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', weekday: 'short', hour: 'numeric', hour12: false }).formatToParts(agora);
  const dia = partes.find((p) => p.type === 'weekday')?.value ?? '';
  const hora = Number(partes.find((p) => p.type === 'hour')?.value ?? '0') % 24;
  return dia !== 'Sat' && dia !== 'Sun' && hora >= 8 && hora < 18;
}

export async function lembrarPrazoDoSupervisor(agora: Date = new Date()): Promise<{ lembradas: number }> {
  if (!horaDeLembrar(agora)) return { lembradas: 0 };
  const hoje = diaBR(agora);
  const pendentes = await prisma.vagaSolicitacao.findMany({
    where: { status: 'PENDENTE_APROVACAO', excluidaEm: null, OR: [{ lembreteEm: null }, { lembreteEm: { not: hoje } }] },
    select: { id: true, number: true, unitId: true, cargoResumo: true, enviadoParaAprovacaoEm: true, createdByName: true, unit: { select: { name: true } } },
  });
  let lembradas = 0;
  for (const v of pendentes) {
    if (!foraDoPrazo(v.enviadoParaAprovacaoEm, agora)) continue;
    /* A marca do dia entra primeiro e com a condição: duas rodadas juntas não lembram duas vezes. */
    const r = await prisma.vagaSolicitacao.updateMany({ where: { id: v.id, status: 'PENDENTE_APROVACAO', OR: [{ lembreteEm: null }, { lembreteEm: { not: hoje } }] }, data: { lembreteEm: hoje } });
    if (r.count === 0) continue;
    await prisma.vagaEvento.create({ data: { vagaId: v.id, tipo: 'LEMBRETE', origem: 'SGO', descricao: 'Prazo de 1 dia útil vencido: o supervisor foi lembrado.' } });
    const ids = await aprovadoresDaUnidade(v.unitId);
    if (ids.length) await notifyUsers(ids, { title: 'Vaga fora do prazo de aprovação', body: `${codigoDaVaga(v.number)} · ${v.unit.name}: ${v.cargoResumo}, pedida por ${v.createdByName}. O prazo de 1 dia útil já passou.`, link: `/modulos/vagas/${v.id}`, module: 'VAGAS', nivel: 'IMPORTANTE' });
    lembradas++;
  }
  return { lembradas };
}

/**
 * "AINDA PRECISA DESTA VAGA?" (v1.258.0) — roda junto do lembrete (dia útil,
 * 8h às 18h). Pergunta UMA vez ao gerente que pediu, quando a vaga está no RH
 * há 30 dias sem candidato aprovado; três dias sem resposta, avisa o supervisor.
 * Nada é cancelado aqui.
 */
export async function perguntarSeAindaPrecisa(agora: Date = new Date(), opts: { unitIds?: string[] } = {}): Promise<{ perguntadas: number; avisadas: number }> {
  if (!horaDeLembrar(agora)) return { perguntadas: 0, avisadas: 0 };
  const corte = new Date(agora.getTime() - DIAS_PARA_PERGUNTAR * 86_400_000);
  const vagas = await prisma.vagaSolicitacao.findMany({
    where: { status: 'APROVADA', excluidaEm: null, cancelamentoPedidoEm: null, decididoEm: { lte: corte }, ...(opts.unitIds ? { unitId: { in: opts.unitIds } } : {}) },
    select: { id: true, number: true, unitId: true, cargoResumo: true, status: true, createdById: true, createdByName: true, decididoEm: true, confirmadaEm: true, confirmacaoPedidaEm: true, confirmacaoAvisoEm: true, cancelamentoPedidoEm: true, rhSituacao: true, unit: { select: { name: true } } },
  });
  let perguntadas = 0, avisadas = 0;
  for (const v of vagas) {
    const link = `/modulos/vagas/${v.id}`;
    if (devePerguntar(v, agora)) {
      /* A marca entra primeiro e com a condição: duas rodadas juntas não perguntam duas vezes. */
      const r = await prisma.vagaSolicitacao.updateMany({ where: { id: v.id, status: 'APROVADA', confirmacaoPedidaEm: v.confirmacaoPedidaEm }, data: { confirmacaoPedidaEm: agora } });
      if (r.count === 0) continue;
      const dias = diasAberta(v, agora) ?? DIAS_PARA_PERGUNTAR;
      await prisma.vagaEvento.create({ data: { vagaId: v.id, tipo: 'CONFIRMACAO_PEDIDA', origem: 'SGO', descricao: `Vaga aberta há ${dias} dias: o SGO perguntou ao gerente se ainda precisa dela.` } });
      if (v.createdById) await notifyUsers([v.createdById], { title: 'Ainda precisa desta vaga?', body: `${codigoDaVaga(v.number)} · ${v.unit.name}: ${v.cargoResumo} está aberta há ${dias} dias. Confirme que ainda precisa ou diga que não precisa mais.`, link, module: 'VAGAS', nivel: 'IMPORTANTE' });
      perguntadas++;
      continue;
    }
    if (deveAvisarSupervisor(v, agora)) {
      const r = await prisma.vagaSolicitacao.updateMany({ where: { id: v.id, status: 'APROVADA', confirmacaoAvisoEm: v.confirmacaoAvisoEm }, data: { confirmacaoAvisoEm: agora } });
      if (r.count === 0) continue;
      const ids = await aprovadoresDaUnidade(v.unitId);
      if (ids.length) await notifyUsers(ids, { title: 'Vaga sem confirmação do gerente', body: `${codigoDaVaga(v.number)} · ${v.unit.name}: ${v.cargoResumo}. ${v.createdByName} não respondeu em ${DIAS_SEM_RESPOSTA} dias se ainda precisa da vaga. Mantenha ou cancele.`, link, module: 'VAGAS', nivel: 'IMPORTANTE' });
      avisadas++;
    }
  }
  return { perguntadas, avisadas };
}

/** As vagas do usuário com a pergunta dos 30 dias ainda sem resposta. */
async function perguntasSemResposta(user: SessionUser, escopo: object): Promise<number> {
  const vs = await prisma.vagaSolicitacao.findMany({
    where: { ...escopo, status: 'APROVADA', createdById: user.id, cancelamentoPedidoEm: null, confirmacaoPedidaEm: { not: null } },
    select: { status: true, decididoEm: true, confirmadaEm: true, confirmacaoPedidaEm: true, cancelamentoPedidoEm: true, rhSituacao: true },
    take: 500,
  });
  return vs.filter((v) => perguntaAberta(v)).length;
}

/**
 * O número no menu, no alcance do usuário: para quem aprova, as que aguardam
 * aprovação + as que têm currículo para avaliar; para quem pede, as devolvidas.
 */
export async function pendenciasDeVagas(user: SessionUser): Promise<number> {
  const perm = await permissoesDeVagas(user);
  if (!perm.ver) return 0;
  const escopo = { excluidaEm: null, ...unitScopeWhere(user, 'unitId') };
  const [aguardando, comCurriculo, devolvidas, cancelamentos, perguntas] = await Promise.all([
    perm.aprovar ? prisma.vagaSolicitacao.count({ where: { ...escopo, status: 'PENDENTE_APROVACAO' } }) : 0,
    perm.aprovar ? prisma.vagaSolicitacao.count({ where: { ...escopo, status: 'APROVADA', curriculos: { some: { fluxo: 'AGUARDANDO_SUPERVISOR', removidoEm: null } } } }) : 0,
    perm.pedir ? prisma.vagaSolicitacao.count({ where: { ...escopo, status: 'DEVOLVIDA' } }) : 0,
    /* v1.258.0 — pedido de cancelamento conta para quem aprova; pergunta sem resposta, para quem pediu. */
    perm.aprovar ? prisma.vagaSolicitacao.count({ where: { ...escopo, status: 'APROVADA', cancelamentoPedidoEm: { not: null } } }) : 0,
    perm.pedir ? perguntasSemResposta(user, escopo) : 0,
  ]);
  return aguardando + comCurriculo + devolvidas + cancelamentos + perguntas;
}

/**
 * v1.249.1 — O que a tela inicial avisa sobre vagas, no alcance do usuário
 * (e da unidade escolhida no cabeçalho, quando há uma). As MESMAS condições
 * do número do menu (`pendenciasDeVagas`), abertas por tipo.
 */
export async function resumoDeVagasNoInicio(user: SessionUser, unitId?: string, agora: Date = new Date()): Promise<ResumoDeVagasNoInicio> {
  const perm = await permissoesDeVagas(user);
  if (!perm.ver) return RESUMO_VAZIO;
  const escopo = { AND: [{ excluidaEm: null, ...unitScopeWhere(user, 'unitId') }, unitId ? { unitId } : {}] };
  const [pendentes, curriculos, devolvidas] = await Promise.all([
    perm.aprovar ? prisma.vagaSolicitacao.findMany({ where: { ...escopo, status: 'PENDENTE_APROVACAO' }, select: { enviadoParaAprovacaoEm: true }, orderBy: { enviadoParaAprovacaoEm: 'asc' }, take: 500 }) : [],
    perm.aprovar ? prisma.vagaSolicitacao.count({ where: { ...escopo, status: 'APROVADA', curriculos: { some: { fluxo: 'AGUARDANDO_SUPERVISOR', removidoEm: null } } } }) : 0,
    perm.pedir ? prisma.vagaSolicitacao.count({ where: { ...escopo, status: 'DEVOLVIDA' } }) : 0,
  ]);
  return {
    aguardando: pendentes.length,
    foraDoPrazo: pendentes.filter((p) => foraDoPrazo(p.enviadoParaAprovacaoEm, agora)).length,
    maisAntigaHa: pendentes[0] ? duracao(agora.getTime() - pendentes[0].enviadoParaAprovacaoEm.getTime()) : null,
    curriculos,
    devolvidas,
  };
}
