/**
 * PAGAMENTO EXTRA — a conta, sem banco.
 *
 * A operação, nas palavras do Pedro: "o funcionário faz hora extra durante o
 * mês; pegamos o relatório das horas do mês e pagamos no mês seguinte". Daí a
 * regra de origem: **competência = mês SEGUINTE ao dia trabalhado** (15/09 →
 * 2026-10). Desde 23/11/2026 o período é de 23 a 22 (ver
 * `competenciaDaHoraExtra`). A regra mora aqui, e só aqui, para
 * a tela de Pagamentos (que avisa em qual competência a HE vai cair), o quadro
 * e o teste lerem a mesma coisa.
 *
 * Puro: sem Prisma, sem Date do relógio. Tudo recebe e devolve 'AAAA-MM' ou
 * 'AAAA-MM-DD'.
 */

const MES = /^\d{4}-\d{2}$/;
const DIA = /^\d{4}-\d{2}-\d{2}/;

/** 'AAAA-MM' + n meses (n pode ser negativo). */
export function somarMeses(competencia: string, n: number): string {
  const [y, m] = competencia.split('-').map(Number);
  const total = y * 12 + (m - 1) + n;
  const ano = Math.floor(total / 12);
  const mes = (total % 12) + 1;
  return `${ano}-${String(mes).padStart(2, '0')}`;
}

/**
 * PERÍODO DE 23 A 22 (v1.232.0 — decisão do Daniel, 30/11/2026): a competência
 * da hora extra fecha no dia 22. Trabalhou de 23/11 a 22/12 → competência
 * DEZEMBRO. Vale para o dia trabalhado a partir de `INICIO_DO_PERIODO_23_A_22`;
 * antes disso segue a regra antiga (mês cheio, competência do mês seguinte), e
 * os fechamentos já feitos não mudam.
 *
 * A emenda cai sozinha: 01 a 22/11 já ia para dezembro pela regra antiga, e
 * 23/11 a 22/12 vai para dezembro pela nova — dezembro/2026 cobre de 01/11 a
 * 22/12, sem dia sem dono nem dia em duas competências.
 */
export const INICIO_DO_PERIODO_23_A_22 = '2026-11-23';
export const DIA_DE_CORTE = 23;
/** A competência da emenda (a primeira que fecha no dia 22). */
const COMPETENCIA_DA_EMENDA = '2026-12';

/** Em qual competência entra a hora extra do dia `diaISO`. */
export function competenciaDaHoraExtra(diaISO: string): string | null {
  if (!DIA.test(diaISO)) return null;
  const dia = diaISO.slice(0, 10);
  const mes = dia.slice(0, 7);
  if (dia < INICIO_DO_PERIODO_23_A_22) return somarMeses(mes, 1);
  return Number(dia.slice(8, 10)) >= DIA_DE_CORTE ? somarMeses(mes, 1) : mes;
}

/** Os dias trabalhados que a competência 'AAAA-MM' paga — o inverso da função acima. */
export function periodoDaCompetencia(competencia: string): { de: string; ate: string } | null {
  if (!MES.test(competencia)) return null;
  const anterior = somarMeses(competencia, -1);
  if (competencia < COMPETENCIA_DA_EMENDA) return limitesDoMes(anterior);
  const ate = `${competencia}-${DIA_DE_CORTE - 1}`;
  if (competencia === COMPETENCIA_DA_EMENDA) return { de: `${anterior}-01`, ate };
  return { de: `${anterior}-${DIA_DE_CORTE}`, ate };
}

/** "01/11/2026 a 22/12/2026" — o período escrito, para a tela dizer o que a competência paga. */
export function rotuloDoPeriodo(competencia: string): string {
  const p = periodoDaCompetencia(competencia);
  if (!p) return competencia;
  const br = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
  return `${br(p.de)} a ${br(p.ate)}`;
}

/** O inverso: a competência 'AAAA-MM' paga as horas extras de qual mês? */
export function mesTrabalhadoDa(competencia: string): string | null {
  if (!MES.test(competencia)) return null;
  return somarMeses(competencia, -1);
}

/** Primeiro e último dia ('AAAA-MM-DD') de um mês 'AAAA-MM'. */
export function limitesDoMes(mes: string): { de: string; ate: string } | null {
  if (!MES.test(mes)) return null;
  const [y, m] = mes.split('-').map(Number);
  const ultimo = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { de: `${mes}-01`, ate: `${mes}-${String(ultimo).padStart(2, '0')}` };
}

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** '2026-10' → 'outubro de 2026'. */
export function rotuloDaCompetencia(competencia: string): string {
  if (!MES.test(competencia)) return competencia;
  const [y, m] = competencia.split('-');
  return `${MESES[Number(m) - 1]} de ${y}`;
}

/* ───────────────────── soma por colaborador ───────────────────── */

export type StatusDaHoraExtra = 'APPROVED' | 'PAID';

export interface HoraExtraDoQuadro {
  id: string;
  unitId: string;
  /** Chave do colaborador: o id do cadastro, ou o nome quando a HE é antiga e só tem nome. */
  collaboratorId: string | null;
  colaborador: string;
  dia: string;
  inicio: string | null;
  fim: string | null;
  horas: number | null;
  valorHora: number | null;
  vt: number;
  valor: number;
  status: StatusDaHoraExtra;
  aprovadoPor: string | null;
  aprovadoEm: Date | null;
}

export interface ColaboradorNoQuadro {
  chave: string;
  collaboratorId: string | null;
  colaborador: string;
  unitId: string;
  horasExtras: HoraExtraDoQuadro[];
  horas: number;
  valor: number;
  /** Última aprovação entre as HE somadas — é a "Data Cadastro" do arquivo. */
  ultimaAprovacaoEm: Date | null;
  /** Tudo pago, tudo aprovado, ou misto. */
  status: 'PAID' | 'APPROVED' | 'MISTO';
}

const centavos = (n: number) => Math.round(n * 100) / 100;

/**
 * Uma linha por colaborador E por unidade, somando as horas extras dele.
 *
 * O arquivo da administradora tem uma linha por pessoa, e a mesma pessoa em
 * duas unidades é duas linhas (a unidade de trabalho é coluna do arquivo).
 * HE antiga sem `collaboratorId` agrupa pelo NOME — é o que ela tem.
 */
export function somarPorColaborador(hes: HoraExtraDoQuadro[]): ColaboradorNoQuadro[] {
  const por = new Map<string, ColaboradorNoQuadro>();
  for (const h of hes) {
    const chave = `${h.unitId}|${h.collaboratorId ?? `nome:${h.colaborador.trim().toLowerCase()}`}`;
    const g = por.get(chave) ?? {
      chave, collaboratorId: h.collaboratorId, colaborador: h.colaborador, unitId: h.unitId,
      horasExtras: [], horas: 0, valor: 0, ultimaAprovacaoEm: null, status: h.status,
    };
    g.horasExtras.push(h);
    g.horas = centavos(g.horas + (h.horas ?? 0));
    g.valor = centavos(g.valor + h.valor);
    if (h.aprovadoEm && (!g.ultimaAprovacaoEm || h.aprovadoEm > g.ultimaAprovacaoEm)) g.ultimaAprovacaoEm = h.aprovadoEm;
    if (g.status !== h.status) g.status = 'MISTO';
    por.set(chave, g);
  }
  for (const g of por.values()) g.horasExtras.sort((a, b) => a.dia.localeCompare(b.dia));
  return [...por.values()].sort((a, b) => a.colaborador.localeCompare(b.colaborador, 'pt-BR'));
}
