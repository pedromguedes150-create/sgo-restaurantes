/**
 * CANDIDATOS DO RH DENTRO DO SGO (v1.254.0) — regras PURAS.
 *
 * Contrato do GBF-RH (versão 1, 17/12/2026): o RH é dono dos dados e das
 * regras; o SGO MOSTRA e ENVIA. Nada aqui grava nem guarda valor de ficha.
 *
 * O RH manda a lista de campos e o SGO desenha a tela com ela — por isso a
 * leitura é TOLERANTE: campo, tipo, opção ou ação que o SGO não conhece não
 * derruba a tela (tipo desconhecido vira texto; ação desconhecida vira botão
 * com o nome que o RH mandou).
 */

export const ROTA_DO_RH = '/api/integracoes/sgo/candidatos';

export type SituacaoDaEtapa = 'concluida' | 'atual' | 'pendente' | 'reprovada';
export interface Etapa { nome: string; situacao: SituacaoDaEtapa; em: string | null }
export interface VagaDoCandidato { sgoVagaId: string | null; codigoSgo: string | null; codigoVaga: string | null }

export interface CandidatoResumo {
  candidatoId: string;
  nome: string;
  cargo: string;
  unidade: string;
  etapa: string;
  situacao: string;
  precisaDoGerente: boolean;
  motivo: string | null;
  vaga: VagaDoCandidato | null;
  etapas: Etapa[];
}

export type TipoDoCampo = 'texto' | 'data' | 'opcao' | 'sim_nao' | 'email' | 'telefone' | 'cpf' | 'lista';
export interface Opcao { valor: string; rotulo: string }
export interface Campo {
  chave: string;
  rotulo: string;
  grupo: string;
  tipo: TipoDoCampo;
  valor: unknown;
  preenchido: boolean;
  oculto: boolean;
  faltando: boolean;
  precisaParaExame: boolean;
  editavel: boolean;
  mostrar: boolean;
  mostrarSe: { campo: string; valor: unknown } | null;
  opcoes: Opcao[];
  /** Chave de `/listas` de onde vêm as opções (setor, cargo, horário). */
  lista: string | null;
  subcampos: Campo[];
}
export interface Acao { acao: string; rotulo: string; faltando: string[] }
export interface CandidatoDetalhe extends CandidatoResumo { podePreencher: boolean; campos: Campo[]; acoes: Acao[] }

/* ─────────────── leitura tolerante ─────────────── */

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const texto = (v: unknown, max = 300): string => (typeof v === 'string' || typeof v === 'number' ? String(v).trim().slice(0, max) : '');
const textoOuNulo = (v: unknown, max = 300): string | null => texto(v, max) || null;

const SITUACOES: SituacaoDaEtapa[] = ['concluida', 'atual', 'pendente', 'reprovada'];
const TIPOS: TipoDoCampo[] = ['texto', 'data', 'opcao', 'sim_nao', 'email', 'telefone', 'cpf', 'lista'];

function lerEtapa(v: unknown): Etapa | null {
  const o = obj(v);
  const nome = texto(o.nome, 80);
  if (!nome) return null;
  const s = texto(o.situacao, 20) as SituacaoDaEtapa;
  return { nome, situacao: SITUACOES.includes(s) ? s : 'pendente', em: textoOuNulo(o.em, 40) };
}

function lerVaga(v: unknown): VagaDoCandidato | null {
  if (!v || typeof v !== 'object') return null;
  const o = obj(v);
  const r = { sgoVagaId: textoOuNulo(o.sgoVagaId, 60), codigoSgo: textoOuNulo(o.codigoSgo, 60), codigoVaga: textoOuNulo(o.codigoVaga, 60) };
  return r.sgoVagaId || r.codigoSgo || r.codigoVaga ? r : null;
}

export function lerResumo(v: unknown): CandidatoResumo | null {
  const o = obj(v);
  const candidatoId = texto(o.candidatoId, 120);
  if (!candidatoId) return null;
  return {
    candidatoId,
    nome: texto(o.nome, 160) || 'Candidato',
    cargo: texto(o.cargo, 120),
    unidade: texto(o.unidade, 160),
    etapa: texto(o.etapa, 80),
    situacao: texto(o.situacao, 60),
    precisaDoGerente: o.precisaDoGerente === true,
    motivo: textoOuNulo(o.motivo, 500),
    vaga: lerVaga(o.vaga),
    etapas: lista(o.etapas).map(lerEtapa).filter((e): e is Etapa => e !== null),
  };
}

