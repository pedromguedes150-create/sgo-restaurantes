import { NextResponse } from 'next/server';
import { isFullAccess, permissoesEfetivasDoRequest } from '@/lib/permissions';
import type { Role } from '@prisma/client';

/**
 * A matriz de perfis valendo nas ROTAS.
 *
 * Até a v1.66.0 ela valia no menu e na porta das telas (guarda de rota, v1.51.0),
 * mas **1 de 105 rotas de API** checava alguma coisa: "Editar" desmarcado tirava
 * o botão e a requisição continuava passando. Aqui a matriz passa a valer também
 * na gravação — e nos relatórios, que baixam dado inteiro por um GET.
 *
 * Regras que sustentam o desenho:
 * - **Rota não mapeada não é barrada.** Barrar o desconhecido derrubaria fluxo
 *   sem aviso; o teste de cobertura é que obriga a mapear (ou a declarar por que
 *   fica de fora).
 * - **`ver` × `editar`**: exportação e consulta pedem só `ver` — pedir `editar`
 *   trancaria quem tem acesso de leitura, que é justamente o caso comum.
 * - O caminho é casado por **prefixo mais longo**, como na guarda das telas, de
 *   modo que `/api/notes/export` não caia na regra de `/api/notes`.
 * - **`[id]` na chave é curinga de um segmento** (auditoria de 04/09): a chave
 *   fica com a mesma grafia do disco e a rota de detalhe entra no mapa por
 *   nome, em vez de herdar a regra do prefixo — `/api/occurrences/[id]/update`
 *   é "Ocorrências", não "Registrar ocorrência".
 */

type Exigencia = 'ver' | 'editar';
interface RegraDeRota { modulo: string; exigir: Exigencia }

