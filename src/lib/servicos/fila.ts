import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { prisma } from '@/lib/db/prisma';
import { notifyAdmins, notifyUsers } from '@/lib/notifications';
import { buscarDesde, buscarOpcoes, enviarAvaliacao, enviarPedido, type FotoParaEnviar } from '@/lib/servicos/adaptador';
import { credencialDe } from '@/lib/servicos/destinos';
import {
  areaDoTipo, classificar, codigoDoPedido, corpoDoPedido, esperaDaFila, filaEsgotada, foiReaberto, idExterno, itensDaConsulta,
  lerRetorno, rotuloDaSituacao, situacaoDoDestino, soDigitos, TIPOS,
} from '@/lib/servicos/regras';

/**
 * A FILA dos pedidos de serviço: leva o pedido ao sistema da área, leva a
 * avaliação, e pergunta ao destino o que mudou. Uma rodada por vez no processo;
 * nada aqui lança — a próxima rodada tenta de novo.
 *
 * Repete só em falha de rede, 408, 429 e 5xx (1 min, 5 min, 15 min e depois de
 * hora em hora, até 24 h). 400, 401 e 422 não se resolvem sozinhos: param em
 * "Erro no envio" e o administrador é avisado.
 */
let enviando = false;
let consultando = false;

const link = (id: string) => `/modulos/servicos/${id}`;
const evento = (pedidoId: string, tipo: string, descricao: string, dados?: object) =>
  prisma.servicoPedidoEvento.create({ data: { pedidoId, tipo, descricao: descricao.slice(0, 2000), ...(dados ? { dados } : {}) } });

const MIME: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic' };

/** As fotos do volume, para o corpo do envio. Foto que sumiu do disco fica de fora. */
async function lerFotos(caminhos: string[]): Promise<FotoParaEnviar[]> {
  const out: FotoParaEnviar[] = [];
  for (const [i, rel] of caminhos.entries()) {
    const segs = rel.split('/').filter(Boolean);
    if (segs[0] !== 'uploads' || segs.some((s) => s.includes('..'))) continue;
    try {
      const ext = (rel.split('.').pop() ?? 'jpg').toLowerCase();
      out.push({ nome: `foto-${i + 1}.${ext}`, mime: MIME[ext] ?? 'image/jpeg', conteudo: await readFile(path.join(process.cwd(), ...segs)) });
    } catch { /* sumiu do volume */ }
  }
  return out;
}

async function pararComErro(id: string, number: number, tipo: string, motivo: string, http: number | null, tentativas: number) {
  await prisma.servicoPedido.update({ where: { id }, data: { situacao: 'ERRO_NO_ENVIO', envioSituacao: 'ERRO', envioTentativas: tentativas, envioHttp: http, envioMotivo: motivo, envioProximaEm: null } });
  await evento(id, 'ERRO_ENVIO', `Não chegou n${areaDoTipo(tipo)}: ${motivo}`, { http });
  await notifyAdmins({ title: 'Pedido de serviço com erro no envio', body: `${codigoDoPedido(number)}: ${motivo}`.slice(0, 300), link: link(id), module: 'SERVICE_REQUESTS', nivel: 'IMPORTANTE' });
}

