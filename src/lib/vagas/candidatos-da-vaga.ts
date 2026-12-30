import { prisma } from '@/lib/db/prisma';
import { audit } from '@/lib/audit';
import { notifyUsers } from '@/lib/notifications';
import type { SessionUser } from '@/lib/auth/session';
import type { RequestContext } from '@/lib/auth/service';
import { canEditModule } from '@/lib/permissions';
import { getCandidato, lerCandidatosDaUnidade, unidadeDoUsuario } from '@/lib/candidatos/rh';
import { codigoDaVaga, numeroDaVaga } from '@/lib/vagas/regras';
import {
  colaboradorQuePreenche, deveAvisar, escolherVaga, faseDoCandidato, inicioDoProcesso, ocupaLugar, rotuloDaFase, situarVaga, ultimoMovimento,
  type CandidatoLido, type Fase, type LigacaoAtual, type Origem, type VagaParaLigar,
} from '@/lib/vagas/vaga-candidatos';

/**
 * A VAGA ACOMPANHA O CANDIDATO (v1.261.0 — item 19 do padrão do RH). Só servidor.
 *
 * A cada 10 min (e logo depois de uma ação na ficha) lê as duas listas de
 * candidatos do RH por unidade, decide qual vaga cada um preenche, grava a
 * ligação em `vaga_candidatos` e move a vaga (em seleção → candidato aprovado →
 * em admissão → concluída). Toda regra é de `vaga-candidatos.ts` (pura).
 *
 * - Leitura do RH com falha não grava nada (a unidade é pulada inteira).
 * - A ficha do candidato segue só no RH: aqui ficam nome, cargo e fase.
 */

const CHAVE_LIDAS = 'VAGAS_CANDIDATOS_LIDAS';
const link = (id: string) => `/modulos/vagas/${id}`;

const EVENTO: Record<string, { tipo: string; titulo: string; frase: (nome: string) => string; supervisor?: boolean }> = {
  em_selecao: { tipo: 'RH_EM_SELECAO', titulo: 'Vaga em seleção', frase: (n) => `${n} está em seleção no RH para esta vaga.` },
  candidato_aprovado: { tipo: 'RH_CANDIDATO_APROVADO', titulo: 'Candidato aprovado', frase: (n) => `${n} foi aprovado e segue para a documentação.`, supervisor: true },
  em_admissao: { tipo: 'RH_EM_ADMISSAO', titulo: 'Admissão em andamento', frase: (n) => `${n} está em admissão.`, supervisor: true },
  concluida: { tipo: 'RH_CONCLUIDA', titulo: 'Contratação concluída', frase: () => 'Todos os lugares da vaga foram preenchidos.', supervisor: true },
};

async function unidadesJaLidas(): Promise<Record<string, string>> {
  const s = await prisma.appSetting.findUnique({ where: { key: CHAVE_LIDAS } });
  try { const o = s ? JSON.parse(s.value) : {}; return o && typeof o === 'object' ? (o as Record<string, string>) : {}; } catch { return {}; }
}
async function marcarLida(unitId: string, agora: Date): Promise<void> {
  const lidas = await unidadesJaLidas();
  if (lidas[unitId]) return;
  lidas[unitId] = agora.toISOString();
  const value = JSON.stringify(lidas);
  await prisma.appSetting.upsert({ where: { key: CHAVE_LIDAS }, create: { key: CHAVE_LIDAS, value }, update: { value } });
}

export interface ResultadoDaUnidade { unitId: string; lida: boolean; ligados: number; movidas: number; concluidas: number }

