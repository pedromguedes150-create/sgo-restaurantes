import { describe, it, expect } from 'vitest';
import {
  erroDaMascara, mascaraInicial, folgaNoRodizio, semanaDoRodizio, domingosParaEscolher,
  domingoEquivalente, resumoDoRodizio, resumoDaFolga,
} from '@/lib/schedule/vigencia';
import { folgaNoDia } from '@/lib/schedule/planned';

/**
 * 5x2 com domingo em rodízio (Daniel, 28/12/2026): a única regra fixa é a do
 * domingo; os demais dias de folga quem marca é o gerente. A semana começa no
 * domingo e tem sempre DUAS folgas.
 */
const dia = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const folgasEntre = (de: string, ate: string, r: { sundayRefDate: string; rotationMask: string }) => {
  const out: string[] = [];
  for (let t = dia(de).getTime(); t <= dia(ate).getTime(); t += 86_400_000) {
    const d = new Date(t);
    if (folgaNoRodizio(d, r)) out.push(d.toISOString().slice(0, 10));
  }
  return out;
};

describe('um domingo sim, um não', () => {
  /* O quadro de dezembro/2026: quarta toda semana; domingo 20 de folga; na
     semana em que trabalha o domingo, a segunda folga é o sábado. */
  const emily = { sundayRefDate: '2026-12-20', rotationMask: 'FTTFTTT|TTTFTTF' };

  it('reproduz o quadro da parede', () => {
    expect(folgasEntre('2026-12-13', '2027-01-02', emily)).toEqual([
      '2026-12-16', '2026-12-19', // semana 13–19: quarta e sábado
      '2026-12-20', '2026-12-23', // semana 20–26: domingo e quarta
      '2026-12-30', '2027-01-02', // semana 27–02: quarta e sábado
    ]);
  });

  it('toda semana tem duas folgas, inclusive antes da referência e na virada do ano', () => {
    for (let s = -6; s < 30; s++) {
      const dom = dia('2026-12-20').getTime() + s * 7 * 86_400_000;
      const n = Array.from({ length: 7 }, (_, i) => new Date(dom + i * 86_400_000)).filter((d) => folgaNoRodizio(d, emily)).length;
      expect(n).toBe(2);
    }
  });

  it('o gerente escolhe dias DIFERENTES em cada semana', () => {
    const r = { sundayRefDate: '2026-12-20', rotationMask: 'FTFTTTT|TTTTFFT' };
    expect(folgasEntre('2026-12-20', '2027-01-02', r)).toEqual(['2026-12-20', '2026-12-22', '2026-12-31', '2027-01-01']);
  });
});

describe('trabalha 2 domingos, folga o 3º', () => {
  const r = { sundayRefDate: '2027-01-03', rotationMask: 'FTTTFTT|TTFTFTT|TFTTFTT' };

  it('o domingo de folga volta de 3 em 3 semanas', () => {
    const domingos = folgasEntre('2027-01-03', '2027-02-28', r).filter((d) => dia(d).getUTCDay() === 0);
    expect(domingos).toEqual(['2027-01-03', '2027-01-24', '2027-02-14']);
  });

  it('cada semana usa os dias marcados nela', () => {
    expect(semanaDoRodizio(dia('2027-01-12'), r)).toBe(1);
    expect(folgasEntre('2027-01-10', '2027-01-23', r)).toEqual(['2027-01-12', '2027-01-14', '2027-01-18', '2027-01-21']);
  });
});

describe('conferência do que o gerente marcou', () => {
  it('máscara em branco pede as folgas que faltam', () => {
    expect(erroDaMascara(mascaraInicial(2), 2)).toMatch(/Falta marcar 1 folga/);
    expect(erroDaMascara('FTTFTTT|TTTFTTT', 2)).toMatch(/Falta marcar 1 folga/);
  });
  it('domingo de folga só na primeira semana; nunca mais de duas folgas', () => {
    expect(erroDaMascara('FTTFTTT|FTTFTTT', 2)).toMatch(/domingo não pode ser folga/);
    expect(erroDaMascara('TTTFTTF|TTTFTTF', 2)).toMatch(/primeira semana/);
    expect(erroDaMascara('FTTFTTF|TTTFTTF', 2)).toMatch(/folga demais/);
  });
  it('aceita 1, 2 e 3 semanas completas; recusa lixo', () => {
    expect(erroDaMascara('FTTFTTT', 1)).toBeNull();
    expect(erroDaMascara('FTTFTTT|TTTFTTF', 2)).toBeNull();
    expect(erroDaMascara('FTTFTTT|TTTFTTF|TFTFTTT', 3)).toBeNull();
    expect(erroDaMascara('FTTFTTT|TTTFTTF', 3)).not.toBeNull();
    expect(erroDaMascara('XXXXXXX|TTTFTTF', 2)).not.toBeNull();
    expect(erroDaMascara(null, 2)).not.toBeNull();
  });
});

describe('primeiro domingo de folga', () => {
  it('oferece os N domingos seguintes ao início', () => {
    expect(domingosParaEscolher('2026-12-28', 2)).toEqual(['2027-01-03', '2027-01-10']);
    expect(domingosParaEscolher('2027-01-03', 3)).toEqual(['2027-01-03', '2027-01-10', '2027-01-17']);
  });
  it('reabrindo a folha, acha o domingo equivalente ao gravado', () => {
    const gravado = { sundayRefDate: '2026-12-20', rotationMask: 'FTTFTTT|TTTFTTF' };
    expect(domingoEquivalente(domingosParaEscolher('2026-12-28', 2), gravado)).toBe('2027-01-03');
  });
});

describe('a grade e o texto do termo', () => {
  it('a grade usa a mesma conta', () => {
    const v = {
      workDays: 5, offDays: 2, anchorDate: dia('2026-12-14'), startDate: dia('2026-12-16'), weeklyOffDay: 3,
      offMode: 'FIXED_PLUS_SUNDAY_ROTATION' as const, sundayEveryWeeks: 2, sundayRefDate: dia('2026-12-20'), rotationMask: 'FTTFTTT|TTTFTTF',
    };
    expect(folgaNoDia(v, dia('2026-12-19'))).toBe(true);
    expect(folgaNoDia(v, dia('2026-12-20'))).toBe(true);
    expect(folgaNoDia(v, dia('2026-12-26'))).toBe(false);
    expect(folgaNoDia(v, dia('2026-12-27'))).toBe(false);
  });
  it('a frase diz a regra e os dias de cada semana', () => {
    const t = resumoDoRodizio({ sundayRefDate: '2026-12-20', rotationMask: 'FTTFTTT|TTTFTTF' });
    expect(t).toContain('um domingo sim, um não');
    expect(t).toContain('20/12/2026');
    expect(t).toContain('domingo e quarta');
    expect(t).toContain('quarta e sábado');
    expect(resumoDaFolga('FIXED_PLUS_SUNDAY_ROTATION', 3, null, { rotationMask: 'FTTFTTT' })).toBe('folga domingo e quarta, toda semana');
  });
  it('mudar um dia muda a frase (é o que decide se precisa de termo)', () => {
    const a = resumoDoRodizio({ sundayRefDate: '2026-12-20', rotationMask: 'FTTFTTT|TTTFTTF' });
    const b = resumoDoRodizio({ sundayRefDate: '2026-12-20', rotationMask: 'FTTFTTT|TTFTTTF' });
    expect(a).not.toBe(b);
  });
});
