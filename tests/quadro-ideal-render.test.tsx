import { describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import { renderToString } from 'react-dom/server';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh() {}, push() {} }), usePathname: () => '/modulos/quadro-ideal' }));

import { DetalheDaUnidade, QuadroIdealClient } from '@/components/quadro-ideal/quadro-ideal-client';
import { controleDoLimite, montarQuadro, type TelaDoQuadro } from '@/lib/quadro-ideal/regras';

function tela(podeAlterar: boolean, daBase: TelaDoQuadro['daBase'] = []): TelaDoQuadro {
  const quadros = { a: { ATENDIMENTO: 3, CAIXA: 1 }, b: { COZINHA: 1 } };
  const limite = controleDoLimite({ limite: 50, cicloInicio: '2026-12-01' }, 1, 2);
  const q = montarQuadro({
    unidades: [{ id: 'a', nome: 'Alfa' }, { id: 'b', nome: 'Beta' }, { id: 'c', nome: 'Gama' }],
    colaboradores: [
      { id: '1', nome: 'Pessoa Um', cargo: 'BALCONISTA', unitIds: ['a'] },
      { id: '2', nome: 'Pessoa Dois', cargo: 'VIGIA', unitIds: ['a'] },
      { id: '3', nome: 'Pessoa Três', cargo: 'COZINHEIRO(A)', unitIds: ['b'] },
    ],
    posicoes: [{ unitId: 'a', cargo: 'Balconista', codigo: 'VAGR-0007', situacao: 'ANDAMENTO' }],
    config: { unidades: quadros },
    saldoDaRede: limite.saldo,
  });
  return { ...q, limite, podeAlterar, podeAlocar: podeAlterar, daBase, quadros };
}

describe('Quadro Ideal — tela', () => {
  it('mostra o consolidado, o limite da rede e um cartão por unidade com a situação', () => {
    const html = renderToString(<QuadroIdealClient tela={tela(false)} />);
    expect(html).toContain('data-testid="consolidado-da-rede"');
    expect(html).toContain('data-testid="limite-de-vagas"');
    expect(html).toMatch(/data-testid="saldo-do-limite"[^>]*>47</);
    expect(html.match(/data-testid="cartao-da-unidade"/g)).toHaveLength(3);
    expect(html).toContain('data-status="DEFICIT"');
    expect(html).toContain('data-status="COMPLETO"');
    expect(html).toContain('data-status="SEM_PARAMETRO"');
  });

  it('quem não é da administração não vê os botões de alterar', () => {
    const html = renderToString(<QuadroIdealClient tela={tela(false, [{ unitId: 'c', nome: 'Gama', total: 10 }])} />);
    expect(html).not.toContain('data-testid="alterar-limite"');
    expect(html).not.toContain('data-testid="carregar-base"');
    const adm = renderToString(<QuadroIdealClient tela={tela(true, [{ unitId: 'c', nome: 'Gama', total: 10 }])} />);
    expect(adm).toContain('data-testid="alterar-limite"');
    expect(adm).toContain('data-testid="carregar-base"');
  });

  it('o detalhe abre por função, lista os ativos e separa quem está fora do quadro', () => {
    const t = tela(false);
    const html = renderToString(<DetalheDaUnidade c={t.cartoes.find((c) => c.unitId === 'a')!} saldo={t.limite.saldo} />);
    expect(html).toContain('data-funcao="ATENDIMENTO"');
    expect(html).toContain('Pessoa Um');
    expect(html).toContain('VAGR-0007');
    expect(html).toContain('data-testid="fora-do-quadro"');
    expect(html).toContain('Pessoa Dois');
  });
});

