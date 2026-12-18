/**
 * QUADRO IDEAL DE FUNCIONÁRIOS — regras PURAS (v1.250.0).
 *
 * Pedido do Daniel (08/12/2026, planilha "Escalas Dezembro/2026 42h"): quantas
 * pessoas cada unidade DEVERIA ter, por função, ao lado de quantas ela TEM —
 * e o que está em aberto em Solicitação de Vagas.
 *
 * Três fontes, nenhuma duplicada:
 *   • IDEAL  = o que a administração parametriza (nasce da planilha);
 *   • ATUAL  = colaboradores ATIVOS que o RH sincroniza (o cargo do RH manda);
 *   • VAGAS  = as posições pedidas no módulo Solicitação de Vagas.
 *
 * O cargo do RH vem em dezenas de grafias ("COZINHEIRA(O)", "AXILIAR DE
 * COZINHA", "GARCOM / GARCONETE"). Aqui ele é ALOCADO numa FUNÇÃO do quadro por
 * palavra-chave; o que não casa com função nenhuma (vigia, motorista…) fica
 * "fora do quadro" — aparece na tela, e não entra na conta de déficit/excedente.
 *
 * Nada aqui lê banco: a tela, a rota e os testes chamam as mesmas funções.
 */

import { normalizarFuncao } from '@/lib/treinamentos/aplicabilidade';

export type Funcao =
  | 'CAIXA' | 'ATENDIMENTO' | 'COZINHA' | 'CHURRASQUEIRO' | 'PIZZARIA'
  | 'LIMPEZA' | 'CAMARA_FRIA' | 'APRENDIZ' | 'CURINGA' | 'LIDERANCA';

export interface DefinicaoDaFuncao {
  key: Funcao;
  label: string;
  /** O que o RH costuma chamar de quê — só para a tela explicar a alocação. */
  cargos: string;
  /**
   * Função que só conta ONDE foi parametrizada. A planilha não lista gerente e
   * encarregado na maioria das unidades: contá-los sempre viraria "excedente"
   * em toda a rede.
   */
  opcional?: boolean;
}

export const FUNCOES: DefinicaoDaFuncao[] = [
  { key: 'ATENDIMENTO', label: 'Atendimento', cargos: 'Balconista, atendente, garçom/garçonete (balcão, salão, balança, madrugada)' },
  { key: 'CAIXA', label: 'Caixa', cargos: 'Operador(a) de caixa' },
  { key: 'COZINHA', label: 'Cozinha', cargos: 'Cozinheiro(a), auxiliar e chefe de cozinha, saladeira' },
  { key: 'CHURRASQUEIRO', label: 'Churrasqueiro', cargos: 'Churrasqueiro e auxiliar de churrasqueiro' },
  { key: 'PIZZARIA', label: 'Pizzaria', cargos: 'Pizzaiolo e auxiliar de pizzaiolo' },
  { key: 'LIMPEZA', label: 'Limpeza', cargos: 'Faxineiro(a), limpeza, serviços gerais' },
  { key: 'CAMARA_FRIA', label: 'Câmara fria', cargos: 'Operador e auxiliar de câmara fria' },
  { key: 'APRENDIZ', label: 'Aprendiz', cargos: 'Jovem aprendiz' },
  { key: 'CURINGA', label: 'Curinga', cargos: 'Sem cargo próprio no RH: quem cobre aparece na função do registro' },
  { key: 'LIDERANCA', label: 'Liderança', cargos: 'Gerente, encarregado(a), coordenação', opcional: true },
];

const POR_CHAVE = new Map(FUNCOES.map((f) => [f.key, f]));
export const rotuloDaFuncao = (f: Funcao) => POR_CHAVE.get(f)?.label ?? f;
export const ehFuncao = (v: unknown): v is Funcao => typeof v === 'string' && POR_CHAVE.has(v as Funcao);

