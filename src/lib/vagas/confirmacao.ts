/**
 * "AINDA PRECISA DESTA VAGA?" — regras PURAS (v1.258.0).
 *
 * Vaga no RH há 30 dias (contados da aprovação ou da última confirmação) e
 * ainda sem candidato aprovado: o SGO pergunta UMA vez ao gerente que pediu.
 * Ele responde "Sim, ainda preciso" (a pergunta volta em 30 dias) ou "Não
 * preciso mais" — que só PEDE o cancelamento: quem cancela é o supervisor.
 * Sem resposta em 3 dias, o supervisor é avisado. Nada é cancelado sozinho.
 */

export const DIAS_PARA_PERGUNTAR = 30;
export const DIAS_SEM_RESPOSTA = 3;
const DIA = 86_400_000;

/** Situações do RH em que já há candidato aprovado para a vaga: a pergunta perde o sentido. */
const COM_CANDIDATO = new Set(['candidato_aprovado', 'em_admissao', 'concluida']);

export interface VagaParaConfirmar {
  status: string;
  /** Quando o supervisor aprovou. */
  decididoEm?: string | Date | null;
  confirmadaEm?: string | Date | null;
  confirmacaoPedidaEm?: string | Date | null;
  confirmacaoAvisoEm?: string | Date | null;
  cancelamentoPedidoEm?: string | Date | null;
  rhSituacao?: string | null;
}

const ms = (d: string | Date | null | undefined): number | null => {
  if (!d) return null;
  const t = d instanceof Date ? d.getTime() : new Date(d).getTime();
  return Number.isNaN(t) ? null : t;
};

/** De quando se contam os 30 dias: a aprovação ou a última confirmação. */
export function baseDaConfirmacao(v: VagaParaConfirmar): number | null {
  const a = ms(v.decididoEm), c = ms(v.confirmadaEm);
  if (a === null) return c;
  return c === null ? a : Math.max(a, c);
}

export const temCandidatoAprovado = (v: VagaParaConfirmar) => COM_CANDIDATO.has(String(v.rhSituacao ?? '').toLowerCase());
export const cancelamentoPedido = (v: VagaParaConfirmar) => v.status === 'APROVADA' && Boolean(v.cancelamentoPedidoEm);

/** A vaga está no ponto de perguntar? (uma vez por ciclo de 30 dias) */
export function devePerguntar(v: VagaParaConfirmar, agora: Date): boolean {
  if (v.status !== 'APROVADA' || temCandidatoAprovado(v) || v.cancelamentoPedidoEm) return false;
  const base = baseDaConfirmacao(v);
  if (base === null || agora.getTime() - base < DIAS_PARA_PERGUNTAR * DIA) return false;
  const pedida = ms(v.confirmacaoPedidaEm);
  return pedida === null || pedida <= base;
}

/** A pergunta foi feita e ainda espera a resposta do gerente. */
export function perguntaAberta(v: VagaParaConfirmar): boolean {
  if (v.status !== 'APROVADA' || temCandidatoAprovado(v) || v.cancelamentoPedidoEm) return false;
  const base = baseDaConfirmacao(v), pedida = ms(v.confirmacaoPedidaEm);
  return pedida !== null && (base === null || pedida > base);
}

/** Três dias sem resposta: avisa o supervisor, uma vez por pergunta. */
export function deveAvisarSupervisor(v: VagaParaConfirmar, agora: Date): boolean {
  if (!perguntaAberta(v)) return false;
  const pedida = ms(v.confirmacaoPedidaEm) as number;
  if (agora.getTime() - pedida < DIAS_SEM_RESPOSTA * DIA) return false;
  const aviso = ms(v.confirmacaoAvisoEm);
  return aviso === null || aviso <= pedida;
}

/** Há quantos dias a vaga está aberta no RH (da aprovação até agora). */
export function diasAberta(v: VagaParaConfirmar, agora: Date): number | null {
  const a = ms(v.decididoEm);
  return a === null ? null : Math.max(0, Math.floor((agora.getTime() - a) / DIA));
}