describe('Quadro Ideal — pessoas, liderança e alocação (v1.255.0)', () => {
  const montar = (alocacoes = {}) => montarQuadro({
    unidades: [{ id: 'a', nome: 'Alfa' }],
    colaboradores: [
      { id: '1', nome: 'Adil Exemplo', cargo: 'ENCARREGADO DE RESTAURANTE', unitIds: ['a'] },
      { id: '2', nome: 'Filipe Exemplo', cargo: 'GERENTE', unitIds: ['a'] },
      { id: '3', nome: 'Bia Exemplo', cargo: 'BALCONISTA', unitIds: ['a'] },
    ],
    posicoes: [], config: { unidades: { a: { ATENDIMENTO: 2 } }, alocacoes }, saldoDaRede: 5,
  }).cartoes[0]!;

  it('gerentes e encarregados têm bloco próprio, separado de "fora do quadro"', () => {
    const html = renderToString(<DetalheDaUnidade c={montar()} saldo={5} />);
    expect(html).toContain('data-testid="lideranca-da-unidade"');
    expect(html).toContain('Adil Exemplo');
    expect(html).toContain('não entram no total');
    expect(html).not.toContain('data-testid="fora-do-quadro"');
  });
  it('quem pode alocar vê o botão em cada pessoa; quem não pode, não', () => {
    const c = montar();
    expect(renderToString(<DetalheDaUnidade c={c} saldo={5} podeAlocar onAlocar={() => {}} />)).toContain('data-testid="alocar-pessoa"');
    expect(renderToString(<DetalheDaUnidade c={c} saldo={5} />)).not.toContain('data-testid="alocar-pessoa"');
  });
  it('alocado à mão: conta na função escolhida e a tela diz de onde veio', () => {
    const c = montar({ a: { '1': 'ATENDIMENTO' } });
    expect(c.atual).toBe(2);
    const html = renderToString(<DetalheDaUnidade c={c} saldo={5} />);
    expect(html).toContain('data-testid="alocada-a-mao"');
    expect(html).toMatch(/alocada em <!-- -->Atendimento|alocada em Atendimento/);
    expect(html).toMatch(/pelo cargo seria Liderança/);
  });
  it('o cartão mostra onde falta gente, a liderança e as alocações à mão', () => {
    const q = montarQuadro({
      unidades: [{ id: 'a', nome: 'Alfa' }],
      colaboradores: [{ id: '1', nome: 'Adil Exemplo', cargo: 'ENCARREGADO', unitIds: ['a'] }, { id: '2', nome: 'Filipe Exemplo', cargo: 'GERENTE', unitIds: ['a'] }],
      posicoes: [], config: { unidades: { a: { ATENDIMENTO: 3 } }, alocacoes: { a: { '1': 'ATENDIMENTO' } } }, saldoDaRede: 5,
    });
    const limite = controleDoLimite({ limite: 50, cicloInicio: '2026-12-01' }, 0, 0);
    const html = renderToString(<QuadroIdealClient tela={{ ...q, limite, podeAlterar: false, podeAlocar: false, daBase: [], quadros: {} }} />);
    expect(html).toContain('data-testid="destaques-da-unidade"');
    expect(html).toContain('Atendimento −2');
    expect(html).toContain('data-testid="selo-alocadas"');
    expect(html).toMatch(/>1<\/b> liderança/);
  });
});

describe('Quadro Ideal — quem altera', () => {
  const lib = fs.readFileSync('src/lib/quadro-ideal/dados.ts', 'utf8');
  it('as três gravações conferem ADMIN/CEO na lib e deixam rastro na Auditoria', () => {
    for (const fn of ['salvarQuadroDaUnidade', 'salvarLimiteDeVagas', 'carregarBaseDaPlanilha']) {
      const corpo = lib.slice(lib.indexOf(`export async function ${fn}`));
      expect(corpo.slice(0, 400), fn).toContain('if (!podeAlterarQuadro(user)) return { ok: false, reason: \'FORBIDDEN\' }');
    }
    expect(lib).toContain("user.role === 'ADMIN' || user.role === 'CEO'");
    expect(lib.match(/await audit\(/g)).toHaveLength(4);
  });

  it('alocar: Supervisão, Coordenação e administração, no alcance da unidade, com rastro', () => {
    const corpo = lib.slice(lib.indexOf('export async function alocarNoQuadro'));
    expect(corpo.slice(0, 300)).toContain('if (!podeAlocarNoQuadro(user) || !canAccessUnit(user, unitId)) return { ok: false, reason: \'FORBIDDEN\' }');
    expect(lib).toContain("['ADMIN', 'CEO', 'SUPERVISOR', 'COORDINATOR'].includes(user.role)");
    expect(corpo).toContain("action: 'QUADRO_IDEAL_ALOCACAO'");
  });

  it('a base da planilha nunca sobrescreve unidade já parametrizada', () => {
    const corpo = lib.slice(lib.indexOf('export async function carregarBaseDaPlanilha'));
    expect(corpo).toContain('if (totalDoQuadro(cfg.unidades[u.id]) > 0) continue;');
  });
});
