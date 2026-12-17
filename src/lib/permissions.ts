import { prisma } from '@/lib/db/prisma';
import { audit } from '@/lib/audit';
import type { SessionUser } from '@/lib/auth/session';
import { Role as RoleValues, type Role } from '@prisma/client';
import { getSessionUser } from '@/lib/auth/session';
import { ABAS } from '@/lib/permissions/abas';

/**
 * Perfis de acesso (Fase C) — matriz perfil × módulo (ver/editar).
 * Perfis continuam fixos (enum Role). O Admin ajusta o que cada um pode.
 * SEM linha cadastrada = padrão liberado (preserva o comportamento atual).
 * ADMIN e CEO sempre têm acesso total (não podem se trancar para fora).
 */

/**
 * Um módulo do sistema. `parent` marca um SUBMENU: uma parte de dentro de outro
 * módulo (uma aba, um bloco), que o Admin pode fechar sem fechar o módulo
 * inteiro — o pedido de "restringir Folgas/férias mas manter Minhas tarefas".
 *
 * Submenu não tem `nav` próprio (vive dentro da tela do pai), então nem a
 * sidebar nem a guarda de rota mudam de comportamento por causa dele.
 * O submenu tem de vir DEPOIS do pai nesta lista — `effectivePermissions`
 * resolve na ordem, e há teste garantindo isso.
 */
export interface ModuleDef {
  key: string; label: string; nav?: string; parent?: string;
  /** Parte de consulta (painel, histórico): "Editar" não se aplica. */
  soVer?: boolean;
}

