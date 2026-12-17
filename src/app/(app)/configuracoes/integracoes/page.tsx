import { ZapsignConfigClient } from '@/components/admin/zapsign-config-client';
import { zapsignToken, origemDoTokenZapsign, modeloDoTermo, mascarar as mascararZapsign } from '@/lib/zapsign/config';
import { FileSignature } from 'lucide-react';
import Link from 'next/link';
import { ArrowLeft, Plug, CheckCircle2, XCircle, ArrowDownToLine, ArrowUpFromLine, Stethoscope, Globe } from 'lucide-react';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';
import { rhConfigured, rhV2Base, rhV2Configured } from '@/lib/rh/client';
import { RH_AUTO_SYNC_SUSPENSO } from '@/lib/rh/sync';
import { tokenDoWebhookDeFerias } from '@/lib/rh/webhook';
import { rhSaidaBase, rhSaidaConfigurada, origemDaBase, origemDoToken, rhSaidaToken, mascararToken } from '@/lib/rh/saida/config';
import { resumoDaFila } from '@/lib/rh/saida/fila';
import { ENDPOINTS } from '@/lib/rh/saida/regras';
import { RhV2Ping } from '@/components/admin/rh-v2-ping';
import { ApiGlobalClient } from '@/components/admin/api-global-client';
import { TokenEntradaRhClient } from '@/components/admin/token-entrada-rh-client';
import { haTokenDeEntradaNoServidor, origemDoTokenDeEntrada, tokenDeEntrada } from '@/lib/rh/inbound-token';
import { listarSistemas, ultimasChamadas } from '@/lib/api-global/chaves';
import { API_BASE_PATH, HEADER_API_KEY } from '@/lib/api-global/formato';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/status-badge';
import { LargeTitle } from '@/components/layout/page-chrome';
import { saudeAtual } from '@/lib/monitor/saude';
import { LIMITES } from '@/lib/monitor/saude-regras';
import { foraDoSgo, leituraDaOcupacao, ocupacaoSemEsperar, tamanho } from '@/lib/monitor/ocupacao';

export const dynamic = 'force-dynamic';

const mask = (v: string | undefined) => (v ? `${v.slice(0, 6)}…${v.slice(-4)}` : '—');

/**
 * Central de APIs & Integrações (pedido do Pedro 07/07): tudo que o SGO
 * consome ou expõe, com endereços, tokens (mascarados) e os últimos eventos.
 * Cada nova API criada deve ser registrada aqui.
 */
