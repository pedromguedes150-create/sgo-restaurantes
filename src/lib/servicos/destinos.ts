import { prisma } from '@/lib/db/prisma';
import { audit } from '@/lib/audit';
import { cifraDisponivel, cifrar, decifrar } from '@/lib/servicos/cifra';
import { ehTipo, lerUrlBase, TIPOS, TIPOS_DE_SERVICO_RESERVA, type TipoDePedido } from '@/lib/servicos/regras';
import type { Credencial } from '@/lib/servicos/adaptador';
import type { SessionUser } from '@/lib/auth/session';

/**
 * OS DESTINOS dos pedidos de serviço: uma linha por tipo, ligada ou desligada.
 * Só ADMIN/CEO mexem. A chave entra, é cifrada e nunca mais é mostrada — a
 * tela vê só "chave cadastrada em dd/mm".
 */
type Ctx = { ip?: string | null; userAgent?: string | null };
export type Resultado = { ok: true } | { ok: false; status: number; error: string };
const podeConfigurar = (u: SessionUser) => u.role === 'ADMIN' || u.role === 'CEO';

/** Cria as três linhas na primeira leitura (Manutenção nasce exigindo foto: é regra do SGE). */
export async function garantirDestinos(): Promise<void> {
  const tem = new Set((await prisma.servicoDestino.findMany({ select: { tipo: true } })).map((d) => d.tipo));
  const faltam = TIPOS.filter((t) => !tem.has(t.tipo));
  if (faltam.length) await prisma.servicoDestino.createMany({ data: faltam.map((t) => ({ tipo: t.tipo, fotoObrigatoria: t.tipo === 'MANUTENCAO' })), skipDuplicates: true });
}

export interface DestinoDTO {
  tipo: TipoDePedido; ativo: boolean; urlBase: string | null; temChave: boolean; chaveEm: string | null;
  fotoObrigatoria: boolean; prazoAvaliacaoDias: number; notaMinima: number;
}

export async function listarDestinos(): Promise<DestinoDTO[]> {
  await garantirDestinos();
  const ds = await prisma.servicoDestino.findMany();
  return TIPOS.map((t) => {
    const d = ds.find((x) => x.tipo === t.tipo);
    return {
      tipo: t.tipo, ativo: Boolean(d?.ativo), urlBase: d?.urlBase ?? null, temChave: Boolean(d?.chaveCifrada), chaveEm: d?.chaveEm?.toISOString() ?? null,
      fotoObrigatoria: d?.fotoObrigatoria ?? t.tipo === 'MANUTENCAO', prazoAvaliacaoDias: d?.prazoAvaliacaoDias ?? 7, notaMinima: d?.notaMinima ?? 3,
    };
  });
}

/** O que a tela de "Novo pedido" precisa saber de cada tipo — sem URL e sem chave. */
export async function destinosParaATela(): Promise<{ tipo: TipoDePedido; ativo: boolean; fotoObrigatoria: boolean; tiposDeServico: string[] }[]> {
  await garantirDestinos();
  const ds = await prisma.servicoDestino.findMany({ select: { tipo: true, ativo: true, urlBase: true, chaveCifrada: true, fotoObrigatoria: true, opcoes: true } });
  return TIPOS.map((t) => {
    const d = ds.find((x) => x.tipo === t.tipo);
    return { tipo: t.tipo, ativo: Boolean(d?.ativo && d.urlBase && d.chaveCifrada), fotoObrigatoria: Boolean(d?.fotoObrigatoria), tiposDeServico: t.tipo === 'MEIO_AMBIENTE' ? tiposDeServico(d?.opcoes) : [] };
  });
}

/** Os tipos de serviço do Meio Ambiente para restaurante: do `/opcoes` guardado, ou a reserva. */
export function tiposDeServico(opcoes: unknown): string[] {
  const tipos = opcoes && typeof opcoes === 'object' ? (opcoes as Record<string, unknown>).tipos : null;
  const lista = tipos && typeof tipos === 'object' ? (tipos as Record<string, unknown>).RESTAURANTE : null;
  const ok = Array.isArray(lista) ? lista.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).map((x) => x.trim().slice(0, 120)) : [];
  return ok.length ? ok : [...TIPOS_DE_SERVICO_RESERVA];
}

/** A credencial de um destino LIGADO e completo; nulo = o pedido espera. */
export async function credencialDe(tipo: string): Promise<(Credencial & { notaMinima: number; prazoAvaliacaoDias: number }) | null> {
  const d = await prisma.servicoDestino.findUnique({ where: { tipo } });
  if (!d?.ativo || !d.urlBase) return null;
  const chave = decifrar(d.chaveCifrada);
  if (!chave) return null;
  return { urlBase: d.urlBase, chave, notaMinima: d.notaMinima, prazoAvaliacaoDias: d.prazoAvaliacaoDias };
}