const BASE: ModuleDef[] = [
  { key: 'DASHBOARD', label: 'Dashboard', nav: '/dashboard' },

  { key: 'MANAGER_AREA', label: 'Minha área', nav: '/minha-area' },

  { key: 'LEAVES_TEAM', label: 'Consolidado de Folgas/Férias', nav: '/modulos/folgas-equipe' },

  { key: 'TASKS', label: 'Tarefas', nav: '/tarefas' },
  { key: 'TASKS_HISTORY', label: 'Histórico de tarefas', nav: '/tarefas/historico', parent: 'TASKS' },
  { key: 'TASKS_CORRECTIONS', label: 'Correções pendentes', nav: '/tarefas/correcoes', parent: 'TASKS' },
  // Fichas já tinha chave própria (nasce restrita); ganhou o endereço para a
  // guarda de rota bater com a checagem que a tela já fazia sozinha.
  { key: 'CHECKLIST_FORMS', label: 'Fichas (checklists por link)', nav: '/tarefas/fichas', parent: 'TASKS' },

  { key: 'COMMUNICATION', label: 'Central de Comunicação', nav: '/modulos/comunicacao' },
  { key: 'HELP', label: 'Treinamento da Plataforma', nav: '/ajuda' },
  { key: 'WASTE', label: 'Desperdícios', nav: '/modulos/desperdicios' },
  { key: 'WASTE_CONSOLIDATED', label: 'Painel consolidado de desperdício', nav: '/modulos/desperdicios/consolidado', parent: 'WASTE' },

  { key: 'OCCURRENCES', label: 'Ocorrências', nav: '/modulos/ocorrencias' },
  { key: 'OCCURRENCES_NEW', label: 'Registrar ocorrência', nav: '/modulos/ocorrencias/nova', parent: 'OCCURRENCES' },

  { key: 'MAINTENANCE', label: 'Manutenção', nav: '/modulos/manutencao' },

  { key: 'COMMANDS', label: 'Comandas', nav: '/modulos/comandas' },
  /* v1.220.0 — a tela antiga do leitor foi desativada: toda conferência é a de sessão ("Iniciar conferência",
     Leitor + Manual). A chave fica (linhas gravadas na matriz e a rota /api/commands/scan), sem endereço próprio:
     /modulos/comandas/conferencia passa a ser do módulo Comandas e só redireciona. */
  { key: 'COMMANDS_SCAN', label: 'Conferência por leitor (tela antiga — desativada)', parent: 'COMMANDS' },
  { key: 'COMMANDS_SESSIONS', label: 'Histórico de conferências', nav: '/modulos/comandas/conferencias', parent: 'COMMANDS' },
  { key: 'COMMANDS_PANEL', label: 'Painel de comandas (rotina e resultado)', nav: '/modulos/comandas/painel', parent: 'COMMANDS' },
  { key: 'COMMANDS_OPEN', label: 'Análise de comandas em aberto', nav: '/modulos/comandas/analise-aberto', parent: 'COMMANDS' },

  { key: 'CASH', label: 'Gestão de Troco', nav: '/modulos/troco' },
  { key: 'CASH_OFFICE', label: 'Escritório — fila e envios', nav: '/modulos/troco/escritorio', parent: 'CASH' },

  { key: 'CANCELLATIONS', label: 'Cancelamentos', nav: '/modulos/cancelamentos' },
  { key: 'CANCELLATIONS_ITEMS', label: 'Cancelamento de itens', nav: '/modulos/cancelamentos/itens', parent: 'CANCELLATIONS' },
  { key: 'CANCELLATIONS_ANALYSIS', label: 'Análise', nav: '/modulos/cancelamentos/analise', parent: 'CANCELLATIONS' },
  { key: 'CANCELLATIONS_REPORT', label: 'Relatório', nav: '/modulos/cancelamentos/relatorio', parent: 'CANCELLATIONS' },

  /* v1.177.0: o Inventário de Utensílios é a aba do GERENTE; o Inventário
     Teknisa/Equipamentos continua na tela de sempre, mas sai do menu dele por
     padrão (decisão do Pedro: "substitua a aba de inventário para não confundir"). */
  { key: 'UTENSILS', label: 'Inventário de Utensílios', nav: '/modulos/inventario-utensilios' },
  { key: 'INVENTORY', label: 'Inventário de Produtos', nav: '/modulos/inventario' },

  { key: 'NOTES', label: 'Notas Recebidas', nav: '/modulos/notas' },
  { key: 'NOTES_GAS', label: 'Análise de gás', nav: '/modulos/notas/gas', parent: 'NOTES' },

  { key: 'GAS', label: 'Recebimento de Gás', nav: '/modulos/gas' },
  { key: 'GAS_REPORT', label: 'Relatório de gás', nav: '/modulos/gas/relatorio', parent: 'GAS' },

  { key: 'OIL', label: 'Coleta de Óleo', nav: '/modulos/oleo' },
  // Despesas pagas com dinheiro do COFRE (v1.136.0): gerente lança, escritório devolve.
  { key: 'EXPENSES', label: 'Despesas (retiradas do cofre)', nav: '/modulos/despesas' },

  { key: 'STOCK', label: 'Estoque (validade e lotes)', nav: '/modulos/estoque' },

  { key: 'PAYMENTS', label: 'Pagamentos', nav: '/modulos/pagamentos' },
  { key: 'PAYMENTS_FREELANCER_REPORT', label: 'Recorrência de freelancers', nav: '/modulos/pagamentos/relatorio-freelancers', parent: 'PAYMENTS' },
  { key: 'PAYMENTS_CONSOLIDATION', label: 'Pagamentos de freelancers (PIX)', nav: '/modulos/pagamentos/consolidacao', parent: 'PAYMENTS' },
  // Hora extra (v1.142.0): painel, solicitações e o Fechamento por competência (era "Pagamento Extra")
  { key: 'HORA_EXTRA', label: 'Hora extra (painel e fechamento)', nav: '/modulos/hora-extra', parent: 'PAYMENTS' },
  /* Reembolsos (v1.169.0, era "Pagamento Avulso"): lista, totais e Excel do que
     o funcionário pagou do bolso. Segue o pai (quem vê Pagamentos vê). */
  { key: 'PAYMENTS_REEMBOLSOS', label: 'Reembolsos (lista e Excel)', nav: '/modulos/pagamentos/reembolsos', parent: 'PAYMENTS' },

  { key: 'PEOPLE', label: 'Pessoas / Escala / Mapa', nav: '/modulos/pessoas' },
  { key: 'PEOPLE_MAP', label: 'Mapa de funções', nav: '/modulos/pessoas/mapa', parent: 'PEOPLE' },
  { key: 'PEOPLE_EVALUATION', label: 'Avaliação do colaborador', nav: '/modulos/pessoas/avaliacao', parent: 'PEOPLE' },
  // chave mantida (há linhas gravadas na matriz); desde a v1.142.0 a tela é só Mobilidade — a Hora extra tem módulo próprio
  { key: 'PEOPLE_PAYOUTS', label: 'Mobilidade (competência e arquivo)', nav: '/modulos/mobilidade', parent: 'PEOPLE' },
  { key: 'COMMISSION', label: 'Comissão (apuração da planilha e competência)', nav: '/modulos/comissao', parent: 'PEOPLE' },
  { key: 'PEOPLE_PROBATION', label: 'Período de experiência', nav: '/modulos/pessoas/experiencia', parent: 'PEOPLE' },
  { key: 'PEOPLE_ROLE_CHANGES', label: 'Mudanças de função', nav: '/modulos/pessoas/mudancas', parent: 'PEOPLE' },
  // A Escala não tinha módulo dono: qualquer usuário logado abria a grade de
  // presença da rede escrevendo o endereço. Entra como parte de Pessoas.
  { key: 'SCHEDULE', label: 'Escala (grade de presença)', nav: '/modulos/escala', parent: 'PEOPLE' },
  { key: 'MANAGER_SCHEDULE', label: 'Escala de gerentes', nav: '/modulos/escala-gerentes', parent: 'PEOPLE' },
  /* v1.170.0 — três portas da Escala de gerentes, cada uma com o seu público,
     e por isso SEM parent (o pai seria o teto, e a Escala de gerentes nasce só
     para a Supervisão): o gerente lança a PRÓPRIA folga a partir de amanhã; a
     Coordenação e a Administração veem quem está fora HOJE na rede; e só o
     Administrador tira o relatório da rede com as exclusões e os motivos. */
  { key: 'MANAGER_SCHEDULE_OWN', label: 'Minha folga (o gerente lança a própria)', nav: '/modulos/escala-gerentes/minha' },
  { key: 'MANAGER_SCHEDULE_TODAY', label: 'Gerentes hoje na rede (folga/férias)', nav: '/modulos/escala-gerentes/hoje' },
  { key: 'MANAGER_SCHEDULE_NETWORK_REPORT', label: 'Folgas dos gerentes da rede (PDF)', nav: '/modulos/escala-gerentes/relatorio-rede' },
  { key: 'SCHEDULE_OFF', label: 'Folgas da unidade', nav: '/modulos/escala/folgas', parent: 'SCHEDULE' },
  { key: 'SCHEDULE_SWAPS', label: 'Trocas de plantão', nav: '/modulos/escala/trocas', parent: 'SCHEDULE' },
  { key: 'SCHEDULE_RH_NOTICES', label: 'Avisos ao RH', nav: '/modulos/escala/avisos-rh', parent: 'SCHEDULE' },

  { key: 'CERTIFICATES', label: 'Atestados e afins', nav: '/modulos/atestados' },
  { key: 'CERTIFICATES_REPORT', label: 'Relatório de atestados e afins', nav: '/modulos/atestados/relatorio', parent: 'CERTIFICATES' },

  /* Central de Currículos (v1.212.0): o gerente encaminha candidato + arquivo e acompanha;
     a situação só muda pelo evento de entrada do RH. */
  { key: 'RESUMES', label: 'Central de Currículos (antiga — substituída por Solicitação de Vagas)', nav: '/modulos/curriculos' },
  /* Solicitação de Vagas (v1.227.0) — o padrão do grupo, igual ao do SGO dos postos.
     Ver = ver · Editar = pedir, corrigir e anexar · a linha de baixo = aprovar (sem herança). */
  { key: 'VAGAS', label: 'Solicitação de Vagas', nav: '/modulos/vagas' },
  /* Quadro Ideal de Funcionários (v1.250.0) — ideal × atual (RH) × vagas, por unidade e função.
     Só consulta: quem ALTERA o quadro e o limite é ADMIN/CEO, conferido na lib. */
  { key: 'QUADRO_IDEAL', label: 'Quadro Ideal de Funcionários', nav: '/modulos/quadro-ideal' },
  /* Candidatos (v1.254.0) — os candidatos do RH na unidade: Ver = acompanhar · Editar = preencher a ficha, aprovar, avançar e recusar.
     A ficha fica só no RH; o SGO mostra e envia. */
  { key: 'CANDIDATOS', label: 'Candidatos (RH)', nav: '/modulos/candidatos' },
  { key: 'VAGAS_APPROVE', label: 'Solicitação de Vagas — aprovar, devolver, editar e avaliar currículo', parent: 'VAGAS' },

  /* Pedidos de serviço (v1.233.0) — Manutenção, TI e Meio ambiente: o SGO manda ao sistema da área e mostra o andamento.
     Ver = acompanhar · Editar = abrir pedido, cancelar e avaliar. */
  { key: 'SERVICE_REQUESTS', label: 'Pedidos de serviço (Manutenção, TI e Meio ambiente)', nav: '/modulos/servicos' },
  { key: 'TERMINATIONS', label: 'Desligamentos', nav: '/modulos/desligamentos' },
  /* Demanda ao RH (v1.168.0): pedido/dúvida do gerente enviado ao GBF-RH pela
     fila de saída; o gerente acompanha número, prazo e situação. */
  { key: 'RH_DEMANDS', label: 'Solicitações ao RH', nav: '/modulos/pessoas/demandas-rh', parent: 'PEOPLE' },
  { key: 'POPS', label: 'POPs', nav: '/modulos/pops' },
  /* Fichas de preparo dos produtos (v1.139.0): consulta aberta a todos os
     perfis, como os POPs; quem edita é só o Admin — conferido na lib
     (src/lib/preparo/write.ts), não apenas na matriz. */
  { key: 'PREP_STANDARDS', label: 'Padronização de Preparo', nav: '/modulos/padronizacao' },
  { key: 'TRAINING', label: 'Treinamentos', nav: '/modulos/treinamentos' },
  // Acompanhamento da REDE (Supervisor/Admin/CEO): quem deve o quê, concluído, pendente, atrasado — e o PDF.
  { key: 'TRAINING_PANEL', label: 'Treinamentos — Acompanhamento', nav: '/modulos/treinamentos/acompanhamento', parent: 'TRAINING' },

  { key: 'METAS', label: 'Metas', nav: '/modulos/metas' },
  { key: 'METAS_CONFIG', label: 'Configuração da meta', nav: '/modulos/metas/config', parent: 'METAS' },
  { key: 'METAS_CONSOLIDADO', label: 'Consolidado da Rede', nav: '/modulos/metas/consolidado', parent: 'METAS' },

  { key: 'SUPERVISION', label: 'Rotina do Supervisor', nav: '/modulos/supervisao' },
  /* Plano de ação das visitas operacionais (v1.155.0): a UNIDADE vê e atualiza
     as ações que o supervisor abriu; quem valida é o supervisor, na visita. */
  { key: 'VISIT_ACTIONS', label: 'Plano de ação (visitas)', nav: '/modulos/plano-de-acao' },
  /* v1.184.0 — auditoria operacional por ocorrência (Notas, Gás, Óleo, Pagamentos): ver = acompanhar/justificar; editar = informar/vincular/decidir */
  { key: 'OPERATIONAL_AUDIT', label: 'Auditoria operacional', nav: '/modulos/auditoria-operacional' },
  { key: 'EXECUTIVE', label: 'Visão Executiva', nav: '/modulos/executivo' },

  { key: 'TICKET_MEDIA', label: 'Ticket Médio', nav: '/modulos/ticket-medio' },
  { key: 'TICKET_MEDIA_IMPORT', label: 'Importar Ticket Médio', nav: '/modulos/ticket-medio/importar', parent: 'TICKET_MEDIA' },
  { key: 'UNIT_PANEL', label: 'Painel da unidade', nav: '/modulos/painel-unidade' },

  { key: 'AUDIT', label: 'Auditoria', nav: '/auditoria' },
  { key: 'AUDIT_REPORT', label: 'Relatório de auditoria', nav: '/auditoria/relatorio', parent: 'AUDIT' },

  { key: 'HYGIENE', label: 'Higiene dos banheiros', nav: '/modulos/higiene' },
  /* A matriz é por PERFIL; "só a unidade com pizzaria" é recorte de UNIDADE e
     não cabe aqui. O perfil diz quem poderia ver; quem de fato vê depende de
     `Unit.hasPizzeria` (src/lib/pizzas/acesso.ts), aplicado no menu e na porta
     da tela. Fechar aqui continua fechando para todos, como nos demais. */
  { key: 'PIZZAS', label: 'Controle de Pizzas', nav: '/modulos/pizzas' },
  { key: 'PRODUCTS', label: 'Pedidos Internos', nav: '/modulos/produtos' },
  { key: 'PRODUCT_SEPARATION', label: 'Separação de Pedidos (CD)', nav: '/modulos/separacao' },
  /* v1.185.0 — Pedidos por setor: a unidade escreve a lista; o separador do setor recebe e atende */
  { key: 'ORDERS', label: 'Pedidos', nav: '/modulos/pedidos' },
  { key: 'ORDERS_INBOX', label: 'Pedidos recebidos (CD/Fábrica)', nav: '/modulos/pedidos/recebidos' },

  // Cada tela de Configurações é uma parte própria: dá para liberar uma sem
  // abrir as outras. Todas nascem restritas ao Admin/CEO (ver RESTRICTED_DEFAULT).
  { key: 'CONFIG', label: 'Configurações', nav: '/configuracoes' },
  { key: 'CONFIG_UNITS', label: 'Unidades', nav: '/configuracoes/unidades', parent: 'CONFIG' },
  { key: 'CONFIG_USERS', label: 'Usuários', nav: '/configuracoes/usuarios', parent: 'CONFIG' },
  { key: 'CONFIG_PROFILES', label: 'Perfis de acesso', nav: '/configuracoes/perfis', parent: 'CONFIG' },
  { key: 'CONFIG_CHECKLISTS', label: 'Checklists', nav: '/configuracoes/checklists', parent: 'CONFIG' },
  { key: 'CONFIG_MODELS', label: 'Modelos de checklist', nav: '/configuracoes/modelos', parent: 'CONFIG' },
  { key: 'CONFIG_SUP_CHECKLISTS', label: 'Checklists de visita', nav: '/configuracoes/checklists-supervisor', parent: 'CONFIG' },
  { key: 'CONFIG_COMMANDS', label: 'Comandas (faixas)', nav: '/configuracoes/comandas', parent: 'CONFIG' },
  { key: 'CONFIG_SCHEDULES', label: 'Tipos de escala', nav: '/configuracoes/escalas', parent: 'CONFIG' },
  { key: 'CASH_CONFIG', label: 'Troco (denominações)', nav: '/configuracoes/troco', parent: 'CONFIG' },
  { key: 'CONFIG_WASTE', label: 'Desperdícios (categorias)', nav: '/configuracoes/desperdicios', parent: 'CONFIG' },
  { key: 'CONFIG_OCCURRENCES', label: 'Ocorrências (tipos)', nav: '/configuracoes/ocorrencias', parent: 'CONFIG' },
  { key: 'CONFIG_SUPPLIERS', label: 'Fornecedores', nav: '/configuracoes/fornecedores', parent: 'CONFIG' },
  { key: 'CONFIG_PRODUCTS', label: 'Catálogo de produtos', nav: '/configuracoes/produtos', parent: 'CONFIG' },
  { key: 'CONFIG_CD_SECTORS', label: 'Setores do CD', nav: '/configuracoes/setores-cd', parent: 'CONFIG' },
  { key: 'CONFIG_PRODUCT_STANDARDS', label: 'Padrão de produtos (foto)', nav: '/configuracoes/padrao-produtos', parent: 'CONFIG' },
  { key: 'CONFIG_PIZZAS', label: 'Pizzas (sabores)', nav: '/configuracoes/pizzas', parent: 'CONFIG' },
  { key: 'CONFIG_TICKET_MEDIA', label: 'Ticket Médio (unidades participantes)', nav: '/configuracoes/ticket-medio', parent: 'CONFIG' },
  { key: 'CONFIG_PAYMENTS', label: 'Pagamentos (freelancers e motivos de reembolso)', nav: '/configuracoes/pagamentos', parent: 'CONFIG' },
  { key: 'CONFIG_FREELANCER_RATES', label: 'Valor do freelancer por setor', nav: '/configuracoes/freelancer-valores', parent: 'CONFIG' },
  { key: 'CONFIG_OVERTIME_RATES', label: 'Valor da hora extra por unidade', nav: '/configuracoes/hora-extra-valores', parent: 'CONFIG' },
  { key: 'CONFIG_EVALUATION', label: 'Avaliação por função (modelos)', nav: '/configuracoes/avaliacao', parent: 'CONFIG' },
  { key: 'CONFIG_COMMISSION', label: 'Comissão (percentuais e funções da cozinha)', nav: '/configuracoes/comissao', parent: 'CONFIG' },
  { key: 'CONFIG_UTENSILS', label: 'Utensílios (lista padrão do inventário)', nav: '/configuracoes/utensilios', parent: 'CONFIG' },
  // v1.198.0 — Central de Atestados e Afins: nomenclaturas, nome no RH, regras com vigência
  { key: 'CONFIG_CERTIFICATES', label: 'Atestados e afins (nomenclaturas e regras)', nav: '/configuracoes/atestados', parent: 'CONFIG' },
  { key: 'CONFIG_RESUMES', label: 'Currículos (cargos do encaminhamento)', nav: '/configuracoes/curriculos', parent: 'CONFIG' },
  { key: 'CONFIG_SERVICE_REQUESTS', label: 'Destinos dos pedidos de serviço (SGE, TI e Meio Ambiente)', nav: '/configuracoes/servicos', parent: 'CONFIG' },
  { key: 'CONFIG_INTEGRATIONS', label: 'APIs e integrações', nav: '/configuracoes/integracoes', parent: 'CONFIG' },
  { key: 'CONFIG_RH_DIAG', label: 'Diagnóstico do RH', nav: '/configuracoes/integracoes/diagnostico', parent: 'CONFIG_INTEGRATIONS' },
  { key: 'CONFIG_RH_SAIDA', label: 'Envios ao RH (fila)', nav: '/configuracoes/integracoes/envios-rh', parent: 'CONFIG_INTEGRATIONS' },
];