/** Opção pode vir como texto solto ou objeto com nomes diferentes de chave. */
export function lerOpcao(v: unknown): Opcao | null {
  if (typeof v === 'string' || typeof v === 'number') { const t = String(v).trim(); return t ? { valor: t, rotulo: t } : null; }
  const o = obj(v);
  const valor = texto(o.valor ?? o.value ?? o.id ?? o.chave, 200);
  const rotulo = texto(o.rotulo ?? o.label ?? o.nome ?? o.descricao, 200) || valor;
  return valor ? { valor, rotulo } : null;
}
export const lerOpcoes = (v: unknown): Opcao[] => lista(v).map(lerOpcao).filter((o): o is Opcao => o !== null);

export function lerCampo(v: unknown, nivel = 0): Campo | null {
  const o = obj(v);
  const chave = texto(o.chave, 80);
  if (!chave) return null;
  const tipo = texto(o.tipo, 20) as TipoDoCampo;
  const se = obj(o.mostrarSe);
  const campoSe = texto(se.campo, 80);
  return {
    chave,
    rotulo: texto(o.rotulo, 160) || chave,
    grupo: texto(o.grupo, 80) || 'Outros dados',
    tipo: TIPOS.includes(tipo) ? tipo : 'texto',
    valor: o.valor ?? null,
    preenchido: o.preenchido === true,
    oculto: o.oculto === true,
    faltando: o.faltando === true,
    precisaParaExame: o.precisaParaExame === true,
    editavel: o.editavel !== false,
    mostrar: o.mostrar !== false,
    mostrarSe: campoSe ? { campo: campoSe, valor: se.valor ?? null } : null,
    opcoes: lerOpcoes(o.opcoes),
    lista: typeof o.lista === 'string' ? textoOuNulo(o.lista, 80) : null,
    /* Um nível só: linha de lista não tem lista dentro. */
    subcampos: nivel === 0 ? lista(o.subcampos).map((s) => lerCampo(s, 1)).filter((c): c is Campo => c !== null) : [],
  };
}

const ROTULO_DA_ACAO: Record<string, string> = {
  aprovar_entrevista_tecnica: 'Aprovar na Entrevista Técnica',
  avancar: 'Avançar etapa',
  recusar: 'Recusar candidato',
};
export function lerAcao(v: unknown): Acao | null {
  const o = typeof v === 'string' ? { acao: v } : obj(v);
  const acao = texto(o.acao, 60);
  if (!acao) return null;
  return { acao, rotulo: texto(o.rotulo, 80) || ROTULO_DA_ACAO[acao] || acao.replace(/_/g, ' '), faltando: lista(o.faltando).map((f) => texto(f, 160)).filter(Boolean) };
}

export function lerDetalhe(v: unknown): CandidatoDetalhe | null {
  const base = lerResumo(v);
  if (!base) return null;
  const o = obj(v);
  return {
    ...base,
    podePreencher: o.podePreencher === true,
    campos: lista(o.campos).map((c) => lerCampo(c)).filter((c): c is Campo => c !== null),
    acoes: lista(o.acoes).map(lerAcao).filter((a): a is Acao => a !== null),
  };
}

/** `/listas`: { setores: [...], cargos: [...] } — qualquer chave que vier. */
export function lerListas(v: unknown): Record<string, Opcao[]> {
  const o = obj(v);
  const fonte = obj(o.listas && typeof o.listas === 'object' ? o.listas : o);
  const r: Record<string, Opcao[]> = {};
  for (const [k, val] of Object.entries(fonte)) if (Array.isArray(val)) r[k] = lerOpcoes(val);
  return r;
}

/* ─────────────── lista ─────────────── */

/** "É com você" primeiro; depois por nome. */
export function ordenarCandidatos<T extends CandidatoResumo>(xs: T[]): T[] {
  return [...xs].sort((a, b) => Number(b.precisaDoGerente) - Number(a.precisaDoGerente) || a.nome.localeCompare(b.nome, 'pt-BR'));
}

/** Os candidatos de UMA vaga do SGO. */
export function candidatosDaVaga<T extends CandidatoResumo>(xs: T[], sgoVagaId: string): T[] {
  return xs.filter((c) => c.vaga?.sgoVagaId === sgoVagaId);
}

export function tomDaEtapa(s: SituacaoDaEtapa): 'success' | 'warning' | 'danger' | 'neutral' {
  return s === 'concluida' ? 'success' : s === 'atual' ? 'warning' : s === 'reprovada' ? 'danger' : 'neutral';
}

/* ─────────────── formulário ─────────────── */

export type Valores = Record<string, unknown>;

const igual = (a: unknown, b: unknown) => (a ?? '') === (b ?? '') || String(a ?? '') === String(b ?? '');

/** O valor que a tela mostra de início (oculto abre VAZIO: o dado não volta do RH). */
export function valorInicial(c: Campo): unknown {
  if (c.oculto) return c.tipo === 'lista' ? [] : c.tipo === 'sim_nao' ? null : '';
  if (c.tipo === 'lista') return Array.isArray(c.valor) ? c.valor : [];
  if (c.tipo === 'sim_nao') return c.valor === true ? true : c.valor === false ? false : null;
  return c.valor == null ? '' : String(c.valor);
}