/** Rota → parte da matriz que manda nela. */
export const REGRAS: Record<string, RegraDeRota> = {
  '/api/admin': { modulo: 'CONFIG', exigir: 'editar' },
  '/api/admin/ops': { modulo: 'CONFIG', exigir: 'editar' },
  '/api/ai/checklist-photo': { modulo: 'TASKS', exigir: 'editar' },
  '/api/ai/product-standard-check': { modulo: 'TASKS', exigir: 'editar' },
  '/api/audit/export': { modulo: 'AUDIT', exigir: 'ver' },

  '/api/cancellations/register': { modulo: 'CANCELLATIONS', exigir: 'editar' },
  '/api/cancellations/[id]/justify': { modulo: 'CANCELLATIONS', exigir: 'editar' },
  '/api/cancellations/import': { modulo: 'CANCELLATIONS', exigir: 'editar' },
  '/api/cancellations/items': { modulo: 'CANCELLATIONS_ITEMS', exigir: 'editar' },
  '/api/cancellations/analysis': { modulo: 'CANCELLATIONS_ANALYSIS', exigir: 'ver' },
  '/api/cancellations/export': { modulo: 'CANCELLATIONS_REPORT', exigir: 'ver' },

  '/api/cash': { modulo: 'CASH', exigir: 'editar' },
  '/api/cash/vault': { modulo: 'CASH', exigir: 'editar' },
  '/api/cash/vault/history': { modulo: 'CASH_TAB_HISTORY', exigir: 'ver' },
  '/api/cash/export': { modulo: 'CASH', exigir: 'ver' },
  '/api/cash/denominations': { modulo: 'CASH_CONFIG', exigir: 'editar' },

  '/api/certificates': { modulo: 'CERTIFICATES_TAB_NEW', exigir: 'editar' },
  '/api/certificates/read': { modulo: 'CERTIFICATES', exigir: 'ver' },
  '/api/certificates/config': { modulo: 'CONFIG_CERTIFICATES', exigir: 'editar' },
  '/api/certificates/auditoria': { modulo: 'CERTIFICATES_TAB_AUDIT', exigir: 'ver' },
  '/api/certificates/auditoria/export': { modulo: 'CERTIFICATES_TAB_AUDIT', exigir: 'ver' },
  '/api/certificates/rh/export': { modulo: 'CERTIFICATES_TAB_RH', exigir: 'ver' },
  '/api/certificates/export': { modulo: 'CERTIFICATES_REPORT', exigir: 'ver' },
  /* v1.184.0 — a rota confere 'editar' por ação (informar/vincular/decidir); justificar é do gerente com 'ver' */
  '/api/auditoria-operacional': { modulo: 'OPERATIONAL_AUDIT', exigir: 'ver' },
  /* v1.185.0 — pedidos por setor: enviar é da unidade (ORDERS); receber/atender é do separador (ORDERS_INBOX) */
  '/api/pedidos': { modulo: 'ORDERS', exigir: 'editar' },
  '/api/pedidos/recebidos': { modulo: 'ORDERS_INBOX', exigir: 'editar' },
  '/api/auditoria-operacional/export': { modulo: 'OPERATIONAL_AUDIT', exigir: 'ver' },

  /* v1.212.0 — Central de Currículos: encaminhar é 'editar'; ver a linha do tempo e o arquivo é 'ver' (+ escopo por unidade na lib) */
  '/api/curriculos': { modulo: 'RESUMES', exigir: 'editar' },
  '/api/curriculos/[id]': { modulo: 'RESUMES', exigir: 'ver' },
  '/api/curriculos/[id]/anexo': { modulo: 'RESUMES', exigir: 'ver' },
  '/api/curriculos/cargos': { modulo: 'CONFIG_RESUMES', exigir: 'editar' },
  '/api/curriculos/ler': { modulo: 'RESUMES', exigir: 'editar' },

  /* v1.227.0 — Solicitação de Vagas: pedir é 'editar'; nas ações da vaga a porta é 'ver' e a lib
     confere QUEM pode o quê (dono × aprovador, por situação) — quem só aprova também passa. */
  '/api/vagas': { modulo: 'VAGAS', exigir: 'editar' },
  /* v1.250.0 — Quadro Ideal: a porta é 'ver'; quem altera (ADMIN/CEO) é conferido na lib. */
  '/api/quadro-ideal': { modulo: 'QUADRO_IDEAL', exigir: 'ver' },
  '/api/vagas/[id]': { modulo: 'VAGAS', exigir: 'ver' },
  /* v1.254.0 — Candidatos do RH: a porta é 'ver'; gravar ficha e agir exigem 'editar', conferido na lib (rh.ts). */
  '/api/candidatos': { modulo: 'CANDIDATOS', exigir: 'ver' },
  '/api/vagas/[id]/curriculo/[cid]': { modulo: 'VAGAS', exigir: 'ver' },

  /* v1.233.0 — Pedidos de serviço: abrir, cancelar e avaliar são 'editar'; a lib confere QUEM (quem pediu, o Admin). */
  '/api/servicos': { modulo: 'SERVICE_REQUESTS', exigir: 'editar' },
  '/api/servicos/[id]': { modulo: 'SERVICE_REQUESTS', exigir: 'editar' },
  '/api/servicos/destinos': { modulo: 'CONFIG_SERVICE_REQUESTS', exigir: 'editar' },

  '/api/checklist-forms': { modulo: 'CHECKLIST_FORMS', exigir: 'editar' },
  '/api/checklist-models/import': { modulo: 'CONFIG_MODELS', exigir: 'editar' },
  '/api/checklist-models/export': { modulo: 'CONFIG_MODELS', exigir: 'ver' },

  '/api/commands/count': { modulo: 'COMMANDS', exigir: 'editar' },
  '/api/commands/session': { modulo: 'COMMANDS', exigir: 'editar' },
  '/api/commands/programacao': { modulo: 'CONFIG_COMMANDS', exigir: 'editar' },
  '/api/commands/divergences': { modulo: 'COMMANDS', exigir: 'editar' },
  '/api/commands/replacements': { modulo: 'COMMANDS', exigir: 'editar' },
  '/api/commands/scan': { modulo: 'COMMANDS_SCAN', exigir: 'editar' },
  '/api/commands/open-analysis': { modulo: 'COMMANDS_OPEN', exigir: 'editar' },

  '/api/communications': { modulo: 'COMMUNICATION_TAB_NEW', exigir: 'editar' },

  '/api/gas': { modulo: 'GAS', exigir: 'editar' },
  /* Estoque: bipar é leitura, mas as demais ações do mesmo endereço gravam —
     e a regra é a do verbo mais forte. Quem só pode VER abre a tela e não
     declara nada. */
  '/api/estoque': { modulo: 'STOCK', exigir: 'editar' },
  '/api/gas/contracts': { modulo: 'GAS_TAB_CONTRACTS', exigir: 'editar' },
  '/api/gas/contracts/documents': { modulo: 'GAS_TAB_CONTRACTS', exigir: 'editar' },
  '/api/gas/export': { modulo: 'GAS', exigir: 'ver' },

  '/api/higiene/manage': { modulo: 'HYGIENE', exigir: 'editar' },
  '/api/higiene/manage/alertas': { modulo: 'HYGIENE', exigir: 'ver' },

  '/api/inventory': { modulo: 'INVENTORY', exigir: 'editar' },
  '/api/inventory/[id]/confirm': { modulo: 'INVENTORY', exigir: 'editar' },
  '/api/inventory-equip': { modulo: 'INVENTORY', exigir: 'editar' },
  '/api/utensilios': { modulo: 'UTENSILS', exigir: 'editar' },
  '/api/utensilios/catalogo': { modulo: 'CONFIG_UTENSILS', exigir: 'editar' },

  '/api/metas/export': { modulo: 'METAS', exigir: 'ver' },
  // PDF de bonificações (v1.242.0): a rota ainda exige ver a rede (Admin/CEO/Supervisor), como a aba Apuração
  '/api/metas/apuracao/pdf': { modulo: 'METAS', exigir: 'ver' },
  // v1.259.0 — PDF do mês da coleta de óleo: só leitura
  '/api/oil/relatorio': { modulo: 'OIL', exigir: 'ver' },
  // Salvar a apuração do mês (v1.243.0): a lib ainda exige ADMIN/CEO
  '/api/metas/apuracao': { modulo: 'METAS', exigir: 'editar' },
  '/api/metas/nao-se-aplica': { modulo: 'METAS', exigir: 'editar' },
  // Uso do SGO (v1.164.0): Excel da aba; a rota ainda exige ver a rede (Admin/CEO/Supervisor)
  '/api/metas/uso/export': { modulo: 'METAS', exigir: 'ver' },
  '/api/metas/consolidado': { modulo: 'METAS_CONSOLIDADO', exigir: 'ver' },

  '/api/notes': { modulo: 'NOTES_TAB_LIST', exigir: 'editar' },
  '/api/notes/[id]/status': { modulo: 'NOTES_TAB_LIST', exigir: 'editar' },
  '/api/notes/due': { modulo: 'NOTES_TAB_DUE', exigir: 'ver' },
  '/api/notes/export': { modulo: 'NOTES', exigir: 'ver' },
  '/api/notes/gas-import': { modulo: 'NOTES', exigir: 'editar' },

  '/api/occurrences': { modulo: 'OCCURRENCES_NEW', exigir: 'editar' },
  '/api/occurrences/[id]/update': { modulo: 'OCCURRENCES', exigir: 'editar' },
  // lote (em andamento / reclassificar): a lib ainda exige Supervisor/Admin/CEO
  '/api/occurrences/batch': { modulo: 'OCCURRENCES', exigir: 'editar' },

  // despesas do cofre: lançar exige editar; devolver é conferido na lib (só o escritório)
  '/api/expenses': { modulo: 'EXPENSES', exigir: 'editar' },
  '/api/payments': { modulo: 'PAYMENTS_TAB_NEW', exigir: 'editar' },
  // aprovar/reprovar em lote é a aba Aprovar (estava em Pagar até a v1.75.0)
  '/api/payments/batch': { modulo: 'PAYMENTS_TAB_APPROVE', exigir: 'editar' },
  // marcar pagas em lote é a aba Pagar — rota separada para a matriz valer
  '/api/payments/pay-batch': { modulo: 'PAYMENTS_TAB_PAY', exigir: 'editar' },
  '/api/payments/freelancer-calc': { modulo: 'PAYMENTS', exigir: 'ver' },
  '/api/payments/freelancer-report': { modulo: 'PAYMENTS_FREELANCER_REPORT', exigir: 'ver' },
  // exportar a consolidação é leitura: quem vê a tela baixa o Excel dela
  '/api/payments/consolidacao': { modulo: 'PAYMENTS_CONSOLIDATION', exigir: 'ver' },

  '/api/people/evaluation': { modulo: 'PEOPLE_EVALUATION', exigir: 'editar' },
  // modelos de avaliação por função (v1.161.0): configuração, só Admin/CEO na lib
  '/api/people/evaluation/modelos': { modulo: 'CONFIG_EVALUATION', exigir: 'editar' },
  // plano de desenvolvimento e revisão (v1.162.0): quem edita a avaliação; perfis conferidos na lib
  '/api/people/evaluation/pdi': { modulo: 'PEOPLE_EVALUATION', exigir: 'editar' },
  '/api/people/evaluation/revisao': { modulo: 'PEOPLE_EVALUATION', exigir: 'editar' },
  // painel: quem vê a tela baixa o Excel dela
  '/api/people/evaluation/painel/export': { modulo: 'PEOPLE_EVALUATION', exigir: 'ver' },
  '/api/hora-extra/export': { modulo: 'HORA_EXTRA', exigir: 'ver' },
  '/api/hora-extra/vinculo': { modulo: 'HORA_EXTRA', exigir: 'editar' },
  '/api/people/payouts': { modulo: 'PEOPLE_PAYOUTS', exigir: 'editar' },
  '/api/people/payouts/export': { modulo: 'PEOPLE_PAYOUTS', exigir: 'ver' },
  /* v1.250.0 — relação de colaboradores ativos em Excel: quem vê a aba Colaboradores baixa (CPF mascarado por perfil na rota). */
  '/api/people/colaboradores/export': { modulo: 'PEOPLE_TAB_STAFF', exigir: 'ver' },
  '/api/comissao/apuracao': { modulo: 'COMMISSION', exigir: 'editar' },
  '/api/comissao/colaboradores': { modulo: 'COMMISSION', exigir: 'editar' },
  '/api/comissao/config': { modulo: 'CONFIG_COMMISSION', exigir: 'editar' },
  '/api/comissao/swile': { modulo: 'COMMISSION', exigir: 'ver' },
  '/api/comissao/vinculos': { modulo: 'COMMISSION', exigir: 'editar' },
  '/api/people/probation': { modulo: 'PEOPLE_PROBATION', exigir: 'editar' },
  '/api/people/vacations': { modulo: 'PEOPLE_TAB_VACATION', exigir: 'editar' },
  '/api/people/vacations/[id]': { modulo: 'PEOPLE_TAB_VACATION', exigir: 'editar' },
  '/api/people/vacations/abono': { modulo: 'PEOPLE_TAB_VACATION', exigir: 'editar' },
  '/api/people/vacations/ajuste': { modulo: 'PEOPLE_TAB_VACATION', exigir: 'editar' },
  '/api/people/vacations/periodo': { modulo: 'PEOPLE_TAB_VACATION', exigir: 'editar' },
  '/api/people/schedule/[id]': { modulo: 'SCHEDULE', exigir: 'editar' },

  '/api/perfis': { modulo: 'CONFIG_PROFILES', exigir: 'editar' },

  // Mora sob o prefixo público do fechamento, como `/api/higiene/manage`: o
  // prefixo mais longo vence, então esta entra na matriz e a pública não.
  '/api/pizzas/sabores': { modulo: 'CONFIG_PIZZAS', exigir: 'editar' },
  // Ficha do produto (códigos, lote): manter o catálogo é editar o catálogo.
  '/api/products/ficha': { modulo: 'CONFIG_PRODUCTS', exigir: 'editar' },
  '/api/products/classificacao': { modulo: 'CONFIG_PRODUCTS', exigir: 'editar' },
  // Propostas de setor por IA (gerar + aprovar/rejeitar do Coordenador).
  '/api/products/propostas': { modulo: 'CONFIG_PRODUCTS', exigir: 'editar' },
  // Correção de massas pela GESTÃO (qualquer dia, retroativo com motivo). O
  // perfil que corrige também é conferido em portaDaSessao (massas.ts).
  '/api/pizzas/gestao': { modulo: 'PIZZAS', exigir: 'editar' },
  '/api/pizzas/massas/gestao': { modulo: 'PIZZAS', exigir: 'editar' },
  // Receita padrão da massa: só ADMIN/CEO, conferido em salvarReceita (producao-massa.ts).
  '/api/pizzas/producao/gestao': { modulo: 'PIZZAS', exigir: 'editar' },

  /* O importador e a configuração de participantes são portas diferentes: quem
     importa a planilha do mês não precisa poder mudar QUEM entra no consolidado. */
  '/api/ticket-medio/importar': { modulo: 'TICKET_MEDIA_IMPORT', exigir: 'editar' },
  '/api/ticket-medio/participantes': { modulo: 'CONFIG_TICKET_MEDIA', exigir: 'editar' },

  '/api/pops': { modulo: 'POPS', exigir: 'editar' },
  // Padronização de Preparo: criar/importar/editar/foto/situação gravam; a lib ainda exige ADMIN.
  '/api/padronizacao': { modulo: 'PREP_STANDARDS', exigir: 'editar' },
  '/api/product-standards': { modulo: 'CONFIG_PRODUCT_STANDARDS', exigir: 'editar' },
  '/api/products/pedido': { modulo: 'PRODUCTS', exigir: 'editar' },
  '/api/products/separacao': { modulo: 'PRODUCT_SEPARATION', exigir: 'editar' },
  '/api/products/envio': { modulo: 'PRODUCT_SEPARATION', exigir: 'editar' },
  '/api/products/recebimento': { modulo: 'PRODUCTS', exigir: 'editar' },
  '/api/products/import': { modulo: 'CONFIG_PRODUCTS', exigir: 'editar' },
  '/api/products/setores': { modulo: 'CONFIG_CD_SECTORS', exigir: 'editar' },

  '/api/rh/sync': { modulo: 'CONFIG_INTEGRATIONS', exigir: 'editar' },
  // v1.169.0 — Reembolso: comprovante (foto/PDF) de quem lança; planilha de quem vê a lista
  '/api/payments/comprovante': { modulo: 'PAYMENTS_TAB_NEW', exigir: 'editar' },
  '/api/payments/reembolsos/export': { modulo: 'PAYMENTS_REEMBOLSOS', exigir: 'ver' },
  // v1.168.0 — envio SGO→RH: demanda do gerente; fila de saída (reenviar/processar) — a lib ainda exige ADMIN/CEO na fila
  '/api/rh/demandas': { modulo: 'RH_DEMANDS', exigir: 'editar' },
  '/api/rh/demandas/[id]/anexo': { modulo: 'RH_DEMANDS', exigir: 'ver' },
  '/api/rh/saida': { modulo: 'CONFIG_RH_SAIDA', exigir: 'editar' },
  '/api/rh/entrada': { modulo: 'CONFIG_INTEGRATIONS', exigir: 'editar' }, // v1.183.0 — token de entrada do RH pela tela
  // v1.166.0: razões sociais adicionais por unidade + conferência (a lib ainda exige ADMIN/CEO)
  '/api/rh/razoes': { modulo: 'CONFIG_UNITS', exigir: 'editar' },
  '/api/rh/test': { modulo: 'CONFIG_INTEGRATIONS', exigir: 'ver' },
  // Ping da v2: só status/erro/forma, sem dado do RH — por isso pode viver em produção.
  '/api/rh/v2/ping': { modulo: 'CONFIG_INTEGRATIONS', exigir: 'ver' },
  // chaves da API Global (criar / ativar / desativar / revogar): só quem edita Integrações
  '/api/api-global/chaves': { modulo: 'CONFIG_INTEGRATIONS', exigir: 'editar' },

  '/api/schedule': { modulo: 'SCHEDULE', exigir: 'editar' },
  /* v1.253.0 — termo de mudança de horário: agir no termo é da Escala; consultar histórico e o PDF é de Pessoas (+ escopo na lib) */
  '/api/termos-escala': { modulo: 'SCHEDULE', exigir: 'editar' },
  '/api/termos-escala/historico': { modulo: 'PEOPLE', exigir: 'ver' },
  '/api/termos-escala/[id]/pdf': { modulo: 'PEOPLE', exigir: 'ver' },
  '/api/zapsign/config': { modulo: 'CONFIG_INTEGRATIONS', exigir: 'editar' },
  '/api/schedule/absence': { modulo: 'SCHEDULE_TAB_ACTUAL', exigir: 'editar' },
  '/api/schedule/export': { modulo: 'SCHEDULE', exigir: 'ver' },
  '/api/schedule-changes': { modulo: 'SCHEDULE_SWAPS', exigir: 'editar' },
  '/api/schedule-templates': { modulo: 'CONFIG_SCHEDULES', exigir: 'editar' },
  '/api/manager-schedule': { modulo: 'MANAGER_SCHEDULE', exigir: 'editar' },
  // a PRÓPRIA folga (v1.170.0): porta do gerente, a lib só grava para ele mesmo
  '/api/manager-schedule/propria': { modulo: 'MANAGER_SCHEDULE_OWN', exigir: 'editar' },

  '/api/supervision': { modulo: 'SUPERVISION', exigir: 'editar' },
  '/api/supervision/export': { modulo: 'SUPERVISION', exigir: 'ver' },
  '/api/supervision/operacional': { modulo: 'SUPERVISION_TAB_OPERATIONAL', exigir: 'editar' },
  '/api/supervision/operacional/export': { modulo: 'SUPERVISION_TAB_OPERATIONAL', exigir: 'ver' },
  '/api/plano-de-acao': { modulo: 'VISIT_ACTIONS', exigir: 'editar' },

  '/api/suppliers': { modulo: 'CONFIG_SUPPLIERS', exigir: 'editar' },

  '/api/tasks/generate': { modulo: 'TASKS', exigir: 'editar' },
  '/api/terminations': { modulo: 'TERMINATIONS', exigir: 'editar' },
  '/api/terminations/carta': { modulo: 'TERMINATIONS_TAB_NEW', exigir: 'editar' }, // carta de pedido de demissão (PDF) — v1.168.0
  '/api/training': { modulo: 'TRAINING', exigir: 'editar' },

  '/api/waste': { modulo: 'WASTE', exigir: 'editar' },
  '/api/waste/export': { modulo: 'WASTE', exigir: 'ver' },
  '/api/waste/consolidado/export': { modulo: 'WASTE', exigir: 'ver' },
  // Sobras Salgados (unidades): lançar é editar Desperdícios; o catálogo de
  // tipos/motivos é conferido de novo na lib (só Admin/CEO).
  '/api/waste/salgados': { modulo: 'WASTE', exigir: 'editar' },
  '/api/waste/sem-sobra': { modulo: 'WASTE', exigir: 'editar' },
  '/api/waste/salgados/export': { modulo: 'WASTE', exigir: 'ver' },
  '/api/workforce': { modulo: 'PEOPLE_MAP', exigir: 'editar' },
  '/api/workforce/requirements': { modulo: 'PEOPLE_MAP', exigir: 'editar' },
};

