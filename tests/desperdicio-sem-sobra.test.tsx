import { describe, it, expect, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { readFileSync } from 'node:fs';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => undefined }) }));

import { SemSobraHoje } from '@/components/waste/sem-sobra-hoje';
import { mapaDeLancamentos } from '@/lib/waste/painel-calculo';
import { folhaDeBonificacao, linhasDaPlanilhaDeBonificacao, nomeDaPlanilhaDaBonificacao } from '@/lib/metas/bonificacao-pdf';

const limpo = (h: string) => h.replace(/<!-- -->/g, '');

describe('Desperdício: "Sem sobra hoje"', () => {
  it('sem lançamento e sem declaração, a tela oferece declarar; declarado, mostra quem e deixa desfazer', () => {
    const vazio = limpo(renderToString(<SemSobraHoje unitId="u" operationalDate="2026-12-07" declarado={null} temLancamento={false} />));
    expect(vazio).toContain('data-testid="abrir-sem-sobra"');
    expect(vazio).toContain('Sem sobra hoje');
    expect(vazio).toContain('dia em branco conta como não lançado');
    const dito = limpo(renderToString(<SemSobraHoje unitId="u" operationalDate="2026-12-07" declarado={{ porQuem: 'Victoria', hora: '22:10' }} temLancamento={false} />));
    expect(dito).toContain('declarado por Victoria às 22:10');
    expect(dito).toContain('data-testid="desfazer-sem-sobra"');
    expect(dito).not.toContain('data-testid="abrir-sem-sobra"');
  });

  it('dia que já tem lançamento não oferece a declaração', () => {
    expect(renderToString(<SemSobraHoje unitId="u" operationalDate="2026-12-07" declarado={null} temLancamento />)).toBe('');
  });

  it('na conferência o dia declarado tem célula própria e conta como coberto; o lançamento de verdade vence', () => {
    const dias = ['2026-12-01', '2026-12-02', '2026-12-03'];
    const [linha] = mapaDeLancamentos([{ id: 'u', name: 'Igarapé' }], dias, [{ unitId: 'u', date: '2026-12-01', foto: 'completa' }], new Set(['u|2026-12-01', 'u|2026-12-02']));
    expect(linha.dias).toEqual(['completa', 'sem-sobra', null]);
    expect(linha.lancados).toBe(2);
    expect(mapaDeLancamentos([{ id: 'u', name: 'Igarapé' }], dias, [])[0].lancados).toBe(0);
  });

  it('a regra do servidor: escopo, só hoje (Admin pode outro dia), não declara sobre dia lançado, auditoria', () => {
    const lib = readFileSync('src/lib/waste/sem-sobra.ts', 'utf8');
    expect(lib).toContain('assertUnitAccess(user, unitId)');
    expect(lib).toContain('dia !== hoje && !podeLancarDiaAnterior(user)');
    expect(lib).toContain(`reason: 'JA_LANCADO'`);
    expect(lib).toContain(`action: 'WASTE_NONE_DECLARED'`);
    expect(lib).toContain(`action: 'WASTE_NONE_UNDONE'`);
    expect(readFileSync('src/lib/permissions/guarda-rota-api.ts', 'utf8')).toContain(`'/api/waste/sem-sobra': { modulo: 'WASTE', exigir: 'editar' }`);
  });

  it('o dia declarado conta na meta (unidade e individual) e lançar depois apaga a declaração', () => {
    expect(readFileSync('src/lib/metas/config.ts', 'utf8')).toContain('prisma.wasteNoneDay.findMany');
    expect(readFileSync('src/lib/metas/nota-individual-dados.ts', 'utf8')).toContain('prisma.wasteNoneDay.findMany');
    expect(readFileSync('src/app/api/waste/route.ts', 'utf8')).toContain('limparSemSobra');
    expect(readFileSync('src/app/api/waste/salgados/route.ts', 'utf8')).toContain('limparSemSobra');
    const sql = readFileSync('prisma/migrations/20261207150000_desperdicio_sem_sobra/migration.sql', 'utf8');
    expect(sql).toContain('CREATE TABLE "waste_none_days"');
    expect(sql).not.toMatch(/DROP |ALTER TABLE "(?!waste_none_days)/);
  });
});

describe('Apuração: Excel de bonificações', () => {
  it('nome e valor a receber, na ordem do PDF, valor como número e total no fim', () => {
    const folha = folhaDeBonificacao({ gerentes: [{ name: 'Krislley', bonus: 435 }, { name: 'Geovana', bonus: 435 }, { name: 'Loriene Roque', bonus: 0 }] } as never);
    expect(linhasDaPlanilhaDeBonificacao(folha)).toEqual([
      ['Nome', 'Valor a receber (R$)'],
      ['Geovana', 435], ['Krislley', 435], ['Loriene Roque', 0],
      ['TOTAL', 870],
    ]);
    expect(nomeDaPlanilhaDaBonificacao('2026-11')).toBe('Bonificacao_Gerentes_11_2026.xlsx');
  });

  it('a rota entrega a planilha pela MESMA apuração do PDF e a tela tem o botão', () => {
    const rota = readFileSync('src/app/api/metas/apuracao/pdf/route.ts', 'utf8');
    expect(rota).toContain(`sp.get('formato') === 'xlsx'`);
    expect(rota.indexOf('aplicarAjustes(calculada')).toBeLessThan(rota.indexOf(`sp.get('formato') === 'xlsx'`));
    expect(readFileSync('src/app/(app)/modulos/metas/page.tsx', 'utf8')).toContain('data-testid="excel-de-bonificacoes"');
  });
});
