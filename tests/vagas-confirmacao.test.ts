import { describe, it, expect } from 'vitest';
import { cancelamentoPedido, deveAvisarSupervisor, devePerguntar, diasAberta, perguntaAberta, temCandidatoAprovado } from '@/lib/vagas/confirmacao';
import { acoesDaVaga, TIPOS_DE_EVENTO, TIPO_MAX } from '@/lib/vagas/regras';
import { acoesVisiveis, passaNoFiltro } from '@/lib/vagas/acompanhamento';
import type { VagaDTO } from '@/lib/vagas/tipos';

/** "AINDA PRECISA DESTA VAGA?" (v1.258.0) — item 17 do prompt do grupo. */
const d = (iso: string) => new Date(`${iso}T12:00:00Z`);
const v = (m: Record<string, unknown> = {}) => ({ status: 'APROVADA', decididoEm: '2026-11-01T12:00:00Z', rhSituacao: 'em_selecao', ...m });

describe('quando perguntar', () => {
  it('30 dias no RH sem candidato aprovado', () => {
    expect(devePerguntar(v(), d('2026-11-30'))).toBe(false);
    expect(devePerguntar(v(), d('2026-12-01'))).toBe(true);
  });
  it('uma vez por ciclo: perguntada, não pergunta de novo', () => {
    const feita = v({ confirmacaoPedidaEm: '2026-12-01T13:00:00Z' });
    expect(devePerguntar(feita, d('2026-12-05'))).toBe(false);
    expect(perguntaAberta(feita)).toBe(true);
  });
  it('confirmada, os 30 dias recomeçam da confirmação', () => {
    const c = v({ confirmacaoPedidaEm: '2026-12-01T13:00:00Z', confirmadaEm: '2026-12-02T12:00:00Z' });
    expect(perguntaAberta(c)).toBe(false);
    expect(devePerguntar(c, d('2026-12-20'))).toBe(false);
    expect(devePerguntar(c, d('2027-01-01'))).toBe(true);
  });
  it('com candidato aprovado a pergunta perde o sentido e some', () => {
    for (const rhSituacao of ['candidato_aprovado', 'em_admissao', 'concluida']) {
      const x = v({ rhSituacao, confirmacaoPedidaEm: '2026-12-01T13:00:00Z' });
      expect(temCandidatoAprovado(x)).toBe(true);
      expect(devePerguntar(x, d('2026-12-20'))).toBe(false);
      expect(perguntaAberta(x)).toBe(false);
    }
  });
  it('vaga que não está no RH, ou com cancelamento pedido, não é perguntada', () => {
    expect(devePerguntar(v({ status: 'PENDENTE_APROVACAO' }), d('2026-12-20'))).toBe(false);
    expect(devePerguntar(v({ status: 'CANCELADA' }), d('2026-12-20'))).toBe(false);
    expect(devePerguntar(v({ cancelamentoPedidoEm: '2026-11-20T12:00:00Z' }), d('2026-12-20'))).toBe(false);
  });
});

describe('sem resposta em 3 dias', () => {
  const feita = v({ confirmacaoPedidaEm: '2026-12-01T12:00:00Z' });
  it('avisa o supervisor uma vez', () => {
    expect(deveAvisarSupervisor(feita, d('2026-12-03'))).toBe(false);
    expect(deveAvisarSupervisor(feita, d('2026-12-04'))).toBe(true);
    expect(deveAvisarSupervisor({ ...feita, confirmacaoAvisoEm: '2026-12-04T13:00:00Z' }, d('2026-12-10'))).toBe(false);
  });
  it('respondida, não avisa', () => {
    expect(deveAvisarSupervisor({ ...feita, confirmadaEm: '2026-12-02T12:00:00Z' }, d('2026-12-10'))).toBe(false);
  });
});