/**
 * Rotas que ficam FORA da matriz, e por quê. O teste de cobertura exige que
 * toda rota esteja aqui ou no mapa acima — é o que impede uma rota nova nascer
 * sem ninguém decidir quem pode chamá-la.
 */
export const FORA_DA_MATRIZ: Record<string, string> = {
  '/api/auth/login': 'autenticação',
  '/api/auth/logout': 'autenticação',
  '/api/auth/refresh': 'autenticação',
  '/api/health': 'monitoração (sem sessão)',
  '/api/push': 'notificação no aparelho do próprio usuário',
  '/api/push/key': 'chave pública do push',
  '/api/notifications': 'avisos do próprio usuário (lista paginada do menu da barra)',
  '/api/notifications/[id]': 'apagar um aviso do próprio usuário',
  '/api/notifications/read': 'avisos do próprio usuário',
  '/api/notifications/novas': 'avisos novos do próprio usuário (aviso ao vivo no topo da tela)',
  '/api/nav/pendencias': 'contagens de pendência da barra — cada módulo conta com o seu próprio recorte de perfil e unidade',
  '/api/profile': 'Meu Perfil — dados do próprio usuário',
  '/api/terms/accept': 'aceite do termo pelo próprio usuário',
  '/api/manager-area': 'já tem guarda por aba (v1.64.0)',
  '/api/checklists/public': 'ficha preenchida por link, sem login',
  '/api/integracoes/rh/[evento]': 'webhook do RH, autenticado por chave própria',
  '/api/v1/status': 'API Global do SGO — máquina-a-máquina, autenticada por X-API-Key em comApiKey (src/lib/api-global/guarda.ts)',
  '/api/v1': 'API Global do SGO — máquina-a-máquina, só GET, autenticada por X-API-Key em comApiKey (src/lib/api-global/guarda.ts) — catálogo (v1.167.0)',
  '/api/v1/estrutura': 'API Global do SGO — máquina-a-máquina, só GET, autenticada por X-API-Key em comApiKey (src/lib/api-global/guarda.ts) — árvore do menu (v1.167.0)',
  '/api/v1/[entidade]': 'API Global do SGO — máquina-a-máquina, só GET, autenticada por X-API-Key em comApiKey (src/lib/api-global/guarda.ts) — lista paginada por entidade do registro (v1.167.0)',
  '/api/v1/[entidade]/resumo': 'API Global do SGO — máquina-a-máquina, só GET, autenticada por X-API-Key em comApiKey (src/lib/api-global/guarda.ts) — agregados no banco (v1.167.0)',
  '/api/v1/atestados/nomenclaturas': 'API Global do SGO — máquina-a-máquina, só GET, autenticada por X-API-Key em comApiKey (src/lib/api-global/guarda.ts) — a correspondência SGO ↔ RH por nomenclatura (v1.198.0)',
  '/api/v1/metas': 'API Global do SGO — máquina-a-máquina, só GET, autenticada por X-API-Key em comApiKey (src/lib/api-global/guarda.ts) — ranking de metas (v1.167.0)',
  '/api/v1/uso': 'API Global do SGO — máquina-a-máquina, só GET, autenticada por X-API-Key em comApiKey (src/lib/api-global/guarda.ts) — painel de uso (v1.167.0)',
  '/api/v1/atestados/[id]/anexo': 'API Global do SGO — máquina-a-máquina, só GET, autenticada por X-API-Key em comApiKey (src/lib/api-global/guarda.ts) — o arquivo do atestado (fileUrl, v1.190.0)',
  '/api/v1/curriculos': 'API Global do SGO — máquina-a-máquina, só GET, autenticada por X-API-Key em comApiKey + chave com `canReadResumes` (v1.212.0) — currículos para o sistema do RH',
  '/api/v1/curriculos/[id]/anexo': 'API Global do SGO — máquina-a-máquina, só GET, autenticada por X-API-Key em comApiKey + chave com `canReadResumes` (v1.212.0) — o arquivo do currículo',
  '/api/v1/rh-diagnostico': 'API Global do SGO — máquina-a-máquina, só GET, autenticada por X-API-Key em comApiKey (src/lib/api-global/guarda.ts) — diagnóstico do RH (v1.167.0)',
  '/api/lgpd/collaborator/[id]/export': 'LGPD — só ADMIN/CEO, checado no próprio handler (lgpd/collaborator/[id]/export/route.ts); não há módulo LGPD na matriz',
  '/api/entry-date': 'editEntryDate (src/lib/late-entry.ts): só ADMIN/SUPERVISOR + canAccessUnit do lançamento',
  '/api/oil': 'já tem guarda por aba (v1.66.0)',
  '/api/products': 'já tem guarda por aba (v1.66.0)',
  '/api/maintenance/tickets': 'já tem guarda por aba (v1.66.0)',
  '/api/maintenance/plans': 'já tem guarda por aba (v1.66.0)',
  '/api/communications/[id]': 'updateCommunication/setCommunicationPinned (src/lib/communications/update.ts): só o AUTOR (authorId === user.id)',
  '/api/communications/[id]/confirm': 'confirmação de leitura pelo próprio destinatário',
  '/api/communications/[id]/remind': 'remindPendingCommunication → getCommunication.canManage (src/lib/communications/query.ts): autor, ou ADMIN/CEO/SUPERVISOR com a unidade no escopo',
  '/api/notes/[id]': 'updateNote/deleteNote (src/lib/notes/create.ts): canManageNotes = SUPERVISOR/ADMIN/CEO + canAccessUnit',
  '/api/occurrences/[id]/close': 'closeOccurrence (src/lib/occurrences/close.ts): só SUPERVISOR/ADMIN/CEO + canAccessUnit',
  '/api/occurrences/[id]/progress': 'markInProgress (src/lib/occurrences/close.ts): só SUPERVISOR/ADMIN/CEO + canAccessUnit',
  '/api/payments/[id]': 'guarda por aba (approve/reject/approverEdit → Aprovar, pay → Pagar) + src/lib/payments/approve.ts: approverRolesFor (c/ delegação) + segregação + canAccessUnit; adminEdit/adminDelete: ADMIN',
  '/api/pops/[id]/read': 'confirmação de leitura do POP pelo próprio usuário',
  '/api/tasks/[id]/checklist': 'execução da tarefa do dia pelo responsável',
  '/api/tasks/[id]/complete': 'conclusão da tarefa do dia pelo responsável',
  '/api/tasks/[id]/draft': 'rascunho da tarefa do dia pelo responsável',
  '/api/commands/divergences/[id]': 'setInvestigating/closeDivergence (src/lib/commands/lifecycle.ts): isResolver = SUPERVISOR/ADMIN/CEO + canAccessUnit',
  '/api/higiene': 'PÚBLICA — o QR do banheiro é lido por cliente, sem login',
  '/api/pizzas': 'PÚBLICA — fechamento preenchido por link interno, sem login; a unidade vem do token da URL (src/lib/pizzas/acesso.ts: unidadePorToken)',
  '/api/pizzas/massas': 'PÚBLICA — massas/desperdícios/contagem pelo mesmo link interno, sem login; só o dia ATUAL (src/lib/pizzas/massas.ts: podeMexerNoDia)',
  '/api/pizzas/producao': 'PÚBLICA — Calculadora de Produção de Massa pelo link próprio, sem login; a unidade vem do token (src/lib/pizzas/producao-massa.ts: unidadeDaCalculadora); só calcula e registra produção, não altera a receita',
  '/api/communications/pending': 'os comunicados pendentes do próprio usuário',
  '/api/products/export': 'só ADMIN/CEO/SUPERVISOR no próprio handler (products/export/route.ts), igual ao padrão de CONFIG_PRODUCTS; handler sem req',
};

