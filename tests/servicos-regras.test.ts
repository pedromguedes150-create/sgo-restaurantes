import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  avaliado, classificar, codigoDoPedido, corpoDoPedido, esperaDaFila, filaEsgotada, foiReaberto, idExterno, itensDaConsulta, juntarLocal,
  lerAvaliacao, lerPedido, lerRetorno, lerUrlBase, linhaDoTempo, numeroDoIdExterno, pedeFoto, podeAvaliar, podeCancelar, situacaoDoDestino,
} from '@/lib/servicos/regras';

const base = { tipo: 'MANUTENCAO', unitId: 'u1', setor: 'Cozinha', descricao: 'Freezer 2 da cozinha parou de gelar.', prioridade: 'alta' };

describe('pedido de serviço — o que entra', () => {
  it('manutenção pede setor e (se o destino exige) foto; meio ambiente pede tipo de serviço', () => {
    expect(lerPedido(base, { fotos: 1, fotoObrigatoria: true }).dados).toMatchObject({ tipo: 'MANUTENCAO', setor: 'Cozinha', tipoServico: null, prioridade: 'alta' });
    expect(lerPedido(base, { fotos: 0, fotoObrigatoria: true }).erros.fotos).toContain('pelo menos uma foto');
    expect(lerPedido({ ...base, setor: '' }, { fotos: 1, fotoObrigatoria: true }).erros.setor).toBeTruthy();
    const amb = lerPedido({ ...base, tipo: 'MEIO_AMBIENTE', setor: 'Cozinha', tipoServico: 'Caixa de gordura' }, { fotos: 0, fotoObrigatoria: false });
    expect(amb.dados).toMatchObject({ tipo: 'MEIO_AMBIENTE', setor: null, tipoServico: 'Caixa de gordura' });
    expect(lerPedido({ ...base, tipo: 'MEIO_AMBIENTE' }, { fotos: 0, fotoObrigatoria: false }).erros.tipoServico).toBeTruthy();
  });

  it('descrição curta, tipo inválido, foto demais e telefone torto são recusados campo a campo', () => {
    expect(lerPedido({ ...base, descricao: 'quebrou' }, { fotos: 1, fotoObrigatoria: false }).erros.descricao).toContain('10');
    expect(lerPedido({ ...base, tipo: 'OUTRO' }, { fotos: 0, fotoObrigatoria: false }).erros.tipo).toBeTruthy();
    expect(lerPedido(base, { fotos: 5, fotoObrigatoria: false }).erros.fotos).toContain('4');
    expect(lerPedido({ ...base, telefone: '123' }, { fotos: 0, fotoObrigatoria: false }).erros.telefone).toBeTruthy();
    expect(lerPedido({ ...base, telefone: '(31) 99999-0000', prioridade: 'x' }, { fotos: 0, fotoObrigatoria: false }).dados).toMatchObject({ telefone: '31999990000', prioridade: 'normal' });
  });

  it('o corpo do envio leva idExterno com prefixo, local junto, e cnpj/tipo só quando existem', () => {
    const c = corpoDoPedido({ number: 12, unidade: 'Jardim Teresópolis', cnpj: '12.345.678/0001-90', tipoServico: null, solicitanteNome: 'Maria', telefone: '31999990000', descricao: 'x'.repeat(12), prioridade: 'alta', setor: 'Cozinha', onde: 'freezer 2' });
    expect(c).toEqual({ idExterno: 'rest-12', unidade: 'Jardim Teresópolis', cnpj: '12345678000190', solicitante: { nome: 'Maria', contato: '31999990000' }, descricao: 'x'.repeat(12), prioridade: 'alta', local: 'Cozinha · freezer 2' });
    const semNada = corpoDoPedido({ number: 3, unidade: 'U', cnpj: null, tipoServico: 'Dedetização', solicitanteNome: 'João', telefone: null, descricao: 'y'.repeat(12), prioridade: 'zz', setor: null, onde: null });
    expect(semNada).toEqual({ idExterno: 'rest-3', unidade: 'U', tipo: 'Dedetização', solicitante: { nome: 'João' }, descricao: 'y'.repeat(12), prioridade: 'normal' });
    expect(codigoDoPedido(12)).toBe('PS-0012');
    expect(numeroDoIdExterno(idExterno(77))).toBe(77);
    expect(numeroDoIdExterno('4521')).toBeNull(); // pedido de outro sistema
    expect(juntarLocal(' ', null)).toBeNull();
  });
});

