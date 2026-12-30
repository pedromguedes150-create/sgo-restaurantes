/**
 * VAGA ⇄ CANDIDATO (v1.261.0 — terceira entrega da versão 2 do padrão do RH,
 * item 19): "o candidato está em processo e a vaga está parada".
 *
 * Módulo PURO: a FASE do candidato (pelos nomes das etapas do RH), QUAL vaga
 * ele preenche (manual → o que o RH mandou → mesma unidade e cargo) e ONDE a
 * vaga está a partir dos candidatos ligados a ela. Sem banco e sem rede — a
 * rotina (`candidatos-da-vaga.ts`) só lê, pergunta aqui e grava.
 *
 * Nada aqui liga candidato a colaborador ou a vaga por SEMELHANÇA de nome.
 */
export type Fase = 'SELECAO' | 'ENTREVISTA' | 'APROVADO' | 'ADMISSAO' | 'CONTRATADO' | 'SAIU';
export type Origem = 'MANUAL' | 'RH' | 'AUTO';

export const ROTULO_DA_FASE: Record<Fase, string> = {
  SELECAO: 'Em seleção', ENTREVISTA: 'Entrevista técnica', APROVADO: 'Aprovado', ADMISSAO: 'Em admissão', CONTRATADO: 'Contratado', SAIU: 'Saiu do processo',
};
export const ROTULO_DA_ORIGEM: Record<Origem, string> = { MANUAL: 'escolhida na ficha', RH: 'informada pelo RH', AUTO: 'pela mesma unidade e cargo' };
export const rotuloDaFase = (f: string | null | undefined): string => (f && f in ROTULO_DA_FASE ? ROTULO_DA_FASE[f as Fase] : 'Situação não reconhecida');
export const tomDaFase = (f: string | null | undefined): 'success' | 'warning' | 'danger' | 'neutral' | 'info' =>
  f === 'CONTRATADO' ? 'success' : f === 'APROVADO' || f === 'ADMISSAO' ? 'info' : f === 'SAIU' ? 'danger' : f ? 'warning' : 'neutral';

/** Em seleção ainda NÃO ocupa lugar; aprovado, em admissão e contratado ocupam (um por pessoa pedida). */
export const ocupaLugar = (f: string | null | undefined): boolean => f === 'APROVADO' || f === 'ADMISSAO' || f === 'CONTRATADO';
const ADIANTAMENTO: Record<Fase, number> = { SAIU: 0, SELECAO: 1, ENTREVISTA: 2, APROVADO: 3, ADMISSAO: 4, CONTRATADO: 5 };

export const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** O que a rotina precisa saber de um candidato do RH. */
export interface CandidatoLido {
  candidatoId: string;
  nome: string;
  cargo: string;
  etapa: string;
  situacao: string;
  reprovado: boolean;
  etapas: { nome: string; situacao: string; em: string | null }[];
  /** Veio da lista de ENCERRADOS do RH. */
  encerrado: boolean;
  /** O `vaga.sgoVagaId` que o RH mandou, se mandou. */
  sgoVagaId: string | null;
}

const SAIU = /(reprov|recus|cancel|desist|banco de talento|nao compareceu|declin)/;
const CONTRATADO = /(contratad|admitid|admissao concluida|contratacao concluida)/;

/**
 * A fase, pelos NOMES das etapas do RH. Encerrado com texto que o SGO não
 * entende = nula: aparece na vaga, mas não mexe nela.
 */
export function faseDoCandidato(c: Pick<CandidatoLido, 'etapa' | 'situacao' | 'reprovado' | 'etapas' | 'encerrado'>): Fase | null {
  const sit = semAcento(c.situacao);
  if (c.reprovado || SAIU.test(sit)) return 'SAIU';
  if (c.encerrado) return CONTRATADO.test(sit) ? 'CONTRATADO' : null;
  const atuais = c.etapas.filter((e) => e.situacao === 'atual').map((e) => semAcento(e.nome));
  const nomes = atuais.length ? atuais : c.etapa ? [semAcento(c.etapa)] : [];
  if (nomes.some((n) => /(exame|admiss|aprovacao final)/.test(n))) return 'ADMISSAO';
  if (nomes.some((n) => /document/.test(n))) return 'APROVADO';
  /* Entrevista técnica só quando é a ÚNICA etapa atual: junto de outra, ainda é seleção. */
  if (nomes.length === 1 && /entrevista\s+tecnica/.test(nomes[0])) return 'ENTREVISTA';
  return 'SELECAO';
}

/** Quando o processo começou: a data mais antiga entre as etapas. Nulo se o RH não manda `em`. */
export function inicioDoProcesso(etapas: { em: string | null }[]): string | null {
  const datas = etapas.map((e) => (e.em ? Date.parse(e.em) : NaN)).filter((t) => Number.isFinite(t));
  return datas.length ? new Date(Math.min(...datas)).toISOString() : null;
}
/** O último movimento conhecido (a data mais nova entre as etapas). */
export function ultimoMovimento(etapas: { em: string | null }[]): string | null {
  const datas = etapas.map((e) => (e.em ? Date.parse(e.em) : NaN)).filter((t) => Number.isFinite(t));
  return datas.length ? new Date(Math.max(...datas)).toISOString() : null;
}

