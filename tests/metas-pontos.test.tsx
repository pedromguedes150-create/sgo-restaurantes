import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { metaDaUnidade, metaDaUnidadeDoUsuario } from '@/lib/metas/meta-por-usuario';
import { contaPorExtenso, pontosDaNota, somarPontos } from '@/lib/metas/pontos';
import { comporMeta } from '@/lib/metas/graficos';
import type { ComponenteDaMeta, DescontoDaMeta } from '@/lib/metas/pontuacao';
import { ResumoDePontos, PontosPorUnidade, DesempenhoDosGerentes } from '@/components/metas/pontos-da-meta';

/**
 * PONTOS DA META (v1.236.0 — pedido do Daniel, 02/12/2026): soma de pontos
 * obtidos e perdidos, por unidade e por gerente. O caso de teste é o print de
 * Moreira (novembro): 52,7 de 90 pontos, 59%, −10 da Escala de gerentes = 49%.
 */
const moreira: ComponenteDaMeta[] = [
  { key: 'WASTE', name: 'Desperdício diário (cobertura)', weight: 30, done: 18, missed: 12, status: 'ATIVO' },
  { key: 'TASKS', name: 'Checklists do dia', weight: 20, done: 796, missed: 57, status: 'ATIVO' },
  { key: 'COMMUNICATION', name: 'Comunicados', weight: 10, done: 24, missed: 10, status: 'ATIVO' },
  { key: 'COMMANDS', name: 'Comandas', weight: 10, done: 12, missed: 18, status: 'ATIVO' },
  { key: 'CASH', name: 'Gestão de Troco', weight: 10, done: 15, missed: 15, status: 'ATIVO' },
  { key: 'UTENSILS', name: 'Inventário de utensílios', weight: 10, done: 0, missed: 1, status: 'ATIVO' },
  { key: 'SCHEDULE', name: 'Escala', weight: 10, done: 30, missed: 0, status: 'MONITORAMENTO' },
];
const desconto: DescontoDaMeta[] = [{ name: 'Escala de gerentes', quantidade: 2, pct: 5, detalhe: 'sem folga cadastrada: Felipe, João Pedro', individual: { userIds: ['felipe', 'joao'] } }];

describe('Pontos da meta', () => {
  const meta = metaDaUnidade('u1', 'Moreira', moreira, desconto);
  const p = pontosDaNota(meta);

  it('abre a nota em pontos: possíveis, obtidos, perdidos, aproveitamento, desconto e nota', () => {
    expect(p).toMatchObject({ possiveis: 90, obtidos: 52.7, perdidos: 37.3, aproveitamentoPct: 59, descontoPct: 10, notaPct: 49 });
    expect(p.maiorPerda).toMatchObject({ name: 'Desperdício diário (cobertura)', perdidos: 12 });
    expect(contaPorExtenso(p)).toBe('90 possíveis − 37,3 perdidos = 52,7 obtidos (59%) − 10 de desconto = 49%');
  });

  it('é o mesmo número da tabela "Composição da meta" (monitoramento fica fora dos dois)', () => {
    const c = comporMeta(meta.componentes.map((x) => ({ name: x.name, weight: x.weight, done: x.done, resolved: x.resolved, scorePct: x.scorePct })));
    expect([c.pesoTotal, c.pontosGanhos, c.pontosPerdidos]).toEqual([p.possiveis, p.obtidos, p.perdidos]);
  });

  it('o gerente COM folga não leva o desconto; o sem folga leva só o dele', () => {
    expect(pontosDaNota(metaDaUnidadeDoUsuario(meta, 'ana'))).toMatchObject({ obtidos: 52.7, descontoPct: 0, notaPct: 59 });
    expect(pontosDaNota(metaDaUnidadeDoUsuario(meta, 'felipe'))).toMatchObject({ obtidos: 52.7, descontoPct: 5, notaPct: 54 });
  });

  it('a soma da rede: pontos somam, aproveitamento é do conjunto, nota é a média', () => {
    const outra = pontosDaNota(metaDaUnidade('u2', 'Centro', [{ key: 'TASKS', name: 'Checklists do dia', weight: 20, done: 10, missed: 0, status: 'ATIVO' }], []));
    const s = somarPontos([p, outra]);
    expect(s).toMatchObject({ linhas: 2, possiveis: 110, obtidos: 72.7, perdidos: 37.3, aproveitamentoPct: 66, notaMediaPct: 75 });
    expect(somarPontos([])).toMatchObject({ possiveis: 0, aproveitamentoPct: null, notaMediaPct: null });
  });

  it('unidade sem nada medido não vira zero disfarçado', () => {
    const vazia = pontosDaNota(metaDaUnidade('u3', 'Nova', [], []));
    expect(vazia).toMatchObject({ possiveis: 0, obtidos: 0, perdidos: 0, maiorPerda: null });
    expect(contaPorExtenso(vazia)).toContain('Nenhum componente');
  });

  it('a tela mostra as seis caixas, a soma da rede e uma linha por gerente', () => {
    const resumo = renderToString(<ResumoDePontos p={p} />);
    for (const id of ['pontos-possiveis', 'pontos-obtidos', 'pontos-perdidos', 'pontos-aproveitamento', 'pontos-descontos', 'pontos-nota', 'conta-por-extenso']) expect(resumo).toContain(`data-testid="${id}"`);
    expect(resumo).toContain('52,7');
    expect(resumo).toContain('sem folga cadastrada: Felipe, João Pedro');

    const tabela = renderToString(<PontosPorUnidade linhas={[{ unitId: 'u1', unitName: 'Moreira', ...p }]} soma={somarPontos([p])} selecionada="u1" hrefDe={(id) => `/modulos/metas?unit=${id}`} />);
    expect(tabela).toContain('data-testid="soma-da-rede"');
    expect(tabela).toContain('37,3');

    const gerentes = renderToString(<DesempenhoDosGerentes modo="SIMULACAO" selecionada="u1" linhas={[
      { userId: 'ana', name: 'Ana', roleLabel: 'Gerente', unitId: 'u1', unitName: 'Moreira', leitura: 'HERDADA', semHorario: false, ...pontosDaNota(metaDaUnidadeDoUsuario(meta, 'ana')) },
      { userId: 'felipe', name: 'Felipe', roleLabel: 'Gerente', unitId: 'u1', unitName: 'Moreira', leitura: 'HERDADA', semHorario: false, ...pontosDaNota(metaDaUnidadeDoUsuario(meta, 'felipe')) },
    ]} />);
    expect(gerentes.match(/data-testid="linha-do-gerente"/g)).toHaveLength(2);
    expect(gerentes).toMatch(/>59(<!-- -->)?%/);
    expect(gerentes).toMatch(/>54(<!-- -->)?%/);
  });

  it('a página e o Excel leem o MESMO quadro, e o ranking sai dele (sem segunda conta)', () => {
    const pagina = readFileSync('src/app/(app)/modulos/metas/page.tsx', 'utf8');
    expect(pagina).toContain('getQuadroDePontos(user, ym, { comGerentes: isAdminView })');
    expect(pagina).not.toContain('getMetaRanking');
    expect(readFileSync('src/app/api/metas/export/route.ts', 'utf8')).toContain("lines.push('Desempenho dos gerentes')");
    const dados = readFileSync('src/lib/metas/pontos-dados.ts', 'utf8');
    expect(dados).toContain("unitScopeWhere(user, 'id')");
    expect(dados).toContain('role: { in: PERFIS_DA_BONIFICACAO }');
  });
});
