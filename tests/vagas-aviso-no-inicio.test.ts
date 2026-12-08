import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { RESUMO_VAZIO, avisosDeVagasNoInicio } from '@/lib/vagas/inicio';

describe('vagas na tela inicial (v1.249.1)', () => {
  it('sem nada pendente não há aviso', () => {
    expect(avisosDeVagasNoInicio(RESUMO_VAZIO)).toEqual([]);
  });
  it('supervisor: vaga aguardando vira aviso de atenção com "Aprovar ou devolver"', () => {
    const [a] = avisosDeVagasNoInicio({ ...RESUMO_VAZIO, aguardando: 2, maisAntigaHa: '3 h' });
    expect(a).toMatchObject({ id: 'vagas-aprovar', gravidade: 'atencao', acao: 'Aprovar ou devolver', href: '/modulos/vagas', quando: 'há 3 h' });
    expect(a.problema).toBe('2 solicitação(ões) de vaga aguardando a sua aprovação');
  });
  it('fora do prazo de 1 dia útil o aviso vira crítico e diz quantas', () => {
    const [a] = avisosDeVagasNoInicio({ ...RESUMO_VAZIO, aguardando: 3, foraDoPrazo: 1, maisAntigaHa: '2 dias' });
    expect(a.gravidade).toBe('critico');
    expect(a.problema).toContain('1 fora do prazo de 1 dia útil');
  });
  it('currículo para avaliar e devolvida têm a sua linha', () => {
    const ids = avisosDeVagasNoInicio({ ...RESUMO_VAZIO, curriculos: 1, devolvidas: 2 }).map((a) => a.id);
    expect(ids).toEqual(['vagas-curriculos', 'vagas-devolvidas']);
  });
  it('a central lê o resumo no alcance do usuário e a falha não derruba a tela', () => {
    const central = readFileSync('src/lib/dashboard/central.ts', 'utf8');
    expect(central).toContain('resumoDeVagasNoInicio(user, soDaUnidade, hoje).catch(() => RESUMO_VAZIO)');
    expect(central).toContain('avisosDeVagasNoInicio(vagas)');
    const rotina = readFileSync('src/lib/vagas/rotina.ts', 'utf8');
    expect(rotina).toContain("AND: [{ excluidaEm: null, ...unitScopeWhere(user, 'unitId') }, unitId ? { unitId } : {}]");
  });
});
