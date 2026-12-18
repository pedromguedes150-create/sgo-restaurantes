import { describe, it, expect } from 'vitest';
import {
  agruparCampos, assinaturaValida, campoVisivel, candidatosDaVaga, lerAcao, lerCampo, lerDetalhe, lerErroDoRh, lerListas, lerOpcao, lerResumo,
  limparValores, ordenarCandidatos, progressoDasEtapas, iniciaisDoNome, filtrarCandidatos, contagemPorEtapa, validarAcao, valorInicial, valoresAlterados, cnpjValido, type Campo,
} from '@/lib/candidatos/regras';

/**
 * CANDIDATOS DO RH — as regras puras do contrato (versão 1, 17/12/2026).
 * O RH manda a lista de campos; o SGO desenha. Nada aqui conhece um campo pelo nome.
 */
const campo = (over: Record<string, unknown> = {}): Campo => lerCampo({ chave: 'email', rotulo: 'E-mail', grupo: 'Contato', tipo: 'email', valor: null, ...over })!;
const PNG = `data:image/png;base64,${'A'.repeat(400)}`;

describe('leitura tolerante do que o RH manda', () => {
  it('candidato da lista: etapas, vaga e o selo "é com você"', () => {
    const c = lerResumo({ candidatoId: 'c1', nome: 'Fulano', cargo: 'Garçom', etapa: 'Documentação', situacao: 'Em Andamento', precisaDoGerente: true, motivo: null,
      vaga: { sgoVagaId: 'rest-vaga-12', codigoSgo: 'VAGR-0012', codigoVaga: '0025' }, etapas: [{ nome: 'Triagem Inicial', situacao: 'concluida', em: '2026-12-10T10:00:00Z' }, { nome: 'X', situacao: 'inventada' }] })!;
    expect(c.precisaDoGerente).toBe(true);
    expect(c.vaga?.sgoVagaId).toBe('rest-vaga-12');
    expect(c.etapas.map((e) => e.situacao)).toEqual(['concluida', 'pendente']);
  });
  it('sem candidatoId não é candidato; vaga nula continua nula', () => {
    expect(lerResumo({ nome: 'Sem id' })).toBeNull();
    expect(lerResumo({ candidatoId: 'c2', vaga: null })!.vaga).toBeNull();
  });
  it('tipo desconhecido vira texto; campo novo aparece sem o SGO conhecer', () => {
    const c = campo({ chave: 'campo_que_nao_existia', tipo: 'holograma', rotulo: 'Novo' });
    expect(c.tipo).toBe('texto');
    expect(c.rotulo).toBe('Novo');
    expect(c.editavel).toBe(true);
    expect(c.mostrar).toBe(true);
  });
  it('opção vem como texto solto ou objeto com chaves diferentes', () => {
    expect(lerOpcao('Manhã')).toEqual({ valor: 'Manhã', rotulo: 'Manhã' });
    expect(lerOpcao({ id: 7, nome: 'Cozinha' })).toEqual({ valor: '7', rotulo: 'Cozinha' });
    expect(lerOpcao({ value: 'a', label: 'A' })).toEqual({ valor: 'a', rotulo: 'A' });
    expect(lerListas({ ok: true, setores: [{ id: '1', nome: 'Salão' }], cargos: ['Garçom'] })).toEqual({ setores: [{ valor: '1', rotulo: 'Salão' }], cargos: [{ valor: 'Garçom', rotulo: 'Garçom' }] });
  });
  it('ação desconhecida vira botão com o nome que o RH mandou', () => {
    expect(lerAcao('avancar')).toEqual({ acao: 'avancar', rotulo: 'Avançar etapa', faltando: [] });
    expect(lerAcao({ acao: 'coisa_nova', faltando: ['CPF'] })).toEqual({ acao: 'coisa_nova', rotulo: 'coisa nova', faltando: ['CPF'] });
  });
  it('detalhe = resumo + podePreencher, campos e ações', () => {
    const d = lerDetalhe({ candidatoId: 'c1', nome: 'F', podePreencher: true, campos: [{ chave: 'cpf', tipo: 'cpf', oculto: true, preenchido: true }, { sem: 'chave' }], acoes: [{ acao: 'avancar', faltando: [] }, 'recusar'] })!;
    expect(d.podePreencher).toBe(true);
    expect(d.campos).toHaveLength(1);
    expect(d.acoes.map((a) => a.acao)).toEqual(['avancar', 'recusar']);
  });
});

