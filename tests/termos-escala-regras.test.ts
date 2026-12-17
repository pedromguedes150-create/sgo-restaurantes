import { describe, it, expect } from 'vitest';
import {
  dataDeAplicacao, descreverEscala, limiteParaAssinar, MODELO_SUGERIDO, prazoVencido, precisaDeTermo, preencherModelo,
  situacaoDoDocumento, situacaoDoSignatario, validarModelo, cpfFormatado, cnpjFormatado, DIAS_PARA_ASSINAR,
} from '@/lib/termos-escala/regras';
import { gerarPdfDoTermo, quebrarPorLargura, larguraDoTexto } from '@/lib/termos-escala/termo-pdf';

/**
 * TERMO DE MUDANÇA DE HORÁRIO (v1.253.0) — as regras puras.
 * O horário só muda depois das DUAS assinaturas; o resto decorre disso.
 */
const base = { tipoNome: '6x1 Tarde', workDays: 6, offDays: 1, offMode: 'FIXED_WEEKLY' as const, weeklyOffDay: 4, sundayOfMonth: null, anchorDate: null, startTime: '14:00', breakTime: '18:00', endTime: '22:00' };

describe('A escala em uma frase', () => {
  it('semanal: ciclo, folga, horário e intervalo', () => {
    expect(descreverEscala(base)).toBe('escala 6x1, folga quinta, das 14:00h às 22:00h, com intervalo para repouso e alimentação a partir das 18:00h');
  });
  it('12x36: o dia de trabalho de referência entra no texto, e não um dia fixo de folga', () => {
    const t = descreverEscala({ ...base, workDays: 1, offDays: 1, offMode: 'CYCLE_ONLY', weeklyOffDay: null, anchorDate: '2026-12-17', startTime: '18:00', endTime: '06:00', breakTime: null });
    expect(t).toContain('escala 1x1');
    expect(t).toContain('17/12/2026');
    expect(t).not.toContain('folga');
  });
  it('sem horário cadastrado, não inventa horário', () => {
    expect(descreverEscala({ ...base, startTime: null, endTime: null, breakTime: null })).toBe('escala 6x1, folga quinta');
  });
});

describe('Quando a mudança precisa de termo', () => {
  const sim = { integracaoLigada: true, temEscalaVigente: true, textoDe: 'a', textoPara: 'b', dispensado: false };
  it('precisa: integração ligada, já tem escala e o texto mudou', () => expect(precisaDeTermo(sim)).toBe(true));
  it('não precisa com a integração desligada', () => expect(precisaDeTermo({ ...sim, integracaoLigada: false })).toBe(false));
  it('não precisa no PRIMEIRO cadastro da pessoa', () => expect(precisaDeTermo({ ...sim, temEscalaVigente: false })).toBe(false));
  it('não precisa quando nada do que o termo descreve mudou', () => expect(precisaDeTermo({ ...sim, textoPara: 'a' })).toBe(false));
  it('não precisa quando o Administrador dispensou', () => expect(precisaDeTermo({ ...sim, dispensado: true })).toBe(false));
});

describe('Situação lida do ZapSign', () => {
  it('as grafias do signatário caem em quatro estados', () => {
    expect(situacaoDoSignatario('new')).toBe('NAO_ABRIU');
    expect(situacaoDoSignatario('link-opened')).toBe('ABRIU');
    expect(situacaoDoSignatario('abriu-link')).toBe('ABRIU');
    expect(situacaoDoSignatario('signed')).toBe('ASSINOU');
    expect(situacaoDoSignatario('abriu-link', '2026-12-17T10:00:00Z')).toBe('ASSINOU');
    expect(situacaoDoSignatario('recusou')).toBe('RECUSOU');
    expect(situacaoDoSignatario('qualquer-coisa')).toBe('NAO_ABRIU');
  });
  it('só é ASSINADO quando TODOS assinaram — mesmo que o documento diga "signed"', () => {
    expect(situacaoDoDocumento('signed', [{ status: 'ASSINOU' }, { status: 'ABRIU' }])).toBe('AGUARDANDO');
    expect(situacaoDoDocumento('pending', [{ status: 'ASSINOU' }, { status: 'ASSINOU' }])).toBe('ASSINADO');
    expect(situacaoDoDocumento('signed', [])).toBe('AGUARDANDO');
  });
  it('recusa: pelo documento ("recusado"/"refused") ou por um signatário', () => {
    expect(situacaoDoDocumento('recusado', [{ status: 'ASSINOU' }, { status: 'NAO_ABRIU' }])).toBe('RECUSADO');
    expect(situacaoDoDocumento('refused', [])).toBe('RECUSADO');
    expect(situacaoDoDocumento('pending', [{ status: 'RECUSOU' }, { status: 'ASSINOU' }])).toBe('RECUSADO');
  });
});