async function enviarUm(id: string, agora: Date): Promise<'ENVIADO' | 'ERRO' | 'FALHA' | 'ESPERA' | 'PULADO'> {
  const p = await prisma.servicoPedido.findUnique({ where: { id }, include: { unit: { select: { name: true, cnpj: true } } } });
  if (!p || (p.envioSituacao !== 'NA_FILA' && p.envioSituacao !== 'FALHA') || p.situacao === 'CANCELADO_NO_SGO') return 'PULADO';
  const cred = await credencialDe(p.tipo);
  if (!cred) {
    /* Destino desligado depois de o pedido nascer: espera, sem gastar tentativa nem se perder. */
    if (p.situacao !== 'AGUARDANDO_DESTINO') await prisma.servicoPedido.update({ where: { id }, data: { situacao: 'AGUARDANDO_DESTINO', envioMotivo: 'O destino deste tipo de pedido está desligado ou sem chave.' } });
    return 'ESPERA';
  }
  const dePara = await prisma.servicoDestinoUnidade.findUnique({ where: { tipo_unitId: { tipo: p.tipo, unitId: p.unitId } } });
  const corpo = corpoDoPedido({
    number: p.number, unidade: dePara?.nomeNoDestino ?? p.unit.name, cnpj: p.unit.cnpj, tipoServico: p.tipoServico,
    solicitanteNome: p.solicitanteNome, telefone: p.telefone, descricao: p.descricao, prioridade: p.prioridade, setor: p.setor, onde: p.onde,
  });
  const r = await enviarPedido(cred, corpo, await lerFotos(p.fotos));
  const c = 'rede' in r ? { situacao: 'FALHA' as const, motivo: r.rede } : classificar(r.status, r.corpo);
  const http = 'rede' in r ? null : r.status;
  const tentativas = p.envioTentativas + 1;

  if (c.situacao === 'ENVIADO') {
    const numero = typeof c.corpo.numero === 'string' ? c.corpo.numero.slice(0, 60) : null;
    /* Só entrega se ninguém cancelou enquanto a chamada estava no ar. */
    const ok = await prisma.servicoPedido.updateMany({
      where: { id, situacao: { not: 'CANCELADO_NO_SGO' } },
      data: { envioSituacao: 'ENVIADO', envioTentativas: tentativas, envioHttp: http, envioMotivo: null, envioProximaEm: null, enviadoEm: agora, situacao: situacaoDoDestino(c.corpo.situacao) ?? 'RECEBIDO', ...(numero ? { numeroDestino: numero } : {}) },
    });
    if (ok.count) await evento(id, 'ENVIADO', numero ? `Recebido pel${areaDoTipo(p.tipo)} com o número ${numero}.` : `Recebido pel${areaDoTipo(p.tipo)}.`, { http });
    return 'ENVIADO';
  }
  if (c.situacao === 'ERRO') { await pararComErro(id, p.number, p.tipo, c.motivo, http, tentativas); return 'ERRO'; }
  if (filaEsgotada(p.envioDesde, agora)) { await pararComErro(id, p.number, p.tipo, `24 horas tentando sem resposta. Último motivo: ${c.motivo}`, http, tentativas); return 'ERRO'; }
  await prisma.servicoPedido.update({ where: { id }, data: { envioSituacao: 'FALHA', envioTentativas: tentativas, envioHttp: http, envioMotivo: c.motivo, envioProximaEm: new Date(agora.getTime() + esperaDaFila(tentativas)) } });
  await evento(id, 'FALHA_ENVIO', `Tentativa ${tentativas} sem sucesso: ${c.motivo}`, { http });
  return 'FALHA';
}

