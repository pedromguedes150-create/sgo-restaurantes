/**
 * O QUE O SGO OCUPA NO DISCO (v1.250.0).
 *
 * O aviso "disco quase cheio" diz QUANTO falta, não DE ONDE vem. O app só enxerga
 * o que é dele — o banco e a pasta de arquivos enviados —, e é isso que este
 * módulo mede. O resto do disco (imagens e registros do Docker, cópias de
 * segurança, a outra plataforma que divide o servidor) aparece como "fora do
 * SGO": é a diferença, e só quem acessa o servidor consegue abrir.
 *
 * Varrer a pasta de arquivos custa: a medição é guardada por 30 minutos e tem
 * teto de tempo. Nada aqui lança.
 */

import path from 'path';
import { readdir, stat, statfs } from 'fs/promises';
import { prisma } from '@/lib/db/prisma';

export interface PastaMedida { nome: string; bytes: number; arquivos: number }

export interface OcupacaoDoSgo {
  em: string;
  discoTotal: number | null;
  discoUsado: number | null;
  banco: number | null;
  tabelas: { nome: string; bytes: number }[];
  arquivos: number | null;
  quantidadeDeArquivos: number;
  /** Bytes dos arquivos gravados nas últimas 24 h e nos últimos 7 dias. */
  arquivos24h: number;
  arquivos7d: number;
  pastas: PastaMedida[];
  /** A varredura parou no teto de tempo: os números dos arquivos são parciais. */
  parcial: boolean;
}

const VALIDADE_MS = 30 * 60_000;
const TETO_DA_VARREDURA_MS = 20_000;
let guardado: { em: number; valor: OcupacaoDoSgo } | null = null;
let emCurso: Promise<OcupacaoDoSgo> | null = null;

/** PURA: "1,2 GB", "340 MB", "12 KB". */
export function tamanho(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes)) return '—';
  const u = ['B', 'KB', 'MB', 'GB', 'TB'];
  let v = Math.max(0, bytes);
  let i = 0;
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
  return `${(i >= 3 ? v.toFixed(1) : Math.round(v).toString()).replace('.', ',')} ${u[i]}`;
}

/** PURA: o que sobra do disco usado depois do banco e dos arquivos — o que NÃO é dado do SGO. */
export function foraDoSgo(o: Pick<OcupacaoDoSgo, 'discoUsado' | 'banco' | 'arquivos'>): number | null {
  if (o.discoUsado === null) return null;
  return Math.max(0, o.discoUsado - (o.banco ?? 0) - (o.arquivos ?? 0));
}

/** PURA: a frase que diz onde olhar primeiro. */
export function leituraDaOcupacao(o: OcupacaoDoSgo): string {
  const fora = foraDoSgo(o);
  if (fora === null || o.discoUsado === null || o.discoUsado === 0) return 'Não foi possível medir o disco deste servidor.';
  const doSgo = (o.banco ?? 0) + (o.arquivos ?? 0);
  const pctFora = Math.round((fora / o.discoUsado) * 100);
  const ritmo = o.arquivos24h > 0 ? ` As fotos e anexos cresceram ${tamanho(o.arquivos24h)} nas últimas 24 horas.` : '';
  if (pctFora >= 60) return `Os dados do SGO (banco + arquivos) somam ${tamanho(doSgo)}; ${pctFora}% do disco usado está FORA deles — imagens e registros do Docker, cópias de segurança e a outra plataforma do servidor. A limpeza é no servidor, não no SGO.${ritmo}`;
  return `Os dados do SGO (banco + arquivos) somam ${tamanho(doSgo)} — ${100 - pctFora}% do disco usado.${ritmo}`;
}

