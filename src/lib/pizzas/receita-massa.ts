/**
 * Calculadora de Produção de Massa (v1.252.0) — PURO.
 *
 * A receita padrão da massa Beija-Flor (biga + massa final, 10 kg de farinha)
 * e a conta que a escala para a produção do dia:
 *
 *   peso pedido = grandes × peso da grande + brotinhos × peso do brotinho
 *   fator       = peso pedido ÷ rendimento da receita padrão
 *   ingrediente = quantidade padrão × fator   (biga E massa final, o MESMO fator)
 *
 * Três decisões que não são óbvias:
 *
 * 1. O fator sai do PESO de massa, nunca da contagem de bolas: grande (380 g)
 *    e brotinho (200 g) saem da mesma massa e pesam diferente.
 * 2. A biga NÃO conta duas vezes no rendimento: o rendimento é a soma dos
 *    ingredientes da biga + os ingredientes NOVOS da massa final. A linha
 *    "Biga preparada" da etapa 2 é só apresentação.
 * 3. O MALTE não é opcional (correção do Daniel, 15/12): entra em toda receita.
 * 4. O rendimento TEÓRICO soma ml como se fossem gramas (água, cerveja, óleo):
 *    é estimativa nominal, não aferição. Quando o Administrador grava o
 *    rendimento REAL (massa pesada), ele prevalece — e a tela diz qual dos
 *    dois está em uso.
 *
 * Toda a precisão fica nos números; arredondar é só na apresentação
 * (`formatarQuantidade`).
 */

export type UnidadeDeMedida = 'g' | 'ml';
export type TipoDeInsumo = 'farinha' | 'agua' | 'cerveja' | 'oleo' | 'sal' | 'fermento' | 'malte';

export interface Ingrediente {
  chave: string;
  nome: string;
  quantidade: number;
  unidade: UnidadeDeMedida;
  tipo: TipoDeInsumo;
  /** Ingrediente que só entra quando marcado. Hoje NENHUM é opcional: o malte faz parte da receita (v1.252.1). */
  opcional?: boolean;
}

export interface ReceitaDeMassa {
  biga: Ingrediente[];
  final: Ingrediente[];
  /** Peso de cada bola, em gramas. */
  pesoGrandeG: number;
  pesoBrotinhoG: number;
  /** Massa PESADA de uma receita padrão completa (com o malte), em gramas. Nulo = usar a estimativa teórica. */
  rendimentoRealG: number | null;
  fermentacaoHoras: number;
  fermentacaoTempC: number;
  preparoDaBiga: string[];
  ordemDeMistura: string[];
  fechoDaMistura: string;
}

export const VERSAO_PADRAO = 1;