/**
 * A matriz = os módulos acima + as ABAS de cada um, encaixadas logo depois do
 * pai. As abas moram em `permissions/abas.ts` porque as telas e as rotas leem a
 * mesma lista; montar aqui garante a ordem que o cálculo exige (pai antes de
 * filho) sem depender de alguém lembrar de inserir na posição certa.
 */
export const MODULES: ModuleDef[] = BASE.flatMap((m) => [
  m,
  ...(ABAS[m.key] ?? []).map((a) => ({ key: a.key, label: a.label, parent: m.key, soVer: a.soVer })),
]);

/**
 * Todos os perfis, DERIVADOS do enum do Prisma — nunca uma lista à mão.
 *
 * A lista era escrita a mão e ficou para trás quando o SEPARATOR entrou: o
 * enum tinha oito perfis e esta constante, sete. Como `permissionMatrix` e
 * `setRolePermission` leem daqui, o Separador do CD simplesmente não existia
 * na tela de Perfis, e qualquer tentativa de configurá-lo voltava "inválido" —
 * sem nada acusar a divergência. Derivando do enum, esquecer deixa de ser
 * possível.
 */
export const ALL_ROLES: Role[] = Object.values(RoleValues);
export function isFullAccess(role: Role) { return role === 'ADMIN' || role === 'CEO'; }

