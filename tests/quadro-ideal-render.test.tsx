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
  return { ...q, limite, podeAlterar, daBase, quadros };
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

describe('Quadro Ideal — quem altera', () => {
  const lib = fs.readFileSync('src/lib/quadro-ideal/dados.ts', 'utf8');
  it('as três gravações conferem ADMIN/CEO na lib e deixam rastro na Auditoria', () => {
    for (const fn of ['salvarQuadroDaUnidade', 'salvarLimiteDeVagas', 'carregarBaseDaPlanilha']) {
      const corpo = lib.slice(lib.indexOf(`export async function ${fn}`));
      expect(corpo.slice(0, 400), fn).toContain('if (!podeAlterarQuadro(user)) return { ok: false, reason: \'FORBIDDEN\' }');
    }
    expect(lib).toContain("user.role === 'ADMIN' || user.role === 'CEO'");
    expect(lib.match(/await audit\(/g)).toHaveLength(3);
  });

  it('a base da planilha nunca sobrescreve unidade já parametrizada', () => {
    const corpo = lib.slice(lib.indexOf('export async function carregarBaseDaPlanilha'));
    expect(corpo).toContain('if (totalDoQuadro(cfg.unidades[u.id]) > 0) continue;');
  });
});