/** `mostrarSe` olha o valor DIGITADO do outro campo; sem regra, vale `mostrar`. */
export function campoVisivel(c: Campo, valores: Valores): boolean {
  if (!c.mostrarSe) return c.mostrar;
  return igual(valores[c.mostrarSe.campo], c.mostrarSe.valor);
}

export interface Grupo { nome: string; campos: Campo[] }
export function agruparCampos(campos: Campo[]): Grupo[] {
  const grupos: Grupo[] = [];
  for (const c of campos) {
    const g = grupos.find((x) => x.nome === c.grupo);
    if (g) g.campos.push(c); else grupos.push({ nome: c.grupo, campos: [c] });
  }
  return grupos;
}

const vazio = (v: unknown) => v == null || v === '' || (Array.isArray(v) && v.length === 0);

/**
 * SÓ o que mudou. Campo oculto ("já preenchido") só vai se o gerente digitou;
 * campo não editável ou escondido nunca vai.
 */
export function valoresAlterados(campos: Campo[], valores: Valores): Valores {
  const r: Valores = {};
  for (const c of campos) {
    if (!c.editavel || !campoVisivel(c, valores)) continue;
    const novo = valores[c.chave];
    if (novo === undefined) continue;
    if (c.oculto) { if (!vazio(novo)) r[c.chave] = novo; continue; }
    const antes = valorInicial(c);
    if (c.tipo === 'lista') { if (JSON.stringify(novo) !== JSON.stringify(antes)) r[c.chave] = novo; continue; }
    if (!igual(novo, antes)) r[c.chave] = novo;
  }
  return r;
}

/** Limpa o que vem do navegador antes de mandar ao RH: só chaves e tipos simples. */
export function limparValores(v: unknown): Valores | null {
  const o = obj(v);
  const r: Valores = {};
  let n = 0;
  const simples = (x: unknown): x is string | number | boolean | null => x === null || typeof x === 'boolean' || typeof x === 'number' || (typeof x === 'string' && x.length <= 2000);
  for (const [k, val] of Object.entries(o)) {
    if (!/^[\w.-]{1,80}$/.test(k) || ++n > 200) return null;
    if (simples(val)) { r[k] = typeof val === 'string' ? val.trim() : val; continue; }
    if (Array.isArray(val) && val.length <= 50) {
      const linhas: Record<string, unknown>[] = [];
      for (const linha of val) {
        const lo = obj(linha);
        const limpa: Record<string, unknown> = {};
        for (const [sk, sv] of Object.entries(lo)) { if (!/^[\w.-]{1,80}$/.test(sk) || !simples(sv)) return null; limpa[sk] = typeof sv === 'string' ? sv.trim() : sv; }
        linhas.push(limpa);
      }
      r[k] = linhas;
      continue;
    }
    return null;
  }
  return r;
}

/* ─────────────── ações ─────────────── */

export const MOTIVO_MIN = 5;
export const ASSINATURA_MAX_BYTES = 500 * 1024;

export function assinaturaValida(v: unknown): v is string {
  if (typeof v !== 'string') return false;
  const m = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(v);
  if (!m) return false;
  return Math.floor((m[2]!.length * 3) / 4) <= ASSINATURA_MAX_BYTES;
}

export interface PedidoDeAcao { acao: string; etapaAtual?: string; motivo?: string; assinatura?: string }
export type AcaoValidada = { ok: true; corpo: PedidoDeAcao } | { ok: false; erro: string };

export function validarAcao(d: Record<string, unknown>): AcaoValidada {
  const acao = texto(d.acao, 60);
  if (!/^[a-z_]{3,60}$/.test(acao)) return { ok: false, erro: 'Ação inválida.' };
  const motivo = texto(d.motivo, 1000);
  const etapaAtual = texto(d.etapaAtual, 80);
  const corpo: PedidoDeAcao = { acao };
  if (etapaAtual) corpo.etapaAtual = etapaAtual;
  if (motivo) corpo.motivo = motivo;
  if (acao === 'recusar' && motivo.replace(/[^\p{L}]/gu, '').length < MOTIVO_MIN) return { ok: false, erro: `Escreva o motivo da recusa (pelo menos ${MOTIVO_MIN} letras).` };
  if (acao === 'avancar' && !etapaAtual) return { ok: false, erro: 'Etapa atual não informada. Recarregue a página.' };
  if (acao === 'aprovar_entrevista_tecnica') {
    if (!assinaturaValida(d.assinatura)) return { ok: false, erro: 'Desenhe a assinatura para aprovar.' };
    corpo.assinatura = d.assinatura as string;
  }
  return { ok: true, corpo };
}

