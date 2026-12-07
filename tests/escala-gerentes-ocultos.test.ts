import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';

vi.mock('@/lib/db/prisma', () => ({ prisma: {} }));
vi.mock('@/lib/audit', () => ({ audit: vi.fn() }));

import { lerOcultos, alternarOculto } from '@/lib/manager-schedule-ocultos';

describe('Escala de gerentes: em treinamento fica fora da escala', () => {
  it('lê a lista gravada sem lixo e sem repetição', () => {
    expect(lerOcultos(null)).toEqual([]);
    expect(lerOcultos('não é json')).toEqual([]);
    expect(lerOcultos('{"a":1}')).toEqual([]);
    expect(lerOcultos(JSON.stringify(['u1', 'u1', '', 7, null, 'u2']))).toEqual(['u1', 'u2']);
  });

  it('ocultar e voltar a mostrar não duplica nem perde os outros', () => {
    const um = alternarOculto([], 'loriene', true);
    const dois = alternarOculto(um, 'yolanda', true);
    expect(dois).toEqual(['loriene', 'yolanda']);
    expect(alternarOculto(dois, 'yolanda', true)).toEqual(['loriene', 'yolanda']);
    expect(alternarOculto(dois, 'loriene', false)).toEqual(['yolanda']);
    expect(alternarOculto(dois, 'ninguem', false)).toEqual(dois);
  });

  it('toda leitura de gerentes da escala tira os ocultos (grade, rede, controle e meta)', () => {
    for (const arquivo of [
      'src/lib/manager-schedule-central.ts',
      'src/lib/manager-schedule-rede.ts',
      'src/lib/controle-gerentes-dados.ts',
      'src/lib/metas/escala-gerentes.ts',
    ]) {
      const fonte = readFileSync(arquivo, 'utf8');
      expect(fonte, arquivo).toContain('semOsOcultos()');
      expect(fonte, arquivo).toMatch(/active: true,\s*\.\.\.visiveis,/);
    }
  });

  it('quem está oculto também sai da apuração, dos pontos e do plantão da nota individual (v1.248.1)', () => {
    expect(readFileSync('src/lib/metas/apuracao-dados.ts', 'utf8')).toMatch(/idsOcultosDaEscala\(\)[\s\S]*id: \{ notIn: emTreinamento \}/);
    expect(readFileSync('src/lib/metas/pontos-dados.ts', 'utf8')).toContain('id: { notIn: emTreinamento }');
    expect(readFileSync('src/lib/metas/nota-individual-dados.ts', 'utf8')).toContain('active: true, ...emTreinamento,');
    expect(readFileSync('src/app/(app)/modulos/metas/page.tsx', 'utf8')).toContain('data-testid="nao-se-aplica-na-unidade"');
  });

  it('a rota aceita a ação e a tela oferece ocultar e mostrar de novo', () => {
    const rota = readFileSync('src/app/api/manager-schedule/route.ts', 'utf8');
    expect(rota).toContain(`b.action === 'ocultar'`);
    const tela = readFileSync('src/components/people/manager-schedule-client.tsx', 'utf8');
    expect(tela).toContain('data-testid="ocultar-da-escala"');
    expect(tela).toContain('data-testid="mostrar-na-escala"');
    /* O perfil do usuário não muda: quem oculta não mexe em `role`. */
    const lib = readFileSync('src/lib/manager-schedule-ocultos.ts', 'utf8');
    expect(lib).not.toMatch(/user\.update/);
  });
});
