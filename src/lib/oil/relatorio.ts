/**
 * RELATÓRIO DO MÊS da coleta de óleo (v1.259.0 — pedido do Daniel, 29/12/2026):
 * tudo o que foi lançado no mês, em litros e em reais, para conferir na tela e
 * mandar em PDF a quem faz a coleta.
 *
 * Módulo PURO (sem banco, sem sessão): a tela, o PDF e os testes fazem a MESMA
 * conta. Dinheiro é somado em centavos e litros em centésimos — somar decimais
 * soltos deixaria o total do rodapé diferente da soma das linhas.
 */
export interface ColetaDoMes {
  id: string;
  /** Dia da coleta, "AAAA-MM-DD". */
  date: string;
  unitId: string;
  unit: string;
  /** Quem coletou: o fornecedor do cadastro ou o nome digitado. */
  collector: string;
  liters: number;
  price: number;
  total: number;
  method: string;
  /** Quem lançou. */
  by: string;
}

export interface GrupoDoMes { key: string; name: string; coletas: number; litros: number; valor: number; precoMedio: number }

export interface ResumoDoMes {
  coletas: number;
  litros: number;
  valor: number;
  /** Valor ÷ litros das coletas que TÊM valor (coleta sem preço não puxa a média para baixo). */
  precoMedio: number;
  /** Coletas lançadas sem valor por litro. */
  semValor: number;
  porUnidade: GrupoDoMes[];
  porColetor: GrupoDoMes[];
  porForma: GrupoDoMes[];
  /** Todas as coletas, da mais antiga para a mais nova (no mesmo dia, por unidade). */
  linhas: ColetaDoMes[];
}

const MES = /^\d{4}-(0[1-9]|1[0-2])$/;
const NOMES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
export const SEM_COLETOR = 'Não informado';
export const SEM_FORMA = 'Não informado';

const cent = (n: number) => Math.round(n * 100);

/** O mês pedido na URL; inválido ou futuro cai no mês de hoje. */
export function lerMes(v: unknown, hoje: string): string {
  const atual = hoje.slice(0, 7);
  return typeof v === 'string' && MES.test(v) && v <= atual ? v : atual;
}

/**
 * O PERÍODO do relatório (v1.260.0): um mês inteiro, ou um intervalo escolhido
 * (`de`/`ate`) — "da metade de outubro até hoje" não cabe em mês nenhum.
 * `mes` é nulo quando o período é escolhido à mão.
 */
export interface PeriodoDoRelatorio { de: string; ate: string; mes: string | null }

const DIA = /^\d{4}-\d{2}-\d{2}$/;
const diaValido = (v: unknown): v is string => typeof v === 'string' && DIA.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;

/**
 * Lê o período da URL. `de` válido (e não futuro) liga o intervalo escolhido:
 * sem `ate`, ou com `ate` antes do início, vai até hoje. Sem `de`, vale o mês.
 */
export function lerPeriodo(q: { mes?: unknown; de?: unknown; ate?: unknown }, hoje: string): PeriodoDoRelatorio {
  if (diaValido(q.de) && q.de <= hoje) {
    const ate = diaValido(q.ate) && q.ate >= q.de ? q.ate : hoje;
    return { de: q.de, ate, mes: null };
  }
  const mes = lerMes(q.mes, hoje);
  return { ...intervaloDoMes(mes), mes };
}

const diaBR = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
/** "Dezembro/2026" ou "15/10/2026 a 29/12/2026". */
export function rotuloDoPeriodo(p: PeriodoDoRelatorio): string {
  return p.mes ? mesPorExtenso(p.mes) : `${diaBR(p.de)} a ${diaBR(p.ate)}`;
}
/** Os parâmetros da URL que reproduzem o período. */
export function queryDoPeriodo(p: PeriodoDoRelatorio): Record<string, string> {
  return p.mes ? { mes: p.mes } : { de: p.de, ate: p.ate };
}
/** "Coleta_de_Oleo_12_2026.pdf" ou "Coleta_de_Oleo_2026-10-15_a_2026-12-29.pdf". */
export function nomeDoPdfDoPeriodo(p: PeriodoDoRelatorio): string {
  return p.mes ? nomeDoPdfDoMes(p.mes) : `Coleta_de_Oleo_${p.de}_a_${p.ate}.pdf`;
}

