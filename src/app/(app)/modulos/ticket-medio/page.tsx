import Link from 'next/link';
import { Settings2 } from 'lucide-react';
import { getSessionUser } from '@/lib/auth/session';
import { canEditModule, viewableNavHrefs } from '@/lib/permissions';
import { LargeTitle } from '@/components/layout/page-chrome';
import { Banner } from '@/components/ui/ds/banner';
import { SeletorDeCompetencia } from '@/components/ticket-media/seletor-de-competencia';
import { PainelDoTicketClient } from '@/components/ticket-media/painel-do-ticket';
import { competenciaDeHoje, competenciaInicial, competenciaParaImportar, partesDaCompetencia, rotuloDaCompetencia } from '@/lib/ticket-media/calculo';
import { participantesEm } from '@/lib/ticket-media/participacao';
import { competenciasComDados, getPainel } from '@/lib/ticket-media/query';

export const dynamic = 'force-dynamic';

/**
 * TICKET MÉDIO — a tela de acompanhamento mensal das churrascarias.
 *
 * O recorte deste módulo NÃO é o seletor global do cabeçalho. Lá "Toda a Rede"
 * inclui CD, lanchonete e o que mais estiver cadastrado; aqui só entram as
 * unidades marcadas como participantes, e a palavra na tela é outra por isso
 * mesmo: "Consolidado das churrascarias".
 */
export default async function TicketMedioPage({
  searchParams,
}: {
  searchParams: { competencia?: string; unidade?: string };
}) {
  const user = (await getSessionUser())!;

  /* v1.239.0 — sem mês na URL, a tela abre no último mês com planilha importada (a do mês corrente só sai quando ele fecha). */
  const comDados = await competenciasComDados(user);
  const hoje = competenciaDeHoje();
  const { competencia, automatica } = competenciaInicial(searchParams.competencia, comDados, hoje);
  const participantes = await participantesEm(user, competencia);

  /* Unidade pedida que não participa não vira painel zerado: painel zerado
     pareceria "mês sem movimento", quando o caso é outro. */
  const pedida = searchParams.unidade ?? null;
  const participa = pedida ? participantes.some((p) => p.unitId === pedida) : true;
  const unitId = participa ? pedida : null;

  const painel = await getPainel(user, { competencia, unitId });
  const [podeImportar, podeConfigurar] = await Promise.all([
    viewableNavHrefs(user.role).then((hs) => hs.includes('/modulos/ticket-medio/importar')),
    canEditModule(user.role, 'CONFIG_TICKET_MEDIA'),
  ]);

  /* Anos oferecidos: os que já têm lançamento, mais o corrente — para o mês em
     que ninguém importou nada ainda não ficar sem opção no seletor. */
  const anoAtual = partesDaCompetencia(competenciaDeHoje()).ano;
  const anos = [...new Set([...comDados.map((c) => partesDaCompetencia(c).ano), anoAtual, partesDaCompetencia(competencia).ano])]
    .sort((a, b) => b - a);

  return (
    <div className="space-y-4">
      {/* Cabeçalho do kit (Fase 4): a configuração como ação; a competência na linha de filtros. */}
      <LargeTitle
        title="Ticket Médio"
        subtitle="Acompanhamento mensal das churrascarias — receita, cupons e ticket por unidade e consolidado."
        actions={podeConfigurar ? (
          <Link href="/configuracoes/ticket-medio" className="sgo-btn"><Settings2 className="h-3.5 w-3.5" /> Unidades participantes</Link>
        ) : undefined}
      />

      <div className="sgo-filtros -mx-4 items-end">
        <SeletorDeCompetencia competencia={competencia} anos={anos} />
      </div>

      {automatica && (
        <div data-testid="aviso-ultimo-mes">
          <Banner
            tone="info"
            title={`Mostrando ${rotuloDaCompetencia(competencia)} — o último mês com planilha importada`}
            description={`${rotuloDaCompetencia(hoje)} ainda não tem importação — a planilha sai quando o mês fecha.`}
            action={<Link href={`/modulos/ticket-medio?competencia=${hoje}`} className="sgo-link" data-testid="ver-mes-corrente">Ver {rotuloDaCompetencia(hoje)} →</Link>}
          />
        </div>
      )}

      {pedida && !participa && (
        <Banner
          tone="info"
          title="Esta unidade não participa do controle de Ticket Médio"
          description={`Em ${rotuloDaCompetencia(competencia)} ela não estava marcada como participante, então não há ticket a calcular. Mostrando o consolidado das churrascarias.`}
        />
      )}

      <PainelDoTicketClient
        painel={painel}
        unidades={participantes.map((p) => ({ id: p.unitId, name: p.name }))}
        unitId={unitId}
        podeImportar={podeImportar}
        competencia={competencia}
        importarEm={competenciaParaImportar(competencia, { automatica, completo: painel.completo }, hoje)}
        ultimaComDados={comDados[0] ?? null}
      />
    </div>
  );
}