/**
 * Em que função do quadro um cargo cai. A ORDEM importa: "jovem aprendiz -
 * comércio" é aprendiz antes de qualquer outra coisa; "lavador de caixas" não é
 * caixa; "chefe de cozinha" é cozinha, não liderança.
 */
export function funcaoDoCargo(cargo: string | null | undefined): Funcao | null {
  const c = normalizarFuncao(cargo);
  if (!c) return null;
  if (/aprendiz/.test(c)) return 'APRENDIZ';
  if (/lavador/.test(c)) return null;
  if (/curinga|coringa/.test(c)) return 'CURINGA';
  if (/pizzaiol|pizzar/.test(c)) return 'PIZZARIA';
  if (/churrasq/.test(c)) return 'CHURRASQUEIRO';
  if (/camara/.test(c)) return 'CAMARA_FRIA';
  if (/cozinh|saladeir|salada/.test(c)) return 'COZINHA';
  if (/caixa/.test(c)) return 'CAIXA';
  if (/faxin|limpeza|servicos gerais/.test(c)) return 'LIMPEZA';
  if (/balconista|atendente|atendimento|garco|balcao|salao|balanca/.test(c)) return 'ATENDIMENTO';
  if (/gerente|coordena|encarregad/.test(c)) return 'LIDERANCA';
  return null;
}

// ───────────────────────── configuração gravada ─────────────────────────

export type QuadroDaUnidade = Partial<Record<Funcao, number>>;

/** Onde uma pessoa conta no quadro, quando o cargo do RH não diz a função real. 'FORA' = não entra na conta. */
export type Alocacao = Funcao | 'FORA';
/** unidade → colaborador → função. Só o que foi alocado À MÃO mora aqui; o resto segue o cargo do RH. */
export type AlocacoesDoQuadro = Record<string, Record<string, Alocacao>>;
export const ehAlocacao = (v: unknown): v is Alocacao => v === 'FORA' || ehFuncao(v);
export const rotuloDaAlocacao = (a: Alocacao) => (a === 'FORA' ? 'Fora do quadro' : rotuloDaFuncao(a));

export interface ConfigDoQuadro {
  unidades: Record<string, QuadroDaUnidade>;
  /** Alocações manuais (v1.255.0). */
  alocacoes: AlocacoesDoQuadro;
  /** Limite global de vagas autorizadas no ciclo. */
  limite: number;
  /** Início do ciclo (AAAA-MM-DD): contratações a partir daqui consomem o limite. */
  cicloInicio: string;
}

export const LIMITE_PADRAO = 50;
export const CICLO_PADRAO = '2026-12-01';
export const MAX_POR_FUNCAO = 200;
export const MAX_LIMITE = 1000;