/** UMA unidade. `lida: false` = o RH não respondeu (ou a unidade não tem CNPJ): nada foi gravado. */
export async function sincronizarUnidade(unitId: string, agora: Date = new Date()): Promise<ResultadoDaUnidade> {
  const nada: ResultadoDaUnidade = { unitId, lida: false, ligados: 0, movidas: 0, concluidas: 0 };
  const linhas = await prisma.vagaSolicitacao.findMany({
    where: { unitId, excluidaEm: null, status: { in: ['APROVADA', 'CONCLUIDA'] }, rhChegouEm: { not: null } },
    select: { id: true, number: true, unitId: true, status: true, createdAt: true, quantidade: true, cargoResumo: true, posicoes: { select: { cargo: true } }, curriculos: { where: { removidoEm: null }, select: { nomeArquivo: true } } },
  });
  if (!linhas.some((v) => v.status === 'APROVADA')) return nada;

  const lidos = await lerCandidatosDaUnidade(unitId);
  if (!lidos) return nada;

  const vagas: VagaParaLigar[] = linhas.map((v) => ({
    id: v.id, number: v.number, unitId: v.unitId, status: v.status, createdAt: v.createdAt.toISOString(), quantidade: v.quantidade,
    cargos: v.posicoes.length ? v.posicoes.map((p) => p.cargo) : [v.cargoResumo], curriculos: v.curriculos.map((c) => c.nomeArquivo),
  }));
  const primeira = !(await unidadesJaLidas())[unitId];

  const candidatos = new Map<string, CandidatoLido>();
  const ler = (xs: typeof lidos.emAndamento, encerrado: boolean) => {
    for (const c of xs) if (!candidatos.has(c.candidatoId)) candidatos.set(c.candidatoId, { candidatoId: c.candidatoId, nome: c.nome, cargo: c.cargo, etapa: c.etapa, situacao: c.situacao, reprovado: c.reprovado, etapas: c.etapas, encerrado, sgoVagaId: c.vaga?.sgoVagaId ?? null });
  };
  ler(lidos.emAndamento, false);
  ler(lidos.encerrados, true);

  const existentes = await prisma.vagaCandidato.findMany({ where: { unitId } });
  const porCandidato = new Map(existentes.map((e) => [e.candidatoId, e]));
  const ocupados: Record<string, number> = {};
  for (const e of existentes) if (ocupaLugar(e.fase) || e.colaboradorId) ocupados[e.vagaId] = (ocupados[e.vagaId] ?? 0) + 1;

  const colaboradores = (await prisma.collaborator.findMany({ where: { active: true, units: { some: { unitId } } }, select: { id: true, name: true, hireDate: true, hireDateManual: true } }))
    .map((k) => ({ id: k.id, nome: k.name, admissao: k.hireDateManual ?? k.hireDate }));

  /* Quem já tem ligação primeiro (não perde o lugar); depois, o processo mais antigo. */
  const ordem = [...candidatos.values()].sort((a, b) => Number(porCandidato.has(b.candidatoId)) - Number(porCandidato.has(a.candidatoId)) || (inicioDoProcesso(a.etapas) ?? '9').localeCompare(inicioDoProcesso(b.etapas) ?? '9'));

  let ligados = 0;
  const tocadas = new Set<string>();
  const movimento = new Map<string, string | null>();
  for (const c of ordem) {
    const fase = faseDoCandidato(c);
    const antes = porCandidato.get(c.candidatoId) ?? null;
    if (antes && (ocupaLugar(antes.fase) || antes.colaboradorId)) ocupados[antes.vagaId] = Math.max(0, (ocupados[antes.vagaId] ?? 0) - 1);
    const atual: LigacaoAtual | null = antes ? { vagaId: antes.vagaId, origem: antes.origem as Origem, fase: antes.fase } : null;
    const escolha = escolherVaga({ ...c, unitId }, fase, vagas, atual, ocupados, numeroDaVaga);
    if (!escolha) continue;
    const inicio = inicioDoProcesso(c.etapas);
    const colaboradorId = fase === 'CONTRATADO' || fase === 'SAIU' ? null : colaboradorQuePreenche(c.nome, inicio, colaboradores);
    if (ocupaLugar(fase) || colaboradorId) ocupados[escolha.vagaId] = (ocupados[escolha.vagaId] ?? 0) + 1;
    const mudouDeFase = !antes || antes.fase !== fase || Boolean(antes.colaboradorId) !== Boolean(colaboradorId);
    const dados = {
      vagaId: escolha.vagaId, origem: escolha.origem, nome: c.nome, cargo: c.cargo, fase, etapa: c.etapa || null,
      inicioDoProcesso: inicio ? new Date(inicio) : null, colaboradorId, vistoEm: agora, ...(mudouDeFase ? { faseEm: agora } : {}),
    };
    if (!antes) {
      await prisma.vagaCandidato.create({ data: { unitId, candidatoId: c.candidatoId, ...dados } });
      await prisma.vagaEvento.create({ data: { vagaId: escolha.vagaId, tipo: 'CANDIDATO_LIGADO', origem: 'CANDIDATOS', descricao: `${c.nome} (${rotuloDaFase(fase)}) passou a acompanhar esta vaga.`, usuarioNome: 'SGO', createdAt: agora } });
      ligados++;
    } else {
      await prisma.vagaCandidato.update({ where: { id: antes.id }, data: dados });
      if (antes.vagaId !== escolha.vagaId) tocadas.add(antes.vagaId);
      if (antes.fase !== fase && fase === 'SAIU') await prisma.vagaEvento.create({ data: { vagaId: escolha.vagaId, tipo: 'CANDIDATO_SAIU', origem: 'CANDIDATOS', descricao: `${c.nome} saiu do processo.`, usuarioNome: 'SGO', createdAt: agora } });
    }
    tocadas.add(escolha.vagaId);
    movimento.set(c.nome, ultimoMovimento(c.etapas));
  }

  /* Onde cada vaga ABERTA ficou. */
  let movidas = 0, concluidas = 0;
  const abertas = await prisma.vagaSolicitacao.findMany({
    where: { id: { in: [...tocadas] }, status: 'APROVADA', excluidaEm: null },
    select: { id: true, number: true, quantidade: true, cargoResumo: true, rhSituacao: true, rhSituacaoEm: true, rhSituacaoOrigem: true, createdById: true, decididoPorId: true, candidatos: { select: { nome: true, fase: true, faseEm: true, colaboradorId: true } } },
  });
  for (const v of abertas) {
    const s = situarVaga(
      { quantidade: v.quantidade, rhSituacao: v.rhSituacao, rhSituacaoEm: v.rhSituacaoEm?.toISOString() ?? null, rhSituacaoOrigem: v.rhSituacaoOrigem },
      v.candidatos.map((c) => ({ nome: c.nome, fase: c.fase, faseEm: c.faseEm.toISOString(), preenchidoPorColaborador: Boolean(c.colaboradorId) })),
    );
    if (!s.situacao || !s.gravar) continue;
    const fecha = s.situacao === 'concluida';
    const r = await prisma.vagaSolicitacao.updateMany({
      where: { id: v.id, status: 'APROVADA', rhSituacao: v.rhSituacao },
      data: { rhSituacao: s.situacao, rhSituacaoEm: agora, rhSituacaoOrigem: 'CANDIDATOS', rhCandidato: s.candidato, ...(fecha ? { status: 'CONCLUIDA' } : {}) },
    });
    if (r.count === 0) continue;
    const e = EVENTO[s.situacao];
    const nome = s.candidato ?? 'O candidato';
    const descricao = `${e.frase(nome)} (${s.lugares.ocupados} de ${s.lugares.pedidos} lugar(es) com candidato; ${s.lugares.contratados} contratado(s).)`;
    await prisma.vagaEvento.create({ data: { vagaId: v.id, tipo: e.tipo, origem: 'CANDIDATOS', descricao, usuarioNome: 'SGO', dados: { situacao: s.situacao, candidato: s.candidato, origem: 'CANDIDATOS' }, createdAt: agora } });
    movidas++;
    if (fecha) concluidas++;
    if (!deveAvisar(primeira, s.candidato ? movimento.get(s.candidato) ?? null : null, agora)) continue;
    const ids = [...new Set([v.createdById, ...(e.supervisor ? [v.decididoPorId] : [])].filter((x): x is string => Boolean(x)))];
    if (ids.length) await notifyUsers(ids, { title: e.titulo, body: `${codigoDaVaga(v.number)} (${v.cargoResumo}): ${descricao}`.slice(0, 300), link: link(v.id), module: 'VAGAS' });
  }

  await marcarLida(unitId, agora);
  return { unitId, lida: true, ligados, movidas, concluidas };
}

