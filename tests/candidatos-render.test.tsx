import { describe, it, expect, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: () => {}, push: () => {}, replace: () => {} }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/modulos/candidatos/u1/c1',
}));

import React from 'react';
import { renderToString } from 'react-dom/server';
import { CandidatoClient, CorpoDaFicha } from '@/components/candidatos/candidato-client';
import { LinhaDeEtapas } from '@/components/candidatos/linha-de-etapas';
import { ListaDeCandidatos } from '@/components/candidatos/lista-candidatos';
import { agruparCampos, campoVisivel, lerDetalhe, valorInicial } from '@/lib/candidatos/regras';
import { readFileSync } from 'node:fs';

/** A tela do candidato é desenhada com o que o RH manda — nenhum campo é fixo no código. */
const detalhe = (over: Record<string, unknown> = {}) => lerDetalhe({
  candidatoId: 'c1', nome: 'Fulano de Tal', cargo: 'Garçom', etapa: 'Documentação', situacao: 'Em Andamento', precisaDoGerente: true, podePreencher: true,
  etapas: [{ nome: 'Triagem Inicial', situacao: 'concluida', em: '2026-12-10T10:00:00Z' }, { nome: 'Documentação', situacao: 'atual' }, { nome: 'Exames', situacao: 'pendente' }],
  campos: [
    { chave: 'cpf', rotulo: 'CPF', grupo: 'Dados pessoais', tipo: 'cpf', valor: null, preenchido: true, oculto: true },
    { chave: 'email', rotulo: 'E-mail', grupo: 'Contato', tipo: 'email', valor: 'a@b.com' },
    { chave: 'pis', rotulo: 'PIS', grupo: 'Dados pessoais', tipo: 'texto', valor: null, faltando: true, precisaParaExame: true },
    { chave: 'setor_id', rotulo: 'Setor', grupo: 'Trabalho', tipo: 'opcao', lista: 'setores', valor: '2' },
    { chave: 'conjuge', rotulo: 'Cônjuge', grupo: 'Dados pessoais', tipo: 'texto', mostrar: false, mostrarSe: { campo: 'casado', valor: true } },
    { chave: 'campo_do_futuro', rotulo: 'Campo que o RH criou ontem', grupo: 'Novidades', tipo: 'tipo_novo', valor: 'x' },
  ],
  acoes: [{ acao: 'avancar', faltando: ['PIS', 'Comprovante de endereço'] }, { acao: 'recusar', faltando: [] }],
  ...over,
})!;
const html = (over: Record<string, unknown> = {}, podeEditar = true) =>
  renderToString(<CandidatoClient inicial={detalhe(over)} listas={{ setores: [{ valor: '2', rotulo: 'Salão' }] }} unidadeId="u1" podeEditar={podeEditar} />);

/** A ficha abre numa JANELA (fechada ao renderizar): o miolo é testado direto. */
const ficha = (over: Record<string, unknown> = {}) => {
  const d = detalhe(over);
  const valores = Object.fromEntries(d.campos.map((c) => [c.chave, valorInicial(c)]));
  return renderToString(<CorpoDaFicha grupos={agruparCampos(d.campos.filter((c) => campoVisivel(c, valores)))} valores={valores} onChange={() => {}} erros={{}} listas={{ setores: [{ valor: '2', rotulo: 'Salão' }] }} desligado={false} />);
};

describe('Candidato — ficha montada pelos campos do RH', () => {
  it('agrupa por grupo e mostra campo novo do RH sem o SGO conhecer', () => {
    const h = ficha();
    expect((h.match(/data-testid="grupo-da-ficha"/g) ?? []).length).toBe(4);
    expect(h).toContain('Campo que o RH criou ontem');
    expect(h).toContain('data-testid="campo-campo_do_futuro"');
  });
  it('campo oculto abre vazio com o aviso "já preenchido"', () => {
    const h = ficha();
    expect(h).toContain('data-testid="ja-preenchido"');
    expect(h).toContain('Só digite se for corrigir');
  });
  it('campo faltando é marcado; o necessário para o exame é dito', () => {
    const h = ficha();
    expect(h).toMatch(/data-testid="campo-pis" data-faltando="true"/);
    expect(h).toContain('Falta preencher.');
    expect(h).toContain('necessário para o exame');
  });
  it('mostrarSe: o campo dependente não aparece enquanto a condição não vale', () => {
    expect(ficha()).not.toContain('data-testid="campo-conjuge"');
  });
  it('opção de /listas aparece pelo rótulo', () => {
    expect(ficha()).toContain('Salão');
  });
});

