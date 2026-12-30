import { describe, it, expect } from 'vitest';
import { colaboradorQuePreenche, curriculoEhDele, deveAvisar, escolherVaga, faseDoCandidato, inicioDoProcesso, ocupaLugar, situarVaga, type CandidatoLido, type VagaParaLigar } from '@/lib/vagas/vaga-candidatos';
import { numeroDaVaga, TIPOS_DE_EVENTO } from '@/lib/vagas/regras';

/**
 * VAGA ⇄ CANDIDATO (v1.261.0 — item 19 do padrão do RH): "o candidato está em
 * processo e a vaga está parada". A fase, qual vaga ele preenche e onde a vaga fica.
 */
const etapa = (nome: string, situacao = 'atual', em: string | null = null) => ({ nome, situacao, em });
const cand = (p: Partial<CandidatoLido> = {}): CandidatoLido & { unitId: string } => ({
  candidatoId: 'c1', nome: 'Maria Souza Lima', cargo: 'Garçom', etapa: '', situacao: 'Em Andamento', reprovado: false, etapas: [], encerrado: false, sgoVagaId: null, unitId: 'u1', ...p,
});
const vaga = (p: Partial<VagaParaLigar> = {}): VagaParaLigar => ({ id: 'v1', number: 12, unitId: 'u1', status: 'APROVADA', createdAt: '2026-12-01T12:00:00.000Z', quantidade: 1, cargos: ['Garçom'], curriculos: [], ...p });

describe('fase do candidato (pelos nomes das etapas do RH)', () => {
  it('lê a etapa atual', () => {
    expect(faseDoCandidato(cand({ etapas: [etapa('Triagem')] }))).toBe('SELECAO');
    expect(faseDoCandidato(cand({ etapas: [etapa('Entrevista Técnica')] }))).toBe('ENTREVISTA');
    expect(faseDoCandidato(cand({ etapas: [etapa('Documentação')] }))).toBe('APROVADO');
    expect(faseDoCandidato(cand({ etapas: [etapa('Exames')] }))).toBe('ADMISSAO');
    expect(faseDoCandidato(cand({ etapas: [etapa('Aprovação Final')] }))).toBe('ADMISSAO');
    expect(faseDoCandidato(cand({ etapa: 'Admissão' }))).toBe('ADMISSAO');
  });
  it('entrevista técnica só quando é a ÚNICA etapa atual', () => {
    expect(faseDoCandidato(cand({ etapas: [etapa('Entrevista Técnica'), etapa('Consulta cadastral')] }))).toBe('SELECAO');
  });
  it('encerrado: contratado, saiu, ou texto que o SGO não entende = nulo', () => {
    expect(faseDoCandidato(cand({ encerrado: true, situacao: 'Contratado' }))).toBe('CONTRATADO');
    expect(faseDoCandidato(cand({ encerrado: true, situacao: 'Admitido' }))).toBe('CONTRATADO');
    for (const s of ['Reprovado', 'Recusado pelo gerente', 'Cancelado', 'Desistência', 'Banco de talentos']) expect(faseDoCandidato(cand({ encerrado: true, situacao: s }))).toBe('SAIU');
    expect(faseDoCandidato(cand({ encerrado: true, situacao: 'Arquivado' }))).toBeNull();
    expect(faseDoCandidato(cand({ reprovado: true }))).toBe('SAIU');
  });
  it('só aprovado, em admissão e contratado ocupam lugar', () => {
    expect(['SELECAO', 'ENTREVISTA', 'APROVADO', 'ADMISSAO', 'CONTRATADO', 'SAIU', null].map((f) => ocupaLugar(f))).toEqual([false, false, true, true, true, false, false]);
  });
});

