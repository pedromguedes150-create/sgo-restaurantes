'use client';

import { useMemo, useState } from 'react';
import { Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/ds/select';
import { DatePicker } from '@/components/ui/ds/date-picker';
import { DIAS_DA_SEMANA, MODO_LABEL, MODO_EXPLICACAO, DOMINGO_DO_MES_PADRAO, DOMINGOS_NO_MES, type ModoDeFolga } from '@/lib/schedule/vigencia';
import { proximosDiasTrabalhados } from '@/lib/schedule/planned';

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
  const [templateId, setTemplateId] = useState(atual?.templateId ?? tipos[0]?.id ?? '');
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
    if (!semanal && !anchor) { setErro('Este ciclo não fecha na semana — informe o dia de início do ciclo.'); return; }

    const ok = await post({
      action: 'saveEmployeeSchedule',
      collaboratorId, unitId: unidade || unitId, templateId, startDate,
      offMode: semanal ? modo : 'CYCLE_ONLY',
      weeklyOffDay: semanal ? Number(offDay) : null,
      sundayOfMonth: semanal && modo === 'FIXED_PLUS_SUNDAY' ? Number(domingo) : null,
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
          options={tipos.map((t) => ({ value: t.id, label: t.name, hint: `${t.workDays}x${t.offDays}` }))}
        />
      </div>

      {tipo && (
        <p className="mt-1 text-[11px] text-ink-500">
          Ciclo: trabalha {tipo.workDays}, folga {tipo.offDays} · {tipo.workDays + tipo.offDays} dia(s)
          {semanal ? ' · fecha na semana' : ' · não fecha na semana'}
        </p>
      )}

      {/* CONFIGURAÇÃO DE FOLGA — o que faltava. */}
      <div className="mt-3 rounded-md border border-line-strong p-2.5">
        <p className="mb-2 text-sm font-semibold text-ink-900">Configuração de folga</p>

        {semanal ? (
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
            <p className="text-[11px] text-ink-500">
              Este ciclo <b>não fecha na semana</b>, então a folga anda de dia da semana sozinha — não há dia fixo a
              escolher. Informe o <b>primeiro dia trabalhado</b> do ciclo.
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
