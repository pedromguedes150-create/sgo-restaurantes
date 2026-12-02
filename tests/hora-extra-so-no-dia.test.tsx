import { describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { diaDaHoraExtraAceito, podeLancarHoraExtraEmOutroDia, MENSAGEM_HE_SO_NO_DIA } from '@/lib/payments/dia-do-freelancer';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {}, push: () => {} }) }));
import { FormularioHoraExtra } from '@/components/payments/formulario-hora-extra';

/**
 * HORA EXTRA SÓ NO DIA (v1.237.0 — pedido do Daniel, 02/12/2026): o gerente
 * via o calendário e lançava hora extra de dias antigos. Agora a data é a de
 * hoje, na tela e no servidor; Supervisão, Coordenação e Admin escolhem o dia.
 */
describe('Hora extra: lançamento só no dia', () => {
  it('só o gerente é travado', () => {
    expect(podeLancarHoraExtraEmOutroDia('MANAGER')).toBe(false);
    for (const r of ['COORDINATOR', 'SUPERVISOR', 'ADMIN', 'CEO']) expect(podeLancarHoraExtraEmOutroDia(r)).toBe(true);
  });

  it('gerente: hoje e o turno que virou a noite valem; ontem e amanhã não', () => {
    expect(diaDaHoraExtraAceito('MANAGER', '2026-12-02', '2026-12-02', '2026-12-02')).toBe(true);
    expect(diaDaHoraExtraAceito('MANAGER', '2026-12-01', '2026-12-02', '2026-12-01')).toBe(true);
    expect(diaDaHoraExtraAceito('MANAGER', '2026-12-01', '2026-12-02', '2026-12-02')).toBe(false);
    expect(diaDaHoraExtraAceito('MANAGER', '2026-12-03', '2026-12-02', '2026-12-02')).toBe(false);
    expect(diaDaHoraExtraAceito('SUPERVISOR', '2026-11-20', '2026-12-02', '2026-12-02')).toBe(true);
    expect(MENSAGEM_HE_SO_NO_DIA).toContain('próprio dia');
  });

  const base = { units: [{ id: 'u1', name: 'Centro' }], collaboratorsByUnit: { u1: [] }, overtimeRatesByUnit: { u1: [20] }, motivos: [], onDone: () => {} };

  it('a tela do gerente não tem calendário: a data vem fixa', () => {
    const html = renderToString(<FormularioHoraExtra {...base} diaLivre={false} diasDeHoje={['2026-12-02']} />);
    expect(html).toContain('data-testid="dia-da-hora-extra-fixo"');
    expect(html).toContain('02/12/2026');
    expect(html).toContain('(hoje)');
  });

  it('quem pode escolher o dia continua com o calendário', () => {
    const html = renderToString(<FormularioHoraExtra {...base} diaLivre diasDeHoje={['2026-12-02']} />);
    expect(html).not.toContain('dia-da-hora-extra-fixo');
  });

  it('o servidor recusa: a rota liga a regra e a lib a confere antes de gravar', () => {
    expect(readFileSync('src/app/api/payments/route.ts', 'utf8')).toContain('{ heSoNoDia: true }');
    const lib = readFileSync('src/lib/payments/create.ts', 'utf8');
    expect(lib).toContain('if (opts.heSoNoDia) {');
    expect(lib).toContain("diaDaHoraExtraAceito(user.role, input.workDate!, hojeNaOperacao(), operacionalHe)");
    /* As duas telas que lançam hora extra recebem a mesma regra. */
    expect(readFileSync('src/components/payments/payments-client.tsx', 'utf8')).toContain('<FormularioHoraExtra diaLivre={diaLivre} diasDeHoje={diasDeHoje}');
    expect(readFileSync('src/app/(app)/modulos/hora-extra/page.tsx', 'utf8')).toContain('diaLivre: podeLancarHoraExtraEmOutroDia(user.role)');
  });
});