export interface Perm { canView: boolean; canEdit: boolean }

// Módulos restritos por padrão: só os perfis listados veem se não houver config
// explícita (ADMIN/CEO sempre veem). Admin pode liberar/restringir na matriz.
export const RESTRICTED_DEFAULT: Record<string, Role[]> = {
  LEAVES_TEAM: ['SUPERVISOR'],
  // Despesas do cofre: quem opera a unidade lança; o escritório vê a rede e devolve.
  EXPENSES: ['MANAGER', 'COORDINATOR', 'SUPERVISOR', 'FINANCE'],
  /* Consolidação de pagamentos (v1.126.0): Freelancer + Hora Extra da rede para
     o Financeiro. Nasce para Supervisão e Financeiro (+Admin/CEO); o gerente
     segue com as abas de sempre. O Admin libera outros perfis na matriz. */
  PAYMENTS_CONSOLIDATION: ['SUPERVISOR', 'FINANCE', 'COORDINATOR'],
  COMMANDS_PANEL: ['SUPERVISOR', 'COORDINATOR'],
  /* Hora extra (v1.142.0): quem lança (gerente), quem aprova (coordenação e
     supervisão) e quem fecha a competência (financeiro); Admin/CEO sempre. */
  HORA_EXTRA: ['MANAGER', 'COORDINATOR', 'SUPERVISOR', 'FINANCE'],
  /* v1.177.0: o gerente conta, Supervisão e Coordenação auditam (iguais, decisão do
     Pedro); Admin/CEO sempre. O Inventário Teknisa/Equipamentos passa a nascer só
     para Supervisão/Coordenação — em produção, linha já gravada na matriz vence. */
  UTENSILS: ['MANAGER', 'COORDINATOR', 'SUPERVISOR'],
  INVENTORY: ['SUPERVISOR', 'COORDINATOR'],
  /* v1.181.0 — auditoria de atestados: o gerente acompanha e justifica; supervisão/coordenação informam e validam (editar); Admin/CEO sempre. */
  CERTIFICATES_TAB_AUDIT: ['MANAGER', 'COORDINATOR', 'SUPERVISOR'],
  /* v1.199.0 — painel do RH: nasce só para Admin/CEO (quem faz o papel de RH no SGO); o Admin libera a quem precisar. */
  CERTIFICATES_TAB_RH: [],
  RH_DEMANDS_TAB_PANEL: ['SUPERVISOR', 'COORDINATOR'], // painel de gestão das solicitações ao RH (Admin/CEO sempre)
  COMMISSION: ['SUPERVISOR'], // v1.175.0: apura e confere a Supervisão (+Admin/CEO), como a Mobilidade
  CONFIG_COMMISSION: ['COORDINATOR'], // v1.175.0: o Coordenador marca as funções da cozinha (decisão do Pedro); percentual segue só do Admin, na lib
  /* Aba "Pagar" da central (v1.133.0): quem marca pago é o Coordenador (a
     operação), o Financeiro e Admin/CEO. Antes o perfil era comparado no
     código; agora a matriz diz a mesma coisa e o Admin pode mudar. */
  PAYMENTS_TAB_PAY: ['COORDINATOR', 'FINANCE'],
  /* A separacao e do CD, nao das unidades: nasce so para o Separador (e
     ADMIN/CEO, que veem tudo). Gerente nao separa pedido. */
  PRODUCT_SEPARATION: ['SEPARATOR'],
  ORDERS: ['MANAGER', 'COORDINATOR', 'SUPERVISOR'], // v1.185.0 — quem pede; Admin/CEO sempre
  ORDERS_INBOX: ['SEPARATOR'], // v1.185.0 — quem recebe e atende; Admin/CEO sempre
  MANAGER_SCHEDULE: ['SUPERVISOR'], // quem manda na escala de gerência é a Supervisão; ADMIN/CEO sempre
  MANAGER_SCHEDULE_OWN: ['MANAGER', 'COORDINATOR'], // a própria folga, só para o futuro (v1.170.0)
  MANAGER_SCHEDULE_TODAY: ['COORDINATOR'], // quem está fora hoje na rede: Coordenação + Admin/CEO (v1.170.0)
  MANAGER_SCHEDULE_NETWORK_REPORT: [], // relatório da rede com exclusões e motivos: só Admin/CEO (v1.170.0)
  SUPERVISION: ['SUPERVISOR'],
  VISIT_ACTIONS: ['MANAGER', 'COORDINATOR', 'SUPERVISOR'], // a unidade acompanha o próprio plano; Admin/CEO sempre
  OPERATIONAL_AUDIT: ['MANAGER', 'COORDINATOR', 'SUPERVISOR'], // o gerente acompanha e justifica; a lib só deixa a supervisão informar/decidir
  EXECUTIVE: [], // só ADMIN/CEO por padrão (Admin pode liberar na matriz)
  METAS_CONSOLIDADO: ['SUPERVISOR'], // visão executiva de metas: Admin/CEO + Supervisor por padrão
  CASH_CONFIG: ['SUPERVISOR', 'COORDINATOR'], // R5: supervisão configura o cofre; Admin/CEO sempre
  CHECKLIST_FORMS: [], // sem papel fixo: só ADMIN/CEO por padrão; o admin libera na matriz (R5)
  // Os três padrões abaixo copiam a regra que a própria tela já aplicava —
  // a guarda de rota passa a dizer a mesma coisa, em vez de deixar abrir e a
  // tela responder "Restrito".
  CONFIG_USERS: ['SUPERVISOR'], // supervisão visualiza o cadastro da rede
  CONFIG_SUPPLIERS: ['SUPERVISOR'], // canManageSuppliers: Admin, CEO e Supervisão
  CONFIG_PRODUCTS: ['SUPERVISOR', 'COORDINATOR'], // catálogo: Admin, CEO, Supervisão e Coordenação (mantém e valida — decisão do Pedro; alinha a matriz com podeGerirCatalogo e a página)
  CONFIG_PIZZAS: ['SUPERVISOR'], // sabores da pizzaria: mesma linha do catálogo de produtos
  CONFIG_CD_SECTORS: ['SUPERVISOR'], // setores do CD: idem — quem cuida do catálogo cuida do setor
  UNIT_PANEL: ['SUPERVISOR', 'COORDINATOR', 'MANAGER'], // painel operacional da unidade
  TRAINING_PANEL: ['SUPERVISOR'], // acompanhamento de treinamentos da rede: gestão (Admin/CEO sempre); o gerente segue no quadro da unidade
  RESUMES: ['MANAGER', 'COORDINATOR', 'SUPERVISOR'], // currículos: quem opera a unidade encaminha; Admin/CEO sempre
  VAGAS: ['MANAGER', 'COORDINATOR', 'SUPERVISOR'], // vagas: quem opera a unidade pede e acompanha
  QUADRO_IDEAL: ['MANAGER', 'COORDINATOR', 'SUPERVISOR'], // quadro ideal: quem opera a unidade consulta a sua; Admin/CEO veem a rede e alteram
  CANDIDATOS: ['MANAGER', 'COORDINATOR', 'SUPERVISOR'], // candidatos: quem opera a unidade acompanha e faz a parte dele; Admin/CEO sempre
  VAGAS_APPROVE: ['SUPERVISOR', 'COORDINATOR'], // aprovar é linha própria: o gerente não herda (decisão do Daniel, 26/11/2026: Supervisor e Coordenador)
  SERVICE_REQUESTS: ['MANAGER', 'COORDINATOR', 'SUPERVISOR'], // pedidos de serviço: quem opera a unidade pede e acompanha; Admin/CEO sempre
  RH_DEMANDS: ['MANAGER', 'COORDINATOR', 'SUPERVISOR'], // demanda ao RH: quem opera a unidade pede; Admin/CEO sempre
};

