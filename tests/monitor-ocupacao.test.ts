import { describe, expect, it } from 'vitest';
import { foraDoSgo, leituraDaOcupacao, tamanho, type OcupacaoDoSgo } from '@/lib/monitor/ocupacao';

const GB = 1024 ** 3;
const base: OcupacaoDoSgo = {
  em: '2026-12-09T12:00:00.000Z', discoTotal: 154 * GB, discoUsado: 142 * GB, banco: 2 * GB, tabelas: [],
  arquivos: 18 * GB, quantidadeDeArquivos: 40000, arquivos24h: 1.5 * GB, arquivos7d: 9 * GB, pastas: [], parcial: false,
};

describe('ocupação do disco pelo SGO', () => {
  it('escreve o tamanho em unidades legíveis', () => {
    expect(tamanho(512)).toBe('512 B');
    expect(tamanho(340 * 1024 ** 2)).toBe('340 MB');
    expect(tamanho(1.25 * GB)).toBe('1,3 GB');
    expect(tamanho(null)).toBe('—');
  });

  it('o que não é banco nem arquivo é "fora do SGO" — nunca negativo, e nulo sem medir o disco', () => {
    expect(foraDoSgo(base)).toBe(122 * GB);
    expect(foraDoSgo({ discoUsado: 1 * GB, banco: 2 * GB, arquivos: null })).toBe(0);
    expect(foraDoSgo({ discoUsado: null, banco: 1, arquivos: 1 })).toBeNull();
  });

  it('a leitura aponta para o servidor quando a maior parte está fora dos dados do SGO', () => {
    const t = leituraDaOcupacao(base);
    expect(t).toContain('86% do disco usado está FORA');
    expect(t).toContain('1,5 GB nas últimas 24 horas');
    expect(leituraDaOcupacao({ ...base, banco: 40 * GB, arquivos: 80 * GB })).toContain('85% do disco usado');
    expect(leituraDaOcupacao({ ...base, discoUsado: null })).toContain('Não foi possível medir');
  });
});
