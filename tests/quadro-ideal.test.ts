import { describe, expect, it } from 'vitest';
import {
  BASE_DEZ_2026, comSinal, controleDoLimite, funcaoDoCargo, lerConfig, montarQuadro, normalizarQuadro,
  sugerirRemanejamentos, totalDoQuadro, unidadeDaBase, validarLimite, type ColaboradorEntrada,
} from '@/lib/quadro-ideal/regras';

const gente = (unitId: string, cargo: string, n: number, prefixo = cargo): ColaboradorEntrada[] =>
  Array.from({ length: n }, (_, i) => ({ id: `${unitId}-${prefixo}-${i}`, nome: `Pessoa ${prefixo} ${i}`, cargo, unitIds: [unitId] }));

describe('quadro ideal — alocação do cargo do RH na função', () => {
  it('aloca as grafias reais do RH', () => {
    const casos: [string, string | null][] = [
      ['BALCONISTA', 'ATENDIMENTO'], ['GARCOM / GARCONETE', 'ATENDIMENTO'], ['GARÇONETE', 'ATENDIMENTO'], ['ATENDENTE', 'ATENDIMENTO'],
      ['OPERADOR DE CAIXA', 'CAIXA'], ['OPERADORA DE CAIXA', 'CAIXA'],
      ['COZINHEIRA(O)', 'COZINHA'], ['AXILIAR DE COZINHA', 'COZINHA'], ['AUX. DE COZINHA', 'COZINHA'], ['SALADEIRA (O)', 'COZINHA'], ['CHEFE DE COZINHA', 'COZINHA'],
      ['AUXILIAR DE CHURRASQUEIRO', 'CHURRASQUEIRO'], ['AUXILIAR DE PIZZAIOLO', 'PIZZARIA'],
      ['FAXINEIRA (O)', 'LIMPEZA'], ['OPERADOR DE CAMARA FRIA', 'CAMARA_FRIA'], ['AUX. OPERADOR DE CAMARA', 'CAMARA_FRIA'],
      ['JOVEM APRENDIZ - COMERCIO', 'APRENDIZ'], ['ENCARREGADA DE RESTAURANTE', 'LIDERANCA'], ['GERENTE', 'LIDERANCA'],
    ];
    for (const [cargo, esperado] of casos) expect(funcaoDoCargo(cargo), cargo).toBe(esperado);
  });

  it('o que não é função do quadro fica de fora — e "lavador de caixas" não é caixa', () => {
    for (const c of ['VIGIA', 'MOTORISTA', 'PORTEIRO (A)', 'LAVADOR DE CAIXAS', 'ESTOQUISTA', '', null, '—']) expect(funcaoDoCargo(c), String(c)).toBeNull();
  });
});

describe('quadro ideal — configuração', () => {
  it('lixo gravado vira configuração padrão; zero e função desconhecida somem', () => {
    expect(lerConfig('{{{').limite).toBe(50);
    expect(lerConfig(null).unidades).toEqual({});
    expect(normalizarQuadro({ CAIXA: 3, COZINHA: 0, XPTO: 9, LIMPEZA: -1, ATENDIMENTO: '4', CURINGA: 1.5 })).toEqual({ CAIXA: 3, ATENDIMENTO: 4 });
    const cfg = lerConfig(JSON.stringify({ unidades: { a: { CAIXA: 2 }, b: { XPTO: 1 } }, limite: 30, cicloInicio: '2026-12-01' }));
    expect(cfg).toEqual({ unidades: { a: { CAIXA: 2 } }, alocacoes: {}, limite: 30, cicloInicio: '2026-12-01' });
  });

  it('o limite recusa número quebrado, negativo e ciclo no futuro', () => {
    expect(validarLimite(50, '2026-12-01', '2026-12-08')).toEqual({ ok: true, limite: 50, cicloInicio: '2026-12-01' });
    expect(validarLimite(-1, '2026-12-01', '2026-12-08').ok).toBe(false);
    expect(validarLimite(2.5, '2026-12-01', '2026-12-08').ok).toBe(false);
    expect(validarLimite(50, '2026-12-09', '2026-12-08').ok).toBe(false);
    expect(validarLimite(50, 'ontem', '2026-12-08').ok).toBe(false);
  });
});

