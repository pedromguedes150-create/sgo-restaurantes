import { describe, it, expect, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { readFileSync } from 'node:fs';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => undefined }) }));

import {
  INICIO_MINIMO, COMPONENTES_DISPENSAVEIS, definirDispensas, dispensadosNoMes, lerDispensas, mesesDaDispensa, naoSeAplica,
} from '@/lib/metas/nao-se-aplica-regras';
import { pontuar, type ComponenteDaMeta } from '@/lib/metas/pontuacao';
import { NaoSeAplicaConfig } from '@/components/metas/nao-se-aplica-config';

/* A lanchonete de Igarapé (07/12/2026): faz checklists, desperdício e comunicados; não tem comandas nem cofre. */
const c = (key: string, weight: number, done: number, missed: number): ComponenteDaMeta => ({ key, name: key, weight, status: 'ATIVO', done, missed });
const IGARAPE = [c('TASKS', 50, 100, 0), c('WASTE', 10, 30, 0), c('COMMANDS', 10, 0, 30), c('COMMUNICATION', 10, 5, 0), c('SCHEDULE', 5, 30, 0), c('CASH', 5, 0, 30)];

describe('Meta: componente que não se aplica à unidade', () => {
  it('sem a dispensa a unidade perfeita para em 83%; com ela chega a 100% — o peso se reparte', () => {
    expect(pontuar(IGARAPE, []).scorePct).toBe(83);
    const mapa = definirDispensas({}, 'igarape', ['COMMANDS', 'CASH'], '2026-11');
    const fora = new Set(dispensadosNoMes(mapa, 'igarape', '2026-11'));
    const medidos = IGARAPE.filter((x) => !fora.has(x.key));
    expect(medidos.reduce((n, x) => n + x.weight, 0)).toBe(75);
    expect(pontuar(medidos, []).scorePct).toBe(100);
  });

  it('não é nota de graça: quem deixa de fazer o que se aplica continua perdendo', () => {
    const relaxada = [c('TASKS', 50, 50, 50), c('WASTE', 10, 15, 15), c('COMMUNICATION', 10, 5, 0), c('SCHEDULE', 5, 30, 0)];
    expect(pontuar(relaxada, []).scorePct).toBe(60);
  });

  it('vale só a partir do mês marcado e nunca antes de novembro/2026', () => {
    const mapa = definirDispensas({}, 'u1', ['CASH'], '2026-12');
    expect(naoSeAplica(mapa, 'u1', 'CASH', '2026-11')).toBe(false);
    expect(naoSeAplica(mapa, 'u1', 'CASH', '2026-12')).toBe(true);
    expect(naoSeAplica(mapa, 'u1', 'CASH', '2027-03')).toBe(true);
    expect(naoSeAplica(mapa, 'outra', 'CASH', '2026-12')).toBe(false);
    expect(definirDispensas({}, 'u1', ['CASH'], '2026-06').u1.CASH).toBe(INICIO_MINIMO);
    expect(mesesDaDispensa('2027-01')).toEqual(['2026-11', '2026-12', '2027-01']);
  });

  it('regravar a lista mantém o mês de quem já estava, tira quem saiu e não aceita Checklists', () => {
    const um = definirDispensas({}, 'u1', ['COMMANDS', 'CASH'], '2026-11');
    const dois = definirDispensas(um, 'u1', ['CASH', 'TASKS', 'WASTE', 'inventado'], '2026-12');
    expect(dois.u1).toEqual({ CASH: '2026-11', WASTE: '2026-12' });
    expect(definirDispensas(dois, 'u1', [], '2026-12').u1).toBeUndefined();
    expect(COMPONENTES_DISPENSAVEIS.some((x) => x.key === 'TASKS')).toBe(false);
  });

  it('o que estiver gravado errado é descartado, não derruba a conta', () => {
    expect(lerDispensas(null)).toEqual({});
    expect(lerDispensas('xx')).toEqual({});
    expect(lerDispensas(JSON.stringify({ u1: { CASH: '2026-11', TASKS: '2026-11', WASTE: 'ontem' }, u2: 'x', u3: {} }))).toEqual({ u1: { CASH: '2026-11' } });
  });

  it('a conta da meta tira os dispensados e a rota só grava com perfil, mês e motivo', () => {
    const comp = readFileSync('src/lib/metas/componentes.ts', 'utf8');
    expect(comp).toContain('dispensadosDaUnidade(unitId, yearMonth)');
    expect(comp).toContain('todos.filter((c) => !dispensados.has(c.key))');
    const lib = readFileSync('src/lib/metas/nao-se-aplica.ts', 'utf8');
    expect(lib).toContain(`user.role !== 'ADMIN'`);
    expect(lib).toContain('MOTIVO_MIN_DISPENSA');
    expect(lib).toContain(`action: 'META_NOT_APPLICABLE_SET'`);
    expect(readFileSync('src/lib/permissions/guarda-rota-api.ts', 'utf8')).toContain(`'/api/metas/nao-se-aplica': { modulo: 'METAS', exigir: 'editar' }`);
  });

  it('desperdício: de novembro em diante o dia com Salgados também conta, na unidade e na nota individual', () => {
    const cfg = readFileSync('src/lib/metas/config.ts', 'utf8');
    expect(cfg).toContain('prisma.wasteSnackLaunch.findMany');
    expect(cfg).toContain(`if (yearMonth < '2026-11')`);
    expect(readFileSync('src/lib/metas/nota-individual-dados.ts', 'utf8')).toContain('prisma.wasteSnackLaunch.findMany');
  });

  it('a tela lista o que cada unidade tem dispensado e só o Admin vê o formulário', () => {
    const props = {
      unidades: [{ id: 'u1', name: 'Igarapé' }], mesAtual: '2026-12',
      componentes: [{ key: 'COMMANDS', name: 'Comandas diárias (cobertura)', peso: 10 }, { key: 'CASH', name: 'Gestão de Troco', peso: 5 }],
      dispensas: [{ unitId: 'u1', unitName: 'Igarapé', itens: [{ key: 'CASH', name: 'Gestão de Troco', desde: '2026-11' }] }],
    };
    const admin = renderToString(<NaoSeAplicaConfig {...props} canEdit />).replace(/<!-- -->/g, '');
    expect(admin).toContain('Gestão de Troco (desde nov/2026)');
    expect(admin).toContain('data-testid="salvar-dispensa"');
    const leitor = renderToString(<NaoSeAplicaConfig {...props} canEdit={false} />);
    expect(leitor).toContain('data-testid="lista-de-dispensas"');
    expect(leitor).not.toContain('data-testid="salvar-dispensa"');
    expect(renderToString(<NaoSeAplicaConfig {...props} dispensas={[]} canEdit={false} />)).toContain('data-testid="sem-dispensas"');
  });
});