describe('lista', () => {
  const xs = [
    lerResumo({ candidatoId: '1', nome: 'Zeca' })!,
    lerResumo({ candidatoId: '2', nome: 'Ana', precisaDoGerente: true, vaga: { sgoVagaId: 'rest-vaga-3' } })!,
    lerResumo({ candidatoId: '3', nome: 'Bia', vaga: { sgoVagaId: 'rest-vaga-3' } })!,
  ];
  it('"é com você" vem primeiro; depois por nome', () => {
    expect(ordenarCandidatos(xs).map((c) => c.nome)).toEqual(['Ana', 'Bia', 'Zeca']);
  });
  it('os candidatos de uma vaga saem pelo sgoVagaId dela', () => {
    expect(candidatosDaVaga(xs, 'rest-vaga-3').map((c) => c.candidatoId)).toEqual(['2', '3']);
    expect(candidatosDaVaga(xs, 'vaga-3')).toEqual([]);
  });
});

describe('formulário montado pelos campos', () => {
  it('campo oculto abre vazio e SÓ vai se o gerente digitou', () => {
    const cpf = campo({ chave: 'cpf', tipo: 'cpf', oculto: true, preenchido: true, valor: null });
    expect(valorInicial(cpf)).toBe('');
    expect(valoresAlterados([cpf], { cpf: '' })).toEqual({});
    expect(valoresAlterados([cpf], { cpf: '52998224725' })).toEqual({ cpf: '52998224725' });
  });
  it('manda só o que mudou; não editável e escondido nunca vão', () => {
    const a = campo({ chave: 'email', valor: 'a@b.com' });
    const b = campo({ chave: 'tel', tipo: 'telefone', valor: '31' });
    const travado = campo({ chave: 'nome', valor: 'X', editavel: false });
    const escondido = campo({ chave: 'conjuge', valor: '', mostrar: false, mostrarSe: { campo: 'casado', valor: true } });
    const casado = campo({ chave: 'casado', tipo: 'sim_nao', valor: false });
    const v = { email: 'novo@b.com', tel: '31', nome: 'Y', conjuge: 'Maria', casado: false };
    expect(valoresAlterados([a, b, travado, escondido, casado], v)).toEqual({ email: 'novo@b.com' });
    expect(valoresAlterados([escondido, casado], { conjuge: 'Maria', casado: true })).toEqual({ conjuge: 'Maria', casado: true });
  });
  it('mostrarSe olha o valor DIGITADO do outro campo', () => {
    const c = campo({ chave: 'conjuge', mostrar: false, mostrarSe: { campo: 'casado', valor: true } });
    expect(campoVisivel(c, { casado: false })).toBe(false);
    expect(campoVisivel(c, { casado: true })).toBe(true);
    expect(campoVisivel(campo({ mostrar: false }), {})).toBe(false);
  });
  it('agrupa por grupo, na ordem em que o RH mandou', () => {
    const gs = agruparCampos([campo({ chave: 'a', grupo: 'Dados pessoais' }), campo({ chave: 'b', grupo: 'Contato' }), campo({ chave: 'c', grupo: 'Dados pessoais' })]);
    expect(gs.map((g) => [g.nome, g.campos.length])).toEqual([['Dados pessoais', 2], ['Contato', 1]]);
  });
  it('o que vem do navegador é limpo: só chaves simples, texto curto e linhas de lista', () => {
    expect(limparValores({ email: ' a@b.com ', casado: true, dependentes: [{ nome: ' Zé ' }] })).toEqual({ email: 'a@b.com', casado: true, dependentes: [{ nome: 'Zé' }] });
    expect(limparValores({ 'chave com espaço': 'x' })).toBeNull();
    expect(limparValores({ a: { b: 1 } })).toBeNull();
    expect(limparValores({ a: 'x'.repeat(2001) })).toBeNull();
  });
});

describe('ações', () => {
  it('recusar exige motivo com pelo menos 5 letras', () => {
    expect(validarAcao({ acao: 'recusar', motivo: '1234 !!' }).ok).toBe(false);
    expect(validarAcao({ acao: 'recusar', motivo: 'Não compareceu' })).toEqual({ ok: true, corpo: { acao: 'recusar', motivo: 'Não compareceu' } });
  });
  it('avançar leva a etapa que está na tela', () => {
    expect(validarAcao({ acao: 'avancar' }).ok).toBe(false);
    expect(validarAcao({ acao: 'avancar', etapaAtual: 'Documentação' })).toEqual({ ok: true, corpo: { acao: 'avancar', etapaAtual: 'Documentação' } });
  });
  it('aprovar exige a assinatura em PNG/JPG de até 500 KB', () => {
    expect(validarAcao({ acao: 'aprovar_entrevista_tecnica' }).ok).toBe(false);
    expect(validarAcao({ acao: 'aprovar_entrevista_tecnica', assinatura: PNG }).ok).toBe(true);
    expect(assinaturaValida('data:image/svg+xml;base64,AAAA')).toBe(false);
    expect(assinaturaValida(`data:image/png;base64,${'A'.repeat(700_000)}`)).toBe(false);
  });
  it('unidade, gerente e valores NUNCA saem do pedido de ação', () => {
    const r = validarAcao({ acao: 'avancar', etapaAtual: 'Exames', unidadeCnpj: '00000000000000', gerente: { nome: 'Outro' } });
    expect(r.ok && Object.keys(r.corpo)).toEqual(['acao', 'etapaAtual']);
  });
});