async function avaliarUm(id: string, agora: Date): Promise<'ENVIADO' | 'ERRO' | 'FALHA' | 'ESPERA' | 'PULADO'> {
  const p = await prisma.servicoPedido.findUnique({ where: { id } });
  if (!p || p.avaliacaoNota == null || (p.avaliacaoSituacao !== 'NA_FILA' && p.avaliacaoSituacao !== 'FALHA')) return 'PULADO';
  const cred = await credencialDe(p.tipo);
  if (!cred) return 'ESPERA';
  const r = await enviarAvaliacao(cred, idExterno(p.number), p.avaliacaoNota, p.avaliacaoComentario);
  const c = 'rede' in r ? { situacao: 'FALHA' as const, motivo: r.rede } : classificar(r.status, r.corpo);
  const tentativas = p.avaliacaoTentativas + 1;

  if (c.situacao === 'ENVIADO') {
    const reabriu = String(c.corpo.situacao ?? '').toUpperCase() === 'REABERTO';
    if (reabriu) {
      /* Nota baixa: volta para a área e a linha do tempo recomeça. O ciclo anterior fica nos eventos. */
      await prisma.servicoPedido.update({ where: { id }, data: { situacao: 'RECEBIDO', ciclo: p.ciclo + 1, tecnico: null, iniciadoEm: null, executadoEm: null, servicoExecutado: null, nota: null, comentario: null, avaliacaoSituacao: null, avaliacaoNota: null, avaliacaoComentario: null, avaliacaoTentativas: 0, avaliacaoMotivo: null, avaliacaoProximaEm: null } });
      await evento(id, 'REABERTO', `Nota ${p.avaliacaoNota}: o pedido voltou para ${areaDoTipo(p.tipo)}.${p.servicoExecutado ? ` O que tinha sido feito: ${p.servicoExecutado}` : ''}`, { nota: p.avaliacaoNota, comentario: p.avaliacaoComentario });
    } else {
      await prisma.servicoPedido.update({ where: { id }, data: { situacao: 'ENCERRADO', nota: p.avaliacaoNota, comentario: p.avaliacaoComentario, avaliacaoSituacao: 'ENVIADO', avaliacaoTentativas: tentativas, avaliacaoMotivo: null, avaliacaoProximaEm: null } });
      await evento(id, 'SITUACAO', `Encerrado com nota ${p.avaliacaoNota}.`);
    }
    return 'ENVIADO';
  }
  if (c.situacao === 'ERRO' || filaEsgotada(p.avaliacaoEm ?? agora, agora)) {
    await prisma.servicoPedido.update({ where: { id }, data: { avaliacaoSituacao: 'ERRO', avaliacaoTentativas: tentativas, avaliacaoMotivo: c.motivo, avaliacaoProximaEm: null } });
    await evento(id, 'ERRO_ENVIO', `A avaliação não chegou n${areaDoTipo(p.tipo)}: ${c.motivo}`);
    await notifyAdmins({ title: 'Avaliação de pedido não chegou ao destino', body: `${codigoDoPedido(p.number)}: ${c.motivo}`.slice(0, 300), link: link(id), module: 'SERVICE_REQUESTS', nivel: 'IMPORTANTE' });
    return 'ERRO';
  }
  await prisma.servicoPedido.update({ where: { id }, data: { avaliacaoSituacao: 'FALHA', avaliacaoTentativas: tentativas, avaliacaoMotivo: c.motivo, avaliacaoProximaEm: new Date(agora.getTime() + esperaDaFila(tentativas)) } });
  return 'FALHA';
}

export interface Rodada { rodou: boolean; pedidos: number; avaliacoes: number; enviados: number; erros: number; falhas: number }

/** Leva ao destino o que está na fila e já venceu a espera. Nunca lança. */
export async function despacharServicos(agora: Date = new Date()): Promise<Rodada> {
  const out: Rodada = { rodou: false, pedidos: 0, avaliacoes: 0, enviados: 0, erros: 0, falhas: 0 };
  if (enviando) return out;
  enviando = true;
  try {
    out.rodou = true;
    const conta = (r: string) => { if (r === 'ENVIADO') out.enviados++; else if (r === 'ERRO') out.erros++; else if (r === 'FALHA') out.falhas++; };
    const venceu = { OR: [{ envioProximaEm: null }, { envioProximaEm: { lte: agora } }] };
    const pedidos = await prisma.servicoPedido.findMany({ where: { envioSituacao: { in: ['NA_FILA', 'FALHA'] }, situacao: { in: ['ENVIANDO', 'AGUARDANDO_DESTINO'] }, ...venceu }, select: { id: true }, orderBy: { createdAt: 'asc' }, take: 20 });
    for (const p of pedidos) { out.pedidos++; try { conta(await enviarUm(p.id, agora)); } catch (e) { console.error('[servicos] falha ao enviar o pedido', p.id, e instanceof Error ? e.message : ''); out.falhas++; } }
    const avs = await prisma.servicoPedido.findMany({ where: { avaliacaoSituacao: { in: ['NA_FILA', 'FALHA'] }, OR: [{ avaliacaoProximaEm: null }, { avaliacaoProximaEm: { lte: agora } }] }, select: { id: true }, orderBy: { avaliacaoEm: 'asc' }, take: 20 });
    for (const a of avs) { out.avaliacoes++; try { conta(await avaliarUm(a.id, agora)); } catch (e) { console.error('[servicos] falha ao enviar a avaliação', a.id, e instanceof Error ? e.message : ''); out.falhas++; } }
    return out;
  } finally {
    enviando = false;
  }
}