/** A chave casa com o caminho? `[id]` vale por um segmento qualquer. */
function casa(rota: string, pathname: string): boolean {
  if (!rota.includes('[')) return pathname === rota || pathname.startsWith(rota + '/');
  const partes = rota.split('/').map((s) => (/^\[.+\]$/.test(s) ? '[^/]+' : s.replace(/[.*+?^${}()|\\]/g, '\\$&')));
  return new RegExp('^' + partes.join('/') + '(?:/|$)').test(pathname);
}

/** A regra que vale para um caminho: prefixo mais longo. */
export function regraDaRota(pathname: string): RegraDeRota | null {
  let melhor: { r: RegraDeRota; len: number } | null = null;
  for (const [rota, regra] of Object.entries(REGRAS)) {
    if (casa(rota, pathname)) {
      if (!melhor || rota.length > melhor.len) melhor = { r: regra, len: rota.length };
    }
  }
  return melhor?.r ?? null;
}

/**
 * Guarda genérica: a mesma linha em toda rota. Devolve 403 quando a matriz não
 * permite, e `null` quando pode seguir.
 */
export async function guardaDaRota(role: Role, req: Request): Promise<NextResponse | null> {
  if (isFullAccess(role)) return null;
  const regra = regraDaRota(new URL(req.url).pathname);
  if (!regra) return null;
  const perms = await permissoesEfetivasDoRequest(role);
  const p = perms[regra.modulo];
  const ok = regra.exigir === 'ver' ? p?.canView : p?.canEdit;
  if (ok) return null;
  return NextResponse.json({ error: 'Sem permissão', reason: 'FORBIDDEN' }, { status: 403 });
}