export interface Rodada { unidades: number; lidas: number; ligados: number; movidas: number; concluidas: number }

/** Todas as unidades com vaga aberta no RH (ou só as pedidas). Falha de uma não derruba as outras. */
export async function sincronizarCandidatosDasVagas(opts: { unitIds?: string[]; agora?: Date } = {}): Promise<Rodada> {
  const agora = opts.agora ?? new Date();
  const grupos = await prisma.vagaSolicitacao.groupBy({ by: ['unitId'], where: { excluidaEm: null, status: 'APROVADA', rhChegouEm: { not: null }, ...(opts.unitIds ? { unitId: { in: opts.unitIds } } : {}) } });
  const r: Rodada = { unidades: grupos.length, lidas: 0, ligados: 0, movidas: 0, concluidas: 0 };
  for (const g of grupos) {
    try {
      const u = await sincronizarUnidade(g.unitId, agora);
      if (u.lida) r.lidas++;
      r.ligados += u.ligados; r.movidas += u.movidas; r.concluidas += u.concluidas;
    } catch (e) { console.error('[vagas] falha ao acompanhar os candidatos da unidade:', e instanceof Error ? e.message : 'erro'); }
  }
  return r;
}

/* ───────────────────────── leitura para as telas ───────────────────────── */

export interface CandidatoDaVaga { candidatoId: string; unitId: string; nome: string; cargo: string; fase: Fase | null; origem: Origem; etapa: string | null; jaColaborador: boolean; faseEm: string }

