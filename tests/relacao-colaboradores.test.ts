import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { linhasDaRelacao } from '@/lib/people/relacao-colaboradores';

describe('relação de colaboradores', () => {
  const unidades = [{ id: 'b', nome: 'Vivendas' }, { id: 'a', nome: 'Moreira' }];
  const p = (nome: string, unitIds: string[]) => ({ nome, cpf: '111.222.333-44', cargo: ' BALCONISTA ', matricula: '20500', admissao: '2025-03-10', unitIds });

  it('uma linha por colaborador × unidade, por unidade e por nome', () => {
    const r = linhasDaRelacao(unidades, [p('Zélia', ['a']), p('Ana', ['a', 'b']), p('De fora', ['x'])]);
    expect(r.linhas.map((l) => `${l.unidade}/${l.nome}`)).toEqual(['Moreira/Ana', 'Moreira/Zélia', 'Vivendas/Ana']);
    expect(r.porUnidade).toEqual([{ unidade: 'Moreira', total: 2 }, { unidade: 'Vivendas', total: 1 }]);
    expect(r.linhas[0]).toMatchObject({ cargo: 'BALCONISTA', admissao: '10/03/2025', matricula: '20500' });
  });

  it('sem CPF, sem cargo e sem admissão saem vazios (nada inventado)', () => {
    const r = linhasDaRelacao(unidades, [{ nome: 'Sem dados', cpf: null, cargo: null, matricula: null, admissao: null, unitIds: ['a'] }]);
    expect(r.linhas[0]).toMatchObject({ cpf: '', cargo: '', matricula: '', admissao: '' });
  });

  it('a rota tira as unidades de apoio por padrão, mascara o CPF por perfil e audita sem dados pessoais', () => {
    const rota = fs.readFileSync('src/app/api/people/colaboradores/export/route.ts', 'utf8');
    expect(rota).toContain('comApoio || !unidadeDeApoio(u)');
    expect(rota).toContain('cpfParaExibir(p.cpf, user.role)');
    expect(rota).toContain("unitScopeWhere(user, 'id')");
    expect(rota).toMatch(/metadata: \{ unidades: unidades\.length, linhas: linhas\.length, comApoio \}/);
  });
});
