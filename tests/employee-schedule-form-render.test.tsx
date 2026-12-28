import { describe, it, expect, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: () => {}, push: () => {}, replace: () => {} }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/modulos/pessoas',
}));

import { renderToString } from 'react-dom/server';
import React from 'react';
import { EmployeeScheduleForm } from '@/components/schedule/employee-schedule-form';

type Props = React.ComponentProps<typeof EmployeeScheduleForm>;

/**
 * A folha de escala aberta DENTRO do colaborador.
 *
 * Relato: "não está gravando". A rota grava (há teste chamando-a com o corpo
 * exato da folha), então o que sobrava era a tela: o botão "Salvar escala"
 * ficava no fim de um formulário que ROLA dentro da folha — quem preenchia
 * tudo não via mais nada para clicar. E a folha abria com os padrões (Domingo,
 * hoje) mesmo para quem já tinha escala cadastrada, o que fazia qualquer
 * gravação trocar a folga da pessoa sem ela pedir.
 */

const tipos = [
  { id: 't-6x1', name: '6x1', workDays: 6, offDays: 1, startTime: '14:00', breakTime: '19:00', endTime: '22:17' },
  { id: 't-5x2', name: '5x2', workDays: 5, offDays: 2, startTime: '07:00', breakTime: '11:00', endTime: '15:20' },
  { id: 't-12x36', name: '12x36', workDays: 1, offDays: 1, startTime: null, breakTime: null, endTime: null },
];

function render(over: Partial<Props> = {}) {
  const props = {
    unitId: 'u1',
    pessoas: [{ id: 'c1', name: 'ALESSANDRA CRUZ DA SILVA' }],
    tipos,
    turnos: [],
    busy: false,
    post: async () => true,
    ...over,
  } as Props;
  return renderToString(React.createElement(EmployeeScheduleForm, props)).split('<!-- -->').join('');
}

describe('O botão de salvar não pode depender de rolagem', () => {
  it('dentro do colaborador, a barra de ação fica grudada no fim da folha', () => {
    const html = render({ pessoaFixa: { id: 'c1', name: 'ALESSANDRA' } });
    expect(html).toContain('sticky bottom-0');
    expect(html).toContain('Salvar escala');
  });

  it('no formulário solto da tela de Escala, nada muda', () => {
    const html = render();
    expect(html).not.toContain('sticky bottom-0');
    expect(html).toContain('Salvar escala');
  });
});

describe('A folha abre com o que já está cadastrado', () => {
  const atual = {
    templateId: 't-6x1',
    offMode: 'FIXED_WEEKLY' as const,
    weeklyOffDay: 4, // quinta
    sundayOfMonth: 3,
    shiftId: null,
    startTime: '14:00',
    breakTime: '19:00',
    endTime: '22:17',
    anchorDate: '2026-08-02',
    startDate: '2026-08-03',
  };

  it('quem ainda está no 6x1 abre no 5x2, com os horários que já tinha (v1.257.0)', () => {
    /* Só 5x2 e 12x36 são oferecidos: a folha de quem vem do 6x1 abre no 5x2
       para o gerente marcar as folgas, sem perder o horário gravado. */
    const html = render({ pessoaFixa: { id: 'c1', name: 'ALESSANDRA' }, atual });
    expect(html).toContain('data-testid="rodizio-de-domingo"');
    expect(html).toContain('14:00');
    expect(html).toContain('22:17');
  });

  it('sem nada cadastrado, abre no 5x2 com o domingo da regra já marcado', () => {
    const html = render({ pessoaFixa: { id: 'c1', name: 'ALESSANDRA' }, atual: null });
    expect(html).toContain('Um domingo sim, um não');
    expect(html).toContain('Semana em que FOLGA o domingo');
    expect(html).toContain('Semana em que TRABALHA o domingo');
    expect(html).toContain('falta 1 folga');
    expect(html).toContain('falta 2 folgas');
    /* Sem as folgas marcadas não há o que conferir. */
    expect(html).not.toContain('data-testid="calendario-de-folgas"');
  });
});