describe('erros do RH', () => {
  it('409 = a etapa mudou, recarregar', () => {
    const e = lerErroDoRh(409, { ok: false, error: 'etapa diferente' });
    expect(e.recarregar).toBe(true);
    expect(e.error).toMatch(/etapa mudou/);
  });
  it('422 traz os erros por campo e o que falta', () => {
    const e = lerErroDoRh(422, { error: 'Confira', erros: { cpf: 'CPF inválido' }, faltando: ['RG'] });
    expect(e).toMatchObject({ status: 422, error: 'Confira', erros: { cpf: 'CPF inválido' }, faltando: ['RG'] });
  });
  it('401 é problema do SGO (token), não do gerente — e o texto do RH não vaza', () => {
    const e = lerErroDoRh(401, { error: 'token xyz inválido' });
    expect(e.status).toBe(502);
    expect(e.error).not.toMatch(/xyz/);
  });
  it('404 = não é desta unidade; 5xx = tentar de novo', () => {
    expect(lerErroDoRh(404, {}).status).toBe(404);
    expect(lerErroDoRh(503, 'html').error).toMatch(/fora do ar/);
  });
});

describe('apresentação da lista (v1.254.1)', () => {
  const c = (id: string, over: Record<string, unknown> = {}) => ({ ...lerResumo({ candidatoId: id, nome: `Pessoa ${id}`, etapas: [{ nome: 'Triagem', situacao: 'concluida' }, { nome: 'Documentação', situacao: 'atual' }, { nome: 'Exames', situacao: 'pendente' }], ...over })!, unitName: 'Moreira' });
  it('progresso = concluídas ÷ total; a atual é a primeira em andamento', () => {
    expect(progressoDasEtapas(c('1').etapas)).toEqual({ feitas: 1, total: 3, pct: 33, atual: 'Documentação' });
    expect(progressoDasEtapas([])).toEqual({ feitas: 0, total: 0, pct: 0, atual: '' });
  });
  it('iniciais: primeiro e último nome', () => {
    expect(iniciaisDoNome('maria exemplo da silva')).toBe('MS');
    expect(iniciaisDoNome('Júlia')).toBe('J');
    expect(iniciaisDoNome('  ')).toBe('?');
  });
  it('busca sem acento por nome, cargo ou unidade; etapa e "é com você" se somam', () => {
    const xs = [c('1', { nome: 'Ângela Maria', cargo: 'Faxineira', etapa: 'Exames' }), c('2', { nome: 'Daniel', cargo: 'Atendente', etapa: 'Documentação', precisaDoGerente: true })];
    const f = { busca: '', etapa: '', soComVoce: false };
    expect(filtrarCandidatos(xs, { ...f, busca: 'angela faxin' }).map((x) => x.candidatoId)).toEqual(['1']);
    expect(filtrarCandidatos(xs, { ...f, busca: 'moreira' })).toHaveLength(2);
    expect(filtrarCandidatos(xs, { ...f, etapa: 'Exames' }).map((x) => x.candidatoId)).toEqual(['1']);
    expect(filtrarCandidatos(xs, { ...f, soComVoce: true }).map((x) => x.candidatoId)).toEqual(['2']);
    expect(filtrarCandidatos(xs, { busca: 'daniel', etapa: 'Exames', soComVoce: false })).toEqual([]);
  });
  it('contagem por etapa sai na ordem do processo, não na alfabética', () => {
    const xs = [c('1', { etapa: 'Exames' }), c('2', { etapa: 'Documentação' }), c('3', { etapa: 'Exames' })];
    expect(contagemPorEtapa(xs)).toEqual([{ etapa: 'Documentação', qtd: 1 }, { etapa: 'Exames', qtd: 2 }]);
  });
});

it('CNPJ: 14 números, com ou sem máscara', () => {
  expect(cnpjValido('11.222.333/0001-81')).toBe(true);
  expect(cnpjValido('112223330001')).toBe(false);
  expect(cnpjValido(null)).toBe(false);
});
