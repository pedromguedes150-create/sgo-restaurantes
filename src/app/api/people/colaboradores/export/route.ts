import * as XLSX from 'xlsx';
import { getSessionUser } from '@/lib/auth/session';
import { guardaDaRota } from '@/lib/permissions/guarda-rota-api';
import { prisma } from '@/lib/db/prisma';
import { unitScopeWhere } from '@/lib/scope/unit-scope';
import { audit } from '@/lib/audit';
import { shortUnitName } from '@/lib/unit-name';
import { unidadeDeApoio } from '@/lib/manager-schedule-semana';
import { cpfParaExibir } from '@/lib/people/perfil-360';
import { hojeNaOperacao } from '@/lib/controle-gerentes-dados';
import { linhasDaRelacao } from '@/lib/people/relacao-colaboradores';

/**
 * RELAÇÃO DE COLABORADORES em Excel (v1.250.0) — os ATIVOS das unidades do
 * alcance de quem baixa, uma linha por colaborador × unidade.
 *
 * Por padrão ficam fora as unidades de apoio (Centro de Distribuição e
 * Produtos); `?apoio=1` as inclui. O CPF sai cheio só para quem já o vê cheio
 * no sistema (Admin, CEO, Supervisão, Financeiro); para os demais, mascarado.
 * É dado pessoal: cada download fica na Auditoria (sem os dados, só a contagem).
 */
export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return new Response('Não autenticado', { status: 401 });
  const negado = await guardaDaRota(user.role, req);
  if (negado) return negado;

  const comApoio = new URL(req.url).searchParams.get('apoio') === '1';
  const todas = await prisma.unit.findMany({ where: { active: true, ...unitScopeWhere(user, 'id') }, orderBy: { name: 'asc' }, select: { id: true, name: true, operationType: true } });
  const unidades = todas.filter((u) => comApoio || !unidadeDeApoio(u));
  const ids = unidades.map((u) => u.id);
  const pessoas = await prisma.collaborator.findMany({
    where: { active: true, units: { some: { unitId: { in: ids } } } },
    orderBy: { name: 'asc' },
    select: { name: true, cpf: true, jobTitle: true, externalId: true, hireDate: true, hireDateManual: true, units: { select: { unitId: true } } },
  });

  const { linhas, porUnidade } = linhasDaRelacao(
    unidades.map((u) => ({ id: u.id, nome: shortUnitName(u.name) })),
    pessoas.map((p) => ({ nome: p.name, cpf: cpfParaExibir(p.cpf, user.role), cargo: p.jobTitle, matricula: p.externalId, admissao: p.hireDateManual ?? p.hireDate, unitIds: p.units.map((x) => x.unitId) })),
  );
  const hoje = hojeNaOperacao();
  const dataBR = hoje.split('-').reverse().join('/');

  const ws1 = XLSX.utils.aoa_to_sheet([
    ['GRUPO BEIJA-FLOR — RELAÇÃO DE COLABORADORES ATIVOS'],
    [`Emitido em ${dataBR} · ${unidades.length} unidade(s) · ${linhas.length} linha(s)${comApoio ? '' : ' · sem Centro de Distribuição e Produtos'}`],
    [],
    ['Unidade', 'Colaborador', 'CPF', 'Função', 'Matrícula', 'Admissão'],
    ...linhas.map((l) => [l.unidade, l.nome, l.cpf, l.cargo, l.matricula, l.admissao]),
  ]);
  ws1['!cols'] = [28, 40, 16, 32, 12, 12].map((wch) => ({ wch }));
  const ws2 = XLSX.utils.aoa_to_sheet([
    ['Unidade', 'Colaboradores ativos'],
    ...porUnidade.map((u) => [u.unidade, u.total]),
    ['TOTAL (linhas)', linhas.length],
  ]);
  ws2['!cols'] = [32, 22].map((wch) => ({ wch }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws1, 'Colaboradores');
  XLSX.utils.book_append_sheet(wb, ws2, 'Por unidade');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;

  await audit({ userId: user.id, action: 'COLLABORATORS_EXPORT', module: 'PEOPLE', entity: 'Collaborator', metadata: { unidades: unidades.length, linhas: linhas.length, comApoio } });
  return new Response(new Uint8Array(buf), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="colaboradores_${hoje}.xlsx"`,
      'Cache-Control': 'no-store',
    },
  });
}
