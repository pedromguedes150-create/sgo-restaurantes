import { resumoDaFolga, type ModoDeFolga } from '@/lib/schedule/vigencia';

/**
 * TERMO DE MUDANÇA DE HORÁRIO/ESCALA — regras PURAS (v1.253.0).
 *
 * O desenho é o do SGO dos postos: mudar a escala de quem JÁ tem escala não
 * muda nada na hora. Gera um termo aditivo no ZapSign; o horário novo só passa
 * a valer quando o colaborador e o gestor assinam.
 */

export type StatusDoTermo = 'AGUARDANDO' | 'ASSINADO' | 'RECUSADO' | 'CANCELADO' | 'EXPIRADO';
export const ROTULO_DO_TERMO: Record<StatusDoTermo, string> = {
  AGUARDANDO: 'Aguardando assinatura',
  ASSINADO: 'Assinado — escala aplicada',
  RECUSADO: 'Recusado',
  CANCELADO: 'Cancelado',
  EXPIRADO: 'Prazo vencido',
};
export const TOM_DO_TERMO: Record<StatusDoTermo, 'medium' | 'success' | 'critical' | 'neutral'> = {
  AGUARDANDO: 'medium', ASSINADO: 'success', RECUSADO: 'critical', CANCELADO: 'neutral', EXPIRADO: 'critical',
};

/** Dias corridos para assinar; depois disso o termo vence e nada muda. */
export const DIAS_PARA_ASSINAR = 10;

export type PapelDoSignatario = 'COLABORADOR' | 'GESTOR';
export type SituacaoDoSignatario = 'NAO_ABRIU' | 'ABRIU' | 'ASSINOU' | 'RECUSOU';
export interface Signatario {
  papel: PapelDoSignatario;
  nome: string;
  token: string;
  signUrl: string;
  status: SituacaoDoSignatario;
  signedAt: string | null;
}
export const ROTULO_DO_PAPEL: Record<PapelDoSignatario, string> = { COLABORADOR: 'Colaborador', GESTOR: 'Gestor da unidade' };
export const ROTULO_DO_SIGNATARIO: Record<SituacaoDoSignatario, string> = {
  NAO_ABRIU: 'Ainda não abriu', ABRIU: 'Abriu, não assinou', ASSINOU: 'Assinou', RECUSOU: 'Recusou',
};

/**
 * O ZapSign devolve a situação do signatário com grafias diferentes conforme a
 * rota (new · link-opened · signed / nao_abriu · abriu · assinou · recusou).
 * Tudo cai em quatro estados; o que não for reconhecido é "não abriu".
 */
export function situacaoDoSignatario(bruto: unknown, signedAt?: unknown): SituacaoDoSignatario {
  const s = String(bruto ?? '').toLowerCase();
  if (s === 'signed' || s === 'assinou' || (signedAt && s !== 'recusou' && s !== 'refused')) return 'ASSINOU';
  if (s === 'recusou' || s === 'refused' || s === 'recusado') return 'RECUSOU';
  if (s === 'link-opened' || s === 'abriu-link' || s === 'abriu') return 'ABRIU';
  return 'NAO_ABRIU';
}

/** O que o documento inteiro diz: assinado por todos, recusado, ou ainda em curso. */
export function situacaoDoDocumento(statusDoDoc: unknown, signatarios: Pick<Signatario, 'status'>[]): 'ASSINADO' | 'RECUSADO' | 'AGUARDANDO' {
  const s = String(statusDoDoc ?? '').toLowerCase();
  if (s === 'recusado' || s === 'refused' || signatarios.some((x) => x.status === 'RECUSOU')) return 'RECUSADO';
  /* "signed" no documento só vale se TODOS assinaram: aplicar a escala com uma
     assinatura faltando seria o contrário do que o termo existe para garantir. */
  if (signatarios.length > 0 && signatarios.every((x) => x.status === 'ASSINOU')) return 'ASSINADO';
  return 'AGUARDANDO';
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;
export const dataBR = (iso: string) => (ISO.test(iso) ? iso.split('-').reverse().join('/') : iso);

export function somarDias(iso: string, dias: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + dias)).toISOString().slice(0, 10);
}
export const limiteParaAssinar = (hoje: string) => somarDias(hoje, DIAS_PARA_ASSINAR);
export const prazoVencido = (limite: string, hoje: string) => hoje > limite;

/**
 * A escala entra em vigor no dia pedido — ou no dia da última assinatura, se
 * ela veio depois. Aplicar para trás reescreveria dias já trabalhados no
 * horário antigo.
 */
export const dataDeAplicacao = (valeDe: string, diaDaAssinatura: string) => (diaDaAssinatura > valeDe ? diaDaAssinatura : valeDe);

export interface EscalaDescrita {
  tipoNome: string | null;
  workDays: number;
  offDays: number;
  offMode: ModoDeFolga;
  weeklyOffDay: number | null;
  sundayOfMonth: number | null;
  /** Rodízio de domingo do 5x2 (v1.257.0). */
  sundayRefDate?: string | null;
  rotationMask?: string | null;
  /** Início do ciclo ('AAAA-MM-DD') — só entra no texto quando o ciclo não fecha na semana. */
  anchorDate: string | null;
  startTime: string | null;
  breakTime: string | null;
  endTime: string | null;
}