/** Aplica UM item da consulta ao pedido local. Devolve se mudou algo que quem pediu enxerga. */
async function aplicarRetorno(tipo: string, item: unknown): Promise<string | null> {
  const r = lerRetorno(item);
  if (!r) return null;
  const p = await prisma.servicoPedido.findUnique({ where: { number: r.number } });
  /* Só o pedido deste tipo, já entregue, e nunca o cancelado aqui. */
  if (!p || p.tipo !== tipo || p.envioSituacao !== 'ENVIADO' || p.situacao === 'CANCELADO_NO_SGO') return r.atualizadoEm;
  /* Com a avaliação a caminho, o "aguardando avaliação" do destino é notícia velha. */
  const avaliando = p.avaliacaoSituacao === 'NA_FILA' || p.avaliacaoSituacao === 'FALHA';
  if (avaliando && r.situacao === 'AGUARDANDO_AVALIACAO') return r.atualizadoEm;

  const reabriu = foiReaberto(p.situacao, r.situacao);
  const mudou = p.situacao !== r.situacao;
  await prisma.servicoPedido.update({
    where: { id: p.id },
    data: {
      situacao: r.situacao, numeroDestino: r.numero ?? p.numeroDestino, os: r.os, tecnico: r.tecnico, iniciadoEm: r.iniciadoEm, executadoEm: r.executadoEm,
      servicoExecutado: r.servicoExecutado, nota: r.nota, comentario: r.comentario, motivoCancelamento: r.motivoCancelamento, destinoAtualizadoEm: r.atualizadoEm,
      ...(reabriu ? { ciclo: p.ciclo + 1, avaliacaoSituacao: null, avaliacaoNota: null, avaliacaoComentario: null, avaliacaoTentativas: 0, avaliacaoMotivo: null } : {}),
      ...(r.situacao === 'ENCERRADO' && r.nota != null && p.avaliacaoSituacao !== 'ENVIADO' ? { avaliacaoSituacao: 'ENVIADO' } : {}),
    },
  });
  if (!mudou) return r.atualizadoEm;

  const cod = codigoDoPedido(p.number);
  const detalhe = r.situacao === 'COM_TECNICO' && r.tecnico ? ` (${r.tecnico})` : r.situacao === 'CANCELADO' && r.motivoCancelamento ? `: ${r.motivoCancelamento}` : '';
  await evento(p.id, reabriu ? 'REABERTO' : 'SITUACAO', reabriu ? `O pedido voltou para ${areaDoTipo(tipo)}.` : `${rotuloDaSituacao(r.situacao)}${detalhe}`, { situacao: r.situacao });
  if (p.solicitanteId && (r.situacao === 'AGUARDANDO_AVALIACAO' || r.situacao === 'CANCELADO')) {
    await notifyUsers([p.solicitanteId], r.situacao === 'AGUARDANDO_AVALIACAO'
      ? { title: 'Serviço concluído: avalie, por favor', body: `${cod}${r.servicoExecutado ? ` — ${r.servicoExecutado}` : ''}`.slice(0, 300), link: link(p.id), module: 'SERVICE_REQUESTS', nivel: 'IMPORTANTE' }
      : { title: 'Pedido de serviço cancelado pela área', body: `${cod}${r.motivoCancelamento ? `: ${r.motivoCancelamento}` : ''}`.slice(0, 300), link: link(p.id), module: 'SERVICE_REQUESTS' });
  }
  return r.atualizadoEm;
}