describe('Candidato — ações', () => {
  it('um botão por ação; com "faltando" o botão fica desligado e a lista embaixo', () => {
    const h = html();
    expect(h).toMatch(/data-testid="acao-avancar"[^>]*disabled/);
    expect(h).toContain('data-testid="falta-avancar"');
    expect(h).toContain('Comprovante de endereço');
    /* Documentação não é a Entrevista Técnica: recusar não aparece, mesmo o RH mandando. */
    expect(h).not.toMatch(/data-testid="acao-recusar"/);
    const naEntrevista = html({ etapa: 'Entrevista Técnica', etapas: [{ nome: 'Documentação', situacao: 'concluida' }, { nome: 'Entrevista Técnica', situacao: 'atual' }] });
    expect(naEntrevista).toMatch(/data-testid="acao-recusar"/);
    expect(naEntrevista).not.toMatch(/data-testid="acao-recusar"[^>]*disabled/);
  });
  it('quem só consulta não vê ações nem o botão de salvar', () => {
    const h = html({}, false);
    expect(h).not.toMatch(/data-testid="acao-/);
    expect(h).toContain('Ver ficha');
  });
  it('etapa que é só do RH (podePreencher falso): ficha em leitura', () => {
    const h = html({ podePreencher: false, acoes: [] });
    expect(h).toContain('Ver ficha');
    expect(h).not.toContain('Preencher ficha');
  });
});

describe('lista de candidatos (v1.254.1)', () => {
  const item = (id: string, nome: string, over: Record<string, unknown> = {}) => ({ ...lerDetalhe({ candidatoId: id, nome, cargo: 'Atendente', etapa: 'Documentação', etapas: [{ nome: 'Triagem', situacao: 'concluida' }, { nome: 'Documentação', situacao: 'atual' }], ...over })!, unitId: 'u1', unitName: 'Moreira' });
  const lista = (encerrados = false) => renderToString(<ListaDeCandidatos candidatos={[item('1', 'Ana Luisa', { precisaDoGerente: true }), item('2', 'Bruno Dias', { etapa: 'Exames', vaga: { codigoSgo: 'VAGR-0007' } })]} encerrados={encerrados} variasUnidades />);
  it('os que dependem do gerente ficam num bloco próprio, acima dos que estão com o RH', () => {
    const h = lista();
    expect(h.indexOf('data-testid="bloco-com-voce"')).toBeGreaterThan(-1);
    expect(h.indexOf('data-testid="bloco-com-voce"')).toBeLessThan(h.indexOf('data-testid="bloco-acompanhando"'));
    expect(h).toContain('Com o RH — só acompanhar');
  });
  it('cartão: iniciais, cargo · unidade, vaga, progresso e o link com a unidade', () => {
    const h = lista();
    expect(h).toContain('>AL<');
    expect(h).toContain('Atendente · Moreira');
    expect(h).toMatch(/Vaga <!-- -->VAGR-0007|Vaga VAGR-0007/);
    expect(h).toMatch(/1<!-- --> de <!-- -->2<!-- --> etapas concluídas|1 de 2 etapas concluídas/);
    expect(h).toContain('href="/modulos/candidatos/u1/1"');
  });
  it('busca e filtros por etapa com contagem; em Encerrados não há bloco "é com você"', () => {
    const h = lista();
    expect(h).toContain('data-testid="busca-de-candidato"');
    expect(h).toContain('data-testid="filtros-de-etapa"');
    expect(h).toContain('data-testid="filtro-com-voce"');
    expect(lista(true)).not.toContain('data-testid="bloco-com-voce"');
  });
});

it('ficha: cada grupo diz quantos campos faltam', () => {
  const h = ficha();
  expect(h).toContain('data-testid="grupo-faltando"');
  expect(h).toContain('completo');
});

it('linha de etapas: compacta no cartão, com nome e data no detalhe', () => {
  const e = detalhe().etapas;
  expect(renderToString(<LinhaDeEtapas etapas={e} compacta />)).toMatch(/data-situacao="concluida".*data-situacao="atual".*data-situacao="pendente"/s);
  expect(renderToString(<LinhaDeEtapas etapas={e} />)).toContain('10/12/2026');
});

describe('fonte — o que o contrato proíbe', () => {
  const rh = readFileSync('src/lib/candidatos/rh.ts', 'utf8');
  const rotas = readFileSync('src/app/api/candidatos/[unidade]/[id]/route.ts', 'utf8') + readFileSync('src/app/api/candidatos/route.ts', 'utf8');
  it('o CNPJ e o nome do gerente saem do servidor, nunca do corpo', () => {
    expect(rh).toContain('gerente: { nome: user.name }');
    expect(rh).not.toMatch(/dados\.unidadeCnpj|b\.unidadeCnpj|dados\.gerente/);
  });
  it('nenhum valor da ficha vai para log nem para o banco', () => {
    expect(rh + rotas).not.toMatch(/console\.(log|error|warn)/);
    expect(rh).not.toMatch(/prisma\.\w+\.(create|update|upsert)/);
    expect(rh).toContain('metadata: { campos: Object.keys(valores) }');
  });
  it('a tela não tem lista de campos fixa', () => {
    const tela = readFileSync('src/components/candidatos/candidato-client.tsx', 'utf8');
    expect(tela).not.toMatch(/['"](cpf|rg|pis|setor_id|data_nascimento)['"]\s*[:,\]]/);
  });
});

describe('v1.256.0 — a tela em passos', () => {
  it('um cartão por etapa, aberto no passo em que o candidato está', () => {
    const h = html();
    expect((h.match(/data-testid="passo"/g) ?? []).length).toBe(3);
    expect(h).toMatch(/data-testid="passo" data-situacao="atual" data-aberto="true"/);
    expect((h.match(/<details open=""/g) ?? []).length).toBe(1);
    expect(h).toContain('o candidato está aqui');
  });
  it('avançar diz para onde vai; a ficha é um botão que abre a janela', () => {
    const h = html({ acoes: [{ acao: 'avancar', faltando: [] }] });
    expect(h).toMatch(/data-testid="acao-avancar"[^>]*>Enviar para <!-- -->Exames|data-testid="acao-avancar"[^>]*>Enviar para Exames/);
    expect(h).toContain('data-testid="abrir-ficha"');
    expect(h).toContain('data-testid="barra-de-acoes"');
    expect(h).not.toContain('data-testid="ficha-do-candidato"');
  });
  it('reprovado: só o selo na lista, sem a etapa em que foi', () => {
    const c = { ...lerDetalhe({ candidatoId: '9', nome: 'Caio Lima', etapa: 'Entrevista Técnica', situacao: 'Reprovado', etapas: [{ nome: 'Triagem', situacao: 'concluida' }, { nome: 'Entrevista Técnica', situacao: 'reprovada' }] })!, unitId: 'u1', unitName: 'Moreira' };
    const h = renderToString(<ListaDeCandidatos candidatos={[c]} encerrados variasUnidades={false} />);
    expect(h).toContain('data-testid="selo-reprovado"');
    expect(h).not.toContain('Entrevista Técnica');
    expect(h).not.toContain('data-situacao="reprovada"');
  });
  it('fonte: a unidade vai no CAMINHO da chamada e a assinatura sai sem o prefixo', () => {
    const tela = readFileSync('src/components/candidatos/candidato-client.tsx', 'utf8');
    expect(tela).toContain('/api/candidatos/${encodeURIComponent(unidadeId)}/${encodeURIComponent(cand.candidatoId)}');
    expect(tela).not.toMatch(/\?unidade=/);
    expect(tela).toContain('semPrefixoDaImagem(assinatura)');
  });
});