const ehDia = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T12:00:00Z`));

/** PURA: o quadro de uma unidade sem lixo — só função conhecida, inteiro 1..200 (zero some). */
export function normalizarQuadro(v: unknown): QuadroDaUnidade {
  const out: QuadroDaUnidade = {};
  if (!v || typeof v !== 'object') return out;
  for (const f of FUNCOES) {
    const n = Number((v as Record<string, unknown>)[f.key]);
    if (Number.isInteger(n) && n > 0 && n <= MAX_POR_FUNCAO) out[f.key] = n;
  }
  return out;
}

/** PURA: o que estiver gravado vira uma configuração válida (nunca lança). */
export function lerConfig(valor: string | null | undefined): ConfigDoQuadro {
  const vazio: ConfigDoQuadro = { unidades: {}, alocacoes: {}, limite: LIMITE_PADRAO, cicloInicio: CICLO_PADRAO };
  if (!valor) return vazio;
  try {
    const v = JSON.parse(valor) as Record<string, unknown>;
    if (!v || typeof v !== 'object') return vazio;
    const unidades: Record<string, QuadroDaUnidade> = {};
    if (v.unidades && typeof v.unidades === 'object') {
      for (const [id, q] of Object.entries(v.unidades as Record<string, unknown>)) {
        if (!id || id.length > 64) continue;
        const limpo = normalizarQuadro(q);
        if (Object.keys(limpo).length > 0) unidades[id] = limpo;
      }
    }
    const alocacoes: AlocacoesDoQuadro = {};
    if (v.alocacoes && typeof v.alocacoes === 'object') {
      for (const [uid, porPessoa] of Object.entries(v.alocacoes as Record<string, unknown>)) {
        if (!uid || uid.length > 64 || !porPessoa || typeof porPessoa !== 'object') continue;
        const limpo: Record<string, Alocacao> = {};
        for (const [cid, a] of Object.entries(porPessoa as Record<string, unknown>)) if (cid && cid.length <= 64 && ehAlocacao(a)) limpo[cid] = a;
        if (Object.keys(limpo).length > 0) alocacoes[uid] = limpo;
      }
    }
    const limite = Number(v.limite);
    return {
      unidades,
      alocacoes,
      limite: Number.isInteger(limite) && limite >= 0 && limite <= MAX_LIMITE ? limite : LIMITE_PADRAO,
      cicloInicio: ehDia(v.cicloInicio) ? v.cicloInicio : CICLO_PADRAO,
    };
  } catch {
    return vazio;
  }
}

export const totalDoQuadro = (q: QuadroDaUnidade | undefined) => Object.values(q ?? {}).reduce((s, n) => s + (n ?? 0), 0);

/** PURA: confere o que a administração digitou para o limite e o ciclo. */
export function validarLimite(limite: unknown, cicloInicio: unknown, hoje: string): { ok: true; limite: number; cicloInicio: string } | { ok: false; erro: string } {
  const n = Number(limite);
  if (!Number.isInteger(n) || n < 0 || n > MAX_LIMITE) return { ok: false, erro: `Informe o limite de vagas como número inteiro entre 0 e ${MAX_LIMITE}.` };
  if (!ehDia(cicloInicio)) return { ok: false, erro: 'Informe a data de início do ciclo.' };
  if (cicloInicio > hoje) return { ok: false, erro: 'O início do ciclo não pode ser uma data futura.' };
  return { ok: true, limite: n, cicloInicio };
}

// ───────────────────────── base da planilha ─────────────────────────

/**
 * A planilha "Escalas Dezembro/2026 42h" contada: cada linha de pessoa (com
 * nome OU "a contratar") nos três blocos — dia ímpar, todo dia e dia par — é
 * UMA posição. Os setores da planilha foram alocados nas funções do quadro:
 * balcão, salão, madrugada, balança e atendimento → Atendimento; cozinheiro,
 * aux. de cozinha, saladeira/salada → Cozinha; faxina → Limpeza.
 *
 * `chaves` casa com o nome da unidade OU com a razão social do RH (sem acento).
 * Só nomes de UNIDADE aqui — nenhum nome de pessoa da planilha entra no código.
 */
export interface UnidadeDaBase { nome: string; chaves: string[]; exata?: string[]; quadro: QuadroDaUnidade }

export const BASE_DEZ_2026: UnidadeDaBase[] = [
  { nome: 'Moreira', chaves: ['moreira'], quadro: { ATENDIMENTO: 22, CAIXA: 6, COZINHA: 9, CHURRASQUEIRO: 4, LIMPEZA: 4, CAMARA_FRIA: 1, APRENDIZ: 1, CURINGA: 1 } },
  { nome: 'Lins e Guedes (Matriz)', chaves: ['matriz'], exata: ['comercial lins e guedes ltda me', 'lins e guedes'], quadro: { ATENDIMENTO: 26, CAIXA: 6, COZINHA: 9, CHURRASQUEIRO: 4, LIMPEZA: 3, CAMARA_FRIA: 1, CURINGA: 2 } },
  { nome: 'Jardim Teresópolis', chaves: ['teresopolis'], quadro: { ATENDIMENTO: 12, CAIXA: 2, COZINHA: 9, CHURRASQUEIRO: 4, PIZZARIA: 3, LIMPEZA: 2, CAMARA_FRIA: 1, APRENDIZ: 2 } },
  { nome: 'KM 13', chaves: ['km13', 'km 13'], quadro: { ATENDIMENTO: 18, CAIXA: 6, COZINHA: 11, CHURRASQUEIRO: 4, LIMPEZA: 3, CAMARA_FRIA: 1, CURINGA: 2 } },
  { nome: 'Vivendas', chaves: ['vivendas'], quadro: { ATENDIMENTO: 18, CAIXA: 5, COZINHA: 10, CHURRASQUEIRO: 3, LIMPEZA: 2, CAMARA_FRIA: 1 } },
  { nome: 'Santo Antônio do Amparo', chaves: ['amparo'], quadro: { ATENDIMENTO: 10, CAIXA: 4, COZINHA: 5, LIMPEZA: 2, CURINGA: 1 } },
  { nome: 'Vespasiano', chaves: ['vespasiano'], quadro: { ATENDIMENTO: 5, COZINHA: 2 } },
  { nome: 'Igarapé (Lanchonete)', chaves: ['igarape'], quadro: { ATENDIMENTO: 6, CAIXA: 4 } },
  { nome: 'Nova União', chaves: ['nova uniao'], quadro: { ATENDIMENTO: 18, CAIXA: 5, COZINHA: 8, CHURRASQUEIRO: 4, LIMPEZA: 3, CAMARA_FRIA: 1, LIDERANCA: 2 } },
];

/** PURA: qual linha da base é desta unidade (nome ou razão social do RH). Nada parecido → null. */
export function unidadeDaBase(u: { name: string; rhUnitName?: string | null }): UnidadeDaBase | null {
  const textos = [normalizarFuncao(u.name), normalizarFuncao(u.rhUnitName)].filter(Boolean);
  const achadas = BASE_DEZ_2026.filter((b) =>
    textos.some((t) => b.chaves.some((c) => t.includes(c)) || (b.exata ?? []).includes(t)));
  return achadas.length === 1 ? achadas[0] : null;
}

// ───────────────────────── a conta ─────────────────────────

export interface UnidadeEntrada { id: string; nome: string }
export interface ColaboradorEntrada { id: string; nome: string; cargo: string | null; unitIds: string[] }
/** Uma PESSOA pedida em Solicitação de Vagas. */
export interface PosicaoEntrada { unitId: string; cargo: string; codigo: string; situacao: 'ANDAMENTO' | 'CONTRATADA' }

export type StatusDoQuadro = 'SEM_PARAMETRO' | 'DEFICIT' | 'EXCEDENTE' | 'COMPLETO';

export interface LinhaDaFuncao {
  funcao: Funcao;
  label: string;
  ideal: number;
  atual: number;
  /** atual − ideal: negativo = falta gente. */
  diferenca: number;
  emAndamento: number;
  /** O que ainda falta pedir: ideal − atual − em andamento (nunca negativo). */
  aPedir: number;
  pessoas: PessoaDoQuadro[];
}

/** Uma pessoa no detalhe: o cargo do RH, onde o cargo a colocaria e se alguém a alocou à mão. */
export interface PessoaDoQuadro {
  id: string;
  nome: string;
  cargo: string;
  /** Onde o CARGO DO RH a colocaria (null = cargo fora das funções do quadro). */
  peloCargo: Funcao | null;
  /** Alocação manual em vigor nesta unidade (null = segue o cargo). */
  alocadaEm: Alocacao | null;
}

export interface CartaoDaUnidade {
  unitId: string;
  nome: string;
  status: StatusDoQuadro;
  ideal: number;
  atual: number;
  diferenca: number;
  /** % de ocupação (atual ÷ ideal); null sem parâmetro. */
  ocupacaoPct: number | null;
  emAndamento: number;
  /** Quanto a unidade ainda pode pedir: o que falta, limitado ao saldo da rede. */
  disponiveis: number;
  /** O que falta pedir antes do limite da rede. */
  aPedir: number;
  /** Falta numa função e sobra em outra da MESMA unidade. */
  desequilibrio: boolean;
  funcoes: LinhaDaFuncao[];
  /** Ativos no RH que não entram na conta: cargo sem função do quadro, ou tirados à mão. */
  foraDoQuadro: PessoaDoQuadro[];
  /**
   * Gerentes e encarregados quando a unidade NÃO parametrizou Liderança: não
   * entram no total (a planilha não os lista), mas têm bloco próprio na tela —
   * não ficam misturados com vigia e motorista.
   */
  lideranca: PessoaDoQuadro[];
  /** Quantas pessoas desta unidade estão alocadas à mão. */
  alocadasAMao: number;
  /** Vagas em andamento cujo cargo não casa com função nenhuma. */
  vagasSemFuncao: number;
  codigosEmAndamento: string[];
}

export interface Remanejamento { funcao: Funcao; label: string; deId: string; de: string; paraId: string; para: string; quantidade: number }

export interface ControleDoLimite {
  limite: number;
  cicloInicio: string;
  emAndamento: number;
  contratadas: number;
  usadas: number;
  saldo: number;
  estourado: boolean;
}

export interface QuadroDaRede {
  cartoes: CartaoDaUnidade[];
  rede: { unidades: number; parametrizadas: number; ideal: number; atual: number; diferenca: number; ocupacaoPct: number | null; emAndamento: number; deficit: number; excedente: number; completas: number; semParametro: number; faltam: number; sobram: number };
  remanejamentos: Remanejamento[];
}

/** O que a tela recebe do servidor (mora aqui para o componente cliente não alcançar o módulo de servidor). */
export interface TelaDoQuadro extends QuadroDaRede {
  limite: ControleDoLimite;
  podeAlterar: boolean;
  /** Quem pode alocar uma pessoa numa função diferente da do cargo. */
  podeAlocar: boolean;
  /** Unidades do alcance que a base da planilha sabe preencher e ainda estão sem parâmetro. */
  daBase: { unitId: string; nome: string; total: number }[];
  quadros: Record<string, QuadroDaUnidade>;
}

const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);
const ORDEM_DO_STATUS: Record<StatusDoQuadro, number> = { DEFICIT: 0, EXCEDENTE: 1, COMPLETO: 2, SEM_PARAMETRO: 3 };

/** PURA: o limite da rede. Conta TODAS as unidades — o limite é global, não do alcance de quem olha. */
export function controleDoLimite(cfg: Pick<ConfigDoQuadro, 'limite' | 'cicloInicio'>, emAndamento: number, contratadas: number): ControleDoLimite {
  const usadas = emAndamento + contratadas;
  return { limite: cfg.limite, cicloInicio: cfg.cicloInicio, emAndamento, contratadas, usadas, saldo: Math.max(0, cfg.limite - usadas), estourado: usadas > cfg.limite };
}

/**
 * PURA: monta um cartão por unidade, o consolidado e as sugestões de remanejamento.
 *
 * `saldoDaRede` é o que sobra do limite global: é o teto de "disponíveis para
 * solicitação" de CADA unidade (não é repartido — quem pedir primeiro leva).
 */
export function montarQuadro(entrada: {
  unidades: UnidadeEntrada[];
  colaboradores: ColaboradorEntrada[];
  posicoes: PosicaoEntrada[];
  config: Pick<ConfigDoQuadro, 'unidades'> & { alocacoes?: AlocacoesDoQuadro };
  saldoDaRede: number;
}): QuadroDaRede {
  const { unidades, colaboradores, posicoes, config, saldoDaRede } = entrada;

  const cartoes: CartaoDaUnidade[] = unidades.map((u) => {
    const quadro = config.unidades[u.id] ?? {};
    const ideal = totalDoQuadro(quadro);
    const parametrizada = ideal > 0;
    const conta = (f: Funcao) => !POR_CHAVE.get(f)?.opcional || (quadro[f] ?? 0) > 0;

    const pessoasPor = new Map<Funcao, LinhaDaFuncao['pessoas']>();
    const fora: PessoaDoQuadro[] = [];
    const lideranca: PessoaDoQuadro[] = [];
    const maos = config.alocacoes?.[u.id] ?? {};
    let alocadasAMao = 0;
    for (const c of colaboradores) {
      if (!c.unitIds.includes(u.id)) continue;
      const peloCargo = funcaoDoCargo(c.cargo);
      const alocadaEm = maos[c.id] ?? null;
      if (alocadaEm) alocadasAMao++;
      /* A alocação à mão vence o cargo: "encarregado" na carteira que na prática é churrasqueiro conta como churrasqueiro. */
      const f = alocadaEm === 'FORA' ? null : alocadaEm ?? peloCargo;
      const p: PessoaDoQuadro = { id: c.id, nome: c.nome, cargo: (c.cargo ?? '').trim() || 'Sem cargo no RH', peloCargo, alocadaEm };
      /* Alocada à mão numa função conta SEMPRE — inclusive em Liderança não parametrizada: foi uma decisão. */
      if (f && (conta(f) || alocadaEm)) pessoasPor.set(f, [...(pessoasPor.get(f) ?? []), p]);
      else if (f === 'LIDERANCA') lideranca.push(p);
      else fora.push(p);
    }

    const andamentoPor = new Map<Funcao, number>();
    let vagasSemFuncao = 0;
    const codigos = new Set<string>();
    for (const p of posicoes) {
      if (p.unitId !== u.id || p.situacao !== 'ANDAMENTO') continue;
      codigos.add(p.codigo);
      const f = funcaoDoCargo(p.cargo);
      if (f) andamentoPor.set(f, (andamentoPor.get(f) ?? 0) + 1); else vagasSemFuncao++;
    }

    const funcoes: LinhaDaFuncao[] = FUNCOES
      .map((def) => {
        const i = quadro[def.key] ?? 0;
        const pessoas = pessoasPor.get(def.key) ?? [];
        const and = andamentoPor.get(def.key) ?? 0;
        return { funcao: def.key, label: def.label, ideal: i, atual: pessoas.length, diferenca: pessoas.length - i, emAndamento: and, aPedir: Math.max(0, i - pessoas.length - and), pessoas };
      })
      .filter((l) => l.ideal > 0 || l.atual > 0 || l.emAndamento > 0);

    const atual = funcoes.reduce((s, l) => s + l.atual, 0);
    const emAndamento = funcoes.reduce((s, l) => s + l.emAndamento, 0) + vagasSemFuncao;
    const diferenca = atual - ideal;
    const aPedir = parametrizada ? Math.max(0, ideal - atual - emAndamento) : 0;
    const status: StatusDoQuadro = !parametrizada ? 'SEM_PARAMETRO' : diferenca < 0 ? 'DEFICIT' : diferenca > 0 ? 'EXCEDENTE' : 'COMPLETO';
    return {
      unitId: u.id, nome: u.nome, status, ideal, atual, diferenca,
      ocupacaoPct: parametrizada ? pct(atual, ideal) : null,
      emAndamento, aPedir, disponiveis: Math.min(aPedir, Math.max(0, saldoDaRede)),
      desequilibrio: parametrizada && funcoes.some((l) => l.diferenca < 0) && funcoes.some((l) => l.diferenca > 0),
      funcoes, foraDoQuadro: fora.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
      lideranca: lideranca.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')), alocadasAMao,
      vagasSemFuncao, codigosEmAndamento: [...codigos].sort(),
    };
  }).sort((a, b) => ORDEM_DO_STATUS[a.status] - ORDEM_DO_STATUS[b.status] || a.diferenca - b.diferenca || a.nome.localeCompare(b.nome, 'pt-BR'));

  const par = cartoes.filter((c) => c.status !== 'SEM_PARAMETRO');
  const ideal = par.reduce((s, c) => s + c.ideal, 0);
  const atual = par.reduce((s, c) => s + c.atual, 0);
  const rede = {
    unidades: cartoes.length, parametrizadas: par.length, ideal, atual, diferenca: atual - ideal, ocupacaoPct: pct(atual, ideal),
    emAndamento: cartoes.reduce((s, c) => s + c.emAndamento, 0),
    deficit: par.filter((c) => c.status === 'DEFICIT').length,
    excedente: par.filter((c) => c.status === 'EXCEDENTE').length,
    completas: par.filter((c) => c.status === 'COMPLETO').length,
    semParametro: cartoes.length - par.length,
    faltam: par.reduce((s, c) => s + Math.max(0, -c.diferenca), 0),
    sobram: par.reduce((s, c) => s + Math.max(0, c.diferenca), 0),
  };

  return { cartoes, rede, remanejamentos: sugerirRemanejamentos(par) };
}

/**
 * PURA: onde sobra gente de uma função e onde falta a MESMA função.
 *
 * Só doa a unidade que está com EXCEDENTE no total — e no máximo esse excedente:
 * unidade em déficit com sobra numa função (caixas registrados como balconista,
 * por exemplo) tem um desequilíbrio interno, não gente para ceder. Falta = o que
 * ainda está por pedir (já descontadas as vagas em andamento — senão a sugestão
 * competiria com a vaga aberta). É só SUGESTÃO: nada é movido, e a distância
 * entre as unidades não é considerada.
 */
export function sugerirRemanejamentos(cartoes: CartaoDaUnidade[]): Remanejamento[] {
  const out: Remanejamento[] = [];
  const podeCeder = new Map(cartoes.map((c) => [c.unitId, Math.max(0, c.diferenca)]));
  for (const def of FUNCOES) {
    const linha = (c: CartaoDaUnidade) => c.funcoes.find((l) => l.funcao === def.key);
    const sobra = cartoes.map((c) => ({ c, n: Math.max(0, linha(c)?.diferenca ?? 0) })).filter((x) => x.n > 0 && (linha(x.c)?.ideal ?? 0) > 0).sort((a, b) => b.n - a.n);
    const falta = cartoes.map((c) => ({ c, n: linha(c)?.aPedir ?? 0 })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
    for (const f of falta) {
      for (const s of sobra) {
        if (f.n === 0) break;
        if (s.c.unitId === f.c.unitId) continue;
        const q = Math.min(s.n, f.n, podeCeder.get(s.c.unitId) ?? 0);
        if (q <= 0) continue;
        out.push({ funcao: def.key, label: def.label, deId: s.c.unitId, de: s.c.nome, paraId: f.c.unitId, para: f.c.nome, quantidade: q });
        s.n -= q; f.n -= q;
        podeCeder.set(s.c.unitId, (podeCeder.get(s.c.unitId) ?? 0) - q);
      }
    }
  }
  return out.sort((a, b) => b.quantidade - a.quantidade || a.label.localeCompare(b.label, 'pt-BR'));
}

export const ROTULO_DO_STATUS: Record<StatusDoQuadro, string> = { DEFICIT: 'Déficit', EXCEDENTE: 'Excedente', COMPLETO: 'Completo', SEM_PARAMETRO: 'Não parametrizada' };

/** "+2", "−3" ou "0" — o sinal de menos tipográfico, para a coluna alinhar. */
export const comSinal = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');