export default async function IntegracoesPage() {
  const user = (await getSessionUser())!;
  if (user.role !== 'ADMIN' && user.role !== 'CEO') {
    return <p className="text-sm text-ink-500">Restrito ao Administrador.</p>;
  }

  const baseUrl = 'https://sgorestaurantesgbf.com.br';
  const rhBase = process.env.RH_API_BASE_URL ?? 'https://gbf-rh.replit.app';
  const [origemEntrada, tokenEntrada] = await Promise.all([origemDoTokenDeEntrada(), tokenDeEntrada()]);
  const [zapOrigem, zapToken, zapModelo] = await Promise.all([origemDoTokenZapsign(), zapsignToken(), modeloDoTermo()]);
  const tokenFerias = await tokenDoWebhookDeFerias(); // v1.183.1 — o mesmo token da fila
  const webhookUrl = process.env.RH_WEBHOOK_FERIAS_URL ?? `${rhBase}/api/integracoes/sgo/ferias`;

  const [events, sistemas, chamadas, fila] = await Promise.all([
    prisma.rhInboundEvent.findMany({ orderBy: { createdAt: 'desc' }, take: 25 }),
    listarSistemas(),
    ultimasChamadas(30),
    resumoDaFila(),
  ]);
  const filaProblemas = fila.erros + fila.esgotados + fila.parados;
  const saude = await saudeAtual().catch(() => null);
  const ocupacao = ocupacaoSemEsperar();
  const ST = { PROCESSED: { label: 'Processado', tone: 'success' as const }, RECEIVED: { label: 'Recebido', tone: 'medium' as const }, ERROR: { label: 'Erro', tone: 'critical' as const } };

  return (
    <div className="space-y-4">
      <Link href="/configuracoes" className="inline-flex items-center gap-1 text-sm font-semibold text-brand"><ArrowLeft className="h-4 w-4" /> Configurações</Link>
      <div>
        <LargeTitle title="APIs &amp; Integrações" />
        <p className="text-sm text-ink-500">Tudo que o SGO consome e expõe. Toda nova API entra aqui. Os valores completos dos tokens ficam no <code>.env</code> do servidor — os dois do RH (entrada e saída) também podem ser colados pela tela.</p>
      </div>

      {saude && (
        <Card data-testid="saude-do-servidor">
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center gap-2">
              Saúde do servidor
              <StatusBadge tone={saude.situacao === 'OK' ? 'success' : saude.situacao === 'CRITICO' ? 'critical' : 'medium'}>
                {saude.situacao === 'OK' ? 'Tudo normal' : saude.situacao === 'CRITICO' ? 'Crítico' : 'Atenção'}
              </StatusBadge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-5">
              <div><p className="text-xs text-ink-500">Banco de dados</p><p className="font-semibold tabular-nums text-ink-900">{saude.amostra.dbMs === null ? 'não respondeu' : `${saude.amostra.dbMs} ms`}</p></div>
              <div><p className="text-xs text-ink-500">Resposta do servidor</p><p className="font-semibold tabular-nums text-ink-900">{saude.amostra.loopMs} ms</p></div>
              <div><p className="text-xs text-ink-500">Disco usado</p><p className="font-semibold tabular-nums text-ink-900">{saude.amostra.discoPct === null ? '—' : `${saude.amostra.discoPct}%`}{saude.amostra.discoLivreGb !== null ? ` · ${saude.amostra.discoLivreGb} GB livres` : ''}</p></div>
              <div><p className="text-xs text-ink-500">Memória</p><p className="font-semibold tabular-nums text-ink-900">{saude.amostra.memoriaPct === null ? '—' : `${saude.amostra.memoriaPct}%`} · SGO {saude.amostra.processoMb} MB</p></div>
              <div><p className="text-xs text-ink-500">Conexões do banco</p><p className="font-semibold tabular-nums text-ink-900">{saude.amostra.conexoesPct === null ? '—' : `${saude.amostra.conexoesPct}%`}</p></div>
            </div>
            {saude.alertas.map((a) => (
              <p key={a.chave} className={`rounded-md p-2 text-sm ${a.nivel === 'CRITICO' ? 'bg-danger/10 text-danger' : 'bg-warning-bg text-warning'}`}><b>{a.titulo}.</b> {a.texto}</p>
            ))}
            <div className="rounded-card bg-sunken p-3" data-testid="ocupacao-do-sgo">
              <p className="text-sm font-semibold text-ink-900">O que ocupa o disco</p>
              {!ocupacao ? (
                <p className="mt-1 text-xs text-ink-500">Medindo o banco e a pasta de arquivos… recarregue esta página em alguns segundos.</p>
              ) : (
                <>
                  <p className="mt-1 text-xs text-ink-700">{leituraDaOcupacao(ocupacao)}</p>
                  <div className="mt-2 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                    <div><p className="text-xs text-ink-500">Banco do SGO</p><p className="font-semibold tabular-nums text-ink-900">{tamanho(ocupacao.banco)}</p></div>
                    <div><p className="text-xs text-ink-500">Fotos e anexos</p><p className="font-semibold tabular-nums text-ink-900">{tamanho(ocupacao.arquivos)}{ocupacao.parcial ? ' (parcial)' : ''}</p><p className="text-xs text-ink-500">{ocupacao.quantidadeDeArquivos} arquivo(s)</p></div>
                    <div><p className="text-xs text-ink-500">Arquivos novos</p><p className="font-semibold tabular-nums text-ink-900">{tamanho(ocupacao.arquivos24h)} em 24 h</p><p className="text-xs text-ink-500">{tamanho(ocupacao.arquivos7d)} em 7 dias</p></div>
                    <div><p className="text-xs text-ink-500">Fora do SGO</p><p className="font-semibold tabular-nums text-ink-900">{tamanho(foraDoSgo(ocupacao))}</p><p className="text-xs text-ink-500">Docker, cópias de segurança, outra plataforma</p></div>
                  </div>
                  {(ocupacao.pastas.length > 0 || ocupacao.tabelas.length > 0) && (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-xs font-semibold text-brand">Ver pastas e maiores tabelas</summary>
                      <ul className="mt-1 space-y-0.5 text-xs text-ink-700">
                        {ocupacao.pastas.map((x) => <li key={x.nome} className="flex justify-between gap-3"><span>{x.nome} · {x.arquivos} arquivo(s)</span><b className="tabular-nums text-ink-900">{tamanho(x.bytes)}</b></li>)}
                        {ocupacao.tabelas.map((x) => <li key={x.nome} className="flex justify-between gap-3"><span>Tabela <code>{x.nome}</code></span><b className="tabular-nums text-ink-900">{tamanho(x.bytes)}</b></li>)}
                      </ul>
                    </details>
                  )}
                  <p className="mt-1 text-xs text-ink-500">Medido às {new Date(ocupacao.em).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' })}; refeito a cada 30 minutos.</p>
                </>
              )}
            </div>
            <p className="text-xs text-ink-500">
              Medido de 2 em 2 minutos. Os Administradores são avisados (sino e celular) quando o disco passa de {LIMITES.discoAtencao}%, a memória de {LIMITES.memoriaAtencao}%,
              as conexões de {LIMITES.conexoesAtencao}% ou o banco fica lento {LIMITES.repeticoes} medições seguidas. Se o servidor cair de vez ele não consegue avisar:
              para isso use um monitor externo apontado para <code>{baseUrl}/api/health</code>.
            </p>
          </CardContent>
        </Card>
      )}

      {/* 0. API GLOBAL DO SGO (v1.129.0) — o que o SGO expõe para os outros
          sistemas da empresa, com uma chave por sistema. Em paralelo às
          integrações abaixo, que não mudaram. */}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Globe className="h-4 w-4 text-brand" /> API Global do SGO</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="space-y-1">
            <Row k="URL base" v={`${baseUrl}${API_BASE_PATH}`} mono />
            <Row k="Autenticação" v={`header ${HEADER_API_KEY}: <chave do sistema>`} mono />
            <Row k="Teste" v={`GET ${API_BASE_PATH}/status → {"status":"ok","service":"SGO","api_version":"v1"}`} mono />
            <Row k="Sem chave / chave inválida" v="HTTP 401" />
          </div>
          <details className="rounded-lg border border-line bg-canvas p-2 text-xs">
            <summary className="cursor-pointer font-semibold text-ink-900">Como conectar outro sistema</summary>
            <ol className="mt-2 list-decimal space-y-1 pl-4 text-ink-700">
              <li>Crie uma chave abaixo com o nome do sistema (RH, Financeiro, Estoque, Compras, BI…).</li>
              <li>Copie a chave na hora — ela aparece uma única vez — e guarde no <code>.env</code> daquele sistema.</li>
              <li>Toda chamada leva o header <code>{HEADER_API_KEY}</code>. Exemplo:</li>
            </ol>
            <pre className="mt-2 overflow-x-auto rounded bg-surface p-2 font-mono text-[11px] text-ink-900">{`curl -H "${HEADER_API_KEY}: sgo_live_…" ${baseUrl}${API_BASE_PATH}/status`}</pre>
            <p className="mt-2 text-ink-500">Cada chamada fica registrada (sistema, endpoint, data/hora, status) — a chave, nunca. Desativar pausa; revogar é definitivo.</p>
          </details>
          <ApiGlobalClient sistemas={sistemas.map((s) => ({
            id: s.id, name: s.name, description: s.description, keyPrefix: s.keyPrefix, keyLast4: s.keyLast4,
            active: s.active, revokedAt: s.revokedAt?.toISOString() ?? null, lastUsedAt: s.lastUsedAt?.toISOString() ?? null,
            createdAt: s.createdAt.toISOString(), createdBy: s.createdBy?.name ?? null, chamadas: s._count.requests, curriculos: s.canReadResumes,
          }))} />
          <div>
            <p className="mb-1 sgo-type-11 font-semibold text-ink-500">Últimas chamadas ({chamadas.length})</p>
            {chamadas.length === 0 && <p className="text-xs text-ink-500">Nenhuma chamada ainda.</p>}
            <div className="space-y-1">
              {chamadas.map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-2 rounded-md bg-canvas px-2 py-1 text-xs">
                  <span className="min-w-0 truncate"><b className="text-ink-900">{c.clientName}</b> · <span className="font-mono">{c.method} {c.path}</span></span>
                  <span className="shrink-0 tabular-nums text-ink-500">{c.createdAt.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} · <b className={c.status < 400 ? 'text-success' : 'text-danger'}>{c.status}</b> · {c.durationMs} ms</span>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 1. API do RH (consumo/pull) */}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2 text-base"><ArrowDownToLine className="h-4 w-4 text-brand" /> API do RH (consumo — colaboradores/financeiro)</CardTitle></CardHeader>
        <CardContent className="space-y-1 text-sm">
          <Row k="Base" v={rhBase} />
          <Row k="Autenticação" v={`header x-api-key = ${mask(process.env.RH_API_KEY)}`} />
          <Row k="Status" v={rhConfigured() ? (RH_AUTO_SYNC_SUSPENSO ? 'Configurada — sync automático SUSPENSO temporariamente (só o botão Sincronizar)' : 'Configurada — sync automático diário ativo') : 'SEM CHAVE (RH_API_KEY)'} ok={rhConfigured()} />
          <Row k="Endpoints usados" v="/api/ext/colaboradores (sync), /api/ext/financeiro/* (disponível)" />
          {/* O sync decide calado (pula quem não tem matrícula, desliga quem não
              está "Ativo") e desligado some de Pessoas, da Escala e do Mapa. O
              atalho fica aqui porque é aqui que se vem quando falta gente. */}
          <Link
            href="/configuracoes/integracoes/diagnostico"
            className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-brand/40 bg-brand/5 p-2.5 text-sm hover:bg-brand/10"
          >
            <span className="flex items-center gap-2 font-semibold text-ink-900">
              <Stethoscope className="h-4 w-4 text-brand" /> Diagnóstico do RH — está faltando gente numa unidade?
            </span>
            <span className="text-ink-900">→</span>
          </Link>
        </CardContent>
      </Card>

      {/* 1b. API do RH — v2 (em preparação). Transporte e diagnóstico prontos;
          o sync SEGUE na v1 até o formato da v2 ser validado com uma unidade
          real. O botão de teste roda no servidor do SGO — em produção, no
          droplet — e é o que responde se a v2 aceita a chave de lá. */}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2 text-base"><ArrowDownToLine className="h-4 w-4 text-brand" /> API do RH — v2 (em preparação)</CardTitle></CardHeader>
        <CardContent className="space-y-1 text-sm">
          <Row k="Base" v={rhV2Base()} mono />
          <Row k="Autenticação" v={`header x-api-key = ${mask(process.env.RH_API_V2_KEY)}`} />
          <Row k="Status" v={rhV2Configured() ? 'Chave configurada — aguardando liberação/validação do formato; o sync continua na v1' : 'SEM CHAVE (RH_API_V2_KEY)'} ok={rhV2Configured()} />
          <Row k="Em uso pelo sync" v="Não — v1 continua sendo a produção" />
          <RhV2Ping configurada={rhV2Configured()} />
        </CardContent>
      </Card>

      {/* 2. Recepção RH→SGO (exposição) */}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2 text-base"><ArrowDownToLine className="h-4 w-4 text-brand" /> Recepção RH→SGO (envio automático do RH)</CardTitle></CardHeader>
        <CardContent className="space-y-1 text-sm">
          <p className="text-xs text-ink-500">Configure estas URLs no painel do RH (Integração SGO), com <code>Authorization: Bearer &lt;token&gt;</code>:</p>
          <Row k="Admissão" v={`${baseUrl}/api/integracoes/rh/inclusao`} mono />
          <Row k="Desligamento" v={`${baseUrl}/api/integracoes/rh/desligamento`} mono />
          <Row k="Período aquisitivo" v={`${baseUrl}/api/integracoes/rh/periodo-aquisitivo`} mono />
          <Row k="Exclusão de período" v={`${baseUrl}/api/integracoes/rh/exclusao-periodo`} mono />
          <Row k="Situação de atestado" v={`${baseUrl}/api/integracoes/rh/atestado-situacao`} mono />
          <Row k="Situação de currículo" v={`${baseUrl}/api/integracoes/rh/curriculo-situacao`} mono />
          {/* v1.183.0 — o token de entrada pela tela (o mesmo desenho do de saída). */}
          <div className="rounded-lg border border-line bg-canvas p-3">
            <TokenEntradaRhClient origem={origemEntrada} mascarado={mascararToken(tokenEntrada)} temNoServidor={haTokenDeEntradaNoServidor()} />
          </div>
          <p className="text-xs text-ink-500">Admissão cria/reativa o colaborador e vincula à unidade (razão social = Configurações → Unidades → nome no RH). Desligamento inativa por CPF. Períodos aquisitivos ficam registrados abaixo. O sync por pull continua funcionando normalmente.</p>
        </CardContent>
      </Card>

      {/* v1.253.0 — ZapSign: termo de mudança de horário assinado pelo colaborador e pelo gestor. */}
      <Card data-testid="cartao-zapsign">
        <CardHeader><CardTitle className="flex items-center gap-2 text-base"><FileSignature className="h-4 w-4 text-brand" /> ZapSign — termo de mudança de horário</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p className="text-xs text-ink-500">Com o token e o texto do termo salvos, mudar a escala de quem já tem escala gera um termo no ZapSign; o horário novo só vale depois das duas assinaturas. O SGO consulta o ZapSign a cada 3 minutos — os webhooks da conta (que apontam para o sistema do RH) não são alterados.</p>
          <ZapsignConfigClient origem={zapOrigem} mascarado={mascararZapsign(zapToken)} modelo={zapModelo} pode={user.role === 'ADMIN' || user.role === 'CEO'} />
        </CardContent>
      </Card>

      {/* 3. Webhook de férias SGO→RH (saída) */}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2 text-base"><ArrowUpFromLine className="h-4 w-4 text-brand" /> Webhook de férias SGO→RH (saída)</CardTitle></CardHeader>
        <CardContent className="space-y-1 text-sm">
          <Row k="Destino" v={webhookUrl} mono />
          <Row k="Token" v={`${mascararToken(tokenFerias.token)} · ${{ fila: 'o mesmo da fila de Envios ao RH', SGO_WEBHOOK_TOKEN: 'SGO_WEBHOOK_TOKEN do .env (reserva — a fila não tem token)', nenhum: 'ausente' }[tokenFerias.origem]}`} ok={Boolean(tokenFerias.token)} />
          <Row k="Dispara em" v="solicitar férias (planejamento) e excluir férias (cancelamento)" />
          <p className="text-xs text-ink-500">O aviso de férias sai com o mesmo token da fila de Envios ao RH (o RH aceita esse token também aqui). Disparo recusado fica registrado como erro abaixo.</p>
        </CardContent>
      </Card>

      {/* 3b. Envio SGO→RH pela fila de saída (v1.168.0): atestados, desligamentos
          aprovados e demandas. O detalhe (cada evento, resposta, reenvio) vive
          em /configuracoes/integracoes/envios-rh. */}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2 text-base"><ArrowUpFromLine className="h-4 w-4 text-brand" /> Envios ao RH — fila de saída (atestados, desligamentos, demandas)</CardTitle></CardHeader>
        <CardContent className="space-y-1 text-sm">
          <Row k="Base (RH_API_URL)" v={`${rhSaidaBase()} · lida de ${origemDaBase()}`} mono />
          <Row k="Token (RH_WEBHOOK_TOKEN)" v={`${mascararToken(await rhSaidaToken())} · ${{ servidor: 'definido no servidor (.env)', tela: 'definido pela tela Envios ao RH', nenhum: 'ausente' }[await origemDoToken()]}`} ok={await rhSaidaConfigurada()} />
          <Row k="Endpoints" v={`${ENDPOINTS.ATESTADO} · ${ENDPOINTS.DESLIGAMENTO} · ${ENDPOINTS.DEMANDA}`} mono />
          <Row k="Fila" v={`${fila.pendentes + fila.enviando} pendente(s) · ${fila.enviados} enviado(s) · ${filaProblemas} com problema`} ok={filaProblemas === 0} />
          <p className="text-xs text-ink-500">{(await rhSaidaConfigurada()) ? 'Despacho automático a cada minuto; andamento no RH consultado de hora em hora.' : 'Sem o token nada é enviado — os eventos ficam pendentes na fila e saem sozinhos quando o token entrar (cole-o em Envios ao RH, ou no .env do servidor com reinício).'}</p>
          <Link href="/configuracoes/integracoes/envios-rh" className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-brand/40 bg-brand/5 p-2.5 text-sm hover:bg-brand/10" data-testid="link-envios-rh">
            <span className="font-semibold text-ink-900">Ver envios ao RH — realizados, pendentes e com erro (reenvio)</span>
            <span className="text-ink-900">→</span>
          </Link>
        </CardContent>
      </Card>

      {/* 4. Últimos eventos */}
      <Card>
        <CardHeader><CardTitle className="text-base">Últimos eventos ({events.length})</CardTitle></CardHeader>
        <CardContent className="space-y-1.5">
          {events.length === 0 && <p className="text-sm text-ink-500">Nenhum evento ainda.</p>}
          {events.map((e) => (
            <div key={e.id} className="flex items-start justify-between gap-2 rounded-md bg-canvas p-2 text-xs">
              <div className="min-w-0">
                <p className="font-semibold text-ink-900">{e.event}</p>
                {e.message && <p className="truncate text-ink-500">{e.message}</p>}
                <p className="text-ink-500">{e.createdAt.toLocaleString('pt-BR')}</p>
              </div>
              <StatusBadge tone={ST[e.status].tone}>{ST[e.status].label}</StatusBadge>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function Row({ k, v, ok, mono }: { k: string; v: string; ok?: boolean; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="shrink-0 text-ink-500">{k}</span>
      <span className={`flex min-w-0 items-center gap-1 text-right font-medium ${mono ? 'break-all font-mono text-xs' : ''}`}>
        {ok === true && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success" />}
        {ok === false && <XCircle className="h-3.5 w-3.5 shrink-0 text-danger" />}
        {v}
      </span>
    </div>
  );
}
