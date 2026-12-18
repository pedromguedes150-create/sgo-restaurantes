import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { metaDaUnidade, metaDaUnidadeDoUsuario } from '@/lib/metas/meta-por-usuario';
import { aplicarAjustes, escreverAjustes, lerAjustes, lerBase, lerRecolhidos, lerValorCheio, montarApuracao, recortarApuracao, type GerenteBruto } from '@/lib/metas/apuracao';
import type { ComponenteDaMeta } from '@/lib/metas/pontuacao';
import { ApuracaoExecutiva } from '@/components/metas/apuracao-executiva';

/**
 * APURAÇÃO DA BONIFICAÇÃO (v1.238.0 — pedido do Daniel, 02/12/2026): a nota da
 * unidade e a nota individual do gerente lado a lado, num relatório executivo.
 */
const comps = (tasks: number, waste: number): ComponenteDaMeta[] => [
  { key: 'WASTE', name: 'Desperdício diário (cobertura)', weight: 30, done: waste, missed: 30 - waste, status: 'ATIVO' },
  { key: 'TASKS', name: 'Checklists do dia', weight: 20, done: tasks, missed: 100 - tasks, status: 'ATIVO' },
];
const centro = metaDaUnidade('u1', 'Centro', comps(90, 15), []);                       // (30×50% + 20×90%) ÷ 50 = 66
const orla = metaDaUnidade('u2', 'Orla', comps(100, 30), []);                          // 100
/* Ana cuida de Centro e fez a parte dela (individual 90); Bia, da mesma unidade, não (individual 40). Caio cuida das duas. */
const individual = (unitId: string, nome: string, tasks: number, waste: number) => {
  const m = metaDaUnidade(unitId, nome, comps(tasks, waste), []);
  return { ...m, componentes: m.componentes.map((c) => ({ ...c, individual: { done: c.done, missed: c.resolved - c.done, scorePct: c.scorePct, diasDePlantao: 20, pctNosDias: c.scorePct, participacaoPct: 100, fatorPct: 100, fatiaDosGerentesPct: 100 } })) };
};
const brutos: GerenteBruto[] = [
  { userId: 'ana', name: 'Ana', roleLabel: 'Gerente', unitId: 'u1', herdada: metaDaUnidadeDoUsuario(centro, 'ana'), individual: individual('u1', 'Centro', 100, 25) },
  { userId: 'bia', name: 'Bia', roleLabel: 'Gerente', unitId: 'u1', herdada: metaDaUnidadeDoUsuario(centro, 'bia'), individual: individual('u1', 'Centro', 70, 6) },
  { userId: 'caio', name: 'Caio', roleLabel: 'Coordenador', unitId: 'u1', herdada: metaDaUnidadeDoUsuario(centro, 'caio'), individual: individual('u1', 'Centro', 90, 15) },
  { userId: 'caio', name: 'Caio', roleLabel: 'Coordenador', unitId: 'u2', herdada: metaDaUnidadeDoUsuario(orla, 'caio'), individual: individual('u2', 'Orla', 100, 30) },
];