export const RECEITA_PADRAO: ReceitaDeMassa = {
  biga: [
    { chave: 'biga_farinha', nome: 'Farinha de trigo', quantidade: 3500, unidade: 'g', tipo: 'farinha' },
    { chave: 'biga_agua', nome: 'Água', quantidade: 1575, unidade: 'ml', tipo: 'agua' },
    { chave: 'biga_fermento', nome: 'Fermento biológico seco', quantidade: 3, unidade: 'g', tipo: 'fermento' },
  ],
  final: [
    { chave: 'final_farinha', nome: 'Farinha Graziella', quantidade: 6500, unidade: 'g', tipo: 'farinha' },
    { chave: 'final_agua', nome: 'Água gelada', quantidade: 3225, unidade: 'ml', tipo: 'agua' },
    { chave: 'final_cerveja', nome: 'Cerveja Stella Pilsen', quantidade: 400, unidade: 'ml', tipo: 'cerveja' },
    { chave: 'final_oleo', nome: 'Óleo', quantidade: 250, unidade: 'ml', tipo: 'oleo' },
    { chave: 'final_sal', nome: 'Sal', quantidade: 250, unidade: 'g', tipo: 'sal' },
    { chave: 'final_fermento', nome: 'Fermento biológico seco', quantidade: 10, unidade: 'g', tipo: 'fermento' },
    { chave: 'final_malte', nome: 'Malte', quantidade: 25, unidade: 'g', tipo: 'malte' },
  ],
  pesoGrandeG: 380,
  pesoBrotinhoG: 200,
  rendimentoRealG: null,
  fermentacaoHoras: 16,
  fermentacaoTempC: 18,
  preparoDaBiga: [
    'Misturar a farinha, a água e o fermento.',
    'Homogeneizar até incorporar toda a água, sem desenvolver excessivamente o glúten.',
    'Acondicionar em recipiente fechado.',
    'Fermentar pelo tempo e na temperatura indicados.',
    'Após esse período, manter refrigerada até a utilização, conforme o processo de produção.',
  ],
  ordemDeMistura: [
    'Colocar a biga na masseira.',
    'Acrescentar a água gelada e começar a incorporar.',
    'Adicionar a farinha Graziella.',
    'Acrescentar o fermento biológico seco.',
    'Adicionar o sal.',
    'Incorporar a cerveja Stella Pilsen.',
    'Adicionar o óleo por último.',
  ],
  fechoDaMistura: 'Finalizar a mistura até obter uma massa homogênea, elástica e com boa estrutura.',
};

export const MAX_BOLAS = 5000;
export const MAX_PASSOS = 15;
export const MAX_TEXTO_DO_PASSO = 240;

const soma = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const usados = (xs: Ingrediente[], malte: boolean) => xs.filter((i) => !i.opcional || malte);

/** Peso da biga de UMA receita padrão. */
export const pesoDaBigaPadrao = (r: ReceitaDeMassa) => soma(r.biga.map((i) => i.quantidade));

/** Estimativa nominal: biga + ingredientes novos da massa final (ml contado como g). A biga entra UMA vez. */
export function rendimentoTeorico(r: ReceitaDeMassa, malte = true): number {
  return pesoDaBigaPadrao(r) + soma(usados(r.final, malte).map((i) => i.quantidade));
}

/** O rendimento que a conta usa: o real aferido (mais o malte, se marcado) ou, sem ele, o teórico. */
export function rendimentoEmUso(r: ReceitaDeMassa, malte = true): { gramas: number; origem: 'REAL' | 'TEORICO' } {
  if (r.rendimentoRealG && r.rendimentoRealG > 0) {
    const doMalte = malte ? soma(r.final.filter((i) => i.opcional).map((i) => i.quantidade)) : 0;
    return { gramas: r.rendimentoRealG + doMalte, origem: 'REAL' };
  }
  return { gramas: rendimentoTeorico(r, malte), origem: 'TEORICO' };
}

/** Os percentuais da formulação, DERIVADOS da receita (não digitados): mudam sozinhos se o Administrador alterar a receita. */
export function parametrosDaFormulacao(r: ReceitaDeMassa) {
  const farinhaBiga = soma(r.biga.filter((i) => i.tipo === 'farinha').map((i) => i.quantidade));
  const farinhaFinal = soma(r.final.filter((i) => i.tipo === 'farinha').map((i) => i.quantidade));
  const farinhaTotal = farinhaBiga + farinhaFinal;
  const aguaBiga = soma(r.biga.filter((i) => i.tipo === 'agua').map((i) => i.quantidade));
  const liquidos = soma([...r.biga, ...r.final].filter((i) => i.tipo === 'agua' || i.tipo === 'cerveja').map((i) => i.quantidade));
  const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : 0);
  return { farinhaTotalG: farinhaTotal, bigaPct: pct(farinhaBiga, farinhaTotal), hidratacaoDaBigaPct: pct(aguaBiga, farinhaBiga), hidratacaoTotalPct: pct(liquidos, farinhaTotal) };
}