/** Os candidatos ligados a cada vaga (do banco: a tela não espera o RH). */
export async function candidatosDasVagas(vagaIds: string[]): Promise<Record<string, CandidatoDaVaga[]>> {
  if (vagaIds.length === 0) return {};
  const xs = await prisma.vagaCandidato.findMany({ where: { vagaId: { in: vagaIds } }, orderBy: [{ faseEm: 'desc' }] });
  const mapa: Record<string, CandidatoDaVaga[]> = {};
  for (const x of xs) (mapa[x.vagaId] ??= []).push({ candidatoId: x.candidatoId, unitId: x.unitId, nome: x.nome, cargo: x.cargo, fase: x.fase as Fase | null, origem: x.origem as Origem, etapa: x.etapa, jaColaborador: Boolean(x.colaboradorId), faseEm: x.faseEm.toISOString() });
  return mapa;
}

/** A vaga em que o candidato está ligado e as vagas da unidade que ele poderia preencher (para a ficha). */
export async function vagaDoCandidato(unitId: string, candidatoId: string): Promise<{ atual: { vagaId: string; origem: Origem } | null; opcoes: { id: string; rotulo: string }[] }> {
  const [l, vs] = await Promise.all([
    prisma.vagaCandidato.findUnique({ where: { unitId_candidatoId: { unitId, candidatoId } }, select: { vagaId: true, origem: true } }),
    prisma.vagaSolicitacao.findMany({ where: { unitId, excluidaEm: null, rhChegouEm: { not: null }, status: { in: ['APROVADA', 'CONCLUIDA'] } }, orderBy: { createdAt: 'desc' }, take: 100, select: { id: true, number: true, cargoResumo: true, status: true } }),
  ]);
  return {
    atual: l ? { vagaId: l.vagaId, origem: l.origem as Origem } : null,
    opcoes: vs.filter((v) => v.status === 'APROVADA' || v.id === l?.vagaId).map((v) => ({ id: v.id, rotulo: `${codigoDaVaga(v.number)} · ${v.cargoResumo}${v.status === 'CONCLUIDA' ? ' (concluída)' : ''}` })),
  };
}

