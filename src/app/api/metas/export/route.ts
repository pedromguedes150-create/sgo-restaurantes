import { getSessionUser } from '@/lib/auth/session';
import { guardaDaRota } from '@/lib/permissions/guarda-rota-api';
import { canAccessUnit } from '@/lib/scope/unit-scope';
import { prisma } from '@/lib/db/prisma';
import { getMetaBreakdown } from '@/lib/metas/query';
import { getQuadroDePontos } from '@/lib/metas/pontos-dados';
import { getUnitMonthScore } from '@/lib/tasks/summary';

/** Exporta as metas do mês em CSV (ranking + detalhamento da unidade). ?month=YYYY-MM&unit= */
export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return new Response('Não autenticado', { status: 401 });
  const negado = await guardaDaRota(user.role, req);
  if (negado) return negado;
  const url = new URL(req.url);
  const ym = url.searchParams.get('month') ?? new Date().toISOString().slice(0, 7);
  const unitId = url.searchParams.get('unit') || '';
  if (!/^\d{4}-\d{2}$/.test(ym)) return new Response('Mês inválido', { status: 400 });

  const sep = ';';
  const pct = (n: number) => `${n}%`;
  const lines: string[] = [];

  const isAdminView = user.seesAllUnits || user.role === 'SUPERVISOR';
  if (isAdminView) {
    /* v1.236.0 — o ranking sai do quadro de pontos (mesma nota), que também dá a soma por unidade e por gerente. */
    const quadro = await getQuadroDePontos(user, ym, { comGerentes: true });
    const n = (x: number) => x.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
    lines.push('Ranking de metas');
    lines.push(['Posição', 'Unidade', 'Meta (%)'].join(sep));
    quadro.unidades.forEach((r, i) => lines.push([String(i + 1), `"${r.unitName}"`, pct(r.notaPct)].join(sep)));
    lines.push('');
    lines.push('Pontos por unidade');
    lines.push(['Unidade', 'Pontos possíveis', 'Pontos obtidos', 'Pontos perdidos', 'Aproveitamento (%)', 'Descontos', 'Nota final (%)', 'Onde mais perdeu'].join(sep));
    for (const u of quadro.unidades) lines.push([`"${u.unitName}"`, n(u.possiveis), n(u.obtidos), n(u.perdidos), pct(u.aproveitamentoPct), u.descontoPct > 0 ? `-${u.descontoPct}` : '0', pct(u.notaPct), `"${u.maiorPerda?.name ?? ''}"`].join(sep));
    const s = quadro.somaDasUnidades;
    lines.push(['"Soma da rede"', n(s.possiveis), n(s.obtidos), n(s.perdidos), s.aproveitamentoPct == null ? '' : pct(s.aproveitamentoPct), '', s.notaMediaPct == null ? '' : `média ${pct(s.notaMediaPct)}`, ''].join(sep));
    lines.push('');
    lines.push('Desempenho dos gerentes');
    lines.push(['Gerente', 'Perfil', 'Unidade', 'Leitura', 'Pontos possíveis', 'Pontos obtidos', 'Pontos perdidos', 'Aproveitamento (%)', 'Descontos', 'Nota (%)', 'Onde mais perdeu'].join(sep));
    for (const g of quadro.gerentes) lines.push([`"${g.name}"`, g.roleLabel, `"${g.unitName}"`, g.leitura === 'INDIVIDUAL' ? 'Individual' : 'Da unidade', n(g.possiveis), n(g.obtidos), n(g.perdidos), pct(g.aproveitamentoPct), g.descontoPct > 0 ? `-${g.descontoPct}` : '0', pct(g.notaPct), `"${g.maiorPerda?.name ?? ''}"`].join(sep));
    lines.push('');
  }

  if (unitId && canAccessUnit(user, unitId)) {
    const [unit, breakdown, score] = await Promise.all([
      prisma.unit.findUnique({ where: { id: unitId }, select: { name: true } }),
      getMetaBreakdown(unitId, ym),
      getUnitMonthScore(unitId, ym),
    ]);
    lines.push(`Detalhamento - ${unit?.name ?? ''} - Meta ${pct(score.scorePct)}`);
    lines.push(['Item', 'Peso', 'Realizadas', 'Resolvidas', 'Score (%)'].join(sep));
    for (const t of breakdown) lines.push([`"${t.tipo === 'DETALHE' ? '  ↳ ' : ''}${t.name}"`, t.tipo === 'DETALHE' ? '' : String(t.weight), String(t.done), String(t.resolved), pct(t.scorePct)].join(sep));
  }

  const csv = '﻿' + `"Metas - ${ym}"\n` + lines.join('\n');
  return new Response(csv, {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="metas-${ym}.csv"` },
  });
}
