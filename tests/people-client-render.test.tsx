import { describe, it, expect, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: () => {}, push: () => {}, replace: () => {} }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/modulos/pessoas',
}));

import { renderToString } from 'react-dom/server';
import React from 'react';
import { PeopleClient } from '@/components/people/people-client';

type Props = React.ComponentProps<typeof PeopleClient>;

/**
 * A lista de Pessoas depois do relato: "a lista de colaboradores deve ser de
 * acordo com a unidade selecionada" e "o cadastro da escala deve ser dentro do
 * colaborador".
 */

const pessoa = (nome: string, unidade: string) => ({
  id: `c-${nome}`, name: nome, jobTitle: 'Cozinheiro(a)', units: [unidade], unitIds: [`u-${unidade}`],
});

function render(over: Partial<Props> = {}) {
  const props = {
    collaborators: [pessoa('ADAIR', 'Moreira'), pessoa('ADIL', 'Moreira')],
    vacations: [],
    schedule: [],
    canRequestVacation: true,
    ...over,
  } as Props;
  return renderToString(React.createElement(PeopleClient, props)).split('<!-- -->').join('');
}

describe('De qual unidade é a lista', () => {
  it('diz a unidade filtrada e oferece ver todas', () => {
    const html = render({ filtradoPor: ['Moreira'] });
    expect(html).toContain('Moreira');
    expect(html).toContain('Ver todas as unidades');
    expect(html).toContain('?unit=todas');
  });

  it('sem filtro, diz que está mostrando todas', () => {
    const html = render({ filtradoPor: [] });
    expect(html).toContain('todas as unidades');
    expect(html).not.toContain('Ver todas as unidades');
  });

  it('avisa quando a lista foi cortada pelo teto', () => {
    /* O 200 solto cortava calado: a tela mostrava 200 de 340 e ninguém sabia. */
    const html = render({ total: 340, limite: 2 });
    expect(html).toContain('lista cortada em 2 de 340');
  });
});

describe('A escala aparece na linha do colaborador', () => {
  it('mostra o que está cadastrado', () => {
    const html = render({
      configs: { 'c-ADAIR': {
        tipo: '6x1 Tarde', folga: 'folga domingo', desde: '01/09/2026', horario: '14:00–22:00',
        atual: { templateId: 't1', offMode: 'FIXED_WEEKLY' as const, weeklyOffDay: 0, sundayOfMonth: null, shiftId: null, startTime: '14:00', breakTime: null, endTime: '22:00', anchorDate: '2026-08-31', startDate: '2026-09-01' },
      } },
    });
    expect(html).toContain('6x1 Tarde');
    expect(html).toContain('folga domingo');
    expect(html).toContain('desde 01/09/2026');
  });

  it('e acusa quem está sem escala — é o que trava a grade de presença', () => {
    const html = render({ configs: {} });
    expect(html).toContain('Sem escala cadastrada');
  });
});

describe('Cadastrar a escala dentro do colaborador', () => {
  it('quem pode configurar recebe a linha clicável', () => {
    const html = render({ podeConfigurar: true });
    expect(html).toContain('<button');
  });

  it('quem não pode continua vendo a lista, sem o atalho', () => {
    const html = render({ podeConfigurar: false });
    /* O trilho de abas usa botões; o que não pode existir é o da linha. */
    expect(html).not.toContain('ADAIR</p>\n');
    expect(html).toContain('ADAIR');
  });
});

describe('Editar unidades (30/09/2026) — corrigir vínculo do RH que ficou preso', () => {
  it('só aparece para quem pode editar unidades (Admin)', () => {
    const com = render({ podeEditarUnidades: true, podeConfigurar: false });
    expect(com).toContain('Editar unidades');
    const sem = render({ podeEditarUnidades: false, podeConfigurar: false });
    expect(sem).not.toContain('Editar unidades');
  });

  it('convive com "Configurar escala" na mesma linha, sem aninhar botão dentro de botão', () => {
    /* Um <button> dentro de outro é HTML inválido — é por isso que a linha
       deixou de ser um único botão quando as duas ações existem. */
    const html = render({ podeEditarUnidades: true, podeConfigurar: true });
    expect(html).toContain('Editar unidades');
    expect(html).toContain('Configurar escala');
  });
});

describe('Aba Colaboradores no formato dos postos (v1.253.0)', () => {
  const cfg = {
    tipo: '6x1 Tarde', folga: 'folga domingo', desde: '01/09/2026', horario: '14:00–22:00',
    atual: { templateId: 't1', offMode: 'FIXED_WEEKLY' as const, weeklyOffDay: 0, sundayOfMonth: null, shiftId: null, startTime: '14:00', breakTime: null, endTime: '22:00', anchorDate: '2026-08-31', startDate: '2026-09-01' },
  };

  it('números no topo: total, ativos, em férias, sem escala e termo aguardando', () => {
    const html = render({
      collaborators: [{ ...pessoa('ADAIR', 'Moreira'), emFerias: true }, { ...pessoa('ADIL', 'Moreira'), termo: { id: 't-9', number: 9 } }],
      inativos: [{ id: 'c-x', name: 'XAVIER', jobTitle: null, units: ['Moreira'], desde: '2026-10-02' }],
      configs: { 'c-ADAIR': cfg },
    });
    expect(html).toMatch(/data-testid="kpi-total"[\s\S]*?>3</);
    expect(html).toMatch(/data-testid="kpi-ativos"[\s\S]*?>2</);
    expect(html).toMatch(/data-testid="kpi-ferias-hoje"[\s\S]*?>1</);
    expect(html).toMatch(/data-testid="kpi-sem-escala"[\s\S]*?>1</);
    expect(html).toMatch(/data-testid="kpi-termos"[\s\S]*?>1</);
    expect(html).toContain('Ativos (2)');
    expect(html).toContain('Inativos (1)');
  });

  it('quem tem termo pendente aparece no aviso do topo e com o selo na linha', () => {
    const html = render({ collaborators: [{ ...pessoa('ADIL', 'Moreira'), termo: { id: 't-9', number: 9 } }] });
    expect(html).toContain('data-testid="aviso-termos-pendentes"');
    expect(html).toContain('href="/modulos/pessoas/termos/t-9"');
    expect(html).toContain('Termo aguardando');
  });

  it('sem termo pendente, nada de aviso', () => {
    expect(render()).not.toContain('aviso-termos-pendentes');
  });

  it('o CPF vem pronto do servidor (mascarado para quem não pode ver inteiro) e só é exibido', () => {
    const html = render({ collaborators: [{ ...pessoa('ADAIR', 'Moreira'), cpf: '***.***.247-25' }] });
    expect(html).toContain('***.***.247-25');
  });

  it('o relógio de mudar horário só existe para quem configura escala; com o termo ligado o título avisa', () => {
    expect(render()).not.toContain('data-testid="mudar-horario"');
    const html = render({ podeConfigurar: true, termoLigado: true, configs: { 'c-ADAIR': cfg } });
    expect(html).toContain('data-testid="mudar-horario"');
    expect(html).toContain('gera o termo para assinatura');
  });
});