/* ───────────────────────── qual vaga ───────────────────────── */

export interface VagaParaLigar {
  id: string;
  number: number;
  unitId: string;
  /** APROVADA ou CONCLUIDA (já no RH). Cancelada/excluída nem chega aqui. */
  status: string;
  createdAt: string;
  quantidade: number;
  cargos: string[];
  /** Nomes dos arquivos de currículo da vaga (não removidos). */
  curriculos: string[];
}
export interface LigacaoAtual { vagaId: string; origem: Origem; fase: string | null }

export const FOLGA_DA_ADMISSAO_DIAS = 15;

const mesmoCargo = (a: string, b: string) => { const x = semAcento(a); return x.length > 0 && x === semAcento(b); };
const CONECTIVOS = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);

/** O currículo é dele: o nome do arquivo traz o PRIMEIRO nome e pelo menos um sobrenome. */
export function curriculoEhDele(nomeDoArquivo: string, nomeDoCandidato: string): boolean {
  const palavras = semAcento(nomeDoCandidato).split(/[^a-z0-9]+/).filter((p) => p.length >= 2 && !CONECTIVOS.has(p));
  if (palavras.length < 2) return false;
  const arquivo = new Set(semAcento(nomeDoArquivo.replace(/\.[a-z0-9]{2,5}$/i, '')).split(/[^a-z0-9]+/).filter(Boolean));
  return arquivo.has(palavras[0]) && palavras.slice(1).some((p) => p.length >= 3 && arquivo.has(p));
}

/** A vaga aceita ligação AUTOMÁTICA deste candidato (pela data em que o processo dele começou)? */
function cabeNoTempo(fase: Fase | null, inicio: string | null, vaga: VagaParaLigar): boolean {
  if (fase !== 'CONTRATADO' && fase !== 'ADMISSAO') return true;
  /* Sem a data do processo não há como saber se ele era de outra vaga: não liga sozinho. */
  if (!inicio) return false;
  const folga = fase === 'ADMISSAO' ? FOLGA_DA_ADMISSAO_DIAS * 86_400_000 : 0;
  return Date.parse(inicio) >= Date.parse(vaga.createdAt) - folga;
}

export interface Escolha { vagaId: string; origem: Origem }

/**
 * Qual vaga o candidato preenche, nesta ordem: MANUAL → RH → AUTO.
 *  - `ocupados`: quantos lugares cada vaga já tem tomados por OUTROS candidatos;
 *  - ligação AUTO que ainda vale não muda de lugar;
 *  - quem saiu do processo (ou fase nula) não ganha ligação automática NOVA.
 */
export function escolherVaga(c: CandidatoLido & { unitId: string }, fase: Fase | null, vagas: VagaParaLigar[], atual: LigacaoAtual | null, ocupados: Record<string, number>, vagaDoRh: (sgoVagaId: string) => number | null): Escolha | null {
  const daUnidade = vagas.filter((v) => v.unitId === c.unitId);
  const existe = (id: string) => daUnidade.some((v) => v.id === id);
  if (atual?.origem === 'MANUAL' && existe(atual.vagaId)) return { vagaId: atual.vagaId, origem: 'MANUAL' };

  const n = c.sgoVagaId ? vagaDoRh(c.sgoVagaId) : null;
  const doRh = n === null ? null : daUnidade.find((v) => v.number === n) ?? null;
  if (doRh) return { vagaId: doRh.id, origem: 'RH' };

  if (atual && existe(atual.vagaId)) return { vagaId: atual.vagaId, origem: atual.origem };
  if (fase === null || fase === 'SAIU') return null;

  const candidatas = daUnidade
    .filter((v) => v.status === 'APROVADA' && v.cargos.some((k) => mesmoCargo(k, c.cargo)))
    .filter((v) => cabeNoTempo(fase, inicioDoProcesso(c.etapas), v))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.number - b.number);
  const comCurriculo = candidatas.find((v) => v.curriculos.some((arq) => curriculoEhDele(arq, c.nome)));
  if (comCurriculo) return { vagaId: comCurriculo.id, origem: 'AUTO' };
  const comLugar = candidatas.find((v) => (ocupados[v.id] ?? 0) < v.quantidade);
  return comLugar ? { vagaId: comLugar.id, origem: 'AUTO' } : null;
}

/* ───────────────────────── onde a vaga está ───────────────────────── */