describe('5x2 com domingo em rodízio (v1.257.0)', () => {
  const emily = {
    templateId: 't-5x2', offMode: 'FIXED_PLUS_SUNDAY_ROTATION' as const, weeklyOffDay: 3, sundayOfMonth: null,
    sundayRefDate: '2026-12-20', rotationMask: 'FTTFTTT|TTTFTTF', shiftId: null,
    startTime: '07:00', breakTime: '11:00', endTime: '15:20', anchorDate: '2026-12-14', startDate: '2026-12-16',
  };

  it('reabre com as folgas que o gerente marcou e o calendário de conferência', () => {
    const html = render({ pessoaFixa: { id: 'c1', name: 'EMILY' }, atual: emily });
    expect(html).toContain('aria-label="Quarta: folga"');
    expect(html).toContain('aria-label="Sábado: folga"');
    expect(html).not.toContain('falta ');
    expect(html).toContain('data-testid="calendario-de-folgas"');
    /* 16/12 quarta, 19/12 sábado, 20/12 domingo, 23/12 quarta — o quadro da parede. */
    for (const d of ['16/12', '19/12', '20/12', '23/12']) expect(html).toMatch(new RegExp(`data-folga="sim"[^>]*>${d}`));
    expect(html).toMatch(/data-folga="nao"[^>]*>26\/12/);
  });

  it('o domingo é da regra: o botão dele vem travado', () => {
    const html = render({ pessoaFixa: { id: 'c1', name: 'EMILY' }, atual: emily });
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*aria-label="Domingo: folga"|<button[^>]*aria-label="Domingo: folga"[^>]*disabled=""/);
  });

  it('só 5x2 e 12x36 entram na lista de tipos', async () => {
    const { tiposOferecidos } = await import('@/components/schedule/employee-schedule-form');
    expect(tiposOferecidos(tipos).map((t) => t.name)).toEqual(['5x2', '12x36']);
    /* Cadastro sem nenhum dos dois: a lista inteira volta. */
    expect(tiposOferecidos([tipos[0]]).map((t) => t.name)).toEqual(['6x1']);
  });
});

describe('Reabrir a escala mostra o que foi gravado (v1.178.2)', () => {
  /* Print do Pedro (26/10/2026): BRENDA é 12x36 com início do ciclo em
     01/10, mas ao reabrir a folha o "Início do ciclo" vinha vazio e "a partir
     de quando" vinha em hoje — como se nada tivesse sido gravado. */
  const brenda = {
    templateId: 't-12x36',
    offMode: 'CYCLE_ONLY' as const,
    weeklyOffDay: null,
    sundayOfMonth: null,
    shiftId: null,
    startTime: '14:00',
    breakTime: '19:00',
    endTime: '22:17',
    anchorDate: '2026-10-01',
    startDate: '2026-09-30',
  };

  it('12x36: o início do ciclo e a vigência voltam preenchidos', () => {
    const html = render({ pessoaFixa: { id: 'c1', name: 'BRENDA' }, atual: brenda });
    expect(html).toContain('01/10/2026');
    expect(html).toContain('30/09/2026');
    expect(html).toContain('vigente desde');
  });

  it('12x36: explica que a conta é em dias corridos e mostra a virada ímpar → par', () => {
    const html = render({ pessoaFixa: { id: 'c1', name: 'BRENDA' }, atual: brenda });
    expect(html).toContain('data-testid="explicacao-12x36"');
    expect(html).toContain('não pelos dias pares ou');
    /* A prévia parte do maior entre a vigência e o início do ciclo (01/10):
       1, 3, 5, 7, 9, 11 de outubro — os ímpares, como a Brenda trabalha. */
    expect(html).toContain('01/10/2026 · 03/10/2026 · 05/10/2026 · 07/10/2026 · 09/10/2026 · 11/10/2026');
  });

  it('6x1: o início do ciclo NÃO é reaproveitado (a âncora ali é calculada do dia fixo)', () => {
    const html = render({ pessoaFixa: { id: 'c1', name: 'ALESSANDRA' }, atual: { ...brenda, templateId: 't-6x1', offMode: 'FIXED_WEEKLY', weeklyOffDay: 4 } });
    expect(html).not.toContain('data-testid="previa-do-ciclo"');
    expect(html).toContain('30/09/2026'); // a vigência continua
  });

  it('sem escala gravada, nada de "vigente desde"', () => {
    const html = render({ pessoaFixa: { id: 'c1', name: 'ALESSANDRA' }, atual: null });
    expect(html).not.toContain('vigente desde');
  });
});
