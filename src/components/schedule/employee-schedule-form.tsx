'use client';

import { useMemo, useState } from 'react';
import { Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/ds/select';
import { DatePicker } from '@/components/ui/ds/date-picker';
import {
  DIAS_DA_SEMANA, MODO_LABEL, MODO_EXPLICACAO, DOMINGO_DO_MES_PADRAO, DOMINGOS_NO_MES, type ModoDeFolga,
  RODIZIOS_DE_DOMINGO, ROTULO_DO_RODIZIO, FOLGAS_POR_SEMANA, rotuloDaSemanaDoRodizio, semanasDaMascara,
  mascaraInicial, erroDaMascara, domingosParaEscolher, domingoEquivalente,
} from '@/lib/schedule/vigencia';
import { proximosDiasTrabalhados, folgaNoDia, type VersaoParaPlanejado } from '@/lib/schedule/planned';

export interface TipoDeEscala {
  id: string;
  name: string;
  workDays: number;
  offDays: number;
  startTime: string | null;
  breakTime: string | null;
  endTime: string | null;
}
export interface Pessoa { id: string; name: string }

/**
 * A configuracao que a pessoa JA tem, para a folha abrir mostrando o que vale
 * hoje. Sem isso ela abria com os padroes (Domingo, hoje) para quem folga na
 * quinta desde agosto — e quem so ajustasse o horario trocaria a folga sem
 * perceber.
 */
export interface EscalaAtual {
  templateId: string | null;
  offMode: ModoDeFolga;
  weeklyOffDay: number | null;
  sundayOfMonth: number | null;
  /** Rodízio de domingo do 5x2: um domingo de folga (YYYY-MM-DD) e as semanas marcadas. */
  sundayRefDate?: string | null;
  rotationMask?: string | null;
  shiftId: string | null;
  startTime: string | null;
  breakTime: string | null;
  endTime: string | null;
  /** Início do ciclo gravado (YYYY-MM-DD) — o que posiciona um 12x36 ou 4x2. */
  anchorDate: string | null;
  /** Desde quando a vigência atual vale (YYYY-MM-DD). */
  startDate: string | null;
}
export interface UnidadeOpt { id: string; name: string }
export interface Turno { id: string; name: string; startTime: string | null; endTime: string | null }

/** Hoje em ISO, no relógio de quem está usando a tela. */
function hojeISO(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** YYYY-MM-DD → dd/mm/aaaa, sem passar por Date (nada de fuso no meio). */
function dataBR(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

/** O ciclo cadastrado fecha na semana? (é o que decide folga fixa × ciclo corrido) */
function cicloSemanal(t: Pick<TipoDeEscala, 'workDays' | 'offDays'> | null | undefined): boolean {
  return t ? t.workDays + t.offDays === 7 : false;
}

/** 5x2: a escala em que o domingo de folga segue o rodízio. */
const ehCincoPorDois = (t: Pick<TipoDeEscala, 'workDays' | 'offDays'> | null | undefined) => Boolean(t && t.workDays === 5 && t.offDays === 2);
const ehDozePorTrintaESeis = (t: Pick<TipoDeEscala, 'workDays' | 'offDays'>) => t.workDays === 1 && t.offDays === 1;

/**
 * Só 5x2 e 12x36 são oferecidos (Daniel, 28/12/2026: com o fim da 6x1, o
 * funcionário está numa ou na outra). Se o cadastro não tiver nenhum dos dois,
 * a lista inteira volta — melhor do que uma folha sem opção.
 */
export function tiposOferecidos<T extends Pick<TipoDeEscala, 'workDays' | 'offDays'>>(tipos: T[]): T[] {
  /* 5x2 primeiro: é a escala da maioria, e a folha abre nela. */
  const so = [...tipos.filter((t) => ehCincoPorDois(t)), ...tipos.filter((t) => ehDozePorTrintaESeis(t))];
  return so.length > 0 ? so : tipos;
}

const INICIAIS_DOS_DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const SEMANAS_NA_PREVIA = 6;

/**
 * O "quadro da parede": seis semanas a partir da semana em que a escala começa
 * a valer, com as folgas marcadas. É a conferência antes de salvar.
 */
export function CalendarioDeFolgas({ versao, aPartirDe }: { versao: VersaoParaPlanejado; aPartirDe: string }) {
  const [y, m, d] = aPartirDe.split('-').map(Number);
  const inicio = new Date(Date.UTC(y, m - 1, d));
  if (Number.isNaN(inicio.getTime())) return null;
  const domingo = inicio.getTime() - inicio.getUTCDay() * 86_400_000;
  const semanas = Array.from({ length: SEMANAS_NA_PREVIA }, (_, s) =>
    Array.from({ length: 7 }, (_, i) => new Date(domingo + (s * 7 + i) * 86_400_000)));
  return (
    <div className="mt-2" data-testid="calendario-de-folgas">
      <p className="mb-1 text-xs font-semibold text-ink-900">Confira as folgas nas próximas semanas <span className="font-normal text-ink-500">(em destaque = folga)</span></p>
      <div className="grid grid-cols-7 gap-1 text-center">
        {INICIAIS_DOS_DIAS.map((n) => <span key={n} className="text-[11px] font-semibold text-ink-500">{n}</span>)}
        {semanas.flat().map((dia) => {
          const antes = dia.getTime() < inicio.getTime();
          const folga = !antes && folgaNoDia(versao, dia);
          return (
            <span
              key={dia.getTime()}
              data-folga={folga ? 'sim' : 'nao'}
              className={`rounded-md py-1 text-xs ${antes ? 'text-ink-500 opacity-40' : folga ? 'bg-brand font-bold text-on-brand' : 'bg-sunken text-ink-900'}`}
            >
              {String(dia.getUTCDate()).padStart(2, '0')}/{String(dia.getUTCMonth() + 1).padStart(2, '0')}
              <span className="block text-[11px] font-normal">{folga ? 'Folga' : '\u00a0'}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Configuração de escala do colaborador — com dia de folga e vigência.
 *
 * O campo que decide tudo é o **"a partir de quando vale"**: cada gravação abre
 * uma vigência e fecha a anterior na véspera. Sem ele, mudar a folga de alguém
 * reescreveria a grade dos meses já fechados.
 */
export function EmployeeScheduleForm({
  unitId,
  pessoas,
  tipos,
  turnos,
  post,
  busy,
  pessoaFixa,
  atual = null,
  unidades = [],
  rotuloSalvar,
}: {
  /** Texto do botão quando salvar NÃO aplica na hora (ex.: gera o termo para assinatura). */
  rotuloSalvar?: string;
  unitId: string;
  pessoas: Pessoa[];
  tipos: TipoDeEscala[];
  turnos: Turno[];
  post: (p: Record<string, unknown>) => Promise<boolean>;
  busy: boolean;
  /** Aberto DENTRO de um colaborador: o seletor de pessoa sai de cena. */
  pessoaFixa?: Pessoa;
  /** O que ja esta cadastrado — a folha abre com isso preenchido. */
  atual?: EscalaAtual | null;
  /** Unidades da pessoa — só aparece quando ela está em mais de uma. */
  unidades?: UnidadeOpt[];
}) {
  const [collaboratorId, setCollaboratorId] = useState(pessoaFixa?.id ?? '');
  const [unidade, setUnidade] = useState(unitId);
  const oferecidos = useMemo(() => tiposOferecidos(tipos), [tipos]);
  const [templateId, setTemplateId] = useState(() =>
    oferecidos.some((t) => t.id === atual?.templateId) ? (atual?.templateId as string) : oferecidos[0]?.id ?? '');
  /* A folha abre na VIGÊNCIA gravada, não em "hoje": reabrir a escala de
     alguém precisa mostrar o que foi feito. Salvar com a mesma data corrige a
     vigência atual (regra do servidor); para mudar a partir de outro dia, a
     pessoa troca a data — a dica embaixo do campo diz isso. */
  const [startDate, setStartDate] = useState(() => atual?.startDate ?? hojeISO());
  const [modo, setModo] = useState<ModoDeFolga>(atual?.offMode ?? 'FIXED_WEEKLY');
  const [offDay, setOffDay] = useState(String(atual?.weeklyOffDay ?? 0));
  const [domingo, setDomingo] = useState(String(atual?.sundayOfMonth ?? DOMINGO_DO_MES_PADRAO));
  /* O início do ciclo só volta preenchido quando o tipo gravado NÃO fecha na
     semana: no 6x1 a âncora é calculada a partir do dia fixo, e mostrá-la num
     12x36 recém-escolhido afirmaria um início que ninguém informou. */
  const [anchor, setAnchor] = useState(() => {
    const tipoGravado = tipos.find((t) => t.id === atual?.templateId);
    return tipoGravado && !cicloSemanal(tipoGravado) ? atual?.anchorDate ?? '' : '';
  });
  /* RODÍZIO DE DOMINGO (5x2): quantas semanas, quais dias em cada uma e qual é
     o primeiro domingo de folga. Reabre com o que já está gravado. */
  const gravadas = semanasDaMascara(atual?.offMode === 'FIXED_PLUS_SUNDAY_ROTATION' ? atual?.rotationMask : null);
  const [semanasMarcadas, setSemanasMarcadas] = useState<string[]>(() => (gravadas.length ? gravadas : semanasDaMascara(mascaraInicial(2))));
  const [primeiroDomingo, setPrimeiroDomingo] = useState<string>(atual?.sundayRefDate ?? '');
  const [shiftId, setShiftId] = useState(atual?.shiftId ?? '');
  const [entrada, setEntrada] = useState(atual?.startTime ?? '');
  const [pausa, setPausa] = useState(atual?.breakTime ?? '');
  const [saida, setSaida] = useState(atual?.endTime ?? '');
  const [erro, setErro] = useState<string | null>(null);

  const tipo = useMemo(() => tipos.find((t) => t.id === templateId) ?? null, [tipos, templateId]);
  /* Dia fixo de folga só existe em ciclo que fecha na semana. Em ciclo de outro
     tamanho a folga anda sozinha, e mostrar o campo prometeria o que o gerador
     não cumpre. */
  const semanal = cicloSemanal(tipo);
  const rodizio = ehCincoPorDois(tipo);
  const mascara = semanasMarcadas.join('|');
  const domingos = useMemo(() => domingosParaEscolher(startDate || hojeISO(), semanasMarcadas.length), [startDate, semanasMarcadas.length]);
  /* O domingo escolhido continua valendo quando a data de início muda: entre
     os oferecidos, fica o que cai na mesma semana do rodízio. */
  const domingoEscolhido = domingos.includes(primeiroDomingo)
    ? primeiroDomingo
    : (primeiroDomingo && domingoEquivalente(domingos, { sundayRefDate: primeiroDomingo, rotationMask: mascara })) || domingos[0] || '';
  const erroDoRodizio = rodizio ? erroDaMascara(mascara, semanasMarcadas.length) : null;

  function trocarRodizio(n: number) {
    setSemanasMarcadas(semanasDaMascara(mascaraInicial(n)));
  }
  /** Marca ou desmarca um dia. O domingo é da regra: não se mexe nele aqui. */
  function alternarDia(semana: number, dia: number) {
    if (dia === 0) return;
    setSemanasMarcadas((antes) => antes.map((s, i) => {
      if (i !== semana) return s;
      const dias = [...s];
      if (dias[dia] === 'F') { dias[dia] = 'T'; return dias.join(''); }
      const livres = FOLGAS_POR_SEMANA - (s[0] === 'F' ? 1 : 0);
      const marcados = dias.map((c, j) => (j > 0 && c === 'F' ? j : -1)).filter((j) => j > 0);
      /* Semana já completa: o toque TROCA a folga (sai a mais antiga da lista),
         em vez de obrigar a desmarcar antes. */
      if (marcados.length >= livres) dias[marcados[0]] = 'T';
      dias[dia] = 'F';
      return dias.join('');
    }));
  }

  /* A escala como o gerador vai lê-la — alimenta o calendário de conferência. */
  const versaoDaPrevia = useMemo<VersaoParaPlanejado | null>(() => {
    if (!tipo) return null;
    const base = { workDays: tipo.workDays, offDays: tipo.offDays, sundayEveryWeeks: null, sundayOfMonth: null };
    const data = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
    const inicioISO = startDate || hojeISO();
    if (rodizio) {
      if (erroDoRodizio || !domingoEscolhido) return null;
      return { ...base, anchorDate: data(inicioISO), startDate: data(inicioISO), weeklyOffDay: 1, offMode: 'FIXED_PLUS_SUNDAY_ROTATION', sundayRefDate: data(domingoEscolhido), rotationMask: mascara };
    }
    if (!semanal && anchor) return { ...base, anchorDate: data(anchor), startDate: data(inicioISO), weeklyOffDay: null, offMode: 'CYCLE_ONLY' };
    return null;
  }, [tipo, rodizio, semanal, anchor, startDate, erroDoRodizio, domingoEscolhido, mascara]);
  /* A prévia responde na própria folha à dúvida do 12x36 ("ela trabalha nos
     dias ímpares; e quando o mês tem 31 dias?"): a conta é em dias corridos
     desde o início do ciclo, e a lista MOSTRA a troca de ímpar para par na
     virada, em vez de pedir que a pessoa acredite no texto. */
  const previa = useMemo(() => {
    if (!tipo || semanal || !anchor) return [];
    const [y, m, d] = (startDate || hojeISO()).split('-').map(Number);
    const [ay, am, ad] = anchor.split('-').map(Number);
    const inicio = Math.max(Date.UTC(y, m - 1, d), Date.UTC(ay, am - 1, ad));
    return proximosDiasTrabalhados(anchor, tipo.workDays, tipo.offDays, new Date(inicio), 6);
  }, [tipo, semanal, anchor, startDate]);

  async function salvar() {
    setErro(null);
    if (!collaboratorId) { setErro('Selecione o colaborador.'); return; }
    if (!templateId) { setErro('Selecione o tipo de escala.'); return; }
    if (!startDate) { setErro('Informe a partir de quando esta escala vale.'); return; }
    if (!semanal && !anchor) { setErro('Informe o primeiro dia trabalhado do ciclo.'); return; }
    if (rodizio && erroDoRodizio) { setErro(erroDoRodizio); return; }

    const ok = await post({
      action: 'saveEmployeeSchedule',
      collaboratorId, unitId: unidade || unitId, templateId, startDate,
      offMode: rodizio ? 'FIXED_PLUS_SUNDAY_ROTATION' : semanal ? modo : 'CYCLE_ONLY',
      weeklyOffDay: semanal && !rodizio ? Number(offDay) : null,
      rotationMask: rodizio ? mascara : null,
      sundayRefDate: rodizio ? domingoEscolhido : null,
      sundayOfMonth: semanal && !rodizio && modo === 'FIXED_PLUS_SUNDAY' ? Number(domingo) : null,
      anchorDate: semanal ? null : anchor,
      shiftId: shiftId || null,
      startTime: entrada || null, breakTime: pausa || null, endTime: saida || null,
    });
    /* Dentro do colaborador a folha fecha sozinha; no formulário solto, limpa
       para o próximo cadastro. */
    if (ok && !pessoaFixa) { setCollaboratorId(''); setEntrada(''); setPausa(''); setSaida(''); }
  }

  return (
    <div className={pessoaFixa ? 'print:hidden' : 'rounded-lg border bg-surface p-3 print:hidden'}>
      {!pessoaFixa && <h3 className="mb-1 text-sm font-bold text-ink-900">Configuração de escala do colaborador</h3>}
      <p className="mb-3 text-xs text-ink-500">
        O que for gravado vale <b>a partir da data informada</b>. A configuração anterior é fechada na véspera — os meses
        já passados continuam mostrando o que valia neles.
      </p>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {pessoaFixa ? (
          unidades.length > 1 ? (
            <Select
              label="Unidade desta escala" size="sm"
              value={unidade} onValueChange={setUnidade}
              options={unidades.map((u) => ({ value: u.id, label: u.name }))}
            />
          ) : null
        ) : (
          <Select
            label="Colaborador" size="sm" placeholder="Selecione…"
            value={collaboratorId} onValueChange={setCollaboratorId}
            options={pessoas.map((p) => ({ value: p.id, label: p.name }))}
          />
        )}
        <Select
          label="Tipo de escala" size="sm" placeholder="Selecione…"
          value={templateId} onValueChange={setTemplateId}
          options={oferecidos.map((t) => ({ value: t.id, label: t.name }))}
        />
      </div>

      {tipo && (
        <p className="mt-1 text-xs text-ink-500" data-testid="explicacao-do-tipo">
          {rodizio
            ? <>5x2: <b>duas folgas por semana</b> (a semana vai de domingo a sábado). O domingo segue o rodízio; os outros dias você escolhe.</>
            : ehDozePorTrintaESeis(tipo)
              ? <>12x36: trabalha <b>um dia sim, um dia não</b>, contando a partir do primeiro dia trabalhado.</>
              : <>Ciclo: trabalha {tipo.workDays}, folga {tipo.offDays}.</>}
        </p>
      )}

      {/* CONFIGURAÇÃO DE FOLGA — o que faltava. */}
      <div className="mt-3 rounded-md border border-line-strong p-2.5">
        <p className="mb-2 text-sm font-semibold text-ink-900">{rodizio ? 'Folgas do colaborador' : 'Configuração de folga'}</p>

        {rodizio ? (
          <div className="space-y-3" data-testid="rodizio-de-domingo">
            <div>
              <Select
                label="1. Como é o domingo de folga?" size="sm"
                value={String(semanasMarcadas.length)} onValueChange={(v) => trocarRodizio(Number(v))}
                options={RODIZIOS_DE_DOMINGO.map((n) => ({ value: String(n), label: ROTULO_DO_RODIZIO[n] }))}
              />
            </div>
            {semanasMarcadas.length > 1 && (
              <Select
                label="2. Qual é o primeiro domingo de folga?" size="sm"
                value={domingoEscolhido} onValueChange={setPrimeiroDomingo}
                options={domingos.map((d) => ({ value: d, label: `Domingo, ${dataBR(d)}` }))}
              />
            )}
            <div>
              <p className="mb-1 text-xs font-medium text-ink-900">
                {semanasMarcadas.length > 1 ? '3.' : '2.'} Toque nos dias de folga de cada semana ({FOLGAS_POR_SEMANA} por semana)
              </p>
              <div className="space-y-2">
                {semanasMarcadas.map((s, i) => {
                  const folgas = (s.match(/F/g) ?? []).length;
                  const falta = FOLGAS_POR_SEMANA - folgas;
                  return (
                    <div key={i} className="rounded-md bg-sunken p-2" data-testid={`semana-do-rodizio-${i}`}>
                      <div className="mb-1 flex flex-wrap items-center justify-between gap-1">
                        <span className="text-xs font-semibold text-ink-900">{rotuloDaSemanaDoRodizio(i, semanasMarcadas.length)}</span>
                        <span className={`text-xs ${falta > 0 ? 'font-semibold text-danger' : 'text-success'}`}>
                          {falta > 0 ? `falta ${falta} folga${falta > 1 ? 's' : ''}` : 'completa'}
                        </span>
                      </div>
                      <div className="grid grid-cols-7 gap-1">
                        {INICIAIS_DOS_DIAS.map((nome, d) => {
                          const folga = s[d] === 'F';
                          return (
                            <button
                              key={nome} type="button" disabled={d === 0}
                              aria-pressed={folga}
                              aria-label={`${DIAS_DA_SEMANA[d]}: ${folga ? 'folga' : 'trabalha'}`}
                              onClick={() => alternarDia(i, d)}
                              className={`min-h-11 rounded-md border text-xs font-semibold ${folga ? 'border-brand bg-brand text-on-brand' : 'border-line-strong bg-surface text-ink-900'} ${d === 0 ? 'cursor-not-allowed opacity-80' : ''}`}
                            >
                              {nome}
                              <span className="block text-[11px] font-normal">{folga ? 'Folga' : '—'}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="mt-1 text-xs text-ink-500">O domingo já vem marcado pela regra escolhida. Tocar num dia com a semana completa troca a folga.</p>
            </div>
            {versaoDaPrevia && <CalendarioDeFolgas versao={versaoDaPrevia} aPartirDe={startDate || hojeISO()} />}
          </div>
        ) : semanal ? (
          <div className="space-y-2">
            <Select
              label="Como funciona a folga desse colaborador?" size="sm"
              value={modo} onValueChange={(v) => setModo(v as ModoDeFolga)}
              options={(['FIXED_WEEKLY', 'FIXED_PLUS_SUNDAY', 'CYCLE_ONLY'] as ModoDeFolga[]).map((m) => ({ value: m, label: MODO_LABEL[m] }))}
            />
            <p className="text-[11px] text-ink-500">{MODO_EXPLICACAO[modo]}</p>

            {modo !== 'CYCLE_ONLY' && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Select
                  label="Dia fixo de folga" size="sm" value={offDay} onValueChange={setOffDay}
                  options={DIAS_DA_SEMANA.map((nome, i) => ({ value: String(i), label: nome }))}
                />
                {modo === 'FIXED_PLUS_SUNDAY' && (
                  <div>
                    {/* Escolha, não digitação: "qual domingo" tem cinco respostas
                        possíveis, e uma caixa de texto convidava a inventar
                        números que não existem (era o "1 a 52"). */}
                    <Select
                      label="Qual domingo do mês ele folga?" size="sm"
                      value={domingo} onValueChange={setDomingo}
                      options={Array.from({ length: DOMINGOS_NO_MES }, (_, i) => ({
                        value: String(i + 1),
                        label: `${i + 1}º domingo`,
                      }))}
                    />
                    <p className="mt-1 text-[11px] text-ink-500">
                      Folga <b>toda {DIAS_DA_SEMANA[Number(offDay)]?.toLowerCase()}</b> e também no{' '}
                      <b>{domingo}º domingo</b> de cada mês — as duas coisas, não uma no lugar da outra.
                      {Number(domingo) === DOMINGOS_NO_MES && <> Mês sem 5º domingo fica só com as folgas fixas.</>}
                    </p>
                  </div>
                )}
              </div>
            )}

            {modo === 'CYCLE_ONLY' && (
              <p className="text-[11px] text-ink-500">
                Neste modo a folga anda conforme o ciclo, a partir da data de início da vigência.
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-ink-500">
              {tipo && ehDozePorTrintaESeis(tipo)
                ? <>Informe <b>um dia em que o colaborador trabalha</b>. A partir dele o SGO alterna: trabalha, folga, trabalha, folga.</>
                : <>Este ciclo <b>não fecha na semana</b>, então a folga anda de dia da semana sozinha — não há dia fixo a escolher. Informe o <b>primeiro dia trabalhado</b> do ciclo.</>}
            </p>
            <DatePicker label="Início do ciclo (primeiro dia trabalhado)" size="sm" value={anchor || null} onValueChange={(v) => setAnchor(v ?? '')} />
            {tipo && tipo.workDays === 1 && tipo.offDays === 1 && (
              <p className="text-[11px] text-ink-500" data-testid="explicacao-12x36">
                No 12x36 o SGO conta <b>dia sim, dia não a partir do início do ciclo</b> — não pelos dias pares ou
                ímpares do mês. Por isso, num mês de 31 dias, quem trabalhava nos ímpares passa sozinho para os pares
                no mês seguinte (31/10 trabalha, 01/11 folga, 02/11 trabalha).
              </p>
            )}
            {previa.length > 0 && (
              <p className="text-[11px] text-ink-700" data-testid="previa-do-ciclo">
                Próximos dias de trabalho por este início: <b>{previa.map(dataBR).join(' · ')}</b>
              </p>
            )}
            {versaoDaPrevia && <CalendarioDeFolgas versao={versaoDaPrevia} aPartirDe={startDate || hojeISO()} />}
          </div>
        )}

        <div className="mt-2">
          <DatePicker
            label="A partir de quando essa escala começa a valer?" size="sm"
            value={startDate || null} onValueChange={(v) => setStartDate(v ?? '')}
          />
          {atual?.startDate && (
            <p className="mt-1 text-[11px] text-ink-500" data-testid="vigencia-atual">
              Escala atual vigente desde <b>{dataBR(atual.startDate)}</b>. Mantendo essa data, você corrige a escala
              atual; para uma mudança a partir de outro dia, troque a data — a anterior é fechada na véspera.
            </p>
          )}
        </div>
      </div>

      {/* Horários: vazio herda do tipo de escala. */}
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div><Label className="text-xs">Entrada</Label><Input value={entrada} onChange={(e) => setEntrada(e.target.value)} placeholder={tipo?.startTime ?? '14:00'} className="h-9 text-sm" /></div>
        <div><Label className="text-xs">Intervalo</Label><Input value={pausa} onChange={(e) => setPausa(e.target.value)} placeholder={tipo?.breakTime ?? '19:00'} className="h-9 text-sm" /></div>
        <div><Label className="text-xs">Saída</Label><Input value={saida} onChange={(e) => setSaida(e.target.value)} placeholder={tipo?.endTime ?? '22:17'} className="h-9 text-sm" /></div>
        <Select
          label="Turno (opcional)" size="sm" value={shiftId} onValueChange={setShiftId}
          options={[{ value: '', label: 'Sem turno' }, ...turnos.map((t) => ({ value: t.id, label: t.name }))]}
        />
      </div>
      <p className="mt-1 text-[11px] text-ink-500">Horário em branco usa o do tipo de escala.</p>

      {/* A barra de ação GRUDA no fim da folha.
          Dentro do colaborador o formulário rola: o botão ficava abaixo da
          dobra, e quem preenchia tudo não via mais nada para clicar — parecia
          que a tela não gravava. Botão de salvar não pode depender de rolagem. */}
      <div className={pessoaFixa ? 'sticky bottom-0 -mx-4 mt-3 border-t border-line bg-surface px-4 py-3' : 'mt-3'}>
        {erro && <p className="mb-2 text-sm font-medium text-danger">{erro}</p>}
        <Button size="sm" disabled={busy} onClick={salvar}><Save className="h-4 w-4" /> {busy ? 'Salvando…' : rotuloSalvar ?? 'Salvar escala'}</Button>
      </div>
    </div>
  );
}
