/**
 * RELAÇÃO DE COLABORADORES — a montagem das linhas, PURA (v1.250.0).
 * Uma linha por colaborador × unidade (quem está em duas unidades aparece nas
 * duas), ordenada por unidade e, dentro dela, por nome.
 */

export interface PessoaDaRelacao { nome: string; cpf: string | null; cargo: string | null; matricula: string | null; admissao: string | null; unitIds: string[] }
export interface LinhaDaRelacao { unidade: string; nome: string; cpf: string; cargo: string; matricula: string; admissao: string }

const dataBR = (iso: string | null) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10).split('-').reverse().join('/') : '');

export function linhasDaRelacao(unidades: { id: string; nome: string }[], pessoas: PessoaDaRelacao[]): { linhas: LinhaDaRelacao[]; porUnidade: { unidade: string; total: number }[] } {
  const ordenadas = [...unidades].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const linhas: LinhaDaRelacao[] = [];
  const porUnidade: { unidade: string; total: number }[] = [];
  for (const u of ordenadas) {
    const daUnidade = pessoas.filter((p) => p.unitIds.includes(u.id)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    porUnidade.push({ unidade: u.nome, total: daUnidade.length });
    for (const p of daUnidade) linhas.push({ unidade: u.nome, nome: p.nome, cpf: p.cpf ?? '', cargo: (p.cargo ?? '').trim(), matricula: p.matricula ?? '', admissao: dataBR(p.admissao) });
  }
  return { linhas, porUnidade };
}