/** A escala em uma frase, do jeito que vai escrita no termo. */
export function descreverEscala(e: EscalaDescrita): string {
  const ciclo = `${e.workDays}x${e.offDays}`;
  const semanal = e.workDays + e.offDays === 7;
  const partes: string[] = [`escala ${ciclo}`];
  if (semanal) partes.push(resumoDaFolga(e.offMode, e.weeklyOffDay, e.sundayOfMonth, e));
  else if (e.anchorDate) partes.push(`com dia de trabalho em ${dataBR(e.anchorDate)} e sequência pelo ciclo`);
  if (e.startTime && e.endTime) partes.push(`das ${e.startTime}h às ${e.endTime}h`);
  else if (e.startTime) partes.push(`com entrada às ${e.startTime}h`);
  if (e.breakTime) partes.push(`com intervalo para repouso e alimentação a partir das ${e.breakTime}h`);
  return partes.join(', ');
}

/* ───────── O modelo do termo ───────── */

export const VARIAVEIS_DO_TERMO = ['NOME', 'CPF', 'FUNCAO', 'EMPRESA', 'CNPJ', 'UNIDADE', 'HORARIO_ATUAL', 'HORARIO_NOVO', 'A_PARTIR_DE', 'DATA'] as const;
export type VariavelDoTermo = (typeof VARIAVEIS_DO_TERMO)[number];
/** Sem estas o termo não diz o que mudou: o modelo é recusado. */
export const VARIAVEIS_OBRIGATORIAS: VariavelDoTermo[] = ['NOME', 'HORARIO_ATUAL', 'HORARIO_NOVO', 'A_PARTIR_DE'];
export const MODELO_MIN = 80;
export const MODELO_MAX = 6000;

/**
 * SUGESTÃO de texto — NUNCA é usada sozinha: a tela só a coloca no campo para
 * o Administrador revisar com o RH e salvar. Sem modelo salvo, nenhum termo sai.
 */
export const MODELO_SUGERIDO = [
  'TERMO ADITIVO AO CONTRATO DE TRABALHO — ALTERAÇÃO DE HORÁRIO',
  '',
  'Pelo presente instrumento, {{EMPRESA}}, inscrita no CNPJ sob o nº {{CNPJ}}, doravante EMPREGADORA, e {{NOME}}, CPF {{CPF}}, {{FUNCAO}}, doravante EMPREGADO(A), lotado(a) na unidade {{UNIDADE}}, resolvem, de comum acordo, aditar o contrato de trabalho nos termos abaixo.',
  '',
  '1. O horário de trabalho do(a) EMPREGADO(A), hoje em {{HORARIO_ATUAL}}, fica alterado para {{HORARIO_NOVO}}, a partir de {{A_PARTIR_DE}}.',
  '',
  '2. Permanecem inalteradas as demais cláusulas e condições do contrato de trabalho.',
  '',
  '3. O(A) EMPREGADO(A) declara estar ciente e de acordo com a alteração.',
  '',
  'E, por estarem de acordo, assinam eletronicamente o presente termo.',
  '',
  '{{DATA}}',
].join('\n');

export function variaveisAusentes(modelo: string): VariavelDoTermo[] {
  return VARIAVEIS_OBRIGATORIAS.filter((v) => !modelo.includes(`{{${v}}}`));
}

export function validarModelo(modelo: string): string | null {
  const t = (modelo ?? '').trim();
  if (t.length < MODELO_MIN) return `O texto do termo está curto demais (mínimo ${MODELO_MIN} caracteres).`;
  if (t.length > MODELO_MAX) return `O texto do termo passa de ${MODELO_MAX} caracteres.`;
  const faltam = variaveisAusentes(t);
  if (faltam.length) return `Falta no texto: ${faltam.map((v) => `{{${v}}}`).join(', ')}.`;
  const estranhas = [...t.matchAll(/\{\{([^}]*)\}\}/g)].map((m) => m[1]).filter((v) => !(VARIAVEIS_DO_TERMO as readonly string[]).includes(v));
  if (estranhas.length) return `Campo desconhecido no texto: {{${estranhas[0]}}}.`;
  return null;
}

/** Troca cada {{CAMPO}} pelo valor; campo sem valor vira um traço, nunca some calado. */
export function preencherModelo(modelo: string, valores: Partial<Record<VariavelDoTermo, string>>): string {
  return modelo.replace(/\{\{([A-Z_]+)\}\}/g, (_, k: string) => {
    const v = valores[k as VariavelDoTermo];
    return v && v.trim() ? v.trim() : '—';
  });
}

export function cpfFormatado(cpf: string | null | undefined): string {
  const d = (cpf ?? '').replace(/\D/g, '');
  return d.length === 11 ? `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}` : '';
}
export function cnpjFormatado(cnpj: string | null | undefined): string {
  const d = (cnpj ?? '').replace(/\D/g, '');
  return d.length === 14 ? `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}` : '';
}

/** Quem pode cancelar um termo pendente, além de quem o pediu. */
export const PODE_CANCELAR = ['ADMIN', 'CEO', 'SUPERVISOR', 'COORDINATOR'];
/** Quem pode aplicar a escala SEM termo (correção de cadastro). */
export const PODE_DISPENSAR_TERMO = ['ADMIN', 'CEO'];

/**
 * A mudança precisa de termo?
 *
 * Não precisa: integração desligada · primeira escala da pessoa (é cadastro do
 * que já se pratica) · nada do que o termo descreve mudou (ex.: só o turno do
 * Mapa) · Administrador dispensou de propósito.
 */
export function precisaDeTermo(a: { integracaoLigada: boolean; temEscalaVigente: boolean; textoDe: string; textoPara: string; dispensado: boolean }): boolean {
  if (!a.integracaoLigada || !a.temEscalaVigente || a.dispensado) return false;
  return a.textoDe !== a.textoPara;
}
