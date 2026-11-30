/**
 * PEDIDOS DE SERVIÇO (v1.233.0) — as regras, sem banco e sem rede.
 *
 * O SGO é a porta de entrada e a vitrine: manda o pedido, mostra o andamento e
 * devolve a avaliação. Quem trata é o sistema da área — SGE (manutenção), SGTI
 * (TI) e GMA (meio ambiente) —, os três com o MESMO contrato. Tela, servidor e
 * teste leem as regras daqui.
 */

export type TipoDePedido = 'MANUTENCAO' | 'TI' | 'MEIO_AMBIENTE';

export const TIPOS: { tipo: TipoDePedido; rotulo: string; sistema: string; exemplo: string }[] = [
  { tipo: 'MANUTENCAO', rotulo: 'Manutenção', sistema: 'SGE', exemplo: 'predial, elétrica, hidráulica, refrigeração, equipamentos' },
  { tipo: 'TI', rotulo: 'TI', sistema: 'SGTI', exemplo: 'computador, impressora, rede, sistema, acesso' },
  { tipo: 'MEIO_AMBIENTE', rotulo: 'Meio ambiente', sistema: 'GMA', exemplo: 'caixa de gordura, esgoto, dedetização, resíduos' },
];
export const ehTipo = (v: unknown): v is TipoDePedido => TIPOS.some((t) => t.tipo === v);
export const rotuloDoTipo = (t: string) => TIPOS.find((x) => x.tipo === t)?.rotulo ?? t;
export const sistemaDoTipo = (t: string) => TIPOS.find((x) => x.tipo === t)?.sistema ?? t;
/** Quem atende, em palavras: "a manutenção", "o TI", "o Meio Ambiente". */
export const areaDoTipo = (t: string) => (t === 'MANUTENCAO' ? 'a manutenção' : t === 'TI' ? 'o TI' : 'o Meio Ambiente');

/** Os setores do restaurante (Manutenção e TI). */
export const SETORES = ['Cozinha', 'Salão', 'Churrasqueira', 'Lanchonete', 'Caixa', 'Banheiros', 'Escritório', 'Câmara fria', 'Estoque', 'Área externa', 'Outro'] as const;

/** Reserva dos tipos de serviço do Meio Ambiente: vale só se o `GET /opcoes` do GMA não respondeu. */
export const TIPOS_DE_SERVICO_RESERVA = ['Caixa de gordura', 'Estação de tratamento de esgoto', 'Dedetização', 'Reparos gerais', 'Coleta de resíduo', 'Outro (descreva abaixo)'] as const;

/** Tipos de serviço em que a foto dimensiona o atendimento (o Meio Ambiente pede, sem obrigar). */
export const pedeFoto = (tipoServico: string) => /vazament|derram|solo|autua/i.test(tipoServico.normalize('NFD').replace(/[̀-ͯ]/g, ''));

export type Prioridade = 'critica' | 'alta' | 'normal' | 'baixa';
export const PRIORIDADES: { valor: Prioridade; rotulo: string; quando: string; ambiental: string }[] = [
  { valor: 'critica', rotulo: 'Crítica', quando: 'Parou a cozinha, o salão ou o atendimento.', ambiental: 'Vazamento ou derramamento acontecendo, risco de contaminação, fiscalização na unidade, autuação com prazo correndo.' },
  { valor: 'alta', rotulo: 'Alta', quando: 'Atrapalha a operação.', ambiental: 'Atrapalha a operação ou tem prazo legal próximo: caixa cheia, resíduo acumulado, laudo vencendo.' },
  { valor: 'normal', rotulo: 'Normal', quando: 'Rotina.', ambiental: 'Rotina: coleta programada, limpeza, troca de equipamento.' },
  { valor: 'baixa', rotulo: 'Baixa', quando: 'Pode esperar.', ambiental: 'Pode esperar: melhoria, dúvida, orçamento.' },
];
export const ehPrioridade = (v: unknown): v is Prioridade => PRIORIDADES.some((p) => p.valor === v);