/** A ordem do caminho da vaga (as situações da rota 2 do contrato). */
const PASSO: Record<string, number> = {
  recebida: 1, vaga_numerada: 2, em_selecao: 3, candidato_reprovado: 3, consulta_cadastral: 4, entrevista_agendada: 5, candidato_aprovado: 6, em_admissao: 7, concluida: 8,
};
export type SituacaoPelosCandidatos = 'em_selecao' | 'candidato_aprovado' | 'em_admissao' | 'concluida';

export interface LigadoNaVaga { fase: string | null; faseEm: string; nome: string; preenchidoPorColaborador?: boolean }
export interface VagaParaSituar { quantidade: number; rhSituacao: string | null; rhSituacaoEm: string | null; rhSituacaoOrigem: string | null }

export interface Situada {
  /** A situação que os candidatos indicam. Nulo = ninguém em processo: nada a dizer. */
  situacao: SituacaoPelosCandidatos | null;
  /** Deve gravar? (mudou, e não desfaz um passo mais adiantado do RH sem motivo.) */
  gravar: boolean;
  /** O candidato que representa o passo (para o texto do aviso). */
  candidato: string | null;
  lugares: { pedidos: number; ocupados: number; contratados: number };
}

const contratado = (l: LigadoNaVaga) => l.fase === 'CONTRATADO' || l.preenchidoPorColaborador === true;

/**
 * Todos os lugares com contratado = concluída. Senão, o candidato mais adiantado
 * entre os que faltam diz a etapa. Um passo MAIS adiantado que o RH mandou
 * direto para a vaga só é desfeito se alguém saiu ou foi contratado DEPOIS dele.
 */
export function situarVaga(v: VagaParaSituar, ligados: LigadoNaVaga[]): Situada {
  const contratados = ligados.filter(contratado).length;
  const ocupados = ligados.filter((l) => contratado(l) || ocupaLugar(l.fase)).length;
  const lugares = { pedidos: v.quantidade, ocupados: Math.min(ocupados, v.quantidade), contratados: Math.min(contratados, v.quantidade) };
  if (v.quantidade > 0 && contratados >= v.quantidade) {
    return { situacao: 'concluida', gravar: v.rhSituacao !== 'concluida', candidato: ligados.find(contratado)?.nome ?? null, lugares };
  }
  const emProcesso = ligados
    .filter((l) => !contratado(l) && l.fase !== null && l.fase !== 'SAIU')
    .sort((a, b) => ADIANTAMENTO[b.fase as Fase] - ADIANTAMENTO[a.fase as Fase]);
  const frente = emProcesso[0];
  if (!frente) return { situacao: null, gravar: false, candidato: null, lugares };
  const situacao: SituacaoPelosCandidatos = frente.fase === 'ADMISSAO' ? 'em_admissao' : frente.fase === 'APROVADO' ? 'candidato_aprovado' : 'em_selecao';
  if (situacao === v.rhSituacao) return { situacao, gravar: false, candidato: frente.nome, lugares };

  const atual = v.rhSituacao ? PASSO[v.rhSituacao] ?? 0 : 0;
  const recua = PASSO[situacao] < atual;
  if (!recua) return { situacao, gravar: true, candidato: frente.nome, lugares };
  /* Recuar um passo que a própria rotina gravou é só acompanhar os candidatos. */
  if (v.rhSituacaoOrigem === 'CANDIDATOS') return { situacao, gravar: true, candidato: frente.nome, lugares };
  /* Passo do RH: só desfaz se alguém saiu ou foi contratado depois dele. */
  const desde = v.rhSituacaoEm ? Date.parse(v.rhSituacaoEm) : 0;
  const mexeuDepois = ligados.some((l) => (l.fase === 'SAIU' || contratado(l)) && Date.parse(l.faseEm) > desde);
  return { situacao, gravar: mexeuDepois, candidato: frente.nome, lugares };
}

/** A primeira leitura de uma unidade só avisa movimento recente (senão o gerente recebe o histórico inteiro). */
export const DIAS_DO_PRIMEIRO_AVISO = 3;
export function deveAvisar(primeiraLeitura: boolean, movimento: string | null, agora: Date): boolean {
  if (!primeiraLeitura) return true;
  if (!movimento) return false;
  return agora.getTime() - Date.parse(movimento) <= DIAS_DO_PRIMEIRO_AVISO * 86_400_000;
}

/** Lugar preenchido por quem JÁ está em Colaboradores: mesma unidade, nome EXATO, um só, admitido depois do começo do processo. */
export function colaboradorQuePreenche(nomeDoCandidato: string, inicio: string | null, colaboradores: { id: string; nome: string; admissao: string | null }[]): string | null {
  if (!inicio) return null;
  const alvo = semAcento(nomeDoCandidato);
  const iguais = colaboradores.filter((k) => semAcento(k.nome) === alvo);
  if (iguais.length !== 1) return null;
  const k = iguais[0];
  return k.admissao && k.admissao.slice(0, 10) >= inicio.slice(0, 10) ? k.id : null;
}