describe('fila — o que repete e o que para', () => {
  it('2xx chegou; 400/401/422 param; 408/429/5xx repetem', () => {
    expect(classificar(201, { numero: 'CH-1' })).toMatchObject({ situacao: 'ENVIADO' });
    expect(classificar(200, { criado: false })).toMatchObject({ situacao: 'ENVIADO' });
    expect(classificar(400, { erro: 'Falta foto.' })).toEqual({ situacao: 'ERRO', motivo: 'Falta foto.' });
    expect(classificar(422, { erro: 'Unidade "X" não encontrada.' }).situacao).toBe('ERRO');
    expect(classificar(401, {})).toMatchObject({ situacao: 'ERRO' });
    for (const s of [408, 429, 500, 503]) expect(classificar(s, 'fora do ar').situacao).toBe('FALHA');
  });

  it('1 min, 5 min, 15 min e depois de hora em hora, até 24 h', () => {
    expect([1, 2, 3, 4, 9].map((n) => esperaDaFila(n) / 60000)).toEqual([1, 5, 15, 60, 60]);
    const t0 = new Date('2026-11-30T10:00:00Z');
    expect(filaEsgotada(t0, new Date('2026-12-01T09:59:00Z'))).toBe(false);
    expect(filaEsgotada(t0, new Date('2026-12-01T10:00:00Z'))).toBe(true);
  });
});

describe('o que volta do destino', () => {
  it('as sete situações; ABERTO e REABERTO viram RECEBIDO; desconhecida é ignorada', () => {
    expect(situacaoDoDestino('em_atendimento')).toBe('EM_ATENDIMENTO');
    expect(situacaoDoDestino('ABERTO')).toBe('RECEBIDO');
    expect(situacaoDoDestino('REABERTO')).toBe('RECEBIDO');
    expect(situacaoDoDestino('QUALQUER')).toBeNull();
  });

  it('lê o item da consulta, nas três formas de lista, e descarta o que não é nosso', () => {
    const item = { idExterno: 'rest-9', numero: 'CH-2026-01095', os: null, situacao: 'AGUARDANDO_AVALIACAO', tecnico: 'Lucas', iniciadoEm: '2026-11-30T10:42:00.000Z', executadoEm: '2026-11-30T11:15:00.000Z', servicoExecutado: 'Trocada a fonte.', nota: null, comentario: null, motivoCancelamento: null, atualizadoEm: '2026-11-30T11:15:00.000Z' };
    expect(lerRetorno(item)).toMatchObject({ number: 9, situacao: 'AGUARDANDO_AVALIACAO', numero: 'CH-2026-01095', tecnico: 'Lucas', nota: null });
    expect(lerRetorno(item)?.executadoEm?.toISOString()).toBe('2026-11-30T11:15:00.000Z');
    expect(lerRetorno({ ...item, idExterno: '4521' })).toBeNull();
    expect(lerRetorno({ ...item, situacao: 'XPTO' })).toBeNull();
    expect(itensDaConsulta({ ok: true, pedidos: [item] })).toHaveLength(1);
    expect(itensDaConsulta({ chamados: [item, item] })).toHaveLength(2);
    expect(itensDaConsulta([item])).toHaveLength(1);
    expect(itensDaConsulta({ ok: true })).toEqual([]);
  });

  it('voltar para a fila depois de concluído é reabertura', () => {
    expect(foiReaberto('AGUARDANDO_AVALIACAO', 'RECEBIDO')).toBe(true);
    expect(foiReaberto('ENCERRADO', 'COM_TECNICO')).toBe(true);
    expect(foiReaberto('RECEBIDO', 'COM_TECNICO')).toBe(false);
  });
});