/**
 * As telas de Configurações nascem restritas ao Admin/CEO — é o que o hub de
 * Configurações já fazia na mão (`isAdmin`). Sem isto elas herdariam o módulo
 * CONFIG, que é aberto por padrão, e um Gerente passaria a alcançar Unidades,
 * Usuários e Integrações da noite para o dia. Quem tem padrão próprio acima
 * (Troco, Fichas, Usuários) mantém o seu.
 */
for (const m of MODULES) {
  if (m.parent === 'CONFIG' && !(m.key in RESTRICTED_DEFAULT)) RESTRICTED_DEFAULT[m.key] = [];
}

/**
 * Perfis que nascem FECHADOS: em vez de "tudo liberado menos o restrito", só
 * enxergam os módulos listados. O Caixa entra no SGO apenas para bipar comandas
 * na conferência — não deve ver o resto da operação. O Admin ainda pode liberar
 * mais coisas na matriz (a linha cadastrada sempre vence o padrão).
 */
const DEFAULT_ALLOW_ONLY: Partial<Record<Role, string[]>> = {
  CASHIER: ['COMMANDS'],
  /* O Separador do CD so separa. Nasce fechado como o CAIXA: sem dashboard,
     sem escala, sem nada da unidade — a tela dele e uma so. */
  SEPARATOR: ['PRODUCT_SEPARATION', 'ORDERS_INBOX', 'HELP'],
};