export const DESCRICAO_MIN = 10;
export const DESCRICAO_MAX = 2000;
export const FOTOS_MAX = 4;
export const FOTO_MAX_BYTES = 5 * 1024 * 1024;

/* ───────────────────────── situações ───────────────────────── */

/** As sete do contrato, escritas assim. */
export const SITUACOES_DO_DESTINO = ['RECEBIDO', 'COM_TECNICO', 'EM_ATENDIMENTO', 'AGUARDANDO', 'AGUARDANDO_AVALIACAO', 'ENCERRADO', 'CANCELADO'] as const;
export type SituacaoDoDestino = (typeof SITUACOES_DO_DESTINO)[number];
/** As que só existem no SGO (antes de chegar ao destino, ou canceladas aqui). */
export type SituacaoLocal = 'ENVIANDO' | 'AGUARDANDO_DESTINO' | 'ERRO_NO_ENVIO' | 'CANCELADO_NO_SGO';
export type Situacao = SituacaoDoDestino | SituacaoLocal;

/**
 * O que o destino devolve vira uma das sete. "ABERTO" (resposta de criação do
 * SGE) e "REABERTO" (resposta da avaliação) não estão na lista: os dois são
 * "está na fila da área". Desconhecida = nulo, e o pedido não muda.
 */
export function situacaoDoDestino(v: unknown): SituacaoDoDestino | null {
  const s = String(v ?? '').trim().toUpperCase();
  if (s === 'ABERTO' || s === 'REABERTO') return 'RECEBIDO';
  return (SITUACOES_DO_DESTINO as readonly string[]).includes(s) ? (s as SituacaoDoDestino) : null;
}

export const ROTULO_DA_SITUACAO: Record<Situacao, string> = {
  ENVIANDO: 'Enviando',
  AGUARDANDO_DESTINO: 'Aguardando configuração do destino',
  ERRO_NO_ENVIO: 'Erro no envio',
  CANCELADO_NO_SGO: 'Cancelado',
  RECEBIDO: 'Recebido',
  COM_TECNICO: 'Com o técnico',
  EM_ATENDIMENTO: 'Em atendimento',
  AGUARDANDO: 'Aguardando peça ou terceiro',
  AGUARDANDO_AVALIACAO: 'Concluído — avalie',
  ENCERRADO: 'Encerrado',
  CANCELADO: 'Cancelado',
};
export const rotuloDaSituacao = (s: string) => ROTULO_DA_SITUACAO[s as Situacao] ?? s;

export type TomDoSelo = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'brand';
export function tomDaSituacao(s: string): TomDoSelo {
  if (s === 'ERRO_NO_ENVIO') return 'danger';
  if (s === 'ENVIANDO' || s === 'AGUARDANDO_DESTINO' || s === 'AGUARDANDO') return 'warning';
  if (s === 'AGUARDANDO_AVALIACAO') return 'brand';
  if (s === 'ENCERRADO') return 'success';
  if (s === 'CANCELADO' || s === 'CANCELADO_NO_SGO') return 'neutral';
  return 'info';
}

/** Ainda não saiu do SGO. */
export const ANTES_DO_DESTINO: readonly string[] = ['ENVIANDO', 'AGUARDANDO_DESTINO', 'ERRO_NO_ENVIO'];
/** Em aberto: alguém ainda tem o que fazer. */
export const emAberto = (s: string) => !['ENCERRADO', 'CANCELADO', 'CANCELADO_NO_SGO'].includes(s);

/* ───────────────────────── identificação ───────────────────────── */

/** O código que o usuário vê. */
export const codigoDoPedido = (n: number) => `PS-${String(n).padStart(4, '0')}`;
/**
 * O `idExterno`: com prefixo, porque o SGO dos postos manda para os mesmos
 * destinos e o pedido 4521 de lá não pode colidir com o 4521 daqui.
 */