describe('quadro ideal — base da planilha de dezembro/2026', () => {
  it('soma as posições contadas na planilha', () => {
    const total = (nome: string) => totalDoQuadro(BASE_DEZ_2026.find((b) => b.nome.startsWith(nome))!.quadro);
    expect(total('Vivendas')).toBe(39); // "30 funcionários + 9 vagas a contratar = 39 posições"
    expect(total('Nova União')).toBe(41); // "38 funcionários + 3 vagas a contratar = 41 posições"
    expect(total('Moreira')).toBe(48);
    expect(BASE_DEZ_2026.reduce((s, b) => s + totalDoQuadro(b.quadro), 0)).toBe(298);
  });

  it('casa pela razão social do RH e não confunde a matriz com as filiais', () => {
    expect(unidadeDaBase({ name: 'COMERCIAL LINS & GUEDES LTDA (KM13)' })?.nome).toBe('KM 13');
    expect(unidadeDaBase({ name: 'COMERCIAL LINS & GUEDES LTDA (NOVA UNIÃO)' })?.nome).toBe('Nova União');
    expect(unidadeDaBase({ name: 'COMERCIAL LINS E GUEDES LTDA ME' })?.nome).toBe('Lins e Guedes (Matriz)');
    expect(unidadeDaBase({ name: 'Igarapé', rhUnitName: 'COMERCIAL LINS E GUEDES (LANCHONETE IGARAPÉ)' })?.nome).toBe('Igarapé (Lanchonete)');
    expect(unidadeDaBase({ name: 'COMERCIAL LINS & GUEDES LTDA (CENTRO DE DISTRIBUIÇÃO)' })).toBeNull();
    expect(unidadeDaBase({ name: 'COMERCIAL LINS & GUEDES LTDA (PRODUTOS)' })).toBeNull();
  });
});

