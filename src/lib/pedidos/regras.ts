/**
 * PEDIDOS POR SETOR (v1.185.0 · v1.187.0) — as regras, sem banco.
 *
 * O pedido é uma LISTA ESCRITA, como um e-mail: o gerente escreve, por setor,
 * uma linha por item — "2 cxs alcatra". Sem catálogo, sem código de barras,
 * sem conversão de embalagem: é texto. O que o SGO acrescenta é o caminho
 * (cada bloco chega ao separador do setor), a situação (Enviado · Recebido ·
 * Atendido, por setor e pelo pedido inteiro) e o histórico.
 *
 * v1.187.0 (decisão do Pedro, 04/11): o DESTINO não se escolhe — é DO SETOR
 * (Fábrica · CD · Almoxarifado, no cadastro de Setores do CD). O pedido é UM
 * só, e cada bloco vai congelado com o destino do setor no dia. Também saiu a
 * obrigação de ter ao menos um item: o pedido pode ir só com a observação.
 */

export type Destino = 'CD' | 'FABRICA' | 'ALMOXARIFADO';
export const DESTINOS: { key: Destino; rotulo: string; curto: string }[] = [
  { key: 'FABRICA', rotulo: 'Fábrica', curto: 'Fábrica' },
  { key: 'CD', rotulo: 'Centro de Distribuição (CD)', curto: 'CD' },
  { key: 'ALMOXARIFADO', rotulo: 'Almoxarifado', curto: 'Almoxarifado' },
];
export const normalizarDestino = (v: unknown): Destino | null => (v === 'CD' || v === 'FABRICA' || v === 'ALMOXARIFADO' ? v : null);
export const rotuloDoDestino = (d: Destino) => DESTINOS.find((x) => x.key === d)?.curto ?? d;
const ORDEM_DESTINO: Record<Destino, number> = { FABRICA: 0, CD: 1, ALMOXARIFADO: 2 };

/**
 * O destino que o NOME do setor sugere (a tabela do Pedro, 04/11): Câmaras
 * Frias, Salgados, Confeitaria e Carnes → Fábrica; Almoxarifado → Almoxarifado;
 * o resto (Descartáveis, Bebidas, Secos, Bombonière…) → CD. Vale para o setor
 * criado sem destino informado; o Admin corrige no cadastro quando for outro.
 */
export function destinoSugeridoPeloNome(nome: string): Destino {
  const n = nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
  if (/ALMOX/.test(n)) return 'ALMOXARIFADO';
  if (/CAMARA|SALGAD|CONFEIT|CARNE|CHURRAS/.test(n)) return 'FABRICA';
  return 'CD';
}

/**
 * v1.188.0 (decisão do Pedro): "Recebido" virou EM SEPARAÇÃO — é o momento em que o separador pega a
 * lista, e a partir dele o gerente não altera mais aquele bloco (`blocoEditavel`).
 */
export type StatusDoPedido = 'ENVIADO' | 'EM_SEPARACAO' | 'ATENDIDO';
export const ROTULO_STATUS: Record<StatusDoPedido, string> = { ENVIADO: 'Enviado', EM_SEPARACAO: 'Em separação', ATENDIDO: 'Atendido' };
export const TOM_STATUS: Record<StatusDoPedido, 'info' | 'warning' | 'success'> = { ENVIADO: 'info', EM_SEPARACAO: 'warning', ATENDIDO: 'success' };
/** Um bloco só é editável enquanto Enviado (em separação ou atendido, o separador já está com a lista na mão). */
export const blocoEditavel = (status: StatusDoPedido) => status === 'ENVIADO';
/**
 * v1.189.0 (decisão do Pedro, 05/11): o gerente altera o PEDIDO INTEIRO enquanto nenhum setor
 * entrou em separação; no primeiro "Em separação" o pedido fecha para ele — a situação do pedido
 * é derivada dos blocos, então basta ela ainda ser Enviado.
 */
export const pedidoEditavel = (status: StatusDoPedido) => status === 'ENVIADO';

/** Quem envia: a operação da unidade (o separador e o caixa não pedem). */
export const PODE_ENVIAR = ['MANAGER', 'COORDINATOR', 'SUPERVISOR', 'ADMIN', 'CEO'] as const;
export const podeEnviar = (role: string) => (PODE_ENVIAR as readonly string[]).includes(role);
/** Quem marca Recebido/Atendido: o separador do setor e o Admin/CEO (decisão do Pedro, 04/11/2026). */
export const PODE_ATENDER = ['SEPARATOR', 'ADMIN', 'CEO'] as const;
export const podeAtender = (role: string) => (PODE_ATENDER as readonly string[]).includes(role);
export const veTudo = (role: string) => role === 'ADMIN' || role === 'CEO';