/** `malte` ficou só por compatibilidade: o malte é da receita e entra SEMPRE (v1.252.1). */
export interface PedidoDeProducao { grandes: number; brotinhos: number; malte?: boolean }
export type RecusaDoPedido = 'QUANTIDADE' | 'ZERO';

/** Inteiro ≥ 0 e dentro do teto; qualquer outra coisa (negativo, fração, texto) é recusa. */
export function quantidadeDeBolas(v: unknown): number | null {
  if (typeof v === 'string' && v.trim() === '') return 0;
  const n = typeof v === 'number' ? v : typeof v === 'string' && /^\d+$/.test(v.trim()) ? Number(v.trim()) : NaN;
  return Number.isInteger(n) && n >= 0 && n <= MAX_BOLAS ? n : null;
}

export function validarPedido(p: { grandes: unknown; brotinhos: unknown }): { ok: true; grandes: number; brotinhos: number } | { ok: false; reason: RecusaDoPedido } {
  const g = quantidadeDeBolas(p.grandes); const b = quantidadeDeBolas(p.brotinhos);
  if (g === null || b === null) return { ok: false, reason: 'QUANTIDADE' };
  if (g + b === 0) return { ok: false, reason: 'ZERO' };
  return { ok: true, grandes: g, brotinhos: b };
}

export interface LinhaCalculada { chave: string; nome: string; quantidade: number; unidade: UnidadeDeMedida; tipo: TipoDeInsumo }

export interface ReceitaCalculada {
  grandes: number; brotinhos: number; bolas: number; malte: boolean;
  pesoGrandeG: number; pesoBrotinhoG: number;
  pesoTotalG: number;
  rendimentoG: number; rendimentoOrigem: 'REAL' | 'TEORICO';
  fator: number;
  biga: LinhaCalculada[];
  pesoDaBigaG: number;
  final: LinhaCalculada[];
  /** Tudo que separar: as farinhas com o nome da receita e o que é o mesmo insumo nas duas etapas somado. */
  resumo: LinhaCalculada[];
  farinhaTotalG: number;
}

const ROTULO_DO_TIPO: Record<TipoDeInsumo, string> = { farinha: 'Farinha', agua: 'Água', cerveja: 'Cerveja', oleo: 'Óleo', sal: 'Sal', fermento: 'Fermento biológico seco', malte: 'Malte' };

/** A receita escalada. Chame só com pedido já validado (`validarPedido`). */
export function calcularReceita(r: ReceitaDeMassa, p: PedidoDeProducao): ReceitaCalculada {
  const pesoTotalG = p.grandes * r.pesoGrandeG + p.brotinhos * r.pesoBrotinhoG;
  const rend = rendimentoEmUso(r, true);
  const fator = rend.gramas > 0 ? pesoTotalG / rend.gramas : 0;
  const escalar = (i: Ingrediente): LinhaCalculada => ({ chave: i.chave, nome: i.nome, quantidade: i.quantidade * fator, unidade: i.unidade, tipo: i.tipo });
  const biga = r.biga.map(escalar);
  const final = usados(r.final, true).map(escalar);
  const todas = [...biga, ...final];

  const resumo: LinhaCalculada[] = [];
  for (const l of todas.filter((x) => x.tipo === 'farinha')) {
    const ja = resumo.find((x) => x.nome === l.nome && x.tipo === 'farinha');
    if (ja) ja.quantidade += l.quantidade; else resumo.push({ ...l, chave: `resumo_${l.chave}` });
  }
  for (const tipo of ['agua', 'cerveja', 'oleo', 'sal', 'fermento', 'malte'] as TipoDeInsumo[]) {
    const doTipo = todas.filter((x) => x.tipo === tipo);
    if (doTipo.length === 0) continue;
    const nome = doTipo.length === 1 ? doTipo[0].nome : ROTULO_DO_TIPO[tipo];
    resumo.push({ chave: `resumo_${tipo}`, nome, quantidade: soma(doTipo.map((x) => x.quantidade)), unidade: doTipo[0].unidade, tipo });
  }

  return {
    grandes: p.grandes, brotinhos: p.brotinhos, bolas: p.grandes + p.brotinhos, malte: true,
    pesoGrandeG: r.pesoGrandeG, pesoBrotinhoG: r.pesoBrotinhoG,
    pesoTotalG, rendimentoG: rend.gramas, rendimentoOrigem: rend.origem, fator,
    biga, pesoDaBigaG: soma(biga.map((x) => x.quantidade)), final, resumo,
    farinhaTotalG: soma(todas.filter((x) => x.tipo === 'farinha').map((x) => x.quantidade)),
  };
}