export const idExterno = (n: number) => `rest-${n}`;
export function numeroDoIdExterno(v: unknown): number | null {
  const m = /^rest-(\d{1,9})$/.exec(String(v ?? ''));
  return m ? Number(m[1]) : null;
}

/** "Cozinha · freezer 2". */
export function juntarLocal(setor: string | null | undefined, onde: string | null | undefined): string | null {
  const partes = [setor, onde].map((x) => (x ?? '').trim()).filter(Boolean);
  return partes.length ? partes.join(' · ') : null;
}

export const soDigitos = (v: string | null | undefined) => (v ?? '').replace(/\D/g, '');

/* ───────────────────────── o pedido ───────────────────────── */

export interface DadosDoPedido {
  tipo: TipoDePedido;
  unitId: string;
  setor: string | null;
  tipoServico: string | null;
  onde: string | null;
  descricao: string;
  prioridade: Prioridade;
  telefone: string | null;
}

const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Lê o corpo como veio (JSON do formulário) e devolve os dados limpos + o que falta, campo a campo. */
export function lerPedido(d: Record<string, unknown>, o: { fotos: number; fotoObrigatoria: boolean }): { dados: DadosDoPedido | null; erros: Record<string, string> } {
  const erros: Record<string, string> = {};
  const tipo = d.tipo;
  if (!ehTipo(tipo)) erros.tipo = 'Escolha o tipo do pedido.';
  const unitId = texto(d.unitId, 60);
  if (!unitId) erros.unitId = 'Escolha a unidade.';
  const descricao = texto(d.descricao, DESCRICAO_MAX);
  if (descricao.length < DESCRICAO_MIN) erros.descricao = `Conte o que está acontecendo (pelo menos ${DESCRICAO_MIN} caracteres).`;
  const prioridade = ehPrioridade(d.prioridade) ? d.prioridade : 'normal';
  const setor = texto(d.setor, 60) || null;
  const tipoServico = texto(d.tipoServico, 120) || null;
  if (tipo === 'MEIO_AMBIENTE') { if (!tipoServico) erros.tipoServico = 'Escolha o tipo de serviço.'; }
  else if (ehTipo(tipo) && !setor) erros.setor = 'Escolha o setor.';
  if (o.fotos > FOTOS_MAX) erros.fotos = `No máximo ${FOTOS_MAX} fotos.`;
  else if (o.fotoObrigatoria && o.fotos < 1) erros.fotos = 'Tire pelo menos uma foto: sem ela o pedido não é aceito.';
  const tel = soDigitos(texto(d.telefone, 30));
  if (tel && (tel.length < 10 || tel.length > 13)) erros.telefone = 'Telefone com DDD (10 ou 11 dígitos).';
  if (Object.keys(erros).length || !ehTipo(tipo)) return { dados: null, erros };
  return {
    dados: { tipo, unitId, setor: tipo === 'MEIO_AMBIENTE' ? null : setor, tipoServico: tipo === 'MEIO_AMBIENTE' ? tipoServico : null, onde: texto(d.onde, 200) || null, descricao, prioridade, telefone: tel || null },
    erros,
  };
}

/** O corpo do `POST /chamados` (sem as fotos, que vão em multipart). `cnpj` e `tipo` vão sempre que existem: quem não usa, ignora. */
export function corpoDoPedido(p: { number: number; unidade: string; cnpj: string | null; tipoServico: string | null; solicitanteNome: string; telefone: string | null; descricao: string; prioridade: string; setor: string | null; onde: string | null }): Record<string, unknown> {
  const cnpj = soDigitos(p.cnpj);
  const local = juntarLocal(p.setor, p.onde);
  return {
    idExterno: idExterno(p.number),
    unidade: p.unidade,
    ...(cnpj.length === 14 ? { cnpj } : {}),
    ...(p.tipoServico ? { tipo: p.tipoServico } : {}),
    solicitante: { nome: p.solicitanteNome, ...(p.telefone ? { contato: p.telefone } : {}) },
    descricao: p.descricao,
    prioridade: ehPrioridade(p.prioridade) ? p.prioridade : 'normal',
    ...(local ? { local } : {}),
  };
}

