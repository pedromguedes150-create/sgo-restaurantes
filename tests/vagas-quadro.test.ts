import { describe, it, expect } from 'vitest';
import {
  acimaSemDecisao, espacoDoQuadro, explicacaoDoPedido, faltaJustificar, pedidoNoQuadro, quadroDasUnidades,
  rotuloNoQuadro, textoDaConta, vagasNoQuadro, type VagaNoQuadro,
} from '@/lib/vagas/quadro';

/**
 * VAGA × QUADRO (v1.258.0). A conta do prompt do grupo (16.1):
 *   pode pedir = quadro ideal − (ativos − em aviso) − pessoas já pedidas antes
 * com as funções do Quadro Ideal do Restaurante.
 */
const colab = (id: string, cargo: string, unitIds = ['u1']) => ({ id, cargo, unitIds });
const base = () => quadroDasUnidades({
  ideais: { u1: { ATENDIMENTO: 4, COZINHA: 2 }, u3: {} },
  colaboradores: [colab('a', 'Garçom'), colab('b', 'Garçonete'), colab('c', 'Atendente'), colab('d', 'Cozinheiro'), colab('e', 'Vigia'), colab('f', 'Garçom', ['u2'])],
  emAviso: ['c'],
});
const vaga = (id: string, criadaEm: string, cargos: string[], unitId = 'u1'): VagaNoQuadro => ({ id, unitId, criadaEm, cargos });

describe('o quadro da unidade', () => {
  it('conta ativos e em aviso só nas funções que têm número', () => {
    const q = base();
    expect(q.u1.ATENDIMENTO).toEqual({ ideal: 4, ativos: 3, emAviso: 1 });
    expect(q.u1.COZINHA).toEqual({ ideal: 2, ativos: 1, emAviso: 0 });
    expect(q.u1.LIMPEZA).toBeUndefined();
  });
  it('unidade sem quadro ideal fica de fora: a regra não se aplica', () => {
    const q = base();
    expect(q.u2).toBeUndefined();
    expect(q.u3).toBeUndefined();
  });
  it('quem está em aviso já abre vaga', () => {
    expect(espacoDoQuadro({ ideal: 4, ativos: 3, emAviso: 1 })).toBe(2);
    expect(espacoDoQuadro({ ideal: 4, ativos: 6, emAviso: 0 })).toBe(0);
  });
  it('a alocação do Quadro Ideal vence o cargo; "fora do quadro" não conta', () => {
    const q = quadroDasUnidades({
      ideais: { u1: { ATENDIMENTO: 4, COZINHA: 2 } },
      alocacoes: { u1: { a: 'COZINHA', b: 'FORA' } },
      colaboradores: [colab('a', 'Encarregado'), colab('b', 'Garçom'), colab('c', 'Garçom')],
    });
    expect(q.u1.COZINHA?.ativos).toBe(1);
    expect(q.u1.ATENDIMENTO?.ativos).toBe(1);
  });
});

describe('as vagas abertas diante do quadro', () => {
  it('a mais antiga usa o espaço primeiro; quem passa é a mais nova', () => {
    const s = vagasNoQuadro(base(), [vaga('nova', '2026-12-20T10:00:00Z', ['Garçom', 'Garçom']), vaga('antiga', '2026-12-10T10:00:00Z', ['Garçom'])]);
    expect(s.antiga.acima).toBe(0);
    expect(s.antiga.linhas[0]).toMatchObject({ pedidasAntes: 0, cabe: 2, pedindo: 1 });
    expect(s.nova.acima).toBe(1);
    expect(s.nova.linhas[0]).toMatchObject({ pedidasAntes: 1, cabe: 1, pedindo: 2, acima: 1 });
  });
  it('cargo sem função e função sem número ficam livres', () => {
    const s = vagasNoQuadro(base(), [vaga('v', '2026-12-10T10:00:00Z', ['Vigia', 'Auxiliar de limpeza', 'Motorista'])]);
    expect(s.v).toEqual({ acima: 0, linhas: [] });
  });
  it('unidade sem quadro: nada a conferir', () => {
    expect(vagasNoQuadro(base(), [vaga('v', '2026-12-10T10:00:00Z', ['Garçom', 'Garçom', 'Garçom'], 'u2')]).v.linhas).toEqual([]);
  });
  it('cada função tem a sua conta', () => {
    const s = vagasNoQuadro(base(), [vaga('v', '2026-12-10T10:00:00Z', ['Garçom', 'Cozinheiro', 'Cozinheiro'])]);
    expect(s.v.acima).toBe(1);
    expect(s.v.linhas.find((l) => l.funcao === 'COZINHA')).toMatchObject({ cabe: 1, pedindo: 2, acima: 1 });
    expect(s.v.linhas.find((l) => l.funcao === 'ATENDIMENTO')?.acima).toBe(0);
  });
});