describe('Prazo e data de aplicação', () => {
  it('o prazo é de N dias corridos e só vence DEPOIS do último dia', () => {
    const limite = limiteParaAssinar('2026-12-25');
    expect(limite).toBe('2027-01-04');
    expect(DIAS_PARA_ASSINAR).toBe(10);
    expect(prazoVencido(limite, '2027-01-04')).toBe(false);
    expect(prazoVencido(limite, '2027-01-05')).toBe(true);
  });
  it('assinou antes da data pedida: vale na data pedida', () => expect(dataDeAplicacao('2026-12-20', '2026-12-18')).toBe('2026-12-20'));
  it('assinou DEPOIS: vale do dia da assinatura — nunca para trás', () => expect(dataDeAplicacao('2026-12-20', '2026-12-23')).toBe('2026-12-23'));
});

describe('O texto do termo', () => {
  it('a sugestão é um modelo válido', () => expect(validarModelo(MODELO_SUGERIDO)).toBeNull());
  it('recusa texto sem os campos que dizem o que mudou', () => {
    expect(validarModelo('x'.repeat(120))).toContain('{{NOME}}');
    expect(validarModelo(MODELO_SUGERIDO.replace('{{HORARIO_NOVO}}', 'novo'))).toContain('{{HORARIO_NOVO}}');
  });
  it('recusa campo que o SGO não conhece', () => expect(validarModelo(`${MODELO_SUGERIDO}\n{{SALARIO}}`)).toContain('{{SALARIO}}'));
  it('preenche os campos; o que faltar vira traço, não some', () => {
    const t = preencherModelo('{{NOME}}, CPF {{CPF}}: de {{HORARIO_ATUAL}} para {{HORARIO_NOVO}} em {{A_PARTIR_DE}}.', { NOME: 'Maria Souza', HORARIO_ATUAL: 'A', HORARIO_NOVO: 'B', A_PARTIR_DE: '20/12/2026' });
    expect(t).toBe('Maria Souza, CPF —: de A para B em 20/12/2026.');
  });
  it('CPF e CNPJ formatados; inválidos ficam vazios', () => {
    expect(cpfFormatado('52998224725')).toBe('529.982.247-25');
    expect(cpfFormatado('123')).toBe('');
    expect(cnpjFormatado('11222333000181')).toBe('11.222.333/0001-81');
  });
});

describe('O PDF do termo', () => {
  const texto = preencherModelo(MODELO_SUGERIDO, { NOME: 'Maria Souza', CPF: '529.982.247-25', FUNCAO: 'Cozinheira', EMPRESA: 'Empresa Exemplo Ltda', CNPJ: '11.222.333/0001-81', UNIDADE: 'Unidade Exemplo', HORARIO_ATUAL: 'escala 6x1, folga quinta', HORARIO_NOVO: 'escala 5x2, folga domingo', A_PARTIR_DE: '20/12/2026', DATA: '17/12/2026' });
  const pdf = gerarPdfDoTermo({ texto, assinaturas: [{ nome: 'Maria Souza', papel: 'Colaborador' }, { nome: 'João Gestor', papel: 'Gestor da unidade' }], rodape: 'SGO · termo teste' });
  const bruto = Buffer.from(pdf).toString('latin1');

  it('é um PDF bem formado: cabeçalho, xref apontando para os objetos e fim', () => {
    expect(bruto.startsWith('%PDF-1.4')).toBe(true);
    expect(bruto.trimEnd().endsWith('%%EOF')).toBe(true);
    const xref = Number(/startxref\n(\d+)/.exec(bruto)![1]);
    expect(bruto.slice(xref, xref + 4)).toBe('xref');
    const linhas = bruto.slice(xref).split('\n').filter((l) => /^\d{10} 00000 n/.test(l));
    linhas.forEach((l, i) => expect(bruto.slice(Number(l.slice(0, 10))).startsWith(`${i + 1} 0 obj`)).toBe(true));
  });
  it('traz o título, a mudança e os dois nomes de quem assina', () => {
    expect(bruto).toContain('TERMO ADITIVO AO CONTRATO DE TRABALHO');
    expect(bruto).toContain('escala 5x2, folga domingo');
    expect(bruto).toContain('Maria Souza');
    expect(bruto).toContain('Gestor da unidade');
  });
  it('a quebra é por largura medida: nenhuma linha passa da área útil', () => {
    const linhas = quebrarPorLargura('palavra '.repeat(80), 11, 467);
    expect(linhas.length).toBeGreaterThan(1);
    for (const l of linhas) expect(larguraDoTexto(l, 11)).toBeLessThanOrEqual(467);
  });
});
