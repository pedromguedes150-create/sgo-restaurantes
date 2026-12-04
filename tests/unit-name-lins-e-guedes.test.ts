import { describe, expect, it } from 'vitest';
import { shortUnitName } from '@/lib/unit-name';

/** v1.241.0 — print do Daniel (04/12/2026): a unidade "COMERCIAL LINS E GUEDES LTDA ME" aparecia como "ME". */
describe('nome curto da unidade', () => {
  it('a razão social sem nome de loja vira "Lins e Guedes", não "ME"', () => {
    expect(shortUnitName('COMERCIAL LINS E GUEDES LTDA ME')).toBe('Lins e Guedes');
    expect(shortUnitName('COMERCIAL LINS & GUEDES LTDA EPP')).toBe('Lins e Guedes');
  });
  it('as lojas com nome entre parênteses seguem como antes', () => {
    expect(shortUnitName('COMERCIAL LINS & GUEDES LTDA (MOREIRA)')).toBe('Moreira');
    expect(shortUnitName('COMERCIAL LINS & GUEDES LTDA ( NOVA UNIÃO)')).toBe(shortUnitName('X (NOVA UNIÃO)'));
  });
});