describe('o pedido antes de gravar', () => {
  const abertas = [vaga('antiga', '2026-12-10T10:00:00Z', ['Garçom'])];
  it('pedido novo entra no fim da fila', () => {
    expect(pedidoNoQuadro(base(), abertas, { unitId: 'u1', cargos: ['Garçom'] }).acima).toBe(0);
    const s = pedidoNoQuadro(base(), abertas, { unitId: 'u1', cargos: ['Garçom', 'Garçom'] });
    expect(s.acima).toBe(1);
    expect(explicacaoDoPedido(s)[0]).toContain('você está pedindo 2 e cabe 1');
  });
  it('a devolvida em correção guarda a própria vez', () => {
    const lista = [vaga('devolvida', '2026-12-05T10:00:00Z', ['Garçom']), ...abertas];
    const s = pedidoNoQuadro(base(), lista, { unitId: 'u1', cargos: ['Garçom', 'Garçom'], vagaId: 'devolvida' });
    expect(s.linhas[0].pedidasAntes).toBe(0);
    expect(s.acima).toBe(0);
  });
  it('acima do quadro só com justificativa de 10 letras', () => {
    const s = pedidoNoQuadro(base(), abertas, { unitId: 'u1', cargos: ['Garçom', 'Garçom'] });
    expect(faltaJustificar(s, '')).toBe(true);
    expect(faltaJustificar(s, 'curto')).toBe(true);
    expect(faltaJustificar(s, 'Evento de fim de ano na unidade')).toBe(false);
    expect(faltaJustificar({ acima: 0, linhas: [] }, '')).toBe(false);
  });
});

describe('o supervisor decide', () => {
  it('fica "acima sem decisão" até ele manter; volta se passar a ser mais gente', () => {
    expect(acimaSemDecisao({ status: 'APROVADA', quadroRevisadoAcima: null }, 1)).toBe(true);
    expect(acimaSemDecisao({ status: 'APROVADA', quadroRevisadoAcima: 1 }, 1)).toBe(false);
    expect(acimaSemDecisao({ status: 'APROVADA', quadroRevisadoAcima: 1 }, 2)).toBe(true);
    expect(acimaSemDecisao({ status: 'PENDENTE_APROVACAO' }, 0)).toBe(false);
  });
  it('vaga encerrada não entra no filtro', () => {
    expect(acimaSemDecisao({ status: 'CONCLUIDA' }, 3)).toBe(false);
    expect(acimaSemDecisao({ status: 'CANCELADA' }, 3)).toBe(false);
  });
});

describe('os textos', () => {
  it('a conta por extenso', () => {
    expect(textoDaConta({ funcao: 'ATENDIMENTO', label: 'Atendimento', ideal: 20, ativos: 17, emAviso: 1, pedidasAntes: 4, cabe: 0, pedindo: 1, acima: 1 })).toBe('Quadro ideal 20 · 17 ativos · 1 em aviso · 4 pedidas antes');
    expect(textoDaConta({ funcao: 'COZINHA', label: 'Cozinha', ideal: 2, ativos: 1, emAviso: 0, pedidasAntes: 0, cabe: 1, pedindo: 1, acima: 0 })).toBe('Quadro ideal 2 · 1 ativo');
  });
  it('dentro ou acima', () => {
    expect(rotuloNoQuadro({ acima: 0, linhas: [] })).toBe('Dentro do quadro');
    expect(rotuloNoQuadro({ acima: 2, linhas: [] })).toBe('Acima do quadro em 2');
  });
});
