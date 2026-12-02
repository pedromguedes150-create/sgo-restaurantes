import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { competenciaInicial, competenciaParaImportar } from '@/lib/ticket-media/calculo';

/**
 * TICKET MÉDIO ABRE NO ÚLTIMO MÊS IMPORTADO (v1.239.0 — pedido do Daniel,
 * 02/12/2026): em dezembro a tela abria vazia, porque a planilha de dezembro
 * só é importada em janeiro.
 */
describe('Ticket Médio: em que mês a tela abre', () => {
  it('sem mês na URL, abre no último mês com importação', () => {
    expect(competenciaInicial(undefined, ['2026-11', '2026-10'], '2026-12')).toEqual({ competencia: '2026-11', automatica: true });
    expect(competenciaInicial('', ['2026-10', '2026-11'], '2026-12')).toEqual({ competencia: '2026-11', automatica: true });
    /* Virada de ano: em janeiro ainda é novembro até dezembro entrar. */
    expect(competenciaInicial(undefined, ['2026-11'], '2027-01')).toEqual({ competencia: '2026-11', automatica: true });
  });

  it('mês pedido vence sempre — é como se confere o mês corrente', () => {
    expect(competenciaInicial('2026-12', ['2026-11'], '2026-12')).toEqual({ competencia: '2026-12', automatica: false });
    expect(competenciaInicial('2026-09', ['2026-11'], '2026-12')).toEqual({ competencia: '2026-09', automatica: false });
    expect(competenciaInicial('lixo', ['2026-11'], '2026-12')).toEqual({ competencia: '2026-11', automatica: true });
  });

  it('mês corrente já importado, ou nenhuma importação: fica no corrente', () => {
    expect(competenciaInicial(undefined, ['2026-12', '2026-11'], '2026-12')).toEqual({ competencia: '2026-12', automatica: false });
    expect(competenciaInicial(undefined, [], '2026-12')).toEqual({ competencia: '2026-12', automatica: false });
    /* Lançamento com mês à frente (erro de digitação) não puxa a tela para o futuro. */
    expect(competenciaInicial(undefined, ['2027-03', '2026-11'], '2026-12')).toEqual({ competencia: '2026-11', automatica: true });
  });

  it('o botão de importar aponta para a próxima planilha', () => {
    expect(competenciaParaImportar('2026-11', { automatica: true, completo: true }, '2027-01')).toBe('2026-12');
    expect(competenciaParaImportar('2026-11', { automatica: true, completo: true }, '2026-12')).toBe('2026-12');
    expect(competenciaParaImportar('2026-11', { automatica: true, completo: false }, '2026-12')).toBe('2026-11');
    expect(competenciaParaImportar('2026-10', { automatica: false, completo: true }, '2026-12')).toBe('2026-10');
  });

  it('a página usa a regra e avisa em que mês abriu; o cartão do Dashboard não muda', () => {
    const pagina = readFileSync('src/app/(app)/modulos/ticket-medio/page.tsx', 'utf8');
    expect(pagina).toContain('competenciaInicial(searchParams.competencia, comDados, hoje)');
    expect(pagina).toContain('data-testid="aviso-ultimo-mes"');
    expect(pagina).toContain('data-testid="ver-mes-corrente"');
    expect(readFileSync('src/lib/dashboard/central.ts', 'utf8')).not.toContain('competenciaInicial');
  });
});