describe('quem faz o quê', () => {
  it('no RH: o gerente confirma ou pede o cancelamento; o supervisor mantém', () => {
    expect(acoesDaVaga('APROVADA', { dono: true, aprovador: false })).toEqual(['anexar', 'confirmar', 'pedirCancelamento']);
    expect(acoesDaVaga('APROVADA', { dono: false, aprovador: true })).toEqual(['anexar', 'avaliarCurriculo', 'cancelar', 'manter', 'editar', 'excluir']);
  });
  it('fora do RH ninguém confirma nem mantém', () => {
    for (const s of ['PENDENTE_APROVACAO', 'DEVOLVIDA', 'CONCLUIDA', 'CANCELADA'] as const) {
      const a = acoesDaVaga(s, { dono: true, aprovador: true });
      expect(a).not.toContain('confirmar');
      expect(a).not.toContain('pedirCancelamento');
      expect(a).not.toContain('manter');
    }
  });
  it('os eventos novos cabem em 30 caracteres', () => {
    for (const t of ['CONFIRMACAO_PEDIDA', 'CONFIRMADA', 'CANCELAMENTO_PEDIDO', 'MANTIDA']) {
      expect(TIPOS_DE_EVENTO).toContain(t);
      expect(t.length).toBeLessThanOrEqual(TIPO_MAX);
    }
  });
});

describe('o que a tela oferece', () => {
  const dto = (m: Partial<VagaDTO>) => ({ status: 'APROVADA', decididoEm: '2026-11-01T12:00:00Z', rhSituacao: 'em_selecao', ...m }) as VagaDTO;
  const gerente = acoesDaVaga('APROVADA', { dono: true, aprovador: false });
  const supervisor = acoesDaVaga('APROVADA', { dono: false, aprovador: true });

  it('"Sim, ainda preciso" só com a pergunta aberta', () => {
    expect(acoesVisiveis(gerente, dto({}))).toEqual(['anexar', 'pedirCancelamento']);
    expect(acoesVisiveis(gerente, dto({ confirmacaoPedidaEm: '2026-12-01T13:00:00Z' }))).toEqual(['anexar', 'confirmar', 'pedirCancelamento']);
  });
  it('"Manter" só quando há o que decidir', () => {
    expect(acoesVisiveis(supervisor, dto({}))).not.toContain('manter');
    expect(acoesVisiveis(supervisor, dto({ cancelamentoPedidoEm: '2026-12-02T12:00:00Z' }))).toContain('manter');
    expect(acoesVisiveis(supervisor, dto({ confirmacaoPedidaEm: '2026-12-01T13:00:00Z' }))).toContain('manter');
    expect(acoesVisiveis(supervisor, dto({ quadro: { acima: 1, linhas: [] } }))).toContain('manter');
    expect(acoesVisiveis(supervisor, dto({ quadro: { acima: 1, linhas: [] }, quadroRevisadoAcima: 1 }))).not.toContain('manter');
  });
  it('pedido feito: o gerente não pede de novo', () => {
    const x = dto({ cancelamentoPedidoEm: '2026-12-02T12:00:00Z' });
    expect(cancelamentoPedido(x)).toBe(true);
    expect(acoesVisiveis(gerente, x)).toEqual(['anexar']);
  });
  it('os filtros novos da lista', () => {
    const agora = d('2026-12-10');
    const base = { curriculos: [], posicoes: [], eventos: [] } as unknown as Partial<VagaDTO>;
    expect(passaNoFiltro(dto({ ...base, quadro: { acima: 2, linhas: [] } }), 'acima-do-quadro', agora)).toBe(true);
    expect(passaNoFiltro(dto({ ...base, quadro: { acima: 2, linhas: [] }, quadroRevisadoAcima: 2 }), 'acima-do-quadro', agora)).toBe(false);
    expect(passaNoFiltro(dto({ ...base }), 'acima-do-quadro', agora)).toBe(false);
    expect(passaNoFiltro(dto({ ...base, cancelamentoPedidoEm: '2026-12-02T12:00:00Z' }), 'cancelamento-pedido', agora)).toBe(true);
  });
  it('há quantos dias a vaga está aberta', () => {
    expect(diasAberta(v(), d('2026-12-01'))).toBe(30);
    expect(diasAberta(v({ decididoEm: null }), d('2026-12-01'))).toBeNull();
  });
});