/* ───────────────────────── a fila ───────────────────────── */

const mensagemDoErro = (corpo: unknown, status: number) => {
  const e = corpo && typeof corpo === 'object' ? (corpo as Record<string, unknown>).erro ?? (corpo as Record<string, unknown>).error : null;
  return (typeof e === 'string' && e.trim() ? e.trim() : `O destino respondeu ${status}.`).slice(0, 500);
};

export type Classificacao =
  | { situacao: 'ENVIADO'; corpo: Record<string, unknown> }
  | { situacao: 'ERRO'; motivo: string }
  | { situacao: 'FALHA'; motivo: string };

/**
 * 2xx = chegou (200 "já existia" vale igual ao 201). 400/401/422 e os outros
 * 4xx não se resolvem sozinhos: param e avisam. 408, 429, 5xx e rede: repete.
 */
export function classificar(status: number, corpo: unknown): Classificacao {
  if (status >= 200 && status < 300) return { situacao: 'ENVIADO', corpo: corpo && typeof corpo === 'object' ? (corpo as Record<string, unknown>) : {} };
  if (status === 408 || status === 429 || status >= 500) return { situacao: 'FALHA', motivo: mensagemDoErro(corpo, status) };
  if (status === 401 || status === 403) return { situacao: 'ERRO', motivo: `Chave recusada pelo destino (${status}). O administrador precisa conferir a chave em Configurações → Destinos dos pedidos.` };
  return { situacao: 'ERRO', motivo: mensagemDoErro(corpo, status) };
}

const MIN = 60_000;
/** 1 min, 5 min, 15 min e depois de hora em hora. */
export function esperaDaFila(tentativas: number): number {
  return [1, 5, 15][Math.max(0, tentativas - 1)] !== undefined ? [1, 5, 15][Math.max(0, tentativas - 1)] * MIN : 60 * MIN;
}
export const LIMITE_DA_FILA_MS = 24 * 60 * MIN;
/** Passadas 24 h tentando, a fila desiste e o administrador decide. */
export const filaEsgotada = (desde: Date, agora: Date) => agora.getTime() - desde.getTime() >= LIMITE_DA_FILA_MS;

/* ───────────────────────── avaliação e cancelamento ───────────────────────── */

export type PodeAvaliar = 'SIM' | 'PRAZO_ENCERRADO' | 'NAO_E_SEU' | 'NAO_CONCLUIDO' | 'JA_ENVIADA';

export function podeAvaliar(p: { situacao: string; executadoEm: Date | null; avaliacaoSituacao: string | null; solicitanteId: string | null }, quem: { id: string; admin: boolean }, prazoDias: number, agora: Date): PodeAvaliar {
  if (p.situacao !== 'AGUARDANDO_AVALIACAO') return 'NAO_CONCLUIDO';
  if (p.avaliacaoSituacao === 'NA_FILA' || p.avaliacaoSituacao === 'FALHA') return 'JA_ENVIADA';
  if (!quem.admin && p.solicitanteId !== quem.id) return 'NAO_E_SEU';
  if (p.executadoEm && agora.getTime() - p.executadoEm.getTime() > Math.max(1, prazoDias) * 24 * 60 * MIN) return 'PRAZO_ENCERRADO';
  return 'SIM';
}

