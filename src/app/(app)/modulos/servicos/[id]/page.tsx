import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Check, Circle } from 'lucide-react';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';
import { LargeTitle } from '@/components/layout/page-chrome';
import { StatusBadge } from '@/components/ui/ds/status-badge';
import { Banner } from '@/components/ui/ds/banner';
import { AcoesDoPedido } from '@/components/servicos/acoes-do-pedido';
import { getPedido, permissoesDeServicos } from '@/lib/servicos/pedidos';
import { areaDoTipo, codigoDoPedido, juntarLocal, linhaDoTempo, podeAvaliar, podeCancelar, PRIORIDADES, rotuloDaSituacao, rotuloDoTipo, sistemaDoTipo, tomDaSituacao } from '@/lib/servicos/regras';
import { shortUnitName } from '@/lib/unit-name';
import { urlDoUpload } from '@/lib/waste/foto-regra';

export const dynamic = 'force-dynamic';

const quando = (d: Date | null) => (d ? d.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');

/** O pedido de serviço: o que foi pedido, a linha do tempo, o que a área fez e a avaliação. */
export default async function PedidoPage({ params, searchParams }: { params: { id: string }; searchParams: { novo?: string } }) {
  const user = (await getSessionUser())!;
  const perm = await permissoesDeServicos(user);
  if (!perm.ver) return <p className="text-sm text-ink-500">Você não tem acesso aos Pedidos de serviço.</p>;
  const p = await getPedido(user, params.id);
  if (!p) notFound();
  const destino = await prisma.servicoDestino.findUnique({ where: { tipo: p.tipo }, select: { prazoAvaliacaoDias: true, notaMinima: true } });
  const agora = new Date();
  const avaliar = podeAvaliar(p, { id: user.id, admin: perm.admin }, destino?.prazoAvaliacaoDias ?? 7, agora);
  const meu = p.solicitanteId === user.id || perm.admin;
  const passos = linhaDoTempo(p);
  const area = areaDoTipo(p.tipo);
  const local = juntarLocal(p.setor ?? p.tipoServico, p.onde);
  const emErro = p.situacao === 'ERRO_NO_ENVIO' || p.situacao === 'AGUARDANDO_DESTINO' || p.avaliacaoSituacao === 'ERRO';
  const fechado = ['ENCERRADO', 'CANCELADO', 'CANCELADO_NO_SGO', 'AGUARDANDO_AVALIACAO'].includes(p.situacao);

  return (
    <div className="space-y-4" data-testid="pedido-de-servico">
      <Link href="/modulos/servicos" className="inline-flex items-center gap-1 text-sm font-semibold text-brand"><ArrowLeft className="h-4 w-4" /> Pedidos de serviço</Link>
      <LargeTitle
        title={`${codigoDoPedido(p.number)} · ${rotuloDoTipo(p.tipo)}`}
        subtitle={`${shortUnitName(p.unit.name)} · aberto por ${p.solicitanteNome} em ${quando(p.createdAt)}`}
        actions={<StatusBadge tone={tomDaSituacao(p.situacao)}>{rotuloDaSituacao(p.situacao)}</StatusBadge>}
      />

      {searchParams.novo === '1' && <Banner tone="success" title={`Pedido ${codigoDoPedido(p.number)} registrado.`} description={`O SGO está levando o pedido para ${area}. Você pode fechar esta tela: o andamento aparece aqui.`} />}
      {p.situacao === 'ERRO_NO_ENVIO' && <Banner tone="danger" title={`O pedido não chegou n${area}.`} description={`${p.envioMotivo ?? ''} O administrador foi avisado.`.trim()} />}
      {p.avaliacaoSituacao === 'ERRO' && <Banner tone="danger" title="A avaliação não chegou ao destino." description={p.avaliacaoMotivo ?? undefined} />}
      {(p.avaliacaoSituacao === 'NA_FILA' || p.avaliacaoSituacao === 'FALHA') && <Banner tone="info" title="Avaliação registrada." description={`Está sendo enviada para ${area}.`} />}
      {p.situacao === 'AGUARDANDO_AVALIACAO' && avaliar === 'PRAZO_ENCERRADO' && <Banner tone="warning" title="Prazo de avaliação encerrado." />}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="sgo-panel sgo-panel--solid space-y-3 p-4 lg:col-span-2">
          <h2 className="sgo-type-17 font-semibold text-ink-900">O pedido</h2>
          <p className="whitespace-pre-wrap break-words text-sm text-ink-900" data-testid="descricao-do-pedido">{p.descricao}</p>
          <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
            {local && <div><dt className="text-xs text-ink-500">Onde</dt><dd className="break-words text-ink-900">{local}</dd></div>}
            <div><dt className="text-xs text-ink-500">Prioridade</dt><dd className="text-ink-900">{PRIORIDADES.find((x) => x.valor === p.prioridade)?.rotulo ?? p.prioridade}</dd></div>
            {p.numeroDestino && <div><dt className="text-xs text-ink-500">Número no {sistemaDoTipo(p.tipo)}</dt><dd className="font-semibold text-ink-900" data-testid="numero-no-destino">{p.numeroDestino}</dd></div>}
            {p.os && <div><dt className="text-xs text-ink-500">Ordem de serviço</dt><dd className="text-ink-900">{p.os}</dd></div>}
            {meu && p.telefone && <div><dt className="text-xs text-ink-500">Telefone informado</dt><dd className="text-ink-900">{p.telefone}</dd></div>}
          </dl>
          {p.fotos.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {p.fotos.map((f, i) => (
                <a key={f} href={urlDoUpload(f, 1600)} target="_blank" rel="noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={urlDoUpload(f, 320)} alt={`Foto ${i + 1} do pedido`} className="h-24 w-24 rounded-control border border-line object-cover" />
                </a>
              ))}
            </div>
          )}
          {p.servicoExecutado && (
            <div className="rounded-control bg-success-bg p-3" data-testid="servico-executado">
              <p className="sgo-type-11 font-semibold uppercase text-success">O que foi feito</p>
              <p className="whitespace-pre-wrap break-words text-sm text-ink-900">{p.servicoExecutado}</p>
            </div>
          )}
          {p.nota != null && <p className="text-sm text-ink-900">Avaliação: <b>{p.nota} de 5</b>{p.comentario ? ` — ${p.comentario}` : ''}</p>}
        </section>

        <section className="sgo-panel sgo-panel--solid space-y-3 p-4">
          <h2 className="sgo-type-17 font-semibold text-ink-900">Andamento{p.ciclo > 1 ? ` (${p.ciclo}ª vez)` : ''}</h2>
          <ol className="space-y-3" data-testid="linha-do-tempo">
            {passos.map((s) => (
              <li key={s.chave} className="flex gap-2" data-atual={s.atual ? '1' : undefined}>
                <span className={`mt-0.5 ${s.feito ? 'text-success' : s.atual ? 'text-brand' : 'text-ink-400'}`}>{s.feito ? <Check className="h-4 w-4" aria-hidden /> : <Circle className="h-4 w-4" aria-hidden />}</span>
                <span className="min-w-0">
                  <span className={`block text-sm ${s.atual ? 'font-semibold text-ink-900' : s.feito ? 'text-ink-900' : 'text-ink-500'}`}>{s.titulo}</span>
                  {s.quando && <span className="block text-xs text-ink-500">{quando(s.quando)}</span>}
                  {s.detalhe && <span className="block break-words text-xs text-ink-700">{s.detalhe}</span>}
                </span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <AcoesDoPedido id={p.id} avaliar={avaliar === 'SIM'} notaMinima={destino?.notaMinima ?? 3} cancelar={meu && podeCancelar(p)} tentar={perm.admin && emErro} area={area} />
      {meu && !podeCancelar(p) && !fechado && (
        <p className="text-xs text-ink-500">Para cancelar um pedido que já chegou, fale com {area}{p.numeroDestino ? ` e informe o número ${p.numeroDestino}` : ''}.</p>
      )}

      <details className="sgo-panel sgo-panel--solid p-4">
        <summary className="cursor-pointer text-sm font-semibold text-ink-900">Histórico do pedido ({p.eventos.length})</summary>
        <ul className="mt-2 space-y-1">
          {p.eventos.map((e) => <li key={e.id} className="break-words text-xs text-ink-700"><span className="tabular-nums text-ink-500">{quando(e.createdAt)}</span> — {e.descricao}</li>)}
        </ul>
      </details>
    </div>
  );
}