describe('Apuração da bonificação', () => {
  const a = montarApuracao([centro, orla], brutos, { base: 'INDIVIDUAL', modo: 'OFICIAL', valorCheio: 1000 });

  it('a nota da unidade não muda; a do gerente é a dele — o erro de um não desconta do outro', () => {
    const c = a.unidades.find((u) => u.unitId === 'u1')!;
    expect(c.pontos).toMatchObject({ possiveis: 50, obtidos: 33, notaPct: 66 });
    const ana = a.gerentes.find((g) => g.userId === 'ana')!;
    const bia = a.gerentes.find((g) => g.userId === 'bia')!;
    expect(ana).toMatchObject({ notaUnidadePct: 66, notaIndividualPct: 90, notaPct: 90, diferenca: 24, bonus: 900 });
    expect(bia).toMatchObject({ notaUnidadePct: 66, notaIndividualPct: 40, notaPct: 40, diferenca: -26, bonus: 400 });
  });

  it('quem cuida de duas unidades recebe a média, e aparece uma vez na bonificação', () => {
    const caio = a.gerentes.filter((g) => g.userId === 'caio');
    expect(caio).toHaveLength(1);
    expect(caio[0]).toMatchObject({ notaUnidadePct: 83, notaPct: 83, bonus: 830 });
    expect(caio[0].unidades.map((u) => u.unitName)).toEqual(['Orla', 'Centro']);
  });

  it('o resumo soma pontos, conta quem bateu a meta e fecha o valor da bonificação', () => {
    expect(a.resumo).toMatchObject({ unidades: 2, gerentes: 3, notaMediaUnidades: 83, notaMediaGerentes: 71, gerentesNaMeta: 2, unidadesNaMeta: 1, bonusTotal: 2130, bonusCheio: 3000 });
    expect(a.resumo.pontos).toMatchObject({ possiveis: 100, obtidos: 83, perdidos: 17 });
    expect(a.resumo.componentes[0]).toMatchObject({ key: 'WASTE', mediaPct: 75 });
    expect(a.gerentes.map((g) => g.name)).toEqual(['Ana', 'Caio', 'Bia']);
  });

  it('pela nota da unidade, todos da mesma unidade ficam com a mesma nota', () => {
    const u = montarApuracao([centro, orla], brutos, { base: 'UNIDADE', modo: 'SIMULACAO' });
    expect(u.gerentes.find((g) => g.userId === 'ana')!.notaPct).toBe(66);
    expect(u.gerentes.find((g) => g.userId === 'bia')!.notaPct).toBe(66);
    expect(u.resumo.bonusTotal).toBeNull();
  });

  it('mês sem nota individual: a base é sempre a unidade', () => {
    const s = montarApuracao([centro], brutos.slice(0, 2).map((g) => ({ ...g, individual: null })), { base: 'INDIVIDUAL', modo: 'DESLIGADA' });
    expect(s).toMatchObject({ base: 'UNIDADE', temIndividual: false });
    expect(s.gerentes[0]).toMatchObject({ notaIndividualPct: null, diferenca: null, notaPct: 66 });
    expect(lerBase('individual', false)).toBe('UNIDADE');
    expect(lerBase(undefined, true)).toBe('INDIVIDUAL');
    expect(lerBase('unidade', true)).toBe('UNIDADE');
  });

  it('o valor da bonificação aceita vírgula e recusa lixo', () => {
    expect(lerValorCheio('1.000,50')).toBe(1000.5);
    expect(lerValorCheio('800')).toBe(800);
    expect(lerValorCheio('R$ 1.200')).toBe(1200); // ponto + três dígitos é milhar
    expect(lerValorCheio('1000.5')).toBe(1000.5);
    for (const v of ['', 'abc', '-5', '0', undefined]) expect(lerValorCheio(v)).toBeNull();
  });

  it('o relatório mostra capa, leitura, bonificação por gerente e um cartão por unidade', () => {
    const html = renderToString(<ApuracaoExecutiva a={a} mesLabel="Novembro/2026" />).split('<!-- -->').join('');
    for (const id of ['capa-da-apuracao', 'leitura-da-apuracao', 'componentes-da-rede', 'bonificacao-por-gerente', 'como-ler']) expect(html).toContain(`data-testid="${id}"`);
    expect(html.match(/data-testid="gerente-apurado"/g)).toHaveLength(3);
    expect(html.match(/data-testid="unidade-apurada"/g)).toHaveLength(2);
    expect(html).toContain('Novembro/2026');
    expect(html).toContain('Bonificação apurada');
    expect(html).toMatch(/R\$\s?900,00/);
    expect(html).toContain('▲ 24 p.p.');
    expect(html).toContain('▼ 26 p.p.');
  });

  it('a aba existe só para quem vê a rede, lê o escopo no servidor e não grava nada', () => {
    const pagina = readFileSync('src/app/(app)/modulos/metas/page.tsx', 'utf8');
    expect(pagina).toContain("isAdminView && searchParams.aba === 'apuracao'");
    expect(pagina).toContain('data-testid="pdf-da-apuracao"');
    const dados = readFileSync('src/lib/metas/apuracao-dados.ts', 'utf8');
    expect(dados).toContain("unitScopeWhere(user, 'id')");
    expect(dados).toContain('role: { in: PERFIS_DA_BONIFICACAO }');
    expect(dados).not.toMatch(/\.(create|update|upsert|delete)(Many)?\(/);
    /* As tabelas largas do Uso do SGO ficam recolhidas. */
    const uso = readFileSync('src/components/metas/uso-do-sgo.tsx', 'utf8');
    for (const id of ['recolhe-unidades', 'recolhe-meta-por-usuario', 'recolhe-usuarios']) expect(uso).toContain(`data-testid="${id}"`);
  });
});

/** v1.241.0 — pedido do Daniel (04/12/2026): recolher unidades e gerentes que não serão validados. */
describe('Apuração: recolher unidades e gerentes', () => {
  it('unidade recolhida sai com os gerentes dela; quem cuida de outra segue pela outra', () => {
    const r = recortarApuracao([centro, orla], brutos, { unidades: ['u1'], gerentes: [] });
    expect(r.metas.map((m) => m.unitId)).toEqual(['u2']);
    expect(r.brutos.map((g) => `${g.userId}@${g.unitId}`)).toEqual(['caio@u2']);
    expect(r.fora.unidades).toEqual([{ id: 'u1', name: 'Centro' }]);
    const a = montarApuracao(r.metas, r.brutos, { base: 'INDIVIDUAL', modo: 'OFICIAL', valorCheio: 1000 });
    expect(a.unidades.map((u) => u.unitName)).toEqual(['Orla']);
    expect(a.gerentes.map((g) => g.name)).toEqual(['Caio']);
    expect(a.resumo.bonusCheio).toBe(1000);
  });

  it('gerente recolhido sai de todas as unidades e do total da bonificação', () => {
    const todos = montarApuracao([centro, orla], brutos, { base: 'INDIVIDUAL', modo: 'OFICIAL', valorCheio: 1000 });
    const r = recortarApuracao([centro, orla], brutos, { unidades: [], gerentes: ['caio'] });
    const a = montarApuracao(r.metas, r.brutos, { base: 'INDIVIDUAL', modo: 'OFICIAL', valorCheio: 1000 });
    expect(a.gerentes.map((g) => g.name).sort()).toEqual(['Ana', 'Bia']);
    expect(a.unidades).toHaveLength(2);
    expect(a.unidades.flatMap((u) => u.gerentes.map((g) => g.name))).not.toContain('Caio');
    expect(a.resumo.bonusCheio).toBe(2000);
    expect(todos.resumo.bonusCheio).toBe(3000);
  });

  it('os seletores oferecem todos, mesmo os recolhidos; id desconhecido é ignorado', () => {
    const r = recortarApuracao([centro, orla], brutos, { unidades: ['u1', 'nao-existe'], gerentes: ['ana', 'fulano'] });
    expect(r.opcoes.unidades.map((u) => u.id)).toEqual(['u1', 'u2']);
    expect(r.opcoes.gerentes.map((g) => g.id)).toEqual(['ana', 'bia', 'caio']);
    expect(r.opcoes.gerentes.find((g) => g.id === 'caio')!.unidades).toEqual(['Centro', 'Orla']);
    expect(r.fora.unidades.map((u) => u.id)).toEqual(['u1']);
    expect(r.fora.gerentes.map((g) => g.id)).toEqual(['ana']);
  });

  it('lê os ids da URL sem vazios, repetidos nem lixo', () => {
    expect(lerRecolhidos('a1,b2,,a1, c3 ')).toEqual(['a1', 'b2', 'c3']);
    expect(lerRecolhidos(undefined)).toEqual([]);
    expect(lerRecolhidos('<script>,ok')).toEqual(['ok']);
  });

  it('a página passa os recolhidos adiante e o PDF e o cálculo do valor os mantêm', () => {
    const pagina = readFileSync('src/app/(app)/modulos/metas/page.tsx', 'utf8');
    expect(pagina).toContain('foraUnidades: lerRecolhidos(searchParams.foraU)');
    expect(pagina).toContain('name="foraU"');
    expect(pagina).toContain('data-testid="fora-da-apuracao"');
    expect(readFileSync('src/lib/metas/apuracao-dados.ts', 'utf8')).toContain('recortarApuracao(');
  });
});

/** v1.241.0 — pedido do Daniel (04/12/2026): mudar o valor de um gerente sem perder a proposta do sistema. */
describe('Apuração: ajuste manual do valor', () => {
  const a = montarApuracao([centro, orla], brutos, { base: 'INDIVIDUAL', modo: 'OFICIAL', valorCheio: 1000 });
  const ana = a.gerentes.find((g) => g.userId === 'ana')!;

  it('troca só o valor final daquele gerente; a nota fica e o total é refeito', () => {
    const b = aplicarAjustes(a, new Map([['ana', 500]]));
    const anaB = b.gerentes.find((g) => g.userId === 'ana')!;
    expect(anaB.bonus).toBe(500);
    expect(anaB.bonusCalculado).toBe(ana.bonus);
    expect(anaB.ajustado).toBe(true);
    expect(anaB.notaPct).toBe(ana.notaPct);
    expect(b.resumo.ajustes).toBe(1);
    expect(b.resumo.bonusTotal).toBe(Math.round((a.resumo.bonusTotal! - ana.bonus! + 500) * 100) / 100);
    expect(b.gerentes.find((g) => g.userId === 'bia')!.ajustado).toBeUndefined();
    const html = renderToString(<ApuracaoExecutiva a={b} mesLabel="Dezembro/2026" />).split('<!-- -->').join('');
    expect(html).toContain('data-testid="bonus-ajustado"');
    expect(html).toContain('1 ajustado(s) à mão');
  });

  it('ajuste igual ao calculado, de gerente desconhecido ou sem valor cheio não muda nada', () => {
    expect(aplicarAjustes(a, new Map([['ana', ana.bonus!], ['fulano', 10]]))).toBe(a);
    const sem = montarApuracao([centro, orla], brutos, { base: 'INDIVIDUAL', modo: 'OFICIAL' });
    expect(aplicarAjustes(sem, new Map([['ana', 500]]))).toBe(sem);
  });

  it('zero é um ajuste válido (o gerente não recebe)', () => {
    const b = aplicarAjustes(a, new Map([['bia', 0]]));
    expect(b.gerentes.find((g) => g.userId === 'bia')!.bonus).toBe(0);
  });

  it('lê e escreve os ajustes da URL, ignorando lixo', () => {
    const m = lerAjustes('ana:500;bia:412.5;x:abc;:9;caio:-3;<b>:1');
    expect([...m.entries()]).toEqual([['ana', 500], ['bia', 412.5]]);
    expect(escreverAjustes(m)).toBe('ana:500;bia:412.5');
    expect(lerAjustes(undefined).size).toBe(0);
  });

  it('a página aplica os ajustes e os carrega no PDF e no cálculo', () => {
    const pagina = readFileSync('src/app/(app)/modulos/metas/page.tsx', 'utf8');
    expect(pagina).toContain('aplicarAjustes(calculada, lerAjustes(searchParams.aj))');
    expect(pagina).toContain('name="aj"');
    expect(pagina).toContain('data-testid="valores-ajustados"');
  });
});