/* ───────────────────────── apresentação ───────────────────────── */

const nf = (n: number, casas = 0) => n.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: casas });

/** "3 kg 500 g" · "850 g" · "1 L 575 ml" — arredonda só aqui. */
function grandeEPequeno(valor: number, grande: string, pequeno: string): string {
  const inteiro = Math.round(valor);
  if (inteiro < 1000) return `${nf(inteiro)} ${pequeno}`;
  const g = Math.floor(inteiro / 1000); const resto = inteiro % 1000;
  return resto === 0 ? `${nf(g)} ${grande}` : `${nf(g)} ${grande} ${nf(resto)} ${pequeno}`;
}

/** Farinha/sal em kg e g; líquidos em L e ml; fermento em g com até 2 casas; malte em g (1 casa quando pouco). */
export function formatarQuantidade(l: { quantidade: number; unidade: UnidadeDeMedida; tipo: TipoDeInsumo }): string {
  if (l.tipo === 'fermento') return `${nf(Math.round(l.quantidade * 100) / 100, 2)} g`;
  if (l.tipo === 'malte') return `${nf(Math.round(l.quantidade * 10) / 10, 1)} g`;
  return l.unidade === 'ml' ? grandeEPequeno(l.quantidade, 'L', 'ml') : grandeEPequeno(l.quantidade, 'kg', 'g');
}

export const formatarPeso = (gramas: number) => grandeEPequeno(gramas, 'kg', 'g');
export const formatarFator = (f: number) => `× ${nf(Math.round(f * 1000) / 1000, 3)}`;

/* ───────────────────────── o que o Administrador pode gravar ───────────────────────── */

const numeroPositivo = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) && v > 0 && v <= max ? v : null);
const passos = (v: unknown): string[] | null => {
  if (!Array.isArray(v)) return null;
  const xs = v.map((x) => (typeof x === 'string' ? x.trim() : '')).filter(Boolean);
  return xs.length >= 1 && xs.length <= MAX_PASSOS && xs.every((x) => x.length <= MAX_TEXTO_DO_PASSO) ? xs : null;
};

/**
 * Lê uma receita vinda do banco ou do formulário do Administrador. Os
 * INGREDIENTES são os da receita padrão (mesmas chaves, nomes, unidades): só
 * as quantidades mudam. Qualquer coisa fora do esperado devolve nulo — quem
 * chama decide (o banco cai na padrão; o formulário recusa).
 */
