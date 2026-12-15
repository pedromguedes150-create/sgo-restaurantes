import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { renderToString } from 'react-dom/server';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {}, push: () => {} }), usePathname: () => '/modulos/pedidos/recebidos', useSearchParams: () => new URLSearchParams() }));

import { RecebidosClient } from '@/components/pedidos/recebidos-client';
import { resumoDaCaixa, tempoDeAtendimento } from '@/lib/pedidos/regras';
import type { PedidoDaTela } from '@/lib/pedidos/pedidos';

const limpo = (html: string) => html.replace(/<!--[\s\S]*?-->/g, '');
const atendido: PedidoDaTela = {
  id: 'p1', number: 229, unitId: 'u1', unitName: 'COMERCIAL LINS & GUEDES LTDA (VIVENDAS)', status: 'ATENDIDO', note: null, createdByName: 'Amos', sentAt: '2026-12-15T03:24:00Z', attendedAt: '2026-12-15T10:32:00Z',
  destinos: ['FABRICA', 'CD'],
  secoes: [
    { id: 's1', sectorId: 'a', sectorName: 'Salgados', destination: 'FABRICA', lines: ['1 cx pastel assado', '1 cx quibe'], status: 'ATENDIDO', receivedByName: 'Wernes', receivedAt: '2026-12-15T10:32:00Z', attendedByName: 'Wernes', attendedAt: '2026-12-15T10:32:00Z' },
    { id: 's2', sectorId: 'b', sectorName: 'Descartáveis', destination: 'CD', lines: ['3 cx colher descartável'], status: 'ATENDIDO', receivedByName: 'Reginaldo', receivedAt: '2026-12-15T10:14:00Z', attendedByName: 'Reginaldo', attendedAt: '2026-12-15T10:14:00Z' },
  ],
};
const emSeparacao: PedidoDaTela = { ...atendido, id: 'p2', number: 230, unitId: 'u2', status: 'EM_SEPARACAO', attendedAt: null, secoes: [{ ...atendido.secoes[0], id: 's3', lines: ['4 cx coxinha', '2 cx empada'], status: 'EM_SEPARACAO', attendedByName: null, attendedAt: null }] };

describe('Pedidos recebidos — aba Atendidos (v1.251.0)', () => {
  it('resumo do topo: soma só o que está na tela', () => {
    expect(resumoDaCaixa([atendido, emSeparacao])).toEqual({ pedidos: 2, unidades: 2, setores: 3, itens: 5 });
    expect(resumoDaCaixa([])).toEqual({ pedidos: 0, unidades: 0, setores: 0, itens: 0 });
  });
  it('tempo do envio ao atendimento; sem as duas datas (ou invertidas) não inventa', () => {
    expect(tempoDeAtendimento('2026-12-15T03:24:00Z', '2026-12-15T10:32:00Z')).toBe('7h08');
    expect(tempoDeAtendimento('2026-12-15T10:00:00Z', '2026-12-15T10:45:00Z')).toBe('45 min');
    expect(tempoDeAtendimento('2026-12-13T10:00:00Z', '2026-12-15T13:00:00Z')).toBe('2 d 3h');
    expect(tempoDeAtendimento('2026-12-15T10:00:00Z', null)).toBeNull();
    expect(tempoDeAtendimento('2026-12-15T10:00:00Z', '2026-12-15T09:00:00Z')).toBeNull();
  });
  it('na aba Atendidos o pedido atendido nasce recolhido: setores e contagem à vista, itens fora; o que está em aberto segue inteiro', () => {
    const html = limpo(renderToString(<RecebidosClient pedidos={[atendido, emSeparacao]} podeMarcar setores={[]} recolherAtendidos />));
    expect(html).toContain('Pedido nº 229 · COMERCIAL LINS &amp; GUEDES LTDA (VIVENDAS) → Fábrica · CD'); // o cabeçalho de sempre
    expect(html).toContain('data-testid="resumo-dos-setores"');
    expect(html).toContain('SALGADOS');
    expect(html).toContain('2 itens');
    expect(html).toContain('data-testid="ver-itens-p1"');
    expect(html).toContain('Ver os 3 itens');
    expect(html).toContain('atendido em 7h08');
    expect(html).not.toContain('1 cx pastel assado'); // recolhido
    expect(html).not.toContain('data-testid="ver-itens-p2"'); // em separação não recolhe
    expect(html).toContain('data-testid="atender-s3"');
    expect(html).toContain('data-status="ATENDIDO"');
    expect(html).toContain('href="/modulos/pedidos/recebidos/p1?imprimir=1"');
  });
  it('fora da aba Atendidos nada recolhe: a lista segue como era', () => {
    const html = limpo(renderToString(<RecebidosClient pedidos={[atendido]} podeMarcar setores={[]} />));
    expect(html).toContain('1 cx pastel assado');
    expect(html).not.toContain('data-testid="resumo-dos-setores"');
    expect(html).not.toContain('data-testid="ver-itens-p1"');
  });
  it('fonte: a unidade só ESTREITA (AND com o recorte) e a página só aceita unidade que tem pedido no recorte', () => {
    const lib = readFileSync('src/lib/pedidos/pedidos.ts', 'utf8');
    expect(lib).toContain('opts.unitId ? { AND: [where, { unitId: opts.unitId }] } : where');
    expect(lib).toContain('export async function unidadesDaCaixa');
    const page = readFileSync('src/app/(app)/modulos/pedidos/recebidos/page.tsx', 'utf8');
    expect(page).toContain('unidades.some((u) => u.id === searchParams.unidade)');
    expect(page).toContain('paramName="unidade"');
    expect(page).toContain("recolherAtendidos={situacao === 'atendidos'}");
  });
});

