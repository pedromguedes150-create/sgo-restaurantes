/**
 * VAGA × QUADRO DA UNIDADE — regras PURAS (v1.258.0).
 *
 * Alan (17/12/2026): "para não criar congestionamento de solicitação de vagas,
 * vamos referenciar as vagas corretamente à necessidade e ao déficit".
 *
 * A conta, por unidade e função do Quadro Ideal:
 *
 *   pode pedir = quadro ideal − (ativos − em aviso) − pessoas já pedidas antes
 *
 * - As funções são as do Quadro Ideal que o Restaurante JÁ tem (Pessoas →
 *   Quadro Ideal). Função sem número na unidade, cargo sem função e unidade sem
 *   quadro ficam LIVRES — a regra não se aplica.
 * - "Em aviso" já abre vaga: a pessoa ainda está ativa, mas o lugar vai vagar.
 * - A vaga mais ANTIGA usa o espaço primeiro; quem passa do quadro é a mais nova.
 * - Nada trava sozinho: acima do quadro pede justificativa, e quem decide é o
 *   supervisor (aprovar ou "Manter").
 *
 * A tela e o servidor leem estas mesmas funções.
 */

import { funcaoDoCargo, rotuloDaFuncao, type Alocacao, type Funcao, type QuadroDaUnidade } from '@/lib/quadro-ideal/regras';

export const JUSTIFICATIVA_MIN = 10;

export interface LinhaDoQuadro { ideal: number; ativos: number; emAviso: number }
/** unidade → função → os três números. Só entra função com ideal > 0. */
export type QuadroPorUnidade = Record<string, Partial<Record<Funcao, LinhaDoQuadro>>>;

export interface ColaboradorDoQuadro { id: string; cargo: string | null; unitIds: string[] }

/**
 * O quadro de cada unidade: ideal (da configuração), ativos e em aviso (do
 * cadastro). A função da pessoa é a ALOCADA no Quadro Ideal, ou a do cargo.
 */
export function quadroDasUnidades(entrada: {
  ideais: Record<string, QuadroDaUnidade>;
  alocacoes?: Record<string, Record<string, Alocacao>>;
  colaboradores: ColaboradorDoQuadro[];
  /** Ids dos colaboradores ATIVOS com desligamento já aprovado. */
  emAviso?: Iterable<string>;
}): QuadroPorUnidade {
  const aviso = new Set(entrada.emAviso ?? []);
  const out: QuadroPorUnidade = {};
  for (const [unitId, ideal] of Object.entries(entrada.ideais)) {
    const linhas: Partial<Record<Funcao, LinhaDoQuadro>> = {};
    for (const [f, n] of Object.entries(ideal) as [Funcao, number][]) {
      if (Number(n) > 0) linhas[f] = { ideal: Number(n), ativos: 0, emAviso: 0 };
    }
    if (Object.keys(linhas).length > 0) out[unitId] = linhas;
  }
  for (const c of entrada.colaboradores) {
    for (const unitId of c.unitIds) {
      const linhas = out[unitId];
      if (!linhas) continue;
      const alocada = entrada.alocacoes?.[unitId]?.[c.id];
      if (alocada === 'FORA') continue;
      const f = alocada ?? funcaoDoCargo(c.cargo);
      const l = f ? linhas[f] : undefined;
      if (!l) continue;
      l.ativos++;
      if (aviso.has(c.id)) l.emAviso++;
    }
  }
  return out;
}

export interface VagaNoQuadro {
  id: string;
  unitId: string;
  /** ISO — a mais antiga usa o espaço primeiro. */
  criadaEm: string;
  /** Um cargo por pessoa pedida. */
  cargos: string[];
}

export interface LinhaDaConta {
  funcao: Funcao;
  label: string;
  ideal: number;
  ativos: number;
  emAviso: number;
  /** Pessoas da mesma função pedidas por vagas ABERTAS mais antigas. */
  pedidasAntes: number;
  /** Quantas ainda cabem antes desta vaga (nunca negativo). */
  cabe: number;
  /** Quantas esta vaga pede. */
  pedindo: number;
  acima: number;
}

export interface SituacaoNoQuadro {
  /** Total de pessoas acima do quadro nesta vaga. 0 = dentro do quadro. */
  acima: number;
  /** Só as funções que têm quadro na unidade. Vazio = a regra não se aplica. */
  linhas: LinhaDaConta[];
}

export const SEM_QUADRO: SituacaoNoQuadro = { acima: 0, linhas: [] };

/** Quantas pessoas cabem antes de contar as vagas (nunca negativo). */
export const espacoDoQuadro = (l: LinhaDoQuadro) => Math.max(0, l.ideal - (l.ativos - l.emAviso));