describe('avaliar e cancelar', () => {
  const agora = new Date('2026-12-10T12:00:00Z');
  const p = { situacao: 'AGUARDANDO_AVALIACAO', executadoEm: new Date('2026-12-05T12:00:00Z'), avaliacaoSituacao: null, solicitanteId: 'eu' };

  it('só quem pediu (ou o administrador), só concluído, só dentro do prazo', () => {
    expect(podeAvaliar(p, { id: 'eu', admin: false }, 7, agora)).toBe('SIM');
    expect(podeAvaliar(p, { id: 'outro', admin: false }, 7, agora)).toBe('NAO_E_SEU');
    expect(podeAvaliar(p, { id: 'outro', admin: true }, 7, agora)).toBe('SIM');
    expect(podeAvaliar(p, { id: 'eu', admin: false }, 3, agora)).toBe('PRAZO_ENCERRADO');
    expect(podeAvaliar({ ...p, situacao: 'EM_ATENDIMENTO' }, { id: 'eu', admin: false }, 7, agora)).toBe('NAO_CONCLUIDO');
    expect(podeAvaliar({ ...p, avaliacaoSituacao: 'NA_FILA' }, { id: 'eu', admin: false }, 7, agora)).toBe('JA_ENVIADA');
  });

  it('nota de 1 a 5; abaixo da mínima o comentário é obrigatório', () => {
    expect(lerAvaliacao({ nota: 5 }, 3)).toEqual({ nota: 5, comentario: null });
    expect(lerAvaliacao({ nota: 2 }, 3)).toHaveProperty('erro');
    expect(lerAvaliacao({ nota: 2, comentario: 'Voltou a pingar.' }, 3)).toEqual({ nota: 2, comentario: 'Voltou a pingar.' });
    expect(lerAvaliacao({ nota: 6 }, 3)).toHaveProperty('erro');
    expect(lerAvaliacao({ nota: 3 }, 4)).toHaveProperty('erro'); // a mínima é do destino
  });

  it('a coluna "Avaliado?"', () => {
    expect(avaliado({ situacao: 'ENCERRADO', nota: 4, executadoEm: null }, 7, agora)).toBe('Sim (4)');
    expect(avaliado(p as never, 7, agora)).toBe('Não');
    expect(avaliado(p as never, 3, agora)).toBe('Prazo encerrado');
    expect(avaliado({ situacao: 'RECEBIDO', nota: null, executadoEm: null }, 7, agora)).toBe('—');
  });

  it('cancela só o que ainda não saiu do SGO', () => {
    expect(podeCancelar({ situacao: 'ENVIANDO', envioSituacao: 'NA_FILA' })).toBe(true);
    expect(podeCancelar({ situacao: 'ERRO_NO_ENVIO', envioSituacao: 'ERRO' })).toBe(true);
    expect(podeCancelar({ situacao: 'AGUARDANDO_DESTINO', envioSituacao: 'NA_FILA' })).toBe(true);
    expect(podeCancelar({ situacao: 'RECEBIDO', envioSituacao: 'ENVIADO' })).toBe(false);
    expect(podeCancelar({ situacao: 'EM_ATENDIMENTO', envioSituacao: 'ENVIADO' })).toBe(false);
  });
});