describe('qual vaga o candidato preenche: MANUAL → RH → AUTO', () => {
  const nenhum = {};
  it('a escolha manual vence o que o RH mandou', () => {
    const vs = [vaga(), vaga({ id: 'v2', number: 13 })];
    const r = escolherVaga(cand({ sgoVagaId: 'rest-vaga-13' }), 'SELECAO', vs, { vagaId: 'v1', origem: 'MANUAL', fase: 'SELECAO' }, nenhum, numeroDaVaga);
    expect(r).toEqual({ vagaId: 'v1', origem: 'MANUAL' });
  });
  it('o que o RH mandou vale, conferido como da MESMA unidade; prefixo de outro sistema não vale', () => {
    const vs = [vaga(), vaga({ id: 'v9', number: 13, unitId: 'outra' })];
    expect(escolherVaga(cand({ sgoVagaId: 'rest-vaga-12', cargo: 'Outro cargo' }), 'SELECAO', vs, null, nenhum, numeroDaVaga)).toEqual({ vagaId: 'v1', origem: 'RH' });
    expect(escolherVaga(cand({ sgoVagaId: 'rest-vaga-13', cargo: 'Outro cargo' }), 'SELECAO', vs, null, nenhum, numeroDaVaga)).toBeNull();
    expect(escolherVaga(cand({ sgoVagaId: 'vaga-12', cargo: 'Outro cargo' }), 'SELECAO', vs, null, nenhum, numeroDaVaga)).toBeNull();
  });
  it('AUTO: mesma unidade e mesmo cargo — a que tem o currículo dele, senão a mais antiga com lugar', () => {
    const antiga = vaga({ id: 'v1', createdAt: '2026-11-01T12:00:00.000Z' });
    const nova = vaga({ id: 'v2', number: 13, createdAt: '2026-12-01T12:00:00.000Z', curriculos: ['Maria_Lima_curriculo.pdf'] });
    expect(escolherVaga(cand(), 'SELECAO', [antiga, nova], null, nenhum, numeroDaVaga)).toEqual({ vagaId: 'v2', origem: 'AUTO' });
    expect(escolherVaga(cand({ nome: 'João Pereira' }), 'SELECAO', [antiga, nova], null, nenhum, numeroDaVaga)).toEqual({ vagaId: 'v1', origem: 'AUTO' });
    /* A mais antiga cheia: vai para a seguinte. */
    expect(escolherVaga(cand({ nome: 'João Pereira' }), 'APROVADO', [antiga, nova], null, { v1: 1 }, numeroDaVaga)).toEqual({ vagaId: 'v2', origem: 'AUTO' });
    /* Cargo diferente ou acento/caixa: igual só no cargo normalizado. */
    expect(escolherVaga(cand({ cargo: 'GARCOM' }), 'SELECAO', [antiga], null, nenhum, numeroDaVaga)?.vagaId).toBe('v1');
    expect(escolherVaga(cand({ cargo: 'Cozinheiro' }), 'SELECAO', [antiga], null, nenhum, numeroDaVaga)).toBeNull();
  });
  it('a ligação que ainda vale não muda de lugar', () => {
    const vs = [vaga({ id: 'v1', createdAt: '2026-11-01T12:00:00.000Z' }), vaga({ id: 'v2', number: 13 })];
    expect(escolherVaga(cand(), 'APROVADO', vs, { vagaId: 'v2', origem: 'AUTO', fase: 'SELECAO' }, nenhum, numeroDaVaga)).toEqual({ vagaId: 'v2', origem: 'AUTO' });
  });
  it('quem saiu (ou fase nula) não ganha ligação nova; vaga concluída não recebe AUTO', () => {
    expect(escolherVaga(cand(), 'SAIU', [vaga()], null, nenhum, numeroDaVaga)).toBeNull();
    expect(escolherVaga(cand(), null, [vaga()], null, nenhum, numeroDaVaga)).toBeNull();
    expect(escolherVaga(cand(), 'SELECAO', [vaga({ status: 'CONCLUIDA' })], null, nenhum, numeroDaVaga)).toBeNull();
  });
  it('contratado cujo processo começou ANTES da vaga não liga sozinho; em admissão há 15 dias de folga', () => {
    const v = vaga({ createdAt: '2026-12-10T12:00:00.000Z' });
    const antes = [etapa('Triagem', 'concluida', '2026-11-20T12:00:00.000Z')];
    const dentroDaFolga = [etapa('Triagem', 'concluida', '2026-11-28T12:00:00.000Z')];
    const depois = [etapa('Triagem', 'concluida', '2026-12-11T12:00:00.000Z')];
    expect(escolherVaga(cand({ etapas: antes, encerrado: true }), 'CONTRATADO', [v], null, nenhum, numeroDaVaga)).toBeNull();
    expect(escolherVaga(cand({ etapas: depois, encerrado: true }), 'CONTRATADO', [v], null, nenhum, numeroDaVaga)?.origem).toBe('AUTO');
    expect(escolherVaga(cand({ etapas: dentroDaFolga }), 'ADMISSAO', [v], null, nenhum, numeroDaVaga)?.origem).toBe('AUTO');
    expect(escolherVaga(cand({ etapas: antes }), 'ADMISSAO', [v], null, nenhum, numeroDaVaga)).toBeNull();
    /* Sem a data do processo (o RH não mandou `em`), contratado não liga sozinho. */
    expect(escolherVaga(cand({ encerrado: true }), 'CONTRATADO', [v], null, nenhum, numeroDaVaga)).toBeNull();
    expect(inicioDoProcesso(antes)).toBe('2026-11-20T12:00:00.000Z');
  });
  it('o currículo é dele com primeiro nome + um sobrenome; nunca só pelo primeiro nome', () => {
    expect(curriculoEhDele('CV - Maria Souza.pdf', 'Maria Souza Lima')).toBe(true);
    expect(curriculoEhDele('maria.pdf', 'Maria Souza Lima')).toBe(false);
    expect(curriculoEhDele('Maria Santos.pdf', 'Maria Souza Lima')).toBe(false);
    expect(curriculoEhDele('curriculo.pdf', 'Maria de Souza')).toBe(false);
  });
});

