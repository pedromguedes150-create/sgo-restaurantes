/**
 * v1.249.1 — Os avisos de VAGAS na tela inicial ("Precisa da sua atenção").
 * PURO: recebe as contagens já no alcance do usuário e devolve as linhas.
 * Quem aprova vê o que espera a decisão dele; quem pede vê o que foi devolvido.
 */
export interface ResumoDeVagasNoInicio {
  /** Vagas aguardando a aprovação de quem está olhando (0 para quem não aprova). */
  aguardando: number;
  /** Destas, quantas já passaram do prazo de 1 dia útil. */
  foraDoPrazo: number;
  /** Há quanto tempo espera a mais antiga ("3 h", "2 dias"); nulo sem vaga. */
  maisAntigaHa: string | null;
  /** Vagas aprovadas com currículo novo para o supervisor avaliar. */
  curriculos: number;
  /** Vagas devolvidas para quem pede corrigir. */
  devolvidas: number;
}

export interface AvisoDeVagas {
  id: string;
  gravidade: 'critico' | 'atencao' | 'ok';
  rotulo: string;
  unidade: null;
  problema: string;
  quando: string | null;
  acao: string;
  href: string;
}

export const RESUMO_VAZIO: ResumoDeVagasNoInicio = { aguardando: 0, foraDoPrazo: 0, maisAntigaHa: null, curriculos: 0, devolvidas: 0 };

export function avisosDeVagasNoInicio(r: ResumoDeVagasNoInicio): AvisoDeVagas[] {
  const avisos: AvisoDeVagas[] = [];
  if (r.aguardando > 0) {
    avisos.push({
      id: 'vagas-aprovar',
      gravidade: r.foraDoPrazo > 0 ? 'critico' : 'atencao',
      rotulo: 'Vagas',
      unidade: null,
      problema: `${r.aguardando} solicitação(ões) de vaga aguardando a sua aprovação` + (r.foraDoPrazo > 0 ? ` — ${r.foraDoPrazo} fora do prazo de 1 dia útil` : ''),
      quando: r.maisAntigaHa ? `há ${r.maisAntigaHa}` : null,
      acao: 'Aprovar ou devolver',
      href: '/modulos/vagas',
    });
  }
  if (r.curriculos > 0) {
    avisos.push({
      id: 'vagas-curriculos', gravidade: 'atencao', rotulo: 'Vagas', unidade: null,
      problema: `${r.curriculos} vaga(s) com currículo novo para você avaliar`,
      quando: null, acao: 'Enviar ao RH ou recusar', href: '/modulos/vagas',
    });
  }
  if (r.devolvidas > 0) {
    avisos.push({
      id: 'vagas-devolvidas', gravidade: 'atencao', rotulo: 'Vagas', unidade: null,
      problema: `${r.devolvidas} solicitação(ões) de vaga devolvida(s) para ajuste`,
      quando: null, acao: 'Corrigir e reenviar', href: '/modulos/vagas',
    });
  }
  return avisos;
}
