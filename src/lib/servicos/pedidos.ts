import { prisma } from '@/lib/db/prisma';
import { audit } from '@/lib/audit';
import { canAccessUnit, unitScopeWhere } from '@/lib/scope/unit-scope';
import { isFullAccess, permissoesEfetivasDoRequest } from '@/lib/permissions';
import { removeUpload, saveEvidence } from '@/lib/uploads';
import { garantirDestinos } from '@/lib/servicos/destinos';
import {
  codigoDoPedido, FOTO_MAX_BYTES, FOTOS_MAX, lerAvaliacao, lerPedido, podeAvaliar, podeCancelar, rotuloDoTipo,
  type PodeAvaliar,
} from '@/lib/servicos/regras';
import type { SessionUser } from '@/lib/auth/session';
import type { Prisma } from '@prisma/client';

/**
 * PEDIDOS DE SERVIÇO — o lado do SGO (servidor). O pedido é gravado PRIMEIRO
 * aqui, com número próprio, e só depois a fila (`fila.ts`) leva ao sistema da
 * área: quem pede vê o número na hora, mesmo com o destino fora do ar.
 */
type Ctx = { ip?: string | null; userAgent?: string | null };
export type Resultado<T = object> = ({ ok: true } & T) | { ok: false; status: number; error: string; erros?: Record<string, string> };

export interface Permissoes { ver: boolean; pedir: boolean; admin: boolean }

export async function permissoesDeServicos(user: SessionUser): Promise<Permissoes> {
  if (isFullAccess(user.role)) return { ver: true, pedir: true, admin: true };
  const p = await permissoesEfetivasDoRequest(user.role);
  return { ver: Boolean(p.SERVICE_REQUESTS?.canView), pedir: Boolean(p.SERVICE_REQUESTS?.canEdit), admin: false };
}

/** A foto é conferida pelos primeiros bytes, não pelo nome: JPG, PNG, WEBP ou HEIC. */
function ehImagem(b: Buffer): boolean {
  if (b.length < 12) return false;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return true;
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return true;
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return true;
  return b.toString('ascii', 4, 8) === 'ftyp' && /^(heic|heix|hevc|mif1|msf1|heif)/.test(b.toString('ascii', 8, 12));
}

/** O último telefone que este usuário informou num pedido (o cadastro do usuário não tem telefone). */
export async function ultimoTelefone(userId: string): Promise<string | null> {
  const p = await prisma.servicoPedido.findFirst({ where: { solicitanteId: userId, telefone: { not: null } }, orderBy: { createdAt: 'desc' }, select: { telefone: true } });
  return p?.telefone ?? null;
}

export async function criarPedido(user: SessionUser, corpo: Record<string, unknown>, arquivos: File[], ctx: Ctx = {}): Promise<Resultado<{ id: string; codigo: string }>> {
  const perm = await permissoesDeServicos(user);
  if (!perm.pedir) return { ok: false, status: 403, error: 'Você não tem permissão para abrir pedido de serviço.' };
  await garantirDestinos();
  const destino = typeof corpo.tipo === 'string' ? await prisma.servicoDestino.findUnique({ where: { tipo: corpo.tipo } }) : null;
  const { dados, erros } = lerPedido(corpo, { fotos: arquivos.length, fotoObrigatoria: Boolean(destino?.fotoObrigatoria) });
  if (!dados) return { ok: false, status: 400, error: Object.values(erros)[0] ?? 'Confira os campos.', erros };
  if (!canAccessUnit(user, dados.unitId)) return { ok: false, status: 403, error: 'Você não tem acesso a esta unidade.' };
  const unidade = await prisma.unit.findFirst({ where: { id: dados.unitId, active: true }, select: { id: true } });
  if (!unidade) return { ok: false, status: 404, error: 'Unidade não encontrada.' };
  /* Tipo desligado não aceita pedido NOVO (a tela mostra "Em breve"). */
  if (!destino?.ativo || !destino.urlBase || !destino.chaveCifrada) return { ok: false, status: 409, error: `Em breve: por enquanto, fale com ${rotuloDoTipo(dados.tipo)} diretamente.` };

  /* As fotos só são gravadas depois de tudo conferido; se algo falhar adiante, saem do volume. */
  const fotos: string[] = [];
  try {
    for (const [i, f] of arquivos.slice(0, FOTOS_MAX).entries()) {
      if (f.size > FOTO_MAX_BYTES) throw new Error(`Foto ${i + 1}: passa de 5 MB.`);
      if (!ehImagem(Buffer.from(await f.slice(0, 16).arrayBuffer()))) throw new Error(`Foto ${i + 1}: o arquivo não é uma imagem (JPG, PNG, WEBP ou HEIC).`);
      fotos.push(await saveEvidence(f, dados.unitId, `servico-${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${i}`));
    }
    const p = await prisma.servicoPedido.create({
      data: {
        tipo: dados.tipo, unitId: dados.unitId, setor: dados.setor, tipoServico: dados.tipoServico, onde: dados.onde, descricao: dados.descricao,
        prioridade: dados.prioridade, fotos, solicitanteId: user.id, solicitanteNome: user.name, telefone: dados.telefone,
        eventos: { create: { tipo: 'CRIADO', descricao: `Pedido aberto por ${user.name}.` } },
      },
      select: { id: true, number: true },
    });
    await audit({ userId: user.id, unitId: dados.unitId, action: 'SERVICE_REQUEST_CREATE', module: 'SERVICE_REQUESTS', entity: 'servico_pedido', entityId: p.id, metadata: { tipo: dados.tipo, prioridade: dados.prioridade, fotos: fotos.length }, ...ctx });
    return { ok: true, id: p.id, codigo: codigoDoPedido(p.number) };
  } catch (e) {
    for (const f of fotos) await removeUpload(f).catch(() => {});
    if (e instanceof Error && e.message.startsWith('Foto ')) return { ok: false, status: 400, error: e.message, erros: { fotos: e.message } };
    throw e;
  }
}

