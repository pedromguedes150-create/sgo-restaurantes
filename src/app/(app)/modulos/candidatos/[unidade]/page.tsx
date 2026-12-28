import { notFound, redirect } from 'next/navigation';

/**
 * Endereço ANTIGO do candidato (`/modulos/candidatos/<id>?unidade=<unidade>`,
 * até a v1.255.x). Desde a v1.256.0 a unidade vai no CAMINHO; o link velho é
 * levado ao novo. A conferência de alcance é da tela de destino.
 */
export default function EnderecoAntigoDoCandidato({ params, searchParams }: { params: { unidade: string }; searchParams: { unidade?: string } }) {
  const unidade = searchParams.unidade ?? '';
  const id = decodeURIComponent(params.unidade);
  if (!/^[\w-]{1,60}$/.test(unidade) || !/^[\w-]{1,120}$/.test(id)) notFound();
  redirect(`/modulos/candidatos/${unidade}/${encodeURIComponent(id)}`);
}