export const MAX_LINHAS_POR_SETOR = 300;
export const MAX_CHARS_POR_LINHA = 200;
export const MAX_OBSERVACAO = 500;

/** O texto de um setor vira linhas: uma por item, sem vazias, aparadas, com teto. */
export function linhasDoTexto(texto: unknown): string[] {
  return String(texto ?? '')
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length > 0)
    .map((l) => l.slice(0, MAX_CHARS_POR_LINHA))
    .slice(0, MAX_LINHAS_POR_SETOR);
}

/**
 * O que o teto CORTARIA deste texto (v1.246.0). `linhasDoTexto` apara por segurança,
 * mas item de pedido não pode sumir calado: quem envia confere por aqui e RECUSA o
 * pedido, dizendo o setor, em vez de gravar a lista pela metade.
 */
export function excessoDoTexto(texto: unknown): { linhasAMais: number; linhasLongas: number } {
  const todas = String(texto ?? '').split(/\r?\n/).map((l) => l.replace(/\s+/g, ' ').trim()).filter((l) => l.length > 0);
  return { linhasAMais: Math.max(0, todas.length - MAX_LINHAS_POR_SETOR), linhasLongas: todas.filter((l) => l.length > MAX_CHARS_POR_LINHA).length };
}

/** A recusa pronta para a tela: o primeiro setor cujo texto passaria do teto; `null` = tudo cabe. */
export function recusaPorExcesso(setores: { id: string; name: string }[], textos: Record<string, unknown>): string | null {
  for (const s of setores) {
    const e = excessoDoTexto(textos?.[s.id]);
    if (e.linhasAMais > 0) return `O setor ${s.name} tem ${e.linhasAMais} item(ns) além do limite de ${MAX_LINHAS_POR_SETOR} por setor. Nada foi enviado — divida a lista para nenhum item ficar de fora.`;
    if (e.linhasLongas > 0) return `O setor ${s.name} tem ${e.linhasLongas} linha(s) com mais de ${MAX_CHARS_POR_LINHA} caracteres. Nada foi enviado — escreva um item por linha.`;
  }
  return null;
}

export interface SetorParaPedido { id: string; name: string; destination: Destino }
export interface BlocoDoPedido { sectorId: string; sectorName: string; destination: Destino; lines: string[] }

/** Os blocos que vão no pedido: só os setores com alguma linha, na ordem do cadastro; setor desconhecido é ignorado. */
export function montarBlocos(setores: SetorParaPedido[], textos: Record<string, unknown>): BlocoDoPedido[] {
  const out: BlocoDoPedido[] = [];
  for (const s of setores) {
    const lines = linhasDoTexto(textos?.[s.id]);
    if (lines.length > 0) out.push({ sectorId: s.id, sectorName: s.name, destination: s.destination, lines });
  }
  return out;
}

/** Os setores agrupados por destino, na ordem Fábrica · CD · Almoxarifado — é como a folha de pedido se organiza. Grupo vazio não aparece. */
export function agruparPorDestino<T extends { destination: Destino }>(setores: T[]): { destino: Destino; rotulo: string; setores: T[] }[] {
  return DESTINOS.map((d) => ({ destino: d.key, rotulo: d.curto, setores: setores.filter((s) => s.destination === d.key) })).filter((g) => g.setores.length > 0);
}

/** Os destinos presentes num pedido (sem repetir), na ordem fixa. */
export function destinosDoPedido(secoes: { destination: Destino }[]): Destino[] {
  return [...new Set(secoes.map((s) => s.destination))].sort((a, b) => ORDEM_DESTINO[a] - ORDEM_DESTINO[b]);
}
export const rotuloDosDestinos = (secoes: { destination: Destino }[]) => destinosDoPedido(secoes).map(rotuloDoDestino).join(' · ');

/** A situação do pedido deriva dos setores: todos atendidos = Atendido; algum mexido = Em separação; senão Enviado. */
export function statusDoPedido(secoes: StatusDoPedido[]): StatusDoPedido {
  if (secoes.length > 0 && secoes.every((s) => s === 'ATENDIDO')) return 'ATENDIDO';
  if (secoes.some((s) => s !== 'ENVIADO')) return 'EM_SEPARACAO';
  return 'ENVIADO';
}