/* ───────────────────────── ligação MANUAL (na ficha do candidato) ───────────────────────── */

export type Definida = { ok: true } | { ok: false; status: number; error: string };

/** O gerente diz qual vaga o candidato preenche (`vagaId` nulo desfaz a escolha manual). Vence o RH e a regra automática. */
export async function definirVagaDoCandidato(user: SessionUser, unitId: string, candidatoId: string, vagaId: string | null, ctx: Partial<RequestContext> = {}): Promise<Definida> {
  if (!(await canEditModule(user.role, 'CANDIDATOS'))) return { ok: false, status: 403, error: 'Seu perfil só pode consultar os candidatos.' };
  const u = await unidadeDoUsuario(user, unitId);
  if (!u) return { ok: false, status: 404, error: 'Candidato não encontrado nesta unidade.' };
  const agora = new Date();
  const antes = await prisma.vagaCandidato.findUnique({ where: { unitId_candidatoId: { unitId, candidatoId } } });

  if (!vagaId) {
    if (antes) {
      await prisma.vagaCandidato.delete({ where: { id: antes.id } });
      await prisma.vagaEvento.create({ data: { vagaId: antes.vagaId, tipo: 'CANDIDATO_VAGA', origem: 'SGO', descricao: `${user.name} tirou ${antes.nome} desta vaga.`, usuarioId: user.id, usuarioNome: user.name } });
    }
  } else {
    const v = await prisma.vagaSolicitacao.findFirst({ where: { id: vagaId, unitId, excluidaEm: null, rhChegouEm: { not: null }, status: { in: ['APROVADA', 'CONCLUIDA'] } }, select: { id: true } });
    if (!v) return { ok: false, status: 400, error: 'Escolha uma vaga desta unidade que já esteja no RH.' };
    const d = await getCandidato(user, unitId, candidatoId);
    if (!d.ok) return { ok: false, status: d.erro.status, error: d.erro.error };
    const c = d.candidato;
    const fase = faseDoCandidato({ etapa: c.etapa, situacao: c.situacao, reprovado: c.reprovado, etapas: c.etapas, encerrado: false });
    const inicio = inicioDoProcesso(c.etapas);
    const dados = { vagaId, origem: 'MANUAL', nome: c.nome, cargo: c.cargo, fase, etapa: c.etapa || null, inicioDoProcesso: inicio ? new Date(inicio) : null, vistoEm: agora };
    if (antes) await prisma.vagaCandidato.update({ where: { id: antes.id }, data: { ...dados, ...(antes.fase !== fase ? { faseEm: agora } : {}) } });
    else await prisma.vagaCandidato.create({ data: { unitId, candidatoId, ...dados } });
    if (antes?.vagaId !== vagaId) await prisma.vagaEvento.create({ data: { vagaId, tipo: 'CANDIDATO_VAGA', origem: 'SGO', descricao: `${user.name} ligou ${c.nome} a esta vaga.`, usuarioId: user.id, usuarioNome: user.name } });
  }
  await audit({ userId: user.id, unitId, action: 'VAGA_CANDIDATO_MANUAL', module: 'VAGAS', entity: 'candidato', entityId: candidatoId, metadata: { de: antes?.vagaId ?? null, para: vagaId }, ...ctx }).catch(() => {});
  /* Na hora: a vaga já reflete a escolha (RH fora do ar = a próxima rodada faz). */
  await sincronizarUnidade(unitId, agora).catch(() => {});
  return { ok: true };
}