/**
 * ACESSO FIXO (v1.203.0): o perfil CAIXA só confere comandas. Vale POR CIMA da
 * matriz — nem uma linha gravada em Perfis, nem o "segue o pai" dos submenus
 * abre outra aba para ele (antes o Caixa herdava as partes de Comandas, como a
 * Análise de comandas em aberto, e a matriz podia liberar o resto). Sem Treinamento
 * da Plataforma, sem Comunicados, sem Notas, sem Pessoas: só a conferência.
 * Perfil personalizado criado com base no Caixa herda a mesma trava.
 */
export const ACESSO_FIXO: Partial<Record<Role, ReadonlySet<string>>> = {
  CASHIER: new Set(['COMMANDS', 'COMMANDS_SCAN', 'COMMANDS_SESSIONS']),
};

/** O perfil tem acesso fixo (não configurável na matriz)? */
export const temAcessoFixo = (role: Role): boolean => role in ACESSO_FIXO;

/**
 * MÓDULOS INATIVOS (v1.177.1): fechados para TODO perfil que não seja
 * Admin/CEO, por cima da matriz — uma linha gravada em Perfis não reabre.
 * Existe para tirar uma tela do caminho da operação sem apagar nada (rota,
 * dados e histórico ficam). Hoje: o Inventário de Produtos (Teknisa +
 * Equipamentos), pedido do Pedro em 21/10/2026 para não confundir os gerentes
 * com o Inventário de Utensílios. Para reativar: tirar a chave daqui.
 */
