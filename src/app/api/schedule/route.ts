import { NextResponse } from 'next/server';
import { materializarPlanejado, limparMesDaEscala } from '@/lib/schedule/materializar';
import { guardaDaRota } from '@/lib/permissions/guarda-rota-api';
import { recusaDeAba } from '@/lib/permissions/guarda-abas';
import { getSessionUser } from '@/lib/auth/session';
import { requestContext } from '@/lib/auth/service';
import { saveSchedulePattern, deleteSchedulePattern, setActual, clearActual, fillActualFromPlan, type SchedResult } from '@/lib/schedule';
import { encerrarEscala } from '@/lib/schedule/employee';
import { solicitarMudancaDeEscala } from '@/lib/termos-escala/termos';
import { migrarEscalasLegadas } from '@/lib/schedule/migrate';
import { salvarFolgasEmLote } from '@/lib/schedule/folgas-lote';

/** Ações JSON da Escala (cadastro de padrão e edição do Realizado). */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  const negadoRota = await guardaDaRota(user.role, req);
  if (negadoRota) return negadoRota;
  const b = await req.json().catch(() => null);
  /* Aba fechada na matriz de perfis não grava — esconder o botão é
     conveniência, recusar aqui é o controle. */
  const negado = b?.action ? await recusaDeAba(user.role, 'SCHEDULE', String(b.action)) : null;
  if (negado) return negado;
  if (!b?.action) return NextResponse.json({ error: 'Ação inválida' }, { status: 400 });
  const ctx = requestContext(req);

  if (b.action === 'saveFolgasLote') {
    const res = await salvarFolgasEmLote(user, { unitId: String(b.unitId ?? ''), startDate: String(b.startDate ?? ''), itens: b.itens ?? [] }, ctx);
    if (!res.ok) {
      return NextResponse.json(
        { error: res.message ?? (res.reason === 'FORBIDDEN' ? 'Sem permissão' : 'Dados inválidos'), reason: res.reason },
        { status: res.reason === 'FORBIDDEN' ? 403 : 400 },
      );
    }
    return NextResponse.json({ ok: true, ...res.resultado });
  }

  if (b.action === 'migrateLegacy') {
    const res = await migrarEscalasLegadas(user, { unitId: b.unitId ? String(b.unitId) : undefined, aPartirDe: String(b.aPartirDe ?? '') }, ctx);
    if (!res.ok) {
      return NextResponse.json(
        { error: res.message ?? (res.reason === 'FORBIDDEN' ? 'Apenas o Administrador' : 'Dados inválidos'), reason: res.reason },
        { status: res.reason === 'FORBIDDEN' ? 403 : 400 },
      );
    }
    return NextResponse.json({ ok: true, ...res.resultado });
  }

  /* A escala com VIGÊNCIA responde antes: ela tem mensagem própria, e a
     genérica ("Dados inválidos") esconderia justamente o que falta preencher. */
  /* v1.253.0 — gravar a escala passa pela porta do TERMO: quem já tem escala
     e muda o horário gera um termo no ZapSign; a escala só é aplicada quando
     todos assinam. Sem a integração ligada, aplica na hora, como sempre. */
  if (b.action === 'saveEmployeeSchedule') {
    const res = await solicitarMudancaDeEscala(user, b, { semTermo: b.semTermo === true }, ctx);
    if (!res.ok) {
      const http = { FORBIDDEN: 403, INVALID: 400, PENDENTE: 409, ZAPSIGN: 502 }[res.reason];
      return NextResponse.json(
        { error: res.message ?? (res.reason === 'FORBIDDEN' ? 'Sem permissão' : 'Dados inválidos'), reason: res.reason, termoId: res.termoId ?? null },
        { status: http },
      );
    }
    if (!res.aplicado) return NextResponse.json({ ok: true, termo: res.termo });
    return NextResponse.json({ ok: true, id: res.id, substituiu: res.substituiu });
  }

  if (b.action === 'endEmployeeSchedule') {
    const res = await encerrarEscala(user, String(b.collaboratorId ?? ''), String(b.unitId ?? ''), String(b.lastDay ?? ''), ctx);
    if (!res.ok) {
      return NextResponse.json(
        { error: res.message ?? (res.reason === 'FORBIDDEN' ? 'Sem permissão' : 'Dados inválidos'), reason: res.reason },
        { status: res.reason === 'FORBIDDEN' ? 403 : 400 },
      );
    }
    return NextResponse.json({ ok: true, id: res.id, substituiu: res.substituiu });
  }

  let r: SchedResult | undefined;
  if (b.action === 'savePattern') r = await saveSchedulePattern(user, b, ctx);
  else if (b.action === 'deletePattern') r = await deleteSchedulePattern(user, b.collaboratorId, b.unitId, ctx);
  else if (b.action === 'setActual') r = await setActual(user, b, ctx);
  else if (b.action === 'clearActual') r = await clearActual(user, b.collaboratorId, b.unitId, b.date, ctx);
  else if (b.action === 'fill') r = await fillActualFromPlan(user, b, ctx);
  else if (b.action === 'clearMonth') {
    /* Limpa o mes (Planejado congelado + Realizado) da unidade. Destrutivo:
       a confirmacao escrita e conferida no caso de uso, nao so na tela. */
    const c = await limparMesDaEscala(user, {
      unitId: String(b.unitId ?? ''), year: Number(b.year), month: Number(b.month),
      confirmacao: String(b.confirmacao ?? ''),
    }, ctx);
    if (!c.ok) r = c;
    else return NextResponse.json({ ok: true, apagados: c.apagados });
  }
  else if (b.action === 'fillPlanned') {
    /* Congela o PLANEJADO do mes a partir da configuracao de cada colaborador. */
    const p = await materializarPlanejado(user, { unitId: String(b.unitId ?? ''), year: Number(b.year), month: Number(b.month) }, ctx);
    if (!p.ok) r = p;
    else return NextResponse.json({ ok: true, resumo: p.resumo });
  }

  if (!r) return NextResponse.json({ error: 'Ação desconhecida' }, { status: 400 });
  if (!r.ok) {
    const map: Record<string, number> = { FORBIDDEN: 403, INVALID: 400, NOT_FOUND: 404 };
    return NextResponse.json({ error: r.reason === 'FORBIDDEN' ? 'Sem permissão' : r.reason === 'NOT_FOUND' ? 'Não encontrado' : 'Dados inválidos', reason: r.reason }, { status: map[r.reason] });
  }
  return NextResponse.json({ ok: true, ...(('id' in r && r.id) ? { id: r.id } : {}) });
}
