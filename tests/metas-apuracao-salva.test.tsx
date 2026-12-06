import { describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { enderecoDoEstado, estadoVazio, mesmoEstado, normalizarEstado } from '@/lib/metas/apuracao';
import { SalvarApuracao } from '@/components/metas/salvar-apuracao';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {}, push: () => {} }) }));

/** v1.243.0 — pedido do Daniel (04/12/2026): "quero que os ajustes fiquem salvos por mês". */
describe('Apuração salva por mês: o estado', () => {
  it('forma canônica: ids em ordem, valor como número, lixo fora', () => {
    const e = normalizarEstado({ base: 'unidade', valor: '1.000,50', foraU: 'u2,u1,<x>', foraG: 'g1', aj: 'zeca:300;ana:412.5;x:abc' });
    expect(e).toEqual({ base: 'unidade', valor: '1000.5', foraU: 'u1,u2', foraG: 'g1', aj: 'ana:412.5;zeca:300' });
    expect(normalizarEstado({ base: 'qualquer', valor: 'abc' })).toEqual({ base: '', valor: '', foraU: '', foraG: '', aj: '' });
  });

  it('ajuste sem valor cheio não existe (não há bonificação a ajustar)', () => {
    expect(normalizarEstado({ aj: 'ana:300' }).aj).toBe('');
    expect(normalizarEstado({ valor: '500', aj: 'ana:300' }).aj).toBe('ana:300');
  });

  it('vazio e igualdade não dependem da ordem em que as escolhas chegam', () => {
    expect(estadoVazio(normalizarEstado({}))).toBe(true);
    expect(estadoVazio(normalizarEstado({ foraG: 'g1' }))).toBe(false);
    const a = normalizarEstado({ valor: '500', foraU: 'u1,u2', aj: 'a:1;b:2' });
    const b = normalizarEstado({ valor: '500,00', foraU: 'u2,u1', aj: 'b:2;a:1' });
    expect(mesmoEstado(a, b)).toBe(true);
    expect(mesmoEstado(a, normalizarEstado({ valor: '500', foraU: 'u1,u2', aj: 'a:1;b:3' }))).toBe(false);
  });

  it('o endereço leva só o que foi escolhido', () => {
    const e = normalizarEstado({ valor: '500', foraG: 'g1', aj: 'ana:300' });
    const url = enderecoDoEstado('2026-11', e, { imprimir: '' });
    expect(url).toBe('/modulos/metas?aba=apuracao&month=2026-11&valor=500&foraG=g1&aj=ana%3A300');
    expect(enderecoDoEstado('2026-11', e, { imprimir: '1' })).toContain('&imprimir=1');
  });
});

describe('Apuração salva por mês: o quadro', () => {
  const atual = normalizarEstado({ valor: '500', aj: 'ana:300' });
  const base = { ym: '2026-11', mesLabel: 'Novembro/2026', atual, vazio: false, voltarAoSalvo: '/modulos/metas?aba=apuracao&month=2026-11&valor=500' };
  const html = (p: Partial<Parameters<typeof SalvarApuracao>[0]>) => renderToString(<SalvarApuracao {...base} igual={false} salvo={null} podeSalvar {...p} />).split('<!-- -->').join('');

  it('sem nada salvo: avisa que as escolhas somem e oferece salvar', () => {
    const h = html({});
    expect(h).toContain('data-situacao="nao-salvo"');
    expect(h).toContain('ainda não estão salvas para Novembro/2026');
    expect(h).toContain('Salvar para este mês');
    expect(h).not.toContain('data-testid="apagar-salvo"');
  });

  it('igual ao salvo: diz quem salvou e quando, sem botão de salvar', () => {
    const h = html({ igual: true, salvo: { por: 'Daniel', em: '04/12/2026, 15:00' } });
    expect(h).toContain('data-situacao="salvo"');
    expect(h).toContain('Salvo para Novembro/2026 por Daniel em 04/12/2026, 15:00.');
    expect(h).not.toContain('data-testid="salvar-o-mes"');
    expect(h).toContain('data-testid="apagar-salvo"');
  });

  it('diferente do salvo: avisa, deixa voltar e salvar por cima', () => {
    const h = html({ salvo: { por: 'Daniel', em: '04/12/2026, 15:00' } });
    expect(h).toContain('data-situacao="diferente"');
    expect(h).toContain('A tela está diferente do que foi salvo');
    expect(h).toContain('data-testid="voltar-ao-salvo"');
    expect(h).toContain('Salvar por cima');
  });

  it('quem não é Administrador só vê a situação', () => {
    const h = html({ podeSalvar: false, salvo: { por: 'Daniel', em: '' } });
    expect(h).not.toContain('data-testid="salvar-o-mes"');
    expect(h).not.toContain('data-testid="apagar-salvo"');
    expect(h).toContain('data-testid="voltar-ao-salvo"');
  });

  it('tela limpa e nada salvo: não há o que salvar', () => {
    const h = html({ vazio: true });
    expect(h).toContain('Nada salvo para Novembro/2026.');
    expect(h).not.toContain('data-testid="salvar-o-mes"');
  });
});

describe('Apuração salva por mês: as portas', () => {
  it('a página abre no salvo quando a URL não traz escolha nenhuma, e a rota confere a matriz', () => {
    const pagina = readFileSync('src/app/(app)/modulos/metas/page.tsx', 'utf8');
    expect(pagina).toContain('if (salva && !CHAVES_DO_ESTADO.some((k) => searchParams[k])) redirect(enderecoDoEstado(ym, salva.estado');
    expect(pagina).toContain('podeSalvar={podeSalvarApuracao(user)}');
    const rota = readFileSync('src/app/api/metas/apuracao/route.ts', 'utf8');
    expect(rota).toContain('guardaDaRota(user.role, req)');
    const guarda = readFileSync('src/lib/permissions/guarda-rota-api.ts', 'utf8');
    expect(guarda).toContain("'/api/metas/apuracao': { modulo: 'METAS', exigir: 'editar' }");
    expect(guarda).toContain("'/api/metas/apuracao/pdf': { modulo: 'METAS', exigir: 'ver' }");
    const lib = readFileSync('src/lib/metas/apuracao-salva.ts', 'utf8');
    expect(lib).toContain("PODE_SALVAR_APURACAO = ['ADMIN', 'CEO']");
  });
});