export function lerReceita(v: unknown): ReceitaDeMassa | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const etapa = (padrao: Ingrediente[], bruto: unknown): Ingrediente[] | null => {
    if (!Array.isArray(bruto)) return null;
    const saida: Ingrediente[] = [];
    for (const p of padrao) {
      const achado = bruto.find((x) => x && typeof x === 'object' && (x as { chave?: unknown }).chave === p.chave) as { quantidade?: unknown } | undefined;
      const q = numeroPositivo(achado?.quantidade, 1_000_000);
      if (q === null) return null;
      saida.push({ ...p, quantidade: q });
    }
    return saida;
  };
  const biga = etapa(RECEITA_PADRAO.biga, o.biga); const final = etapa(RECEITA_PADRAO.final, o.final);
  const pesoGrandeG = numeroPositivo(o.pesoGrandeG, 5000); const pesoBrotinhoG = numeroPositivo(o.pesoBrotinhoG, 5000);
  const horas = numeroPositivo(o.fermentacaoHoras, 240); const temp = typeof o.fermentacaoTempC === 'number' && o.fermentacaoTempC >= -5 && o.fermentacaoTempC <= 45 ? o.fermentacaoTempC : null;
  const preparo = passos(o.preparoDaBiga); const ordem = passos(o.ordemDeMistura);
  const fecho = typeof o.fechoDaMistura === 'string' && o.fechoDaMistura.trim().length <= MAX_TEXTO_DO_PASSO ? o.fechoDaMistura.trim() : null;
  const real = o.rendimentoRealG === null || o.rendimentoRealG === undefined || o.rendimentoRealG === '' ? null : numeroPositivo(o.rendimentoRealG, 10_000_000);
  if (!biga || !final || !pesoGrandeG || !pesoBrotinhoG || !horas || temp === null || !preparo || !ordem || fecho === null) return null;
  if (o.rendimentoRealG !== null && o.rendimentoRealG !== undefined && o.rendimentoRealG !== '' && real === null) return null;
  return { biga, final, pesoGrandeG: Math.round(pesoGrandeG), pesoBrotinhoG: Math.round(pesoBrotinhoG), rendimentoRealG: real, fermentacaoHoras: horas, fermentacaoTempC: temp, preparoDaBiga: preparo, ordemDeMistura: ordem, fechoDaMistura: fecho };
}

/** O que mudou entre duas receitas, em frases curtas — vai para o histórico de versões e para a Auditoria. */
export function diferencasDaReceita(antes: ReceitaDeMassa, depois: ReceitaDeMassa): string[] {
  const d: string[] = [];
  const etapas: ['biga' | 'final', string][] = [['biga', 'Biga'], ['final', 'Massa final']];
  for (const [k, rotulo] of etapas) for (const i of depois[k]) {
    const a = antes[k].find((x) => x.chave === i.chave);
    if (a && a.quantidade !== i.quantidade) d.push(`${rotulo} · ${i.nome}: ${nf(a.quantidade, 2)} → ${nf(i.quantidade, 2)} ${i.unidade}`);
  }
  if (antes.pesoGrandeG !== depois.pesoGrandeG) d.push(`Bola grande: ${antes.pesoGrandeG} → ${depois.pesoGrandeG} g`);
  if (antes.pesoBrotinhoG !== depois.pesoBrotinhoG) d.push(`Bola brotinho: ${antes.pesoBrotinhoG} → ${depois.pesoBrotinhoG} g`);
  if (antes.rendimentoRealG !== depois.rendimentoRealG) d.push(`Rendimento real: ${antes.rendimentoRealG === null ? 'não aferido' : `${nf(antes.rendimentoRealG, 1)} g`} → ${depois.rendimentoRealG === null ? 'não aferido' : `${nf(depois.rendimentoRealG, 1)} g`}`);
  if (antes.fermentacaoHoras !== depois.fermentacaoHoras) d.push(`Fermentação: ${antes.fermentacaoHoras} → ${depois.fermentacaoHoras} h`);
  if (antes.fermentacaoTempC !== depois.fermentacaoTempC) d.push(`Temperatura: ${antes.fermentacaoTempC} → ${depois.fermentacaoTempC} °C`);
  if (antes.preparoDaBiga.join('\n') !== depois.preparoDaBiga.join('\n')) d.push('Modo de preparo da biga alterado');
  if (antes.ordemDeMistura.join('\n') !== depois.ordemDeMistura.join('\n') || antes.fechoDaMistura !== depois.fechoDaMistura) d.push('Ordem de mistura alterada');
  return d;
}

export const FORMATO_DE_DATA = /^\d{4}-\d{2}-\d{2}$/;
export const nomeDoResponsavel = (v: unknown): string | null => {
  const s = typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '';
  return s.length >= 2 && s.length <= 80 ? s : null;
};