/** Guarda o `GET /opcoes` do destino (só o GMA tem) e monta o de-para pelo CNPJ das unidades. Uma vez por dia. */
async function atualizarOpcoes(tipo: string, agora: Date): Promise<void> {
  const d = await prisma.servicoDestino.findUnique({ where: { tipo }, select: { opcoesEm: true } });
  if (d?.opcoesEm && agora.getTime() - d.opcoesEm.getTime() < 24 * 60 * 60 * 1000) return;
  const cred = await credencialDe(tipo);
  if (!cred) return;
  const r = await buscarOpcoes(cred);
  await prisma.servicoDestino.update({ where: { tipo }, data: { opcoesEm: agora } });
  if ('rede' in r || r.status !== 200 || !r.corpo || typeof r.corpo !== 'object') return;
  const corpo = r.corpo as Record<string, unknown>;
  await prisma.servicoDestino.update({ where: { tipo }, data: { opcoes: { tipos: (corpo.tipos ?? null) as object, unidades: Array.isArray(corpo.unidades) ? corpo.unidades.slice(0, 2000) : [] } } });
  if (!Array.isArray(corpo.unidades)) return;
  const porCnpj = new Map<string, string>();
  for (const u of corpo.unidades) {
    if (!u || typeof u !== 'object') continue;
    const { nome, cnpj } = u as Record<string, unknown>;
    if (typeof nome === 'string' && nome.trim() && soDigitos(String(cnpj ?? '')).length === 14) porCnpj.set(soDigitos(String(cnpj)), nome.trim().slice(0, 160));
  }
  const [unidades, jaTem] = await Promise.all([
    prisma.unit.findMany({ where: { active: true, cnpj: { not: null } }, select: { id: true, cnpj: true } }),
    prisma.servicoDestinoUnidade.findMany({ where: { tipo }, select: { unitId: true } }),
  ]);
  const feitos = new Set(jaTem.map((x) => x.unitId));
  const novos = unidades.filter((u) => !feitos.has(u.id) && porCnpj.has(soDigitos(u.cnpj))).map((u) => ({ tipo, unitId: u.id, nomeNoDestino: porCnpj.get(soDigitos(u.cnpj))! }));
  if (novos.length) await prisma.servicoDestinoUnidade.createMany({ data: novos, skipDuplicates: true });
}

/** Pergunta a cada destino ligado o que mudou desde a última consulta. Nunca lança. */
export async function sincronizarServicos(agora: Date = new Date()): Promise<{ rodou: boolean; destinos: number; itens: number }> {
  const out = { rodou: false, destinos: 0, itens: 0 };
  if (consultando) return out;
  consultando = true;
  try {
    out.rodou = true;
    for (const { tipo } of TIPOS) {
      try {
        const cred = await credencialDe(tipo);
        if (!cred) continue;
        /* Sem pedido entregue e em aberto não há o que perguntar. */
        const abertos = await prisma.servicoPedido.count({ where: { tipo, envioSituacao: 'ENVIADO', situacao: { notIn: ['ENCERRADO', 'CANCELADO', 'CANCELADO_NO_SGO'] } } });
        if (tipo === 'MEIO_AMBIENTE') await atualizarOpcoes(tipo, agora).catch(() => {});
        if (abertos === 0) continue;
        out.destinos++;
        const d = await prisma.servicoDestino.findUnique({ where: { tipo }, select: { consultadoAte: true } });
        const desde = d?.consultadoAte ?? new Date(agora.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
        const r = await buscarDesde(cred, desde);
        if ('rede' in r || r.status !== 200) continue;
        let maior = desde;
        for (const item of itensDaConsulta(r.corpo)) {
          out.itens++;
          const at = await aplicarRetorno(tipo, item).catch(() => null);
          if (at && !Number.isNaN(Date.parse(at)) && Date.parse(at) > Date.parse(maior)) maior = at;
        }
        if (maior !== desde) await prisma.servicoDestino.update({ where: { tipo }, data: { consultadoAte: maior } });
      } catch (e) {
        console.error('[servicos] falha ao consultar o destino', tipo, e instanceof Error ? e.message : '');
      }
    }
    return out;
  } finally {
    consultando = false;
  }
}