/** Primeiro e último dia do mês, em "AAAA-MM-DD". */
export function intervaloDoMes(ym: string): { de: string; ate: string } {
  const [a, m] = ym.split('-').map(Number);
  const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return { de: `${ym}-01`, ate: `${ym}-${String(ultimo).padStart(2, '0')}` };
}

/** "2026-12" → "Dezembro/2026". */
export function mesPorExtenso(ym: string): string {
  const [a, m] = ym.split('-');
  return `${NOMES[Number(m) - 1] ?? m}/${a}`;
}

/** Os últimos `n` meses, do atual para trás — as opções do seletor. */
export function mesesParaEscolher(hoje: string, n = 12): { value: string; label: string }[] {
  const [a, m] = hoje.slice(0, 7).split('-').map(Number);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(a, m - 1 - i, 1));
    const ym = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    return { value: ym, label: mesPorExtenso(ym) };
  });
}

const nomeDoColetor = (c: ColetaDoMes) => c.collector.trim() || SEM_COLETOR;

/** Quem coletou no mês, em ordem alfabética — as opções do filtro. */
export function coletoresDoMes(xs: ColetaDoMes[]): string[] {
  return [...new Set(xs.map(nomeDoColetor))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

/** Recorte por unidade e por coletor ('' = todos). */
export function filtrarColetas(xs: ColetaDoMes[], f: { unitId?: string; coletor?: string }): ColetaDoMes[] {
  return xs.filter((c) => (!f.unitId || c.unitId === f.unitId) && (!f.coletor || nomeDoColetor(c) === f.coletor));
}

function agrupar(xs: ColetaDoMes[], chave: (c: ColetaDoMes) => { key: string; name: string }): GrupoDoMes[] {
  const mapa = new Map<string, { key: string; name: string; coletas: number; l: number; v: number; lComValor: number }>();
  for (const c of xs) {
    const k = chave(c);
    const g = mapa.get(k.key) ?? { ...k, coletas: 0, l: 0, v: 0, lComValor: 0 };
    g.coletas += 1; g.l += cent(c.liters); g.v += cent(c.total);
    if (c.total > 0) g.lComValor += cent(c.liters);
    mapa.set(k.key, g);
  }
  return [...mapa.values()]
    .map((g) => ({ key: g.key, name: g.name, coletas: g.coletas, litros: g.l / 100, valor: g.v / 100, precoMedio: g.lComValor > 0 ? g.v / g.lComValor : 0 }))
    .sort((a, b) => b.litros - a.litros || a.name.localeCompare(b.name, 'pt-BR'));
}

export function resumoDoMes(xs: ColetaDoMes[]): ResumoDoMes {
  let l = 0, v = 0, lComValor = 0, semValor = 0;
  for (const c of xs) {
    l += cent(c.liters); v += cent(c.total);
    if (c.total > 0) lComValor += cent(c.liters); else semValor += 1;
  }
  return {
    coletas: xs.length,
    litros: l / 100,
    valor: v / 100,
    precoMedio: lComValor > 0 ? v / lComValor : 0,
    semValor,
    porUnidade: agrupar(xs, (c) => ({ key: c.unitId, name: c.unit })),
    porColetor: agrupar(xs, (c) => ({ key: nomeDoColetor(c), name: nomeDoColetor(c) })),
    porForma: agrupar(xs, (c) => ({ key: c.method || SEM_FORMA, name: c.method || SEM_FORMA })),
    linhas: [...xs].sort((a, b) => a.date.localeCompare(b.date) || a.unit.localeCompare(b.unit, 'pt-BR')),
  };
}

/** "1.234,5" — litros com até 2 casas, sem zeros sobrando. */
export function litrosBR(n: number): string {
  return n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
}

/** "2026-12" + coletor → "Coleta_de_Oleo_12_2026.pdf". */
export function nomeDoPdfDoMes(ym: string): string {
  const [a, m] = ym.split('-');
  return `Coleta_de_Oleo_${m}_${a}.pdf`;
}