describe('quadro ideal — a conta', () => {
  const unidades = [{ id: 'a', nome: 'Alfa' }, { id: 'b', nome: 'Beta' }, { id: 'c', nome: 'Gama' }, { id: 'd', nome: 'Delta' }];
  const config = { unidades: { a: { ATENDIMENTO: 10, CAIXA: 4 }, b: { ATENDIMENTO: 5, CAIXA: 2 }, c: { COZINHA: 3 } } };
  const colaboradores = [
    ...gente('a', 'BALCONISTA', 7), ...gente('a', 'OPERADOR DE CAIXA', 4), ...gente('a', 'VIGIA', 2), ...gente('a', 'ENCARREGADO DE RESTAURANTE', 1, 'ENC'),
    ...gente('b', 'BALCONISTA', 8), ...gente('b', 'OPERADOR DE CAIXA', 1),
    ...gente('c', 'COZINHEIRO(A)', 3),
    ...gente('d', 'BALCONISTA', 6),
  ];
  const posicoes = [
    { unitId: 'a', cargo: 'Balconista', codigo: 'VAGR-0001', situacao: 'ANDAMENTO' as const },
    { unitId: 'a', cargo: 'Mecânico', codigo: 'VAGR-0002', situacao: 'ANDAMENTO' as const },
    { unitId: 'b', cargo: 'Operador de caixa', codigo: 'VAGR-0003', situacao: 'CONTRATADA' as const },
  ];
  const q = montarQuadro({ unidades, colaboradores, posicoes, config, saldoDaRede: 1 });
  const de = (id: string) => q.cartoes.find((c) => c.unitId === id)!;

  it('déficit, excedente, completo e não parametrizada', () => {
    expect(de('a')).toMatchObject({ status: 'DEFICIT', ideal: 14, atual: 11, diferenca: -3, emAndamento: 2, aPedir: 1, vagasSemFuncao: 1 });
    expect(de('a').ocupacaoPct).toBe(78.6);
    expect(de('b')).toMatchObject({ status: 'EXCEDENTE', ideal: 7, atual: 9, diferenca: 2, desequilibrio: true });
    expect(de('c')).toMatchObject({ status: 'COMPLETO', diferenca: 0, ocupacaoPct: 100 });
    expect(de('d')).toMatchObject({ status: 'SEM_PARAMETRO', ideal: 0, ocupacaoPct: null, disponiveis: 0 });
  });

  it('vigia e liderança não parametrizada ficam fora da conta, mas aparecem', () => {
    expect(de('a').foraDoQuadro).toHaveLength(2); // os dois vigias
    expect(de('a').lideranca.map((p) => p.cargo)).toEqual(['ENCARREGADO DE RESTAURANTE']); // bloco próprio, fora do total
    expect(de('a').funcoes.map((l) => l.funcao)).toEqual(['ATENDIMENTO', 'CAIXA']);
  });

  describe('alocação à mão (v1.255.0)', () => {
    const enc = colaboradores.find((c) => c.cargo === 'ENCARREGADO DE RESTAURANTE')!;
    const vigia = colaboradores.find((c) => c.cargo === 'VIGIA')!;
    const balc = colaboradores.find((c) => c.unitIds[0] === 'a' && c.cargo === 'BALCONISTA')!;
    const com = (alocacoes: Record<string, Record<string, 'ATENDIMENTO' | 'CAIXA' | 'LIDERANCA' | 'FORA'>>) =>
      montarQuadro({ unidades, colaboradores, posicoes, config: { ...config, alocacoes }, saldoDaRede: 1 }).cartoes.find((c) => c.unitId === 'a')!;

    it('encarregado na carteira que faz atendimento conta em Atendimento e sai do bloco de liderança', () => {
      const c = com({ a: { [enc.id]: 'ATENDIMENTO' } });
      expect(c.lideranca).toHaveLength(0);
      expect(c.funcoes.find((l) => l.funcao === 'ATENDIMENTO')).toMatchObject({ atual: 8 });
      expect(c).toMatchObject({ atual: 12, diferenca: -2, alocadasAMao: 1 });
      const p = c.funcoes.find((l) => l.funcao === 'ATENDIMENTO')!.pessoas.find((x) => x.id === enc.id)!;
      expect(p).toMatchObject({ alocadaEm: 'ATENDIMENTO', peloCargo: 'LIDERANCA', cargo: 'ENCARREGADO DE RESTAURANTE' });
    });
    it('cargo sem função (vigia) pode ser alocado; e qualquer um pode ser tirado da conta', () => {
      expect(com({ a: { [vigia.id]: 'CAIXA' } }).funcoes.find((l) => l.funcao === 'CAIXA')!.atual).toBe(5);
      const fora = com({ a: { [balc.id]: 'FORA' } });
      expect(fora.funcoes.find((l) => l.funcao === 'ATENDIMENTO')!.atual).toBe(6);
      expect(fora.foraDoQuadro.some((p) => p.id === balc.id && p.alocadaEm === 'FORA')).toBe(true);
    });
    it('alocar em Liderança conta mesmo sem a unidade ter parametrizado Liderança — foi uma decisão', () => {
      const c = com({ a: { [balc.id]: 'LIDERANCA' } });
      expect(c.funcoes.find((l) => l.funcao === 'LIDERANCA')).toMatchObject({ ideal: 0, atual: 1 });
      expect(c.lideranca).toHaveLength(1); // o encarregado, que ninguém alocou, segue no bloco à parte
    });
    it('a alocação é POR UNIDADE: a de outra unidade não vale aqui', () => {
      expect(com({ b: { [enc.id]: 'ATENDIMENTO' } }).lideranca).toHaveLength(1);
    });
    it('lixo gravado some; alocação válida sobrevive à leitura', () => {
      const cfg = lerConfig(JSON.stringify({ unidades: {}, alocacoes: { a: { p1: 'COZINHA', p2: 'INVENTADA', p3: 'FORA' }, b: 'x', c: {} } }));
      expect(cfg.alocacoes).toEqual({ a: { p1: 'COZINHA', p3: 'FORA' } });
      expect(lerConfig('{"unidades":{}}').alocacoes).toEqual({});
    });
  });

  it('contratada não conta como em andamento; o disponível respeita o saldo da rede', () => {
    expect(de('b').emAndamento).toBe(0);
    expect(de('b').funcoes.find((l) => l.funcao === 'CAIXA')).toMatchObject({ ideal: 2, atual: 1, aPedir: 1 });
    expect(montarQuadro({ unidades, colaboradores, posicoes, config, saldoDaRede: 0 }).cartoes.find((c) => c.unitId === 'a')!.disponiveis).toBe(0);
  });

  it('consolida só as parametrizadas e ordena pelo que pede atenção', () => {
    expect(q.rede).toMatchObject({ unidades: 4, parametrizadas: 3, ideal: 24, atual: 23, diferenca: -1, deficit: 1, excedente: 1, completas: 1, semParametro: 1, faltam: 3, sobram: 2 });
    expect(q.cartoes.map((c) => c.unitId)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('sugere remanejar a mesma função de quem sobra para quem falta, já descontada a vaga aberta', () => {
    expect(q.remanejamentos).toEqual([{ funcao: 'ATENDIMENTO', label: 'Atendimento', deId: 'b', de: 'Beta', paraId: 'a', para: 'Alfa', quantidade: 2 }]);
    expect(sugerirRemanejamentos([])).toEqual([]);
  });

  it('unidade em déficit não cede gente, mesmo com sobra numa função', () => {
    const cfg = { unidades: { a: { ATENDIMENTO: 2, CAIXA: 4 }, b: { ATENDIMENTO: 5 } } };
    const r = montarQuadro({ unidades: unidades.slice(0, 2), colaboradores: [...gente('a', 'BALCONISTA', 4), ...gente('b', 'BALCONISTA', 3)], posicoes: [], config: cfg, saldoDaRede: 50 });
    expect(r.cartoes.find((c) => c.unitId === 'a')).toMatchObject({ status: 'DEFICIT', desequilibrio: true });
    expect(r.remanejamentos).toEqual([]);
  });

  it('o limite da rede desconta em andamento e contratadas, e acusa o estouro', () => {
    expect(controleDoLimite({ limite: 50, cicloInicio: '2026-12-01' }, 12, 5)).toMatchObject({ usadas: 17, saldo: 33, estourado: false });
    expect(controleDoLimite({ limite: 10, cicloInicio: '2026-12-01' }, 8, 5)).toMatchObject({ saldo: 0, estourado: true });
    expect([comSinal(2), comSinal(-3), comSinal(0)]).toEqual(['+2', '−3', '0']);
  });
});
