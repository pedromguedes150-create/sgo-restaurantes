import Link from 'next/link';
import { notFound } from 'next/navigation';
import QRCode from 'qrcode';
import { FileSignature } from 'lucide-react';
import { getSessionUser } from '@/lib/auth/session';
import { getTermo } from '@/lib/termos-escala/termos';
import { dataBR, PODE_CANCELAR, ROTULO_DO_PAPEL, ROTULO_DO_SIGNATARIO, ROTULO_DO_TERMO, TOM_DO_TERMO } from '@/lib/termos-escala/regras';
import { LargeTitle } from '@/components/layout/page-chrome';
import { Card, PanelHeader } from '@/components/sgo/panel';
import { StatusBadge } from '@/components/ui/status-badge';
import { CopiarLink, TermoAcoes } from '@/components/people/termo-acoes';

export const dynamic = 'force-dynamic';

const quando = (iso: string | null) => (iso ? new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }) : '—');

/**
 * O TERMO (v1.253.0): o que muda, quem já assinou e — enquanto aguarda — o QR
 * e o link de cada assinatura. O colaborador assina no próprio celular lendo o
 * QR; o cadastro não tem telefone nem e-mail dele.
 */
export default async function TermoDeEscalaPage({ params }: { params: { id: string } }) {
  const user = (await getSessionUser())!;
  const t = await getTermo(user, params.id);
  if (!t) notFound();
  const aguardando = t.status === 'AGUARDANDO';
  const qrs = aguardando
    ? await Promise.all(t.signers.map((s) => (s.signUrl && s.status !== 'ASSINOU' ? QRCode.toString(s.signUrl, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } }) : Promise.resolve('')))) // ds-allow-hex: QR precisa de preto/branco puros para qualquer câmera ler
    : [];
  const podeCancelar = t.requestedById === user.id || PODE_CANCELAR.includes(user.role);

  return (
    <div className="space-y-4" data-testid="termo-de-escala">
      <LargeTitle
        title={`Termo nº ${t.number} — ${t.collaboratorName}`}
        subtitle={<>{t.unitName} · pedido por {t.requestedByName} em {quando(t.createdAt)} · <Link href="/modulos/pessoas/termos" className="font-semibold text-brand hover:underline">← Todos os termos</Link></>}
        actions={<StatusBadge tone={TOM_DO_TERMO[t.status]}>{ROTULO_DO_TERMO[t.status]}</StatusBadge>}
      />

      <Card>
        <PanelHeader title="O que muda" icon={<span className="sgo-panel__ic sgo-panel__ic--brand" aria-hidden><FileSignature className="h-4 w-4" /></span>} />
        <div className="space-y-2 px-4 py-3 text-sm">
          <p><span className="sgo-type-11 font-semibold text-ink-500">HORÁRIO ATUAL</span><br /><span className="text-ink-900">{t.textoDe}</span></p>
          <p><span className="sgo-type-11 font-semibold text-ink-500">HORÁRIO NOVO</span><br /><b className="text-ink-900">{t.textoPara}</b></p>
          <p className="text-ink-700">
            {t.status === 'ASSINADO' && t.appliedFrom
              ? <>Aplicado na Escala a partir de <b>{dataBR(t.appliedFrom)}</b>{t.appliedFrom !== t.valeDe ? ` (pedido para ${dataBR(t.valeDe)}; a última assinatura veio depois)` : ''}.</>
              : <>Pedido para valer a partir de <b>{dataBR(t.valeDe)}</b>.</>}
          </p>
          {aguardando && (
            <p className="rounded-lg border border-warning/40 bg-warning-bg p-2 text-ink-900" data-testid="aviso-continua-valendo">
              O horário atual <b>continua valendo</b>. O novo só entra na Escala quando os dois assinarem — prazo até {dataBR(t.limite)}.
            </p>
          )}
          {t.motivo && <p className="rounded-lg border border-line bg-sunken p-2 text-ink-900" data-testid="motivo-do-termo">{t.motivo}</p>}
          {t.temArquivo && <a href={`/api/termos-escala/${t.id}/pdf`} target="_blank" rel="noreferrer" className="sgo-btn sgo-btn--sm" data-testid="pdf-assinado">Abrir o termo assinado (PDF)</a>}
          {aguardando && <TermoAcoes id={t.id} podeCancelar={podeCancelar} />}
          {aguardando && <p className="text-xs text-ink-500">Última consulta ao ZapSign: {quando(t.checkedAt)}. O SGO consulta sozinho a cada poucos minutos.</p>}
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {t.signers.map((s, i) => (
          <Card key={s.papel} data-testid={`assinatura-${s.papel}`}>
            <PanelHeader title={ROTULO_DO_PAPEL[s.papel]} />
            <div className="space-y-2 px-4 py-3 text-sm">
              <p className="font-semibold text-ink-900">{s.nome}</p>
              <p><StatusBadge tone={s.status === 'ASSINOU' ? 'success' : s.status === 'RECUSOU' ? 'critical' : 'medium'}>{ROTULO_DO_SIGNATARIO[s.status]}</StatusBadge>{s.signedAt ? <span className="ml-2 text-xs text-ink-500">em {quando(s.signedAt)}</span> : null}</p>
              {aguardando && s.signUrl && s.status !== 'ASSINOU' && (
                <>
                  {/* O SVG é gerado aqui no servidor pela biblioteca de QR — nada de fora entra neste HTML. */}
                  <div className="mx-auto w-44 rounded-lg border border-line bg-white p-2" aria-label={`QR da assinatura de ${s.nome}`} dangerouslySetInnerHTML={{ __html: qrs[i] }} />
                  <p className="text-xs text-ink-700">
                    {s.papel === 'COLABORADOR'
                      ? 'O colaborador aponta a câmera do celular para o QR, confere o termo e assina com o dedo.'
                      : 'O gestor assina pelo link (ou lendo o QR no celular).'}
                  </p>
                  <div className="flex flex-wrap gap-2 print:hidden">
                    <a href={s.signUrl} target="_blank" rel="noreferrer" className="sgo-btn sgo-btn--sm sgo-btn--primary" data-testid="abrir-assinatura">Abrir para assinar</a>
                    <CopiarLink url={s.signUrl} />
                  </div>
                </>
              )}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