async function varrer(raiz: string, limite: number): Promise<{ pastas: PastaMedida[]; total: number; n: number; d1: number; d7: number; parcial: boolean }> {
  const agora = Date.now();
  const porPasta = new Map<string, PastaMedida>();
  let total = 0, n = 0, d1 = 0, d7 = 0, parcial = false;
  const fila: { dir: string; topo: string }[] = [{ dir: raiz, topo: '' }];
  while (fila.length > 0) {
    if (Date.now() > limite) { parcial = true; break; }
    const { dir, topo } = fila.pop()!;
    let itens: import('fs').Dirent[];
    try { itens = await readdir(dir, { withFileTypes: true }); } catch { continue; }
    for (const it of itens) {
      const caminho = path.join(dir, it.name);
      const t = topo || it.name;
      if (it.isDirectory()) { fila.push({ dir: caminho, topo: t }); continue; }
      if (!it.isFile()) continue;
      try {
        const s = await stat(caminho);
        total += s.size; n++;
        const idade = agora - s.mtimeMs;
        if (idade <= 86_400_000) d1 += s.size;
        if (idade <= 7 * 86_400_000) d7 += s.size;
        const p = porPasta.get(t) ?? { nome: t, bytes: 0, arquivos: 0 };
        p.bytes += s.size; p.arquivos++;
        porPasta.set(t, p);
      } catch { /* arquivo sumiu no meio da varredura */ }
    }
  }
  return { pastas: [...porPasta.values()].sort((a, b) => b.bytes - a.bytes), total, n, d1, d7, parcial };
}

async function medir(): Promise<OcupacaoDoSgo> {
  let discoTotal: number | null = null;
  let discoUsado: number | null = null;
  try {
    const s = await statfs(process.cwd());
    discoTotal = Number(s.blocks) * Number(s.bsize);
    discoUsado = discoTotal - Number(s.bavail) * Number(s.bsize);
  } catch { /* plataforma sem statfs */ }

  let banco: number | null = null;
  let tabelas: OcupacaoDoSgo['tabelas'] = [];
  try {
    const r = await prisma.$queryRaw<{ bytes: bigint }[]>`SELECT pg_database_size(current_database()) AS bytes`;
    banco = Number(r[0]?.bytes ?? 0);
    const t = await prisma.$queryRaw<{ nome: string; bytes: bigint }[]>`
      SELECT c.relname AS nome, pg_total_relation_size(c.oid) AS bytes
      FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relkind = 'r'
      ORDER BY pg_total_relation_size(c.oid) DESC LIMIT 6`;
    tabelas = t.map((x) => ({ nome: x.nome, bytes: Number(x.bytes) }));
  } catch { /* banco fora: fica nulo */ }

  const v = await varrer(path.join(process.cwd(), 'uploads'), Date.now() + TETO_DA_VARREDURA_MS).catch(() => null);
  /* Só o nome da pasta de topo sai daqui: as de unidade têm o id no nome e viram "unidades". */
  const pastas: PastaMedida[] = [];
  if (v) {
    const unidades: PastaMedida = { nome: 'Fotos e anexos das unidades', bytes: 0, arquivos: 0 };
    for (const p of v.pastas) {
      if (p.nome === '_derivadas') pastas.push({ ...p, nome: 'Miniaturas (geradas pelo SGO)' });
      else if (p.nome === '_privado') pastas.push({ ...p, nome: 'Documentos reservados (currículos, vagas, RH)' });
      else { unidades.bytes += p.bytes; unidades.arquivos += p.arquivos; }
    }
    if (unidades.arquivos > 0) pastas.push(unidades);
    pastas.sort((a, b) => b.bytes - a.bytes);
  }

  return {
    em: new Date().toISOString(), discoTotal, discoUsado, banco, tabelas,
    arquivos: v ? v.total : null, quantidadeDeArquivos: v?.n ?? 0, arquivos24h: v?.d1 ?? 0, arquivos7d: v?.d7 ?? 0,
    pastas, parcial: v?.parcial ?? false,
  };
}

/** A medição guardada (refeita a cada 30 minutos; duas telas abertas juntas dividem a mesma varredura). */
export async function ocupacaoDoSgo(): Promise<OcupacaoDoSgo> {
  if (guardado && Date.now() - guardado.em < VALIDADE_MS) return guardado.valor;
  if (!emCurso) {
    emCurso = medir()
      .then((valor) => { guardado = { em: Date.now(), valor }; return valor; })
      .finally(() => { emCurso = null; });
  }
  return emCurso;
}

/**
 * Para a tela: devolve o que já estiver medido (mesmo vencido) e dispara a
 * medição em segundo plano — abrir a página nunca espera a varredura.
 */
export function ocupacaoSemEsperar(): OcupacaoDoSgo | null {
  if (!guardado || Date.now() - guardado.em >= VALIDADE_MS) void ocupacaoDoSgo().catch(() => {});
  return guardado?.valor ?? null;
}