export function lerAvaliacao(d: Record<string, unknown>, notaMinima: number): { nota: number; comentario: string | null } | { erro: string } {
  const nota = Number(d.nota);
  if (!Number.isInteger(nota) || nota < 1 || nota > 5) return { erro: 'Dê uma nota de 1 a 5 estrelas.' };
  const comentario = texto(d.comentario, 1000);
  if (nota < notaMinima && comentario.length < 5) return { erro: 'Conte o que ficou errado para a equipe voltar e resolver.' };
  return { nota, comentario: comentario || null };
}

/** A coluna "Avaliado?" do painel. */
export function avaliado(p: { situacao: string; nota: number | null; executadoEm: Date | null }, prazoDias: number, agora: Date): string {
  if (p.nota != null && p.situacao === 'ENCERRADO') return `Sim (${p.nota})`;
  if (p.situacao !== 'AGUARDANDO_AVALIACAO') return '—';
  if (p.executadoEm && agora.getTime() - p.executadoEm.getTime() > Math.max(1, prazoDias) * 24 * 60 * MIN) return 'Prazo encerrado';
  return 'Não';
}

/**
 * Quem pediu cancela só enquanto o pedido NÃO saiu do SGO: os destinos ainda
 * não recebem cancelamento, então depois disso cancelar é com a área.
 */
export const podeCancelar = (p: { situacao: string; envioSituacao: string }) => ANTES_DO_DESTINO.includes(p.situacao) && p.envioSituacao !== 'ENVIADO';

/* ───────────────────────── o retorno do destino ───────────────────────── */

export interface RetornoDoDestino {
  number: number;
  situacao: SituacaoDoDestino;
  numero: string | null;
  os: string | null;
  tecnico: string | null;
  iniciadoEm: Date | null;
  executadoEm: Date | null;
  servicoExecutado: string | null;
  nota: number | null;
  comentario: string | null;
  motivoCancelamento: string | null;
  atualizadoEm: string | null;
}

const data = (v: unknown): Date | null => { if (typeof v !== 'string' || !v) return null; const d = new Date(v); return Number.isNaN(d.getTime()) ? null : d; };
const txt = (v: unknown, max = 2000) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);

/** Um item do `GET /chamados`. Item de outro sistema (sem o nosso prefixo) ou com situação desconhecida = nulo. */
export function lerRetorno(item: unknown): RetornoDoDestino | null {
  if (!item || typeof item !== 'object') return null;
  const i = item as Record<string, unknown>;
  const number = numeroDoIdExterno(i.idExterno);
  const situacao = situacaoDoDestino(i.situacao);
  if (number == null || !situacao) return null;
  const nota = Number(i.nota);
  return {
    number, situacao,
    numero: txt(i.numero, 60), os: txt(i.os, 60), tecnico: txt(i.tecnico, 120),
    iniciadoEm: data(i.iniciadoEm), executadoEm: data(i.executadoEm), servicoExecutado: txt(i.servicoExecutado),
    nota: Number.isInteger(nota) && nota >= 1 && nota <= 5 ? nota : null,
    comentario: txt(i.comentario, 1000), motivoCancelamento: txt(i.motivoCancelamento, 1000),
    atualizadoEm: txt(i.atualizadoEm, 40),
  };
}

/** A lista do `GET /chamados`: `{ pedidos: [...] }` (TI e GMA), `{ chamados: [...] }` ou a lista direta. */
export function itensDaConsulta(corpo: unknown): unknown[] {
  if (Array.isArray(corpo)) return corpo;
  if (corpo && typeof corpo === 'object') {
    const c = corpo as Record<string, unknown>;
    for (const k of ['pedidos', 'chamados', 'itens']) if (Array.isArray(c[k])) return c[k] as unknown[];
  }
  return [];
}

/** O pedido voltou para a fila da área depois de concluído: é um ciclo novo. */
export const foiReaberto = (antes: string, depois: SituacaoDoDestino) => ['AGUARDANDO_AVALIACAO', 'ENCERRADO'].includes(antes) && ['RECEBIDO', 'COM_TECNICO', 'EM_ATENDIMENTO'].includes(depois);