/* v1.185.0 — os Pedidos Internos por produto (PRODUCTS) saem do caminho do gerente
   (pedido do Pedro, 04/11/2026): a aba nova "Pedidos" (ORDERS) é a lista por setor.
   v1.195.1 — a Separação do CD (PRODUCT_SEPARATION, a fila por produto do módulo
   antigo) sai junto: o separador caía nela ao entrar e não via a lista escrita que
   a unidade mandou pela aba nova (que vive em Pedidos recebidos, ORDERS_INBOX); e
   ela lia só o setor PRINCIPAL, então quem está em vários setores via um só.
   Rota e dados ficam para Admin/CEO (pedidos antigos). */
/* v1.227.0 — a Central de Currículos (RESUMES) sai do caminho: o currículo passa a ir
   DENTRO da vaga, como no SGO dos postos (decisão do Daniel, 26/11/2026). Rota, dados
   e os currículos já encaminhados ficam para Admin/CEO. */
export const MODULOS_INATIVOS: ReadonlySet<string> = new Set(['INVENTORY', 'PRODUCTS', 'PRODUCT_SEPARATION', 'RESUMES', 'CONFIG_RESUMES']);

/**
 * v1.228.2 — módulos que NÃO aparecem na tela de Perfis (pedido do Daniel): a Central
 * de Currículos foi substituída pela Solicitação de Vagas e já é inativa para todos
 * menos Admin/CEO — uma linha na matriz só convidaria a ligar algo que não liga.
 * As chaves seguem em MODULES (as rotas antigas ainda são guardadas por elas).
 */
export const OCULTOS_NA_TELA_DE_PERFIS: ReadonlySet<string> = new Set(['RESUMES', 'CONFIG_RESUMES']);

/** Permissões efetivas de um perfil de sistema por módulo (com defaults). */
export async function effectivePermissions(role: Role): Promise<Record<string, Perm>> {
  /* v1.206.0 — cada tela e cada chamada de API perguntava a matriz ao banco
     (várias vezes por request). Ela muda raramente: fica 20 s em memória e é
     descartada na hora quando o Admin grava uma célula. Fora de produção não há
     cache (os testes gravam a matriz direto no banco e leem em seguida). */
  const agora = Date.now();
  const guardado = CACHE_DA_MATRIZ.get(role);
  if (guardado && agora - guardado.em < VALIDADE_DA_MATRIZ_MS) return guardado.perms;
  const rows = await prisma.rolePermission.findMany({ where: { role } });
  const perms = calcular(role, new Map(rows.map((r) => [r.module, { canView: r.canView, canEdit: r.canEdit }])));
  if (process.env.NODE_ENV === 'production') CACHE_DA_MATRIZ.set(role, { em: agora, perms });
  return perms;
}

const VALIDADE_DA_MATRIZ_MS = 20_000;
const CACHE_DA_MATRIZ = new Map<Role, { em: number; perms: Record<string, Perm> }>();

/**
 * O cálculo da matriz, uma vez só.
 *
 * `overrides` são as linhas cadastradas; o resto sai dos padrões do `role`. Foi
 * extraído para o perfil PERSONALIZADO poder usar exatamente a mesma herança
 * pai→filho e as mesmas travas — duas cópias divergiriam no primeiro ajuste, e
 * a que divergisse seria a que decide quem entra onde.
 */
function calcular(role: Role, byModule: Map<string, Perm>): Record<string, Perm> {
  const out: Record<string, Perm> = {};
  for (const m of MODULES) {
    if (isFullAccess(role)) { out[m.key] = { canView: true, canEdit: true }; continue; }
    const fixo = ACESSO_FIXO[role];
    if (fixo) { const ok = fixo.has(m.key); out[m.key] = { canView: ok, canEdit: ok }; continue; }
    if (MODULOS_INATIVOS.has(m.key)) { out[m.key] = { canView: false, canEdit: false }; continue; }
    const r = byModule.get(m.key);

    if (m.parent) {
      /* Submenu: sem linha cadastrada ele SEGUE o pai — é o que faz esta
         funcionalidade não mudar nada para ninguém enquanto o Admin não mexer.
         Exceção: submenu com padrão PRÓPRIO (as telas de Configurações, o Troco,
         as Fichas) mantém o padrão dele, senão herdar afrouxaria o que já era
         restrito. E o pai é sempre o teto: fechar o módulo fecha as partes,
         mesmo que alguma tenha linha liberando (senão a matriz se contradiria). */
      const pai = out[m.parent] ?? { canView: true, canEdit: true };
      const proprio = RESTRICTED_DEFAULT[m.key];
      const def: Perm = proprio
        ? { canView: proprio.includes(role), canEdit: proprio.includes(role) }
        : pai;
      const canView = (r ? r.canView : def.canView) && pai.canView;
      /* Parte de consulta não tem "editar" separado: ou a pessoa vê, ou não.
         Um "Editar" que não muda nada seria uma caixa mentirosa na matriz. */
      const canEdit = m.soVer ? canView : (r ? r.canEdit : def.canEdit) && canView && pai.canEdit;
      out[m.key] = { canView, canEdit };
      continue;
    }

    const allowOnly = DEFAULT_ALLOW_ONLY[role];
    const restricted = RESTRICTED_DEFAULT[m.key];
    const def = allowOnly ? allowOnly.includes(m.key) : restricted ? restricted.includes(role) : true;
    out[m.key] = { canView: r ? r.canView : def, canEdit: r ? r.canEdit : def };
  }
  return out;
}