export type AcaoNaSecao = 'separar' | 'atender';
/** Separar só o que está Enviado; atender o que está Enviado ou Em separação. Nulo = nada a fazer. */
export function proximoStatusDaSecao(atual: StatusDoPedido, acao: AcaoNaSecao): StatusDoPedido | null {
  if (acao === 'separar') return atual === 'ENVIADO' ? 'EM_SEPARACAO' : null;
  if (acao === 'atender') return atual === 'ATENDIDO' ? null : 'ATENDIDO';
  return null;
}

export interface PedidoParaTexto { number: number; unitName: string; sentAt: Date | string; createdByName: string; note?: string | null; blocos: { sectorName: string; destination: Destino; lines: string[] }[] }
/** O pedido como texto corrido — o que se copia para o WhatsApp ou se imprime: um título por destino, os setores embaixo. */
export function textoDoPedido(p: PedidoParaTexto): string {
  const quando = new Date(p.sentAt).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const cab = [`PEDIDO Nº ${p.number} — ${p.unitName}`, `${quando} · ${p.createdByName}`];
  const grupos = agruparPorDestino(p.blocos).map((g) => [`▶ ${g.rotulo.toUpperCase()}`, ...g.setores.flatMap((b) => [b.sectorName.toUpperCase(), ...b.lines, ''])].join('\n').trimEnd());
  const obs = p.note?.trim() ? [`OBSERVAÇÃO\n${p.note.trim()}`] : [];
  return [...cab, '', ...grupos.flatMap((g) => [g, '']), ...obs].join('\n').trim();
}

export const dataBR = (d: Date | string) => new Date(d).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

/* ───────────────────────── caixa de entrada: resumo e tempo (v1.251.0) ───────────────────────── */

/** Os números do topo da caixa de entrada — soma do que está NA TELA, nada além. */
export function resumoDaCaixa(pedidos: { unitId: string; secoes: { lines: string[] }[] }[]): { pedidos: number; unidades: number; setores: number; itens: number } {
  const unidades = new Set(pedidos.map((p) => p.unitId));
  let setores = 0; let itens = 0;
  for (const p of pedidos) for (const s of p.secoes) { setores += 1; itens += s.lines.length; }
  return { pedidos: pedidos.length, unidades: unidades.size, setores, itens };
}

/** Do envio ao atendimento: "45 min", "7h08", "2 d 3h". Nulo sem as duas datas ou com datas invertidas. */
export function tempoDeAtendimento(sentAt: string | Date | null | undefined, attendedAt: string | Date | null | undefined): string | null {
  if (!sentAt || !attendedAt) return null;
  const min = Math.round((new Date(attendedAt).getTime() - new Date(sentAt).getTime()) / 60000);
  if (!Number.isFinite(min) || min < 0) return null;
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h${String(min % 60).padStart(2, '0')}`;
  return `${Math.floor(h / 24)} d ${h % 24}h`;
}

/* ───────────── busca por insumo na caixa de entrada (v1.252.0) ───────────── */

/** Sem acento, sem caixa: "Coxinha de Camarão" casa com "camarao". */
export const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** As palavras da busca; todas precisam estar na linha (em qualquer ordem). */
export function termosDaBusca(busca: string): string[] {
  return semAcento(busca).split(/\s+/).filter((t) => t.length > 0);
}

export function linhaCasa(linha: string, termos: string[]): boolean {
  if (termos.length === 0) return true;
  const l = semAcento(linha);
  return termos.every((t) => l.includes(t));
}

/**
 * Filtra a lista pelo insumo escrito: ficam os pedidos e, dentro deles, só os
 * setores que têm alguma linha com a busca. As LINHAS do setor seguem inteiras
 * (a tela esconde as que não casam sem mudar a numeração nem o índice do
 * "Mover"). Só apresentação: nada é consultado de novo.
 */
export function buscarInsumo<P extends { secoes: { lines: string[] }[] }>(pedidos: P[], busca: string): { pedidos: P[]; linhas: number; setores: number } {
  const termos = termosDaBusca(busca);
  if (termos.length === 0) return { pedidos, linhas: 0, setores: 0 };
  let linhas = 0; let setores = 0;
  const saida: P[] = [];
  for (const p of pedidos) {
    const secoes = p.secoes.filter((s) => {
      const n = s.lines.filter((l) => linhaCasa(l, termos)).length;
      if (n > 0) { linhas += n; setores += 1; }
      return n > 0;
    });
    if (secoes.length > 0) saida.push({ ...p, secoes });
  }
  return { pedidos: saida, linhas, setores };
}