/* ───────────────────────── a linha do tempo ───────────────────────── */

export interface Passo { chave: string; titulo: string; detalhe: string | null; quando: Date | null; feito: boolean; atual: boolean }

export function linhaDoTempo(p: { tipo: string; situacao: string; createdAt: Date; enviadoEm: Date | null; tecnico: string | null; iniciadoEm: Date | null; executadoEm: Date | null; servicoExecutado: string | null; nota: number | null; motivoCancelamento: string | null; canceladoEm: Date | null; envioMotivo: string | null }): Passo[] {
  const s = p.situacao;
  const ordem = ['RECEBIDO', 'COM_TECNICO', 'EM_ATENDIMENTO', 'AGUARDANDO_AVALIACAO', 'ENCERRADO'];
  const pos = s === 'AGUARDANDO' ? 2 : ordem.indexOf(s);
  const passo = (chave: string, i: number, titulo: string, detalhe: string | null, quando: Date | null): Passo => ({ chave, titulo, detalhe, quando, feito: pos >= i, atual: pos === i && s !== 'AGUARDANDO' });
  const area = areaDoTipo(p.tipo);
  const out: Passo[] = [{ chave: 'ENVIADO', titulo: 'Pedido enviado', detalhe: null, quando: p.createdAt, feito: true, atual: false }];
  if (s === 'CANCELADO_NO_SGO') return [...out, { chave: 'CANCELADO', titulo: 'Cancelado por quem pediu', detalhe: p.motivoCancelamento, quando: p.canceladoEm, feito: true, atual: true }];
  if (ANTES_DO_DESTINO.includes(s)) {
    return [...out, { chave: s, titulo: rotuloDaSituacao(s), detalhe: s === 'ENVIANDO' ? `Ainda não chegou n${area}. O SGO tenta de novo sozinho.` : p.envioMotivo, quando: null, feito: false, atual: true }];
  }
  out.push(passo('RECEBIDO', 0, `Na fila d${area}`, null, p.enviadoEm));
  out.push(passo('COM_TECNICO', 1, p.tecnico ? `Com ${p.tecnico}` : 'Com o técnico', null, null));
  out.push(passo('EM_ATENDIMENTO', 2, 'Em atendimento', null, p.iniciadoEm));
  if (s === 'AGUARDANDO') out.push({ chave: 'AGUARDANDO', titulo: 'Aguardando peça ou terceiro', detalhe: null, quando: null, feito: true, atual: true });
  if (s === 'CANCELADO') return [...out.filter((x) => x.feito), { chave: 'CANCELADO', titulo: `Cancelado pel${area}`, detalhe: p.motivoCancelamento, quando: null, feito: true, atual: true }];
  out.push(passo('AGUARDANDO_AVALIACAO', 3, 'Concluído', p.servicoExecutado, p.executadoEm));
  out.push(passo('ENCERRADO', 4, p.nota != null ? `Avaliado — nota ${p.nota}` : 'Avaliado', null, null));
  return out;
}

/* ───────────────────────── o destino ───────────────────────── */

/** A base precisa ser https (http só para localhost, em teste). Devolve a base sem barra no fim, ou o motivo. */
export function lerUrlBase(v: unknown): { url: string } | { erro: string } {
  const s = typeof v === 'string' ? v.trim().replace(/\/+$/, '') : '';
  if (!s) return { erro: 'Informe a URL base.' };
  let u: URL;
  try { u = new URL(s); } catch { return { erro: 'URL inválida. Exemplo: https://sge.sgogeral.com/api/publico/sgo' }; }
  const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1';
  if (u.protocol !== 'https:' && !(local && u.protocol === 'http:')) return { erro: 'A URL precisa começar com https://' };
  if (u.username || u.password || u.search || u.hash) return { erro: 'A URL não pode ter usuário, senha, "?" nem "#".' };
  return { url: s };
}