/**
 * Permissões de um perfil PERSONALIZADO.
 *
 * Parte do perfil base JÁ CONFIGURADO e sobrepõe o que o perfil personalizado
 * diz. É o significado de "perfil base": o novo perfil é "como um Gerente, com
 * estas diferenças" — e não uma folha em branco que por acaso tem o mesmo nome.
 * Restringir o Gerente restringe junto quem herda dele, até que o perfil diga o
 * contrário naquela linha.
 */
export async function permissoesDoPerfil(profileId: string): Promise<Record<string, Perm> | null> {
  const perfil = await prisma.profile.findUnique({
    where: { id: profileId },
    select: { baseRole: true, permissions: { select: { module: true, canView: true, canEdit: true } } },
  });
  if (!perfil) return null;
  const base = await prisma.rolePermission.findMany({ where: { role: perfil.baseRole } });
  const mapa = new Map<string, Perm>(base.map((r) => [r.module, { canView: r.canView, canEdit: r.canEdit }]));
  for (const p of perfil.permissions) mapa.set(p.module, { canView: p.canView, canEdit: p.canEdit });
  return calcular(perfil.baseRole, mapa);
}

/**
 * As permissões que valem para o usuário do REQUEST atual.
 *
 * As guardas recebem `role`, e não o usuário — são 66 rotas com a mesma linha
 * `guardaDaRota(user.role, req)`. Em vez de reescrever todas (e arriscar deixar
 * uma para trás, que é justamente a que vira buraco), o perfil personalizado é
 * resolvido aqui, a partir da sessão.
 *
 * A checagem `u.role === role` é o que mantém isso honesto: só usa o perfil
 * quando a pergunta é sobre o próprio usuário logado. Perguntar "o que o CAIXA
 * pode?" enquanto um Gerente está logado continua respondendo sobre o Caixa.
 */
async function permissoesDeQuemPergunta(role: Role): Promise<Record<string, Perm>> {
  let u: Awaited<ReturnType<typeof getSessionUser>> = null;
  try {
    u = await getSessionUser();
  } catch {
    /* Fora de um request (testes, scripts) não há sessão — segue pelo `role`. */
  }
  if (u && u.role === role && u.profileId) {
    const p = await permissoesDoPerfil(u.profileId);
    if (p) return p;
  }
  return effectivePermissions(role);
}

/** Este perfil pode EDITAR o módulo? (ADMIN/CEO sempre.) Checagem de servidor. */
export async function canEditModule(role: Role, moduleKey: string): Promise<boolean> {
  if (isFullAccess(role)) return true;
  const perms = await permissoesDeQuemPergunta(role);
  return Boolean(perms[moduleKey]?.canEdit);
}

/** Conjunto de hrefs de navegação que o perfil pode VER (para a sidebar). */
export async function viewableNavHrefs(role: Role): Promise<string[]> {
  const perms = await permissoesDeQuemPergunta(role);
  return MODULES.filter((m) => m.nav && perms[m.key]?.canView).map((m) => m.nav!) as string[];
}

/** Idem, para as guardas de rota e de aba. */
export async function permissoesEfetivasDoRequest(role: Role): Promise<Record<string, Perm>> {
  return permissoesDeQuemPergunta(role);
}

/** Matriz completa (todos os perfis) para a tela de administração. */
export async function permissionMatrix(): Promise<Record<Role, Record<string, Perm>>> {
  const out = {} as Record<Role, Record<string, Perm>>;
  for (const role of ALL_ROLES) out[role] = await effectivePermissions(role);
  return out;
}

export type PermResult = { ok: true } | { ok: false; reason: 'FORBIDDEN' | 'INVALID' };

/** Admin define uma célula da matriz. ADMIN/CEO permanecem sempre liberados. */
export async function setRolePermission(
  user: SessionUser,
  input: { role: Role; module: string; canView: boolean; canEdit: boolean },
  ctx: { ip?: string | null; userAgent?: string | null } = {},
): Promise<PermResult> {
  if (user.role !== 'ADMIN') return { ok: false, reason: 'FORBIDDEN' };
  if (!ALL_ROLES.includes(input.role) || !MODULES.some((m) => m.key === input.module)) return { ok: false, reason: 'INVALID' };
  if (isFullAccess(input.role)) return { ok: false, reason: 'INVALID' }; // não restringe ADMIN/CEO
  if (temAcessoFixo(input.role)) return { ok: false, reason: 'INVALID' }; // o Caixa só confere comandas (v1.203.0)
  const canView = Boolean(input.canView);
  const canEdit = canView && Boolean(input.canEdit); // sem ver, não edita
  await prisma.rolePermission.upsert({
    where: { role_module: { role: input.role, module: input.module } },
    create: { role: input.role, module: input.module, canView, canEdit },
    update: { canView, canEdit },
  });
  CACHE_DA_MATRIZ.delete(input.role);
  await audit({ userId: user.id, action: 'PERMISSION_SET', module: 'CONFIG', entity: 'role_permission', metadata: { role: input.role, module: input.module, canView, canEdit }, ...ctx });
  return { ok: true };
}