/* ─────────────── resposta do RH ─────────────── */

export interface ErroDoRh { status: number; error: string; erros: Record<string, string>; faltando: string[]; recarregar: boolean }

/**
 * O que a tela mostra quando o RH recusa. 409 = a etapa mudou (recarregar);
 * 401/403 = problema de token, que é do SGO e não do gerente → vira 502.
 */
export function lerErroDoRh(status: number, corpo: unknown): ErroDoRh {
  const o = obj(corpo);
  const msg = texto(o.error ?? o.erro ?? o.message, 400);
  const erros: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj(o.erros))) { const t = texto(v, 300); if (t) erros[k] = t; }
  const faltando = lista(o.faltando).map((f) => texto(f, 160)).filter(Boolean);
  if (status === 401 || status === 403) return { status: 502, error: 'O RH não aceitou o acesso do SGO. Avise o administrador (token de envio ao RH).', erros: {}, faltando: [], recarregar: false };
  if (status === 404) return { status: 404, error: msg || 'Candidato não encontrado nesta unidade.', erros, faltando, recarregar: false };
  if (status === 409) return { status: 409, error: 'A etapa mudou. Recarregamos o candidato — confira antes de continuar.', erros, faltando, recarregar: true };
  if (status === 422) return { status: 422, error: msg || 'Confira os campos marcados.', erros, faltando, recarregar: false };
  if (status >= 500) return { status: 502, error: 'O RH está fora do ar no momento. Tente de novo em instantes.', erros: {}, faltando: [], recarregar: false };
  return { status: status >= 400 && status < 500 ? status : 502, error: msg || 'O RH não aceitou o pedido.', erros, faltando, recarregar: false };
}

export const soDigitos = (v: string | null | undefined) => (v ?? '').replace(/\D/g, '');
export const cnpjValido = (v: string | null | undefined) => soDigitos(v).length === 14;

/* ─────────────── apresentação da lista (v1.254.1) ─────────────── */

export interface Progresso { feitas: number; total: number; pct: number; atual: string }

/** Quanto do caminho já foi: etapas concluídas ÷ total. `atual` = a primeira em andamento (ou reprovada). */
export function progressoDasEtapas(etapas: Etapa[], etapaInformada = ''): Progresso {
  const total = etapas.length;
  const feitas = etapas.filter((e) => e.situacao === 'concluida').length;
  const atual = etapaInformada || etapas.find((e) => e.situacao === 'reprovada')?.nome || etapas.find((e) => e.situacao === 'atual')?.nome || '';
  return { feitas, total, pct: total ? Math.round((feitas / total) * 100) : 0, atual };
}

/** "Maria Exemplo da Silva" → "MS" (primeiro e último nome). */
export function iniciaisDoNome(nome: string): string {
  const ps = nome.trim().split(/\s+/).filter((p) => p.length > 0);
  if (ps.length === 0) return '?';
  const a = ps[0]![0] ?? '';
  const b = ps.length > 1 ? ps[ps.length - 1]![0] ?? '' : '';
  return (a + b).toUpperCase();
}

const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export interface FiltroDaLista { busca: string; etapa: string; soComVoce: boolean }

/** Busca por nome, cargo ou unidade (todas as palavras, sem acento) + etapa + "é com você". */
export function filtrarCandidatos<T extends CandidatoResumo & { unitName?: string }>(xs: T[], f: FiltroDaLista): T[] {
  const termos = semAcento(f.busca).split(/\s+/).filter(Boolean);
  return xs.filter((c) => {
    if (f.soComVoce && !c.precisaDoGerente) return false;
    if (f.etapa && c.etapa !== f.etapa) return false;
    if (termos.length === 0) return true;
    const alvo = semAcento(`${c.nome} ${c.cargo} ${c.unitName ?? ''}`);
    return termos.every((t) => alvo.includes(t));
  });
}

/** As etapas que aparecem na lista, com a contagem — na ORDEM do processo (a das etapas do primeiro candidato que a tiver). */
export function contagemPorEtapa(xs: CandidatoResumo[]): { etapa: string; qtd: number }[] {
  const ordem: string[] = [];
  for (const c of xs) for (const e of c.etapas) if (!ordem.includes(e.nome)) ordem.push(e.nome);
  const mapa = new Map<string, number>();
  for (const c of xs) if (c.etapa) mapa.set(c.etapa, (mapa.get(c.etapa) ?? 0) + 1);
  const pos = (n: string) => { const i = ordem.indexOf(n); return i < 0 ? 999 : i; };
  return [...mapa.entries()].map(([etapa, qtd]) => ({ etapa, qtd })).sort((a, b) => pos(a.etapa) - pos(b.etapa) || a.etapa.localeCompare(b.etapa, 'pt-BR'));
}