const SELECAO = { unit: { select: { name: true } } } satisfies Prisma.ServicoPedidoInclude;
export type PedidoDaLista = Prisma.ServicoPedidoGetPayload<{ include: typeof SELECAO }>;
export const LIMITE_DA_LISTA = 500;

/** `meus` = os que EU abri; senão, todos das unidades ao meu alcance (o escopo vai no where, sempre). */
export async function listarPedidos(user: SessionUser, o: { meus: boolean }): Promise<PedidoDaLista[]> {
  return prisma.servicoPedido.findMany({
    where: { AND: [unitScopeWhere(user, 'unitId'), o.meus ? { solicitanteId: user.id } : {}] },
    include: SELECAO, orderBy: { createdAt: 'desc' }, take: LIMITE_DA_LISTA,
  });
}

export async function getPedido(user: SessionUser, id: string) {
  const p = await prisma.servicoPedido.findUnique({ where: { id }, include: { ...SELECAO, eventos: { orderBy: { createdAt: 'asc' } } } });
  if (!p || !canAccessUnit(user, p.unitId)) return null;
  return p;
}

/** Quantos pedidos MEUS esperam avaliação (o selo "para avaliar"). */
export async function paraAvaliar(user: SessionUser): Promise<number> {
  return prisma.servicoPedido.count({ where: { solicitanteId: user.id, situacao: 'AGUARDANDO_AVALIACAO', avaliacaoSituacao: null } });
}

async function carregar(user: SessionUser, id: string) {
  const p = await prisma.servicoPedido.findUnique({ where: { id } });
  if (!p || !canAccessUnit(user, p.unitId)) return null;
  return p;
}

export async function cancelarPedido(user: SessionUser, id: string, motivoBruto: unknown, ctx: Ctx = {}): Promise<Resultado> {
  const p = await carregar(user, id);
  if (!p) return { ok: false, status: 404, error: 'Pedido não encontrado.' };
  const perm = await permissoesDeServicos(user);
  if (p.solicitanteId !== user.id && !perm.admin) return { ok: false, status: 403, error: 'Só quem pediu cancela.' };
  const motivo = typeof motivoBruto === 'string' ? motivoBruto.trim().slice(0, 500) : '';
  if (motivo.length < 5) return { ok: false, status: 400, error: 'Diga o motivo do cancelamento.' };
  if (!podeCancelar(p)) return { ok: false, status: 409, error: `O pedido já está com ${rotuloDoTipo(p.tipo)}. Para cancelar, fale com a área.` };
  /* A condição vai no where: se a fila entregou o pedido neste instante, o cancelamento não passa. */
  const r = await prisma.servicoPedido.updateMany({
    where: { id, envioSituacao: { not: 'ENVIADO' }, situacao: { in: ['ENVIANDO', 'AGUARDANDO_DESTINO', 'ERRO_NO_ENVIO'] } },
    data: { situacao: 'CANCELADO_NO_SGO', envioSituacao: 'ERRO', envioProximaEm: null, motivoCancelamento: motivo, canceladoPorNome: user.name, canceladoEm: new Date() },
  });
  if (r.count === 0) return { ok: false, status: 409, error: 'O pedido acabou de ser entregue. Para cancelar, fale com a área.' };
  await prisma.servicoPedidoEvento.create({ data: { pedidoId: id, tipo: 'CANCELADO', descricao: `Cancelado por ${user.name}: ${motivo}` } });
  await audit({ userId: user.id, unitId: p.unitId, action: 'SERVICE_REQUEST_CANCEL', module: 'SERVICE_REQUESTS', entity: 'servico_pedido', entityId: id, metadata: { motivo }, ...ctx });
  return { ok: true };
}