describe('linha do tempo', () => {
  const p = { tipo: 'MANUTENCAO', situacao: 'EM_ATENDIMENTO', createdAt: new Date(), enviadoEm: new Date(), tecnico: 'Lucas', iniciadoEm: new Date(), executadoEm: null, servicoExecutado: null, nota: null, motivoCancelamento: null, canceladoEm: null, envioMotivo: null };
  it('marca o que já passou, o passo atual e o nome do técnico', () => {
    const t = linhaDoTempo(p);
    expect(t.map((x) => x.chave)).toEqual(['ENVIADO', 'RECEBIDO', 'COM_TECNICO', 'EM_ATENDIMENTO', 'AGUARDANDO_AVALIACAO', 'ENCERRADO']);
    expect(t.find((x) => x.atual)?.chave).toBe('EM_ATENDIMENTO');
    expect(t.find((x) => x.chave === 'COM_TECNICO')?.titulo).toBe('Com Lucas');
    expect(t.filter((x) => x.feito).map((x) => x.chave)).toEqual(['ENVIADO', 'RECEBIDO', 'COM_TECNICO', 'EM_ATENDIMENTO']);
  });
  it('antes de chegar, cancelado pela área e aguardando', () => {
    expect(linhaDoTempo({ ...p, situacao: 'ENVIANDO' }).map((x) => x.chave)).toEqual(['ENVIADO', 'ENVIANDO']);
    const c = linhaDoTempo({ ...p, situacao: 'CANCELADO', motivoCancelamento: 'Duplicado' });
    expect(c[c.length - 1]).toMatchObject({ chave: 'CANCELADO', detalhe: 'Duplicado', atual: true });
    expect(linhaDoTempo({ ...p, situacao: 'AGUARDANDO' }).find((x) => x.atual)?.chave).toBe('AGUARDANDO');
  });
});

describe('destino e segurança', () => {
  it('a URL base precisa ser https, sem usuário nem query', () => {
    expect(lerUrlBase('https://sge.sgogeral.com/api/publico/sgo/')).toEqual({ url: 'https://sge.sgogeral.com/api/publico/sgo' });
    expect(lerUrlBase('http://sge.sgogeral.com/api')).toHaveProperty('erro');
    expect(lerUrlBase('https://u:s@x.com')).toHaveProperty('erro');
    expect(lerUrlBase('nada')).toHaveProperty('erro');
    expect(lerUrlBase('http://localhost:9999/api')).toHaveProperty('url');
  });

  it('a foto é pedida (sem obrigar) em vazamento, derramamento, solo e autuação', () => {
    expect(pedeFoto('Vazamento de óleo')).toBe(true);
    expect(pedeFoto('Solo contaminado')).toBe(true);
    expect(pedeFoto('Dedetização')).toBe(false);
  });

  it('a chave só sai pelo cabeçalho do adaptador: nem tela, nem log, nem resposta', () => {
    const adaptador = readFileSync('src/lib/servicos/adaptador.ts', 'utf8');
    expect(adaptador).toContain("'x-sge-chave': c.chave");
    expect(adaptador).not.toMatch(/console\./);
    for (const f of ['src/lib/servicos/fila.ts', 'src/lib/servicos/destinos.ts', 'src/lib/servicos/pedidos.ts']) {
      expect(readFileSync(f, 'utf8')).not.toMatch(/console\.[a-z]+\([^)]*(chave|cred)/i);
    }
    const tela = readFileSync('src/lib/servicos/destinos.ts', 'utf8');
    expect(tela).toContain('temChave: Boolean(d?.chaveCifrada)');
    for (const f of ['src/components/servicos/novo-pedido.tsx', 'src/components/servicos/lista-pedidos.tsx', 'src/components/servicos/acoes-do-pedido.tsx']) {
      expect(readFileSync(f, 'utf8')).not.toMatch(/sgogeral|x-sge-chave/);
    }
  });

  it('a chave cifrada volta igual e não aparece no texto guardado', async () => {
    process.env.SERVICOS_CHAVE_MESTRA = 'chave-mestra-de-teste-0123456789';
    const { cifrar, decifrar } = await import('@/lib/servicos/cifra');
    const guardado = cifrar('valor-sintetico-de-teste')!;
    expect(guardado).not.toContain('valor-sintetico-de-teste');
    expect(decifrar(guardado)).toBe('valor-sintetico-de-teste');
    expect(decifrar(guardado.slice(0, -4) + 'AAAA')).toBeNull();
    expect(decifrar('lixo')).toBeNull();
  });
});
