import { describe, it, expect, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { readFileSync } from 'node:fs';

vi.mock('next/link', () => ({ default: (p: { href: string; className?: string; children: React.ReactNode }) => <a href={p.href} className={p.className}>{p.children}</a> }));
vi.mock('@/components/shared/auto-print', () => ({ AutoPrint: () => null }));
vi.mock('@/components/ui/print-button', () => ({ PrintButton: () => null }));
vi.mock('@/components/pedidos/copiar-texto', () => ({ CopiarTexto: () => null }));

import { PedidoImpresso } from '@/components/pedidos/pedido-impresso';
import { excessoDoTexto, linhasDoTexto, recusaPorExcesso, MAX_LINHAS_POR_SETOR, MAX_CHARS_POR_LINHA } from '@/lib/pedidos/regras';
import type { PedidoDaTela } from '@/lib/pedidos/pedidos';

/* Relato de 07/12/2026: "Pão de sal 8 pcts" estava no pedido da Confeitaria e não saiu no papel do separador. */
const CONFEITARIA = ['Pudim grande 4', 'Tortas pequena 2', 'Bolos tradicionais 4', 'Bolo cenoura 4', 'Broas 4', 'Pão de sal 8 pcts', 'Rosca caseira c coco 8', 'Rosca caseira tradicional 6'];
const secao = (id: string, nome: string, lines: string[]) => ({ id, sectorId: id, sectorName: nome, destination: 'FABRICA' as const, lines, status: 'ENVIADO' as const, receivedByName: null, receivedAt: null, attendedByName: null, attendedAt: null });
const pedido = {
  id: 'p1', number: 88, unitId: 'u', unitName: 'Nova União', status: 'ENVIADO', note: null, createdByName: 'Gerente', sentAt: '2026-12-07T13:00:00.000Z', attendedAt: null, destinos: ['FABRICA'],
  secoes: [secao('s1', 'Salgados', Array.from({ length: 40 }, (_, i) => `Salgado ${i + 1} 1 cx`)), secao('s2', 'Confeitaria', CONFEITARIA)],
} as unknown as PedidoDaTela;
const limpo = (h: string) => h.replace(/<!-- -->/g, '');
const folha = () => renderToString(<PedidoImpresso pedido={pedido} imprimir={false} voltarHref="/" voltarLabel="v" pdfHref="/" />);

describe('Pedidos por setor: nenhum item some', () => {
  it('a folha traz TODAS as linhas, com a contagem por setor e do pedido', () => {
    const html = limpo(folha());
    for (const l of CONFEITARIA) expect(html).toContain(l);
    expect((html.match(/<li /g) ?? []).length).toBe(48);
    expect(html).toContain('Total do pedido: 48 itens em 2 setores');
    expect(html).toContain('Fim de CONFEITARIA — 8 itens');
    expect(html).toContain('Fim do pedido nº 88 — 48 itens');
    expect((html.match(/data-testid="itens-do-bloco"/g) ?? []).length).toBe(2);
  });

  it('a impressão tem margem própria, respiro em toda página e linha que não é partida', () => {
    const html = folha();
    expect(html).toContain('@page { margin: 10mm; }');
    expect(html).toMatch(/<thead class="hidden print:table-header-group">/);
    expect(html).toMatch(/<tfoot class="hidden print:table-footer-group">/);
    expect(html).toContain('height:7mm');
    expect(html).toContain('print:px-6');
    expect((html.match(/<li class="break-inside-avoid/g) ?? []).length).toBe(48);
  });

  it('o teto nunca corta calado: o que passaria é contado e o pedido é recusado com o setor no texto', () => {
    const cabe = Array.from({ length: MAX_LINHAS_POR_SETOR }, (_, i) => `item ${i}`).join('\n');
    expect(excessoDoTexto(cabe)).toEqual({ linhasAMais: 0, linhasLongas: 0 });
    expect(linhasDoTexto(cabe)).toHaveLength(MAX_LINHAS_POR_SETOR);
    expect(excessoDoTexto(`${cabe}\nPão de sal 8 pcts\n\n  \nRosca 6`)).toEqual({ linhasAMais: 2, linhasLongas: 0 });
    expect(excessoDoTexto('x'.repeat(MAX_CHARS_POR_LINHA + 1))).toEqual({ linhasAMais: 0, linhasLongas: 1 });
    const setores = [{ id: 'a', name: 'Salgados' }, { id: 'b', name: 'Confeitaria' }];
    expect(recusaPorExcesso(setores, { a: 'coxinha 2 cx', b: CONFEITARIA.join('\n') })).toBeNull();
    expect(recusaPorExcesso(setores, { a: 'coxinha', b: `${cabe}\nPão de sal 8 pcts` })).toMatch(/Confeitaria tem 1 item\(ns\) além do limite/);
    expect(MAX_LINHAS_POR_SETOR).toBeGreaterThanOrEqual(300);
  });

  it('enviar e editar conferem o excesso ANTES de gravar', () => {
    const fonte = readFileSync('src/lib/pedidos/pedidos.ts', 'utf8');
    expect((fonte.match(/= recusaPorExcesso\(/g) ?? []).length).toBe(2);
    expect(fonte.indexOf('recusaPorExcesso(setores, input.textos')).toBeLessThan(fonte.indexOf('prisma.sectorOrder.create'));
  });
});