const MENSAGEM: Record<Exclude<PodeAvaliar, 'SIM'>, string> = {
  PRAZO_ENCERRADO: 'Prazo de avaliação encerrado.',
  NAO_E_SEU: 'Só quem pediu avalia.',
  NAO_CONCLUIDO: 'O serviço ainda não foi concluído.',
  JA_ENVIADA: 'A avaliação já foi enviada.',
};

/** Grava a avaliação e põe na fila: quem leva ao destino é a `fila.ts` (e é ela que reabre se a nota for baixa). */
export async function avaliarPedido(user: SessionUser, id: string, corpo: Record<string, unknown>, ctx: Ctx = {}): Promise<Resultado> {
  const p = await carregar(user, id);
  if (!p) return { ok: false, status: 404, error: 'Pedido não encontrado.' };
  const perm = await permissoesDeServicos(user);
  const destino = await prisma.servicoDestino.findUnique({ where: { tipo: p.tipo }, select: { notaMinima: true, prazoAvaliacaoDias: true } });
  const pode = podeAvaliar(p, { id: user.id, admin: perm.admin }, destino?.prazoAvaliacaoDias ?? 7, new Date());
  if (pode !== 'SIM') return { ok: false, status: pode === 'NAO_E_SEU' ? 403 : 409, error: MENSAGEM[pode] };
  const a = lerAvaliacao(corpo, destino?.notaMinima ?? 3);
  if ('erro' in a) return { ok: false, status: 400, error: a.erro };
  const r = await prisma.servicoPedido.updateMany({
    where: { id, situacao: 'AGUARDANDO_AVALIACAO', OR: [{ avaliacaoSituacao: null }, { avaliacaoSituacao: 'ERRO' }] },
    data: { avaliacaoNota: a.nota, avaliacaoComentario: a.comentario, avaliacaoPorId: user.id, avaliacaoPorNome: user.name, avaliacaoEm: new Date(), avaliacaoSituacao: 'NA_FILA', avaliacaoTentativas: 0, avaliacaoMotivo: null, avaliacaoProximaEm: null },
  });
  if (r.count === 0) return { ok: false, status: 409, error: MENSAGEM.JA_ENVIADA };
  await prisma.servicoPedidoEvento.create({ data: { pedidoId: id, tipo: 'AVALIADO', descricao: `${user.name} avaliou com nota ${a.nota}.` } });
  await audit({ userId: user.id, unitId: p.unitId, action: 'SERVICE_REQUEST_RATE', module: 'SERVICE_REQUESTS', entity: 'servico_pedido', entityId: id, metadata: { nota: a.nota }, ...ctx });
  return { ok: true };
}

/** "Tentar de novo" (administrador): devolve à fila o pedido — ou a avaliação — que parou em erro. */
export async function tentarDeNovo(user: SessionUser, id: string, ctx: Ctx = {}): Promise<Resultado> {
  if (!isFullAccess(user.role)) return { ok: false, status: 403, error: 'Só o Administrador reenvia.' };
  const p = await carregar(user, id);
  if (!p) return { ok: false, status: 404, error: 'Pedido não encontrado.' };
  if (p.situacao === 'ERRO_NO_ENVIO' || p.situacao === 'AGUARDANDO_DESTINO') {
    await prisma.servicoPedido.update({ where: { id }, data: { situacao: 'ENVIANDO', envioSituacao: 'NA_FILA', envioTentativas: 0, envioProximaEm: null, envioMotivo: null, envioDesde: new Date() } });
  } else if (p.avaliacaoSituacao === 'ERRO') {
    await prisma.servicoPedido.update({ where: { id }, data: { avaliacaoSituacao: 'NA_FILA', avaliacaoTentativas: 0, avaliacaoProximaEm: null, avaliacaoMotivo: null, avaliacaoEm: new Date() } });
  } else {
    return { ok: false, status: 409, error: 'Este pedido não está em erro.' };
  }
  await prisma.servicoPedidoEvento.create({ data: { pedidoId: id, tipo: 'TENTAR', descricao: `${user.name} mandou tentar de novo.` } });
  await audit({ userId: user.id, unitId: p.unitId, action: 'SERVICE_REQUEST_RETRY', module: 'SERVICE_REQUESTS', entity: 'servico_pedido', entityId: id, ...ctx });
  return { ok: true };
}