describe('onde a vaga está, pelos candidatos', () => {
  const v = (p: Partial<Parameters<typeof situarVaga>[0]> = {}) => ({ quantidade: 2, rhSituacao: 'vaga_numerada', rhSituacaoEm: '2026-12-05T12:00:00.000Z', rhSituacaoOrigem: 'RH', ...p });
  const l = (fase: string | null, nome = 'Ana', faseEm = '2026-12-10T12:00:00.000Z', col = false) => ({ fase, nome, faseEm, preenchidoPorColaborador: col });
  it('o candidato mais adiantado entre os que faltam diz a etapa', () => {
    expect(situarVaga(v(), [l('SELECAO')]).situacao).toBe('em_selecao');
    expect(situarVaga(v(), [l('SELECAO'), l('APROVADO', 'Bia')])).toMatchObject({ situacao: 'candidato_aprovado', gravar: true, candidato: 'Bia' });
    expect(situarVaga(v(), [l('ADMISSAO'), l('APROVADO')]).situacao).toBe('em_admissao');
  });
  it('todos os lugares com contratado = concluída; parte contratada e ninguém em processo = segue aberta', () => {
    expect(situarVaga(v(), [l('CONTRATADO'), l('CONTRATADO', 'Bia')])).toMatchObject({ situacao: 'concluida', gravar: true, lugares: { pedidos: 2, ocupados: 2, contratados: 2 } });
    expect(situarVaga(v(), [l('CONTRATADO')])).toMatchObject({ situacao: null, gravar: false, lugares: { contratados: 1 } });
    expect(situarVaga(v(), [l('CONTRATADO'), l('SELECAO', 'Bia')]).situacao).toBe('em_selecao');
  });
  it('quem já está em Colaboradores conta como contratado', () => {
    expect(situarVaga(v({ quantidade: 1 }), [l('ADMISSAO', 'Ana', '2026-12-10T12:00:00.000Z', true)]).situacao).toBe('concluida');
  });
  it('mesma situação não regrava; ninguém ligado não diz nada', () => {
    expect(situarVaga(v({ rhSituacao: 'em_selecao' }), [l('SELECAO')]).gravar).toBe(false);
    expect(situarVaga(v(), [])).toMatchObject({ situacao: null, gravar: false });
    expect(situarVaga(v(), [l('SAIU'), l(null)]).situacao).toBeNull();
  });
  it('um passo mais adiantado do RH só é desfeito se alguém saiu ou foi contratado DEPOIS dele', () => {
    const doRh = v({ rhSituacao: 'candidato_aprovado', rhSituacaoEm: '2026-12-12T12:00:00.000Z' });
    expect(situarVaga(doRh, [l('SELECAO')]).gravar).toBe(false);
    expect(situarVaga(doRh, [l('SELECAO'), l('SAIU', 'Bia', '2026-12-13T12:00:00.000Z')]).gravar).toBe(true);
    expect(situarVaga(doRh, [l('SELECAO'), l('SAIU', 'Bia', '2026-12-11T12:00:00.000Z')]).gravar).toBe(false);
    /* O passo que a própria rotina gravou acompanha os candidatos. */
    expect(situarVaga({ ...doRh, rhSituacaoOrigem: 'CANDIDATOS' }, [l('SELECAO')]).gravar).toBe(true);
  });
});

describe('avisos e Colaboradores', () => {
  it('a primeira leitura de uma unidade só avisa movimento de até 3 dias', () => {
    const agora = new Date('2026-12-30T12:00:00.000Z');
    expect(deveAvisar(false, null, agora)).toBe(true);
    expect(deveAvisar(true, '2026-12-29T12:00:00.000Z', agora)).toBe(true);
    expect(deveAvisar(true, '2026-12-20T12:00:00.000Z', agora)).toBe(false);
    expect(deveAvisar(true, null, agora)).toBe(false);
  });
  it('lugar preenchido por colaborador: nome EXATO, um só, admitido depois do começo do processo', () => {
    const ks = [{ id: 'k1', nome: 'MARIA SOUZA LIMA', admissao: '2026-12-20' }, { id: 'k2', nome: 'Maria Souza', admissao: '2026-12-20' }];
    expect(colaboradorQuePreenche('Maria Souza Lima', '2026-12-01T12:00:00.000Z', ks)).toBe('k1');
    expect(colaboradorQuePreenche('Maria Souza Lim', '2026-12-01T12:00:00.000Z', ks)).toBeNull();
    expect(colaboradorQuePreenche('Maria Souza Lima', '2026-12-25T12:00:00.000Z', ks)).toBeNull();
    expect(colaboradorQuePreenche('Maria Souza Lima', null, ks)).toBeNull();
    expect(colaboradorQuePreenche('Maria Souza Lima', '2026-12-01T12:00:00.000Z', [...ks, { id: 'k3', nome: 'Maria Souza Lima', admissao: '2026-12-21' }])).toBeNull();
  });
  it('os tipos de evento novos cabem em 30 caracteres', () => {
    for (const t of ['CANDIDATO_LIGADO', 'CANDIDATO_SAIU', 'CANDIDATO_VAGA']) { expect(TIPOS_DE_EVENTO).toContain(t); expect(t.length).toBeLessThanOrEqual(30); }
  });
});
