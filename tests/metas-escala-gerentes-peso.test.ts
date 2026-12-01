import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { COMPONENTES_DA_META, CHAVES_DA_META, escalaDeGerentesComoComponente } from '@/lib/metas/vigencia-regras';
import { pontuar, type ComponenteDaMeta, type DescontoDaMeta } from '@/lib/metas/pontuacao';
import { INDICADORES, INDICADORES_EXTRAS } from '@/lib/metas/por-modulo';
import { aplicarIndividuais, individuaisDoGerente, type FatosDaUnidade } from '@/lib/metas/nota-individual';

/**
 * ESCALA DE GERENTES COMO COMPONENTE COM PESO (v1.234.0 — decisão do Daniel,
 * 30/11/2026). Com peso > 0 e status Ativo ela entra na nota pelo peso; senão,
 * vale o desconto de sempre. Os dois nunca somam.
 */
describe('Escala de gerentes: componente com peso', () => {
  it('existe na lista, nasce com peso 0 e tem chave de peso e de status', () => {
    expect(COMPONENTES_DA_META.find((c) => c.key === 'MANAGER_SCHEDULE')).toMatchObject({ pesoPadrao: 0 });
    expect(CHAVES_DA_META.some((c) => c.key === 'MANAGER_SCHEDULE_META_WEIGHT' && c.tipo === 'PESO')).toBe(true);
    expect(CHAVES_DA_META.some((c) => c.key === 'MANAGER_SCHEDULE_META_STATUS' && c.tipo === 'STATUS')).toBe(true);
  });

  it('só vale como componente com peso E status Ativo', () => {
    expect(escalaDeGerentesComoComponente(10, 'ATIVO')).toBe(true);
    expect(escalaDeGerentesComoComponente(0, 'ATIVO')).toBe(false);
    expect(escalaDeGerentesComoComponente(10, 'MONITORAMENTO')).toBe(false);
    expect(escalaDeGerentesComoComponente(10, 'HOMOLOGACAO')).toBe(false);
  });

  it('entra na nota pelo peso: 1 de 2 gerentes com folga = 50% do peso', () => {
    const base: ComponenteDaMeta[] = [{ key: 'TASKS', name: 'Checklists', weight: 90, status: 'ATIVO', done: 9, missed: 1 }];
    const comEscala: ComponenteDaMeta[] = [...base, { key: 'MANAGER_SCHEDULE', name: 'Escala de gerentes', weight: 10, status: 'ATIVO', done: 1, missed: 1 }];
    /* (90×0,9 + 10×0,5) ÷ 100 = 86 */
    expect(pontuar(comEscala, []).scorePct).toBe(86);
    /* O caminho antigo: desconto de 5% por gerente sem folga sobre os 90%. */
    const desconto: DescontoDaMeta[] = [{ name: 'Escala de gerentes', quantidade: 1, pct: 5 }];
    expect(pontuar(base, desconto).scorePct).toBe(85);
    /* Em monitoramento não conta, mesmo com peso. */
    expect(pontuar([...base, { ...comEscala[1], status: 'MONITORAMENTO' }], []).scorePct).toBe(90);
  });

  it('a lista de descontos perde a Escala de gerentes quando o componente conta, e a mede só com peso', () => {
    const fonte = readFileSync('src/lib/metas/componentes.ts', 'utf8');
    expect(fonte).toContain("escalaDeGerentesComoComponente(vig.peso('MANAGER_SCHEDULE'), vig.status('MANAGER_SCHEDULE'))");
    expect(fonte).toContain('...(comoComponente ? [] : [{ name: \'Escala de gerentes\'');
    expect(fonte).toContain("vig.peso('MANAGER_SCHEDULE') > 0 ? import('./escala-gerentes')");
  });

  it('na Configuração da Meta: a linha vira PESO e o desconto antigo segue como linha própria', () => {
    expect(INDICADORES.MANAGER_SCHEDULE).toMatchObject({ entity: 'managerScheduleMeta', tipo: 'PESO' });
    expect(INDICADORES_EXTRAS.MANAGER_SCHEDULE[0]).toMatchObject({ key: 'MANAGER_SCHEDULE_DISCOUNT', indicador: { entity: 'managerLeaveMeta', tipo: 'DESCONTO' } });
    expect(readFileSync('src/app/api/admin/route.ts', 'utf8')).toContain("e === 'managerScheduleMeta' && a === 'setWeight'");
  });

  it('na nota individual cada gerente responde pela PRÓPRIA folga', () => {
    const fatos: FatosDaUnidade = {
      gerentes: [{ userId: 'ana', weekdays: [1, 2, 3, 4, 5], ausencias: [] }, { userId: 'bia', weekdays: [1, 2, 3, 4, 5], ausencias: [] }],
      porDia: {},
      porPessoa: { MANAGER_SCHEDULE: { ana: { done: 1, missed: 0 }, bia: { done: 0, missed: 1 } } },
    };
    const comps: ComponenteDaMeta[] = [{ key: 'MANAGER_SCHEDULE', name: 'Escala de gerentes', weight: 10, status: 'ATIVO', done: 1, missed: 1 }];
    expect(pontuar(aplicarIndividuais(comps, individuaisDoGerente(fatos, 'ana')!), []).scorePct).toBe(100);
    expect(pontuar(aplicarIndividuais(comps, individuaisDoGerente(fatos, 'bia')!), []).scorePct).toBe(0);
  });
});
