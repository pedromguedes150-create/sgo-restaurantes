import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { MAX_BATCH, enviarEmPartes, repartir } from '@/lib/payments/lote';

const ids = (n: number) => Array.from({ length: n }, (_, i) => `id${i}`);

describe('lote de pagamentos em partes (v1.231.0)', () => {
  it('reparte no teto do servidor, na ordem e sem repetir', () => {
    expect(repartir(ids(500)).map((p) => p.length)).toEqual([200, 200, 100]);
    expect(repartir(ids(774)).map((p) => p.length)).toEqual([200, 200, 200, 174]);
    expect(repartir(ids(200)).map((p) => p.length)).toEqual([200]);
    expect(repartir([])).toEqual([]);
    expect(repartir(['a', 'a', 'b'])).toEqual([['a', 'b']]);
    expect(repartir(ids(500)).every((p) => p.length <= MAX_BATCH)).toBe(true);
  });

  it('soma o que cada parte devolveu e informa o andamento', async () => {
    const chamadas: number[] = [];
    const andamento: string[] = [];
    const r = await enviarEmPartes(
      ids(500),
      async (parte) => { chamadas.push(parte.length); return { ok: true, feitos: parte.length - 1, falhas: 1 }; },
      (e, t) => andamento.push(`${e}/${t}`),
    );
    expect(chamadas).toEqual([200, 200, 100]);
    expect(r).toEqual({ feitos: 497, falhas: 3, enviados: 500, erro: null });
    expect(andamento).toEqual(['0/500', '200/500', '400/500']);
  });

  it('parte que falha inteira PARA o envio e devolve o que já foi feito', async () => {
    let n = 0;
    const r = await enviarEmPartes(ids(500), async (parte) => {
      n += 1;
      return n === 2 ? { ok: false, erro: 'Não autenticado' } : { ok: true, feitos: parte.length, falhas: 0 };
    });
    expect(n).toBe(2);
    expect(r).toEqual({ feitos: 200, falhas: 0, enviados: 200, erro: 'Não autenticado' });
  });

  it('queda de rede no meio não estoura: vira erro com o parcial', async () => {
    let n = 0;
    const r = await enviarEmPartes(ids(300), async (parte) => {
      n += 1;
      if (n === 2) throw new Error('rede');
      return { ok: true, feitos: parte.length };
    });
    expect(r.feitos).toBe(200);
    expect(r.erro).toContain('conexão');
  });

  it('a tela não manda mais o lote inteiro numa chamada só, e o servidor segue com o teto', () => {
    const tela = readFileSync('src/components/payments/payments-client.tsx', 'utf8');
    expect(tela).toContain('enviarEmPartes');
    expect(tela).not.toContain("JSON.stringify({ action: 'approveMany', ids })");
    expect(tela).not.toContain('JSON.stringify({ ids })');
    for (const rota of ['batch', 'pay-batch']) {
      expect(readFileSync(`src/app/api/payments/${rota}/route.ts`, 'utf8')).toContain('ids.length > MAX_BATCH');
    }
  });
});

describe('aprovar já marca como pago (v1.231.0)', () => {
  it('as duas rotas de aprovação ligam a opção; a lib sem ela aprova como antes', () => {
    expect(readFileSync('src/app/api/payments/[id]/route.ts', 'utf8')).toContain('approveRequest(user, params.id, ctx, { jaPago: true })');
    expect(readFileSync('src/app/api/payments/batch/route.ts', 'utf8')).toContain('{ jaPago: true }');
    const lib = readFileSync('src/lib/payments/approve.ts', 'utf8');
    expect(lib).toContain("? { status: 'PAID', approvedById: user.id, approvedAt: new Date(), paidById: user.id, paidAt: new Date() }");
    expect(lib).toContain(": { status: 'APPROVED', approvedById: user.id, approvedAt: new Date() }");
    expect(lib).toContain("metadata: { via: 'APROVACAO' }");
  });
});