/**
 * A situação de CADA vaga aberta no quadro, na ordem de chegada. O cargo pedido
 * casa pelo texto (inclusive o digitado em "Outro").
 */
export function vagasNoQuadro(quadro: QuadroPorUnidade, vagas: VagaNoQuadro[]): Record<string, SituacaoNoQuadro> {
  const usado = new Map<string, number>();
  const out: Record<string, SituacaoNoQuadro> = {};
  const emOrdem = [...vagas].sort((a, b) => a.criadaEm.localeCompare(b.criadaEm) || a.id.localeCompare(b.id));
  for (const v of emOrdem) {
    const linhasDaUnidade = quadro[v.unitId];
    if (!linhasDaUnidade) { out[v.id] = SEM_QUADRO; continue; }
    const pedindo = new Map<Funcao, number>();
    for (const cargo of v.cargos) {
      const f = funcaoDoCargo(cargo);
      if (f && linhasDaUnidade[f]) pedindo.set(f, (pedindo.get(f) ?? 0) + 1);
    }
    const linhas: LinhaDaConta[] = [];
    for (const [f, n] of pedindo) {
      const l = linhasDaUnidade[f] as LinhaDoQuadro;
      const chave = `${v.unitId}|${f}`;
      const pedidasAntes = usado.get(chave) ?? 0;
      const cabe = Math.max(0, espacoDoQuadro(l) - pedidasAntes);
      linhas.push({ funcao: f, label: rotuloDaFuncao(f), ideal: l.ideal, ativos: l.ativos, emAviso: l.emAviso, pedidasAntes, cabe, pedindo: n, acima: Math.max(0, n - cabe) });
      usado.set(chave, pedidasAntes + n);
    }
    out[v.id] = { acima: linhas.reduce((s, x) => s + x.acima, 0), linhas };
  }
  return out;
}

const NOVO = '\uffff-pedido';

/**
 * A situação de um PEDIDO (novo ou em correção) diante das vagas já abertas.
 * Pedido novo entra no fim da fila; a devolvida em correção (`vagaId`) guarda a
 * própria vez.
 */
export function pedidoNoQuadro(
  quadro: QuadroPorUnidade,
  abertas: VagaNoQuadro[],
  pedido: { unitId: string; cargos: string[]; vagaId?: string | null },
): SituacaoNoQuadro {
  const atual = pedido.vagaId ? abertas.find((v) => v.id === pedido.vagaId) : undefined;
  const id = atual?.id ?? NOVO;
  const lista: VagaNoQuadro[] = [
    ...abertas.filter((v) => v.id !== id),
    { id, unitId: pedido.unitId, cargos: pedido.cargos, criadaEm: atual?.criadaEm ?? '9999-12-31T23:59:59.999Z' },
  ];
  return vagasNoQuadro(quadro, lista)[id] ?? SEM_QUADRO;
}

/** Vaga aberta acima do quadro em MAIS gente do que o supervisor já aceitou. */
export function acimaSemDecisao(v: { status: string; quadroRevisadoAcima?: number | null }, acima: number): boolean {
  const aberta = v.status === 'PENDENTE_APROVACAO' || v.status === 'DEVOLVIDA' || v.status === 'APROVADA';
  return aberta && acima > (v.quadroRevisadoAcima ?? 0);
}

/** "Quadro ideal 20 · 17 ativos · 1 em aviso · 4 pedidas antes" */
export function textoDaConta(l: LinhaDaConta): string {
  const partes = [`Quadro ideal ${l.ideal}`, `${l.ativos} ativo${l.ativos === 1 ? '' : 's'}`];
  if (l.emAviso > 0) partes.push(`${l.emAviso} em aviso`);
  if (l.pedidasAntes > 0) partes.push(`${l.pedidasAntes} pedida${l.pedidasAntes === 1 ? '' : 's'} antes`);
  return partes.join(' · ');
}

/** "Dentro do quadro" ou "Acima do quadro em N". */
export const rotuloNoQuadro = (s: SituacaoNoQuadro) => (s.acima > 0 ? `Acima do quadro em ${s.acima}` : 'Dentro do quadro');

/** A frase que acompanha a recusa 409 e o aviso da tela, por função. */
export function explicacaoDoPedido(s: SituacaoNoQuadro): string[] {
  return s.linhas.filter((l) => l.acima > 0).map((l) =>
    `${l.label}: você está pedindo ${l.pedindo} e cabe${l.cabe === 1 ? '' : 'm'} ${l.cabe} (${textoDaConta(l)}).`);
}

/** O que o servidor pede antes de gravar: justificativa quando passa do quadro. */
export function faltaJustificar(s: SituacaoNoQuadro, justificativa: string | null | undefined): boolean {
  return s.acima > 0 && String(justificativa ?? '').trim().length < JUSTIFICATIVA_MIN;
}
