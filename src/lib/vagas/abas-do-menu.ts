/**
 * v1.256.0 — "VAGAS E CANDIDATOS": um item no menu, um cabeçalho e três abas
 * (pedido do RH, 17/12/2026: "não dá para ter tudo em um lugar só?"). PURO.
 * Cada aba pede a SUA permissão; a que o perfil não vê não aparece.
 */
export const TITULO_VAGAS_E_CANDIDATOS = 'Vagas e Candidatos';
export type AbaDoMenu = 'vagas' | 'candidatos' | 'painel';
export interface AbaMontada { id: AbaDoMenu; label: string; href: string; active: boolean; testId: string }

export function abasDeVagasECandidatos(pode: { vagas: boolean; candidatos: boolean }, ativa: AbaDoMenu): AbaMontada[] {
  const todas: (Omit<AbaMontada, 'active'> & { mostra: boolean })[] = [
    { id: 'vagas', label: 'Vagas', href: '/modulos/vagas', testId: 'aba-vagas', mostra: pode.vagas },
    { id: 'candidatos', label: 'Candidatos', href: '/modulos/candidatos', testId: 'aba-candidatos', mostra: pode.candidatos },
    { id: 'painel', label: 'Painel', href: '/modulos/vagas?visao=painel', testId: 'aba-painel', mostra: pode.vagas },
  ];
  return todas.filter((a) => a.mostra).map(({ mostra: _m, ...a }) => ({ ...a, active: a.id === ativa }));
}
