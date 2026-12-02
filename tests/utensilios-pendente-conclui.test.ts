import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { rotuloDaSituacao } from '@/lib/utensilios/regras';

/**
 * INVENTÁRIO DE UTENSÍLIOS — pendente vira concluído com a auditoria desligada
 * (v1.240.0 — pedido do Daniel, 02/12/2026, print do Moreira "Pendente de auditoria").
 */
describe('Utensílios: pendente de auditoria com a auditoria desligada', () => {
  it('a conclusão automática só roda com a chave desligada e não inventa auditor', () => {
    const lib = readFileSync('src/lib/utensilios/inventario.ts', 'utf8');
    const bloco = lib.slice(lib.indexOf('export async function concluirPendentesSemAuditoria'), lib.indexOf('async function carregarParaAuditar'));
    expect(bloco).toContain('if (await exigeAuditoria()) return 0;');
    expect(bloco).toContain("where: { id: p.id, status: 'PENDENTE' }");
    expect(bloco).toContain('approvedAt: p.sentAt ?? new Date()');
    expect(bloco).not.toContain('auditorName');
  });

  it('sem auditor, a situação na tela é "Concluído"', () => {
    expect(rotuloDaSituacao({ status: 'APROVADO', auditorName: null })).toBe('Concluído');
  });

  it('as duas telas e a chave chamam a conclusão', () => {
    expect(readFileSync('src/app/(app)/modulos/inventario-utensilios/page.tsx', 'utf8')).toContain('concluirPendentesSemAuditoria()');
    expect(readFileSync('src/app/(app)/modulos/inventario-utensilios/[id]/page.tsx', 'utf8')).toContain('concluirPendentesSemAuditoria()');
    expect(readFileSync('src/app/api/utensilios/catalogo/route.ts', 'utf8')).toContain('concluirPendentesSemAuditoria()');
  });
});