import { buscarInsumo, linhaCasa, termosDaBusca } from '@/lib/pedidos/regras';

describe('Pedidos recebidos — busca por insumo (v1.252.0)', () => {
  it('sem acento e sem caixa; todas as palavras, em qualquer ordem', () => {
    expect(linhaCasa('1 cx Coxinha de Camarão', termosDaBusca('camarao COXINHA'))).toBe(true);
    expect(linhaCasa('1 cx coxinha de frango', termosDaBusca('coxinha camarão'))).toBe(false);
    expect(termosDaBusca('   ')).toEqual([]);
  });
  it('ficam os pedidos e os setores com o item; as linhas do setor seguem inteiras (o índice do Mover não muda)', () => {
    const r = buscarInsumo([atendido, emSeparacao], 'quibe');
    expect(r.pedidos.map((p) => p.id)).toEqual(['p1']);
    expect(r.pedidos[0].secoes.map((s) => s.id)).toEqual(['s1']);
    expect(r.pedidos[0].secoes[0].lines).toHaveLength(2);
    expect(r).toMatchObject({ linhas: 1, setores: 1 });
    expect(buscarInsumo([atendido], '').pedidos).toEqual([atendido]);
    expect(buscarInsumo([atendido], 'picanha').pedidos).toEqual([]);
  });
  it('na tela: só a linha achada aparece, com o número original; a busca abre o pedido recolhido e conta o resultado', () => {
    const html = limpo(renderToString(<RecebidosClient pedidos={[atendido, emSeparacao]} podeMarcar setores={[]} recolherAtendidos buscaInicial="quibe" />));
    expect(html).toContain('data-testid="campo-busca-insumo"');
    expect(html).toMatch(/<li value="2"[^>]*>1 cx quibe/);
    expect(html).not.toContain('1 cx pastel assado');
    expect(html).not.toContain('Pedido nº 230');
    expect(html).not.toContain('colher descartável');
    expect(html).not.toContain('data-testid="resumo-dos-setores"'); // buscando, nada fica recolhido
    expect(limpo(html)).toMatch(/<b>1<\/b> item em <b>1<\/b> pedido/);
    const vazio = limpo(renderToString(<RecebidosClient pedidos={[atendido]} podeMarcar setores={[]} buscaInicial="picanha" />));
    expect(vazio).toContain('Nenhum item com esse texto nesta lista.');
  });
});