export async function salvarDestino(user: SessionUser, d: Record<string, unknown>, ctx: Ctx = {}): Promise<Resultado> {
  if (!podeConfigurar(user)) return { ok: false, status: 403, error: 'Só o Administrador configura os destinos.' };
  if (!ehTipo(d.tipo)) return { ok: false, status: 400, error: 'Tipo inválido.' };
  await garantirDestinos();
  const atual = await prisma.servicoDestino.findUnique({ where: { tipo: d.tipo } });
  if (!atual) return { ok: false, status: 404, error: 'Destino não encontrado.' };

  const ativo = d.ativo === true;
  const urlBruta = typeof d.urlBase === 'string' ? d.urlBase.trim() : '';
  let urlBase: string | null = atual.urlBase;
  if (urlBruta) { const u = lerUrlBase(urlBruta); if ('erro' in u) return { ok: false, status: 400, error: u.erro }; urlBase = u.url; }
  else if (d.urlBase === '') urlBase = null;

  const chaveNova = typeof d.chave === 'string' ? d.chave.trim() : '';
  let chaveCifrada = atual.chaveCifrada;
  let chaveEm = atual.chaveEm;
  if (chaveNova) {
    if (chaveNova.length < 8 || /\s/.test(chaveNova)) return { ok: false, status: 400, error: 'Chave inválida: cole a chave inteira, sem espaços.' };
    if (!cifraDisponivel()) return { ok: false, status: 500, error: 'O servidor não tem como guardar a chave com segurança. Avise o suporte.' };
    chaveCifrada = cifrar(chaveNova);
    chaveEm = new Date();
  }
  if (ativo && !urlBase) return { ok: false, status: 400, error: 'Para ligar o destino, informe a URL base.' };
  if (ativo && !chaveCifrada) return { ok: false, status: 400, error: 'Para ligar o destino, cadastre a chave.' };

  const prazo = Number(d.prazoAvaliacaoDias ?? atual.prazoAvaliacaoDias);
  const minima = Number(d.notaMinima ?? atual.notaMinima);
  if (!Number.isInteger(prazo) || prazo < 1 || prazo > 60) return { ok: false, status: 400, error: 'Prazo de avaliação: de 1 a 60 dias.' };
  if (!Number.isInteger(minima) || minima < 1 || minima > 5) return { ok: false, status: 400, error: 'Nota mínima: de 1 a 5.' };
  const fotoObrigatoria = typeof d.fotoObrigatoria === 'boolean' ? d.fotoObrigatoria : atual.fotoObrigatoria;

  await prisma.servicoDestino.update({ where: { tipo: d.tipo }, data: { ativo, urlBase, chaveCifrada, chaveEm, fotoObrigatoria, prazoAvaliacaoDias: prazo, notaMinima: minima } });
  /* Ligou: o que esperava a configuração volta para a fila na hora. */
  if (ativo) await prisma.servicoPedido.updateMany({ where: { tipo: d.tipo, situacao: 'AGUARDANDO_DESTINO' }, data: { situacao: 'ENVIANDO', envioSituacao: 'NA_FILA', envioProximaEm: null, envioMotivo: null, envioDesde: new Date() } });
  await audit({ userId: user.id, action: 'SERVICE_DESTINATION_SAVE', module: 'SERVICE_REQUESTS', entity: 'servico_destino', entityId: d.tipo, metadata: { ativo, urlBase, chaveTrocada: Boolean(chaveNova), fotoObrigatoria, prazo, minima }, ...ctx });
  return { ok: true };
}

/** O de-para de uma unidade num destino. Vazio = apaga (vale o nome do cadastro). */
export async function salvarDePara(user: SessionUser, d: Record<string, unknown>, ctx: Ctx = {}): Promise<Resultado> {
  if (!podeConfigurar(user)) return { ok: false, status: 403, error: 'Só o Administrador configura os destinos.' };
  const unitId = typeof d.unitId === 'string' ? d.unitId : '';
  if (!ehTipo(d.tipo) || !unitId) return { ok: false, status: 400, error: 'Dados inválidos.' };
  if (!(await prisma.unit.findUnique({ where: { id: unitId }, select: { id: true } }))) return { ok: false, status: 404, error: 'Unidade não encontrada.' };
  const nome = typeof d.nome === 'string' ? d.nome.trim().slice(0, 160) : '';
  const chave = { tipo_unitId: { tipo: d.tipo, unitId } };
  if (!nome) await prisma.servicoDestinoUnidade.deleteMany({ where: { tipo: d.tipo, unitId } });
  else await prisma.servicoDestinoUnidade.upsert({ where: chave, create: { tipo: d.tipo, unitId, nomeNoDestino: nome }, update: { nomeNoDestino: nome } });
  await audit({ userId: user.id, unitId, action: 'SERVICE_DESTINATION_UNIT', module: 'SERVICE_REQUESTS', entity: 'servico_destino_unidade', entityId: `${d.tipo}:${unitId}`, metadata: { nome: nome || null }, ...ctx });
  return { ok: true };
}

export async function listarDePara(): Promise<{ tipo: string; unitId: string; nomeNoDestino: string }[]> {
  return prisma.servicoDestinoUnidade.findMany();
}
