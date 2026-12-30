# Changelog — SGO Beija Flor

Registro das versões do aplicativo. Convenção de versão: **v{maior}.{menor}.{correção}**
- **correção** (x.y.**z**): ajustes de texto/tela, correção de bugs.
- **menor** (x.**y**.0): melhorias e novas funções dentro de módulos existentes.
- **maior** (**x**.0.0): módulo novo grande / mudança estrutural.

A versão em uso aparece no rodapé do menu e na tela de login.

---

## v1.261.0 — 2026-12-30
- **Vagas — a vaga acompanha o candidato** (terceira entrega do padrão do RH). A cada 10 minutos, e logo depois de uma ação na ficha, o SGO lê os candidatos do RH de cada unidade, liga cada um a uma vaga e move a vaga sozinho: em seleção → candidato aprovado → em admissão → concluída quando todos os lugares têm contratado.
- **Qual vaga**: a que o gerente escolher na ficha do candidato; senão a que o RH informar; senão a vaga da mesma unidade e cargo (a que tem o currículo dele, ou a mais antiga com lugar). Nunca por semelhança de nome.
- **Na vaga**: quadro "Candidatos desta vaga" com a fase de cada um e quantos lugares já têm candidato; na lista, os candidatos aparecem na linha da vaga.
- **Na ficha do candidato**: quadro "Vaga que este candidato preenche", para conferir e trocar.
- Quem saiu do processo fica só no histórico e libera o lugar. Leitura do RH com falha não grava nada. O passo que a rotina já avisou não é avisado de novo quando o RH manda o mesmo passo.

## v1.260.1 — 2026-12-30
- **Coleta de Óleo — PDF sem a coluna "Recebimento".** O relatório que vai para a coletora não mostra mais a forma de recebimento (PIX, dinheiro, crédito). A tela continua mostrando.

## v1.260.0 — 2026-12-30
- **Coleta de Óleo — período escolhido.** O Resumo ganhou os campos **De** e **Até** ao lado do mês: dá para tirar a relação de qualquer intervalo (por exemplo, de 15/10 até hoje), e não só de um mês fechado. Tela, totais e PDF acompanham; o botão vira "Baixar PDF do período".

## v1.259.0 — 2026-12-29
- **Coleta de Óleo — Resumo do mês e PDF para a coletora.** A aba "Dashboard" virou "Resumo do mês": escolha o mês e veja tudo o que foi lançado nele (coletas, litros, valor total e valor médio por litro), por unidade, por coletora e por forma de recebimento, e cada coleta em lista com o total no rodapé. Filtros de unidade e de coletora.
- **"Baixar PDF do mês"**: relatório pronto para enviar a quem faz a coleta — resumo, litros e valor por unidade e todas as coletas do mês, respeitando os filtros da tela.
- Os últimos 6 meses continuam embaixo, agora em litros e reais; tocar numa coluna abre aquele mês.

## v1.258.0 — 2026-12-29

### Vagas: conferência contra o quadro da unidade e "Ainda precisa desta vaga?"
- **Vaga × quadro**: ao pedir, o formulário mostra quantas pessoas ainda cabem em cada função do Quadro Ideal da unidade (quadro ideal − ativos, contando quem está em aviso como vaga aberta − pessoas já pedidas em vagas abertas mais antigas). Acima do quadro, só com justificativa; o supervisor é avisado e decide — aprovar já vale como manter, e há o botão "Manter a vaga". Nada é cancelado sozinho.
- Lista com os selos "Acima do quadro em N", "Cancelamento pedido" e "Ainda precisa?" e os filtros "Acima do quadro" e "Cancelamento pedido".
- **Confirmação de 30 dias**: vaga no RH há 30 dias sem candidato aprovado, o SGO pergunta ao gerente que pediu. "Sim, ainda preciso" renova por 30 dias; "Não preciso mais" pede o cancelamento ao supervisor, que cancela ou mantém. Três dias sem resposta, o supervisor é avisado.
- Unidade sem quadro ideal, função sem número e cargo fora do quadro ficam livres, como antes.
- Migração aditiva: dez colunas opcionais em `vaga_solicitacoes`.

## v1.257.0 — 2026-12-28

### Escala do colaborador: 5x2 com domingo em rodízio
- A janela "Mudar horário / escala" oferece só **5x2** e **12x36**.
- No 5x2 o gerente responde três coisas: como é o domingo de folga (um sim, um não · trabalha 2, folga o 3º · folga todo domingo), qual é o primeiro domingo de folga, e toca nos dias de folga de cada semana do rodízio — duas por semana, com a semana começando no domingo.
- Um calendário de seis semanas mostra as folgas antes de salvar (também no 12x36).
- A grade de Escala, a lista de Pessoas e o texto do termo de mudança de horário leem a mesma regra.
- Migração aditiva: um valor de enum e duas colunas opcionais em `employee_schedules`.

## v1.256.0 — 2026-12-20 (Vagas e Candidatos num lugar só — primeira entrega da versão 2 do padrão do RH)
- **Um item no menu**: Pessoas → **Vagas e Candidatos**, com três abas (Vagas · Candidatos · Painel). Candidatos deixou de ser item solto; as permissões de cada aba continuam separadas.
- **A escala 6x1 saiu** do pedido de vaga (o grupo migrou para a 5x2). O servidor recusa também quando digitada em "Outra". Vaga antiga com 6x1 continua aparecendo como foi pedida.
- **Currículo que o RH ainda não recebe**: quando o RH responde que só aceita "criar ou cancelar", o currículo enviado depois da vaga (e a alteração do supervisor) deixa de virar erro. Fica guardado com o selo "Aguardando o RH liberar" e o SGO testa de hora em hora, sem aviso e sem gastar tentativa.
- **Currículo em vaga concluída ou cancelada** ainda pode ser enviado ao RH pelo supervisor (banco de talentos do RH), desde que a vaga tenha chegado ao RH alguma vez.
- **Candidato em passos**: um cartão por etapa, aberto no passo em que o candidato está; a ficha abre numa janela; o botão diz para onde vai ("Enviar para Exames").
- **Aprovar e Recusar só na Entrevista Técnica**, na tela e no servidor.
- **Reprovado**: aparece só o selo "Reprovado". O SGO não mostra em qual etapa foi, nem o motivo que cita a etapa.
- O endereço do candidato leva a unidade no caminho, e a assinatura viaja sem o prefixo da imagem (o servidor remonta).
- Ficam para as próximas entregas: vaga conferida contra o quadro, confirmação a cada 30 dias e a vaga acompanhando o candidato.

## v1.255.1 — 2026-12-18 (Minha Meta: checklists, desperdício, comandas e cofre seguem a nota da unidade)
- Na nota individual do gerente, **Checklists, Desperdício, Comandas e Cofre voltam a ser os da unidade**, iguais para todos os gerentes dela. Saem a conta "só nos seus dias de plantão" e a redução por "fez menos de 25% da sua parte".
- Motivo: a conferência de comandas é feita pelo login do caixa e, nos outros três, cada dia é uma pessoa que faz — o que a unidade fez conta para todos.
- Caso do Jardim Teresópolis: Comandas aparecia com 0% e tirava 10 pontos de um gerente, com a unidade conferindo todos os dias pelo caixa.
- Continuam individuais: os Comunicados (o que a própria pessoa confirmou) e a folga própria na Escala de gerentes.
- A nota da unidade (Metas, ranking, painel) não mudou.

## v1.255.0 — 2026-12-18 (Quadro Ideal: alocar pela função real, liderança à parte e visual novo)
- **Alocar à mão**: no detalhe da unidade, cada pessoa tem o botão "Alocar". Quem na carteira é encarregado mas trabalha em outra função passa a contar na função escolhida (ou sai da conta, ou volta a seguir o cargo do RH). Vale por unidade, não muda o cargo no RH e fica na Auditoria. Alocam: Supervisão, Coordenação e administração.
- **Gerentes e encarregados** ganharam um bloco próprio ("Liderança"), separado de "Fora do quadro". Só entram no total quando o quadro da unidade prevê Liderança ou quando são alocados em uma função.
- **Visual novo**, no computador e no celular: indicadores da rede em cartões, cartão da unidade com barra de ocupação e as funções onde falta ou sobra gente, detalhe com barra por função e as pessoas com iniciais. Unidade sem quadro mostra quantos ativos tem, em vez de traços.
- Com nenhuma unidade parametrizada, a tela abre pelo convite "Comece definindo o quadro ideal".

## v1.254.1 — 2026-12-17 (Candidatos: visual novo, no computador e no celular)
- **Lista**: indicadores no topo (em andamento, é com você, com o RH, perto de contratar), busca por nome/cargo/unidade e filtros por etapa que rolam de lado no celular.
- **Cartões** com iniciais, faixa lateral, etapa, vaga e barra de progresso ("4 de 8 etapas concluídas"). Os que dependem do gerente ficam num bloco próprio, "É com você", acima dos que estão com o RH.
- **Detalhe**: cabeçalho com a etapa atual e o percentual do caminho; passo a passo em linha no computador e em coluna no celular; as ações sobem para logo abaixo do cabeçalho; cada grupo da ficha diz quantos campos faltam.
- Só apresentação: nenhuma regra, rota ou chamada ao RH mudou.

## v1.254.0 — 2026-12-17 (Candidatos do RH dentro do SGO)
- **Tela Candidatos** (Pessoas → Candidatos), na mesma proposta do SGO dos postos: o gerente vê os candidatos da unidade dele com a etapa de cada um; os que dependem dele vêm primeiro, com o selo "É com você". Abas Em andamento e Encerrados.
- **Detalhe do candidato**: linha do tempo das etapas e a ficha desenhada a partir dos campos que o RH manda — campo novo no RH aparece sozinho, sem programar. Salvar manda só o que mudou; erro aparece embaixo do campo.
- **Ações**: aprovar na Entrevista Técnica com assinatura desenhada na tela, avançar etapa e recusar com motivo. Com pendência, o botão fica desligado e a lista do que falta aparece embaixo.
- **Na vaga**: a Solicitação de Vagas mostra os candidatos que o RH ligou àquela vaga.
- **Segurança**: a unidade (CNPJ) e o nome do gerente saem do login, nunca da tela; o token do RH não vai ao navegador; nenhum valor da ficha é gravado no SGO (a auditoria guarda só quais campos foram enviados).
- Usa o mesmo endereço e o mesmo token do envio de vagas ao RH. Unidade sem CNPJ no cadastro é avisada na tela.

## v1.253.0 — 2026-12-17 (Colaboradores no formato dos postos; mudança de horário com termo assinado no ZapSign)
- **Aba Colaboradores** refeita: números no topo (total, ativos, em férias, sem escala, termo aguardando), abas Ativos × Inativos, busca por nome/função/CPF, tabela com CPF, status, unidade e escala, e as ações na linha (ver perfil, mudar horário, unidades, menu com Histórico de escala). Os atalhos do módulo foram para baixo da lista.
- **Mudar horário / escala gera termo**: quem JÁ tem escala não muda na hora. O SGO monta o termo (PDF), cria o documento no ZapSign com dois signatários (colaborador e gestor) e guarda o pedido. Só quando os dois assinam a escala nova é aplicada, a partir da data pedida (ou do dia da última assinatura, se vier depois).
- **Tela do termo** com QR e link de cada assinatura (o cadastro não tem telefone/e-mail do colaborador), situação de cada um, "Atualizar situação" e "Cancelar termo" com motivo; lista de termos em Pessoas → Termos; PDF assinado guardado no SGO.
- **Sem termo**: primeiro cadastro da pessoa, mudança que não altera o que o termo descreve, integração desligada, ou dispensa do Administrador (auditada).
- **Configuração** em APIs & Integrações → ZapSign: token (só mascarado), teste de conexão e o texto do termo com campos {{NOME}}, {{HORARIO_ATUAL}}, {{HORARIO_NOVO}}… Sem token ou sem texto, o termo fica desligado.
- O SGO consulta o ZapSign a cada 3 minutos; os webhooks da conta (que apontam para o sistema do RH) não são alterados.
- Corrigido: "desde 31/10" na linha de quem tem escala valendo desde 01/11 (data lida no fuso do servidor).

## v1.252.2 — 2026-12-16 (Gás: avisos do contrato depois da troca de fornecedor)
- Contrato VENCIDO saiu do quadro "Contratos vigentes" da aba Contratos (segue na lista de baixo, marcado "vencido").
- Nota que já entrou em OUTRO contrato da unidade (mesmo fornecedor, dentro do período dele) não aparece mais como sobra em contrato nenhum.
- Compra de outro fornecedor durante o contrato deixou de ser aviso âmbar com "corrija": virou uma linha discreta e recolhida ("N kg comprados de outro fornecedor durante este contrato"). O aviso âmbar fica para fora do período e nota sem fornecedor.
- A conta do % cumprido não mudou.

## v1.252.1 — 2026-12-15 (Calculadora de massa: o malte é obrigatório)
- O **malte faz parte da receita** e entra em toda produção: saiu a pergunta "Utilizar malte?" do link e o "(opcional)" da receita. O rendimento teórico passa a ser 15.738 g (a receita completa), e o rendimento real a gravar é o da receita completa, já com o malte.

## v1.252.0 — 2026-12-15 (Pizzas: Calculadora de Produção de Massa · Pedidos recebidos: busca por insumo)
- **Pedidos recebidos — busca por insumo**: digite o item (ex.: "coxinha", "luva G") e a lista mostra só os pedidos, os setores e as linhas com esse texto, com a contagem ("N itens em M pedidos"). Sem acento, sem diferença de maiúscula, várias palavras em qualquer ordem. Vale junto com os filtros de unidade, destino e situação.
- **Link próprio da calculadora** (sem login, amarrado à unidade, token exclusivo), com "Copiar link" e "Abrir" na nova aba **Produção de massa** do Controle de Pizzas.
- **Receita padrão embutida** (biga + massa final, 10 kg de farinha). O responsável informa nome, data, bolas grandes (380 g), brotinhos (200 g) e se usa malte; a tela calcula a biga, a massa final, o resumo dos insumos e mostra a ordem de mistura. Não há como alterar a formulação pelo link.
- **Cálculo pelo peso de massa**, não pela contagem de bolas: fator = peso pedido ÷ rendimento da receita; o mesmo fator na biga e na massa final; a biga não conta duas vezes.
- **Rendimento teórico × real**: sem aferição vale a estimativa (15.713 g sem malte, 15.738 g com) e a tela avisa; o Administrador grava o rendimento real e ele passa a valer.
- **Imprimir, baixar em PDF e registrar a produção**; histórico no painel com filtro por responsável, período e unidade, com os insumos e a versão da receita de cada produção.
- **Receita só o Administrador altera** (formulação, peso das bolas, rendimento, procedimentos, fermentação), com motivo; cada alteração vira uma versão e fica no histórico.

## v1.251.0 — 2026-12-15 (Pedidos recebidos: filtro por unidade e aba Atendidos mais limpa)
- **Filtro por unidade** na caixa de entrada (Pedidos recebidos): lista só as unidades que têm pedido na aba e no destino escolhidos; vale junto com Todos · Em aberto · Atendidos e com Fábrica · CD · Almoxarifado.
- **Resumo no topo**: pedidos, unidades, setores e itens do que está na tela.
- **Aba Atendidos**: o pedido já atendido aparece recolhido, com os setores, a quantidade de itens e quem atendeu; "Ver os N itens" abre a lista e "Mostrar os itens de todos" abre tudo. Faixa lateral com a cor da situação e o tempo do envio ao atendimento.
- Nenhuma regra mudou: mesmos pedidos, mesmos botões, mesma impressão; quem separa continua vendo só os seus setores.

## v1.250.0 — 2026-12-08 (Quadro Ideal de Funcionários)
- **Tela nova em Pessoas → Afastamentos e RH → Quadro Ideal de Funcionários**: um cartão compacto por unidade com o quadro ideal, o quadro atual (colaboradores ativos do RH), o déficit ou excedente, a ocupação em %, as vagas em andamento e quantas ainda podem ser pedidas. Verde = completo · vermelho = déficit · amarelo = excedente · cinza = unidade sem quadro.
- **No topo**: o consolidado da rede e o **limite de vagas autorizadas (50)** — descontadas as vagas em andamento e as contratações concluídas desde o início do ciclo.
- **Clique no cartão**: detalhe por função (ideal × atual × em andamento × falta pedir), os colaboradores ativos de cada função, quem está fora do quadro (vigia, motorista…) e o botão **Solicitar vaga**, que abre a Solicitação de Vagas já na unidade.
- **Oportunidades de remanejamento**: onde uma unidade com excedente tem gente da mesma função que falta em outra. É sugestão — nada é movido.
- **Base inicial da planilha de escalas de dezembro/2026**: a administração carrega com um botão (só preenche unidade ainda sem quadro) e ajusta função a função. **Só Administrador e CEO** alteram o quadro ideal, o limite e o ciclo; tudo vai para a Auditoria.
- **Saúde do servidor → "O que ocupa o disco"** (APIs & Integrações): tamanho do banco do SGO, das fotos e anexos, quanto entrou em 24 h e em 7 dias, e quanto do disco está FORA do SGO (Docker, cópias de segurança, a outra plataforma) — para saber onde limpar sem precisar entrar no servidor.
- **Pessoas → "Baixar relação de colaboradores (Excel)"**: os colaboradores ativos por unidade, com CPF, função, matrícula e admissão — sem Centro de Distribuição e Produtos. O CPF sai completo para Administrador, CEO, Supervisão e Financeiro; cada download fica na Auditoria.
- Nada é cadastrado de novo: o quadro atual vem do RH (o cargo do RH é alocado na função do quadro) e as vagas vêm da Solicitação de Vagas.

## v1.249.1 — 2026-12-08 (Vagas: aviso na tela inicial para aprovar ou devolver)
- Em **"Precisa da sua atenção"**, quem aprova vagas (Supervisor/Coordenador) vê **"N solicitação(ões) de vaga aguardando a sua aprovação"**, com há quanto tempo espera a mais antiga e o botão que leva à lista já filtrada. Passou do prazo de 1 dia útil, o aviso fica **crítico** e sobe para o topo.
- Também avisa **currículo novo para avaliar** (supervisor) e **vaga devolvida para ajuste** (gerente).
- Respeita o alcance de unidades do usuário e a unidade escolhida no cabeçalho.

## v1.249.0 — 2026-12-08 (Solicitação de Vagas: a lista diz onde a vaga está sem abrir)
- **Lista em cartões, igual no computador e no celular** (a tabela saiu): cada vaga mostra o código, **com quem está** ("Com o supervisor", "Com o RH", "Com o gerente", "Concluída"), a **trilha de 7 fases** (Pedido · Aprovação · RH recebeu · Seleção · Entrevista · Admissão · Contratado) com a atual marcada, o quadro **"Agora"** (etapa, há quanto tempo, de quem se espera o quê, candidato e alertas) e a **triagem dos currículos** em selos ("1 Aprovado", "1 Reprovado", "1 Aguardando o supervisor").
- **"Ver etapas e currículos"** abre, na própria lista, as 11 etapas com data e cada currículo com a situação e a observação do RH — sem sair da tela. "Abrir vaga" segue levando ao detalhe.
- **Números compactos** no topo (2 por linha no celular, não mais um cartão por tela); tocar filtra, tocar de novo volta a "Todas".
- **Painel**: números compactos e o quadro novo **"Onde estão as vagas em aberto"** — as etapas em ordem com quantas vagas estão paradas em cada uma.
- Só apresentação: nenhuma regra, etapa, alerta ou integração com o RH mudou.

## v1.248.2 — 2026-12-07 (Relatório semanal de folgas sem os avisos do rodapé)

- No relatório semanal da Escala de gerentes saíram as linhas "ATENÇÃO: … aparece sem cobertura gerencial" e "N gerente(s) sem horário cadastrado na rede". Fica só o rodapé com unidades, gerentes e data de emissão. A tela "Hoje na rede" não mudou.

## v1.248.1 — 2026-12-07 (Apuração sem quem está em treinamento · dispensa visível em Metas)

- **Em treinamento fica fora da bonificação.** Quem foi ocultado na Escala de gerentes (botão "Ocultar") deixa de aparecer também na Apuração da bonificação, no PDF e no Excel de bonificações e nos pontos por gerente — e não divide mais o plantão com os gerentes na nota individual. Para voltar, use "Mostrar de novo" na Escala de gerentes.
- **A dispensa aparece na tela de Metas.** Ao abrir uma unidade em Metas, abaixo da composição, sai a linha "Não se aplica a esta unidade (fora da conta): …" com o que foi marcado na Configuração da Meta para aquele mês. Assim dá para conferir, unidade por unidade, que o componente saiu da conta.

## v1.248.0 — 2026-12-07 (Desperdício: "Sem sobra hoje" · Apuração: Excel de bonificações)

- **"Sem sobra hoje".** Em Desperdícios (nas duas abas, Sobras Restaurantes e Sobras Lanchonete), quando o dia ainda não tem lançamento aparece o botão **Sem sobra hoje**. O gerente confirma em dois toques e o dia passa a contar como lançado na meta — sem foto e sem peso, porque não houve o que pesar.
- A declaração fica no nome de quem declarou, com a hora, e pode ser desfeita no mesmo dia. Se alguém lançar um desperdício depois, a declaração é apagada sozinha. Dia que já tem lançamento não oferece o botão.
- Na **Conferência**, o dia declarado aparece no mapa com cor própria ("declarado sem sobra"), separado de "não lançou". Dia em branco continua contando como não lançado.
- Vale para a nota da unidade e para a nota individual. Dia anterior só o Administrador declara, como no lançamento.
- **Apuração da bonificação — Excel.** Ao lado de "Baixar PDF de bonificações" há o botão **Baixar Excel (nome e valor)**: a mesma lista do PDF (nome e valor a receber, ordem alfabética, total no fim), com o valor como número para somar na planilha. Respeita o que está na tela: valor da bonificação, unidades e gerentes recolhidos e valores ajustados.

## v1.247.0 — 2026-12-07 (Meta: o que não se aplica a cada unidade)

- **Componente que não se aplica à unidade.** Na Configuração da Meta há um quadro novo, "O que não se aplica a cada unidade". O Administrador escolhe a unidade e marca o que ela não tem (ex.: Igarapé — Comandas e Gestão de Troco; Vespasiano — Gestão de Troco). O componente marcado sai da conta daquela unidade e o peso dele é repartido entre os demais, na mesma proporção.
- Exemplo: com os pesos de hoje, uma lanchonete sem comandas e sem cofre que fazia tudo certo parava em 83%; agora é medida sobre 75 pontos e chega a 100%. Quem deixa de fazer o que se aplica continua perdendo ponto — ninguém ganha nota de graça.
- **Vale a partir de novembro/2026**: a tela pede o mês de início (de novembro até o mês atual) e um motivo, que fica na Auditoria. Checklists não podem ser dispensados.
- **Desperdício da lanchonete.** O dia com lançamento em Sobras Lanchonete (salgados) passa a contar como dia lançado na meta, junto com Sobras Restaurantes. Antes só o lançamento do restaurante contava, e a lanchonete ficava zerada nesse componente. Também vale de novembro/2026 em diante, na nota da unidade e na nota individual.
- A dispensa vale para tudo que lê a meta: Metas, ranking, Apuração da bonificação, painel, Uso do SGO, nota individual e a tela inicial do gerente.

## v1.246.0 — 2026-12-07 (Pedidos: impressão que não perde linha · Escala de gerentes: ocultar quem está em treinamento)

- **Pedidos por setor — a folha impressa não perde mais linha.** Um item ("Pão de sal") estava no pedido e não saiu no papel do separador. A folha não tinha margem própria: quando a impressora está em "margens: nenhuma", a linha que cai no corte da página fica na faixa que a impressora não imprime (no mesmo papel o "10." saiu como "0."). Agora a folha tem margem própria, um respiro no topo e no pé de TODA página (mesmo com margem zero) e nenhuma linha é partida entre duas páginas.
- **Contagem para conferir.** Cada setor mostra quantos itens tem ("8 itens") e, no papel, termina com "Fim de CONFEITARIA — 8 itens. Confira a contagem."; o cabeçalho traz o total do pedido e a última linha repete o total. Se o papel não bater com a contagem, falta alguma coisa.
- **Lista grande não é mais cortada em silêncio.** O limite passou de 80 para 300 itens por setor; acima disso (ou linha com mais de 200 caracteres) o pedido NÃO é enviado e a tela diz qual setor passou do limite — antes o que sobrava era descartado sem aviso.

- Na **Escala de gerentes**, cada pessoa do Cadastro ganhou o botão **Ocultar**. Serve para quem já tem usuário de gerente mas ainda está em treinamento: a pessoa sai da escala sem mudar o perfil dela no sistema.
- Quem está oculto não aparece na grade do mês, no "Hoje na rede", no relatório semanal de folgas nem no Controle de gerentes, e **não conta como gerente sem folga** na meta da unidade.
- Os ocultos ficam listados no quadro "Em treinamento — fora da escala", com o botão **Mostrar de novo** para quando a pessoa assumir como gerente.
- Quem pode ocultar é quem já lança folgas na Escala de gerentes (Supervisão e Administração), só nas unidades que enxerga. Fica registrado na Auditoria.

## v1.245.1 — 2026-12-07 (Apuração: painel um pouco maior)

- O painel das unidades ficou **um pouco maior**: agora são três unidades por fileira (cartões mais largos), duas fileiras por página. A letra sai cerca de 10% maior que na versão anterior. "Tudo em uma página" continua disponível na prévia.

## v1.245.0 — 2026-12-06 (Apuração: painel com letra maior)

- O painel das unidades da Apuração passa a sair com **letra maior (tamanho mediano)** por padrão: quatro unidades por fileira, duas fileiras por página, e a folha continua na página seguinte. Com 9 unidades são 2 páginas; com 12, também 2 ou 3, conforme o número de gerentes.
- Nada foi tirado: capa, cartão de cada unidade com a análise, e o bloco "Onde a rede ganha e perde pontos" seguem iguais. Um cartão nunca é cortado entre duas páginas.
- Quem preferir o conjunto todo numa folha só escolhe **Tudo em uma página** na prévia (a letra sai pequena, como antes).
- O botão na aba passou a se chamar **Painel das unidades (PDF)**.

## v1.244.0 — 2026-12-06 (Apuração: painel em uma página)

- A aba Apuração da bonificação ganhou o botão **Painel em uma página (PDF)**. Ele abre a rede inteira numa folha A4 deitada: a capa com os números do mês, um cartão por unidade e o bloco "Onde a rede ganha e perde pontos".
- Cada cartão traz a nota, os pontos, a barra de cada componente, os descontos, os gerentes e uma **análise da unidade** em uma frase: quanto falta para a meta, onde ela mais pontuou e onde mais perdeu pontos.
- O bloco da rede mostra o aproveitamento de cada componente e duas listas: **onde a rede mais pontuou** e **onde a rede mais perdeu**, em pontos, com a melhor unidade e a de menor nota.
- **Você escolhe as unidades.** Na prévia do painel há o "Recolher da apuração": marque as unidades (ou gerentes) que não entram, toque em Aplicar e a folha é refeita sem elas — inclusive as médias e os pontos da rede. A capa diz quem ficou fora.
- A folha se ajusta sozinha para caber em uma página: escolhe o número de colunas e o tamanho em que a letra sai maior.
- O que for recolhido pode ser guardado com "Salvar para este mês" (v1.243.0). Nenhuma regra de meta ou de bonificação mudou.

## v1.243.0 — 2026-12-04 (Apuração: salvar por mês)

- A aba Apuração da bonificação ganhou o quadro **Apuração do mês**, com o botão **Salvar para este mês**. Ele guarda as escolhas daquele mês: o valor da bonificação com 100%, a base (individual ou unidade), as unidades e gerentes recolhidos e os **valores ajustados à mão**.
- Ao abrir a aba de um mês que tem apuração salva, a tela já vem com o que foi salvo — inclusive pelo menu, em outro computador ou para outra pessoa. Cada mês tem o seu salvo.
- O quadro diz se a tela é o que está salvo (quem salvou e quando) ou se há mudanças ainda não salvas. "Voltar ao salvo" descarta as mudanças; "Salvar por cima" grava as novas; "Apagar o salvo" volta a aba ao estado limpo.
- Só o Administrador (e o CEO) salva e apaga; a Supervisão vê o que foi salvo. Tudo fica na Auditoria.
- As notas e os valores calculados continuam sendo montados na hora: o que se salva são as escolhas. O valor ajustado fica fixo no que você digitou, mesmo que a nota do gerente mude depois.
- O PDF de bonificações e o PDF para apresentação saem com o que está na tela, como antes.

## v1.242.0 — 2026-12-04 (Apuração: PDF de bonificações)

- Botão **Baixar PDF de bonificações** na aba Apuração da bonificação, junto do quadro "Bonificação por gerente". O arquivo baixa direto (sem a janela de impressão), com o nome `Bonificacao_Gerentes_MM_AAAA.pdf`.
- A folha é A4 retrato, com a faixa bordô do Grupo Beija Flor, o título "Bonificação dos Gerentes", a competência e uma tabela só com **Nome** e **Valor da Bonificação**, em ordem alfabética, e o **Total geral a pagar** no fim.
- Usa os valores finais da apuração que está na tela: mês, base (individual ou unidade), valor com 100%, recolhidos e **ajustes manuais**. Quem teve o valor ajustado sai com o ajustado; o valor do sistema não aparece. Quem ficou com R$ 0,00 continua na lista.
- O total é a soma das linhas do próprio PDF.
- O botão só aparece com o valor da bonificação informado. Mesma permissão da aba (Admin, CEO e Supervisão).

## v1.241.0 — 2026-12-04 (Apuração da bonificação: recolher unidades e gerentes)

**Pedido do Daniel (04/12, prints):** "quero poder recolher algumas unidades e alguns usuários, pois irei validar para uns mas para outros não".

- Na aba **Apuração da bonificação** há um quadro novo, **Recolher da apuração**, com duas listas: Unidades e Gerentes. Marque quem não entra e clique em **Aplicar**.
- Quem é recolhido **sai do relatório e de todos os números**: médias, pontos, "na meta" e o total da bonificação passam a considerar só quem ficou.
- Unidade recolhida leva junto os gerentes dela; gerente que também cuida de outra unidade continua pela outra. Gerente recolhido sai de todas as unidades.
- Uma linha **"Fora desta apuração"** nomeia quem saiu — ela aparece também no PDF, para a diretoria saber o que não está na conta.
- O **PDF para apresentação**, a troca individual × unidade e o cálculo do valor mantêm a escolha. **Mostrar todos** desfaz.

- **Ajustar valores** (aparece quando há valor de bonificação informado): a lista dos gerentes com um campo para o **valor final** de cada um. O valor do sistema continua como proposta; em branco, vale o calculado. O relatório marca "ajustado" e mostra o valor do sistema ao lado, o total é refeito e o PDF nomeia quem teve o valor ajustado. "Voltar aos valores do sistema" desfaz.
- A unidade **COMERCIAL LINS E GUEDES LTDA ME** aparecia como **"ME"** nos relatórios e no seletor do topo; passa a aparecer como **"Lins e Guedes"** em todo o sistema.

⚠️ Nada é gravado: a escolha fica no endereço da página (vale para o link e para o PDF; ao abrir a aba de novo pelo menu, volta com todos). ⚠️ Não verificado no navegador (banco de desenvolvimento fora do ar).

---

## v1.240.0 — 2026-12-02 (Inventário de Utensílios: pendente de auditoria vira concluído)

**Pedido do Daniel (02/12, print do Moreira):** "não quero que deixe pendente para auditar; se o gerente fez o inventário, já está ok".

- Com a auditoria desligada (o padrão), todo inventário que estava **"Pendente de auditoria"** passa a **"Concluído"** sozinho, na data em que o gerente enviou. Vale para os antigos, como o do Moreira de 26/10.
- Inventário novo já nascia concluído no envio (v1.219.0); isso não mudou.
- Se um dia a auditoria for ligada em Configurações → Utensílios, volta o fluxo de aprovar ou devolver, e nada é concluído sozinho.

⚠️ Muda a decisão da v1.219.0 (o pendente antigo era aprovado à mão). ⚠️ Não verificado no navegador nem com banco local; o teste de integração roda no CI.

---

## v1.239.0 — 2026-12-02 (Ticket Médio: a tela abre no último mês importado)

**Pedido do Daniel (02/12, prints):** em dezembro a tela do Ticket Médio abria vazia, porque a planilha de dezembro só é importada em janeiro.

- A tela **Ticket Médio** agora abre no **último mês que já tem planilha importada** (hoje, novembro), com todos os gráficos. Um aviso no topo diz em que mês abriu e traz o link "Ver Dezembro/2026" para conferir o mês corrente.
- Escolher o mês no seletor continua funcionando como antes.
- O botão **Importar planilha** já abre no mês da próxima planilha: o seguinte, quando o mês mostrado está completo; o próprio mês, quando ainda falta unidade.

⚠️ O **cartão do Dashboard** continua no mês corrente (decisão anterior do Pedro) — não foi alterado. ⚠️ Não verificado no navegador (banco de desenvolvimento fora do ar).

---

## v1.238.0 — 2026-12-02 (Metas: Apuração da bonificação — relatório executivo)

**Pedido do Daniel (02/12):** os quadros por unidade e por gerente ficaram "feios e grandes"; ele precisa da nota da unidade **e** da nota de cada gerente (o erro de um não pode descontar do outro) e de um relatório executivo para fechar a bonificação e apresentar à diretoria.

Nova aba **Performance → Metas → Apuração da bonificação**:

- **Capa** com os números do mês: nota média das unidades, nota média dos gerentes, quantos bateram a meta de 80%, pontos da rede e, se o valor for informado, a bonificação apurada.
- **Leitura executiva** em frases e **onde a rede ganha e perde pontos**, componente a componente.
- **Bonificação por gerente**: um gerente por linha, do melhor para o pior, com a nota da unidade, a nota individual, a diferença entre as duas e onde ele mais perdeu.
- **Unidade por unidade**, em cartões: nota, pontos, componentes em barras e os gerentes dela.
- **Bonificar pela nota individual ou pela nota da unidade**: o relatório mostra as duas e você escolhe qual vale.
- **Bonificação com 100% (R$)**, opcional: informe o valor cheio e cada gerente sai com valor × nota.
- **PDF para apresentação**.

Também: na aba **Metas** saíram as duas tabelas largas (pontos por unidade e desempenho dos gerentes) — o resumo de pontos da unidade ficou; na aba **Uso do SGO**, as três tabelas largas abrem recolhidas.

⚠️ Nenhuma regra de meta mudou e nada é gravado: o relatório compõe a nota da unidade (a de Metas) e a nota individual por plantão que já existia. ⚠️ Em novembro a regra em vigor paga pela nota da **unidade** e trata a individual como simulação; o relatório abre na individual porque foi o pedido, e a escolha fica à vista — a decisão de qual vale para novembro é da diretoria. ⚠️ A nota individual depende da Escala de gerentes preenchida: quem está sem horário é tratado como de plantão todos os dias (o relatório nomeia). ⚠️ O valor em reais é proporcional (valor × nota), sem piso nem teto. ⚠️ Visto no navegador só com dados de exemplo; os dados reais não foram conferidos.

---

## v1.237.0 — 2026-12-02 (Hora extra: o gerente lança só no dia)

**Pedido do Daniel (02/12):** o gerente ainda via o calendário e lançava hora extra de dias antigos.

- No lançamento de **hora extra**, o **gerente** não escolhe mais a data: ela vem fixa em **hoje**. De madrugada aparecem dois dias — hoje e o do turno que virou a noite.
- O **servidor recusa** hora extra de outro dia lançada por gerente, com a mensagem "A hora extra é lançada no próprio dia trabalhado".
- **Supervisão, Coordenação e Administrador** seguem escolhendo o dia — é a porta para lançar uma hora extra esquecida.
- Vale nas duas telas: Pagamentos → Nova e Hora extra → Nova solicitação.

⚠️ Até esta versão **não havia trava nenhuma** na hora extra (a de 23/11 era só do freelancer): nenhum lançamento de hora extra deixou de aparecer por causa dela. ⚠️ O aprovador continua podendo corrigir a data antes de aprovar. ⚠️ Hora extra já lançada com data antiga não muda. ⚠️ Não verificado no navegador.

---

## v1.236.0 — 2026-12-02 (Metas: pontos obtidos e perdidos por unidade e por gerente)

**Pedido do Daniel (02/12, print de Moreira):** a aba estava confusa — "52,7 de 90 pontos" ao lado de "49% da meta" sem dizer como um vira o outro; faltava a soma de pontos de cada unidade e o desempenho de cada gerente.

- **A conta da unidade, por extenso**, no topo de "Composição da meta": Pontos possíveis · Pontos obtidos · Pontos perdidos · Aproveitamento · Descontos · Nota final, e a frase "90 possíveis − 37,3 perdidos = 52,7 obtidos (59%) − 10 de desconto = 49%". Os descontos aparecem nomeados (quem está sem folga).
- **Pontos por unidade** (quem vê a rede): uma linha por unidade com possíveis, obtidos, perdidos, aproveitamento, descontos, nota final e onde mais perdeu; no rodapé, a **soma da rede**.
- **Desempenho dos gerentes**: um gerente/coordenador por linha (por unidade), com os mesmos pontos, o desconto que é dele e a nota. Os da unidade escolhida vêm primeiro.
- O **Excel** da tela ganhou os dois quadros.

⚠️ Nenhuma regra de meta mudou: os pontos são a mesma conta da nota, só abertos. ⚠️ Em novembro a nota do gerente é a da unidade (com o desconto de folga só de quem está sem folga); de dezembro em diante é a nota individual por plantão, e os pontos do gerente podem diferir dos da unidade. ⚠️ Supervisor não entra no quadro de gerentes (regra de 03/11). ⚠️ Não verificado no navegador (banco de desenvolvimento fora do ar).

---

## v1.235.0 — 2026-12-02 (Hora extra: a tela abre no mês atual e no anterior)

**Relato do Daniel (02/12):** gerente lançando hora extra e ela "não aparecendo".

A tela **Hora extra** (Painel e Solicitações) conta pelo **dia trabalhado** e abria só no mês atual. No começo de cada mês, a hora extra trabalhada no fim do mês anterior e lançada no dia 1º ou 2 ficava fora da lista. Agora a tela abre em **"Mês atual e anterior"**; "Só o mês atual" continua no filtro de período, e o Excel sai com o mesmo recorte da tela.

⚠️ Não confirmado no banco de produção se era este o caso do gerente: a lista **Pagamentos → Minhas solicitações** não tem filtro de período e mostra tudo o que foi gravado. ⚠️ O Painel também passa a abrir com os dois meses somados. ⚠️ Não verificado no navegador.

---

## v1.234.0 — 2026-11-30 (Meta: a Escala de gerentes vira componente com peso)

**Pedido do Daniel (30/11):** "transforma a escala de gerentes em componente com peso pelo que eu definir".

- A **Escala de gerentes** passa a ser um componente da meta, com **peso** e **status** próprios, como os demais. Mede: gerentes da unidade **com folga ou férias cadastrada no mês ÷ gerentes da unidade**. Com 1 de 2 gerentes com folga e peso 10, a unidade ganha 5 dos 10 pontos.
- **Como ligar:** Performance → Metas → Configuração da Meta → linha "Escala de gerentes": informe o **peso** e mude o **status para Ativo** (as duas coisas pedem motivo e mês de vigência).
- **O desconto antigo** (X% por gerente sem folga) continua existindo, numa linha própria logo abaixo, e vale **só enquanto o componente não tiver peso e status Ativo**. Com o componente valendo, o desconto sai — os dois nunca somam.
- Na **nota individual do gerente**, o componente é da pessoa: quem tem a própria folga cadastrada fica com 100% dele; quem não tem, 0%.

⚠️ Nada muda sozinho: o componente nasce com peso 0, então até você definir o peso e ativar, a nota segue com o desconto de sempre. ⚠️ A mudança vale do mês de vigência em diante; meses encerrados não são recalculados. ⚠️ Não verificado no navegador (banco de desenvolvimento fora do ar).

---

## v1.233.0 — 2026-11-30 (Pedidos de serviço: Manutenção, TI e Meio ambiente)

**Pedido do Daniel (30/11), a partir dos três prompts do grupo** (módulo de Pedidos no SGO, pedidos no Meio Ambiente e a integração com o TI).

Módulo novo em **Operação → Controles → Pedidos de serviço**. O gerente pede serviço para três áreas, cada uma com o seu sistema — **SGE** (manutenção), **SGTI** (TI) e **GMA** (meio ambiente) —, todos com o mesmo contrato. O SGO é a porta de entrada: manda o pedido, mostra o andamento e devolve a avaliação.

- **Novo pedido:** três botões grandes (tipo desligado aparece como "Em breve"), unidade, setor (ou tipo de serviço, no Meio ambiente), onde exatamente, o que está acontecendo, prioridade, até 4 fotos pela câmera (reduzidas no aparelho) e telefone.
- **O pedido é gravado primeiro no SGO**, com número próprio (PS-0001), e uma fila leva ao sistema da área. Destino fora do ar não perde pedido: a fila tenta de novo em 1 min, 5 min, 15 min e depois de hora em hora, por 24 horas.
- **Andamento:** a cada 5 minutos o SGO pergunta ao destino o que mudou. A tela mostra a linha do tempo (na fila, com o técnico, em atendimento, concluído, avaliado), o número do chamado na área e o que foi feito.
- **Avaliação:** concluído o serviço, quem pediu é avisado e avalia de 1 a 5 estrelas, em até 7 dias. Nota abaixo de 3 exige comentário e o pedido volta para a área.
- **Meus pedidos | Da unidade**, com filtros de tipo, situação e unidade e a coluna "Avaliado?".
- **Configurações → Destinos dos pedidos de serviço** (só Administrador): ligar/desligar cada tipo, URL, chave, foto obrigatória, prazo de avaliação, nota mínima e o de-para de unidades.

**Decisões tomadas** (as seis estavam em aberto no alinhamento):
1. Nome **"Pedidos de serviço"**, em `/modulos/servicos` — "Pedidos" já é a lista ao CD/Fábrica.
2. **Convive** com o módulo Manutenção e com as abas de Ocorrências; nada foi removido.
3. Abrem pedido **Gerente, Coordenador e Supervisor** (ajustável em Perfis).
4. **Cancelar só antes de chegar ao destino** — as APIs ainda não recebem cancelamento.
5. **Telefone digitado no pedido** e lembrado para o próximo (o cadastro do usuário não tem telefone).
6. **Foto enviada como arquivo**, sem link público.

⚠️ **Os três tipos nascem desligados.** Para ligar a Manutenção: Configurações → Destinos dos pedidos de serviço → URL `https://sge.sgogeral.com/api/publico/sgo` + a chave que a engenharia entregar. ⚠️ A chave fica cifrada no banco e não é mostrada de novo. ⚠️ O identificador enviado é `rest-<número>`, para não colidir com o SGO dos postos. ⚠️ Nada foi testado contra o SGE, o GMA ou o TI reais (sem chave e sem homologação), nem no navegador: o contrato foi seguido como está nos documentos.

---

## v1.232.0 — 2026-11-30 (Hora extra: a competência vai de 23 a 22)

**Decisão do Daniel (30/11):** "a competência da hora extra funciona de 23 até 22 do próximo mês: do dia 23/11 até 22/12".

- A hora extra trabalhada de **23/11 a 22/12 entra na competência de dezembro**; de 23/12 a 22/01, na de janeiro; e assim por diante.
- Vale para o dia trabalhado **a partir de 23/11/2026**. O que foi trabalhado até 22/11 segue a regra antiga (mês cheio, competência do mês seguinte) e os fechamentos já feitos não mudam.
- Na emenda, **dezembro/2026 cobre de 01/11 a 22/12**: 01 a 22/11 já ia para dezembro pela regra antiga, e 23/11 a 22/12 vai pela nova.
- O Fechamento mostra o período que a competência paga ("01/11/2026 a 22/12/2026"), e o formulário e o detalhe da hora extra dizem em qual competência ela cai.

⚠️ Hora extra de 23 a 30/11 que antes aparecia como "janeiro" passa a ser de dezembro. ⚠️ Não verificado no navegador (banco de desenvolvimento fora do ar).

---

## v1.231.0 — 2026-11-30 (Pagamentos: aprovar, reprovar e pagar mais de 200 de uma vez)

**Relato do Daniel (print):** 774 pendências em "Para Aprovar", 500 marcadas, e o botão respondia "Máximo de 200 por vez".

- **A tela reparte o lote sozinha.** O servidor continua aceitando 200 por chamada (proteção), mas agora a tela envia de 200 em 200, uma parte por vez, e mostra o andamento ("Aprovando… 400 de 774"). Vale para **Aprovar selecionadas**, **Reprovar selecionadas** e **Marcar como pagas**.
- **A lista passou de 500 para 1.000 linhas**, então as 774 aparecem de uma vez e "Selecionar as carregadas" marca todas.
- Se a conexão cair no meio, a tela diz quantas já foram gravadas e a lista é recarregada só com as que restaram.

**Aprovar já marca como pago** (decisão do Daniel, 30/11: "uma vez que aprovei já foi pago"): ao aprovar — um a um ou em lote — o lançamento vai direto para **Pago**, com quem aprovou registrado também como quem pagou, e **não passa mais pela aba Pagar**. O solicitante recebe "aprovada e paga". O que já estava aprovado antes continua na aba Pagar até ser baixado.

⚠️ Quem pode aprovar não mudou (mesma conferência, tudo na Auditoria). ⚠️ A data "Pago em" passa a ser a da aprovação. ⚠️ Hora extra aprovada depois de a competência do Pagamento Extra estar fechada já nasce paga e deixa de aparecer no aviso de "aprovada após o fechamento". ⚠️ Num lote grande o Financeiro recebe um aviso por parte de 200 (não um só). ⚠️ Não verificado no navegador (banco de desenvolvimento fora do ar).

---

## v1.230.0 — 2026-11-30 (Escala semanal de folgas gerenciais no formato do modelo da diretoria)

**Retorno do Daniel (print + PDF "Escala_Gerencial_Semanal"):** "não gostei desse relatório, quero algo igual ao PDF anexado".

A folha do relatório semanal foi refeita no formato do modelo:
- **Faixa bordô** com "GRUPO BEIJA-FLOR / SGO", o título "Escala semanal de folgas gerenciais" e o período por extenso ("30 de novembro a 06 de dezembro de 2026").
- **Cinco números**: gerentes na rede, com folga lançada, sem folga/férias, em férias e unidades descobertas.
- **Uma tabela só**: UNIDADE · GERENTE · SEG a DOM · STATUS. O dia de folga aparece como **FOLGA** em verde (férias como FÉRIAS), o resto como "—"; o status é **LANÇADA** ou **PEND.** (sem lançamento na semana).
- Legenda acima da tabela e, no fim, o aviso de **ATENÇÃO** com a loja que fica sem cobertura e os dias.
- A folha sai **deitada (A4 paisagem)**.

Saíram o bloco "Resumo" em frases e a tabela em texto da versão anterior. Continuam fora o Centro de Distribuição e a unidade Produtos, e a semana segue de segunda a domingo.

⚠️ Só apresentação: nenhum cálculo mudou. ⚠️ Não verificado no navegador (banco de desenvolvimento fora do ar).

---

## v1.229.0 — 2026-11-26 (Relatório semanal de folgas refeito: executivo, só as lojas)

**Retorno do Daniel (print):** o relatório semanal "está muito genérico e não faz sentido mandar aquilo para a diretoria — deve ser fácil de entender porém bem executivo, não calendário, e não é necessário mostrar lançado por quem"; Centro de Distribuição e Produtos não entram; e o relatório da segunda cobre de segunda a domingo.

- **Uma linha por loja**, em texto: quem folga e em que dia ("Grazieli · qui 26/11"), quem está de férias, quem está sem folga lançada e a cobertura ("Coberta a semana toda" ou "Sem gerente: sáb 28/11 e dom 29/11").
- Saíram a grade gerente × dia, o quadro dia a dia e a lista com "lançado por".
- A loja aparece pelo nome curto ("Jardim Teresópolis"), não pela razão social.
- **Centro de Distribuição e Produtos ficam fora** do relatório e dos números dele. A tela "Hoje na rede" continua mostrando todas as unidades.
- A semana é sempre **segunda a domingo**: aberto na segunda, o relatório traz a semana que começa naquele dia.

⚠️ CD e Produtos saem pelo tipo de operação do cadastro (CD ou Fábrica) ou, se a unidade ainda estiver com o tipo padrão, pelo nome ("Centro de Distribuição", "(Produtos)").
⚠️ Não verificado no navegador (banco de desenvolvimento fora do ar).

---

## v1.228.2 — 2026-11-26 (Central de Currículos sai da tela de Perfis)

**Pedido do Daniel:** "remova da tela de perfis também". As linhas "Central de Currículos (antiga…)" e "Currículos (cargos do encaminhamento)" não aparecem mais em Configurações → Perfis. Nada foi apagado: as permissões gravadas e os dados continuam no banco.

---

## v1.228.1 — 2026-11-26 (Central de Currículos sai do menu)

**Pedido do Daniel (print):** remover "Central de Currículos (antiga — substituída por Solicitação de Vagas)". Ela já estava escondida dos gerentes; agora sai do menu, da busca e do hub do celular para **todos**, inclusive Admin/CEO — junto com "Currículos (cargos do encaminhamento)" em Configurações.

Nada foi apagado: os currículos já encaminhados continuam no banco e a tela antiga ainda abre pelo endereço `/modulos/curriculos` (Admin/CEO).

---

## v1.228.0 — 2026-11-26 (Gerentes: relatório semanal de folgas em PDF e "Hoje na rede" redesenhada)

**Pedido do Daniel (print):** "irei precisar mandar um relatório toda segunda referente às folgas — preciso de um relatório mais executivo em PDF e quero uma aba melhorada, mais profissional".

**Relatório semanal de folgas** (Pessoas → Escala de gerentes → Hoje na rede → "PDF semanal")
- A semana de **segunda a domingo**, com botões para a semana anterior e a próxima.
- Quatro números: gerentes com folga, **sem folga lançada**, de férias e **unidades com dia sem gerente**.
- "Leitura da semana" em frases, o quadro de gerentes fora dia a dia e os pontos de atenção nomeados (qual unidade, quais dias, quais gerentes).
- Grade de cada unidade (gerente × dia: T, F, FE) e a lista das folgas com quem lançou.
- Abre para quem abre "Hoje na rede" (Admin, CEO e Coordenação), no escopo de unidade de cada um.

**Aba "Hoje na rede"**
- Faixa "Esta semana" com os sete dias, hoje em destaque e os dias com unidade descoberta em vermelho.
- Cartões de cobertura com "2 de 4 na unidade hoje" e uma barra por gerente.
- "Sem horário cadastrado" deixou de aparecer em vermelho por pessoa: virou um aviso único com a contagem, porque é pendência de cadastro e não falta de gerente.

⚠️ Nenhuma regra mudou: a situação de cada dia é a mesma da tela de hoje (lançamento vence o padrão semanal; quem não tem horário não conta como cobertura). O relatório mensal da rede, do Administrador, continua igual.
⚠️ Não verificado no navegador (banco de desenvolvimento fora do ar).

---

## v1.227.0 — 2026-11-27 (Solicitação de Vagas — o padrão do grupo, igual ao do SGO dos postos)

**Pedido do Daniel (prompt do SGO Operacional):** o Restaurante ter o MESMO processo de vagas dos postos — mesmo fluxo, mesmas regras, mesmas telas e o mesmo contrato com o RH. Decisões dele: **a Solicitação de Vagas substitui a Central de Currículos**, **Supervisor e Coordenador aprovam** e **entrega de uma vez**.

**O caminho da vaga**
1. O gerente pede em **Pessoas → Solicitação de Vagas → Nova vaga**: uma linha por pessoa (cargo, motivo, quem substitui, escala, horário, início), prioridade e currículos opcionais. Não há campo de salário.
2. Supervisor ou Coordenador **aprova ou devolve em até 1 dia útil** (sábado e domingo não contam; depois do prazo, lembrete de hora em hora em horário comercial).
3. Aprovada, o SGO **envia sozinho ao RH** (fila com nova tentativa automática).
4. O RH devolve cada passo (recebida, numerada, seleção, consulta, entrevista, aprovado/reprovado, admissão, concluída) e o gerente acompanha tudo.

**O que a tela tem**
- **Lista** com cartões que filtram, busca, e o **andamento em 11 etapas** de cada vaga, com "Aguardando — quem: o quê" e alertas (RH parado, início próximo, devolvida parada, fora do prazo, não chegou ao RH).
- **Detalhe**: situação, cada pessoa, currículos com o selo de cada um, o caminho da vaga e o histórico explicado.
- **Painel**: tempos (aprovação, RH, do pedido à contratação), origem dos candidatos, barras e tabela por unidade.
- **Currículo novo em vaga já no RH**: o do gerente passa pelo supervisor (envia ou recusa com motivo); o de quem aprova vai direto.
- **Editar** (quem aprova), **cancelar** e **excluir** com motivo — nada é apagado, tudo vira evento.
- Número no menu: vagas aguardando aprovação, currículos para avaliar e devolvidas.

**Contrato com o RH** — o mesmo dos postos, com identificadores próprios para não colidir: `sistema: "SGO Restaurante"`, `rest-vaga-<n>`, `rest-cv-<n>`, código `VAGR-0012`. Envio em `POST /api/integracoes/sgo/vagas` (ações criar · atualizar · cancelar · curriculo); retorno em `/api/integracoes/rh/vaga-situacao` e `/api/integracoes/rh/curriculo-situacao`, com a chave de entrada que o RH já usa. CPF de candidato no retorno é recusado.

**Permissões** (Configurações → Perfis): "Solicitação de Vagas" — Ver e Editar (pedir) para Gerente, Coordenador e Supervisor; a linha "aprovar" nasce só para Supervisor e Coordenador.

**Central de Currículos**: saiu do menu (fica para Admin/CEO). Os currículos já encaminhados não foram apagados.

⚠️ **Depende do RH** para funcionar de ponta a ponta: (a) aceitar `sistema: "SGO Restaurante"` e os prefixos `rest-vaga-`/`rest-cv-`; (b) mandar os retornos para o endereço do SGO Restaurante quando a vaga veio de lá; (c) aceitar `acao: "atualizar"` e `"curriculo"`; (d) aceitar `salario: null`. Enquanto isso, a vaga aprovada fica "Indo para o RH" e é reenviada sozinha.
⚠️ Não verificado no navegador nem com banco local (fora do ar) — os testes de fluxo ficam por conta do CI. Migração só de criação (4 tabelas).

---

## v1.226.0 — 2026-11-26 (Sobras Restaurantes executivo · valor/hora do freelancer com lista autorizada)

### Freelancer: outros valores por hora, autorizados pelo Admin

**Pedido do Daniel (print de Configurações → Valor do freelancer):** "preciso deixar o valor do freelance diferente, pois em alguns casos pagamos o preço da semana um pouco diferente". Decisão dele: **lista de valores autorizados**, como na Hora Extra.

- Em **Configurações → Valor do freelancer**, cada unidade × tipo de dia ganhou **"Outros valores autorizados"**: o Admin libera valores além do padrão (ex.: R$ 17,00 e R$ 18,00 no dia útil).
- No **lançamento**, quando há mais de um valor para o dia, aparece a lista **"Valor por hora"** (o padrão vem escolhido). Ninguém digita valor livre: o servidor recusa o que não estiver na lista.
- Lançamento **fora do padrão vai marcado como divergência**, mostrando quanto daria pelo padrão — o aprovador é avisado.
- Na **correção antes de aprovar**, o valor/hora escolhido é mantido (mesmo que tenha saído da lista depois) e pode ser trocado por outro autorizado.
- O valor/hora usado fica gravado na solicitação e aparece no detalhe.

⚠️ Sem valor alternativo cadastrado, nada muda: o lançamento sai pelo padrão como sempre. Cobertura de setor (valor por dia) não usa esta lista.

### Sobras Restaurantes — o mesmo tratamento executivo

**Pedido do Daniel:** "faça o mesmo tratamento nas Sobras Restaurantes".

No Painel de desperdício → Sobras Restaurantes (kg) → Resumo:
- **Leitura do mês** em frases: total e média por dia lançado, cobertura dos lançamentos, comparação com o mês anterior, quanto é sobra limpa × produção, almoço × jantar, onde o peso se concentra e quem lançou em menos da metade dos dias.
- **Variação pela média por dia lançado** (o cartão antigo comparava só o total), com aviso quando o mês anterior teve poucos lançamentos.
- Barras de **Limpa × Produção**, **turno**, **tipo de sobra** e **participação por unidade** (com dias lançados e média por dia).
- **Excel** (4 abas: resumo, por unidade com os seis tipos, por tipo e cada lançamento do mês com quem lançou) e **PDF**.
- A tabela unidade × tipo, a evolução de 6 meses e os blocos "Aumentou / Diminuiu" continuam como estavam — a tabela agora é chamada de discriminativo.

⚠️ Nenhuma regra mudou; os totais são os mesmos. Não verificado no navegador (banco de dev fora do ar).

---

## v1.225.0 — 2026-11-26 (Visual moderno — Performance do desperdício e recorrentes de freelancers)

**Retorno do Daniel (4 prints):** o topo da aba Performance não agradou ("quero modernidade"); a parte de baixo e as barras dos freelancers agradaram; o gráfico por semana e a tabela de recorrentes "podem melhorar".

**Performance do desperdício (topo)**
- O **veredito em destaque**: a média por dia lançado em número grande, a seta com o percentual e duas barras (este mês × mês anterior).
- Quatro blocos de apoio: total do mês, **cobertura em anel**, dia de pico e dias com lançamento.
- **Gráfico dia a dia refeito**: altura fixa, colunas arredondadas, fim de semana sombreado, o pico com o valor em cima e a média do mês anterior como linha tracejada. Antes era uma figura esticada à largura da tela, que num monitor largo ocupava meia tela com as colunas no rodapé.

**Recorrência de Freelancers**
- **Solicitações por semana**: colunas com a quantidade, o valor e o período ("02/11 a 08/11"); a semana mais cheia em destaque.
- **Recorrentes em cartões, um por pessoa**: valor e solicitações somados, as semanas acima do limite como etiquetas, CPF/PIX em linha discreta. A tabela repetia o mesmo nome a cada semana. Tocar abre o detalhe de sempre; os totais ficam numa faixa no topo.

⚠️ Só apresentação: nenhum número mudou. Não verificado no navegador (banco de dev fora do ar).

---

## v1.224.1 — 2026-11-26 (RH — razão social com o código na frente é reconhecida sozinha)

**Relato do Daniel (prints):** o colaborador 20603 está no sistema do RH, na Nova União, e não aparece no SGO.

**Causa (conferida na API do RH):** o RH passou a cadastrar gente nova em **"675 - COMERCIAL LINS & GUEDES LTDA (NOVA UNIÃO)"** — a mesma empresa que o SGO lê como "COMERCIAL LINS & GUEDES LTDA (NOVA UNIÃO)", com o código do RH antes. Para o RH são dois nomes de unidade, e a consulta do SGO só trazia o primeiro. Eram 8 pessoas na Nova União nessa situação, e o mesmo padrão aparece em outras empresas do grupo.

**O que mudou:** ao sincronizar, o SGO pergunta ao RH a lista de unidades e lê também toda razão social que, tirado o prefixo "número - ", é **idêntica** a uma que a unidade já lê (a principal ou as adicionais). Não é aproximação: acento, caixa ou "E" no lugar de "&" continuam não casando. O que foi ligado à mão a outra unidade nunca é puxado. Se o RH não responder a lista, a unidade segue lendo o que já lia.

O Diagnóstico do RH mostra a razão social reconhecida em "Também lê". O webhook de admissão e a conferência na base geral resolvem "675 - NOME" para a mesma unidade.

⚠️ As pessoas entram na **próxima sincronização** (botão Sincronizar ou a automática do dia). Nomes que diferem além do código (ex.: "152 - COMERCIAL LINS E GUEDES LTDA ME") seguem precisando de cadastro manual em Configurações → Unidades.

---

## v1.224.0 — 2026-11-26 (Relatórios executivos — Sobras Lanchonete e Recorrência de Freelancers)

**Pedido do Daniel (prints de 25–26/11):** "uma análise mais executiva desses relatórios, com riqueza nas informações, formas de baixar e o discriminativo".

**Sobras Lanchonete (Painel de desperdício → Resumo)**
- **Leitura do mês** em frases: total e média por dia lançado, quantas unidades lançaram, onde o descarte se concentra, tipo e motivos com a fatia de cada um.
- A variação passou a ser pela **média por dia lançado**. O "▲ 1.484%" comparava 1.584 un. com um outubro quase sem registro; quando o mês anterior tem menos da metade dos dias lançados, a tela avisa que o total não é comparável.
- Todos os tipos e motivos em barras com %, participação por unidade, tabela por unidade com % da rede e média por dia.
- **Discriminativo**: Unidade × Motivo e Tipo × Motivo.
- **Excel** (8 abas: resumo, por unidade, por tipo, por motivo, os dois cruzamentos, por dia e cada linha lançada com quem lançou) e **PDF**.

**Recorrência de Freelancers (Consolidado da rede)**
- **Leitura do período**: custo e valor médio, comparação em **valor** com o período anterior (antes só em quantidade), concentração por unidade, quanto do valor é de recorrentes, situação (pago · a pagar · aguardando) e o dia da semana com mais chamadas.
- Barras de situação, unidade, maiores valores, dia da semana e setor; três indicadores novos.
- **Discriminativo** na tela (cada solicitação, com setor e horário) e **Excel** de 6 abas + **PDF**, sempre no mesmo recorte dos filtros.
- O Excel gerencial sai **sem CPF e sem chave PIX**; esses dados continuam só no Fechamento (PIX).

⚠️ Nenhuma regra mudou: mesmas tabelas, mesma recorrência, rejeitadas fora do valor. Não verificado no navegador (banco de dev fora do ar). A aba Sobras Restaurantes (kg) não foi mexida.

---

## v1.223.1 — 2026-11-24 (Notas — o leitor da câmera volta a ler o código de barras da DANFE)

**Relato (print de uma gerente, iPhone):** a câmera apontada para a chave de acesso não lia; ela lançava à mão.

Duas causas, medidas com um código de barras sintético:

- **Resolução.** A câmera era aberta sem pedir tamanho e entregava 640×480. A chave é um Code-128 de 277 barras-módulo: sobrava 1,4 pixel por módulo, ilegível em qualquer posição. Agora o leitor pede 1920×1080 (e abre como antes se o aparelho recusar).
- **Só o meio da imagem.** No iPhone a leitura é da biblioteca (não há leitor nativo), e sem a varredura completa ela olhava só as linhas do meio do quadro — o código no alto da tela nunca era visto. Agora varre o quadro inteiro, com um respiro de 80 ms entre tentativas.

A ajuda da tela pede para aproximar até o código ocupar a largura da moldura. A conferência do dígito verificador (v1.206.0) segue igual: leitura errada continua sem entrar.

⚠️ Não foi testado num iPhone de verdade — só com imagens sintéticas nos testes. Vale para os outros usos do leitor (gás, pedidos, estoque).

---

## v1.223.0 — 2026-11-23 (Metas — o ranking em gráfico)

- **Ranking de metas em gráfico:** à esquerda, a rosca da rede (quantas unidades na meta, em atenção e críticas, com a média no centro) e o pódio das três primeiras; à direita, uma barra por unidade, da melhor para a pior, na cor da faixa, com a linha da meta (80%) e a da média da rede, e "faltam N p.p." para quem está abaixo. Tocar numa unidade abre o detalhe dela.
- O cartão "Unidades por faixa" saiu de baixo: a rosca dele agora faz parte do ranking. As notas são as mesmas de sempre — nada foi recalculado.

## v1.222.0 — 2026-11-23 (Histórico de conferências mais claro · Metas com os checklists recolhidos)

- **Histórico de conferências (Comandas):** os filtros viraram uma linha de caixas (Unidade, Tipo, Situação, Como foi feita, De, Até) com "Limpar filtros", no lugar das quatro fileiras de botões. Acima da lista aparecem os números do recorte (conferências, concluídas, em andamento, com comanda faltando). A lista ficou em tabela do padrão do sistema, com o dia em destaque, "Conferidas X de Y", "Faltando" e botão Abrir/Continuar. Há um botão "Nova conferência" no topo.
- **Metas:** a lista "Por checklist" (todos os checklists da unidade) passa a vir recolhida, abaixo da tabela dos componentes — um toque abre. A nota e os componentes não mudaram.

## v1.221.2 — 2026-11-23 (Comunicados — o Painel mostra o mais recente primeiro)

- **Painel & Histórico** da Central de Comunicação passa a listar do comunicado mais recente para o mais antigo. Antes os fixados vinham todos na frente, e um comunicado recém-publicado sem "Fixar no topo" ficava escondido abaixo deles. "Fixar no topo" continua valendo na caixa de quem recebe.

## v1.221.1 — 2026-11-23 (Pagamentos — a trava do dia é só do gerente)

- **Só o Gerente fica travado no dia de hoje** ao lançar freelancer. Administrador, Supervisão e Coordenação voltam a escolher o dia, passado ou futuro, e continuam aprovando e corrigindo como antes.

## v1.221.0 — 2026-11-23 (Pagamentos — freelancer só no dia)

- **O freelancer passa a ser lançado só no próprio dia do trabalho.** Na "Nova" solicitação, o gerente (e também Coordenação e Supervisão) não escolhe mais a data: o "Dia do trabalho" aparece fixo em hoje. Data passada e data futura são recusadas pelo sistema, mesmo fora da tela.
- **De madrugada**, antes das 4h, a tela oferece também o dia anterior, para o freelancer do turno que virou a noite.
- **O Administrador continua escolhendo qualquer dia**, para lançar um esquecimento.
- Quem aprova segue podendo corrigir o dia de um pedido já lançado, como antes. Hora extra e reembolso não mudaram.

## v1.220.0 — 2026-11-23 (Comandas — um caminho só para conferir)

- **Conferir comandas agora é por um lugar só:** "Iniciar nova conferência", na tela de Comandas (Parcial ou Completa; leitor e toque na grade na mesma conferência).
- **Saíram da tela** o botão "Conferir com leitor" (a tela antiga do leitor), a grade antiga, o atalho "Todas presentes" e o "Informar ausentes manualmente". Eles gravavam a contagem do dia, mas não criavam o registro de conferência — por isso o que era feito por ali não aparecia em "Última conferência" nem no Histórico. Quem tem o endereço antigo salvo é levado para a tela de Comandas.
- **O Histórico de conferências passa a mostrar todos os dias**, inclusive as contagens antigas feitas por esses caminhos (linhas "Tela antiga (sem conferência)"), e ganhou a coluna **Dia**. O botão do Histórico foi para o topo da tela de Comandas.
- **O cartão "Última conferência"** mostra a data da última contagem gravada, venha de onde vier.
- **Conferência que ficou aberta de outro dia:** a tela avisa de que dia ela é, que o resultado fica registrado naquele dia e não no de hoje, e oferece "Cancelar e começar a de hoje".
- O Caixa entra direto na tela de Comandas. Divergências, reposições, painel e análise de comandas em aberto não mudaram.

## v1.219.0 — 2026-11-20 (Inventário de Utensílios — mais de um por unidade, relatório em PDF, sem auditoria e Evolução)

- **Mais de um inventário por unidade:** ao iniciar a contagem, escolha o **local** (Restaurante, Lanchonete ou outro nome). Vale um inventário em aberto por unidade e local — a lanchonete avulsa conta os utensílios dela sem esperar o restaurante. Os inventários anteriores ficaram como "Restaurante".
- **Relatório PDF:** botão "Relatório PDF" no topo da tela. Sai a relação de utensílios de cada unidade, um por linha, com uma coluna por local (a contagem enviada mais recente de cada um) e o total.
- **Sem auditoria por enquanto:** enviar já conclui o inventário e a Supervisão só é avisada. A regra é uma chave em Configurações → Utensílios ("Auditoria da Supervisão"), que nasce desligada. O que já estava pendente de auditoria continua pendente e é aprovado à mão.
- **Aba Evolução:** para cada local, o total por contagem, as quebras (o que diminuiu) e as sobras (o que aumentou) em relação à contagem anterior, dizendo se foram maiores ou menores que na comparação passada, e a relação das quantidades utensílio por utensílio. "Sobra" inclui reposição comprada: o SGO não separa compra de sobra.
- A bonificação não mudou: a meta continua contando "a unidade enviou inventário no mês" — um inventário basta.

## v1.218.0 — 2026-11-19 (Solicitações ao RH — anexos chegam ao RH e as situações que ele devolve)

- **Os anexos da solicitação agora seguem para o RH** junto com o pedido (até 5 arquivos, PDF/JPG/PNG, 10 MB cada e 18 MB somados). Antes ficavam só no SGO.
- Arquivo que o RH recusar não derruba a solicitação: ela é aceita e o Administrador vê a observação em Envios ao RH.
- **"Aguardando minha resposta" passa a funcionar:** o RH devolve a situação "aguardando resposta da unidade" quando precisa de algo de quem pediu.
- Novas situações exibidas: **Aberto** e **Aguardando terceiros** (o RH esperando alguém de fora, como a contabilidade — não é pendência da unidade).

## v1.217.0 — 2026-11-19 (Solicitações ao RH)

- **"Demandas ao RH" passa a se chamar "Solicitações ao RH"**, no mesmo endereço e com a mesma permissão, agora em três abas.
- **Minhas Solicitações:** três indicadores (em andamento, aguardando minha resposta, concluídas), busca e filtros por situação, período e tipo. A lista mostra protocolo, tipo, colaborador, abertura, situação, última movimentação e prazo do RH; o que pede resposta vem primeiro. Tocar na linha abre a página da solicitação, com os dados, os anexos e o andamento.
- **Nova Solicitação:** a unidade vem do cabeçalho; os campos mudam conforme o tipo (admissão pede cargo e vagas; férias pede o período; mudança de horário pede o horário solicitado, e assim por diante). O resumo é sugerido sozinho e pode ser trocado. Prioridade urgente exige o motivo. Aceita até 5 anexos em PDF, JPG ou PNG.
- **Painel de Gestão** (Supervisão, Coordenação e Administração): solicitações em aberto, pendências (envio com problema, prazo do RH vencido, urgente em aberto, sem retorno há 3 dias), tempo médio até concluir e os números por unidade, por tipo e por solicitante.
- **Atestado saiu da lista de tipos:** atestado é lançado na Central de Atestados. As solicitações antigas desse tipo continuam na lista.
- **A integração com o GBF-RH é a mesma.** Os campos de cada tipo e o motivo da urgência chegam ao RH dentro da descrição. Os anexos ficam guardados no SGO e o RH recebe o aviso de que existem.
- "Aguardando minha resposta" só mostra número quando o RH passar a devolver essa situação; hoje ele devolve solicitado, em andamento, concluído e cancelado.

## v1.216.0 — 2026-11-18 (Currículos — leitura por IA e etapas renomeadas)

- **O sistema lê o currículo:** ao anexar a foto ou o arquivo, o nome e o telefone do candidato são preenchidos sozinhos. O gerente confere, completa o que faltar, escolhe o cargo e escreve a observação se houver.
- Se a leitura não conseguir (arquivo ilegível ou leitura indisponível), os campos ficam para preencher à mão.
- **Etapas:** "1ª etapa concluída" passou a se chamar **Recrutamento/Seleção** e "Entrevista agendada" passou a **Entrevista técnica**. Nova etapa **Admissional**.
- Para o RH nada quebra: as situações de sempre continuam aceitas; `admissional` é a nova.

## v1.215.0 — 2026-11-18 (Metas — nota individual do gerente, oficial em dezembro)

- **A partir de dezembro/2026 a nota da bonificação de cada gerente e coordenador é individual.** Os pesos da Configuração da Meta são os mesmos; muda de onde vem o percentual em cinco componentes.
- **Checklists, desperdício, comandas e cofre** contam só nos **dias de plantão** de cada gerente (Escala de gerentes: horário semanal, folgas e férias). Dia de folga não conta contra ele.
- **Comunicados** contam as confirmações de leitura da própria pessoa.
- **Participação:** o que os gerentes fizeram em cada dia é dividido entre quem estava de plantão. Quem fez menos de 25% da sua parte tem o componente reduzido na proporção. O que o caixa ou o supervisor fez conta para o dia e fica fora dessa divisão.
- Treinamentos, avaliações, escala dos funcionários, cancelamentos, estoque e inventários seguem os da unidade.
- **Em novembro nada muda na nota oficial:** a individual aparece como simulação, numa coluna ao lado em Metas → Uso do SGO e numa linha no cartão "Minha Meta do Mês".
- Gerente sem horário na Escala de gerentes é tratado como de plantão todos os dias, e a tela avisa.
- A nota **da unidade** (Metas, ranking, painel do supervisor) não mudou.

## v1.214.0 — 2026-11-18 (Metas — desconto da Escala de gerentes individual)

- Na nota **por gerente** (Uso do SGO → Meta por usuário, e no cartão "Minha Meta do Mês"), o desconto de "sem folga cadastrada" passa a atingir **só o gerente que está sem folga**. Antes todos os gerentes da unidade perdiam os pontos quando um deles não tinha lançado.
- A nota **da unidade** não muda: continua descontando por gerente sem folga.
- Os demais descontos e os pesos seguem iguais.

## v1.213.0 — 2026-11-18 (Comandas — Parcial × Completa)

- Em **Configurações → Comandas**, os selos "Madrugada" e "Só na semanal" passaram a se chamar **"Parcial e completa"** e **"Só na completa"**. No topo, um resumo mostra o resultado: ex. "Parcial: 1 a 300 · Completa: 1 a 500".
- Ao iniciar a conferência, o gerente escolhe **Parcial (1 a 300)** ou **Completa (1 a 500)** — os números aparecem no botão.
- "Faixa do dia" virou **Parcial** no histórico e na grade.
- A **Programação das conferências** ficou recolhida como "Avançado (opcional)": sem ela, o gerente escolhe na hora.
- Só nomes e tela: nenhuma regra de conferência mudou.

## v1.212.0 — 2026-11-18 (Central de Currículos)

- **Nova tela** em Pessoas → **Central de Currículos**: o gerente cadastra o candidato (nome, telefone, cargo pretendido), anexa o currículo pela câmera ou por arquivo (PDF, JPG ou PNG) e encaminha ao RH.
- Indicadores no topo (recebidos, em análise, entrevistas, aprovados, contratados), lista com busca e ficha do candidato com o currículo e o histórico de cada etapa.
- A situação do candidato **só muda pelo RH**: o SGO recebe a atualização pela mesma integração dos atestados e avisa o gerente. Enquanto o RH não ligar a parte dele, a tela diz isso e os currículos ficam como "Recebido".
- O RH lê os cadastros e os arquivos pela API do SGO, com a leitura de currículos liberada chave a chave em APIs & Integrações.
- Lista de cargos editável em Configurações → Currículos.
- O arquivo do currículo fica em área privada: só abre para quem tem acesso à unidade.

## v1.211.0 — 2026-11-18 (RH — trocar o token de entrada pela tela)

- Em **APIs & Integrações → Recepção RH→SGO**, o token de entrada agora pode ser trocado pela tela mesmo quando o valor em vigor está no servidor. O token gravado pela tela passa a valer no lugar do do servidor, na hora.
- Botão **Gerar token novo**: cria o valor e mostra uma única vez, para copiar e entregar ao RH por canal seguro.
- Remover o token da tela devolve o do servidor.

## v1.210.1 — 2026-11-17 (Comissão — Rodney = Rodinei)

- **Corrigido**: na apuração da comissão, "RODNEY JOSE" (Teknisa) não era sugerido para "RODINEI JOSE ALVES" (RH). A comparação de nomes passou a entender a vogal de apoio (Rodney/Rodinei, Edson/Edison) como o mesmo nome e mostra a sugestão para confirmar. Continua sendo sugestão: nada vincula sozinho.

## v1.210.0 — 2026-11-16 (Comandas — concluir a conferência por leitor)

- **Corrigido**: na *Conferência por leitor*, ao tocar em **Concluir conferência** a tela voltava para o campo "passe o leitor na comanda" e a conferência não era gravada. O campo do leitor puxava o foco de volta e a página rolava para cima, tirando o botão de confirmar de baixo do dedo.
- A confirmação agora é uma **janela** por cima da tela: enquanto ela está aberta o leitor fica desligado, a observação aceita texto e o erro do servidor (se houver) aparece ao lado do botão.
- O campo do leitor não rola mais a página e só recupera o foco quando ele se perde; bipar com o foco fora do campo continua funcionando.
- Trava nova nos testes: nenhuma tela do sistema pode ter campo que recaptura o foco sem condição.

## v1.209.0 — 2026-11-16 (Ticket Médio — gráficos de gestão)

- **Gráficos de pizza (rosca)** no Ticket Médio: *Fechamento do mês* (unidades importadas × pendentes, com quem falta), *Participação na receita* e *Participação nos cupons* (quanto cada unidade representa do total, em % e em valor).
- **Ticket médio por unidade**: barras do maior para o menor, com a linha do consolidado, a distância de cada unidade para ele e a variação contra o mês anterior.
- Mês aberto ainda sem importação (o normal no começo do mês): o cartão do fechamento traz um atalho para o último mês com dados.
- Nenhuma conta mudou: os gráficos leem os mesmos números da tabela.

## v1.208.0 — 2026-11-16 (Comandas — baixada encontrada volta à sequência na hora)

- **Comanda baixada que foi encontrada**: uma gerente leu comandas que estavam baixadas (achadas no escritório) e elas continuavam "bloqueadas" — cinza e riscadas — dia após dia, porque só voltavam depois de o Supervisor validar. Agora, ao ser lida no leitor ou tocada na grade e a conferência finalizada, a comanda volta à sequência sozinha. O Supervisor recebe um aviso com os números e fica registrado na Auditoria; se alguma não deveria ter voltado, ele baixa de novo. As que já estavam aguardando validação fecham como recuperadas na próxima conferência em que forem vistas.

## v1.207.0 — 2026-11-16 (Início do gerente — a meta com a nota oficial e o que a derruba · Reembolsos — descrição não cobre as colunas)

- **Minha Meta do Mês (Início do gerente)**: o cartão mostrava uma conta própria que IGNORAVA os descontos (lançamento fora do prazo, gerente sem folga) e podia divergir da tela de Metas. Agora mostra a nota OFICIAL do mês — a mesma de Metas — e, logo abaixo, cada item que conta na meta, na mesma ordem da tela de Metas: o % alcançado, a situação (Na meta · Atenção · Crítico), quantos foram feitos e quantos pontos aquele item está tirando da nota. Os descontos diretos aparecem nomeados. Quem cuida de mais de uma unidade vê cada uma separada. O cartão continua no mesmo lugar.
- **Reembolsos**: uma descrição longa passava por cima do valor, do status e do comprovante. Agora o texto quebra linha dentro da própria coluna.

## v1.206.0 — 2026-11-13 (Notas — chave lida errada não entra · saúde do servidor com aviso antecipado · desempenho)

- **Chave da nota lida errada**: a câmera leu o código de barras da DANFE trocando dígitos (nota 1.536.433 entrou como 2.536.433, com CNPJ e emissão errados) e o sistema aceitava. Agora a chave de 44 dígitos é CONFERIDA (dígito verificador, UF e mês): leitura que não confere é descartada e o leitor continua procurando; chave digitada/colada que não confere mostra aviso em vermelho e NÃO preenche nada. Vale para Notas e para Gás.
- **Saúde do servidor**: o SGO mede a cada 2 minutos banco (tempo de resposta), carga do servidor, disco, memória e conexões do banco, e avisa os Administradores (sino e celular) em dois degraus — Atenção e Crítico — ANTES de falhar. O mesmo alerta não se repete antes de 6h (atenção) / 1h (crítico). Cartão "Saúde do servidor" no topo de Configurações → APIs & Integrações. Se o servidor cair de vez ele não consegue avisar: para isso é preciso um monitor externo em `/api/health`.
- **Desempenho com muitas unidades**: pool de conexões do banco de 5 para 20 em produção; a matriz de permissões fica 20 s em memória (era consultada no banco várias vezes por tela; gravar em Perfis limpa na hora); telas que se atualizam sozinhas deixam de recarregar com a aba em segundo plano.

## v1.205.0 — 2026-11-12 (Comandas — faixa nova que invade outra vira conserto de um toque)

- No cadastro de sequências, quando a faixa nova invade UMA faixa existente (ex.: cadastrar 1–400 com SEMANA 1–300), a tela deixa de só recusar e oferece dois botões: **Ampliar "SEMANA" para 1–400** ou **Cadastrar só 301–400**. Se a faixa estende dos dois lados, cadastra os dois trechos. Invadir duas faixas, ou caber inteira dentro de uma, segue sendo recusado com a mensagem de sempre.
- Núcleo puro `saidasDeSobreposicao` em `ranges.ts`; o servidor continua validando (cadastro físico sem duplicidade).

## v1.204.0 — 2026-11-11 (Comandas — programar semana e fim de semana sem retrabalho)

- **Programação além do cadastro**: programar o fim de semana em 1–400 com o cadastro só até 300 é permitido e a tela AVISA quais comandas faltam no cadastro ("301–400 ainda não estão no cadastro") com o botão "Cadastrar 301–400 agora" — um toque cria a sequência complementar, sem cair na recusa de faixas sobrepostas.
- **Mensagem do cadastro** (faixa que invade outra) agora diz o caminho certo: uma sequência que cubra tudo (1–400) e a programação por dia em "Programação das conferências".
- **Gerente escolhe completa ou parcial**: em dia programado como COMPLETA a "faixa do dia" continua disponível (a da programação de faixa de maior prioridade); antes o botão ficava desligado. Em dia atípico, quem usou todas as comandas inicia a conferência Completa sem precisar cadastrar nada.

## v1.203.0 — 2026-11-13 (Salgados com vários lançamentos por dia · perfil Caixa só confere comandas)

- **Sobras Lanchonete — vários lançamentos por dia**: antes, gravar substituía o dia inteiro — o lançamento da noite apagava o da manhã e trocava a foto. Agora cada gravação cria um LANÇAMENTO novo (`WasteSnackLaunch`), com as suas linhas e a sua foto (arquivo com nome único); os anteriores não são tocados. A tela lista os lançamentos do dia (hora, quem, itens, foto), mostra o total do dia e a folha vira "Novo lançamento"; "Corrigir" abre só aquele lançamento (linhas e foto); corrigir com lista vazia exclui só ele. Lançamento novo vazio é recusado. O histórico mostra quantos lançamentos e todas as fotos do dia; a Conferência do painel consolidado lista cada lançamento com a sua foto (e o mapa usa a pior situação de foto do dia). Totais, consolidado e alertas somam os lançamentos sem mudar.
- **Migração aditiva** `20261113120000_salgados_varios_lancamentos`: cada dia já lançado vira UM lançamento, com a foto do dia — nada se perde.
- **Perfil Caixa só confere comandas**: acesso FIXO por cima da matriz — Comandas, conferência por leitor e histórico de conferências, e mais nada (sem Análise de comandas em aberto, Treinamento da Plataforma, Comunicados, Notas, Pessoas…). Uma linha gravada na matriz não reabre; o Admin não edita o Caixa em Perfis (some da lista) e perfil personalizado com base no Caixa herda a trava.
- **Comunicados**: o Caixa deixou de ser opção de destinatário e nunca recebe, nem por unidade, nem como pessoa avulsa (inclusive em comunicados antigos).

## v1.202.0 — 2026-11-12 (Comandas — recebimento físico, painel e Metas, PR 3 de 3)

- **Recebimento físico da reposição**: a comanda de reposição nasce aguardando e só entra na sequência julgada depois que alguém da unidade (gerente, caixa, coordenação, supervisão) confirma que ela chegou — quem, quando e observação ficam gravados e na Auditoria (`COMMAND_REPLACEMENT_RECEIVED`). Até lá nunca vira faltante. As reposições anteriores foram marcadas como recebidas (nada muda para elas). Cartão "aguardando recebimento" na tela de Comandas.
- **Painel de comandas** (`/modulos/comandas/painel`, Supervisão/Coordenação): ROTINA — conferências previstas, realizadas, atrasadas e pendentes de hoje, com % de cumprimento — e RESULTADO — divergências abertas, aguardando validação, recuperadas e perdas definitivas do mês —, mais as unidades sem conferência completa na semana e as reposições a receber. O cruzamento com as comandas em aberto do Teknisa segue na Análise de comandas em aberto.
- **Metas**: a cobertura de Comandas passa a ser sobre os dias PREVISTOS (programação e exceções); sem programação cadastrada a conta é exatamente a de antes. O resultado operacional aparece no nome do componente, só informativo — não altera o percentual.
- Migração ADITIVA `20261112120000_comandas_recebimento_reposicao`.

## v1.201.0 — 2026-11-11 (Comandas — programação automática das conferências, PR 2 de 3)

- **Regra separada do cadastro**: `CommandSchedule` (programação: faixa do dia ou completa, por dias da semana, turno em hora local, faixa, prioridade) e `CommandScheduleException` (exceção por data: feriado/evento — faixa própria, completa ou sem conferência). O cadastro físico das sequências segue sem duplicidade e intocado.
- **Sobreposição permitida entre programações** (a faixa do dia dentro da completa). Vence: exceção da data > maior prioridade > turno definido > completa > mais antiga — determinístico; a tela mostra quais também valiam.
- **Aplicação automática**: `getActiveSequence` já devolve a faixa/completa de hoje (dia operacional + hora local da unidade) — a tela de Comandas, o leitor e a contagem usam a mesma resposta. Sem programação, vale a rotina de antes (faixas marcadas "madrugada", senão tudo).
- **Tela de início** mostra "Programação de hoje" e marca o tipo programado; comanda fora da programação segue ignorada (v1.200.0).
- **Configuração**: Configurações → Comandas ganhou "Programação das conferências" (programações e exceções por unidade; só Admin/CEO; auditoria `COMMAND_SCHEDULE_*`). Faixa que não contém comanda cadastrada é recusada.
- Migração ADITIVA `20261111120000_comandas_programacao`.

## v1.200.0 — 2026-11-10 (Comandas — segurança da conferência, PR 1 de 3)

- **Sessão imutável (B2)**: ao finalizar ou cancelar, o resultado (escopo julgado, faltantes, baixadas, recuperadas, esperadas) é CONGELADO na sessão; a leitura de uma conferência encerrada nunca mais olha para a sequência atual.
- **Sem duplicidade (C5/C6)**: iniciar usa trava transacional por unidade+tipo; finalizar reivindica a sessão antes de ler os itens (segundo toque ou outro aparelho recebe "está sendo finalizada"); a reivindicação caduca em 2 min.
- **Data operacional do início (B3)**: documentada e mantida — finalizar depois do corte não a muda.
- **Grade antiga não sobrescreve (B6)**: contagem sem sessão é recusada (409) quando a contagem do dia veio de uma sessão ou há sessão em andamento; a contagem agora guarda o `sessionId`.
- **Sincronização entre aparelhos (B5)**: a tela da conferência consulta o servidor a cada 8 s (sem gravação no ar) e adota o estado dele; sessão encerrada em outro lugar leva ao resultado.
- **Escopo vazio (C10)**: escopo pedido sem nenhuma comanda válida é erro, não a sequência inteira.
- **Comanda fora da programação**: o leitor identifica e IGNORA — nunca promove a conferência a completa, nunca conta como faltante. Ampliar o escopo (faixa → completa) só com autorização de Supervisor/Coordenador/Admin/CEO e motivo, registrado na sessão e na Auditoria.
- **Baixa definitiva encontrada**: não volta sozinha; nasce como divergência em apuração marcada para validação (`needsValidation`), avisa o Supervisor e não fecha nas conferências seguintes. A recuperação de comanda em apuração segue automática. (Muda a regra da v1.193.0 só para baixadas.)
- Migrações ADITIVAS `20261110120000_comandas_seguranca_sessao` e `20261110120100_comandas_validacao_baixada`.

## v1.199.0 — 2026-11-09 (Central de Atestados e Afins — etapa D: painel do RH, filtros do Histórico, relatórios)

- **Painel do RH** (aba `CERTIFICATES_TAB_RH`, Admin/CEO por padrão; `src/lib/certificates/painel-rh-calculo.ts` puro + `painel-rh.ts`): pendências por prioridade — correção pedida sem reenvio (> 3 dias), envio ao RH com erro/esgotado/parado, sem classificação, enviado sem resposta do RH (> 7 dias), alertas que pedem ação, retornos nos próximos 7 dias — com link para o documento; situação dos lançamentos; por nomenclatura; estado das nomenclaturas. Composição do Histórico + fila de saída + configuração, nada gravado.
- **Excel do RH** `GET /api/certificates/rh/export` (DOCUMENTOS com situação/motivo/alertas/envio · PENDÊNCIAS · NOMENCLATURAS com regra, versão e vigência).
- **Histórico do gerente**: cinco cartões (Enviados · Em análise · Correções solicitadas · Concluídos · Não aceitos) que filtram ao toque; busca por colaborador/tipo/unidade, filtro por grupo e "Só com alerta" (`filtrarHistorico`, puro, no cliente).
- **Relatório PDF e Excel/CSV** do mês ganharam Situação, Motivo do RH e Alertas.
- Sem migração.

## v1.198.0 — 2026-11-09 (Central de Atestados e Afins — etapa C: alertas de afastamento, regras com vigência e correspondência SGO ↔ RH)

- **Regras legais com vigência** (`src/lib/certificates/regras-legais.ts`, puro): a duração da regra geral é uma lista de versões por data do evento — licença-paternidade 5 → 10 (2027) → 15 (2028) → 20 (2029), maternidade 120, casamento 3, luto 2, aborto 14, prorrogação 60, amamentação 15, filho até 6 anos 1, doação de sangue 1, preventivo 3, alistamento 2, mesário 2, vestibular 1. A IA sugere o fim pela regra vigente na data; o Admin pode sobrepor por tipo.
- **Inteligência de afastamentos** (`alertas.ts`, puro): "Análise INSS necessária" (> 15 dias), "Atestados intercalados (60 dias)" (soma > 15 com outros atestados do colaborador na janela — só sinaliza, com os ids), "Acidente de trabalho (CAT)", "Benefício controlado pelo RH", "Prazo diferente da regra geral", "Retorno a acompanhar". Calculados na leitura (Histórico) e no lançamento, com aviso IMPORTANTE aos Admins; documento não aceito não alerta.
- **Correspondência SGO ↔ RH configurável**: model `CertificateNomenclatureConfig` (nome no RH, ativa, dias da regra, observação) + tela Configurações → Atestados e afins (`CONFIG_CERTIFICATES`, Admin/CEO) + `GET/POST /api/certificates/config`. Nome no RH único (um para um). A lista fechada da IA passa a ser só as ATIVAS; o envio ao RH leva "[Nome no RH]"; o retorno do RH reconhece a grafia dele.
- **API Global** `GET /api/v1/atestados/nomenclaturas`: grupos, nome SGO/RH, regra (dias, versão, vigência, base), escala, tipoDetalhe e as situações/motivos do retorno.
- **`motivo` do contrato pelo grupo**: licença e comparecimento de dia inteiro vão como OUTROS (eram DOENCA); atestado/afastamento DOENCA; acompanhante ACOMPANHANTE.
- Migração ADITIVA `20261109180000_central_atestados_etapa_c`.

## v1.197.0 — 2026-11-09 (Central de Atestados e Afins — etapa B: a decisão do RH volta pela API, correção e reenvio)

Segunda etapa da spec do Pedro (09/11/2026). Decisão do Daniel: o RH valida no sistema DELE e devolve pela API.

- **Evento de entrada `POST /api/integracoes/rh/atestado-situacao`** (mesma porta e token de `inclusao`/`desligamento`): `sgoMovimentoId` + `situacao` (em_analise · validado · correcao_solicitada · nao_aceito · concluido) + `motivo` (8 códigos) + `observacao` + `nomenclaturaRh` opcional. Regras puras em `src/lib/certificates/retorno-rh-regras.ts`: motivo e observação obrigatórios em correção/não aceito; observação com CID (padrão CID-10 ou a palavra) é recusada com 400 — ela aparece para o gerente; repetição responde 200 sem aviso novo; `nomenclaturaRh` do catálogo RECLASSIFICA (grupo e tipo acompanham), fora dele fica só na linha do tempo.
- **Aviso ao gerente** que lançou (ou aos gerentes da unidade), IMPORTANTE em correção/não aceito, com link que abre o Histórico no documento (`?doc=`). Não aceito também avisa os Admins.
- **"Não aceito" tira o documento da Escala**: a grade passa a ignorar `NAO_ACEITO` e os dias gravados são apagados; um `validado` depois faz a grade voltar a derivar.
- **Correção pelo gerente no MESMO registro** (botão "Corrigir e reenviar", só em Correção solicitada): nova foto/PDF (sobe por `/api/certificates/read`, relido por IA), datas ou colaborador; a versão anterior do arquivo fica guardada; Escala desfeita e refeita; situação "Corrigido e reenviado"; o RH recebe `acao: atualizar` com o mesmo `sgoMovimentoId` e `sgoEventId` novo (só se o `criar` já foi aceito). Rota `POST /api/certificates/[id]`.
- **Linha do tempo** `medical_certificate_events` (SITUACAO · CORRECAO · ANEXO) visível no Histórico ("Histórico do documento"); `statusMotivo` no documento e na API Global.
- Docs: `docs/integracao-rh-entrada.md` §3.5 e o documento para o RH (`docs/para-o-rh-central-atestados-afins-v1.196.0.md`) revisado com a URL certa e "já implementado".
- Migração ADITIVA `20261109150000_central_atestados_etapa_b`.

## v1.196.0 — 2026-11-09 (Central de Atestados e Afins — leitura por IA, nomenclaturas e lançamento em três passos)

Primeira etapa da spec do Pedro (09/11/2026, planilha "Tipos de Atestados, Afastamentos, Comparecimentos e Licenças").

- **Catálogo por NOMENCLATURA, sem código** (`src/lib/certificates/catalogo.ts`, puro): 25 tipos em 4 grupos — Atestados (médico, odontológico, declaração de internação), Afastamentos (INSS, CAT), Comparecimentos (13: consulta, exame, acompanhante, pré-natal, doação de sangue, eleitoral, Justiça, vestibular…) e Licenças (7: maternidade, paternidade, casamento, luto, aborto, prorrogação, amamentação). Linhas da planilha que são regra (até/acima de 15 dias, intercalados, sem CID) ou situação do RH (aposentadoria) NÃO viraram tipo. Cada nomenclatura declara o `tipoDetalhe` do contrato do RH, o que marca na Escala e, nas licenças, a duração da regra geral como SUGESTÃO.
- **IA lê foto E PDF** (`src/lib/ai/atestado.ts`): legibilidade, natureza do documento, nomenclatura escolhida numa LISTA FECHADA (fora dela → null = "Classificação pendente de análise do RH"), campos só do que está escrito, confiança e trecho de evidência por campo (gravados em `aiExtracted`), conferência do nome com o colaborador (fonética da Comissão). Proibições no prompt: não inventar, não presumir CID, comparecimento não vira afastamento, certidão sem vínculo claro não vira paternidade/maternidade.
- **Lançamento em três passos**: colaborador → "Tirar foto" / "Galeria ou PDF" (obrigatório) → conferir e "Enviar documento". O gerente NÃO escolhe tipo/grupo/nomenclatura. Campos editáveis ficam registrados (de/para) junto com a leitura. Sucesso: "Documento enviado com sucesso. Aguardando análise do RH."
- **Situação do lançamento** (`DocumentStatus`, 10 estados da spec): nasce Leitura concluída ou Classificação pendente; o aceite do RH na fila vira Enviado ao RH. Os demais (Em análise, Correção solicitada, Validado, Não aceito, Concluído) ficam prontos para a 2ª etapa, quando o RH devolver a decisão pela API.
- **Escala**: status novo **Licença (LI)**; o documento diz o que marca (A / AF / LI / FJ / nada para declarações de horas), derivado como antes; "Puxar Realizado = Planejado" não pisa; excluir o documento tira exatamente o que ele marcou.
- **Histórico/Painel/Excel/PDF** com grupo, nomenclatura e situação; registros anteriores entram pelo tipo de sempre. API Global `atestados` expõe `documentGroup`, `nomenclature`, `status`.
- **Contrato do RH intocado**: a nomenclatura segue em `observacoes` como "[Nome]"; nada foi inventado no endpoint. Alerta "análise INSS necessária" acima de 15 dias (aviso, não concessão).
- Migração ADITIVA `20261109120000_central_atestados_e_afins` (enums, 5 colunas, backfill da situação dos registros antigos: ENVIADO_RH se o RH já os tinha, senão CONCLUIDO).

## v1.195.1 — 2026-11-09 (Separador cai na caixa de entrada dos pedidos por setor)

Relato do Pedro (print de 09/11): criou um usuário Separador, pôs em vários setores, e a tela "não mostrou a lista feita ontem" e "só aparece Câmaras Frias".

- **Causa**: ao entrar, o separador caía em `/modulos/separacao` — a fila POR PRODUTO do módulo antigo de Pedidos Internos (que está inativo desde a v1.185.0). Ela só lê o setor PRINCIPAL do usuário e nunca recebeu a lista escrita da aba nova de Pedidos, que vive em **Pedidos recebidos** (`/modulos/pedidos/recebidos`).
- **Correção**: a Separação antiga (`PRODUCT_SEPARATION`) entrou em `MODULOS_INATIVOS` (some do menu e da rota para todos menos Admin/CEO; dados e pedidos antigos intactos); o separador passa a cair direto em Pedidos recebidos (login, Início e porta fechada); e a caixa de entrada agora DIZ "Seus setores: A · B · C" (principal + adicionais) — ou avisa quando a conta está sem setor.
- Nada mudou nas regras de quem vê o quê: a caixa de entrada já lia os setores adicionais desde a v1.189.0.
- **Perfis**: o print mostrou DOIS "Separador CD" no seletor de Usuários — o de sistema e um personalizado criado em Perfis de acesso com o mesmo nome. Criar ou renomear um perfil personalizado com o nome de um perfil de sistema passou a ser recusado (`nomeDePerfilDeSistema`), e um homônimo já gravado aparece como "Nome (personalizado)" no seletor. Para ficar só um: mova os usuários para o "Separador CD" de sistema (Usuários → editar) e exclua o personalizado em Perfis de acesso.

## v1.195.0 — 2026-11-08 (Comunicados: quem recebe nas unidades é escolhido por perfil)

Pedido do Pedro (08/11): "deixe disponível marcar os usuários que irão receber — uma mensagem que mando para o gerente, o separador ver também não é viável para a operação".

- Até aqui as unidades escolhidas alcançavam **só o perfil Gerente**, e a tela não dizia isso. Agora, ao criar ou editar, o autor marca **"Quem recebe nas unidades escolhidas"** (Gerente, Coordenador, Supervisor, Financeiro, Caixa, Separador CD) — padrão Gerente, o comportamento de sempre; Admin e CEO não são alvo por unidade.
- A lista de **pessoas específicas** mostra o perfil ao lado do nome ("João · Separador CD"): um separador só recebe se for marcado ali ou se o perfil dele estiver marcado nos perfis das unidades.
- Os perfis ficam gravados no comunicado (`targetRoles`, migração aditiva com padrão Gerente para os já existentes), a edição reabre com eles e recalcula os destinatários ao mudá-los.
## v1.194.0 — 2026-11-08 (Pedidos: o pedido em andamento vira rascunho e não se perde ao sair da aba)

Pedido do Pedro (08/11): "o gerente está fazendo os pedidos, dá 10h, ele tem que fazer o checklist, sai da aba e tudo o que foi feito fica perdido".

- O texto de cada setor e a observação ficam guardados **neste aparelho** (`localStorage`, o mesmo mecanismo das Sobras Lanchonete) a cada mudança, enquanto o pedido não é enviado. Ao voltar à aba, a folha reabre com tudo e avisa "Rascunho recuperado de dd/mm, hh:mm", com um "Descartar rascunho".
- Uma chave por **unidade** no pedido novo e por **pedido** na edição: o rascunho de uma unidade não vaza para outra, nem para a edição de um pedido já enviado.
- O rascunho é apagado só quando o servidor aceita o envio (ou a edição), ou no "Descartar". Rascunho vazio não é guardado.
- A leitura do rascunho acontece depois de montar a tela (o servidor não tem armazenamento local), e a gravação só começa depois dessa leitura — senão o estado vazio inicial apagaria o guardado.

## v1.193.1 — 2026-11-06 (Conferência de comandas: tocar num número não pula mais para o campo do leitor)

Relato do Pedro (06/11, no usuário da Taliana): "ao clicar no número continua indo para a aba de bipagem".

- O campo do leitor fica no topo da página e, a cada toque num número da grade, recapturava o foco 50 ms depois — e `focus()` ROLA a página até o campo: a tela pulava para "bipe a comanda" a cada comanda marcada.
- Agora: (1) todo foco no campo é sem rolagem (`preventScroll`), inclusive ao montar (saiu o `autoFocus` nativo); (2) o campo só recaptura o foco quando ele se perdeu de verdade (clique em área morta) — foco num botão da grade, filtro ou campo é a pessoa trabalhando; (3) o leitor continua funcionando com o foco fora do campo: dígitos teclados sobre a página (o leitor é um teclado) são redirecionados ao campo sem perder o primeiro caractere.

Auditoria do módulo (vídeo e prints do Pedro: "a contagem dela faltou 176 e o sistema mostra 224"; "só de bipar sempre trava"):

- **A conta é sobre as JULGADAS**: baixada fica na grade (para poder ser recuperada) mas não conta como esperada nem como faltante — era "475 de 699, faltam 224" com 48 baixadas; agora "475 de 651, faltam 176". Vale na sessão (`getSessao` e a tela), na grade antiga e no leitor antigo (que mostrava baixadas como faltantes).
- **Observação só para ausência NOVA**: com 125 comandas já em apuração, toda conferência pedia "o que houve?" de novo e mandava a mesma lista ao supervisor; agora as já em apuração aparecem recolhidas ("continuam como estão"), a observação é exigida só se houver ausente nova e o aviso ao supervisor lista só as novas. As divergências novas são criadas de uma vez (eram centenas de idas ao banco em fila).
- **"Marcar todas" nunca recupera em massa**: nem na sessão nem na grade antiga ele toca em apuração/baixada — recuperar é toque a toque.
- **Leitor**: se o servidor recusar a bipada, a marca verde é desfeita (ficava verde na tela e ausente no servidor, e o finalizar recusava com "0 não localizadas"); leitura fora da faixa diz o número ("a comanda nº 350 não faz parte desta conferência") em vez de "não reconhecida"; QR de outra coisa é ignorado em silêncio.
- **Finalizar**: espera as gravações ainda no ar (os últimos toques viravam ausentes), tem tratamento de falha de conexão, não apaga a observação ao reabrir a janela, e o foco da janela nasce no campo "O que houve?" (um Enter do leitor fechava a janela pelo X).
- **Toques rápidos**: marcar virou `upsert`/`deleteMany` (dois toques no mesmo número davam 500), o lote tolera duplicata, valores fora do enum viram 400 e a rota nunca estoura 500 cru.
- **Segurança**: o histórico de conferências cruza a unidade pedida com o alcance do usuário (antes `?unit=` de outra unidade listava as conferências dela). Baixada antiga sem `resolvedAt` já pode ser desfeita.

## v1.193.0 — 2026-11-06 (Comandas: a sequência inteira na grade — baixada e em apuração voltam ao serem marcadas)

Pedido do Pedro (06/11): "preciso que seja sequencial: uma vez que a pessoa informou que a comanda não estava lá, na próxima conferência ela pode ter recuperado — se a unidade tem de 1 a 700, deixe 1, 2, 3… e não 1, 2, 4, 5, 6, 7, 9". E "não está deixando finalizar ao terminar a conferência".

- **A grade mostra a sequência inteira**, inclusive as baixadas (antes elas sumiam da conferência Leitor + Manual) — `getActiveSequence` ganhou `all` (faixas + reposições) ao lado de `active` (o que é julgado = `all` − baixadas).
- **Em apuração e baixada são clicáveis** nas duas grades, com a própria cor (âmbar / cinza riscada) enquanto não tocadas. Marcar presente ou em uso e confirmar/finalizar **recupera**: a divergência aberta fecha como RECUPERADA por quem conferiu; a baixada ganha uma divergência nova já encerrada como RECUPERADA (a da baixa fica como história) e o número volta à sequência julgada. O supervisor é avisado. **Sem marcar, nada muda**: em apuração não abre divergência nova, baixada não vira faltante.
- **"Baixada" passou a ser o ÚLTIMO desfecho do número**: uma RECUPERADA depois da baixa desfaz a baixa. O leitor também aceita (e recupera) uma baixada bipada. O atalho "Todas presentes" NÃO recupera baixadas (seria recuperação por engano); em apuração sim.
- **Finalizar**: "Marcar todas" virou UMA chamada (`marcarVarios`) — eram 651 em fila com o botão de finalizar desligado enquanto durava; se o servidor exigir observação sem a tela ver faltante, o campo "O que houve?" aparece em vez de um erro sem saída; "já encerrada" leva ao resultado.

## v1.192.0 — 2026-11-06 (Conferência de comandas: cancelar funciona e o método é um só — Leitor + Manual)

Pedido do Pedro (06/11, prints): "quando eu aperto em cancelar vai para a aba de ler" e "quero somente a opção Leitor + Manual, aí a pessoa faz de uma forma só".

- **Cancelar não trava mais.** O botão abre uma janela própria ("Cancelar esta conferência?") com "Sim, cancelar" e "Continuar conferindo", e enquanto ela está aberta o campo do leitor fica DESLIGADO — era o `onBlur` do leitor recapturando o foco 50 ms depois do toque (a conferência ainda contava como "em curso", porque só o Finalizar desligava o leitor) que fazia a tela pular para "bipe a comanda" e deixava a confirmação nativa para trás. A resposta do servidor agora é lida: recusa vira mensagem; "já encerrada por outra pessoa" também sai da tela.
- **Um método só.** "+ Iniciar nova conferência" pergunta só o tipo (Faixa do dia ou Completa) e começa direto em **Leitor + Manual**: bipa o que der e marca na grade o que o leitor não pegou, na mesma conferência. O servidor grava MISTO seja o que for que o cliente mande; MANUAL e LEITOR ficam no enum só para o histórico das conferências antigas.

## v1.191.0 — 2026-11-06 (Checklist: "Exige foto" vira foto OBRIGATÓRIA, tirada na hora pela câmera)

Pedido do Pedro (06/11, print do editor de checklists): onde o item está marcado "Exige foto neste item", o gerente só segue para o próximo depois de tirar a foto, recebe um alerta se tentar, e a foto tem de ser feita na hora — sem abrir a galeria.

- **A tela trava os itens seguintes** ao primeiro item "Exige foto" ainda sem foto (cadeado "Tire a foto do item anterior para continuar"); tocar num status de item travado, ou em "Concluir checklist", mostra o alerta nomeando o item, rola até ele e vibra no celular. O item diz "(foto obrigatória)" em vermelho e vira "(foto ✓)" quando a foto entra.
- **Só a câmera**: todo campo de foto do checklist abre a câmera direto (`capture="environment"`), uma foto por toque (saiu o `multiple`), e foto com data antiga (escolhida da galeria num aparelho que ignora o `capture`) é recusada: "Esta foto não foi tirada agora".
- **O servidor também recusa** (`ITEM_PHOTO_REQUIRED`, 422 nomeando o item): item "Exige foto" sem foto LIGADA a ele não conclui, seja qual for o status marcado — foto geral ou no item errado não vale. Regra pura em `src/lib/tasks/foto-obrigatoria.ts`.
- O teto de fotos deixou de ser 5 fixas: 5 gerais + uma por item que exige (máximo 30) — antes um checklist com 6 itens de foto seria impossível de concluir.

## v1.190.0 — 2026-11-05 (Envios ao RH: `sistema`, reenvio das imagens dos atestados e `fileUrl` na API Global)

Mensagem do RH (05/11, via Daniel): as imagens dos atestados não chegavam porque os envios saíam com o token do "SGO Operacional"; pediram o token do Restaurante, o campo `sistema` em todo envio, o reenvio dos atestados com imagem como `atualizar` e um `fileUrl` na API de leitura.

- **`"sistema": "SGO Restaurante"`** em todo envio (atestado, desligamento, demanda) — `SISTEMA_DE_ORIGEM` em `regras.ts`, posto por `montarCorpo` no despachante.
- **"Reenviar imagens dos atestados"** (Configurações → Envios ao RH): cada atestado COM anexo cujo `criar` já foi ENVIADO volta à fila como `atualizar` com o arquivo em `anexo`, mesmo `sgoMovimentoId` e `sgoEventId` novo; pula os que já têm `atualizar` em envio; auditoria `RH_SAIDA_REENVIO_ANEXOS`. Depois é "Processar fila agora".
- **`fileUrl`** em `GET /api/v1/atestados` → `GET /api/v1/atestados/{id}/anexo` entrega a imagem/PDF com a mesma X-API-Key (nulo sem anexo). `Entidade.derivados`/`ocultar` no registro da API Global.
- ⚠️ O token do Restaurante é operacional: colar na tela de Envios ao RH (e garantir que `RH_WEBHOOK_TOKEN` não está no `.env` do servidor com valor antigo).

## v1.189.1 — 2026-11-05 (Varredura de responsividade: texto espremido no celular)

Pedido do Pedro (print do gerente na aba Freelancer): "um sistema íntegro, responsivo para celular e computador". A varredura da v1.182.1 media só TRANSBORDO (nenhum); o defeito do print era outro — texto ESPREMIDO numa coluna estreita — e a medição nova (121 rotas × 360/768/1440px, elemento com texto < 72px de largura e mais de 3 linhas) achou 11 telas a 360px, nenhuma a 768/1440.

- Linhas "texto × ações à direita" sem largura mínima (Configurações → Checklists, histórico de Desperdícios, Notas, Avaliação): o texto ganhou `min-w-[10rem] flex-1` e a linha `flex-wrap` — os botões/crachás descem quando não cabem.
- Grade de 3 colunas em Valores de freelancer vira 1 coluna no celular.
- Tabelas: cabeçalho do kit (`.sgo-tbl th`) e das tabelas do Consolidado de desperdícios não quebram mais (a tabela rola de lado); coluna do nome nas grades de gerentes com largura mínima e reticência; totais do relatório da rede em uma linha.
- Roscas (Metas e Uso do SGO): a legenda não é mais espremida pelo gráfico — o par quebra para baixo.
- `tests/responsivo-celular` trava as regras.

## v1.189.0 — 2026-11-05 (Pedidos: separador em vários setores, item movido de setor, trava do pedido inteiro)

Três pedidos do Pedro (05/11): (1) o gerente edita enquanto nenhum setor entrou em separação e, a partir daí, não edita mais; (2) o mesmo separador pode separar mais de um setor (Salgados, Confeitaria e Câmara Fria); (3) quem separa pode migrar um item escrito no setor errado para o setor certo, avisando o separador de lá.

- **Trava do pedido inteiro**: `pedidoEditavel` = situação Enviado. No primeiro "Em separação" o pedido fecha para o gerente (a lista de Enviados mostra "Editar" só enquanto dá; depois, "travado").
- **Separador em vários setores**: tabela `user_cd_sectors` (setores ADICIONAIS; o principal segue em `users.cdSectorId`), campo "Setores adicionais" no cadastro de Usuários; a caixa de entrada, o abrir, o marcar e os avisos consideram principal + adicionais. Desativar/excluir setor conta os adicionais.
- 🔴 **Celular — linha da lista com uma letra por linha** (print do gerente, aba Freelancer de Pagamentos): com três crachás à direita (Recorrente · Divergência · situação) o bloco de texto do `ListRow` era espremido a ~0 e o `break-words` quebrava o nome letra a letra. O texto agora tem largura mínima (10rem) e a linha quebra os crachás para baixo quando não cabem — vale para toda lista do design system.
- **Mover item**: botão "Mover" em cada linha da caixa de entrada (separador do setor de origem ou Admin): a linha sai do bloco e entra no bloco do setor escolhido no MESMO pedido (criado se não existir, com o destino do setor; bloco atendido volta a "Em separação"). Aviso ao separador do setor de destino (Admins se não houver) e a quem enviou; auditoria `ORDER_LINE_MOVED`.

## v1.188.0 — 2026-11-04 (Pedidos: "Em separação", o gerente edita até lá, caixa de entrada sem sumir e com impressão)

Pedido do Pedro (print da caixa de entrada, 04/11): o pedido atendido não pode sumir; quem recebe precisa imprimir; "Recebido" vira "Em separação"; e o gerente pode editar o pedido enviado ATÉ o setor entrar em separação.

- **Em separação** (`EM_SEPARACAO`, antes `RECEBIDO` — migração só renomeia o valor do enum): o separador marca ao pegar a lista; "Atendido" ao terminar. A situação do pedido segue derivada dos blocos.
- **O gerente edita o pedido** (botão "Editar pedido" no pedido; `/modulos/pedidos/[id]/editar`): altera, acrescenta ou retira itens dos setores ainda "Enviado", acrescenta setor e muda a observação. Bloco em separação ou atendido fica travado (o servidor recusa qualquer diferença nele, nomeando o setor); pedido atendido por todos não se edita. Os setores tocados são avisados; auditoria `ORDER_EDITED`.
- **Caixa de entrada**: aba padrão **Todos** (o pedido atendido fica na lista com a situação), mais "Em aberto" e "Atendidos"; botões **Abrir** e **Imprimir** por pedido (`/modulos/pedidos/recebidos/[id]`, a mesma folha do gerente, na rota que o separador alcança).
- `regras.ts`: `blocoEditavel`, `pedidoEditavel`, ação `separar`; `pedidos.ts`: `editarPedido`, `listarRecebidos({ situacao })`; `components/pedidos/pedido-impresso.tsx` (a folha, compartilhada).

## v1.187.0 — 2026-11-04 (Pedidos: o destino é do setor, com Almoxarifado; nada obrigatório)

Decisões do Pedro (04/11, planilha + prints): o gerente NÃO escolhe destino — cada setor já tem o seu (Câmaras Frias, Salgados, Confeitaria e Carnes → Fábrica; Descartáveis, Bebidas, Secos e Bombonière → CD; Almoxarifado → Almoxarifado, um destino à parte); o pedido é UM só e o sistema encaminha cada setor; e "escreva pelo menos um item" deixou de ser obrigatório.

- **Setores do CD** ganharam o campo **Destino** (Fábrica · CD · Almoxarifado), editável pelo Admin/Supervisão em Configurações → Setores do CD. A migração grava a tabela do Pedro pelo nome do setor; setor novo nasce com o destino que o nome sugere (`destinoSugeridoPeloNome`) e pode ser corrigido.
- **Novo pedido** sem seletor de destino: os setores aparecem agrupados por destino; o resumo diz para onde o pedido vai. O botão Enviar está sempre disponível — pedido sem item vai só com a observação (e avisa os Admins, porque não há setor a encaminhar).
- O bloco do pedido leva o **destino congelado** (`SectorOrderSection.destination`): mudar o destino de um setor depois só vale para os pedidos novos. A coluna `destination` de `sector_orders` saiu; "Destinos" da lista e do cabeçalho são derivados dos blocos.
- **Caixa de entrada** com filtro Fábrica · CD · Almoxarifado (Admin); blocos agrupados por destino; texto copiado/impresso com um título por destino.
- ⚠️ Migração com UMA parte destrutiva, autorizada pelo Daniel (04/11): os pedidos por setor existentes (todos de teste) são apagados e a coluna `sector_orders.destination` é removida. Em duas migrações porque o Postgres não deixa usar o valor novo do enum na mesma transação.

## v1.186.0 — 2026-11-04 (Uso do SGO: todos os componentes ativos da meta no quadro das unidades)

Pedido do Pedro (prints de 04/11): "todos que estão ativos e contam na comissão, conforme a Configuração da Meta, devem aparecer no quadro Resultado coletivo".

- **Uma coluna por componente ATIVO com peso** no "Resultado coletivo — unidade por unidade" (tela, PDF e Excel), com o peso no cabeçalho e o % da unidade naquele componente — a MESMA conta de Metas e a mesma ordem do quadro "Meta por usuário". Componente em vigor sem nada a medir na unidade sai "—" (não é zero); abaixo de 50% em vermelho.
- As três colunas de cobertura (Checklists / Desperdício / Comandas, dias lançados ÷ decorridos) saíram do quadro — a coluna "Uso" (média delas) fica. Nenhuma regra de meta mudou.
- `uso-calculo.ts`: `colunasDaMeta`, `componentesDaUnidade`, `UnidadeUso.componentes`.

## v1.185.0 — 2026-11-04 (Pedidos por setor: a lista escrita ao CD/Fábrica)
### Novo
- **Pedidos** (Operação → Suprimentos): a unidade escolhe o destino (CD ou Fábrica), escreve uma linha por item em cada setor (CÂMARAS FRIAS, SALGADOS, CONFEITARIA… — os setores ativos do cadastro, a mesma lista para os dois destinos) e envia, como um e-mail. Cada bloco chega ao separador do setor, que marca **Recebido** e **Atendido**; o pedido fica Atendido quando todos os setores atenderam. Aba "Enviados" com a situação; detalhe com impressão/PDF e "Copiar texto" (WhatsApp). Avisos na Central de Notificações para os separadores envolvidos (Fábrica e setor sem separador: Admins) e para quem enviou, quando o setor atende.
- **Caixa de entrada** (Pedidos recebidos): o separador vê só os blocos do seu setor; Admin/CEO veem tudo, com filtro por destino. Só separador do setor e Admin/CEO marcam (decisão do Pedro).
### Mudança
- **Pedidos Internos** (por produto, com catálogo e carrinho) ficam **inativos** para todos menos Admin/CEO (`MODULOS_INATIVOS`, como o Inventário de Produtos): somem do menu e da busca; rota, dados e a Separação do CD dos pedidos antigos seguem intactos. Reativar = tirar a chave.

## v1.184.0 — 2026-11-04 (Auditoria operacional por ocorrência: Notas, Gás, Óleo e Pagamentos)
### Novo
- **Auditoria operacional** (Performance → Acompanhamento → Auditoria operacional): o modelo da Auditoria de Atestados generalizado para os quatro módulos de lançamento. A supervisão **informa a ocorrência esperada** (referência, data do fato, ciência do gerente, origem da informação, responsável previsto); o SGO **cruza com o lançamento** do módulo (automático quando há um só lançamento na janela de ±3 dias; senão a supervisão vincula à mão); a situação é derivada dos fatos (No prazo · Conforme · Em conferência · Falha confirmada · Justificado · Inválido); o gerente **justifica**; a supervisão **decide**. Só a falha confirmada, com prazo vencido e sem justificativa aprovada, pesa.
- **Na meta**: quatro componentes novos ("Notas recebidas", "Recebimento de gás", "Coleta de óleo" e "Pagamentos — auditoria de lançamento"), que nascem com peso 0 e em Monitoramento; cada falha confirmada desconta X% do PESO do componente (padrão 10%), acumulando até 100%; mês sem ocorrência decidida é neutro. Prazo (padrão 24 horas úteis) e % por falha por módulo em Metas → Configuração da Meta ("Parâmetros da auditoria operacional"), com vigência e motivo.
- **Sem duplicidade**: um esperado ↔ um lançamento; o lançamento auditado **sai do desconto "Fora do prazo"**. Pesos, indicadores e a fórmula geral de metas não mudaram.
- Atestados seguem na Central de Atestados: a tela nova mostra só o resumo do mês e o link. Excel por módulo. Migração aditiva (1 tabela).

## v1.183.1 — 2026-11-03 (Webhook de férias usa o token da fila de Envios ao RH)
### Correção
- **Aviso de férias ao RH voltou a sair**: o webhook de férias (solicitar/cancelar férias → RH) saía com um token próprio do `.env` (`SGO_WEBHOOK_TOKEN`) que o RH recusava com 401 desde 25/09 — todo aviso virava erro em "Últimos eventos". Agora ele sai com o **mesmo token da fila de Envios ao RH** (o colado em Envios ao RH, ou o `RH_WEBHOOK_TOKEN` do `.env`), que o RH aceita também no endpoint de férias; o `SGO_WEBHOOK_TOKEN` fica só como reserva quando a fila não tem token. Nenhuma tela, regra ou momento de disparo mudou; os avisos que já falharam não são reenviados.

## v1.183.0 — 2026-11-03 (Token de ENTRADA do RH pela tela)
### Novo
- **Token de entrada do RH pela tela** (Configurações → APIs & Integrações → "Recepção RH→SGO"): o token com que o RH chama o SGO (admissão, desligamento, período aquisitivo) agora pode ser colado pelo Administrador, como o de saída na v1.182.2. Mesmo desenho: o `.env` do servidor, quando existe, vence; a tela diz de onde o token veio; o valor nunca aparece inteiro nem vai para a Auditoria. Não há "testar conexão" (é o RH que chama o SGO): a conferência é o próximo evento do RH aparecer em "Eventos recebidos". A porta dos webhooks passou a comparar o token em tempo constante.

## v1.182.3 — 2026-11-03 (Envios ao RH: 409 "já existe no RH" deixa de ser erro)
### Correção
- **409 "período sobreposto" conta como enviado**: o RH respondia que já tinha um atestado daquela pessoa naquele período (lançado lá direto, ou aceito antes) e o SGO guardava como "Erro de dados", pedindo correção e reenvio que não existem. Agora o evento fica **Enviado**, com o id do atestado que o RH citou e uma nota ("o RH já tinha este atestado…"); o atestado do SGO recebe o vínculo. Os que já estavam em erro por esse motivo são reclassificados sozinhos no próximo reinício e no "Processar fila agora", sem reenviar nada. Só 409: um 422 com o mesmo texto segue como erro de dados.

## v1.182.2 — 2026-11-03 (Envios ao RH: o token do RH entra pela tela)
### Novo
- **Token do RH pela tela** (Configurações → APIs & Integrações → Envios ao RH): o Administrador cola o token que o RH passou, grava, **testa a conexão** (um pedido vazio ao RH: "campos obrigatórios" = token certo; 401 = recusado; nada é criado lá) e, se precisar, remove. Antes o token só entrava no `.env` do servidor, com reinício — e quem opera o SGO não tem acesso ao droplet (caso do atestado da Mariene parado em 03/11). O `.env`, quando existe, continua valendo e vence o da tela; a tela diz de onde o token veio. O token nunca aparece inteiro nem vai para a Auditoria (só mascarado).

## v1.182.1 — 2026-11-03 (Texto inteiro no celular: listas suspensas, linhas e reticências)
### Corrigido
- **Lista suspensa cortando o texto** (print do Pedro no seletor de status da Configuração da Meta: "Em homologaç…"): a lista do Select tinha exatamente a largura do botão e era cortada por qualquer painel ou tabela rolável. Agora abre num portal com posição fixa: largura mínima = o botão, cresce até o conteúdo (teto 28rem ou a tela), texto quebra, vira para cima sem espaço embaixo e fica sempre dentro da tela. O mesmo para o relógio (TimePicker) e o menu "···" (ActionMenu), que compartilham a regra em `popover-fixo.ts`.
- **Levantamento a 375px em 102 telas** (todas as rotas do menu com o Admin): nenhuma transbordava na horizontal (0); 19 cortavam texto com reticências — sempre o utilitário `truncate` ou as linhas `.sgo-row__*` do kit (nome do checklist no histórico, unidade no Troco, fornecedor nas Notas, colaborador na Avaliação, descrição em Despesas/Pagamentos, cartões de Pessoas). Correção de base: as linhas de lista (`ListRow`) quebram em vez de cortar em qualquer tamanho; abaixo de 768px, TODO `truncate` e as linhas do kit passam a quebrar (quem precisar cortar no celular usa `.truncate-sempre`).

## v1.182.0 — 2026-11-03 (Uso do SGO: uso efetivo e gestão por unidade — PR B de Metas)
### Novo
- **Dois blocos de análise** na aba Uso do SGO: "Resultado coletivo — unidade por unidade" (o que vai para a meta, herdado pelo gerente) e "Responsabilidade individual — usuário por usuário" (o que cada pessoa fez). Nenhuma regra de desconto nova; a fórmula da bonificação não mudou.
- **Por unidade**: Responsáveis (gerentes e coordenadores vinculados), Abertas (ainda no prazo) e Vencidas (prazo passou sem resolver), "Onde mais perde" (o componente ativo com o pior %) com os descontos nomeados, e o nome da unidade abre a composição da meta.
- **Por usuário**: Concluiu no prazo, Fora do prazo, Pontualidade (no prazo ÷ concluídas pela própria pessoa), Abertas, Vencidas e Não feitas das unidades que a pessoa cuida — para diferenciar quem só acessa de quem cumpre.
- Cartão "Abertas agora" (no prazo · vencidas · unidade com mais vencidas); Excel e PDF com as colunas novas.

## v1.181.1 — 2026-11-03 (Sobras Lanchonete: o lançamento não some mais ao voltar da câmera)
### Corrigido
- **"Depois da foto os lançamentos saem da tela"** (vídeo da Cristina, Nova União): no Android, abrir a câmera pelo campo de foto manda o navegador para segundo plano e, com pouca memória, o Chrome descarta a aba e recarrega a página na volta — tudo que estava só na tela (tipo, motivo, quantidade) sumia. Agora a folha guarda o rascunho fora da página a cada mudança (linhas no armazenamento local, foto no IndexedDB assim que é tirada) e, ao recarregar, recupera os dois com o aviso "Lançamento recuperado… confira e toque em Salvar". Salvar com sucesso limpa o rascunho. Sem armazenamento disponível, a folha segue como antes.

## v1.181.0 — 2026-11-03 (Auditoria de Atestados: o lançamento do gerente conferido contra o atestado recebido)
### Novo
- **Aba "Auditoria" na Central de Atestados**: RH ou supervisão informam o atestado RECEBIDO (colaborador, unidade, período, quem recebeu, quando o gerente soube) sem depender da API do RH; o SGO cruza com o lançamento do gerente por colaborador + unidade + período, nos dois sentidos. Situações derivadas dos fatos: No prazo · Conforme · Em conferência · Falha confirmada · Justificado · Inválido. O gerente justifica; a supervisão decide (confirma a falha e só então atribui quem deveria ter lançado, aprova a justificativa, invalida ou reabre). Tudo auditado, com responsáveis (quem recebeu, quem informou, quem lançou, quem deveria lançar).
- **Prazo configurável em horas úteis** (padrão 24h após a ciência; domingos e feriados cadastrados não contam) e **faixas de penalização configuráveis**, em "Parâmetros da auditoria de atestados" na Configuração da Meta — com vigência e motivo como os pesos.
- **Componente "Atestados" na meta** (nasce com peso 0 e em Monitoramento): conformidade = (conformes + justificados) ÷ (conformes + justificados + falhas confirmadas); a penalização incide sobre o PESO por faixa — 100% nada, 90–99,9% perde 10%, 80–89,9% perde 25%, abaixo de 80% perde 50% (peso 10 → 5 pontos). Esperados em conferência não contam; mês sem atestado esperado é neutro. Indicadores por unidade (coletivo, o que vai para a meta), por gerente (responsabilidade individual, só análise), por período e da rede; Excel da aba.
### Regras preservadas
- Nenhum lançamento existente é alterado; a existência do atestado nunca pontua contra ninguém; nenhum desconto salarial; status e peso continuam independentes e com vigência por mês.

## v1.180.0 — 2026-11-03 (Meta: status por componente, vigência por mês e histórico das configurações)
### Novo
- **Status por componente** na Configuração da Meta — Em desenvolvimento · Em homologação · Monitoramento · Ativo — **independente do peso**: só "Ativo" entra na nota. Homologação e monitoramento são medidos e aparecem na composição da unidade como "em observação" (em homologação, com a nota que a unidade teria se contasse), sem mudar a nota de ninguém. Ligar o peso de um módulo nunca o ativa sozinho (decisão do Pedro, 03/11: módulos incompletos ficam fora da bonificação mesmo com dados).
- **Vigência e histórico**: toda gravação de peso, status ou desconto pede o motivo (mínimo 10 caracteres) e o mês a partir do qual vale — o corrente ou um futuro; um mês encerrado nunca muda. A nota de cada mês é calculada com os valores que valiam naquele mês (`meta_config_changes`, com linha-base do que valia antes). A tela ganhou **Histórico de configurações** (quem, quando, de → para, vigência, motivo) e **Correções da supervisão no mês**.
- **Uso do SGO**: os descontos do quadro "Meta por usuário" vêm nomeados (quem está sem folga, quantas datas corrigidas).
### Mudou
- **Supervisor fora da conferência da bonificação** (regra do Pedro, 03/11): o quadro "Meta por usuário" lista só gerente e coordenador — o supervisor aparecia com a média de todas as unidades, um número sem dono. Ele segue medido em acessos e ações.
- **Treinamentos e Estoque passam a Monitoramento** a partir de novembro/2026 (migração): medidos e mostrados, fora da nota. Meses anteriores ficam como foram calculados.
### Corrigido
- O painel de uso do supervisor (e a aba Uso do SGO) contava os "dias decorridos" pela hora do servidor (UTC) enquanto a meta usa o dia de Brasília — entre 21h e 00h o painel cobrava um dia a mais. Agora é a mesma régua. A tela também diz que "Checklists" ali conta todos os checklists, enquanto a meta usa só os que entram nela.

## v1.179.0 — 2026-10-30 (Uso do SGO: a nota da bonificação por usuário)
### Novo
- **Meta por usuário** na aba Uso do SGO (Metas): um quadro com a nota de cada gerente/coordenador/supervisor — uma coluna por componente com peso (Checklists, Desperdício, Comandas…) com o % alcançado, os descontos (fora do prazo, gerente sem folga), a folga própria no mês e a **nota final** ("de 100%, fez X%"), com a conta por extenso em "Como foi calculada". É a MESMA conta da meta da unidade (Σ peso × % ÷ Σ pesos, menos os descontos); nada foi recalculado por fora. Decisões do Pedro (30/10): a nota é da UNIDADE e o gerente a herda — quem cuida de mais de uma recebe a média (o SGO sabe quem lançou, mas não quem estava de plantão no dia em que ninguém lançou, e uma nota individual puniria quem trabalha menos dias); a Escala de gerentes continua como DESCONTO, não como peso. Excel ganhou a aba "META POR USUÁRIO" e o PDF a seção; os Destaques mostram melhor, menor e média das notas.

## v1.178.3 — 2026-10-28 (Comissão: Michele = Michelli, e o encarregado parecido é explicado)
### Corrigido
- **"MICHELE CRISTINA" não achava "MICHELLI CRISTINA MEDINA"** (print do Pedro): a comparação de sons agora trata o E final como I (Michele = Michelli = Micheli, Daniele = Danieli). Antes o primeiro nome ficava em 77% e a regra "primeiro nome tem de bater" derrubava a nota para 51, abaixo da linha de sugestão. Marcelo ≠ Marcela continua valendo.
- **"KRISLLEY HELBERT" dizia "Nenhum nome parecido"** embora exista KRISLLEY HUBERT RIBEIRO CARVALHO: ele é Encarregado, e gerente/encarregado ficam fora da comissão por regra (v1.176.0), então nunca foi candidato. A tela passa a dizer isso: "KRISLLEY HUBERT RIBEIRO CARVALHO (Encarregado de Restaurante) é parecido (87%), mas a função está fora da comissão", sem botão de confirmar. A regra não mudou.

## v1.178.2 — 2026-10-26 (Escala do colaborador: o 12x36 se explica e a folha reabre com o que foi gravado)
### Corrigido
- **Reabrir a escala não mostrava o que foi gravado** (print do Pedro): para quem é 12x36, o campo "Início do ciclo" voltava vazio e "A partir de quando essa escala começa a valer?" voltava em hoje. Agora a folha abre com o início do ciclo gravado e com a vigência atual ("Escala atual vigente desde dd/mm/aaaa"), e explica que manter a data corrige a escala atual e trocar a data abre uma vigência nova. O 6x1/5x2 segue abrindo só com o dia fixo (ali o início do ciclo é calculado).
### Mudou
- **12x36 — dias ímpares × pares**: a folha passa a dizer que o SGO conta **dia sim, dia não a partir do início do ciclo**, e não pelos dias pares/ímpares do mês — então, num mês de 31 dias, quem trabalhava nos ímpares passa sozinho para os pares no mês seguinte (31/10 trabalha, 01/11 folga, 02/11 trabalha). Uma prévia "Próximos dias de trabalho" mostra a sequência pelo início informado. Nenhuma regra mudou: a grade já contava assim desde a v1.73.

## v1.178.1 — 2026-10-23 (Desperdícios: "Sobras Restaurantes" e "Sobras Lanchonete" + lançamento da lanchonete no celular)
### Mudou
- Pedido do Pedro (prints): as abas de Desperdícios passam a se chamar **Sobras Restaurantes** e **Sobras Lanchonete** (eram "Sobras Restaurante" e "Sobras Salgados") — no título da tela, nas abas, no painel consolidado, em Configurações → Desperdícios e no guia. Só o nome: chaves (`?aba=restaurante|salgados`), dados e regras iguais.
### Corrigido
- **Lançamento da lanchonete no celular** (print do iPhone): o campo Motivo ficava espremido numa coluna estreita ao lado do Tipo e a lista cortava o texto ("Queimad", "Contamin"). Causa: o `className` de layout ia para o BOTÃO do Select, não para o bloco, então o "ocupar a linha toda" nunca pegou. Agora no celular é uma coisa por linha — Tipo, Motivo, Qtd — com campos de 44px para o toque; no computador continua tudo numa linha.

## v1.178.0 — 2026-10-23 (Comissão: nomes diferentes do Teknisa e do RH viram sugestão com percentual + tabela de vínculos)
### Novo
- **Comparação inteligente de nomes** (pedido do Pedro, com o desenho da solução): o Teknisa e o RH grafam o mesmo nome de jeitos diferentes ("Janaina Souza" × "Janaina Sousa Coelho", "Krissley Helbert" × "Krissley Hubert Ribeiro"). Quando o vendedor não casa sozinho, a prévia da apuração mostra, em "Fora da comissão", a **sugestão do SGO com o percentual de confiança** (sem acento, sem caixa, Souza = Sousa pelo som, letra dobrada, h mudo; o PRIMEIRO nome precisa bater — "Ana Souza" não é "Maria Souza") e os botões **Confirmar vínculo** e **Ignorar**. A semelhança **nunca vincula sozinha**: confirmar é da pessoa. Abaixo de 70% não sugere.
- **Confirmar** grava o vínculo (código do Teknisa → colaborador do RH) e a próxima apuração já casa — nenhum cadastro original muda. **Ignorar** fica lembrado ("aquele vendedor não é aquele colaborador") e a sugestão não volta nos meses seguintes.
- **Aba Vínculos** em Comissão (`/modulos/comissao?aba=vinculos`): a tabela Nome no RH × Nome no Teknisa × Situação (Vinculado · Colaborador inativo no RH · Não está mais nesta unidade · Gerente/encarregado), quem vinculou e quando, busca, **Novo vínculo** (unidade, código e nome do Teknisa, colaborador ativo da unidade), remover, e a lista das sugestões ignoradas com Desfazer. Aviso quando um vínculo aponta para quem saiu do RH ou da unidade. Tudo na Auditoria (`COMMISSION_LINK_CREATE/UPDATE/DELETE/DISMISS/UNDISMISS`); rota `/api/comissao/vinculos` (guarda `COMMISSION`/editar; Supervisão/Admin/CEO na regra).
### Técnico
- `src/lib/comissao/calculo.ts` PURO: `chaveFonetica`, `semelhancaDePalavras`, `semelhancaDeNomes`, `sugestoesPorSemelhanca` (`SEMELHANCA_MINIMA` = 70, até 5); `resolverVinculoPorNome` mantém o casamento automático de sempre (idêntico e nome curto de UMA pessoa) e passa a devolver sugestões com `confianca`. `src/lib/comissao/vinculos.ts` (listar/criar/remover/ignorar/desfazer). Model `CommissionLinkDismissal` — migração ADITIVA `20261023124117_comissao_vinculos_ignorados`. API Global: `comissao-vinculos` e `comissao-sugestoes-ignoradas`. Testes puros, de integração e de render.

## v1.177.1 — 2026-10-21 (o Inventário antigo passa a se chamar "Inventário de Produtos")
### Mudou
- Pedido do Pedro (print): a tela `/modulos/inventario` (Teknisa + Equipamentos) chama-se agora **"Inventário de Produtos"** — no título, na aba de Suprimentos, no menu, na matriz de Perfis, na busca e na central de Treinamento. Rota, dados e históricos seguem iguais.
- **E fica INATIVO por enquanto** (pedido do Pedro: "para não confundir os gerentes de primeiro momento"): `MODULOS_INATIVOS` em `src/lib/permissions.ts` fecha o módulo para todo perfil que não seja Admin/CEO, **por cima da matriz** — uma linha gravada em Perfis não reabre. Some do menu, da busca e da aba de Suprimentos; a rota responde como sem permissão. Para reativar: tirar `INVENTORY` do conjunto.

## v1.177.0 — 2026-10-21 (Inventário de Utensílios: o gerente conta, a Supervisão audita)
### Novo
- **Inventário de Utensílios** (Operação → Suprimentos, `/modulos/inventario-utensilios`, módulo `UTENSILS` — Gerente, Coordenador e Supervisor + Admin/CEO): contagem periódica de pratos, copos, talheres e afins por unidade, **independente do Teknisa e do inventário de equipamentos** (nada ali foi tocado). Três abas: **Contagem** (o gerente abre ou retoma a contagem da unidade; unidade e gerente responsável saem da sessão; um utensílio por linha com campo numérico grande para o celular; "+ Adicionar outro utensílio" para o que não está na lista — fica só naquele inventário; observações; **Salvar rascunho** e **Enviar inventário** com confirmação), **Auditoria** (Supervisor e Coordenador, iguais — decisão do Pedro: pendentes primeiro, três indicadores Pendentes · Em correção · Aprovados no período; na folha, coluna **Conferido** OPCIONAL com a diferença destacada, observação de auditoria, **Aprovar** ou **Devolver para correção com motivo obrigatório**) e **Histórico** (filtros unidade/gerente/período/situação, **PDF por inventário** pela impressão). Situações: Rascunho → Pendente de auditoria → Aprovado, com Em correção quando devolvido.
- **Lista padrão em Configurações → Utensílios** (`CONFIG_UTENSILS`, Admin): os 15 itens do pedido (Pratos — Cliente/Refeitório/Sobremesa, Cubas, Facas, Garfos, Colheres, Copos — Lagoinha/300 ml, Xícaras G/P, Pires G/P, Jarras — 1 litro/1/2 litro) semeados na primeira abertura; adicionar, renomear, ordenar, ativar/desativar. Desativar vale para as PRÓXIMAS contagens; renomear não reescreve o histórico (o nome vai congelado no item).
- **Entra na meta com peso 0** (`UTENSILS_META_WEIGHT`, Metas → Configuração da Meta): unidade que ENVIOU a contagem no mês = 100%, sem envio = 0%. O Pedro decide a periodicidade (mensal ou trimestral) e calibra o peso depois.
### Mudou
- **O menu do gerente troca "Inventário" pelo Inventário de Utensílios** (pedido do Pedro, para não confundir): o Inventário Teknisa/Equipamentos passou a chamar-se "Inventário Teknisa e Equipamentos" e nasce só para Supervisão/Coordenação (+Admin/CEO) — rota, dados e históricos intactos. ⚠️ Em produção, linha já gravada na matriz de Perfis para `INVENTORY` vence o padrão: conferir em Configurações → Perfis depois do deploy.
### Regras que o servidor garante
- Quantidade **vazia ≠ zero**: o campo nasce vazio e o envio exige todos preenchidos (zero vale); quantidades só inteiras ≥ 0. **Um inventário em aberto por unidade** (abrir de novo retoma o mesmo). Envio e aprovação com `updateMany` condicionado ao status — **dois cliques não geram dois envios**. **Aprovado é imutável**; **enviado fica bloqueado** até aprovar ou devolver. Unidade validada na sessão (`canAccessUnit`), nunca no corpo. Cada transição vira evento (com o RETRATO dos itens no envio — o original fica mesmo depois de corrigido) + Auditoria `UTENSIL_INV_*`; o gerente é avisado na devolução (crítico) e na aprovação; a Supervisão da unidade, no envio. API Global: entidades `inventarios-utensilios`, `inventarios-utensilios-itens`, `utensilios-lista-padrao`. Migração ADITIVA `20261021132110_inventario_utensilios` (4 tabelas, 2 enums). 14 testes puros + integração + 7 de render.

## v1.176.1 — 2026-10-21 (Comissão: o nome curto do Teknisa vincula sozinho)
### Corrigido
- **Relato do Pedro (prints de Moreira)**: dezenas de vendedores ativos no RH caíam em "Fora da comissão" e pediam vínculo à mão — o Teknisa grava o nome CURTO ("1065 - MARIA MERCES") e o RH o nome inteiro ("MARIA MERCES SANTOS COSTA"); a v1.175.0 só vinculava sozinha o nome IDÊNTICO. Agora `resolverVinculoPorNome` (PURO, em `calculo.ts`) vincula também quando todas as palavras do nome do Teknisa estão no nome de **UM só** colaborador ativo da unidade (PARCIAL); nome de uma palavra só e dois ou mais candidatos continuam para a mão, com a lista. **Todo vendedor casado** (à mão, idêntico ou parcial) fica lembrado pelo código do Teknisa em `CommissionSellerLink` — se o RH admitir outra "Maria Merces" amanhã, o mês que vem não volta para a mão. 3 testes puros + o de integração com um caso ambíguo ("ANA PAULA" × duas Ana Paula).

## v1.176.0 — 2026-10-20 (Comissão: gerente/encarregado fora, não cadastrados recolhidos, Pedido de Carga Swile)
### Mudou
- **Quem não está no RH da unidade não ocupa mais a tela** (prints do Pedro): a lista de "não cadastrados" virou uma seção **recolhida**, no padrão dos freelancers ("Fora da comissão — não estão no RH desta unidade · N · R$ X em vendas", com "Ver lista"); dentro dela continua a opção de vincular, para quem É funcionário e só tem a grafia diferente no Teknisa. O aviso em faixa saiu.
- **Gerente e Encarregado ficam fora da comissão** (decisão do Pedro), decidido pela FUNÇÃO do RH (`funcaoForaDaComissao`: "gerente" ou "encarregad" no cargo): o vendedor que casa com um deles vira linha `FUNCAO_FORA` — aparece numa seção recolhida própria, não recebe, não entra no total e não é oferecido como candidato de vínculo. Enum `CommissionLineKind` ganhou `FUNCAO_FORA` (migração aditiva).
### Novo
- **Pedido de Carga Swile (XLSX)** na aba Competência da Comissão (`/api/comissao/swile?mes=AAAA-MM`, guarda `COMMISSION`/ver): o modelo "Pedido de Carga Swile — Customizado" enviado pelo Pedro — **Nome · CPF · Saldo Livre · Mobilidade · Refeição e Alimentação**, uma linha por PESSOA (os lançamentos da mesma pessoa somam), a comissão em **Saldo Livre**, CPF do cadastro do RH só com dígitos. Quem está **sem CPF** no RH vai numa aba "Sem CPF" para completar antes de carregar — em vez de sumir do arquivo em silêncio. `src/lib/comissao/swile.ts` (`montarPedidoSwile` PURO + `getPedidoSwile` no escopo do usuário).

## v1.175.0 — 2026-10-20 (Comissão por vendedor: a planilha do Teknisa vira a apuração)
### Novo
- **Comissão** (Pessoas → Pagamentos → Comissão, `/modulos/comissao`, módulo `COMMISSION` — Supervisão + Admin/CEO, como a Mobilidade): importa a planilha **"Produtividade por Vendedor — Analítico"** do Teknisa (uma linha por item vendido, com o garçom; sem data) e faz a apuração do mês. **Regra do Pedro**: vendedor com nome ganha **1%** da própria venda; **"0001 - GRUPO BEIJA FLOR"** é a cozinha e rende **0,5%** da venda do grupo, **dividido em partes iguais** entre os colaboradores ativos da unidade cujas FUNÇÕES o Admin/Coordenador marcou (Auxiliar de Cozinha, Saladeira…); nomenclatura **FREELANCER** fica fora; **só funcionário cadastrado na unidade** recebe (colaborador ativo do RH com vínculo). Base = coluna "Vr. Total" (já líquida de desconto). Percentuais configuráveis (nascem em 1 e 0,5).
- **Conferência editável**: a prévia mostra cada vendedor com venda, %, comissão calculada e um campo de **ajuste** (valor adicional ou desconto) com **motivo obrigatório**; o valor final é calculado + ajuste e a Auditoria guarda os dois. Vendedor cuja grafia no Teknisa não casa com o cadastro aparece como "não cadastrado na unidade", sem comissão, com sugestões para **vincular** — e o vínculo fica **lembrado** (`CommissionSellerLink`) para os próximos meses. Nada é gravado até "Confirmar apuração"; a confirmação **relê a planilha** (nunca aceita totais do navegador) e só recebe os ajustes e os vínculos, por chave de linha.
- **Competência = venda + 2**: a venda de setembro é apurada em outubro e **paga em novembro** (decisão do Pedro). Confirmar grava a apuração (`CommissionImport` + `CommissionLine`) e **um lançamento de Comissão por pessoa** (`CollaboratorPayout` tipo COMMISSION) na competência de pagamento — a aba **Competência** reaproveita o quadro da Mobilidade (entrega por unidade, fechamento, arquivo de 12 colunas da administradora). Reimportar a mesma unidade e mês de venda **substitui** os lançamentos daquela apuração (com aviso e contador), nunca duplica; competência já finalizada recusa.
- **Configurações → Comissão** (`CONFIG_COMMISSION`, Admin/CEO + Coordenador): percentuais (só o Admin) e as funções do RH que dividem a cozinha (lista de cargos ativos com contagem, chave normalizada como na Avaliação por função).
- Migração ADITIVA (4 tabelas, 1 enum). API Global: entidades `comissao-apuracoes` e `comissao-funcoes-cozinha`. 9 testes puros + 6 de integração + 4 de render; conferido com a planilha real de Juatuba (89.248 linhas, 66 garçons: grupo R$ 774.528,87 → R$ 3.872,64 para a cozinha; 25 freelancers fora).

## v1.174.1 — 2026-10-19 (Configuração da Meta: a coluna do peso dos checklists ficava fora da tela)
### Corrigido
- **Print do Pedro, em produção**: na tabela "Tarefas" da Configuração da Meta o campo de peso dos checklists não aparecia — a tabela do kit (`.sgo-tbl td`) tem `white-space: nowrap`, então o texto longo de "Como entra na nota" saía numa linha só e empurrava a coluna "Peso / desconto" para fora da tela (ficava atrás da barra de rolagem horizontal, mesmo a 1920px). As células de indicador e de explicação passaram a quebrar linha e o texto dos checklists ficou mais curto. ⚠️ A utilidade `whitespace-normal` sozinha NÃO bastava: a regra do kit tem mais especificidade e vencia em silêncio — o `globals.css` ganhou `.sgo-tbl td.whitespace-normal { white-space: normal }`, o que também conserta a prop `wrap` do `Table` do design system, que tinha o mesmo defeito latente. Teste de render trava as classes.

## v1.174.0 — 2026-10-19 (Meta: checklists com UM peso + coberturas na mão do gerente)
### Mudou
- **Checklists do dia com peso ÚNICO** (pedido do Pedro, prints da Configuração da Meta): o campo "Peso na meta" por checklist e a linha "Soma dos pesos" SAÍRAM de Configurações → Checklists (e dos modelos de checklist); fica só "Entra na meta". A nota dos checklists passou a ser **realizados ÷ (realizados + não realizados) de todos os checklists que entram na meta, cada instância valendo igual**, e o conjunto tem UM peso, editado em Metas → Configuração da Meta (chave `TASKS_META_WEIGHT`, **nasce em 100** — é a base da nota de sempre). O detalhamento continua mostrando cada checklist, agora como **informação** (linhas recuadas, sem peso próprio) debaixo de "Checklists do dia". ⚠️ A coluna `TaskTemplate.weight` fica no banco e deixou de ser lida pela meta — nada foi apagado; as telas simplesmente não a mostram mais.
- **Configuração da Meta virou UMA tela** (por módulo): a aba "Componentes" saiu (`meta-config-client.tsx` removido) — era a mesma configuração vista de outro jeito, e duas telas para a mesma coisa é como uma envelhece sozinha. `?aba=modulos` continua abrindo a mesma página.
### Novo
- **Cinco indicadores de COBERTURA, todos na mão do gerente**, no padrão do desperdício (deixar de lançar impacta a meta), peso nascendo em **0**: **Gestão de Troco** (dias com contagem do cofre ÷ dias decorridos), **Escala** (dias decorridos com o Realizado preenchido na unidade ÷ dias decorridos; unidade sem colaborador ativo não entra), **Cancelamentos** (cupons cancelados com justificativa ÷ cancelados do mês; o dia de hoje ainda não cobra), **Estoque** (tratativas de validade respondidas no mês ÷ respondidas + pendentes que entraram na faixa até ontem — o pendente conta contra o mês em que a pergunta passou a existir), **Inventário** (agendamentos Teknisa do mês confirmados ÷ agendados com data já passada). **Mês sem nada a fazer no módulo não entra na conta** (não é zero, é ausência). Cada um aparece no detalhamento quando ligado. **Decisão do Pedro**: Ocorrências, Manutenção, Pizzas, Despesas, Pedidos e Higiene seguem SEM indicador e sem desconto — não dependem do gerente.
- **Uma conta só**: `src/lib/metas/pontuacao.ts` (PURO — `pontuar`, `linhasDosComponentes`, `diasDecorridos`, `cobertura`, `diasDistintosNoMes`) e `componentes.ts` (a lista dos 11 componentes + os descontos). `getUnitMonthScore` e `getMetaBreakdown` leem a MESMA lista — a nota e o detalhamento não podem mais discordar. `MetaTaskRow.tipo` distingue componente, DETALHE (checklist) e DESCONTO; o painel da unidade recebe só o detalhe por checklist; o Excel recua os detalhes.
### Corrigido
- `diasDecorridos` de um mês **futuro** era o mês inteiro (um relatório de novembro aberto em outubro cobrava 30 dias de nada) → agora 0; e o "hoje" das coberturas passou a ser o dia de **Brasília** (o servidor roda em UTC).
- A frase das linhas de desconto na composição dizia "lançamento(s) com data corrigida" para QUALQUER desconto (inclusive gerente sem folga) → agora só "desconto aplicado direto no % da meta".

## v1.173.1 — 2026-10-19 (Escala: PDF com grade uniforme)
### Corrigido
- **PDF da Escala (relato do Pedro)**: a folha saía com borda só nas células que o STATUS desenhava na tela (F, FE, A…) e nenhuma no T — "planilha quebrada". Agora o CSS de impressão (bloco `.escala-grade` em `@media print` no `globals.css`) põe a **borda na CÉLULA** (`th`/`td`, 0,5pt, igual para as 31 colunas e os totais) e tira do miolo de status borda, raio e sombra, fazendo-o preencher a célula inteira — a cor continua vindo da mesma tabela `STATUS` da tela (T bordô, Folga cinza com F em peso 800, FE verde). Cabeçalho bordô com texto branco e sem os realces de fim de semana/hoje (uniforme no papel); faixa cinza por grupo de escala (`tr.escala-grupo`); **nome completo** em 8px com quebra controlada (saiu o `print:truncate`); **totais** como três números "T · F · Aus" (as pílulas da tela não cabem em 76px); `@page` fixa **A4 paisagem** (antes só "landscape", e o headless caía em Carta); `print-color-adjust: exact` para os fundos saírem. Larguras 176 + 31×26 + 76 = 1058px nos ~1085px úteis. ⚠️ As regras moram no **globals.css**, não num `<style>` do componente: dentro de `<style>` o React escapa `>` para `&gt;` (o navegador descarta a regra) e o guarda de paleta do design system lê `text-align`/`border-radius` dentro de um `.tsx` como classes de cor; só o `@page` (A4 paisagem) fica no componente, porque um `@page` global mudaria a impressão de todo relatório. **Conferido de verdade**: HTML de prova com 28 pessoas (nomes longos, todos os status, 3 grupos) ligado ao CSS do dev server → Chrome headless → PDF de **1 página** A4 paisagem; captura em mídia print medindo tabela 1059px, 33 colunas, 31 linhas em 730px. Nada da grade online, regra, dado ou permissão mudou.

## v1.173.0 — 2026-10-19 (Escala: grade de presença mais legível + paleta de status · Notas: fornecedor pesquisável)
### Alterado
- **Grade de presença (spec do Pedro, 19/10)** — evolução VISUAL de `schedule-client.tsx`, sem regra, permissão, banco nem botão tocado: **Folga (F) em peso 800**, fundo cinza-claro firme, texto escuro e borda discreta (tela e PDF; FE segue verde); **cabeçalho dos dias fixo** na rolagem vertical e **nomes fixos** na horizontal — a grade passou a rolar dentro de um quadro de altura limitada (`sticky` só gruda dentro do ancestral que rola); **fim de semana** com fundo cinza leve e **coluna de HOJE** em tinta bordô clara com o dia em negrito (`diaDeHoje` em `grade-filtros.ts`, dia civil de Brasília); hover suave na linha; **totais por pessoa em três pílulas** T · F · Aus com as cores dos status (mesmos números de `totaisDaLinha`). A tabela de cores saiu para `components/schedule/status-visual.ts` (grade, legenda, totais e paleta leem a mesma).
- **Status "recolhido" (print do Pedro)**: o editor da célula era um `Select` de 9 opções numa caixa de 64px dentro de um painel com `overflow-x-auto` — o menu nascia cortado e virava uma tira de rolagem de dois itens. Agora a célula abre a **paleta de status** (`paleta-de-status.tsx`, portal no body, posicionada pela célula, fecha com Esc/clique fora): oito botões coloridos de 44px — tamanho de toque — e "Limpar o dia". Mesma gravação (`setCell`); só a forma de escolher mudou.
- **PDF da Escala**: letras de 7–8px → 8–9px, células mais altas, folga em negrito; as larguras de impressão saíram das classes para o `<style>` da tela (`.col-nome` 144 · `.col-dia` 28 · `.col-tot` 64 = 1076px, a A4 paisagem inteira — 28px está fora da grade 8pt do design system e é medida de papel, não de tela).
- **Notas recebidas → Nova nota**: o campo Fornecedor ganhou **pesquisa** (`searchable` do `Select` do design system, busca sem acento) — digita e filtra, mas continua aceitando **só quem está cadastrado** (o valor gravado segue sendo o id; o servidor não mudou).
### Testes
- `escala-grade-visual-render` (folga 800 e FE verde, pílulas com os totais da fixture, quadro/sticky/hover, coluna de hoje presente só no mês atual, `diaDeHoje` em Brasília, paleta com oito códigos + Limpar + atual marcado); `schedule-client-render` passou a exigir as larguras no `<style>`.

## v1.172.0 — 2026-10-19 (Padronização de Preparo: abas Lanchonete × Restaurante, guias por arquivo e cartões leves)
### Adicionado
- **Pedido do Pedro (prints)**: duas abas no módulo — **LANCHONETE** recebe TODAS as fichas que já existiam (migração aditiva: `PrepStandard.segment` nasce `LANCHONETE`; nenhuma lógica da ficha mudou) e **RESTAURANTE** recebe os **guias de preparação**: um documento cobre um GRUPO de preparos ("Cubas prontas" — Escondidinho, Lasanha, Purês…), então o **arquivo enviado (PDF ou foto) É o conteúdo** que o gerente abre, embutido na tela, e a IA só extrai o que vira busca e cartão — nome, categoria, **Função** do forno, **Temperatura**, **Tempo**, a lista de **Preparações** (gravada em `items`, só o nome, para a busca por "lasanha" achar o guia) e a **Observação**. **Código opcional no Restaurante** (decisão do Pedro): `normalizarDados` só exige código na Lanchonete e `fichaAtivaComCodigo` não compara código vazio, então dois guias sem código não colidem; na Lanchonete código repetido segue 409. Colunas novas `segment/ovenMode/temperature/cookTime` + índice; prompt próprio da IA (`lerFichaDePreparo({ segment })`); `listPrepStandards/listPrepCategories/vizinhosDaFicha` por aba (Anterior/Próximo não saltam de aba); editar nunca muda a aba (`updatePrepStandard` mantém o `segment` gravado e zera os campos do forno na Lanchonete).
### Alterado
- **Cartões do catálogo** (print do Pedro: "a apresentação das imagens está muito grande"): quadro 4:3 com a **derivada leve `?w=320`** (v1.171.1) em vez do original, mais colunas (2/3/4/5), nome em duas linhas, categoria e UMA linha de leitura rápida — código (Lanchonete) ou "Ar Seco · 200°C · 15 min" + nº de preparações (Restaurante); guia em PDF sem capa mostra o ícone de documento, guia cuja fonte é foto usa a própria foto como capa. O guia aberto: três fatos em destaque (Função · Temperatura · Tempo), o arquivo embutido (iframe do PDF ou a foto em `?w=1600`) com "Abrir arquivo", as preparações em pílulas e a observação — sem tabela de ingredientes nem "Código:". Textos do importador, do formulário e das ações seguem a aba ("Importar guia", "Novo guia", "Alterar capa"). API Global: `fichas-preparo` ganhou os campos novos e a quebra por `segment`.
### Testes
- `preparo-restaurante` (puro: código só na Lanchonete, forno ignorado na Lanchonete, rascunho do guia sem marcar código e sem caixa de foto, textoRapido/ehPdf/capaDaFicha, aba ↔ segmento, diferenças de Função/Temperatura/Tempo, busca por preparação) + `preparo-restaurante.integration` (guia sem código grava e dois não colidem, lista/categorias/vizinhos por aba, editar não muda a aba, Lanchonete como era) + `preparo-restaurante-render` (cartão do guia, capa, Admin, guia aberto com iframe/foto, editor do guia).

## v1.171.1 — 2026-10-19 (Escala: quem o RH desligou sai da grade inteira · fotos leves · push que não some)
### Corrigido
- **Fotos lentas** (relato do Pedro, Conferência de desperdício): a foto era gravada como sai do celular (3 a 12 MB) e a rota `/uploads` lia o arquivo inteiro na memória e entregava o ORIGINAL até para a miniatura de 80px — dez lançamentos na tela eram dezenas de MB. Agora `?w=320|1600` entrega uma **derivada webp** (`src/lib/uploads-derivadas.ts`, com `sharp`): gerada uma vez (na gravação, em segundo plano) e guardada em `uploads/_derivadas/`; se ainda não existir, nasce na hora; formato que o `sharp` não decodifica (HEIC do iPhone) cai no original. A rota passou a transmitir em **fluxo** e com **cache de um ano** (o nome do arquivo carrega o tamanho em bytes, então o mesmo endereço nunca muda). Miniaturas da Conferência pedem 320, a janela 1600, "Abrir em nova aba" o original. Os demais módulos seguem no original até adotarem o `?w=` (`urlDoUpload(path, 320)`).
- **Notificação do celular "saía sozinha"** (relato do Pedro): o service worker, ao renovar a inscrição que o navegador rotaciona (`pushsubscriptionchange`), avisava `/api/push/subscribe` — **rota que nunca existiu**. A inscrição nova ficava só no navegador, o servidor seguia com a antiga, o serviço de push respondia 410 e a inscrição era apagada; para o usuário, "desativou sem eu pedir". Corrigido para `POST /api/push { action: 'subscribe', oldEndpoint }` com o cookie da sessão (o endpoint antigo some junto); `sw.js` v4. Dois reforços: **falha transitória não descarta mais o aparelho** (`MAX_FAILS` 5 → 30; só 404/410 continuam derrubando na hora) e o **Meu Perfil ressincroniza sozinho** quando o navegador tem inscrição que o servidor não conhece e o usuário já tinha ativado ali (memória por aparelho em `localStorage`).
### Alterado
- **Pedido do Pedro (print)**: a Julia apareceu com o selo "Saiu em 18/10" e os dias seguintes em cinza — e 18/10 é o dia em que o SGO **detectou** a saída na sincronização, não o dia em que ela de fato saiu. Mostrar a data afirmaria algo que ninguém confirmou. Volta a regra de sempre: colaborador inativo **não aparece** na grade da Escala, em nenhum mês. Os dias já marcados seguem gravados; a grade só deixa de mostrar a pessoa. `inactiveSince/inactiveReason` continuam gravados (Diagnóstico e Auditoria), mas a grade não os lê. Saem `apareceNaGrade`/`diaDepoisDaSaida`, `inactiveDay`/`diaAindaConta` e o selo; testes ajustados.
### Testes
- `uploads-derivadas.integration` (derivada webp 10× menor, largura certa, reuso, PDF sem derivada, gerar/remover) + `uploads-rota-derivadas.integration` (401, original × `?w=320`, cache, `w` inválido, `_derivadas` inacessível, 404). ⚠️ No teste, ler a derivada com `sharp(buffer)` e não `sharp(caminho)`: por caminho o libvips mantém o arquivo aberto e o `unlink` no Windows dá EBUSY.

## v1.171.0 — 2026-10-16 (RH: quem a unidade não devolveu é conferido na base inteira — a Escala respeita o status do RH)
### Alterado
- **Relato do Pedro (prints)**: a Julia (207119) foi desligada, o Diagnóstico do RH já a mostrava em "no SGO que o RH não devolveu", e a grade da Escala seguia com "T" o mês inteiro. Desde 29/09 (v1.132.2) a ausência na lista da unidade **nunca** inativa — foi uma resposta incompleta do RH que inativou 49 pessoas. A regra continua; o que entra é a **conferência na base inteira do RH** (`src/lib/rh/nao-devolvidos.ts` PURO + `conferirNaBaseGeral` em `sync.ts`): para cada ativo que a lista da unidade não devolveu, o sync procura a matrícula na lista geral e age só pelo que ela **diz** — **desligado lá → inativa na hora**; **ativo em outra razão social → transferência** (sai do vínculo desta unidade e entra na outra, se for do SGO); **ativo numa razão social desta unidade → a lista da unidade é que veio incompleta, nada muda**; **ausente em todo lugar → só conta**, e inativa depois de **3 dias distintos** ausente (`RODADAS_PARA_INATIVAR`; duas sincronizações no mesmo dia valem uma), com a **trava de 30%** da unidade por rodada (`travaDeSeguranca`: ninguém inativado + aviso aos Admins — é o freio para o cenário dos 49). Base geral que falha ou vem vazia: nenhum dia é contado, ninguém é tocado. Decisões do Pedro: 3 rodadas e 30%.
- **A grade da Escala mostra quem saiu só até o dia da saída**: `Collaborator.inactiveSince/inactiveReason` (gravados por todo caminho que inativa — lista da unidade, base geral, ausência confirmada, evento de desligamento do RH); a pessoa inativada no mês fica na grade com o selo "Saiu em dd/mm", os dias a partir da saída em cinza e fora dos totais (`inactiveDay`, `diaAindaConta`); nos meses seguintes não aparece. Inativação antiga, sem data, some como sempre sumiu.
- **Diagnóstico do RH**: o bloco "no SGO que o RH não devolveu" ganhou o que a base inteira diz de cada um (desligado · em outra razão social, qual · ativo nesta unidade · não está na base desde dd/mm, dia N de 3) e o texto velho "é o que o sync desligaria na próxima rodada" saiu.
- Auditoria: `RH_DEACTIVATED` (origem BASE_GERAL ou AUSENTE_CONFIRMADO), `RH_TRANSFER`, `RH_ABSENCE_CAP`; o `RH_SYNC_*` ganhou o resumo `baseGeral`. Migração ADITIVA de 5 colunas.
### Testes
- `rh-nao-devolvidos` (puro) + `rh-nao-devolvidos.integration` (desligado na base geral, transferência para a unidade B, contagem 1→1→3 dias com inativação, volta zera, base inválida não conta, lista incompleta com base geral completa não inativa, trava 3 de 4 × 1 de 4 passa, grade com `inactiveDay` e sem a pessoa no mês seguinte, Diagnóstico). Os 17 casos antigos do sync continuam verdes — a proteção dos 49 não mudou.

## v1.170.0 — 2026-10-15 (Meta por módulo + Escala de gerentes: folga própria só no futuro, exclusão com motivo, Hoje na rede e relatório da rede)
### Adicionado
- **Configuração da Meta → aba "Por módulo"**: todos os módulos do sistema, agrupados pelas áreas do menu, com o indicador que a meta mede em cada um e o campo de peso/desconto onde há indicador (as MESMAS chaves da aba Componentes — nenhuma segunda conta). Módulo sem indicador aparece com "Ainda sem indicador" e campo desligado: um peso gravado num módulo que ninguém mede não mudaria a nota de ninguém (`src/lib/metas/por-modulo.ts` PURO, `components/metas/meta-por-modulo-client.tsx`).
- **Indicador novo "Escala de gerentes — folgas do mês cadastradas"**: cada gerente/coordenador ativo da unidade SEM folga nem férias (ativa) no mês desconta X% da nota, **por gerente** (decisão do Pedro: 2 sem folga = 2 × X%). Padrão **5%** (`MANAGER_LEAVE_META_PENALTY`, ajustável, 0 desliga); entra em `getUnitMonthScore` depois do "fora do prazo" e no detalhamento como linha com os NOMES (`src/lib/metas/escala-gerentes.ts`).
- **Minha folga** (`/modulos/escala-gerentes/minha`, módulo `MANAGER_SCHEDULE_OWN`, padrão Gerente/Coordenador): o gerente lança a PRÓPRIA folga ou férias **só a partir de amanhã** — regra no servidor (`podeLancarPropria`, `src/lib/manager-schedule-regras.ts` PURO) e calendário já bloqueado antes disso; só apaga o que ele mesmo lançou e ainda não aconteceu; a Supervisão/Coordenação da unidade (+Admins) é avisada de cada lançamento e exclusão. Rota própria `/api/manager-schedule/propria` (a lib só grava para o próprio usuário).
- **Hoje na rede** (`/modulos/escala-gerentes/hoje`, módulo `MANAGER_SCHEDULE_TODAY`, padrão Coordenação + Admin/CEO): quem está de folga/férias HOJE por unidade, quem cobre, **unidades sem nenhum gerente** (vermelho, no topo), quem volta amanhã e as ausências dos próximos 7 dias. Escopo do usuário.
- **Relatório da rede (PDF)** (`/modulos/escala-gerentes/relatorio-rede`, módulo `MANAGER_SCHEDULE_NETWORK_REPORT`, só Admin/CEO — conferido também na lib): resumo executivo, cada unidade gerente a gerente (período, dias no mês, quem lançou e quando), **quem está sem folga cadastrada** em destaque e o bloco **Exclusões do mês com motivo**.
### Alterado
- **Apagar folga/férias exige MOTIVO (≥10 caracteres) — para todos, inclusive Supervisão** (decisão do Pedro), e virou **exclusão LÓGICA**: `ManagerLeave.deletedAt/deletedById/deleteReason` (migração aditiva); a linha some da grade, do Controle de gerentes, da Minha área e do alerta de 7 dias, mas fica para o relatório e a Auditoria. Segundo clique no mesmo "Apagar" não grava segundo motivo (`updateMany` com `deletedAt: null`).
- Escala de gerentes ganhou abas no cabeçalho (Escala · Minha folga · Hoje na rede · Relatório da rede), cada uma só para quem a matriz libera.
### Testes
- `manager-schedule-regras` (puro: futuro, só o dele, motivo, hoje na rede, dias dentro do mês, meta por módulo) + `manager-schedule-propria.integration` (exclusão lógica com motivo e auditoria, própria folga só a partir de amanhã, aviso à Supervisão, hoje na rede com unidade sem gerente no topo e excluída fora, relatório só Admin com exclusões, desconto de 2 × 5% na nota). Testes antigos de exclusão passaram a mandar motivo — a exigência é o pedido.

## v1.169.0 — 2026-10-15 (Pagamentos: "Pagamento Avulso" vira REEMBOLSO, com colaborador do RH, comprovante e planilha)
### Alterado
- **Pedido do Pedro**: o "Pagamento Avulso" era, na prática, **reembolso** ao funcionário — passagem paga do próprio bolso ou diferença de um pagamento calculado errado. A chave no banco (`MISC`) e a matriz de perfis **não mudaram**; mudou o nome em toda a tela (seletor, filtro de tipo, listas, notificações, consolidação, Configurações → Pagamentos "Motivos de reembolso", guia).
- **Folha do reembolso** (Pagamentos → Nova → Reembolso): **colaborador do RH obrigatório** (lista pesquisável da unidade, a mesma da Hora Extra — decisão do Pedro), motivo do catálogo (cada motivo define quem aprova, como antes), **data da despesa**, **descrição obrigatória** (é o descritivo da planilha) e **comprovante** foto/PDF opcional (`/api/payments/comprovante`; a lib só aceita caminho do volume da própria unidade). O nome gravado é o do cadastro (snapshot); o texto livre e o fornecedor saíram da folha, mas os registros antigos continuam legíveis. O aprovador corrige colaborador e data pela mesma lista; em registro antigo sem colaborador o nome digitado segue editável.
- **Aprovação, pagamento, status, valor e segregação: intocados.**
### Novo
- **Pagamentos → Reembolsos** (`/modulos/pagamentos/reembolsos`, módulo `PAYMENTS_REEMBOLSOS`, segue quem vê Pagamentos): período (hoje/semana/mês/personalizado), unidade e status na URL, totais (quantidade, total sem rejeitados, pendente, a pagar, pago, sem comprovante), lista com o descritivo e **por colaborador**. Botão **Baixar Excel** (`/api/payments/reembolsos/export`, mesmos filtros): aba "Reembolsos" com Unidade · Data da despesa · Data da solicitação · Colaborador · CPF · Motivo · Descrição · Valor · Status · Solicitado/Aprovado/Pago por e em · Comprovante · Motivo da rejeição, e aba "Por colaborador". Só consulta: exportar não aprova nem marca pago. Escopo por unidade no servidor (unidade fora do alcance na URL devolve vazio).
- Seed de desenvolvimento cria os motivos "Passagem / transporte", "Diferença de pagamento (cálculo)" e "Outra despesa". Testes: `reembolsos.integration` (6) + os de Pagamentos adaptados ao colaborador obrigatório.

---

## v1.168.0 — 2026-10-14 (Integração SGO → GBF-RH: envio automático por fila + documentação da entrada)
### Novo
- **Fila de saída SGO → RH** (`rh_eventos_saida`, `src/lib/rh/saida/`): atestados (criar/cancelar), desligamentos **aprovados pelo supervisor** e demandas ao RH vão para o GBF-RH sozinhos — `POST /api/integracoes/sgo/atestados | desligamentos | demandas`, `Authorization: Bearer RH_WEBHOOK_TOKEN`, base `RH_API_URL` (fallback `RH_API_BASE_URL`), 20 s de teto. Cada evento tem `sgoEventId` fixo (UUID único): reenviar nunca duplica no RH (`{"status":"duplicado"}` conta como enviado). Despachante a cada minuto no scheduler; espera crescente 1→480 min até 10 tentativas; 400/422/409 = erro de dados sem nova tentativa; 401 = PARADO + aviso crítico aos Admins; 404/5xx/rede = adiar. Sem token: nada sai e nada se perde (pendentes saem sozinhos quando o token entrar). Reinício devolve ENVIANDO/PARADO à fila. CPF mascarado em erro/resposta; anexo lido do volume na hora e nunca gravado; token nunca logado.
- **Tela do Admin** Configurações → Integrações → **Envios ao RH** (`CONFIG_RH_SAIDA`): contadores, filtros (com problema / pendentes / enviados / todos), resposta do RH, **Reenviar** (remonta do cadastro atual) e **Processar fila agora**. Cartão-resumo na central de Integrações.
- **Desligamento no contrato do RH**: tipo (sem justa causa / justa causa / pedido de demissão / acordo 484-A / término de experiência), modalidade do aviso (2h, 7 dias, indenizado, não cumprido — omitida em justa causa e término), motivo em lista, data, carta em PDF (obrigatória no pedido de demissão, rota `/api/terminations/carta`). Envio **só após a aprovação**; **quem pediu não aprova o próprio pedido**; andamento (processo, prazo legal, situação) consultado de hora em hora e mostrado ao gerente. Pedido anterior à integração fica marcado e não é enviado. Coluna legada `noticeType` virou opcional.
- **Demandas ao RH** (`/modulos/pessoas/demandas-rh`, módulo `RH_DEMANDS` para gerente/coordenador/supervisor): tipo, resumo, descrição, colaborador e data opcionais, prioridade; número, prazo-alvo e situação do RH na lista.
- **Docs**: `docs/integracao-rh-entrada.md` (endpoints `/api/integracoes/rh/*`, autenticação por `RH_INBOUND_TOKEN`, exemplos, o que já chega hoje, valores de `type` do atestado) e `docs/integracao-rh-saida.md` (variáveis, regras, teste de ponta a ponta).
### Corrigido
- Catálogo da API v1: a descrição de `atestados` dizia `DAYS | HOURS | COMPANION`; o valor real é `FULL_DAY`. Só o texto — nenhum dado nem endpoint da API v1 mudou.
### Preparado (sem botão)
- Ações `atualizar` e `retorno` do atestado já têm payload e fila; faltam só o gatilho (o SGO ainda não edita atestado).

---

## v1.167.1 — 2026-10-14 (Desperdícios: o gerente lança NO DIA; dia anterior só o Administrador)
### Alterado
- **Pedido do Pedro**: o seletor "Dia do lançamento" em Desperdícios (Restaurante **e** Salgados) deixou de aparecer para o gerente. Ele lança sempre o dia operacional de hoje; **só o Administrador** vê o seletor e lança/corrige dias anteriores.
  - **A regra mora no servidor** (`src/lib/waste/dia-anterior.ts`, usada por `saveWasteEntry` e `saveSnackDay`): qualquer perfil que não seja ADMIN mandando um dia diferente de hoje recebe `DATA_SO_ADMIN` (403, "Só o Administrador pode lançar ou corrigir um dia anterior. O desperdício deve ser lançado no dia."). Esconder o seletor não é porta — um `?date=` montado à mão cai na mesma recusa, e a página também ignora o `?date=` para quem não é Admin.
  - Saiu a janela antiga de **7 dias** para os demais perfis no Restaurante (era o que permitia o lançamento retroativo do print). Para o Admin nada mudou: qualquer dia passado no Restaurante, 30 dias nos Salgados; futuro continua recusado para todos.
  - Guia de Treinamento da Plataforma atualizado nas duas entradas de Desperdícios. 4 testes novos (gerente ontem/30 dias → recusa; gerente hoje com e sem data → ok; Admin ontem/30 dias → ok; Salgados idem); os testes antigos que lançavam "ontem" como gerente passaram a usar o dia operacional de hoje.
### Corrigido (desenvolvimento)
- **Seed preserva as seis categorias fixas de desperdício** (era o PR #141, que ficou parado em conflito e nunca rodou o CI). O `prisma/seed.ts` fazia `wasteCategory.deleteMany({})` e recriava 4 categorias de demonstração, apagando as fixas da migração `20260914180000_desperdicio_tipos_fixos` — depois de `prisma migrate reset` a folha ficava sem os tipos da rede e `tests/desperdicio-consolidado` falhava no `beforeAll`. Agora apaga só o que não é fixo e garante as seis por upsert pelo `code` (REF_* inativas); o histórico de demonstração vai para os quatro tipos ativos. Só ambiente de desenvolvimento.

## v1.167.0 — 2026-10-13 (API Global: endpoints de dados para o SGO Geral)
### Novo
- **A API Global passou a entregar dados.** Tudo sob `/api/v1`, só GET, com a mesma autenticação por `X-API-Key` (401 em JSON sem chave): **catálogo** `GET /api/v1` (sistema, parâmetros e a lista de tudo que a API expõe), **estrutura** `GET /api/v1/estrutura` (a árvore do menu, montada do mesmo registro que desenha a navegação) e, para **cada tela do sistema**, `GET /api/v1/<entidade>?from=&to=&page=&limit=` (lista paginada, limite padrão 100 e teto 500, com o total) e `GET /api/v1/<entidade>/resumo?from=&to=` (totais agregados no banco — COUNT/SUM/GROUP BY —, quebras por status/tipo/unidade/mês, **cobertura** com a menor e a maior data existentes e o total sem filtro, e **fonte** com a tabela, o campo do período e os status existentes). 99 entidades.
- **Endpoints computados**, que leem a mesma função da tela: `metas` (ranking e componentes do mês), `uso` (painel de uso por unidade) e `rh-diagnostico` (consulta a API do RH ao vivo).
- Histórico completo (sem filtro por "ativo"), colunas escolhidas uma a uma: nenhum endpoint devolve senha, hash, token, chave, CPF, chave PIX, CID, metadados de auditoria ou payload do RH.

## v1.166.1 — 2026-10-13 (RH: "Em desligamento" trabalha até ser desligado)
### Ajustado
- O status **"Em desligamento"** do RH passa a contar como **trabalhando** (decisão do Pedro: "conta como trabalhando até o funcionário ser desligado"). Antes caía em "Ativo, status novo" no Diagnóstico do RH; agora é "Ativo no SGO". Quando o RH trocar para "Desligado", a pessoa sai do SGO como sempre.

## v1.166.0 — 2026-10-13 (RH: mais de uma razão social por unidade + status Afastado e Aposentado)
### Novo
- **Mais de uma razão social do RH por unidade.** Caso Nova União: a churrascaria tem gente cadastrada no RH em "COMERCIAL LINS & GUEDES LTDA (NOVA UNIÃO)" e em "COMERCIAL BEIJA FLOR NOVA UNIÃO LTDA" — as 3 pessoas da segunda (Ana Lúcia, Luciana e Verônica, admitidas em agosto) nunca entravam. Em Configurações → Unidades, cada unidade ganhou "Outras razões sociais do RH desta unidade". A ligação tem **critério obrigatório**, conferido contra o RH no servidor: **CNPJ** exato (de UMA razão social) ou **nome idêntico** ao do RH. Nada de nome parecido; CNPJ que aparece em duas empresas é recusado e a tela pede o nome. Uma razão social pertence a uma unidade só. A sincronização lê todas antes de gravar e, se qualquer uma falhar, não grava nada.
- **Conferência das unidades com o RH** (Configurações → Unidades): para cada unidade do SGO, se o "Nome no RH" existe idêntico, quantas pessoas traz, e se o **CNPJ cadastrado na unidade** tem outra razão social que ela ainda não lê — com botão "Ligar". As demais empresas do grupo (postos, transportadora, consultoria) não aparecem.
- **Status do RH**: **Afastado** passa a ser reconhecido — a pessoa continua no SGO, mas a sincronização abre um período de afastamento e a Escala mostra **AF** (não conta como trabalhando) enquanto o RH mantiver o status. **Aposentado** conta como trabalhando normal. O Diagnóstico do RH ganhou "Afastado (RH)".

## v1.165.0 — 2026-10-09 (Higiene: formulário do QR com o visual do mockup)
### Melhorado
- **Página do QR do banheiro** redesenhada como o mockup do Pedro: cabeçalho em bordô com o beija-flor do sistema e o selo "Sua solicitação vai direto para a nossa equipe", passos numerados — **1. Qual banheiro?** (cartões com pictograma feminino/masculino/PCD, escolhido pelo nome cadastrado), **2. O que está acontecendo?** (cartões com ícone, um ou mais), **3. Observações (opcional, 0/200)** — aviso "Um toque já avisa a equipe. Não precisa se identificar." e o botão **Enviar Solicitação**. Tela de obrigado e estrelas no mesmo visual.
- Novo motivo **"Necessita de manutenção"** ao lado dos de sempre.
- A lógica não mudou: cada motivo marcado vira o mesmo aviso de antes (janela de 5 min contra repetição, alerta ao gerente e coordenador); o QR de um banheiro continua pulando a escolha; "Outro problema" continua exigindo o texto; a avaliação continua depois do envio e opcional.

## v1.164.0 — 2026-10-08 (Metas: aba "Uso do SGO" — relatório executivo para a bonificação)
### Novo
- **Uso do SGO** (aba ao lado de Metas, para Admin/CEO/Supervisão): quem usa o sistema, **rede unidade por unidade e usuário por usuário**, no mês escolhido. Cartões (uso médio da rede, usuários ativos × sem nenhuma ação, ações no sistema e acessos, tarefas no prazo), rosca de unidades por faixa de uso, **Destaques do mês** (unidade que mais usa, que menos usa, que mais deixa de fazer, que mais erra o prazo, usuário que mais usa, quem não fez nada), tabela por unidade (uso, checklists, desperdício, comandas, no prazo / fora / não feitas, % de falhas, ações, usuários ativos/vinculados, meta) e tabela por usuário (perfil, unidades, acessos, ações, módulos mais usados, tarefas concluídas, fora do prazo, último acesso).
- **Excel** (RESUMO · UNIDADES · USUÁRIOS) e **PDF** pela impressão, com a mesma leitura da tela.
- Só leitura: o uso por unidade é o painel do supervisor (checklists, desperdício, comandas), as tarefas vêm das instâncias do mês por quem concluiu e as ações da Auditoria (sem login). Nenhuma tabela nova, nenhuma regra de meta tocada. Gerentes, coordenadores e supervisores das unidades do alcance são os medidos.

## v1.163.0 — 2026-10-08 (Metas: gráficos de rosca)
### Novo
- **Metas e Performance** ganhou gráficos de rosca sem mudar a conta da meta: **Meta da unidade** (o % oficial no tom do semáforo, com a posição no ranking e os pontos de peso conquistados), **Unidades por faixa** (quantas estão na meta, em atenção ou críticas, com média e mediana da rede, melhor e menor), **Tarefas do mês** (realizadas × não realizadas) e **Composição da meta** — cada componente é uma fatia do tamanho do seu peso, pintada pelo resultado, com a tabela de pontos ganhos e perdidos e "onde mais perdeu pontos".
- O ranking ganhou barra colorida por faixa em cada unidade e abre a unidade ao tocar; a selecionada fica destacada.

## v1.162.3 — 2026-10-08 (Avaliar pelo Perfil 360 abre a pessoa certa)
### Corrigido
- O botão **Avaliar** do Perfil 360 passou a abrir a Avaliação do colaborador já no cartão daquela pessoa — expandido, destacado e com a página rolada até ele — em vez de cair na lista geral. A lista abre em "Todos" nesse caso, para a pessoa já avaliada no mês não ficar escondida.

## v1.162.2 — 2026-10-08 (Perfil 360: cabeçalhos em bordô e linhas em tom claro)
### Alterado
- No **Perfil 360**, cada grupo de indicadores e cada painel (Férias, Avaliações, Hora extra, Histórico) ganhou cabeçalho sólido em bordô com texto branco, e as linhas passaram a cartões em tom claro da mesma cor — nas cores que o SGO já usa, nos temas claro e escuro. As avaliações mensais ganharam barras por mês ao lado da nota atual.

## v1.162.1 — 2026-10-08 (Perfil 360: layout reorganizado)
### Alterado
- **Perfil 360 do colaborador** ganhou organização nova, sem mudar dado, cálculo ou permissão: cabeçalho com nome, situação, função, unidade, matrícula, CPF e admissão em destaque; ações principais (Avaliar, Escala) em botões e as demais no menu "Mais ações"; indicadores agrupados em quatro painéis de altura igual — Dados profissionais, Jornada, Desempenho e RH e benefícios — em vez de cartões soltos que ficavam estreitos; férias, avaliações e hora extra reorganizadas abaixo; histórico no fim. Funciona em computador, tablet e celular, nos temas claro e escuro.

## v1.162.0 — 2026-10-08 (Avaliação: plano de desenvolvimento, revisão e painel)
### Novo
- **Plano de desenvolvimento individual** no cartão do colaborador: critério a melhorar, ação ou treinamento, responsável (avisado), prazo e situação Pendente / Em andamento / Concluído; prazo passado sem concluir aparece como **Vencido**. Na avaliação seguinte o SGO mostra a **evolução** da nota do critério (evoluiu, sem mudança, piorou).
- **Solicitar revisão** (Supervisão): pede ao avaliador que reveja uma avaliação, com motivo; o avaliador é avisado, vê o motivo no cartão e encerra a revisão ao salvar de novo. Rastreável na Auditoria.
- **Aba Painel** em Pessoas → Avaliação do colaborador: avaliações e cobertura, média geral, classificação, evolução mensal, por unidade, por função, colaboradores abaixo do esperado (última nota < 2,50), critérios com maior dificuldade e planos de desenvolvimento. Filtros por período (meses), unidade, função e colaborador. **Excel** (7 abas) e **PDF** com o mesmo recorte.

## v1.161.0 — 2026-10-08 (Avaliação do colaborador por FUNÇÃO)
### Novo
- **Avaliação por função**: cada cargo do RH aponta para um modelo com 8 critérios — 4 gerais (40%: pontualidade e assiduidade, disciplina, trabalho em equipe, organização/higiene/apresentação) e 4 específicos da função (60%). A nota final é a média ponderada (1,00 a 5,00), calculada na hora, com a classificação Excelente / Bom / Regular / Necessita melhorar.
- **N/A com justificativa** para critério que não se aplica (o peso é redistribuído) e **justificativa obrigatória** nas notas 1 e 2.
- **10 modelos iniciais** (Cozinheiro, Churrasqueiro, Auxiliar de cozinha, Salgadeiro, Pizzaiolo, Garçom/Atendente, Operador de caixa, Estoquista, Auxiliar de limpeza, Gerente/Encarregado) já vinculados aos apelidos de cargo mais comuns. Nova tela **Configurações → Avaliação por função**: criar e editar modelos, vincular cargos, lista de **funções sem modelo** (ninguém recebe modelo por adivinhação); mudar critério ou peso cria uma **versão** nova e as avaliações antigas não são recalculadas.
- **Quem avalia quem**: gerente e coordenador avaliam a equipe da unidade; Gerente/Encarregado é avaliado pela Supervisão; ninguém avalia a si próprio (reconhecido pelo CPF do Meu Perfil).
- Aba **Apoio do mês** no colaborador: escala realizada, setor do mapa, treinamentos, checklists preenchidos e observações — só para apoiar a leitura, nada desconta nota; atestado não entra.
- Busca por nome ou função na lista; crachás Férias / Sem modelo / Gerencial; histórico mostra nota, classificação e modelo.
### Alterado
- As avaliações feitas no formato anterior (4 critérios) continuam no histórico e no Perfil 360 com a média de sempre; reavaliar o mês pelo modelo substitui a nota.

## v1.160.2 — 2026-10-08 (Higiene e Coleta de óleo, cada uma na sua tela)
### Alterado
- **Higiene dos banheiros** e **Coleta de óleo** deixaram de dividir a faixa "Rotinas da unidade" no topo da tela. Cada uma é uma tela própria: Higiene segue em Tarefas → Checklists e Coleta de óleo em Operação → Rotinas da unidade, no menu de cima. Os endereços e os avisos antigos continuam funcionando.

## v1.160.1 — 2026-10-07 (Planilha de pagamento no padrão do Financeiro)
### Alterado
- O **Excel da Visão financeira** passou a ter duas abas principais: **CONSOLIDADO** (um bloco por segunda-feira de pagamento, uma linha por unidade e colaborador: Unidade · Data do pagamento · Colaborador · CPF · Chave PIX · Lançamentos · Total · Motivo, com subtotal por segunda; hora extra em bloco próprio por competência) e **ANALÍTICO** (cada solicitação, nas mesmas colunas, mais Pagar em, Status, Pago em, V.T., quem solicitou e quando). A aba "Por unidade" continua. Saíram as abas "Por segunda (freelancer)" e "Por colaborador", que ficaram genéricas.
- O **Motivo** do consolidado traz os dias do serviço e os motivos das solicitações ("Freelancer · dias 29/09, 02/10 · Cobertura: Cozinha").
- O **Fechamento (PIX) semanal** (CSV) ganhou a mesma ordem de colunas: Unidade · Data · Colaborador · CPF · Chave PIX · Lançamentos · Total · Motivo.
- Nenhuma regra muda: é a mesma leitura, só organizada do jeito que o pagamento é feito.

## v1.160.0 — 2026-10-07 (Pagamentos de Freelancers: a segunda-feira do pagamento)
### Adicionado
- Na **Visão financeira** (Pagamentos de Freelancers), cada lançamento de freelancer mostra **"Pagar em"**: a segunda-feira seguinte à semana (segunda a domingo) do serviço — a regra da operação. Hora extra mostra "cartão" (vai pela competência).
- Quadro **"Freelancers: quando pagar"**: uma linha por segunda-feira, com a semana que ela paga, solicitações, freelancers, o que já foi pago, o que está aprovado a pagar e o que ainda espera aprovação. Segunda já passada com valor a pagar fica destacada como atrasada.
- Ao lado do status **Pago**, o dia em que a aba Pagar marcou o pagamento ("em dd/mm") — antes parecia o mesmo dia do lançamento.
- O **Excel** ganhou as colunas "Pagar em (segunda)" e "Pago em" nos lançamentos e a aba "Por segunda (freelancer)"; o **PDF** ganhou a coluna e o quadro.
### Observação
- Nada muda na regra de aprovar, pagar ou calcular valores: é só a leitura, para quem paga não se confundir.

## v1.159.3 — 2026-10-07 (Ajustes manuais de férias: botão Reverter)
### Adicionado
- Na aba **Ajustes manuais** do Controle de Férias, cada período com dias informados à mão ganhou o botão **Reverter** (com confirmação): tira o ajuste e o período volta ao que o SGO calcula sozinho. É o mesmo efeito de salvar 0, que existia mas não era visível. A admissão corrigida já tinha "Usar a do RH".

## v1.159.2 — 2026-10-07 (Períodos de férias: venda de dias também ao EDITAR)
### Corrigido
- A janela **Editar férias** (a que ajusta o período aberto pelo RH para "01/10 a 20/10") não tinha onde informar os dias vendidos — só o lançamento novo tinha. Agora ela também tem **Dias vendidos (abono)** e **Do período aquisitivo**.
### Alterado
- **A aba "Abono (venda de dias)" saiu**: era duplicada. As vendas registradas aparecem no fim da aba "Períodos de férias", com exclusão; o endereço antigo cai lá.
- **Sem o teto de 10 dias (1/3)** na venda: decisão do Pedro, o colaborador pode vender mais. O limite passa a ser o saldo do período aquisitivo.

## v1.159.1 — 2026-10-07 (Períodos de férias: venda de dias no mesmo lançamento)
### Alterado
- Na aba **Períodos de férias**, o lançamento ganhou **"Dias vendidos (abono)"** e **"Do período aquisitivo"** (já vem escolhido o mais antigo com saldo): "saiu de 01/10 a 20/10 e vendeu os outros 10" é um passo só. A venda é o mesmo abono da aba Abono (até 1/3 do direito, dentro do saldo, uma por período). Se a venda for recusada, as férias ficam lançadas e a tela diz o motivo.

## v1.159.0 — 2026-10-07 (Controle de Férias: lançar o período de férias à mão)
### Adicionado
- **Aba "Períodos de férias"** no Controle de Férias: escolha o colaborador, o início e o fim ("01/10 a 20/10") e lance. A API do RH só diz que a pessoa ESTÁ de férias, sem as datas — agora a unidade informa o período real.
- O período lançado **entra na Escala como FE só nesses dias** (o resto do mês segue o padrão da pessoa), conta como gozado no período aquisitivo e aparece como "Em gozo"/"Programada" na Situação. Dias vendidos continuam na aba Abono: 20 gozados + 10 vendidos = período quitado.
- Lista dos períodos dos últimos 12 meses e futuros, com a origem (Aberto pelo RH · Lançado aqui · Solicitada ao RH), editar e excluir. Clicar em "Em gozo" na Situação abre a aba já no colaborador.
### Como convive com o RH
- O período que a sincronização abriu (a partir do dia em que viu "Férias") é **substituído** pelo lançado. Enquanto o lançado cobrir o dia de hoje, o sync não abre outro.
- Editar um período aberto pelo RH **fixa o fim**: o sync deixa de esticá-lo. Se o RH continuar dizendo "Férias" depois do fim lançado, o sync abre um período novo a partir daquele dia, visível na lista — peça ao RH para atualizar o status.
- Férias solicitada ao RH que cruza o lançado vira confirmada com as datas lançadas. Cruzar outro período lançado aqui é recusado, dizendo qual.
## v1.158.1 — 2026-10-07 (SGO aberto "de ontem" caía em 0.0.0.0 + telas da rede mais rápidas)
### Corrigido
- **"Safari não pode abrir a página / porta de rede restrita", endereço 0.0.0.0** ao reabrir o SGO deixado aberto no dia anterior (celular e computador). A sessão de acesso dura 8 horas; ao renová-la pela navegação, o servidor mandava o navegador para `https://0.0.0.0:3100` em vez do endereço do site — por isso "fechar e abrir de novo" funcionava: a sessão nova já tinha sido gravada. Agora o redirecionamento é relativo e não depende do endereço interno do servidor.
### Alterado
- **Dashboard (Admin/CEO/Supervisor), ranking de Metas e painel da Supervisão** calculavam a nota do mês de cada unidade uma de cada vez. Com 15 unidades, eram centenas de consultas em fila a cada abertura. Passam a calcular 4 unidades por vez; a conta e a ordem são as mesmas.
### Verificado
- As 105 telas do sistema foram abertas com o administrador de teste: nenhuma com erro.

## v1.158.0 — 2026-10-07 (Avisos ao vivo no topo da tela, como num app de mensagens)
### Adicionado
- **Aviso no topo da tela** para TODO aviso novo, com o SGO aberto, no computador e no celular: aparece sem interromper nem trocar de página, sai sozinho em alguns segundos, tem botão de fechar e, ao tocar, abre direto o conteúdo e marca como lido. O número do sino acompanha na hora.
- **Níveis**: Normal (aviso), Importante (aviso + vibração curta no celular — hoje, comunicados de prioridade Importante) e Crítico (cartão maior em destaque). Nenhuma regra de módulo mudou: crítico é o mesmo "crítico" de sempre.
- **Higiene dos banheiros**: o aviso fica em destaque (borda e ícone bordô com um brilho que pulsa três vezes) até alguém tocar, e toca um som próprio — três notas subindo, duas vezes. Chama atenção sem parecer alarme.
### Alterado
- **Som só na Higiene**, por enquanto (decisão do Pedro). Os demais avisos aparecem sem som do SGO; a notificação do sistema no celular continua com o som padrão do aparelho.
- **Sem alerta em dobro**: com o SGO aberto e visível, o push não mostra a notificação do sistema — quem avisa é a página. Minimizado, em outra aba ou com a tela bloqueada, segue a notificação do sistema como sempre. No iPhone/Safari a notificação do sistema sai sempre (exigência do aparelho) e a página mostra o aviso sem tocar de novo.
- O aviso exclusivo da Higiene (v1.156.0) virou um caso do aviso geral.

## v1.157.0 — 2026-10-07 (Dias de funcionamento da unidade + calendário que abria atrás da janela)
### Adicionado
- **Dias de funcionamento da unidade** (Configurações → Unidades → editar): marque os dias em que a unidade abre. Nos dias desmarcados o SGO **não gera checklist**, então nada vira "não realizado" nem pesa na meta. Padrão: todos os dias (nenhuma unidade muda sozinha). Unidade que não abre todo dia ganha o selo com os dias na lista (ex.: "Seg a Sex").
- **Remover os "não realizados" já gerados** em dias fechados: o painel conta quantos existem e o Admin remove com um toque. Só sai o que ninguém tocou — concluídos, itens respondidos e fotos ficam. Fica registrado na Auditoria.
### Corrigido
- **Campos de data dentro das janelas** (ex.: Emissão e Vencimento do boleto em "Nova nota") pareciam não abrir: o calendário abria ATRÁS da janela. Agora fica por cima de qualquer janela. Os avisos no canto da tela tinham o mesmo problema e também foram corrigidos.

## v1.156.0 — 2026-10-05 (Higiene dos banheiros: QR por banheiro e alerta com toque próprio no celular do gerente)
### Alterado
- **Página do QR (cliente)**: um toque já avisa — botões grandes **Precisa de limpeza · Falta papel · Falta sabonete · Lixo cheio** (+ "Outro problema" com texto). O QR de cada banheiro já abre com ele escolhido; o QR geral da unidade pergunta o banheiro antes. A avaliação por estrelas ficou DEPOIS do envio, opcional.
- **Alerta do gerente**: o aviso vai para o **gerente e o coordenador da unidade**, como **crítico** (passa por cima da preferência de notificações e fica na tela até ser tocado), com **vibração longa e diferente** das demais no celular. Com o SGO aberto (inclusive em aba de fundo no computador), aparece uma faixa vermelha com **som próprio** e botão "Ver".
- O mesmo aviso (mesmo banheiro e motivo) repetido em até 5 minutos **não toca de novo**.
### Adicionado
- **Cartazes para imprimir com QR** (Higiene dos banheiros → "Imprimir cartazes com QR"): um por banheiro + um geral da unidade, cada QR vinculado à sua unidade. O QR é gerado no próprio SGO.
### Corrigido
- "Horário de pico" era calculado no fuso do servidor (UTC, 3h adiantado); agora é o horário de Brasília.
### Observação
- O **som** do aviso com a tela bloqueada é o padrão de notificação do celular — o navegador não permite som personalizado em notificação Web. O que é próprio no celular é a **vibração** (Android) e a notificação que fica fixa; o **som próprio** toca com o SGO aberto. Para o celular apitar bloqueado, o gerente precisa ativar as notificações em Meu Perfil (no iPhone, com o SGO instalado na tela inicial).

## v1.155.1 — 2026-10-05 (Visita operacional: itens direcionados pelos dados do SGO)
### Alterado
- Na seção **"B · Direcionadas pelos dados do SGO"** as respostas passam a ser **✓ Verificado**, **⚠ Requer ação** e **— Não se aplica** (antes: Conforme / Não conforme / N/A).
  - **Verificado**: o supervisor confirmou o dado do SGO (ex.: "6 checklists não realizados nos últimos 7 dias"). Só registra — nada é gerado, porque costuma ser fato passado.
  - **Requer ação**: há uma situação ATUAL a tratar. Observação obrigatória; gravidade, foto, ação e "Gerar ocorrência" seguem como antes.
  - **Não se aplica**: o dado não corresponde à unidade. Justificativa obrigatória.
- Esses itens **não entram na aderência operacional** nem nos principais desvios (validam um dado, não medem conformidade). O resultado e o Excel ganham o bloco "Dados do SGO conferidos no local".
### Preservado
- Itens primordiais e complementares, checklists tradicionais e as demais regras: sem mudança. Sem migração (mesmo campo de resposta, outro significado só na seção B).

## v1.155.0 — 2026-10-05 (Rotina do Supervisor: Acompanhamento Operacional)
### Adicionado
- **Aba "Acompanhamento operacional"** na Rotina do Supervisor (as abas Painel de uso e Visitas & Feedbacks continuam iguais). Separa **aderência ao sistema** (o que foi registrado) de **aderência operacional** (o que a visita conferiu no local). As metas não mudam.
- **Resumo pré-visita**: ao iniciar a visita, o SGO lê os dados da unidade e monta os pontos de atenção — desperdício sem lançamento, checklists não realizados ou com item que falha sempre, ocorrências críticas ou antigas, validade vencida/próxima, comandas sem conferência ou com divergência, treinamentos atrasados, retirada do cofre, equipe sem escala e ausências, ações anteriores vencidas ou a validar. **Cada alerta vem de dado real e mostra a fonte**; o que o módulo não tem não vira alerta nem zero.
- **Roteiro dinâmico A/B/C**: B = itens direcionados pelos alertas; A = primordiais; C = complementares (recolhidos). Aplicável pelo **tipo da unidade** (Restaurante, Lanchonete, CD, Fábrica; pizzaria como adicional).
- **Visita no celular**: Conforme / Não conforme / N/A em botões grandes, **amostragem** (conferidos × conformes), **temperatura** (faixa configurável pelo Admin; sem faixa, o supervisor marca), e na não conformidade abrem gravidade, observação, **foto pela câmera**, **ação com responsável e prazo** e **gerar ocorrência** (manutenção/estrutura). Cada resposta salva na hora; dá para continuar a visita depois.
- **Resultado da visita** (tela, PDF pela impressão e Excel): aderência, conformes, não conformes, N/A, críticos, reincidências, principais desvios, pendências anteriores e plano de ação.
- **Plano de ação da visita** (lista própria — decisão do Pedro) e tela **"Plano de ação"** para a unidade informar "Em andamento" ou "Resolvido"; **só a validação presencial do supervisor** na visita seguinte resolve. "Vencido" é calculado pelo prazo.
- **Indicadores da rede** (aderência média vs mês anterior, visitas, unidades sem visita, não conformidades, críticas, ações vencidas, reincidências, taxa de resolução, principais desvios) e **visão da unidade** (uso × aderência por 6 meses, pendências e visitas).
- **Configurações**: catálogo de itens da visita (Checklists → Checklists de supervisor), semeado com o roteiro padrão; **tipo de operação** em Unidades.
### Preservado
- Agendar, concluir e cancelar visita simples, checklists de visita antigos, recorrência e o resumo semanal: iguais. Visita operacional em andamento não pode ser concluída pelo botão da visita simples.
- Nada de checklist, estoque, desperdício, escala ou cofre é alterado pela conferência; o cofre só é observado.
### Banco
- Migração aditiva: `units.operationType`, colunas novas em `supervisor_visits` (`kind`, `startedAt`, `preVisitSnapshot`, `summary`) e tabelas `visit_audit_items`, `visit_audit_responses`, `visit_actions`.

## v1.154.0 — 2026-10-05 (Férias preenchidas à mão + menu que diz onde está a pendência)
### Adicionado
- **Controle de Férias → aba "Ajustes manuais"**: para o que vem errado do RH ou é de antes do SGO.
  - **Corrigir a admissão** (Supervisão/Admin/CEO, com motivo). A admissão do RH continua gravada e visível; o sync não sobrescreve a corrigida; "Usar a do RH" desfaz.
  - **Dias já gozados fora do SGO** por período aquisitivo (com observação). Abatem o saldo; um período "anterior ao SGO" com dias informados passa a ser cobrado normalmente. Salvar 0 remove.
  - Registro (venda ou dias informados) que fica sem período depois de mudar a admissão é **apontado** na tela, não some calado.
- Perfil 360: botão "Corrigir férias" e a admissão mostra "(corrigida à mão; RH: …)".
### Corrigido
- **Menu**: o selo da área (ex.: "Operação 3") não dizia ONDE estava a pendência. Agora o **item** no painel mostra o número e, ao passar o mouse, o que ele conta (ex.: "3 ocorrências críticas em aberto"); vale também no menu do celular.
- **Menu**: nomes longos ("Despesas (retiradas do cofre)", "Ticket Médio (unidades participantes)", "Pagamentos (freelancers e avulsos)") invadiam a coluna vizinha ou eram cortados. Agora quebram linha dentro da própria coluna; colunas de 240px e o painel nunca sai da tela.
### Banco
- Migração aditiva: colunas `hireDateManual*` em `collaborators` e tabela `vacation_period_adjusts`.

## v1.153.0 — 2026-10-05 (Perfil 360 do colaborador, Controle de Férias por período aquisitivo e venda de dias)
### Adicionado
- **Perfil 360** (Pessoas → Colaboradores → ícone de olho, "Ver perfil"): tudo sobre o colaborador em uma tela — tempo de empresa, função e unidade (do RH), situação das férias, hora extra dos últimos 12 meses (horas, valor, lançamentos), mobilidade e comissão, última avaliação e média, atestados, treinamentos, escala vigente, tabela dos períodos aquisitivos e um histórico com busca. **Só leitura**: cada número vem do módulo de origem, e cada bloco só aparece se o perfil de quem abre pode ver aquele módulo. CPF completo só para Admin/CEO/Supervisão/Financeiro.
- **Controle de Férias** (Pessoas → Ferramentas): período aquisitivo de cada colaborador ativo calculado pela **admissão do RH** (CLT: 12 meses para adquirir, 12 para conceder) — vencidas, a vencer em 30/60/90 dias, em gozo, programadas, sem admissão; tabela por unidade.
- **Abono pecuniário (venda de dias)**: aba no Controle de Férias para registrar a venda de até **10 dias** (1/3) de um período — ex.: tirou 20 e vendeu 10. Os dias vendidos abatem o saldo junto com o gozo; um registro por período; auditado.
### Observações
- A API do RH que o SGO lê entrega a admissão, não os períodos. Os eventos "período aquisitivo" que o RH envia pelo webhook continuam gravados e aparecem no perfil para conferência; quando o formato for documentado, passam a ser a fonte.
- Períodos que venceram antes de o SGO registrar férias (12/06/2026) não são julgados ("Anterior ao SGO"), para não acusar como vencidas férias gozadas antes do sistema.
- Migração aditiva: tabela `vacation_abonos`. Nenhuma regra existente mudou.

## v1.152.0 — 2026-10-05 (Desperdícios: fotos que abrem, Conferência e Performance no painel)
### Corrigido
- **As fotos do desperdício não abriam.** A tela montava o endereço `/api/uploads/…`, rota que não existe (404); os arquivos são servidos em `/uploads/…`. Valia para a foto do recipiente dos Salgados e para as fotos por procedimento do Restaurante. O endereço agora sai de uma função só (`urlDoUpload`), com teste.
### Adicionado
- **Painel de desperdício com três abas**: **Resumo** (o de sempre), **Conferência** e **Performance**, para Restaurante (kg) e Salgados (un.), por mês e com filtro de unidade.
- **Conferência**: indicadores (lançamentos × esperados, dias sem lançamento, com foto, sem foto, lançados depois do dia), **mapa unidade × dia** (com foto / sem foto / sem peso / não lançou; tocar leva ao lançamento) e a lista de cada lançamento com itens, total, quem registrou e quando, observação e as **fotos em miniatura** que ampliam num modal com Anterior/Próximo e "abrir em nova aba". Filtros "sem foto" e "lançados depois".
- **Performance**: veredito Aumentou/Diminuiu/Estável vs o mês anterior pela **média por dia lançado** (lançar menos dias não é desperdiçar menos), gráfico por dia com a média do mês anterior tracejada, tendência de 6 meses, unidades que aumentaram e diminuíram, comparativo por unidade com minitendência, por tipo (e por motivo nos Salgados), por turno (Restaurante) e por dia da semana.
- **Foto do Restaurante opcional, com chave para cobrar depois**: Configurações → Desperdícios → "Exigir foto no desperdício do Restaurante" (desligada). Ligada, cada procedimento com peso precisa da sua foto — na tela e no servidor. Salgados continua exigindo a foto do recipiente.
### Alterado
- Tela de Desperdícios: histórico do Restaurante com as fotos passa a aparecer para quem abre a unidade (era só do Admin; excluir continua só do Admin); lista dos Salgados mostra "Com foto / Sem foto" e a miniatura; datas em dd/mm/aaaa; botão "Conferência (fotos)".

## v1.151.0 — 2026-10-05 (Kit de layout — Fase 4, lote 7 (último): Configurações e varredura final)
### Alterado
- **Configurações → Checklists**: as quatro seções (Checklists das unidades / Resumo por unidade / Biblioteca de modelos / Checklists de supervisor) viraram as sub-abas do cabeçalho do kit (links; a ativa pela URL). As demais 20 telas de Configurações já estavam no padrão (cabeçalho do kit + painel) desde o lote 1 e não precisaram de mudança.
### Verificado
- **Varredura final**: todas as rotas do sistema medidas a 375px (iframe, sessão do Admin) — sem transbordo horizontal — e as telas principais conferidas no tema escuro. Foram 88 rotas; as 3 que estouraram o tempo de compilação do servidor de desenvolvimento (/modulos, /modulos/comandas/conferencia, /modulos/estoque) foram reconferidas uma a uma, sem transbordo. Tema escuro conferido pelo cookie real (sgo-theme=dark): painel sólido, indicadores e cabeçalho com os tokens escuros. Teste de fonte telas-kit-lote7 trava as sub-abas de Checklists.
- Com este lote a **Fase 4 está concluída**: as 7 entregas (lotes 1–7) levaram todas as telas à hierarquia do kit — barra → cabeçalho com abas → filtros → indicadores → painéis/tabelas → modal/painel lateral — mantendo a identidade bordô, os dados, as regras e as permissões do Restaurante.

## v1.150.0 — 2026-10-05 (Kit de layout — Fase 4, lote 6: Comunicação, Minha área, Desligamentos, Cancelamentos, Separação, Mapa de Funções, Controle de gerentes, POPs, Treinamentos, Mudanças, Auditoria, Inventário e Avaliação)
### Alterado
- **Central de Comunicação**, **Minha área** e **Desligamentos**: as abas (Recebidos com o nº de pendentes / Novo comunicado / Painel & Histórico; Tarefas / Notas / Folgas; Solicitar / Solicitações) passaram ao cabeçalho do kit; os botões-pílula próprios dessas telas saíram.
- **Cancelamento de Cupons**: Análise antifraude, Cancelamento de itens e Relatório como ações do cabeçalho; família no subtítulo; indicadores em `.sgo-kpis`.
- **Separação de pedidos**: o romaneio do setor como ação do cabeçalho; "Romaneio por setor" (Admin/CEO) na linha de filtros com botões do kit.
- **Mapa de Funções**, **Treinamentos**: descrição no subtítulo; unidade na linha de filtros do kit.
- **Controle de gerentes**: Por unidade / Visão da rede como sub-abas do cabeçalho (links); PDF da rede como ação; período na linha de filtros; cartões por unidade em painel sólido.
- **POPs**: atalhos de Treinamentos como ações; a lista de POPs em painel sólido, uma linha por POP.
- **Mudanças de função/setor**, **Avaliação**, **Inventário**: descrição e família no subtítulo; lista de mudanças em painel sólido. **Auditoria**: "Relatório / Export" como botão do kit.
### Preservado
Rotas, filtros, permissões (abas fechadas na matriz continuam fora — com teste), formulários, regras e exportações. Sem migração, sem mudança de API.

## v1.149.0 — 2026-10-05 (Kit de layout — Fase 4, lote 5: Supervisão, Painel da unidade, Executivo, Ticket Médio, Gás, Óleo, Troco, Pizzas, Atestados e Manutenção)
### Alterado
- **Rotina do Supervisor**, **Coleta de Óleo**, **Gestão de Troco**, **Central de Atestados**, **Manutenção** e **Análise de gás**: as abas de cada tela (Painel de uso/Visitas; Lançar coleta/Dashboard/Histórico; Cofre/Histórico; Lançar/Histórico/Painel; Chamados/Preventiva; Dashboard/Histórico/Contratos) passaram ao cabeçalho do kit, na linha do título, com a família do módulo no subtítulo e as ações à direita ("Painel da unidade (reunião)", "Escritório — fila de envio"). Em Manutenção o título solto (h1 próprio) virou o cabeçalho do kit.
- **Visão Executiva**: PDF como ação do cabeçalho; mês na linha de filtros do kit; indicadores em `.sgo-kpis`; tabela em painel do kit.
- **Ticket Médio**: "Unidades participantes" como ação do cabeçalho; competência na linha de filtros.
- **Controle de Pizzas**: Pizzas / Massas e desperdícios como sub-abas do cabeçalho (links que preservam unidade e período); unidade e período na linha de filtros (período como botões do kit); seis indicadores em `.sgo-kpis`; barras do kit; o cartão de auditoria em painel sólido.
- **Painel da unidade / executivo da rede**: Rede geral / Unidade como sub-abas do cabeçalho (links); PDF como ação; os formulários de mês/unidade na linha de filtros com o botão "Ver" do kit; os cartões de resumo em painel sólido.
### Preservado
Rotas, filtros, permissões (abas que a matriz esconde continuam escondidas), formulários, cálculos, impressão e exportações. Sem migração, sem mudança de API.

## v1.148.0 — 2026-10-05 (Kit de layout — Fase 4, lote 4: Comandas, Desperdícios, Metas, Estoque e Produtos)
### Alterado
- **Contagem de Comandas**: ações do módulo (Conferir com leitor, Análise de comandas em aberto) como botões do kit; a família no subtítulo; a unidade na linha de filtros do kit; os quatro indicadores em `.sgo-kpis`; aviso de conferência completa atrasada em `.sgo-aviso`; rótulos de seção do kit no bloco do Admin.
- **Desperdícios**: as duas frentes (Sobras Restaurante / Sobras Salgados) viraram as sub-abas do cabeçalho do kit (links que preservam unidade e data; a ativa pela URL) com Painel consolidado e Exportar à direita; a unidade na linha de filtros; "Lançando para um dia anterior" em `.sgo-aviso`; últimos 30 dias de salgados e o histórico do Admin em painel sólido; barras por categoria com a barra do kit; links de evidência como botões do kit. kg e unidades continuam separados.
- **Metas e Performance**: Excel e PDF como botões do kit; mês de referência e unidade na linha de filtros do kit; ranking em painel com cabeçalho (troféu e contagem); meta da unidade em painel sólido; "Configuração da Meta" com cápsula de ícone. 🔴 A família do módulo estava, por engano, DENTRO da linha de ações do cabeçalho — passou ao subtítulo, onde vive nas demais telas.
- **Estoque**: cabeçalho do kit com as abas Bipar / Estoque / Validade (ativa por estado); aviso de recebimentos a lançar em `.sgo-aviso`; indicadores de validade em `.sgo-kpis`.
- **Solicitação de Produtos**: cabeçalho do kit com as abas Novo pedido / Meus pedidos / Fábrica-CD (ativa por estado); listas de pedidos em painel sólido com selo `.sgo-tag` de status.
### Preservado
Rotas, filtros, contagens, permissões, formulários, grade de conferência, impressão e exportações. Sem migração, sem mudança de API.

## v1.147.0 — 2026-10-05 (Kit de layout — Fase 4, lote 3: Tarefas, Ocorrências, Notas e Configurações)
### Alterado
- **Tarefas de hoje**: ações do cabeçalho (Correções do dia, Histórico, Ver todas) como botões do kit; a seção de cada unidade é o painel sólido do kit, com o nome da unidade como título do painel. Resumo, barra e lista de tarefas: os mesmos.
- **Ocorrências**: o eixo ASSUNTO (Geral / Geral Crítico / Manutenção / TI) virou as sub-abas do cabeçalho do kit (links, a ativa pela URL) e "Nova" é a ação primária; o eixo SITUAÇÃO (com as contagens) fica na linha de filtros do kit; os três indicadores em `.sgo-kpis`; busca/filtros, cartões, grupos por unidade, barra de lote e paginação em painel do kit; "Ver detalhes" e "Marcar em andamento" como `.sgo-btn`; as duas confirmações de lote em **SgoModal**.
- **Notas Recebidas**: cabeçalho do kit com as abas Notas / Vencimentos / Análise de gás (continuam links com endereço, preservando `?dias=`) e as ações "Importar em lote (XLSX)" e "Nova nota"; indicadores do mês em `.sgo-kpis`; Excel/Imprimir como `.sgo-btn`; boletos a vencer em painel sólido; "Nova nota" em **SgoModal**. O componente `NotesTabs` saiu (as abas vivem no cabeçalho).
- **Configurações**: rótulos de seção do kit, cápsula de ícone (`.sgo-ric`) em cada destino, bloco LGPD em painel sólido. As listas já eram o painel do kit desde o lote 2.
### Adicionado
- **Pagamentos de Freelancers (Excel) com CPF e Chave PIX** (pedido do Financeiro, 05/10/2026): as abas "Lançamentos" e "Por colaborador" ganharam as colunas CPF e Chave PIX ao lado do nome, lidas do CADASTRO na hora (freelancer: os dois; hora extra: o CPF do colaborador do RH e PIX vazio, porque é paga pela competência no cartão). Correção no cadastro aparece na próxima planilha, sem reescrever histórico. `Lancamento` e `ResumoDaPessoa` ganharam `cpf`/`pixKey`; `cpfFormatado` (puro) formata 000.000.000-00 e devolve como veio fora dos 11 dígitos. A aba Recorrência já tinha as duas colunas e passou a usar o mesmo formatador.
### Preservado
Rotas, filtros na URL, contagens, permissões, lote de ocorrências, impressão e exportações. Sem migração, sem mudança de API.

## v1.146.0 — 2026-10-03 (Kit de layout — Fase 4, lote 2: Pagamentos, Escala e Pessoas)
### Alterado
- **Primitivos**: `List` (ds/list-row) e `Group` (ds/group) viram o painel SÓLIDO do kit (`.sgo-panel--solid`) — as ~30 telas que os usam saem no padrão sem reescrita.
- **Pagamentos**: cabeçalho do kit [título] — [abas Nova/Minhas/Para Aprovar/Pagar/Histórico (ou as do gerente), com o crachá da fila] — [relatórios como botões `.sgo-btn`]; "Tipo de pagamento" com rótulo do kit; barra de lote em painel do kit (sem o vidro antigo); "Nova" num painel; lista por dia em painel sólido; detalhe da solicitação em **SgoDrawer** (consultar), com Editar/Aprovar/Rejeitar no rodapé como antes.
- **Escala de funcionários**: cabeçalho do kit com as abas Planejado/Realizado/Comparação (a Comparação com o nº de pessoas divergentes) e as ações do módulo à direita (Trocas de escala, Avisos ao RH, Excel, PDF); unidade/mês/ano e o botão Filtros na linha `.sgo-filtros`; filtros abertos, painéis de ausência/cadastro e a grade em painel do kit; os quatro blocos em `.sgo-kpis`; "fora da grade" em `.sgo-aviso`; "Limpar o mês" em **SgoModal**. A grade (31 colunas, impressão A4 paisagem) não mudou.
- **Gestão de Pessoas**: cabeçalho do kit com as abas Colaboradores/Férias/Escala; as 10 ferramentas do módulo num painel "Ferramentas de Pessoas" em duas colunas com cápsula de ícone; férias e escala importada em painel sólido; "Solicitar férias ao RH" num painel com cabeçalho; "Configurar escala" e "Editar unidades" em **SgoModal**.
### Preservado
Abas, rótulos, filtros, ações, listas, regras, permissões e rotas das três telas. Sem migração, sem mudança de API. Os links Trocas de escala e Avisos ao RH continuam visíveis para todos que abrem a Escala, como antes.
### Divergências do kit
- As ações de página usam `.sgo-btn` (30px); os botões de formulário e de linha seguem os do Restaurante (44px no toque).
- O filtro "Tipo de pagamento" continua o controle segmentado do Restaurante (36px), não o `.sgo-seg` de 26px do kit — é o filtro mais tocado pelo gerente no celular.

## v1.145.0 — 2026-10-03 (Kit de layout — Fase 4, lote 1: primitivos no padrão do kit + Dashboard e Hora extra)
### Alterado
- **Primitivos compartilhados emitem o kit sem mudar de API**: `Card` (ui/card) é o painel `.sgo-panel`; `StatCard` é o KPI `.sgo-kpi` (cápsula de ícone no tom do estado, valor 23px tabular, linha de apoio); `Table` (ds) é painel + `.sgo-tbl` (cabeçalho em caixa alta, linhas densas, numérica à direita, rodapé de total, `wrap` e `dense` opcionais); `StatusBadge` (os dois) é o selo `.sgo-tag` (info → sky, brand → accent/bordô); `FilterBar` é a linha `.sgo-filtros` sem cartão. As ~90 telas que os usam saem no padrão do kit sem reescrita.
- **Dashboard**: alertas em painel com contador e linhas `.sgo-row` (cápsula na cor da gravidade + selo em palavra); indicadores em `.sgo-kpis`/`SgoKpi` como CARTÃO-LINK já filtrado (`href` novo no SgoKpi); "Unidades hoje", "Meu dia", "Acessos rápidos" (com o ícone da área) e "Minha Meta do Mês" (barra do kit) em painéis com cabeçalho em linha. Nenhum número, link, ordem ou regra mudou.
- **Hora extra**: cabeçalho do kit [título] — [abas Dashboard/Solicitações/Fechamento, a ativa pelo `?aba=`, selo de pendentes] — [ações `.sgo-btn`]; aviso de vínculo em `.sgo-aviso`; filtros na linha do kit; 6 KPIs do kit; painéis com cabeçalho e barras `SgoBar`; tabela densa; detalhe da solicitação em **SgoDrawer** (consultar) e Nova solicitação em **SgoModal** (criar); fila de vínculo em drawer. Aprovar/reprovar continuam fora da tela (decisão mantida).
- `LargeTitle` aceita `tabs` (sub-abas do kit na linha do título, continuando a registrar o título no chrome).
### Corrigido
- **Tema escuro com painel branco**: a geração do CSS do kit (Fase 2) cortava, junto com as variantes de papel de parede, o bloco `html.dark` que define o vidro escuro dos cartões (`--sgo-card-glass*`) e as regras do `.sgo-ambient` (fundo contínuo com a marca d'água). No escuro o painel saía vidro branco com texto claro, ilegível, e o fundo não tinha a marca d'água em tema nenhum. O corte foi estreitado no `build-kit-css.cjs` e o CSS regerado.
### Divergências do kit
- Botões: as ações de página usam `.sgo-btn` (30px) como no kit; os botões de formulário e de linha continuam os do Restaurante (44px no toque — regra do gerente no celular).
- No celular as ações do cabeçalho e o aviso quebram linha (o kit as mantém numa linha só); o título da linha de alerta quebra linha em vez de truncar.
- Grade de KPIs: 2 colunas no celular (o auto-fit do kit daria 1 coluna de 185px e seis cartões empilhados).

## v1.144.0 — 2026-10-03 (Kit de layout — Fase 3, navegação: selos de pendência, sino com menu, busca inline)
### Adicionado
- **Selos de pendência por área** na barra e no menu móvel (kit: `NavBadge` somado por seção). A chave é a do MÓDULO e a área soma o que contém, pelo mesmo catálogo do menu (`badgesPorArea`, pura). Conta o que precisa da SUA ação, cada módulo com o próprio recorte: pagamentos na sua fila de aprovação, comunicados não confirmados, tarefas com prazo vencido nas suas unidades, ocorrências críticas abertas. Rota `GET /api/nav/pendencias`, consultada a cada 2 minutos pela barra (como no kit), não no render do layout.
- **Sino com menu suspenso** (kit `NotificationsDropdown`): painel de 380px com a lista paginada (20 por vez, "Carregar mais"), "Marcar todas como lidas", marcar/apagar por aviso, clique abre o link e marca lido, "Ver todas" leva à página. Rotas `GET /api/notifications` (paginada por cursor, com contagem de não lidos) e `DELETE /api/notifications/[id]` (só o próprio aviso).
- **Busca inline na barra** (kit `GlobalSearch`): o botão "Buscar... Ctrl K" vira campo com os resultados embaixo (8, setas, Enter, Esc); busca o catálogo inteiro do menu com a ordem "usar antes de configurar". No celular o Ctrl+K e o botão da barra de baixo seguem abrindo o ⌘K em tela cheia (o palette deixou de capturar o Ctrl+K sozinho).
### Divergências do kit
- Tempo real do sino por consulta a cada 2 minutos, não WebSocket; "há N minutos" sem date-fns (`tempoRelativo`, pura).
- A busca aberta ocupa a largura do botão fechado (não os 224px do kit): a 1280px, com o seletor de unidade que o kit não tem, o sino e o avatar saíam da barra.

## v1.143.0 — 2026-10-03 (Kit de layout do SGO — Fase 2, fundação: moldura, tema, fundo, componentes)
### Adicionado
- **Fundação do kit de layout do SGO dos Postos** (`kit-layout-sgo`), com a identidade bordô do Restaurante. Regra de decisão: estrutura, dimensões, grades, componentes e comportamento vêm do KIT; cor, dados, APIs, permissões e regras vêm do RESTAURANTE.
- `src/styles/sgo-kit.css` **gerado** por `scripts/build-kit-css.cjs` a partir dos arquivos originais do kit (guardados em `docs/kit-layout-sgo/1-estilos`): todas as classes `.sgo-*` (navbar, trilho, cabeçalho de página, KPI, painel, tabela, selo, botão, campo, modal, drawer, chip, vidro, fundo, dock de abas) com os tokens de marca do kit (`--sgo-royal`, `--sgo-accent`, `--sgo-blue-*`) apontando para `--sgo-brand*` e os neutros apontando para os tokens do Restaurante. Nenhum azul de marca sobrevive (o teste `identidade-visual` trava a lista).
- **Moldura**: barra global flutuante de vidro (68px, recuo 16px, raio 14px) com logo em squircle + "SGO", módulos em tab bar (ícone em cima, nome embaixo, pílula bordô no ativo, mega menu por colunas do catálogo), seletor de unidade, busca (⌘K), Comunicação, Notificações, tema, Configurações e avatar com menu; **menu móvel** em gaveta (hambúrguer abaixo de lg); **abas de trabalho** no rodapé (dock no desktop, botão + folha no celular; título pelo catálogo de menu, 14 no máximo, Ctrl+Tab/W/T/1–9 no PWA); **fundo contínuo** (`AmbientBackground`) com marca d'água do beija-flor em bordô; rodapé com a versão.
- **Componentes do kit** em `src/components/sgo/`: `SgoKpi`/`SgoKpis`, `SgoPageHeader`, `ModuleShell` (trilho por portal), `SgoModal` (+`SgoModalGrid`/`SgoField`/`SgoModalSection`), `SgoDrawer`, `panel` (Card com a API de sempre), `SgoBar`, `SgoTimeline`, `NavBadge`, `tones`, `AmbientBackground`.
- Tema escuro pela classe `dark` no `<html>` (contrato do kit) emitida a partir do MESMO cookie `data-theme` de sempre, sem flash; alternância de tema na barra (claro → escuro → aparelho). Roboto Mono (números) via next/font.
### Alterado
- `LargeTitle` (usado por ~190 telas) passou a emitir o cabeçalho do kit (`SgoPageHeader`: 20px/600 + subtítulo + ações) **sem mudar a assinatura** — todas as telas ganharam a hierarquia nova sem reescrita. O cabeçalho antigo com migalha e título colapsável saiu.
- Guards do design system: `sgo-kit.css` é a segunda fonte de tokens (hex/rgba liberados só nele); nada muda para os `.tsx`.
### Divergências do kit (registradas)
- Sem Radix, framer-motion e TanStack: diálogos sobre `useDialogBehavior` do DS e entrada dos painéis em CSS; abas sem keep-alive (o App Router desmonta a rota); notificações seguem por polling; a barra de baixo do celular continua (operação do gerente); busca é o ⌘K; `@media print` próprio (o kit não tem).

## v1.142.2 — 2026-10-02 (RH: sincronização UMA vez por dia, de manhã; férias recupera os dias já vistos)
### Corrigido
- **"Não faz sentido eu ter que ir em Sincronizar todos os dias"** (Pedro, depois do print com FE só no dia 02/10). A sincronização automática já existia, mas rodava "23h depois da última" — o horário escorregava (13h num dia, 12h no outro) e um reinício na hora errada pulava um dia. Agora roda **uma vez por DIA de Brasília, a partir das 05h** (`deveRodarSyncAutomatico`/`autoSyncFeitaHoje`), e no boot também se o dia ainda não teve. O FE de quem está de férias passa a existir na Escala antes de o gerente olhar o dia.
- **Backfill pela evidência**: ao abrir o período de férias de origem RH, o início recua até a primeira marcação diária contígua que o código antigo gravava (`schedule_actuals` com "RH: em férias") — os dias já sincronizados antes da v1.142.1 entram no período em vez de ficarem como "T".
- **Buraco de sincronização não quebra férias**: se o scheduler não rodou por até 3 dias (`TOLERANCIA_DIAS_SEM_SYNC`), o período é estendido por cima do buraco; acima disso é outro período. ⚠️ Continua valendo: dias anteriores à PRIMEIRA leitura "Férias" não são adivinhados — o RH não manda início/fim.

## v1.142.1 — 2026-10-02 (Escala: férias passa a ser DERIVADA do período — o FE que não aparecia)
### Corrigido
- **Relato do Pedro (print)**: colaboradores de férias no RH apareciam com "T" o mês inteiro na Escala de funcionários. Quatro causas, nenhuma era "o RH mandou errado": (1) o FE do sync do RH gravava **só o dia da sincronização** em `schedule_actuals`; (2) o **Planejado nunca via** o Realizado, e a grade do print é o Planejado (6x1 com F a cada 6 dias); (3) **"Puxar Realizado = Planejado" apagava o FE** (só poupava atestado); (4) a tabela de férias do SGO (Pessoas → Férias) **não era lida pela grade**.
- Agora a Escala **deriva o FE do PERÍODO de férias** (`Vacation` confirmada/aprovada/com alteração solicitada — a só SOLICITADA ao RH ainda não), no **Planejado e no Realizado**, por cima do padrão e do que estiver gravado (`getScheduleGrid`); atestado dentro de férias continua atestado. Mesmo desenho do atestado (v1.130.1): quem monta a grade pergunta ao documento. Mapa de Funções e Controle de gerentes passam a respeitar as férias de graça.
- O **sync do RH**, ao ver "Férias", **abre um período de férias de origem `RH_SYNC`** começando hoje e o **estende a cada sincronização** enquanto o status persistir (`estenderFeriasDoRh`); quando o RH volta a "Ativo", o período para de crescer — nada é adivinhado além do observado. Período já lançado à mão cobrindo hoje é respeitado (não duplica). A marcação do dia em `schedule_actuals` continua.
- "Puxar Realizado = Planejado" **não pisa mais no FE** (derivado ou marcado à mão), como já não pisava no atestado. Textos do Diagnóstico do RH, da confirmação e da Ajuda atualizados.
- Migração ADITIVA: `vacations.source` (padrão "SGO") + índice. ⚠️ Dias **anteriores** à primeira sincronização que viu "Férias" não são preenchidos sozinhos: ajuste o período em Pessoas → Férias.

## v1.142.0 — 2026-10-02 (Hora extra: tela própria com painel, solicitações e fechamento; Mobilidade separada)
### Adicionado
- **Tela "Hora extra"** (`/modulos/hora-extra`, Pessoas → Pagamentos e no alto de Pagamentos; módulo `HORA_EXTRA`, padrão Gerente/Coordenação/Supervisão/Financeiro + Admin/CEO) com três abas: **Dashboard** (Total pago, Total de horas, Solicitações, Média por solicitação, Valor médio por hora, Pendentes; "Comparativo por motivo", "Status das solicitações", "Evolução mensal"), **Solicitações** (a lista, para CONSULTA — aprovar e reprovar continuam em Pagamentos, decisão do Pedro) e **Fechamento** (o quadro por competência que era o "Pagamento Extra": finalizar marca as HE como pagas e sai o arquivo da administradora). Filtros na URL (Mês atual / 3 meses / 6 meses / Ano / período, unidade, status, motivo, busca); o Excel sai com os mesmos filtros. "+ Nova solicitação" abre o MESMO formulário de Hora Extra de Pagamentos (`components/payments/formulario-hora-extra.tsx`, extraído de `payments-client.tsx` sem mudar regra).
- **Catálogo de motivos de hora extra** (`OvertimeReason`, Configurações → Pagamentos → "Motivos de hora extra", botão "Configurar" na tela): o gerente escolhe o motivo numa lista (semeada com Escala incompleta, Hora de janta, Cobertura de falta, Evento, Outro); o texto livre virou "Detalhe". O servidor exige motivo ativo do catálogo; motivo em uso desativa, não exclui. HE antiga (texto livre) cai em **"Outro"** com o texto preservado.
- **Exportar xlsx** da Hora extra com DUAS folhas: **Sintético** (uma linha por PESSOA: matrícula, CPF, unidade(s), quantas HE, horas, valor total, pago / a pagar / pendente, vínculo RH, linha TOTAL) e **Analítico** (uma linha por HE: data, horário, horas, valor/hora, VT, valor, motivo, detalhe, status, solicitante, aprovador, competência). **Matrícula e CPF vêm do cadastro do RH** (`Collaborator.externalId`/`cpf`), nunca copiados para a solicitação.
- **Vínculo das HE antigas com o RH**: a hora extra lançada antes da v1.126.0 só tinha o nome digitado — daí "Vera Lucia", "Vera Lúcia" e "Vera dos Anjos" saírem como três pessoas sem CPF. Ao abrir a tela, o sistema vincula sozinho as que batem (nome normalizado) com **UM** colaborador ativo da unidade (auditoria `PAYMENT_HE_VINCULO_RH`, `auto:true`); as ambíguas ou sem candidato ficam no aviso "sem vínculo com o RH" → "Vincular agora" (Admin/CEO/Supervisão/Coordenação escolhem, com sugestões por semelhança). O nome congelado NÃO é reescrito; a leitura passa a mostrar o nome do cadastro.
- **Mobilidade** virou tela própria (`/modulos/mobilidade`; a chave de matriz `PEOPLE_PAYOUTS` foi mantida, só o rótulo e o endereço mudaram). Comportamento intocado.
### Alterado
- `/modulos/pessoas/comissoes` deixou de existir (era a tela única com as duas abas). Links de Pessoas e de Pagamentos apontam para as telas novas.
- Migração ADITIVA: tabela `overtime_reasons` + coluna `payment_requests.overtimeReasonId` (FK SetNull).

## v1.141.1 — 2026-10-01 (Atestados: "Retorno" não é o fim do afastamento)
### Corrigido
- A leitura por IA copiava a data de **"Retorno"** (o dia em que a pessoa volta ao trabalho) como fim do afastamento, e o SGO contava um dia a mais: atestado de **2 dias, início 29/09, retorno 01/10** entrava como 29/09 → 01/10 = **3 dias** (relato do Pedro, caso real). Agora o período é **conciliado** com o que o documento repete (`src/lib/certificates/periodo.ts`, puro): o **número de dias** escrito vence (fim = início + dias − 1); sem ele, o retorno define o fim (retorno − 1); só sem os dois vale a data lida. A IA passou a devolver `returnDate` separado e é instruída a nunca o copiar em `endDate`. Quando o fim lido é refeito, o campo "Fim do afastamento" fica marcado para conferência antes de salvar. ⚠️ Atestado já lançado com um dia a mais: o Admin exclui (a Escala é revertida) e lança de novo.

## v1.141.0 — 2026-10-01 (Pagamentos: mesclar cadastros duplicados de freelancer)
### Adicionado
- **Mesclar cadastros** em Configurações → Pagamentos → Freelancers (só Admin). Caso real: "Arthur Diogo" duas vezes — um sem CPF, outro completo, os dois com solicitações — e excluir perderia o histórico (o FK é SetNull: as solicitações ficariam "sem freelancer"). O botão de mesclar na linha abre a escolha do cadastro DEFINITIVO (homônimos primeiro) e mostra o que vai acontecer antes de confirmar. Numa transação: as solicitações do duplicado passam a apontar para o definitivo **sem reescrever nome/valor/PIX gravados em cada uma**; as unidades são somadas; valores por setor que faltam são copiados; CPF/PIX preenchem o definitivo se ele estiver sem; só então o duplicado, já vazio, é removido. Fica na Auditoria (`FREELANCER_MERGE`) com os números. CPFs diferentes nos dois cadastros bloqueiam a mesclagem.
- Crachá **"Possível duplicado"** na lista quando outro cadastro ativo tem o mesmo nome (sem acento/caixa) — a pista de quem ainda precisa ser unido. Recorrência e consolidados passam a ver a pessoa como uma só, porque leem por id.

## v1.140.2 — 2026-10-01 (Ticket Médio: unidade com dois PDVs na planilha de produtos)
### Corrigido
- A importação recusava a planilha "Produtos Mais Vendidos" de Jardim Teresópolis como se fossem "2 unidades": o Teknisa escreve a mesma unidade uma vez por PDV — "0002 - CHURRASCARIA BF TERESOPOLIS - Loja: 001 - LANCHONETE" e "… - Loja: 002 - CHURRASCARIA". Agora a leitura agrupa pelo **código da unidade** (o que vem antes de "Loja:"), **soma as lojas** (é a mesma unidade) e avisa na prévia quantos PDVs entraram; só recusa quando há **códigos de unidade diferentes** no mesmo arquivo (exportação da rede). Não foi erro de ninguém: é a forma do relatório.

## v1.140.1 — 2026-10-01 (Padronização de Preparo: acabamento da ficha conforme a referência)
### Alterado
- A ficha ficou com a cara da referência do Pedro: cabeçalho em cartão com categoria/nome/código à esquerda e, à direita, as setas Anterior/Próximo com "N de M" e o botão de fechar (volta ao catálogo); as três seções viraram **botões com ícone** (Ingredientes · Modo de Preparo · Observações, a ativa em bordô); a tabela de ingredientes ganhou um **ícone por item** escolhido pelo nome (pão, linguiça, ovo, queijo, alface, tomate, saco…; nome desconhecido cai num talher neutro — é acabamento, nada é gravado) dentro de um cartão com cabeçalho discreto.
- **Foto em quadro de proporção fixa (4:3, `object-cover`)** dentro de um cartão com a legenda "Imagem de referência": antes a imagem ditava a altura da coluna e aparecia gigante/esticada. Nada mudou na gravação ou na regra.

## v1.140.0 — 2026-10-01 (Ticket Médio: a receita passa a ser o "Vr. Total" da planilha Produtos Mais Vendidos)
### Alterado
- **A regra da receita mudou, a pedido do Pedro** (o "venda − desconto" da Relação de Cupons foi um engano dele): a importação mensal passa a pedir **DUAS planilhas** do Teknisa, do mesmo mês e da mesma unidade — **"Produtos Mais Vendidos"**, de onde sai a RECEITA (Σ "Vr. Total", que já vem líquido: Vr. Unit × Qtde − Desc), e a **"Relação de Cupons SAT/NFC-e"**, que fica só para **contar os cupons** (uma linha por cupom; cancelados fora) e **conferir o mês** pela data de emissão (a planilha de produtos não tem data). Ticket = receita ÷ cupons, como sempre.
  - Nos números reais de setembro/2026 (BF Esmeraldas): 22.284 cupons; receita R$ 796.788,80 (era R$ 729.465,06 pela regra antiga); ticket R$ 35,76 (era R$ 32,73).
  - ⚠️ **Meses já importados NÃO são reescritos**: a coluna nova `netSales` fica nula neles e a conta antiga (venda − desconto) continua valendo lá; o consolidado soma cada mês pela regra dele (`somar` guarda Σreceita em `netSales`, então não há como descontar duas vezes ao misturar). Quem quiser recalcular um mês antigo substitui a importação com as duas planilhas.
  - A prévia mostra os dois arquivos, cupons, "Vr. Desc." (já abatido), receita = Σ Vr. Total, ticket, e a **unidade que a planilha de produtos declara** (para conferir com a escolhida — o SGO não decide a unidade pelo arquivo). Arquivo de produtos com **mais de uma unidade** é recusado (a receita viraria a soma de várias lojas).
  - Migração aditiva: `ticket_media_entries.netSales` e `productsFileName`. Guia da Ajuda e painel ("Σ Vr. Total") atualizados. Testes antigos passaram a enviar as duas planilhas; 7 casos novos (regra nova, mês antigo, mistura, recusa sem a planilha de produtos, leitura da Produtos Mais Vendidos).

## v1.139.0 — 2026-10-01 (Padronização de Preparo — fichas de preparo dos produtos, importadas por IA e conferidas pelo Admin)
### Adicionado
- **Módulo Padronização de Preparo** (`/modulos/padronizacao`, Tarefas → Treinamento, ao lado dos POPs). Qualquer perfil da operação consulta a FICHA do produto: foto de como deve ficar (em destaque), tabela de ingredientes (ingrediente, quantidade, peso em g, observação), modo de preparo e observações; busca por **nome, código ou INGREDIENTE** ("linguiça" acha o Pão c/ Linguiça), filtro de categoria, Anterior/Próximo entre fichas e "Voltar para Padronização". Desktop em duas colunas (tabela × foto); celular em uma coluna com a foto antes dos ingredientes. O catálogo mostra cards compactos (foto, nome, categoria, código, "Ver padrão") — os ingredientes ficam só dentro da ficha.
  - **Só o Administrador** importa, cria, edita, troca a foto e desativa — conferido **na lib** (`src/lib/preparo/write.ts`), não só pelo botão: chamar a rota por fora da tela com outro perfil devolve 403. O precedente é o dos POPs (módulo aberto a todos, escrita só do Admin). Caixa e Separador seguem fechados (decisão do Pedro).
  - **Importar ficha** = DOCUMENTO → IA extrai → PRÉ-VISUALIZAÇÃO → Admin confere → publica. A IA (`src/lib/ai/preparo.ts`, mesmo desenho do leitor de atestados; modelo pelo env) lê foto JPG/PNG/WEBP **ou PDF** (primeiro fluxo do SGO a mandar PDF à IA, via bloco `document`) e interpreta o CONTEÚDO, não a posição. O que ela não leu com segurança fica **em branco e marcado "Revisar informação"** — `rascunhoDaResposta` nunca converte "não sei" em zero. A rota de importação **não grava ficha**: guarda o arquivo-fonte e devolve o rascunho; só "Salvar e publicar" cria. Se a IA falhar ou não houver chave, o arquivo fica guardado e o editor abre em branco com o aviso — nenhuma ficha incompleta nasce em silêncio.
  - **Foto do produto é campo próprio** (`imagePath`), separado do arquivo importado (`sourceFilePath`). Na importação de uma IMAGEM, a IA devolve a caixa onde está a foto do produto e o **navegador recorta** (canvas, como `image-compress.ts`) — sem dependência nativa no servidor (`sharp` não está instalado); em PDF o Admin envia a foto no próprio formulário. **"Alterar foto"** (substituir/remover/cancelar) toca SÓ `imagePath`: há teste provando que ingredientes, código e preparo saem idênticos — é o que permite trocar as fotos operacionais pelas profissionais sem reimportar.
  - **Código repetido nunca sobrescreve calado**: ao salvar com código já ATIVO o servidor responde 409 e a tela pergunta — **Atualizar ficha existente** (mostra a comparação ANTES → NOVO campo a campo, inclusive "Foto: Atual → Nova", antes de confirmar) · **Criar nova ficha** (a nova entra e a antiga vira INATIVA, com o motivo no histórico das duas — decisão do Pedro, 01/10/2026) · Cancelar. Na edição, trocar o código para um já ativo é recusado. Reativar uma inativa com outra ativa de mesmo código também.
  - **Histórico imutável** (`prep_standard_changes`: quem, quando, campo, antes, depois) + Auditoria: "Linguiça · Peso: 120 g → 110 g", "Ingrediente removido: Queijo Minas · 1 fatia · 60 g", "Ordem dos ingredientes" (uma linha quando só a ordem mudou), "Imagem atualizada", "Situação: Ativa → Inativa". Aparece só na área do Admin (seção recolhida na ficha); a tela operacional não o mostra.
  - **Nada é excluído**: ficha sai como INATIVA — some para os funcionários (lista e endereço direto dão 404) e segue para o Admin no filtro Situação.
  - Estrutura (migração aditiva): `prep_standards`, `prep_standard_items` (quantidade `Decimal(10,3)` e peso nulos = "a ficha não informa", nunca zero), `prep_standard_changes`, enum `PrepStandardStatus`. Categoria é texto (como `Product.category`, não há tabela de categorias no SGO) com lista `distinct` para o filtro. Preparado para vídeos/mais fotos/versões/vínculo com `Product` por tabelas novas, sem reconstruir.
  - 15 testes puros (`preparo-tipos`) + 12 de integração + 7 de render; os de estrutura (`nav-catalogo`, `permissions-rotas`, `api-guarda-cobertura`) exigiram o registro do módulo no menu e nas rotas.
### Corrigido
- `tests/desperdicio-consolidado-render.test.tsx` passava só enquanto o calendário estava em setembro: a página cai no mês ATUAL quando `mes` falta na URL e a massa de teste é de setembro/2026 — quebrou em 01/10/2026. O teste passou a pedir o mês explicitamente.

## v1.109.1 — 2026-09-22 (Conferência de comandas: o leitor travava a justificativa)
### Corrigido
- 🔴 **Em produção, para toda conferência com leitor**: ao clicar em "Finalizar conferência" e tentar preencher **"O que houve? (obrigatório)"**, o campo não aceitava texto. Como a justificativa é obrigatória, o botão de finalizar ficava inalcançável — a conferência do print travou com 423 de 504 comandas (84%) e 81 não localizadas.
  - A causa estava numa linha só: `onBlur={() => setTimeout(() => inputRef.current?.focus(), 50)}` no campo do leitor. Ele recapturava o foco 50ms depois de perdê-lo, **sem exceção** — inclusive quando o foco tinha ido para um campo do diálogo sobreposto. A pessoa clicava, começava a escrever, e o leitor puxava o foco de volta.
  - O leitor agora só recaptura enquanto a conferência está em curso: `leitorAtivo = usaLeitor && podeEditar && !fechando`. **Condição única**, usada no efeito de foco e no `onBlur` — duas condições escritas em lugares diferentes é como uma delas envelhece sozinha.
  - ⚠️ A condição é lida de uma **referência**, não da variável. Com a variável, o valor seria o do instante em que o timeout foi AGENDADO: ao tocar em "Finalizar conferência" o campo perde o foco no mesmo momento em que o diálogo abre, e aquele timeout ainda veria "ativo", roubando o foco de volta. A referência é lida quando ele dispara.
  - A justificativa **continua obrigatória**: a correção é sobre poder escrever, não sobre deixar de exigir.
  - 7 testes lendo o código-fonte, **3 verificados reprovando** a linha anterior. Teste de fonte, e não de tela, porque `jsdom` não reproduz disputa de foco entre um campo e um diálogo sobreposto — e um teste que "passa" sem reproduzir o defeito dá falsa segurança. O que se garante é a FORMA da correção.

## v1.109.0 — 2026-09-22 (Pedido por fardo/display/caixa · o contrato de gás explica o próprio número)
### Adicionado
- **O gerente escolhe COMO está pedindo** (`src/lib/products/embalagem-pedido.ts` puro, `OrderPackUnit`, `ProductRequestItem.packUnit`). Depois de bipar ou buscar o produto, uma **tira de quatro botões** — Unidade · Fardo · Display · Caixa — aparece na própria linha do item, com a quantidade ao lado. "Coca-Cola 350ml — 2 fardos".
  - ⚠️ **O SGO NÃO converte e NÃO consulta o cadastro** para saber quantas unidades vêm dentro. É registro do pedido: quem separa lê "2 fardos" e separa 2 fardos. Há teste travando isso (`rotuloDaQuantidade.length === 3` — nenhum dos parâmetros é o fator de conversão).
  - **Enum próprio**, e não o `PackType` do Estoque: `Product.packType` é propriedade do PRODUTO (como ele é contado na prateleira) e ali a conversão é obrigatória; aqui é o que o gerente quer AGORA, e a conversão é proibida. Enums separados tornam a distinção estrutural, em vez de convenção que alguém quebra em seis meses.
  - A tira fica **na linha**, com um toque por escolha: seletor suspenso ou modal custaria dois toques por item, e o gerente repete isso trinta vezes num pedido.
  - "2 fardos" atravessa até o fim — tela do gerente, detalhe do pedido, **tela do separador**, recebimento e romaneio. Há teste de integração provando que chega a quem separa.
  - Sem escolha, cai em `UN` e vale a medida do cadastro ("3 kg", "2 cx"): o comportamento de sempre. Valor inválido vindo do corpo também cai em `UN` — um cliente antigo não pode derrubar o pedido.
### Corrigido
- **O contrato de gás não explicava o próprio número.** Relato: o contrato mostrava 39.385,6 kg e a soma das notas dava 39.814,6 — diferença exata de uma nota de 429 kg (08/09/2023). ⚠️ **Não era o "Data corrigida"** (o Pedro apontou e estava certo: o cálculo nunca olhou `dateEdited`, e outras notas com o mesmo aviso entraram normalmente).
  - A causa da CLASSE está no modelo: **não existe FK entre `GasReceipt` e `GasContract`**. O vínculo é INFERIDO por unidade + fornecedor + janela de datas, e qualquer uma das três exclui uma nota **sem dizer nada**.
  - Enquanto não há FK, o contrato passou a **listar o que deixou de fora e por quê**: fora do período · outro fornecedor · sem fornecedor. Cada motivo aponta um conserto diferente (o período do contrato, a data da nota, ou o fornecedor dela). Nota que está fora do período **e** é de outro fornecedor não entra no aviso — ela não diz nada sobre este contrato, e listá-la encheria a tela de ruído.
  - O cálculo virou **uma consulta só** para todos os contratos, em vez de um `aggregate` por contrato (nove idas ao banco para nove contratos, e nenhuma delas capaz de dizer o que sobrou). A regra de soma **não mudou**.
- 24 testes novos (14 puros de embalagem, 10 do contrato), mais 3 de integração provando que a embalagem chega ao separador.

## v1.108.0 — 2026-09-22 (Comissão e Mobilidade: duas abas, dois arquivos)
### Alterado
- **A tela "Comissões & Mobilidade" foi reestruturada em DUAS ABAS independentes** (`src/lib/people/payouts-competencia.ts`, `payouts-export.ts`, `components/people/payouts-competencia-client.tsx`). A independência não é visual: cada modalidade tem a sua data de entrega, o seu fechamento e o seu arquivo.
  - **Agrupado por UNIDADE**, como no SGO dos postos: a linha responde "quanto e quantos", e só quem precisa do detalhe expande. Com 279 lançamentos, a lista corrida não responde nada.
  - **Lançamento em lote**: filtra a unidade, busca por nome **ou CPF**, aplica um valor a todos os visíveis e ajusta linha a linha quem foge da regra. Campo vazio = não lança, que é como se pula alguém sem desmarcar nada.
  - **Data de entrega por unidade + competência** (`PayoutDelivery`), herdada por todos os lançamentos daquela unidade — a entrega é do lote inteiro, e pedi-la em cada linha multiplicaria por cinquenta uma informação que é uma só. Data vazia **apaga** o registro: deixar uma data errada mandaria "entregue" no arquivo.
  - **Finalizar competência** (`PayoutClosure`) trava lançamento, edição, exclusão e entrega **daquela modalidade**; exportar continua liberado, porque é o que se faz depois. Só o Admin reabre, e a reabertura fica na Auditoria — "fechado" é um ESTADO, e o histórico de idas e vindas pertence ao log.
### Adicionado
- **Dois Excel completamente separados**, um botão por aba. ⚠️ **Não existe "exportar tudo"**: a rota não sabe montar arquivo misto (o tipo é obrigatório e entra no filtro, no nome do arquivo e no nome da aba). A forma segura de garantir que comissão e mobilidade não se misturem é não oferecer o caminho.
  - O formato saiu do **arquivo real** da administradora, e não do que seria natural inventar: 12 colunas, com a coluna `Unidade` **vazia** ao lado de `Unidade Trabalho` preenchida — é assim no arquivo que ela aceita hoje, e preencher por conta própria mudaria um formato que funciona.
  - **`Novato` conta até o FIM DA COMPETÊNCIA, nunca até hoje** (90 dias de admissão, decisão do Pedro). Contra "hoje", o arquivo de janeiro diria uma coisa em fevereiro e outra em junho — e um arquivo que a administradora já recebeu não pode mudar de resposta quando reemitido. Há teste exatamente para isso.
  - **O que o SGO não sabe fica VAZIO**: `No Prazo` exigiria um prazo acordado que não existe (responder "Sim" sem ter contra o quê comparar pareceria conferido), `Status` só vira "entregue" quando há entrega registrada, e `Novato` fica vazio sem data de admissão.
  - O `ID` da planilha é **sequencial da exportação**, não o `cuid` do banco: o id interno não diz nada para a administradora, e a coluna do arquivo real é um número curto.
### Notas
- ⚠️ **A exportação CSV anterior foi substituída, e ela misturava as duas modalidades** num arquivo só, com coluna "Tipo" — exatamente o que o pedido proíbe. A rota mudou de `?year=&month=` para `?tipo=&mes=`; o único consumidor era a tela antiga. **Eu a sobrescrevi sem olhar antes** e só percebi depois, ao conferir o mapa de rotas; o conteúdo foi recuperado do git e a substituição confirmada como correta.
- **Nenhum cadastro paralelo de gente**: o colaborador é sempre o do SGO, e **CPF e admissão são lidos do cadastro na hora de exibir e exportar** — não copiados para o lançamento. Correção feita no RH aparece no próximo arquivo sem ninguém reescrever lançamento antigo. O nome segue congelado no lançamento, que é o que mantém legível o histórico de quem já saiu.
- A tela **nomeia as unidades do escopo ainda sem lançamento** na competência: sem isso, uma unidade esquecida só aparece quando a administradora reclama.
- O cliente antigo (`payouts-client.tsx`) foi **removido**, não deixado ao lado do novo — duas telas para a mesma coisa foi o defeito da v1.94.0.
- Migração `20260922155750_payout_entrega_e_fechamento`: **aditiva** (2 tabelas). 49 testes novos (18 do formato do arquivo, 20 de integração, 11 de render), e o arquivo foi gerado e lido de volta para conferir contra o modelo real.

## v1.107.0 — 2026-09-22 (Os 8 setores do romaneio do CD)
### Adicionado
- **Os oito setores do romaneio passaram a ser criados sozinhos** (`src/lib/products/setores-padrao.ts`), na primeira abertura do Catálogo ou dos Setores do CD — mesmo padrão de `ensureDefaultModels()`. O classificador só aponta para setor que EXISTA, e o cadastro tinha três: cinco conceitos ficavam reconhecidos e sem destino.
  - ⚠️ **Cria só o que falta, e a conferência é por CONCEITO, não por nome.** Pelo nome seria frágil: "Secos" e "DESPENSA COZINHA" são o mesmo lugar, e criar o segundo partiria a mercadoria entre duas filas, com dois separadores conferindo metade cada um — o pior tipo de duplicidade, porque ninguém vê erro e o que chega incompleto é o caminhão. Usa os mesmos apelidos do classificador (`conceitoCoberto`), então "Açougue" já cobre carnes e "Câmara Fria" já cobre as câmaras. Setor **inativo não conta** como cobertura: a fila dele não é lida por ninguém.
  - Renomear depois **não quebra nada** — o classificador casa por apelido, não por nome exato. Não roda no boot de propósito: criar registro de operação sem ninguém ter aberto a tela é o que aparece meses depois como "quem cadastrou isto?". Auditado em `CD_SECTOR_SEED`.
  - A decisão de "o que falta" é **pura** (`faltantesDoRomaneio`) e testada sem banco: `cd_sectors` é tabela **global**, sem escopo por unidade, e um teste que a limpasse derrubaria — rodando em paralelo — os setores que os outros arquivos acabaram de criar, fazendo a falha aparecer no arquivo errado. **Escrevi esse teste destrutivo primeiro e ele apagou os setores do banco de desenvolvimento**; o desenho mudou por causa disso.

## v1.106.0 — 2026-09-22 (Mutirão do setor: os produtos do CD que ninguém enxergava)
### Adicionado
- **Definir o setor de todos os produtos órfãos de uma vez** (`src/lib/stock/setor-em-lote.ts`, `src/components/products/mutirao-de-setores.tsx`). Produto de origem CD **sem setor** cai em "Sem setor cadastrado" e **nenhum separador o enxerga**: some da fila de todo mundo, sem erro nenhum. A importação por Excel escreve direto no Prisma, sem passar por `upsertProduct`, então o buraco se refaz a cada planilha nova — foi assim que mais de mil produtos chegaram lá.
  - O aviso âmbar do catálogo ganhou **"Definir setores"**: abre a lista inteira com o setor **já proposto pela regra** (a mesma da v1.105.0, calibrada contra o romaneio real do CD) e o **motivo ao lado** — "pela regra — coca cola". Corrigir mil e duzentos num modal por item é o caminho que ninguém termina.
  - **"Usar a IA nos N sem proposta"** para o que a regra não reconhece, em **batelada**: uma chamada resolve 20 produtos, até 60 por clique. Mil e duzentas idas à rede seriam caras, lentas e frágeis — uma falha no meio deixaria o mutirão pela metade sem ninguém saber onde parou. O teto por clique também deixa o **custo visível**, em vez de um botão que gasta um valor que ninguém previu; a tela diz quantos sobraram.
  - **Nada é aplicado sem confirmação**, e cada linha oferece **"Deixar sem setor"**: sem setor é melhor que com o setor errado, porque o errado some numa fila que ninguém confere, enquanto o sem setor continua aparecendo no aviso.
### Notas
- **Três conferências no momento de aplicar**, e cada uma fecha um jeito de o lote estragar dado em escala: só produto de **origem CD** (um LOCAL ficaria com setor e sem ser pedível, um estado que não quer dizer nada); só produto **ainda sem setor** (não sobrescreve quem foi corrigido à mão enquanto a tela estava aberta); e só **setor ativo** (a fila de um setor desativado não é lida por ninguém). O que não passa é **contado** — responder "900 aplicados" escondendo 12 recusados esconderia justamente os que precisam de atenção.
- A gravação é **um `updateMany` por setor**, e não um update por produto: mil produtos seriam mil idas ao banco, e numa transação só isso seguraria a conexão por minutos.
- A auditoria (`PRODUCT_SECTOR_BULK`) registra **por setor** ("Bebidas: 214 itens"), e não mil linhas de id: a linha precisa ser legível meses depois, e "para onde foi cada monte" é o que responde a pergunta.
- Na resposta da IA, o índice de cada item é **conferido contra a faixa da lista enviada**. Sem isso, um índice fora da faixa ou repetido carimbaria o setor no produto errado — e o erro só apareceria na doca.
- 24 testes novos (14 de integração, 10 de render). Tela provada por `renderToString`: a sessão do preview local expirou e eu não insiro senha em formulário.

## v1.105.0 — 2026-09-22 (Estoque operacional: bipagem, lote e validade — etapa 1 de 4)
### Adicionado
- **Módulo Estoque** (`/modulos/estoque`, `src/lib/stock/*`). Controle de prateleira pelo celular: bipar → informar o que encontrou → seguir. **Não é registro fiscal**, e o desenho inteiro sai daí.
  - **O saldo é DECLARADO, nunca deduzido.** Não há PDV integrado; inventar uma baixa por venda produziria um número exato e falso, pior que um aproximado e assumido. Toda mudança vira `StockMovement` com autor e hora.
  - **A TRATATIVA é o coração** — é ela que substitui o PDV. Quando um lote entra na faixa de alerta, o SGO pergunta e grava a resposta: ✅ Lote finalizado · 📦 Ainda possui estoque (única que pede quantidade e mantém o lote vivo) · 🗑️ Descarte/perda · 🔄 Transferido. Sem isso, ou o gerente viraria digitador de saída diária, ou o alerta repetiria a mesma pergunta para sempre sobre um lote que acabou há um mês. Respondida uma faixa, a pergunta só volta quando o lote **cruza para a faixa seguinte** (`StockLot.lastReviewBand`).
  - **Validade por LOTE, não por produto** (`StockLot`): o mesmo molho chega hoje vencendo em dezembro e na próxima entrega vencendo em fevereiro. Duas entregas do mesmo lote **somam** numa linha só — na prateleira é uma pilha, e duas linhas fariam responder a mesma pergunta duas vezes.
  - **A faixa é CALCULADA na leitura, jamais gravada**: 30 🟡 · 7 🟠 · 2 🔴 · vence hoje 🔴 · vencido ⛔. O dia vira sozinho — um status guardado diria "vence em 7 dias" três semanas depois, e o número sairia plausível (mesma armadilha da variação do gás, v1.103.0). A **antecedência do primeiro aviso é do PRODUTO** (`alertDays`, padrão 30): produto de 15 dias e produto de 6 meses não podem acender juntos. A escalada seguinte é **fixa e igual para todos** de propósito — "crítico" precisa querer dizer a mesma coisa em toda unidade. E janela curta **não cala** as faixas graves: a 2 dias do vencimento é crítico, tenha o produto a antecedência que tiver.
  - **Embalagem**: `PackType` UN/FARDO/DISPLAY + quantas unidades vêm dentro. O saldo mora **sempre em unidades** (guardar as duas grandezas seriam dois números que um dia discordam); a tela mostra as duas leituras — "5 fardos · 60 un" — e a conversão aparece **antes** de salvar. O fator vai **congelado no lote**: corrigir o cadastro não pode reescrever quanto tinha um lote de três meses atrás.
  - **Um cadastro, N códigos de barras.** Nenhuma tabela nova: `Product` já é o catálogo da rede e `ProductBarcode.code` já é `@unique`, o que torna a duplicidade impossível por construção. Código novo → o SGO oferece **vincular** ao produto existente em vez de criar um segundo cadastro (que criaria dois saldos para a mesma prateleira). A ordem da busca é o código exato primeiro e a semelhança de nome depois: o gerente está de pé no estoque, e o índice responde em milissegundos.
  - **O gerente cadastra produto novo**, da prateleira, para a rede inteira.
  - **O SETOR DO CD É SUGERIDO** (`src/lib/stock/setor-sugerido.ts` puro + `src/lib/ai/produto-setor.ts`): uma Coca é Bebidas, um chiclete é Bomboniere, uma coxinha é Salgados. **Duas camadas, e a ordem é o desenho**: a regra determinística resolve o romaneio inteiro na hora, de graça e **sem chave de IA**; a IA entra só no que sobra. Perguntar à IA o que uma tabela responde em microssegundos gastaria segundos com o gerente de pé no estoque, e deixaria o cadastro dependente de rede.
  - **A ORIGEM passou a ser DERIVADA do setor**: com setor confirmado o produto nasce `CD` e já é pedível; sem setor nasce `LOCAL` e fica só no estoque. O que ficou **inalcançável** é nascer `CD` sem setor — o item sumiria da fila de todos os separadores sem erro nenhum (defeito da v1.94.0). Não há como a tela pedir CD e esquecer o setor.
  - As regras foram **calibradas contra o romaneio real do CD**, item por item, e o teste É aquela lista. Ela ensinou três coisas que um catálogo inventado não ensinaria: **o que a coisa é vence do que ela é feita** (coxinha de requeijão é salgado, não laticínio — por comprimento de termo, "requeijão" venceria "coxinha"); **o recipiente vence o conteúdo** (forminha de papel para empada é descartável), mas **"embalagem" não entra como termo**, porque ali é unidade de medida ("12 embalagens de brigadeiro") e roubaria a confeitaria; e **o plural é a regra** ("Bolos", "Broas", "Molhos de Pimenta", "pães de sal"), o que exigiu reduzir plural dos dois lados — inclusive irregulares (pães→pão, descartáveis→descartável, que também conserta o casamento do nome do setor).
  - ⚠️ **Nenhum nome de setor está fixo no código.** Os setores são cadastrados por instalação; hoje o banco tem "Bebidas, Secos, Descartáveis" e o romaneio tem oito. Cada conceito declara os APELIDOS pelos quais o setor costuma se chamar, e o casamento é com o que está cadastrado — renomear "Secos" para "Despensa Cozinha" não quebra nada. **Conceito sem setor cadastrado não sugere**: apontar um setor "mais ou menos parecido" mandaria o produto para a fila de quem não tem o que fazer com ele.
  - A IA recebe a **lista fechada** dos setores existentes e só pode responder com um deles ou "NENHUM"; a resposta é conferida contra a lista antes de virar sugestão. Inerte sem `ANTHROPIC_API_KEY`.
- **Guia da plataforma** atualizado com o módulo (`/ajuda`), incluindo o que ele NÃO é.
### Alterado
- **`ProductOrigin` ganhou `LOCAL`** (compra direta da unidade). Era necessário: o gerente bipando uma Coca-Cola do distribuidor não tem origem nem setor do CD para informar, e produto do CD sem setor **some da fila de todos os separadores sem avisar ninguém** (v1.94.0). ⚠️ **A esteira da Fábrica/CD não mudou**, e o filtro é explícito em **dois** lugares — `listActiveProducts` (a tela de pedido) e `criarPedido` (a gravação). Filtrar só na tela deixaria a porta aberta para um item local virar um `ProductRequest` de origem que nenhuma aba trata. Os três testes disso foram **verificados reprovando** sem o filtro.
- Migração `20260922141552_estoque_operacional`: **aditiva**, sem `DROP` nem `RENAME` (2 tabelas, 3 enums, 3 colunas em `products`, 1 valor de enum).
### Notas
- 156 testes novos (26 puros de validade/embalagem, 85 de classificação de setor — o romaneio real item por item —, 34 de integração e 11 de render).
- **Fora desta etapa, por combinação**: transferência entre unidades, gancho no recebimento da Fábrica/CD, painel consolidado do administrador e IA de cadastro por FOTO do rótulo (a IA de setor entrou nesta). O valor do estoque em R$ ficou de fora porque **não existe custo por produto** em lugar nenhum do SGO — nem no catálogo, nem nas notas (que têm valor total, não por item); somar reais hoje seria inventar o número.

## v1.104.0 — 2026-09-21 (Gás: as colunas voltam a subir — preço ponderado, faixa de plausibilidade e escala dos gráficos)
### Corrigido
- 🔴 **"As colunas não estão subindo" no painel de gás.** O relato era do gráfico, mas a causa estava nos dados e atingia a tela inteira: **uma nota com preço/kg fora de qualquer faixa real**. Os três números do print fechavam a conta — preço médio de R$ 48,9914/kg ao lado de um último preço de R$ 7,0162/kg, e R$ 2.203.879 para 46 toneladas (o real seria ~R$ 300 mil): **uma nota de ~R$ 1,9 milhão com ~300 kg**, a assinatura do TOTAL da nota lançado na coluna do preço unitário. Como **todo gráfico de gás é escalado pela série**, essa nota sozinha jogava as colunas de todos os meses e as barras de todas as unidades no piso de 4px.
  - **A faixa de plausibilidade** (`precoImplausivel`, teto `GAS_MAX_PRICE_KG` padrão **R$ 30,00/kg**, Admin ajusta no próprio painel): recusa o lançamento manual, a **correção** de lançamento e a linha da **importação por planilha**. O teto não julga se a compra foi cara — ele separa preço de **QUILO** de preço de **OUTRA COISA**: R$ 293 é o botijão P45 inteiro, milhares é o total da nota. É ~4,5× o preço da rede, então nada legítimo chega perto. A recusa **diz o que conferir** ("a quantidade está em KG? o valor é o total da nota?"), porque "inválido" faria reimportar igual.
  - **A importação em lote era a porta aberta**: o modelo diz "Preço unitário = preço POR KG", mas nada verificava — e ali o erro é pior, porque o import ainda **MULTIPLICA** o preço pela quantidade. Agora a linha sai como ERRO **na prévia**, antes de gravar.
  - **As notas já gravadas saem NOMEADAS**: aviso vermelho no topo do painel com unidade, data, preço, kg e valor de cada uma, e o caminho do conserto (corrigir kg/valor no Histórico). Antes a tela apenas ficava estranha e não dizia por quê. **Nada é alterado ou excluído no banco** — quem corrige é a pessoa, pela tela que já existia.
- **O preço médio/kg do painel era uma média SIMPLES dos preços.** Mesmo erro do ticket médio consolidado, e igualmente plausível na tela: dava o mesmo peso a uma compra de 30 kg e a uma de 600 kg. Passou a ser **ponderado** (valor ÷ kg, `mediaPonderada`) no cartão do topo, **por unidade**, **por fornecedor** e no **preço do mês** da tendência. Mín/máx continuam sendo os preços das notas — são as pontas, não médias.
- **Os gráficos de preço não mostravam variação, mesmo com dado limpo.** As barras iam de **zero** ao máximo da série; como o gás varia de R$ 6,46 a R$ 7,02, a menor coluna já tinha **92%** da altura da maior — o gráfico que existe para mostrar variação era justamente o que a escondia. A escala passou a ir do menor ao maior da série (com 20% de folga embaixo), o que também tira o poder de uma nota fora de faixa achatar as outras. Série estável cai em meia altura: não há variação a mostrar, e nem "despencou" nem "disparou".
- **O "último preço/kg" dependia da ordem em que o banco devolvia as linhas.** O desempate era `date >=` e a consulta não ordenava por `createdAt` — com **quatro notas no mesmo 23/07** (é o caso do arquivo real) o número podia mudar entre duas leituras da mesma tela. O `ORDER BY` ganhou o desempate e a agregação passou a usar `ordemCronologica`, a mesma da cadeia de variação.
- 24 testes novos (13 puros + 11 de integração), mais 3 na prévia da importação. Verificado que o caso do preço ponderado **reprova** o código anterior. O caso do desempate **não reproduz** a falha (ela é não-determinística por natureza) e está escrito para fixar o contrato — o comentário do teste diz isso.

## v1.103.0 — 2026-09-21 (Gás: variação recalculada sobre todo o histórico + relatório por unidade)

A variação do preço/kg era calculada **uma vez**, no lançamento, e gravada em `prevPricePerKg` /
`variationPct`. Duas coisas quebravam esse retrato, e as duas em silêncio.

### Os dois defeitos

**Nota retroativa comparava com o futuro.** A referência era *"a nota mais recente da unidade"*
(`orderBy operationalDate desc`), não a nota **anterior** à que estava entrando. Lançar hoje uma
compra de junho comparava junho com julho — e as notas de julho continuavam apontando para maio,
como se junho não existisse.

**Correção de data não recalculava nada.** `editEntryDate` troca o `operationalDate` e mais nada. É o
caso do print: a nota com "Data corrigida por Marcelo Teles" ficou **sem variação nenhuma**, e as
vizinhas seguiram comparando com quem já não era mais vizinho.

### A saída foi parar de guardar

Variação é função da **série ordenada**: quem pergunta, calcula (`src/lib/gas/variacao.ts`). Assim a
correção de data se resolve sozinha — não existe gatilho para alguém esquecer de chamar, que é
exatamente como os dois defeitos nasceram.

A ordem é data e, no mesmo dia, ordem de lançamento: no arquivo real há **quatro notas no mesmo
23/07**, e sem desempate estável a variação de cada uma mudaria entre duas leituras da mesma tela.

`alerted` continua gravado de propósito — ele não é "a variação desta nota", é o **fato** de um
alerta ter sido disparado naquele dia. Recalcular um fato do passado seria reescrever história.

### Relatório por unidade

`/modulos/gas/relatorio` (mesmo endereço) com filtro de período: por unidade traz notas, kg, valor,
preço médio/kg, menor, maior, último e variação do período; clicar na unidade abre **todas as notas**
dela. Consolidado da rede no rodapé, exportação em **Excel** (resumo + detalhamento no mesmo arquivo)
e **PDF** pela impressão.

⚠️ **O preço médio/kg é PONDERADO** — valor total ÷ kg totais, não a média dos preços das notas. É o
mesmo erro do ticket médio consolidado e sai igualmente plausível: a média simples dá o mesmo peso a
uma compra de 30 kg e a uma de 600 kg. A tela diz isso em texto.

A **âncora** é o que faz o filtro de período ser honesto: busca-se também a última nota *anterior* ao
período, só para a primeira linha ter contra o quê comparar. Sem ela, a variação de uma nota mudaria
conforme o período escolhido — e dois relatórios da mesma nota diriam números diferentes. Há teste
para exatamente isso.

### Achado no caminho

A tela quebrava com período sem data final: eu passava string vazia ao `PeriodPicker` e o `DatePicker`
de dentro dele estourava em `parseISO('')`, derrubando a página inteira. Período aberto agora vira
**hoje**.

**Nada foi alterado ou excluído no banco.** As colunas gravadas continuam lá (são o retrato do
lançamento e alimentam o alerta do momento); o que mudou é que a exibição deixou de lê-las.

---

## v1.102.0 — 2026-09-21 (Acabamento visual — modernização leve, identidade bordô intacta)

Nenhuma tela mudou de lugar, nenhum dado mudou de nome, nenhuma rota mudou. O que mudou é o
**acabamento**: elevação, crachás, hierarquia e o estado ativo do menu.

O SGO dos postos foi referência de **acabamento**, não de paleta. A identidade continua vinho/bordô
— e agora há teste travando isso (`tests/identidade-visual.test.ts`), porque o risco é silencioso:
quase todo painel de mercado é azul, `info` (azul) **é** um token válido do sistema, e trocar a marca
por ele não quebraria lint nem guard de paleta.

### Elevação virou token

Três sombras no design system — `card` (repouso), `card-hover` e `pop` (mega menu) — e as três
discretas: o cartão já se separa do canvas pela borda, e a sombra só tira a sensação de adesivo
colado. Sombra forte num painel de dez cartões é sujeira, não modernidade. **Zeram na impressão**: no
papel a sombra vira borrão cinza.

### Menu superior

O item ativo virou **pílula de tinta bordô**, no lugar do sublinhado de 2px colado na borda da barra
— era o risco embaixo que dava cara de barra de sistema antigo. O hover usa a mesma tinta, mais
clara: o destino do ponteiro fica óbvio sem introduzir um cinza que não existe em lugar nenhum. O
mega menu trocou `shadow-lg` do Tailwind pela sombra do sistema.

### Cartões do Dashboard

Ganharam **chip de ícone** (o cue mais forte do acabamento moderno), mais respiro (`p-3` → `p-4`) e
mudança de sombra no hover — que é o que diz "isto é clicável" sem gastar mais uma cor. O chip segue
o tom do cartão e o **padrão é a marca**: vermelho e âmbar ficam para o que está de fato fora do
lugar.

### "Precisa da sua atenção"

O rótulo (`Parada`, `Atrasado`, `Sem lançamento`) **subiu para a primeira linha e virou crachá**.
Embaixo, em caixa alta e cinza, ele tinha peso de legenda mas ocupava o lugar da informação, e a
segunda linha ficava com três coisas concorrendo. Nada foi removido: quando, ação e unidade
continuam todos lá.

Os crachás ganharam um anel interno de 1px na própria cor: sobre `surface` os fundos de status são
claríssimos e a pílula sumia, virando texto colorido solto.

### O que NÃO mudou

Estrutura das páginas, nomes de abas, lógica dos dashboards, permissões, rotas e regras de negócio.

---

## v1.101.2 — 2026-09-21 (Mapa de Funções: "Necessário 24 horas" vira escolha, e não herança)

Toda função aparecia exigindo cobertura **24 horas**, e cadastrar `06:40–15:00` era recusado por
conflito com `00:00–24:00` — sem saída pela tela.

### A causa não era o cálculo

Faixas que **encostam** já eram aceitas (`06:40–15:00` e `15:00–23:40` convivem, porque a faixa é
`[início, fim)`), faixa que cruza a meia-noite já funcionava, e setor sem faixa já ficava *sem
exigência* em vez de "sem cobertura". Também não havia preenchimento automático rodando.

O que havia era a **migração da v1.84.0**: ao substituir o antigo `Sector.minHeadcount` ela converteu
cada setor numa faixa `00:00–24:00`, "para não mudar nada no dia da subida". O efeito colateral só
aparece em uso — a faixa de dia inteiro ocupa os 1440 minutos, então **qualquer** horário específico
colide com ela, e a tela de adicionar não oferecia caminho de volta.

### Agora

**"Necessário 24 horas" é uma caixa de marcar** dentro do setor. Marcar **substitui** as faixas dele
(pedir 24 horas e manter uma faixa das 10h às 15h seria pedir duas coisas, e a segunda ficaria
inerte); desmarcar apaga só a faixa de dia inteiro e deixa o setor **sem exigência** até alguém
cadastrar as faixas — "não é 24 horas" não diz qual é o horário, e inventar um seria pior do que não
ter nenhum.

A recusa por conflito com a faixa de dia inteiro passou a **apontar a saída** em vez de dizer
"conflito de horário": mandava procurar uma sobreposição que não dá para enxergar.

As faixas ganharam **editar** (antes só dava para apagar e recadastrar) e a dica passou a dizer os
dois casos que parecem erro e não são: faixa que encosta na outra e faixa que atravessa a meia-noite.

### No painel

Funções **sem necessidade naquele horário ficam escondidas**, com um botão
`Mostrar funções fora do horário (N)`. Uma função sem faixa às 2h não está descoberta — ela não opera
àquela hora; mostrá-la junto das que importam ensina a varrer a tela, e é assim que o cartão
realmente vermelho passa despercebido. O rodapé do cartão passou de "sem faixa cadastrada" para
**"Sem necessidade neste horário"**.

⚠️ **Nada foi apagado do banco.** Os `00:00–24:00` herdados continuam lá: alguns são legítimos (Caixa
e Balcão de uma unidade 24 horas). Quem precisa de horário específico desmarca a caixa naquele setor
— uma vez, por função.

---

## v1.101.0 — 2026-09-21 (Módulo Ticket Médio — acompanhamento mensal das churrascarias)

Importar a planilha do mês → conferir → gravar → cobrar quem falta → consolidar.

### A planilha não é um resumo

A "Relação de Cupons SAT/NFC-e" do Teknisa tem **uma linha por cupom** — 7.499 no arquivo de agosto.
Não existe nela um campo "quantidade de cupons" nem um total de vendas para copiar: quem soma é o
SGO. As linhas "Total (Data:…)" que o relatório intercala vêm com as colunas de valor **vazias**.

Do arquivo real: 7.457 cupons válidos, venda R$ 441.576,85, desconto R$ 8.708,97 → receita
R$ 432.867,88, ticket **R$ 58,05**.

**Cupom cancelado não entra.** Eram 8, R$ 728,15 em venda. Cancelado não é venda, e somá-lo inflaria
receita e ticket. Os descartados são contados por status e mostrados na prévia — descartar em
silêncio e incluir em silêncio são o mesmo erro em direções opostas.

As colunas são achadas **pelo nome**, não pela posição: relatório exportado com um título acima
quebraria a posição fixa somando a coluna errada, sem erro nenhum.

### As três regras

1. `RECEITA = Vr. Venda − Vr. Desc.` (o desconto sai da venda)
2. `TICKET = Receita ÷ Cupons` (nunca venda ÷ cupons)
3. `CONSOLIDADO = Σreceita ÷ Σcupons` — **não** a média dos tickets das unidades

A terceira é a mais traiçoeira porque o número sai plausível: com A (R$ 100.000/2.000) e B
(R$ 300.000/5.000), a média simples dá R$ 55,00 e o correto é R$ 57,14. A média dá o mesmo peso a
uma unidade de 2.000 cupons e a uma de 50.000. A frase está escrita na própria tela, e há teste.

Acréscimo e gorjeta **não** entram na receita (a regra é venda − desconto), mas quando existem na
planilha a prévia avisa — a regra descarta, e esconder o descarte seria outra coisa.

### Quem participa é configuração do módulo

O SGO **não tem no cadastro** nada que diga "isto é uma churrascaria": nome não serve, razão social
não serve (várias unidades dividem a mesma) e CNPJ não serve. Então nada é inferido —
`/configuracoes/ticket-medio` é uma lista de caixas que o Admin marca, gravando o **id real** da
unidade já cadastrada. Nenhum cadastro novo de unidade, nenhuma coluna nova na `Unit`.

**Unidade nova nasce fora.** É o que impede o CD ou a lanchonete caírem no consolidado.

A participação tem **vigência** (`TicketMediaParticipation`, com `startsAt`/`endsAt` em "AAAA-MM"), e
não um booleano: tirar a unidade do controle em setembro não pode mudar o consolidado de janeiro.
São várias linhas por unidade porque a participação pode ser interrompida e retomada — com uma só,
uma unidade que saiu em setembro e voltou em novembro apareceria como pendente em setembro e
outubro, meses em que não participava.

### Importação em duas etapas

A prévia **não grava**, e a confirmação **lê o arquivo de novo**: devolver ao servidor os totais que
a prévia calculou seria confiar num número que passou pelo navegador.

Recusas com mensagem própria: mês trocado (o SGO lê a data dos cupons — importar agosto como
setembro é o engano mais provável da rotina, e o total sai plausível), unidade que não participa da
competência, planilha sem as colunas necessárias, e **duplicidade** — que nunca sobrescreve calada.
Substituir exige a mesma permissão de administrar o módulo, e grava quem/quando/qual arquivo na
linha e na Auditoria.

Receita e ticket **não são colunas** no banco: saem de cupons, venda e desconto. Total gravado é
total que um dia discorda das parcelas.

### Na tela

Status do fechamento **antes** dos números (ler "R$ 58,05" sem saber que falta uma unidade é ler um
número que vai mudar): parcial diz o nome de quem falta; completo diz que fechou. Tabela por unidade
com variação contra o mês anterior, linha de consolidado, evolução em barras.

A comparação com o mês anterior usa **só as unidades presentes nos dois meses** — somar um mês cheio
contra um mês anterior incompleto acusaria uma queda que é só de importação faltando.

O seletor do módulo diz **"Consolidado das churrascarias"**, e não "Toda a Rede": a rede tem CD,
lanchonete e produtos, e usar a mesma palavra do seletor global faria o número parecer incluir tudo.

**O cartão do Dashboard fica no mês corrente**, com o mês escrito nele. Consequência a conhecer: a
planilha de um mês só sai depois que ele fecha, então no começo de cada mês o cartão mostra "–" e
"0 de N importadas" até a primeira entrar — leitura correta do mês corrente, e a cobrança em si. O
que ele não faz é escorregar para o mês passado, que seria mostrar um fechamento no lugar do mês que
está sendo perguntado. Eu havia entregado a alternativa (último mês com lançamento) e o Pedro
manteve o mês corrente; há teste travando as duas pontas.

---

## v1.100.2 — 2026-09-18 (Separador do CD: "Romaneio para imprimir" dava 404)

O separador abria o pedido, clicava em **Romaneio para imprimir** e caía num 404 — em cima do pedido
que ele tinha acabado de abrir. Valia para **todo separador e todo pedido**.

A página do romaneio do CD carregava o pedido por `getPedido`, que pede acesso à **unidade**. Só que
o separador não tem unidade nenhuma: desde a v1.92.0 ele é cadastrado por **setor do CD**, porque o
CD atende a rede toda. `canAccessUnit` então recusava tudo e a página caía em `notFound()`.

A porta passou a ser a do setor, e por construção: `getRomaneioDoCd` pergunta a
`getPedidoParaSeparar` — a mesma função que decide se a tela de separação abre. **Quem consegue
abrir o pedido consegue imprimir o romaneio dele, sempre.** Escrever uma segunda regra equivalente
traria o mesmo 404 de volta por outro caminho assim que as duas divergissem.

O conteúdo continua sendo a **carga inteira**, não só o setor de quem imprime: é a folha conferida
na doca, com a mercadoria já reunida. O recorte por setor existe para ninguém separar a lista do
colega por engano — não para esconder o que vai no mesmo caminhão.

`getPedido` foi dividida em porta (unidade) e montagem. A parte sem escopo chama-se
`carregarPedidoSemEscopoDeUnidade`, com nome longo de propósito: ela não decide acesso nenhum e só
deve ser chamada por quem já decidiu por outra porta. O romaneio do gerente e a tela de pedido
seguem barrados por unidade — verificado em teste.

Cinco casos novos em `tests/pedidos-separacao.integration.test.ts`, e verificado que **três deles
reprovam** o código anterior.

---

## v1.100.1 — 2026-09-18 (Relatório impresso saía em folha em branco)

Gerar o PDF de qualquer tela do sistema produzia um arquivo com o número certo de páginas e **nada
escrito**. Não era texto branco sobre papel branco: no PDF gerado não havia operador de desenho de
texto ALGUM — 73 páginas, zero.

A causa são as animações de entrada. Elas usam `animation-fill-mode: both`, que é o certo na tela:
antes de a animação começar o elemento já assume o primeiro quadro, e nada pisca. Só que o primeiro
quadro de `sgo-page-emerge` é `opacity: 0`, e o de `sgo-page-push` está deslocado 100% para fora da
página. Ao imprimir, o Chrome monta um documento novo — as animações voltam ao tempo zero e o papel
não roda quadro nenhum, então o `both` congela o conteúdo no quadro inicial: invisível. Como
`.sgo-page-enter` envolve toda tela do grupo (app) (`src/app/(app)/template.tsx`), valia para o
sistema inteiro, em qualquer tema e em qualquer relatório.

`@media print` passa a desligar animação e transição para todo elemento. O seletor é **universal de
propósito**: listar as classes de hoje deixaria a armadilha armada para a próxima animação de
entrada, que nasceria imprimindo em branco do mesmo jeito.

Por que passou pela revisão: na tela está tudo perfeito, `opacity` e `transform` não alteram o
layout (daí a contagem de páginas sair certa) e nenhum teste abre um PDF.
`tests/impressao-sem-animacao.test.ts` trava a regra — verificado que ele falha quando o bloco de
impressão é removido.

Não confundir com a v1.95.0: lá o defeito era real, mas outro (tema escuro pintando texto claro em
papel branco) e atingia só quem usava o sistema no escuro. Esta segunda causa atingia todo mundo, e
estava por baixo da primeira.

⚠️ Este CHANGELOG estava parado na v1.90.0: as versões 1.91 a 1.100 foram registradas só na tabela
de status do `CLAUDE.md`.

---

## v1.90.0 — 2026-09-16 (Pedidos Internos: aviso de falta, pedido em andamento e histórico)

Os quatro pontos da especificação que ainda não tinham sido feitos.

### O gerente fica sabendo da falta — na hora certa

Antes, a única notícia que ele recebia do CD era "começou a separar". A falta ele descobria quando a
carga chegava na unidade, sem tempo de comprar fora ou pedir a outra unidade.

O **quando** foi a decisão que deu forma a isto. A cada item seria spam, e o sino passaria a ser
ignorado. Só no fim do pedido inteiro chegaria tarde. O aviso sai **quando cada setor termina a parte
dele** — o primeiro instante em que a falta é definitiva e ainda dá para reagir —, com **todas as
faltas daquele setor numa notificação só**, dizendo de qual setor se trata. Corrigir um item num setor
que já estava pronto não avisa de novo: senão cada correção de digitação tocaria o sino.

### O pedido em andamento saiu da lista e virou destaque

Quem abre a tela com pedido aberto quer saber **onde ele está** antes de fazer outro. Agora há um
cartão no topo com a etiqueta, a situação, a barra de progresso ("12/20 itens separados") e
"Acompanhar". Pedido concluído não ocupa esse espaço — volta para a lista, como histórico.

### Histórico com filtros

`/modulos/produtos/historico`: unidade, produto, período, situação e quem pediu. Responde o que a
lista dos últimos cinco não responde — quando foi a última vez que pedimos muçarela, quantos pedidos
fecharam com divergência no mês, o que a Moreira pediu em agosto.

O filtro de produto casa o **nome congelado no item**, não o id: é o que mantém o pedido antigo
encontrável depois de o produto ser renomeado ou sair do catálogo. Os filtros viajam na URL, então o
resultado é compartilhável e volta igual no botão "voltar".

### "O pedido chegou completo?"

Declaração de quem recebeu na doca, no fim da conferência. Fica **ao lado** do que o sistema calcula
(faltas do CD + divergências apontadas), não no lugar: as duas podem discordar — o CD marcou falta mas
mandou assim mesmo, ou veio item que ninguém apontou — e nessa hora a palavra de quem conferiu é o
registro que vale numa cobrança.

### Detalhes

- Migração **aditiva**: `product_requests.receiptComplete BOOLEAN`.
- 8 testes novos. O aviso de falta é coberto nos quatro casos que importam: setor incompleto não avisa,
  duas faltas viram um aviso só, setor sem falta não incomoda ninguém, e correção em setor pronto não
  repete o aviso.

---
## v1.89.0 — 2026-09-16 (Pedidos Internos: quatro acertos contra a especificação)

Revisão da especificação escrita contra o que foi entregue nas quatro entregas. Quatro pontos não
tinham sido feitos como pedido — três por esquecimento, um por decisão minha que contrariou o texto.

### O romaneio agora diz o que é

A folha que viaja com a carga tem itens, quantidades e duas assinaturas — a cara de uma nota. Passa a
sair impresso **"documento interno de controle operacional — sem valor fiscal"**. Sem essa linha,
alguém de boa-fé arquiva o papel como documento fiscal, e ele passa a valer o que não vale.

### O CD é avisado quando a carga chega CERTO

Antes, só a divergência gerava aviso — decisão minha, com o raciocínio de que "pedido que chegou certo
não é notícia". Estava errado: para quem despachou, a carga só termina quando alguém do outro lado
confirma que chegou. Sem esse retorno ela fica em aberto na cabeça de quem carregou o caminhão, e a
checagem volta a ser por telefone — que é o que este módulo veio encerrar. O aviso diz **qual unidade**
recebeu, porque o CD despacha para várias no mesmo dia.

### O pedido ganhou etiqueta

`PED-2026-001245` em vez de "nº 1245". O número é sequencial **por unidade**, então "nº 12" existe em
Moreira e em Jardim Teresópolis ao mesmo tempo — no papel e no telefonema isso vira confusão. Ano de
referência (o do pedido, não o de hoje) e largura fixa, que ordena certo e não dança quando o número
passa de 999.

### Dez motivos de divergência, não sete

Entraram **embalagem danificada**, **produto estragado** e **qualidade ruim**. A avaria da embalagem é
separada da avaria do produto de propósito: caixa amassada com produto íntegro se resolve com o
transporte, mercadoria estragada se resolve com o fornecedor. Juntar as duas num motivo só apagaria
essa diferença justamente no dado que serve para cobrar alguém.

### Detalhes

- 12 testes novos. O da notificação foi verificado desligando o aviso: quebra com `expected 1 to be 2`.
- `numero-do-pedido.ts` sem import nenhum — a tela do gerente é componente cliente.
- Sem migração.

---
## v1.88.0 — 2026-09-15 (Pedidos Internos: envio, recebimento e histórico — entrega 4 de 4)

### A discussão que essa entrega encerra

"Mandei tudo" contra "chegou faltando", por telefone, sem registro de nenhum dos dois lados. Agora as
duas versões ficam gravadas lado a lado: o que o CD **separou** e o que a unidade **recebeu**. Quando
divergem, o pedido fecha como **Concluído com divergência** e quem deu saída na carga é avisado — a
reclamação chega ao CD em vez de morrer num caderno da unidade.

### O CD dá saída

Com todos os setores prontos, aparece **Confirmar envio para a unidade**, com espaço para uma
observação do CD. Enquanto falta item — de qualquer setor — a tela **diz quantos faltam** em vez de
esconder o botão: o separador que terminou a parte dele precisa saber que está esperando outro setor,
e não que o sistema quebrou. Depois do envio, a separação vira registro e não muda mais.

### A unidade confere

A conferência **começa em "tudo certo"** e o gerente aponta só a exceção — motivo, detalhe e foto
tirada na hora. O caminho inverso (marcar item por item o que chegou bem) viraria trinta toques para
dizer "nada aconteceu", e a conferência simplesmente não seria feita.

Cada item mostra **o que o CD separou**, não só o que foi pedido: é contra esse número que se confere,
e o que o CD já marcou como falta não é surpresa na doca. A divergência **não impede** fechar o pedido.

### O romaneio

A folha que viaja com a carga, agrupada **por setor do CD** — é assim que ela foi montada e é assim que
chega empilhada. Traz quadradinho para conferir na caneta e repete no fim **o que saiu incompleto, com
o motivo**: omitir a falta faria a unidade procurar no caminhão um item que o CD já sabia que não tinha.
É a **mesma folha** para os dois lados — dois romaneios divergiriam com o tempo, e conferir carga contra
papéis diferentes é pior do que não conferir.

### Acompanhar e repetir

O pedido ganhou tela própria com **linha do tempo** (pedido → separação → envio → recebimento). As
quatro etapas aparecem sempre, inclusive as que ainda não aconteceram: "onde está meu pedido?" é a
pergunta que traz o gerente ali, e o vazio com rótulo responde melhor do que a etapa ausente.

**Repetir** preenche o carrinho com os itens do pedido anterior — o gerente ainda revisa e envia.
Produto que saiu do catálogo fica de fora e a tela **diz qual foi**, em vez de devolver uma lista menor
em silêncio.

### Detalhes

- Duas rotas separadas (`/api/products/envio` e `/api/products/recebimento`) porque a matriz cobra
  módulos diferentes dos dois lados: dar saída é do CD, conferir é da unidade.
- O caminho da foto é o que o **servidor** salvou; o que o cliente mandar em `photo` é ignorado.
- Refazer a conferência limpa o apontamento retirado — senão a marca antiga sobraria no banco.
- 30 testes novos. Um deles achou uma falha real: `divergenciaLabel` devolve o próprio código quando
  não conhece (para motivo antigo não sumir da tela), o que o tornava inútil como validador — a
  validação virou `ehDivergencia`, com verificação de verdade.
- Sem migração: os campos desta perna já tinham entrado no schema na entrega 1.

---
## v1.87.0 — 2026-09-15 (Pedidos Internos: a tela do separador — entrega 3 de 4)

### Quem separa trabalha de pé, num corredor

O separador do CD entra e cai direto na **fila do setor dele** (`/modulos/separacao`): Novos, Em
andamento e Separados, os mais antigos em cima. Pedido sem item do setor dele **não aparece** —
e por isso um pedido só de bebidas nunca fica esperando o separador de secos.

Dentro do pedido: um item por cartão, `[-] [+]` grandes, **Confirmar separado** e **Informar falta**.

### Duas regras deram forma a tudo

**1. Cada item é gravado na hora.** Não existe "salvar no fim". O celular trava, o sinal cai no
corredor, a tela bloqueia — e o que já foi conferido está no banco. Voltar é continuar de onde parou.

**2. Ninguém sobrescreve ninguém em silêncio.** Dois separadores do mesmo setor abrindo o mesmo
pedido é rotina. Antes, o segundo a gravar apagaria o trabalho do primeiro sem erro nenhum. Agora a
segunda gravação **para** e devolve **quem mexeu, quanto registrou e quando** (HTTP 409); a tela
pergunta *manter* ou *sobrescrever*, e quem está ali decide. Corrigir o próprio lançamento não
pergunta nada.

### Falta é informação, não bloqueio

Separar menos exige **motivo** (sem estoque, quantidade insuficiente, avariado, aguardando reposição,
outro) e **não impede** concluir o setor. Zero com motivo é o item que não saiu. A unidade passa a
ver exatamente o que não veio e por quê, em vez de só receber a menos.

### O status do pedido segue os itens

`ENVIADO_CD` → `SEPARANDO` no primeiro item tocado → `PRONTO_ENVIO` quando **todos** os itens foram
tocados. A conta é sobre os itens que o pedido tem, não sobre os quatro setores do CD. O gerente é
notificado **uma única vez**, quando a separação começa — avisar a cada item encheria o sino dele e
faria ignorar o aviso que importa.

Pedido já enviado à unidade abre em **leitura**: mexer nele reescreveria o que a unidade recebeu.

### Detalhes

- Perfil **Separador CD** cai em `/modulos/separacao` ao entrar (dashboard e guarda de rota).
- `/api/products/separacao` entrou na matriz (`PRODUCT_SEPARATION`, exige Editar); o servidor também
  confere o setor do usuário em cada função — ADMIN/CEO enxergam todos os setores.
- `separacao-motivos.ts` guarda a lista de motivos **sem import nenhum**: a tela precisa dela e
  `separacao.ts` puxa o Prisma. Foi essa fronteira que derrubou o deploy da v1.77.0.
- 22 testes novos (17 de regra + 5 de tela). A guarda de sobrescrita foi verificada desligando-a:
  o teste quebra.
- Guia de treinamento ganhou a seção "Separação de pedidos (CD)".

---
## v1.86.0 — 2026-09-15 (Pedidos Internos: a tela do gerente — entrega 2 de 4)

### O desenho antigo era o problema

A tela abria com a **lista inteira de produtos** e um `- 0 +` em cada linha. No celular, no meio
do salão, isso é rolagem infinita e toque errado. Agora ela abre com **um botão**, e os produtos
entram um a um.

Fluxo: **Iniciar pedido → adicionar (câmera ou busca) → revisar → enviar**, com a barra do
carrinho fixa no rodapé — a lista rola, ela não.

### Câmera

O leitor de código de barras **já existia** no módulo de Notas, preso ao formato de nota fiscal
(chave de 44 dígitos). Em vez de duplicar a máquina de câmera — que é a parte difícil e a que mais
varia entre aparelhos — ele ganhou uma propriedade `parse` opcional, com o comportamento antigo
como padrão. Notas não muda em nada.

**Código não reconhecido** abre o fluxo manual: localizar o produto e escolher entre **Associar**
(fica no cadastro) ou **Só desta vez**. Associar é permanente e vale para a rede inteira, então
fica atrás do direito de editar o catálogo — não do de fazer pedido. Código que já pertence a
outro produto é recusado **dizendo de quem é**: quase sempre é o outro cadastro que está errado.

### Busca

Por nome, categoria ou código de barras, **ignorando acento e caixa** — "mucarela" acha
"Muçarela". Com 400 produtos, "arroz" traz dezenas, e o que o gerente quer é quase sempre o que
**começa** com a palavra: por isso a ordem é código exato → início do nome → nome no meio →
categoria. Pedaço de código **não** casa: "789" traria meio catálogo.

### Sugestão pelo histórico

Sem IA externa: a informação já está no banco, e uma chamada externa acrescentaria custo, latência
e uma dependência que pode cair no meio do turno.

A quantidade sugerida é a **mediana**, não a média. Um pedido atípico (a festa, o mutirão) puxa a
média para cima e a sugestão passa a mandar pedir demais **todo mês**. E o produto precisa ter
aparecido em **pelo menos dois** dos últimos pedidos — um item pedido uma vez só não é rotina.

A tela mostra **de onde veio o número** ("normalmente 4 caixas · últimos: 4 | 5 | 4"): sugestão sem
origem é palpite, e ninguém confia num palpite para pedir quatro caixas de muçarela.

### Cobertura

24 casos novos (**1025** no total). A busca e a mediana são **puras** e testadas sem tela; os de
render medem o que aparece **antes** de o gerente pedir para ver — inclusive que a lista de
produtos **não** está na tela inicial, que era o defeito de origem.

### Falta

Entrega 3: a tela do separador (item a item, salvamento imediato, faltas). Entrega 4: PDF,
confirmação de envio, conferência de recebimento e as notificações nos dois sentidos.

---
## v1.85.0 — 2026-09-15 (Pedidos Internos: a base — entrega 1 de 4)

Refino da Solicitação de Produtos. **Esta entrega é a base**: modelo, perfil e divisão por setor.
As telas vêm nas próximas — gerente (2), separador (3), PDF/conferência/notificações (4).

### O que existia

Um pedido por origem, com os itens dentro de um **campo JSON** e o status numa string livre. Sem
setor do CD, sem separação por item, sem perfil de separador, com **um** código de barras por
produto.

### A mudança estrutural: o item virou LINHA

`ProductRequestItem` — uma linha por produto do pedido, com snapshot de nome, categoria, medida e
**setor do CD congelado**. É o que permite quatro setores trabalharem no mesmo pedido ao mesmo
tempo: com os itens num JSON único, duas confirmações simultâneas **sobrescreviam uma à outra em
silêncio**, e o trabalho de alguém sumia sem erro nenhum.

### O resto da base

- **`CdSector`** — os setores do CD, configuráveis. Nascem quatro (Bebidas, Secos, Refrigerados,
  Descartáveis); nada no código depende desse número.
- **`Product.cdSectorId`** — o produto sabe quem o separa, e é isso que divide o pedido sem o
  gerente escolher nada. **Produto sem setor não derruba o pedido**: cai num balde "Sem setor
  cadastrado", porque recusar o pedido inteiro por um cadastro incompleto do CD puniria a unidade.
- **`ProductBarcode`** — vários códigos por produto (o mesmo item chega com código diferente
  conforme a remessa). O código que já existia virou o primeiro da lista.
- **Perfil `SEPARATOR`**, nos moldes do CAIXA: nasce fechado, só com a Separação e a Ajuda. O
  **setor vem do cadastro do usuário**, nunca de um seletor na tela.
- **Status** no vocabulário do fluxo: Rascunho → Enviado ao CD → Separação em andamento → Pronto
  para envio → Enviado para a unidade → Concluído / Concluído com divergência.

### Um defeito que só a produção teria mostrado

A migração copia o `productId` do JSON para uma coluna que **agora tem chave estrangeira**. Testei
com dado no formato real e a migração **falhou**: pedido antigo apontando para produto já apagado
violaria a FK e derrubaria a migração inteira em produção. O banco de dev, praticamente vazio,
nunca teria mostrado isso.

Corrigido: o `productId` só é copiado se o produto ainda existir — senão fica nulo, e o nome
continua no snapshot. Provado: 3 itens convertidos, o do produto apagado com `productId` nulo, e
JSON que não é array não insere nada em vez de derrubar a migração.

### Um teste meu que passava na primeira rodada e falhava na segunda

A limpeza do `permissions-submodules` cobria só as abas da Minha área. Quando a v1.77.0
acrescentou o caso que liga o "Editar" de `MANAGER_SCHEDULE`, **a linha ficava no banco** e a
execução seguinte começava com o gerente já podendo lançar. Reproduzido rodando o arquivo duas
vezes; corrigido e conferido em três rodadas seguidas, e a suíte inteira rodada **duas vezes**.

### Cobertura

18 casos novos (**1001** no total): o item virando linha, o snapshot que sobrevive ao rename, o
setor congelado que não se move quando o produto muda de setor depois, o produto sem setor, as
quatro situações do setor dentro do pedido, e o separador enxergando **só** o setor dele.

---
## v1.84.0 — 2026-09-15 (Mapa de Funções: necessidade por faixa de horário)

### O defeito que estava no schema, escrito com todas as letras

`Sector.minHeadcount` era descrito como *"meta de pessoas **por turno**"*, e a cobertura era
calculada por coluna de turno. O efeito: uma unidade com quatro turnos cadastrados passava a
"precisar" de **quatro vezes** o mínimo, sem ninguém ter pedido isso. E não havia como dizer que
a cozinha precisa de 3 pessoas de manhã e 1 de madrugada.

### O conceito novo, separado em três

- **Turno do funcionário** — o horário em que ele trabalha.
- **Setor** — onde ele está alocado.
- **Necessidade do setor** — quantas pessoas aquele setor precisa **numa faixa de horário**.

O turno deixou de criar exigência. Ele responde uma pergunta só: *essa pessoa está trabalhando
neste horário?* Depois disso, o setor dela recebe a contagem.

### Cadastro

Dentro do setor, **Necessidade por horário**, com `+ Adicionar faixa de horário`. O resumo saiu de
`Cozinha (mín. 1)` para `Cozinha · 3 faixas configuradas`.

- **Faixa que atravessa a meia-noite é caso de uso, não erro**: `22:00 → 06:00` vale das 22h às 6h
  do dia seguinte.
- **Sobreposição é recusada**, e a mensagem **cita a faixa conflitante** — "entra em conflito" sem
  dizer com o quê obriga a pessoa a adivinhar qual mexer.
- Setor **sem faixa** naquele horário fica ⚪ **Sem exigência**: é a unidade não operando ali, e
  alertar seria cobrar por algo que ninguém combinou.

### No Mapa

Cobertura no horário analisado, com card que **explica a própria cor**: além de `🟡 2/3`, mostra
*"faixa atual 06:00–14:00 · necessidade 3"*. Mais: excedente (`+2 acima do mínimo`), alerta do que
está abaixo do mínimo, **sugestão de realocação** quando há sobra num setor e falta em outro (só
sugestão — nada é movido), e **Visão do dia**, com os intervalos em que cada setor fica descoberto.

### A migração não muda nada no dia da subida

Cada setor com mínimo > 0 ganhou **uma faixa 00:00–24:00** com o mesmo número. Verificado: 3
setores, 3 faixas convertidas. Dividir a faixa é o que passa a ser possível.

### Cobertura

51 casos novos (983 no total). A lógica das faixas é **pura** de propósito — só aritmética de
minutos — porque é onde mora o risco: a faixa que vira a meia-noite e a sobreposição, que tornaria
a necessidade ambígua **sem nada aparecer na tela**. O conflito é detectado por conjunto de
minutos e não por comparação de intervalos: é barato, e é obviamente correto inclusive no canto em
que `22:00–06:00` e `02:00–04:00` se sobrepõem sem que "início < fim" perceba.

### Na fila

**Pedidos Internos** — o refino da Solicitação de Produtos. Vai em 3 ou 4 entregas: hoje o pedido
guarda os itens num campo JSON e não existe setor do CD, separação por item, PDF, conferência de
recebimento nem notificação nos dois sentidos. Decidido: o **Separador CD será um perfil novo**,
nos moldes do CAIXA.

---
## v1.83.0 — 2026-09-14 (Ocorrências: aba Geral Crítico)

Pedida depois da v1.79.0, em que eu tinha decidido não criá-la. A aba existe agora — mas como
**lente**, não como caixa separada, e a diferença é o ponto.

### O que ela reúne

As ocorrências de gravidade **Alta** e **Crítica**, de **todos os assuntos** — que é a definição
que o pedido dava: *o que afeta o funcionamento da unidade, a segurança ou o atendimento*.

### Por que é lente, e não destino exclusivo

O exemplo do próprio pedido resolve: *"Unidade sem energia elétrica e impossibilitada de operar"*
é um problema **de manutenção** E é **crítico**. Se a aba tirasse a ocorrência de Manutenção,
quem conserta deixaria de vê-la **justamente no caso mais grave**.

Então ela aparece nos dois lugares, e um aviso na aba explica isso. Na abertura pelo checklist, a
tela passa a dizer antes de gravar: *"vai para a aba Manutenção — e também para Geral Crítico,
por causa da criticidade"*.

### Detalhes

- A aba entra no registro de permissões como `OCCURRENCES_TAB_CRITICAL`, marcada `soVer`: é uma
  lente de leitura, e não existe "editar a lente".
- `GRAVIDADES_CRITICAS` é a única fonte do que conta como crítico — e está escrita à mão no
  teste, porque mudar isso muda o que a supervisão vê.

### Cobertura

9 casos (932 no total): a lente traz Alta e Crítica de todos os assuntos e deixa Baixa/Média de
fora; **a crítica continua aparecendo na aba do assunto dela**; as abas antigas não mudaram; e a
lente respeita status e escopo por unidade.

---
## v1.82.0 — 2026-09-14 (Comandas: leitor, filtros e painel — fase 2 de 2)

Fecha a terceira frente. A fase 1 trouxe a sessão, o histórico e a auditoria; esta traz o que
falta para o turno inteiro caber na tela.

### O leitor, dentro da sessão

Nos métodos **Leitor** e **Manual + Leitor**, o campo de leitura aparece na própria conferência e
**se mantém em foco sozinho** — o leitor é um teclado, e campo fora de foco perde a bipada no
vazio. Cada leitura marca, conta e responde na hora:

- **aceita** → "Comanda nº 247 conferida.";
- **repetida** → "Comanda nº 125 já foi conferida às 14:32." — **não conta duas vezes**, porque a
  chave é (sessão, número), e o horário vem do próprio registro;
- **fora da faixa** → recusa dizendo qual comanda é.

A **janela de releitura de 2,5s** foi trazida da conferência por leitor que já existia: leitor de
mão em modo contínuo relê o código enquanto está apontado para a etiqueta, e sem a janela a tela
enchia de "já conferida" a cada bipada, parecendo defeito.

O método **Manual + Leitor** mostra os dois ao mesmo tempo — é o que ele promete.

### Filtros da grade

**Todas | Conferidas | Não conferidas | Em uso**, mais busca por número. E um cuidado: **"Marcar
todas" respeita o filtro ligado** e o botão muda de texto para dizer isso ("Marcar as 7 da
lista"). Um botão que diz "todas" e marca 651 quando a pessoa estava olhando 7 seria uma
armadilha.

### Painel operacional

Os três números soltos (Ativas · Reposições · Baixas) viraram **Ativas · Última conferência · Em
apuração · Baixadas** — nenhum dos antigos respondia a pergunta que se faz ao abrir a tela.

E o aviso de **conferência completa atrasada** (ou nunca realizada) ganhou destaque próprio: a
parcial da madrugada roda todo dia e diria "contagem de hoje registrada" sempre, escondendo a
completa não acontecer há semanas.

### Cobertura

11 casos de render (923 no total): o progresso legível sem contar, o leitor aparecendo **só**
quando o método pede, a grade mostrando os números do escopo e só eles, e a tela de consulta sem
leitor, sem marcar em lote e sem finalizar — mas com o progresso e a grade visíveis.

### As três frentes, fechadas

| Frente | Versão |
|---|---|
| Ocorrências separadas do checklist | v1.79.0 |
| Desperdício: tipos fixos e painel | v1.80.0 |
| Comandas: sessão e histórico | v1.81.0 |
| Comandas: leitor, filtros e painel | v1.82.0 |

---
## v1.81.0 — 2026-09-14 (Comandas: sessão de conferência — fase 1 de 2)

Terceira e maior das três frentes. **Fase 1**: a sessão, o histórico e a auditoria. **Fase 2**
(a seguir): a tela dedicada do leitor, os filtros da grade e o dashboard com o aviso de
conferência completa atrasada.

### O defeito de origem

Havia **uma contagem por unidade por dia** (`command_counts`, chave única unidade+data). Começar
outra sobrescrevia a anterior — não existia histórico, a grade reabria com marcas de outra
contagem, e a tela chegava a **avisar isso ao usuário**: *"as marcas são da contagem de 03/09,
não de hoje"*.

### A decisão de desenho

A sessão **alimenta** a contagem do dia em vez de substituí-la. `CommandCount` continua sendo a
situação atual e **continua sendo quem gera as divergências**; ao finalizar, a sessão entrega o
que viu (`submitCount`) e recebe o veredito. Foi o que manteve intactos o ciclo de apuração, o
alerta ao supervisor, a conclusão da tarefa do dia e o escopo de faixa parcial — tudo isso já
estava certo e não precisava ser reescrito.

### O que entrou

- **`CommandCountSession`** — id próprio, unidade, data, tipo (Faixa do dia | Completa), método
  (Manual | Leitor | Misto), status (Em andamento | Concluída | Cancelada), início, fim,
  responsável, faixa conferida, esperadas, observação e o resultado congelado.
- **`CommandCountItem`** — uma linha por comanda marcada, com **como** (Manual/Leitor) e
  **quando**. É o que permite auditar: *"comanda 83 — Leitor — 09:44"*.
- **Fluxo de início em duas perguntas**: tipo, depois método. Cabe na tela do celular do caixa.
- **Progresso sempre à vista**: `247 de 254 conferidas — 97% · Faltam: 7`.
- **Finalização segura**: as não localizadas **aparecem antes de confirmar**, e entram **em
  apuração** — nunca viram "perdidas" direto. Perdida ou recuperada é decisão de quem apura.
- **Conferência interrompida não se perde**: ao voltar, a tela oferece *"Continuar conferência"*.
- **Histórico** com filtros (unidade, tipo, método, status) e **detalhe comanda a comanda**.
- **Card "Última conferência"** com quando, tipo, método, responsável, resultado e divergências.

### O que NÃO acontece mais

Conferência concluída é **imutável**: não aceita marcação nem nova finalização. E conferência
nova **nasce vazia** — nunca herda marca da anterior.

### Cobertura

20 casos de integração (912 no total), na ordem do que importa: concluída nunca é sobrescrita;
nova não herda marcas; comanda não localizada vira apuração e não perda; leitura repetida não
conta duas vezes (e diz a que horas foi a primeira); "em uso" conta como presente; duas sessões
do mesmo tipo ao mesmo tempo são recusadas **oferecendo retomar a que existe**; cancelar não abre
divergência; e o escopo por unidade vale para abrir e para ler.

---
## v1.80.0 — 2026-09-14 (Desperdício: lista fechada, três totais e painel da rede)

Segunda das três frentes. As categorias de desperdício eram **livres por unidade**, e é por isso
que nunca houve consolidado: somar "Salão" de uma com "Buffet almoço" de outra é somar coisas que
ninguém garantiu serem iguais.

### Os seis tipos

`Self-service almoço` · `Self-service jantar` · `Refeitório almoço` · `Refeitório jantar` ·
`Sobras produção almoço` · `Sobras produção jantar` — iguais em toda a rede, e formando os três
totais que a operação usa: **TOTAL S L** (os quatro primeiros), **TOTAL SOBRA PRODUÇÃO** (os dois
últimos) e **TOTAL GERAL DIA**.

`src/lib/waste/tipos.ts` é a fonte única: folha de lançamento, painel e dashboard leem dela. O
`code` é o que viaja para o banco e **não pode mudar** — renomeá-lo desligaria em silêncio todo o
histórico daquele tipo, e por isso os seis códigos estão escritos à mão no teste.

### A virada das categorias antigas

Decisão do Alan: os seis **substituem** as anteriores. A migração **inativa** as demais em vez de
apagar — o histórico continua legível (verificado: **348 lançamentos preservados**, 4 categorias
inativadas, 6 ativas). O total geral soma **só os seis**: se sobrar um resíduo de categoria antiga
num lançamento, ele não infla o número que a rede compara.

⚠️ **Comparativo que atravesse esta data tem um degrau.** Antes e depois medem coisas diferentes —
a queda no gráfico pode ser a virada, não a operação.

### Na folha de lançamento

Os três totais aparecem **enquanto se digita**. O gerente pesa seis vasilhames e precisa conferir
a conta antes de gravar; somar de cabeça no fim do turno é onde o erro entra. A conta é a mesma
função que o painel usa — folha que soma por conta própria acaba divergindo do relatório.

### Painel consolidado (`/modulos/desperdicios/consolidado`)

Todas as unidades num mês: as seis colunas, os três totais, a variação contra o mês anterior e a
linha da rede. Mais dois blocos — **Aumentou** e **Diminuiu** — com o antes → depois de cada
unidade. Em desperdício **subir é ruim**, então o ▲ é vermelho e o ▼ é verde.

Três cuidados que o painel toma para não fazer ninguém cobrar a unidade errada:

- **Sem base de comparação, a variação é um traço**, nunca "+100%". Subir infinito a partir do
  zero é inventar uma tendência que o dado não sustenta.
- Unidade sem mês anterior **fica fora dos dois blocos** — senão roubaria o topo de quem
  realmente piorou.
- **Zero quilo com zero lançamento não é unidade exemplar**: é ausência de dado, e sai num aviso
  próprio. A coluna **Dias lançados / dias decorridos** fica ao lado da variação pelo mesmo
  motivo — quem quase não registra parece desperdiçar pouco.

### Cobertura

29 casos novos (892 no total). Os de integração cercam justamente os jeitos de mentir com
variação: base zero, unidade que só parou de lançar, categoria antiga sobrando, e o mês de
fronteira (dia 31 conta, dia 1 do seguinte não). Escopo por unidade também: quem enxerga uma
unidade não vê a outra no consolidado.

### Falta a terceira

**Contagem de Comandas** — sessões de conferência com histórico imutável. A maior das três: exige
modelo de dados novo e migração.

---
## v1.79.0 — 2026-09-14 (Checklist e Ocorrências deixam de ser a mesma coisa)

**Checklist = acompanhamento da rotina. Ocorrência = problema que precisa de ação.** Até aqui as
duas se misturavam: todo item marcado "A corrigir" abria uma ocorrência **sozinho**, e a aba
enchia de rotina de checklist junto com o que de fato precisava de outro setor.

### Antes de implementar, uma correção de premissa

O pedido dizia que *"Não realizado" ou "Em correção" geram ocorrência*. Não era o que o código
fazia (`src/lib/tasks/complete.ts`): **"Em correção" nunca gerou nada**, "Não realizado" não
existia como status, e **só "A corrigir" abria**. A anti-duplicação pedida também **já existia**.
Alinhado isso, o trabalho ficou menor e mais preciso do que a especificação sugeria.

### O que mudou

- **Nenhum status abre ocorrência sozinho.** A criação automática saiu de cena. O contador
  continua na auditoria (`toFix`, `naoRealizados`) — é ele que mostra se o ruído caiu de verdade.
- **Status novo: ⛔ Não realizado** (a atividade não foi executada), ao lado de De acordo, Em
  correção, A corrigir e Não se aplica. Migração aditiva; nenhum registro existente muda.
- **Botão "+ Abrir ocorrência"** ao lado do item, **opcional**, só nos três status de problema —
  checklist com pendência não significa que exista ocorrência.
- **A folha de abertura** já vem com o item e a observação preenchidos e pergunta o que o
  automático tinha de **inventar**: tipo, categoria, criticidade e anexo. A ocorrência automática
  nascia sempre "Checklist / MÉDIA", sem destino.
- **Direcionamento visível ANTES de gravar**: a folha diz *"Esta ocorrência vai para a aba
  Manutenção"*. O roteamento já existia no cadastro (`isMaintenance`/`isIT`) — o que faltava era
  mostrá-lo. "Geral Crítico" não é destino separado: é a aba Geral com gravidade CRITICAL, que já
  avisa supervisão e diretoria na hora.
- **O crachá virou link**: `Ocorrência nº 123 aberta — Manutenção · toque para acompanhar`, em vez
  de um número solto que obrigava a procurar na outra tela.
- **Uma pendência, uma ocorrência** — e a trava mora **no servidor** (`createOccurrence`), não na
  tela: quem recarregar, clicar duas vezes ou chamar a rota direto esbarra nela. A resposta é 409
  **com o número da que já existe**, para a tela oferecer "deseja visualizar?" em vez de só
  recusar. Recusa sem saída é o que faz a pessoa tentar de novo.
- O botão respeita a mesma permissão da tela de registro (`OCCURRENCES_NEW`): nada de porta
  lateral pelo checklist.

### Cobertura

24 casos novos. Contra o código em produção, **5 falham** — entre eles o que dá nome à entrega:
`"A corrigir" não abre mais → expected 1 to be 0`. Os de render medem o que o gerente vê: os
cinco status, o botão só onde faz sentido, o crachá clicável e o botão sumindo para quem não pode
registrar ocorrência.

### Ainda na fila (combinado com o Alan)

**Desperdício** (6 tipos fixos com totais, painel consolidado, dashboard de alta/baixa — decidido:
os 6 **substituem** as categorias atuais) e **Contagem de Comandas** (sessões de conferência com
histórico imutável — o maior dos três, exige modelo novo e migração).

---
## v1.78.1 — 2026-09-14 (período de EXPERIÊNCIA estava desligando o colaborador)

A tela de diagnóstico da v1.78.0 respondeu a pergunta na primeira tentativa, e a resposta foi um
defeito nosso.

### O que a tela mostrou

**Jardim Teresópolis** — o RH devolve 29 pessoas, o SGO tinha 21 ativas. As **8** que faltavam
apareceram todas em "Desligado no SGO", com o mesmo padrão de status:

```
DIOGO VINICIUS VIEIRA        CHURRASQUEIRO             1ª Experiência
EMILLY JULIE SILVA MOTA      JOVEM APRENDIZ            1ª Experiência
GEOVANNA V. F. RESENDE       GARÇOM / GARÇONETE        2ª Experiência
MOISES N. BRANDÃO RAMALHO    PIZZAIOLO                 2ª Experiência
MONICKE M. DE O. SANTOS      AUXILIAR DE COZINHA       1ª Experiência
REBECA SILVA LAGE            JOVEM APRENDIZ            1ª Experiência
REGIMARIO SENA QUEIROZ       AUXILIAR DE PIZZAIOLO     2ª Experiência
SAMUEL L. M. DE OLIVEIRA     AUXILIAR DE CHURRASQUEIRO 1ª Experiência
```

Gente trabalhando, escalada, no salão — **invisível** em Pessoas, na Escala e no Mapa.

### A causa

`isAtivo` era `status.startsWith('ativ')`: **qualquer** outra coisa virava desligado. O RH usa
"1ª Experiência" e "2ª Experiência" para quem está no período de experiência, e nenhum dos dois
começa com "ativ".

### A correção — a lista fechada mudou de lado

Antes a regra tentava enumerar quem está **trabalhando**, que é um vocabulário aberto: o RH pode
ampliar quando quiser, e foi o que aconteceu. Agora a lista fechada é a de quem **saiu**
(`demit`, `deslig`, `resci`, `encerr`, `inativ`, `cancelad`, `baixad`) — uma pergunta de resposta
curta e conhecida.

**Status desconhecido mantém a pessoa presente**, de propósito: quem aparece a mais é visível e
alguém corrige; quem some é invisível, e ninguém procura o que não sabe que falta. O diagnóstico
ganhou a marca **"Ativo, status novo"** (âmbar) para o vocabulário ser revisto em vez de a pessoa
ser escondida.

### Um teste meu estava errado

O bloco de status que escrevi na v1.77.2 afirmava que **"Férias" e "Afastado" deviam ser
inativos**. Aquilo não era a regra — era o **bug, escrito como especificação**. Passava, e
cimentava o defeito. Quem escreve teste olhando só para o código acaba descrevendo o que ele faz,
não o que ele deveria fazer; foi preciso o dado real da tela para a regra aparecer. O bloco foi
reescrito com um aviso no topo para quem ler o histórico.

A regra nova, verificada contra o código em produção: **`1ª Experiência: expected false to be
true`**. E a própria suíte pegou um furo meu no caminho — `rescis` não cobria "RESCINDIDO".

### Sobre Igarapé

Caso **diferente**, e não é código: o nome da unidade confere, e o RH devolve **1 pessoa só**
(VICTORIA MELISSA, ENCARREGADA DE RESTAURANTE) para "LANCHONETE IGARAPÉ". Os outros 6 do SGO
(matrículas 4001–4007, formato que não é o do RH, que usa 6 dígitos) estão inativos e o RH não os
devolve mais. **Isso é dado do lado do RH** — nenhuma mudança aqui traz essas pessoas de volta.

---
## v1.78.0 — 2026-09-14 (Diagnóstico do RH: por que falta gente numa unidade)

Relato: *"Igarapé não está com todos os colaboradores"*. A v1.77.2 impede que o sync **volte** a
desligar uma unidade, mas **não reativa** ninguém — e o sync decide calado, então de fora só se
via "está faltando gente", sem nada para investigar. Esta tela é o que faltava para responder.

### Configurações → APIs & Integrações → **Diagnóstico do RH** (Admin/CEO)

Escolhe a unidade e mostra, lado a lado, o que o RH devolveu e o que o SGO tem:

- **O casamento do nome.** Confere o `rhUnitName` contra a lista de unidades do RH. Se não
  existir, acusa e lista as razões sociais **parecidas** (comparação que ignora acento, caixa e
  pontuação) — um espaço a mais já faz o RH devolver lista vazia, e essa é a causa mais boba.
- **Quatro decisões, com o motivo por extenso**: `Ativo no SGO` · `Desligado no SGO` (o status no
  RH não começa com "Ativo" — **férias e afastamento caem aqui**, e desligado SOME de Pessoas, da
  Escala e do Mapa) · `Nunca entrou` (o RH mandou **sem matrícula**, e o sync pula quem não tem) ·
  `Ainda não sincronizado`.
- **Pessoa a pessoa**, com o status que veio do RH, ordenado pelos problemas primeiro; divergência
  de nome entre os dois lados é sinalizada (pista de cadastro duplicado).
- **O outro lado**: quem está no SGO e o RH não devolve mais — é quem o sync desligaria na
  próxima rodada.
- **Falha do RH não derruba a tela**: o erro vira uma frase que diz o que o sync faria, e a metade
  que explica o que a pessoa está vendo (o que o SGO tem) continua visível.

**Só lê** — não grava nem sincroniza. **Não exibe CPF nem nada de folha**, que é o que a separa do
`/api/rh/test` (aquele despeja a folha do grupo inteiro e por isso continua 404 em produção).

### Cobertura

17 casos novos. Os de integração rodam **o sync de verdade** contra a mesma resposta do RH e
comparam com o que o diagnóstico afirmou — uma tela que diverge do comportamento real é pior do
que não existir, porque manda investigar o lugar errado. Os de render montam a página com a
sessão fingida (ela exige Admin, então abrir no navegador pedia senha) e medem o que a pessoa lê.

---
## v1.77.2 — 2026-09-14 (sync do RH: lista vazia desligava a unidade inteira)

Pedido de verificação da integração com o RH. A API do RH está saudável — todos os `/api/ext/*`
respondem `401 {"success":false,"error":…}` em menos de 1s e o app não está hibernando, ou seja,
o contrato de transporte que `rh/client.ts` espera está de pé. O que a leitura do código revelou
foi um **defeito latente de perda de dados** no sync.

### O defeito

`syncUnitCore` inativava quem não viesse na lista do RH com `externalId: { notIn: matriculas }`.
**Com a lista vazia o Prisma descarta a condição**, e o `updateMany` passa a casar com TODOS.
Medido contra o banco antes de corrigir: `notIn: []` → 3 de 3 ativos; `notIn: ["inexistente"]` → 0.

Consequência: um `200 { data: [] }` **desligava todo o quadro da unidade, em silêncio** — e isso
roda sozinho ~1×/dia pelo scheduler. Dois caminhos chegavam lá: um "Nome no RH" que não casa com
nenhuma razão social (o RH responde vazio, não erro) e uma **mudança de envelope no lado do RH**,
porque `unwrapColaboradores` devolvia `[]` para qualquer formato que não entendesse.

### As três correções

- **Lista vazia nunca inativa em lote.** Se o RH devolver zero para uma unidade que tem gente
  ativa, o sync **pula a inativação**, grava `inativacaoPulada` + motivo na auditoria e **avisa os
  Admins**. Unidade que já estava vazia não dispara alarme — lista vazia ali é rotina.
- **Formato irreconhecível é ERRO, não lista vazia.** `unwrapColaboradores` lança
  `RhFormatoInesperadoError` (com amostra do que chegou) em vez de devolver `[]`; o sync aborta
  aquela unidade com `RH_ERROR` sem tocar em ninguém.
- **Teto de espera de 20s no `rhGet`.** Não havia nenhum. O RH roda no Replit, que hiberna o app
  ocioso, e o sync diário percorre as unidades **em série** — uma conexão pendurada segurava a
  fila inteira sem erro no log. Estouro vira `RhApiError` 504, queda de rede 503.

### Cobertura

A integração do RH **não tinha nenhum teste** — nenhum arquivo de `tests/` tocava `lib/rh`. Agora
são **23 casos** em `rh-sync.integration`, `rh-normalize` e `rh-client`. Verificados contra o
código anterior: **9 deles falham** (6 do sync/normalize, 3 do timeout) e os demais passam nos
dois lados — são a garantia de que o caminho normal não mudou (quem sai da lista continua sendo
inativado, quem volta é reativado, status não-ativo desliga).

### Fica em aberto

**Resposta parcial** ainda inativa em lote: se o RH devolver 3 de 40 colaboradores, os outros 37
são desligados. Não há como distinguir isso de 37 demissões reais sem uma regra de limite, que é
decisão de negócio. Também **não foi possível verificar a produção** desta máquina — a
`RH_API_KEY` só existe no servidor e a chave SSH do droplet (`~/.ssh/bjf_vps`) não está aqui.

---
## v1.77.1 — 2026-09-07 (a v1.77.0 não subiu: cliente alcançando servidor)

A v1.77.0 passou no CI, foi mesclada e **falhou no build da publicação** — ficou na `main` sem
chegar à produção, que seguiu na v1.76.0.

- **Causa**: a tela da Escala de gerentes importava duas constantes de texto
  (`CELULA_SIGLA`/`CELULA_TITULO`) de `manager-schedule-central.ts`, que também fala com o
  `prisma` e com as notificações. Constante é valor, não tipo: o webpack arrasta o módulo
  inteiro para o bundle do navegador, e o build morre em `Can't resolve 'net'`
  (web-push → https-proxy-agent → `net`/`tls`).
- **Correção**: o vocabulário da grade (tipos + as duas tabelas de texto) foi para
  `src/lib/manager-schedule-tipos.ts`, um módulo **sem nenhum import**. O `-central` reexporta
  dele, então o servidor continua importando de um lugar só; a tela importa do puro.
- **Guard novo — `scripts/check-client-imports.cjs`**, no `npm run lint:ds`. A partir de cada
  arquivo com `'use client'` ele segue os imports de **valor** (`import type` é apagado na
  compilação e não conta) e falha se a cadeia alcançar `prisma`, `@prisma/client`, `web-push`,
  `bcrypt`, `nodemailer`, `fs`, `net` ou `tls` — mostrando a **cadeia inteira**, senão "não pode
  importar prisma" num arquivo que não importa prisma é um enigma. Verificado contra o bug real:
  com o import errado de volta, ele acusa e sai com código 1; hoje o repositório tem **131
  componentes cliente e nenhuma violação**.

Por que nada pegou antes: `tsc`, `eslint` e os testes de render **não empacotam nada**, e o job
`verificacoes` do CI não roda `next build` — o erro só aparecia na esteira de publicação, depois
do merge. O `CLAUDE.md` também não listava o `npm run lint:ds` no fluxo de entrega (o que
derrubou o CI do PR #78 por outro motivo); agora lista, com os sete guards nomeados.

---
## v1.77.0 — 2026-09-07 (Módulo novo: Escala de gerentes)

**Pessoas → Escala de gerentes** (`/modulos/escala-gerentes`): a agenda de quem responde pela
unidade, no formato que faltava. Escolhe unidade, mês e ano; a grade mostra **um gerente por
linha e um dia por coluna**.

- **A célula diz o que vale no dia**: `T` trabalha · `F` folga lançada · `FE` férias ·
  `·` fora do padrão semanal · `?` sem horário cadastrado. Folga e férias **lançadas vencem o
  padrão semanal** — o contrário faria a grade afirmar uma cobertura que não existe.
- **Dia sem gerente** em vermelho, com a contagem no topo: é o buraco de cobertura. Quem não tem
  horário cadastrado **não conta como cobertura** (linha inteira com `?` e aviso próprio) —
  chutar "trabalha de segunda a sábado" para ele encheria a grade de presença inventada. Unidade
  em que ninguém preencheu o horário **não** sai toda vermelha: alerta que aparece sempre deixa
  de ser lido.
- **Cadastro central**: horário semanal e lançamento de folga/férias de qualquer gerente da
  unidade, na mesma tela. Fim em branco = um dia só. Período que **encosta** em outro do mesmo
  gerente é recusado (409) — sobrepor calaria um dos dois na grade sem avisar ninguém.
- O gerente é **avisado por notificação** a cada lançamento, e **quem lançou** fica registrado na
  linha ("lançado por…") e na Auditoria (`MANAGER_LEAVE_ADD` / `_DELETE` / `MANAGER_SCHEDULE_SET`).
  Coluna nova `manager_leaves.createdById` (aditiva; nulo = lançamento antigo, do próprio dono).

**Quem lança mudou de mão.** A escala de gerência é decisão da Supervisão/Administração, e era o
próprio gerente que lançava a sua na Minha área. Agora:

- Módulo `MANAGER_SCHEDULE` na matriz (dentro de Pessoas), **restrito à Supervisão** por padrão —
  ADMIN/CEO sempre. `/api/manager-schedule` exige `Editar` pela guarda de rota, e **cada função
  confere o escopo por unidade**: perfil certo não é unidade certa, e supervisor de uma região
  não lança para o gerente de outra.
- **Minha área → Folgas/férias virou consulta** para o gerente: ele vê o horário e as próprias
  folgas, sem botão de gravar, com o aviso de quem lança. A rota `/api/manager-area` recusa
  `leave` e `workSchedule/set` — a tela e o servidor passam pela **mesma conta**
  (`modulosDaOperacao`, agora uma lista de partes que precisam TODAS liberar), para não sobrar
  botão que aparece e requisição que é recusada.
- **Para devolver o lançamento ao gerente** basta ligar o "Editar" da Escala de gerentes no
  perfil dele (Configurações → Perfis de acesso → Pessoas). Há teste fixando os dois sentidos.

Testes: `manager-schedule-central.integration` (21 — ordem de decisão da célula, dia sem gerente,
escopo, sobreposição, auditoria), `manager-schedule-route.integration` (7 — a matriz valendo na
rota), `manager-schedule-render` (9 — o que a grade afirma na tela, e o modo consulta sem botões).
`manager-area-route` e `permissions-submodules` atualizados para a regra nova.

---
## v1.76.0 — 2026-09-04 (Pagamentos: reprovar em lote)

- Na aba Para Aprovar, a barra de seleção ganhou **"Reprovar selecionadas"** ao lado de
  "Aprovar selecionadas". Pede **um motivo**, que vale para todas as marcadas e chega a cada
  solicitante no aviso de rejeição. Cada item passa pela mesma checagem da reprovação individual
  (papel aprovador, estado pendente) e entra na Auditoria; o que não passar volta discriminado.
- Correção de matriz: a rota de lote estava presa à aba **Pagar**; aprovar/reprovar em lote é
  coisa da aba **Aprovar**, e agora obedece a ela.
- Teste `payments-lote-reprovar.integration.test.ts`.

---

## v1.75.0 — 2026-09-04 (Pagamentos: alerta de freelancer recorrente e filtro por unidade)

### Alerta de recorrência
- O mesmo freelancer solicitado **mais de 2 vezes na mesma semana** (segunda a domingo, pelo dia do
  trabalho, em toda a rede, sem contar rejeitadas) faz a solicitação nascer marcada: crachá vermelho
  **Recorrente** na lista, faixa no detalhe com a contagem, e aviso crítico para a supervisão da
  unidade e os Admins. Não bloqueia — como a divergência de valor, é para quem aprova ver antes.
- O limite é configuração (`FREELANCER_WEEK_LIMIT`, padrão 2), editável pelo Admin em
  Configurações → Pagamentos. A contagem é refeita quando o aprovador corrige o dia do trabalho.
- Campos `weekCount`/`recurrent` em `PaymentRequest` (migração aditiva) guardam o que o
  aprovador viu no momento.

### Filtro por unidade
- As abas Minhas, Para Aprovar, Pagar e Histórico passam a **obedecer o seletor de unidade do
  cabeçalho**, com a mesma regra de precedência de Tarefas e Pessoas (`?unit=todas` mostra a rede).
  Os números das abas seguem o filtro. Antes a fila de aprovação vinha com todas as unidades
  misturadas enquanto o chip lá em cima dizia uma só.

### Testes
- `payments-recorrencia.integration.test.ts` (9): semana seg→dom, 3ª marca e avisa, rede inteira,
  semana seguinte zera, rejeitada não conta, limite configurável, correção de dia refaz, listas
  filtradas por unidade.
## v1.74.0 — 2026-09-04 (A folga é toda quinta E um domingo no mês — não uma no lugar da outra)

### A regra, dita por quem opera
*"Isso aqui é simples: a folga é toda quinta-feira e o colaborador tem direito a 1 domingo no mês —
1º, 2º, 3º, 4º ou 5º. Ela teria que estar com todas as quintas de folga do mês e o 3º domingo de
folga."*

### O que o sistema fazia de errado
O modo "folga fixa + domingo" **movia** a folga da semana para o domingo: naquela semana, a quinta
virava dia de trabalho. Por isso a grade aparecia "totalmente desconfigurada" — faltavam quintas, e
sobravam domingos em semanas que não eram para ter.

### Como ficou
- **As duas folgas se somam.** A pessoa folga **toda quinta** e **também** no domingo escolhido. Na
  semana desse domingo ela folga **nos dois dias** — é o direito, não um erro de conta.
- O campo deixou de ser "a cada quantas semanas" (uma caixa de texto que convidava a inventar
  número) e virou uma **escolha: 1º, 2º, 3º, 4º ou 5º domingo**. A tela escreve o efeito embaixo:
  *"Folga toda quinta e também no 3º domingo de cada mês — as duas coisas, não uma no lugar da
  outra."*
- **Mês sem 5º domingo** simplesmente não tem a folga extra. Empurrar para o 4º seria inventar um
  dia que ninguém combinou — a tela avisa isso quando você escolhe o 5º.
- A lista de Pessoas passou a resumir como a equipe fala: *"folga toda quinta + 3º domingo do mês"*.

### Banco
Coluna nova `employee_schedules.sundayOfMonth` (migração aditiva). A antiga `sundayEveryWeeks` fica
como legado, sem decidir nada — quem já estava nesse modo recebe o **1º domingo** e vale reconferir
no cadastro.

### Testes
- `tests/schedule-planned.test.ts` — **o caso do print**: 6x1, folga quinta, 3º domingo, em
  setembro/2026. Todas as quintas (3, 10, 17, 24) são folga, o domingo 20 também, os outros domingos
  são trabalho, e o mês inteiro sai `TTFTTTTTTFTTTTTTFTTFTTTFTTTTTT`.
- `tests/schedule-vigencia.test.ts` — o enésimo domingo é reconhecido, não se confunde com os
  outros, ignora dia que não é domingo, e **a folga fixa nunca se move** (varredura das 53 semanas
  de 2026).
- Os testes que descreviam a regra antiga foram **reescritos**, com o motivo escrito.
- Suíte inteira: **738 testes verdes**.

---

## v1.73.1 — 2026-09-04 (O "Limpar o mês" deixava o último dia para trás)

### O relato
*"Usei o botão limpar e ficou o último dia preenchido."* — com o print do mês inteiro vazio e a
coluna do dia 30 ainda marcada.

### A causa, que é minha
O módulo de escala grava cada dia ao **meio-dia UTC** (`dayUTC` usa `12:00`). A faixa que escrevi
para apagar ia de `dia 1 00:00` até `último dia 00:00` — e o último dia está gravado às **12:00**,
depois do limite. Ele ficava de fora do intervalo e **sobrevivia sozinho**, exatamente como no
print.

**Por que o teste não pegou:** a fixture criava as marcações direto no banco, **à meia-noite**, e o
aplicativo grava ao meio-dia. O teste passava contra um dado que não existe na vida real. Agora ele
usa o **gravador de verdade** (`setActual`) e marca explicitamente o **último dia do mês**.
Contra o código anterior, **6 dos 12 casos falham**.

### O mesmo erro no outro extremo — este estava em produção desde a v1.68.0
A grade lia o mês com limites ao meio-dia, e o **Planejado congelado** era gravado à **meia-noite**:
a linha do **dia 1** ficava fora da consulta, e o congelamento daquele dia **nunca era aplicado**.
Ninguém notaria — o dia 1 caía de volta no calculado, que quase sempre dá o mesmo valor.

- A leitura da grade e a limpeza passaram a usar a **faixa do mês inteiro** (do dia 1 às 00:00 ao
  dia 1 do mês seguinte). **Data é dia; a hora dentro dele não decide nada.**
- O congelamento passou a gravar ao meio-dia, como o resto do módulo.
- **Migração de dados** normaliza o que já foi congelado (`20260904180000_plan_override_meio_dia`).
  Só o "Preencher automaticamente" escreve nessa tabela, então nada que alguém decidiu muda: o dia
  continua o mesmo, muda a hora dentro dele.

### Testes
`tests/schedule-limpar-mes.integration.test.ts` passou de 9 para **14 casos**: o último dia entra na
contagem e some junto, a grade fica de fato vazia depois da limpeza, e uma linha gravada à
meia-noite (dado da v1.68.0) continua valendo na grade e é apagada junto.

Suíte inteira: **732 testes verdes**.

---

## v1.73.0 — 2026-09-04 (Limpar o mês da escala, com confirmação escrita)

### O pedido
*"Crie um botão que apague/limpe toda a escala da unidade, com uma confirmação escrita."* — alvo
confirmado com você: **só o mês que está na tela**.

### O que o botão faz
Em Pessoas → Escala, o Administrador ganha **"Limpar o mês"** (em vermelho, por último na barra).
Ele apaga, **daquela unidade e daquele mês**:

- o **Planejado congelado** (o que o "Preencher automaticamente" gravou);
- o **Realizado** inteiro — presenças, faltas, atestados, férias;
- o registro de quem preencheu o mês;
- os **avisos ao RH ainda não enviados** daquele mês — sem isso, remarcar a mesma falta criaria um
  segundo aviso para o mesmo dia.

### O que ele NÃO toca, de propósito
- **O cadastro de escala dos colaboradores.** Ele é o cadastro, não o mês: apagar junto obrigaria a
  recadastrar a unidade inteira para consertar um mês. Sem o congelado, a grade **volta a ser
  calculada** por esse cadastro — a tela não fica vazia.
- **Os outros meses e as outras unidades.**
- **Os avisos ao RH já enviados**, que registram o que a unidade informou. Reescrever isso seria
  mentir sobre o que foi comunicado.

### A confirmação é escrita — e conferida no servidor
A folha mostra **o tamanho do estrago antes de apagar** (quantos dias congelados, quantas marcações,
quantos avisos pendentes) e exige que você **digite o nome da unidade**. Uma janela de "tem certeza?"
some com um Enter distraído; digitar o nome obriga a ler **qual** unidade está prestes a ser limpa.
O nome é conferido **de novo no servidor**: a tela é conveniência, a recusa é o controle.

**Só o Administrador**, e a limpeza entra na **Auditoria** com os números do que foi apagado — a
mesma régua da limpeza em lote das divergências de comandas (v1.52.1).

### Testes
`tests/schedule-limpar-mes.integration.test.ts` (9) — o resumo conta certo (inclusive só os avisos
pendentes); sem o nome exato **nada é apagado**; o nome certo passa com espaços e maiúsculas de
qualquer jeito; o Gerente é recusado; apaga só o mês e a unidade pedidos (o mês seguinte e a outra
unidade ficam); o aviso já enviado permanece; **o cadastro continua lá e a grade volta a ser
calculada** — ninguém fica "fora da grade" por causa da limpeza.

Suíte inteira: **727 testes verdes**.

---

## v1.72.0 — 2026-09-04 (A folha de escala do colaborador: botão sempre à vista e campos já preenchidos)

### O relato
*"Não está gravando"* — na folha de Configuração de escala aberta pelo colaborador.

### O que eu verifiquei primeiro
**A rota grava.** `tests/employee-schedule-sheet-route.integration.test.ts` chama
`/api/schedule` com o **corpo exato** que a folha monta: a vigência é criada, gravar de novo fecha a
anterior na véspera, e um Gerente com a aba Planejado fechada continua conseguindo cadastrar (o
cadastro do colaborador não é a edição do Planejado do mês). Três casos, todos verdes — então o
problema não estava no servidor.

### Os dois defeitos, na tela
- **O botão ficava abaixo da dobra.** O formulário rola DENTRO da folha, e "Salvar escala" era a
  última coisa depois dos horários: quem preenchia tudo não via mais nada para clicar. Agora a barra
  de ação **gruda no fim da folha** (`sticky`), com o erro em vermelho ali junto, e o botão diz
  **"Salvando…"** enquanto grava. Botão de salvar não pode depender de rolagem.
- **A folha abria com os padrões**, não com o que a pessoa tem. Para quem folga **quinta desde
  31/08**, ela abria em **Domingo, hoje** — e quem quisesse só corrigir o horário trocava a folga da
  pessoa sem perceber. Agora ela abre com o **tipo, o modo, o dia de folga, o turno e os horários já
  cadastrados**; só a data "a partir de quando vale" continua em hoje, porque cada gravação abre uma
  vigência nova.

### Testes
- `tests/employee-schedule-sheet-route.integration.test.ts` (3) — a rota com o corpo da folha.
- `tests/employee-schedule-form-render.test.tsx` (4) — a barra grudada existe dentro do colaborador
  e **não** no formulário solto da tela de Escala; a folha traz "Quinta" e os horários de quem já
  tem escala, e cai nos padrões só para quem não tem.
- Suíte inteira: **718 testes verdes**.

---

## v1.71.0 — 2026-09-04 (Freelancer alocado aparece no setor · a folha para de encostar na borda)

### O relato
*"Mesmo com status pendente já deve alocar, não é necessário aguardar aprovação para alocar a
função"* — com a seta do print apontando do freelancer para o card **Pratos**, que mostrava
`0/1 pessoa(s) · vazio`. E: *"a caixa some na borda inferior da tela"*.

### O freelancer estava alocado e o mapa dizia o contrário
Alocar nunca dependeu de aprovação — o painel já gravava o setor com o pagamento **Pendente**. O
problema era outro: o freelancer vivia numa **lista paralela**, ao lado da grade. A **planta da
unidade** conta o que está nas **células** do mapa, então o setor com um freelancer dentro aparecia
`0/1 · vazio`. A alocação existia e a tela afirmava o oposto.

- **Freelancer entra na mesma célula do efetivo**, no setor escolhido e na coluna do turno que
  contém o horário dele. A planta passa a contá-lo (Pratos `0/1 · vazio` → `1/1`), e a cobertura
  fica verde.
- Na lista, ele aparece com **ficha da cor da marca**, com o horário (`12:00-14:10`) e a palavra
  **pendente** enquanto o pagamento não foi aprovado — porque quem olha o mapa precisa saber que
  aquela pessoa está lá, e o financeiro precisa saber que ainda não pagou.
- **Aprovar o pagamento não muda nada no mapa**: só some a marca de pendente. Alocar gente e
  aprovar dinheiro são decisões diferentes, de pessoas diferentes, em momentos diferentes.
- O **bloco separado de freelancers por setor saiu** da lista: com a pessoa dentro da célula, manter
  os dois lugares mostraria a mesma pessoa duas vezes.
- O **histórico congelado do dia** foi ajustado junto, pelo mesmo motivo: ele somava a célula e a
  lista paralela, e passaria a gravar o freelancer em duplicidade.

### A folha que encostava na borda de baixo
As folhas de detalhe (Hora Extra, Freelancer, Avulso) abriam **coladas na borda inferior** da tela
no computador: os botões de ação ficavam rentes ao fim da janela e, com a barra de tarefas por cima,
pareciam cortados. No celular a folha continua subindo de baixo (é o gesto do aparelho); **no
desktop ela passa a abrir centralizada**, com respiro embaixo, cantos arredondados nos quatro lados
e teto de 85% da altura. Vale para todas as folhas do sistema.

### Testes
- `tests/workforce-freelancer-mapa.integration.test.ts` (6) — sem setor, o card continua vazio;
  alocando o **pendente**, o pagamento segue `PENDING` e ele aparece dentro do setor com horário e
  marca de pendente, com a cobertura virando `ok`; não vaza para outro setor; aprovar só tira a
  marca; e o histórico do dia grava a pessoa **uma vez só**.
- Suíte inteira: **711 testes verdes**.

---

## v1.70.0 — 2026-09-04 (O domingo em ciclo passa a contar por semana do MÊS)

### O relato
*"A configuração das semanas está errada: está considerando semanas do ano todo em vez do mês. Deve
calcular de acordo com o mês."* — com o print da caixa recusando o valor: *"Informe de quantas em
quantas semanas a folga cai no domingo (1 a 52)"*.

### O que estava acontecendo
No modo **Folga fixa + domingo em ciclo**, a conta corria **desde o início da vigência, sem parar**:
semana 0, 1, 2… indefinidamente. Com "a cada 7", o domingo de folga ia andando pelo calendário e
caía num dia diferente a cada mês — não dava para dizer à equipe em que domingo ela folga. Por isso
o campo aceitava até 52.

### Como ficou
- **A conta recomeça todo dia 1º.** "A cada 2 semanas" é sempre o domingo da **1ª e da 3ª** semana
  do mês, em todos os meses. O campo passou a aceitar **1 a 5** — um mês não tem mais que cinco
  semanas, e aceitar 52 só produzia um número que nunca acontecia.
- **A tela diz o efeito do número**, em vez de pedir que a pessoa imagine: *"Folga no domingo da 1ª
  e 3ª semana de cada mês. A conta recomeça todo dia 1º."*
- **A lista de Pessoas também**: o resumo da linha virou *"folga segunda + domingo na 1ª e 3ª semana
  do mês"*.
- O padrão passou de 7 para **4** (um domingo por mês, na 1ª semana). Quem já está gravado com 7
  continua funcionando e dá o mesmo resultado — num mês não existe "semana 7".

### O defeito que a mudança quase introduziu
A primeira versão contava pelo **dia do mês** (1–7, 8–14…). Parece a mesma coisa e não é: uma semana
do calendário atravessa a fronteira dos blocos, e quando isso acontecia a semana ficava **sem folga
nenhuma** — o domingo não folgava porque o bloco dele não era o do ciclo, e a terça também não
porque o bloco dela mandava folgar no domingo. Uma semana inteira trabalhada, ilegal, que ninguém
notaria olhando a grade. **O teste "nenhuma semana fica sem folga" pegou** (`'TTTTTTT'`).

A régua passou a ser o **domingo que abre a semana**: todos os dias da mesma semana recebem a mesma
decisão, e a promessa de uma folga por semana se mantém.

### Testes
- `tests/schedule-vigencia.test.ts` — três casos novos, entre eles a **varredura das 53 semanas de
  2026 em todos os N de 1 a 5**, exigindo uma decisão só por semana; mais a prova de que a conta
  recomeça a cada mês (a 1ª semana de maio, junho, julho e agosto dá o mesmo resultado).
- Os dois testes que descreviam a conta corrida foram **atualizados de propósito**, com o motivo
  escrito — inclusive o efeito de virada de mês (5ª semana e 1ª semana seguidas são as duas de
  domingo, consequência de recomeçar a conta).
- Suíte inteira: **674 testes verdes**.

---

## v1.69.0 — 2026-09-04 (Pagamentos: corrigir antes de aprovar, freelancer já alocado; auditoria das rotas "fora da matriz")

### Pagamentos
- **Corrigir antes de aprovar.** Na aba Para Aprovar, o detalhe ganhou "Editar": quem pode aprovar
  acerta dia, horário, setor, vale transporte, valor e observações (hora extra: colaborador, horas,
  motivo; avulso: beneficiário e valor) e só então aprova. Antes a única saída era rejeitar e pedir
  para lançar de novo. Freelancer com valor/hora cadastrado tem o valor recalculado do horário;
  cobertura de setor mantém o valor do dia. Mesma porta da aprovação (papel aprovador ou delegado,
  unidade no escopo, só PENDENTE; o solicitante não corrige a própria). Auditoria
  `PAYMENT_APPROVER_EDIT` com antes/depois; o solicitante recebe aviso.
- **Freelancer já nasce alocado.** Dia do trabalho e **setor/função contratada** passaram a ser
  obrigatórios no lançamento — a lista traz os setores da unidade (os do Mapa de Funções) e o
  servidor confere que o setor é daquela unidade. O Mapa do dia lê direto; o painel "Freelancers do
  dia" segue para trocar o setor e para pedidos antigos. Cobertura de setor pré-seleciona o setor de
  mesmo nome.
- Fechar a aba **Aprovar** ou **Pagar** na matriz de perfis agora vale na rota
  (`/api/payments/[id]`: approve/reject/approverEdit → Aprovar, pay → Pagar). Até aqui só sumia o
  botão.

### Perfis — auditoria das rotas "fora da matriz por regra própria"
Das 16 rotas que a v1.67.0 deixou fora com esse motivo, lidas uma a uma com a função que executam:
- **10 tinham regra real** (papel fixo ou dono do registro + unidade). O motivo em `FORA_DA_MATRIZ`
  agora cita arquivo e função que garantem.
- **6 só perguntavam "tem vínculo com a unidade?"** — justificar cancelamento, confirmar inventário,
  mudar status da nota, andamento/reclassificação da ocorrência, alteração de férias e variação de
  escala. O perfil Caixa (que tem unidade) passava em todas, e "Editar" desmarcado não barrava.
  Entraram no mapa `REGRAS` e chamam a guarda; o mapa aceita `[id]` como curinga de segmento, com
  a mesma grafia do disco.
- **Reclassificar ocorrência** só para Supervisor/Admin/CEO, como o sistema sempre declarou — a
  rota não conferia o perfil e a tela mostrava o bloco a todos. Gerente segue registrando andamento.
- Teste `api-guarda-fora-da-matriz.integration.test.ts`: módulo fechado → 403, Caixa → 403,
  sem mexer → segue.

---

## v1.68.0 — 2026-09-04 (Escala no formato do SGO dos postos — fases 1 e 3)

### O pedido
*"A lista de colaboradores deve ser de acordo com a unidade selecionada; o cadastro da escala deve
ser dentro do colaborador; e o botão preencher automaticamente deve buscar as informações e
preencher a grade de presença."* Depois: *"vamos reformular esse módulo, vai ser idêntico ao do SGO
dos postos"* — com os prints da tela de lá.

### Fase 1 — a lista e o colaborador
- **A lista de Colaboradores obedece o seletor de unidade do cabeçalho.** Ela filtrava pelas
  unidades *do usuário*, não pela *escolhida*: como o Admin enxerga tudo, a tela misturava KM13,
  Vespasiano, Produtos e Moreira enquanto o chip lá em cima dizia uma unidade só. Mesmo defeito que
  Tarefas tinha na v1.54.3, resolvido com a mesma regra de precedência. Vale também para as abas
  Férias e Escala.
- **Saiu o teto de 200** que cortava a lista em silêncio (era o mesmo problema do limite de 100 dos
  freelancers, da v1.62.1). Virou `LIMITE_DA_LISTA = 500` **com contagem real**: passando do teto, a
  tela diz "lista cortada em 500 de N — refine pela unidade".
- **A escala se cadastra dentro do colaborador**, como no print dos postos: tocar no nome abre a
  folha com tipo de escala, dia de folga, horários e "a partir de quando vale". A própria linha da
  lista passou a mostrar o que está cadastrado (*6x1 Tarde · 14:00–22:00 · folga domingo · desde
  01/09/2026*) ou avisar **"Sem escala cadastrada"** — antes, saber quem tinha escala exigia abrir
  um por um. O formulário solto da tela de Escala continua onde estava.

### Fase 3 — o Planejado congelado
No SGO dos postos a grade do mês **nasce de um botão**: "Preencher Automaticamente" materializa o
mês a partir da configuração de cada colaborador. Aqui o Planejado era **calculado a cada visita** —
por isso não havia o que preencher, e por isso mudar a folga de alguém mexia num mês que a unidade
já tinha visto.

- **"Preencher automaticamente" na tela de Escala** monta o mês e o congela. O aviso final diz
  quantos entraram e **nomeia quem ficou de fora** por não ter escala: preencher sem contar isso
  seria o mesmo que não preencher.
- **Apertar de novo refaz** o mês com a configuração atual — é o conserto de quem arrumou o cadastro
  depois. O **Realizado não é tocado** em nenhum dos casos.
- A aba Planejado passa a dizer **quem montou e quando** (e desde quando o mês existe), em vez da
  frase "não há o que preencher aqui".

**Não precisou das tabelas dos postos.** O congelamento vive em `SchedulePlanOverride`, que já
existia, já é preferido ao calculado na montagem da grade e **nunca era gravado por ninguém** — um
dia por linha. A tabela nova (`schedule_plan_fills`, migração aditiva) guarda só **quem preencheu e
quando**, para a tela saber dizer de onde veio o mês.

**Uma diferença deliberada em relação aos postos:** lá a grade **não existe** até alguém apertar o
botão. Aqui ela continua aparecendo calculada enquanto o mês não for congelado — copiar o "começa
vazio" seria trocar uma tela que funciona por uma tela em branco. Se preferir o comportamento
idêntico, é uma linha.

### Testes
- `tests/schedule-materializar.integration.test.ts` (11) — o caso que dá sentido a tudo: **mudar a
  configuração depois de preencher não mexe no mês já montado**, e apertar de novo refaz com a
  configuração nova. Mais: conta quem entrou, nomeia quem ficou de fora, grava um dia por linha nos
  31 dias, registra autor e hora, não reescreve o primeiro preenchimento, e recusa unidade fora do
  alcance e mês inválido.
- `tests/people-client-render.test.tsx` (7) — a lista diz de que unidade é e oferece "ver todas",
  avisa quando foi cortada pelo teto, mostra a escala vigente na linha, acusa quem está sem escala,
  e só oferece a folha a quem pode configurar.
- Suíte inteira: **670 testes verdes**.

### O que ainda falta da reformulação
A **fase 2** (a aparência da tela dos postos: barra superior com os três botões, filtros
Unidade/Mês/Ano e a grade agrupada nos quatro blocos — 12x36 ímpar, 12x36 par, 6x1/apoio, sem turno)
não entrou nesta versão.

---

## v1.67.0 — 2026-09-04 ("Editar" passa a valer de verdade: a matriz chega às rotas)

### O que estava acontecendo
A matriz de perfis mandava em **três** coisas: o que aparece no menu, quais telas abrem (guarda de
rota, v1.51.0) e, desde ontem, as abas. Só que **1 das 105 rotas de API** conferia alguma coisa
antes de gravar. Na prática, desmarcar "Editar" tirava o botão da tela — e a requisição continuava
sendo aceita. Um relatório era pior ainda: `/api/waste/export` entregava a planilha inteira para
quem abrisse o endereço, tivesse o módulo ou não.

### O que mudou
- **71 das 105 rotas** passam a conferir a matriz antes de responder (eram 1). São 66 com a guarda
  nova mais as 5 que já checavam por aba.
- **A mesma linha em toda rota.** A guarda deriva o módulo do próprio caminho da requisição
  (`src/lib/permissions/guarda-rota-api.ts`), então o que existe em cada arquivo é sempre
  `const negado = await guardaDaRota(user.role, req); if (negado) return negado;` — uma linha
  idêntica é mais fácil de revisar, e de tirar, do que 66 variações escritas à mão.
- **`Ver` × `Editar`, decidido rota a rota.** Gravação exige `Editar`; **exportação e consulta
  exigem só `Ver`** — se o relatório pedisse `Editar`, quem tem acesso de leitura perderia o que
  sempre teve. As exportações de Desperdícios, Notas, Gás, Óleo, Metas, Atestados, Auditoria,
  Comandas, Supervisão, Comissões, Escala e Cancelamentos entraram nessa regra.
- **Rota não mapeada não é barrada.** Barrar o desconhecido derrubaria fluxo sem aviso.

### O que fica FORA da matriz, e por quê
Login e sessão · `/api/health` · push e avisos do próprio aparelho · Meu Perfil · aceite do termo ·
a **ficha preenchida por link, sem login** · o webhook do RH · e o **QR de higiene do banheiro**,
que é lido por cliente sem conta — exigir permissão ali quebraria a coleta inteira. Cada uma tem a
razão escrita no código, e o teste cobra isso.

### O teste que impede voltar atrás
`tests/api-guarda-cobertura.test.ts` percorre `src/app/api` no **disco**: toda rota tem de estar no
mapa ou ter um motivo escrito para ficar fora, nenhuma pode estar nos dois, todo módulo citado tem
de existir na matriz, e **toda rota que grava tem de chamar alguma guarda**. Rota nova sem decisão
quebra o CI — não a produção.

### Nada muda para quem não mexer
Perfil sem linha na matriz continua com o padrão de sempre, e **Admin e CEO nunca são barrados**
(a guarda corta antes de consultar). O que muda é que "Editar" desmarcado agora significa alguma
coisa.

### Testes
- `tests/api-guarda-cobertura.test.ts` (10) — cobertura, coerência do mapa e a exigência de guarda
  em toda rota que grava.
- `tests/api-guarda.integration.test.ts` (6) — chama as rotas: com "Editar" desmarcado a gravação
  volta **403** e a exportação **continua**; com o módulo fechado a exportação também é recusada;
  sem mexer em nada tudo funciona; e o Admin não é barrado nem com a linha fechada.
- Suíte inteira: **652 testes verdes**.

---

## v1.66.0 — 2026-09-04 (As abas de dentro das telas entram na matriz — as 15 que faltavam)

### O pedido
*"Pode fazer as 15 de uma vez."*

A v1.65.0 cobriu tudo que tem endereço próprio. Faltavam as **abas que vivem dentro de uma tela
só**: elas não têm endereço, então a guarda de rota não as alcança — cada uma precisou ser
declarada e ligada na tela e na rota.

### As 15 telas, agora aba a aba
| Tela | Abas |
|---|---|
| Pagamentos | Nova · Minhas · Aprovar · Pagar · Histórico |
| Notas Recebidas | Notas lançadas · Vencimentos |
| Gestão de Troco | Cofre · Histórico |
| Inventário | Estoque · Movimentar · Contagem · Histórico |
| Manutenção | Chamados · Preventiva |
| Rotina do Supervisor | Painel de uso · Visitas |
| Solicitação de Produtos | Nova solicitação · Meus pedidos · Atendimento |
| Atestados | Lançar · Histórico · Painel |
| Central de Comunicação | Recebidos · Novo comunicado · Painel de leitura |
| Desligamentos | Solicitar · Solicitações |
| Recebimento de Gás | Lançar · Painel · Histórico · Contratos |
| Coleta de Óleo | Lançar · Painel · Histórico |
| Pessoas | Colaboradores · Férias · Variações de escala |
| Escala | Planejado · Realizado · Comparação |
| Ocorrências | Geral · Manutenção · TI |

### Uma fonte só
As abas moram em `src/lib/permissions/abas.ts`. **A matriz nasce dela** (as linhas são geradas e
encaixadas logo depois do módulo pai, o que garante a ordem que o cálculo exige), **a tela esconde
por ela** e **a rota recusa por ela**. Se cada lado tivesse a sua lista, a aba sumiria da tela e o
servidor continuaria aceitando — ou pior, o botão apareceria e o servidor recusaria.

### A recusa no servidor
Até aqui, **1 das 105 rotas de API** checava a matriz de perfis: a `/api/manager-area`, de ontem.
Agora onze rotas recusam (403) a gravação de aba fechada — Troco, Produtos, Desligamentos, Escala,
Supervisão, Gás, Pagamentos, Atestados, Óleo e as duas de Manutenção. O mapa de "qual ação pertence
a qual aba" é **explícito**: ação que não está nele não é barrada, porque barrar o que não se
conhece derrubaria rota de leitura (o `context` dos Desligamentos, a sugestão do cofre).

### Aba de consulta não finge ter "Editar"
Painel e histórico entram como **só ver**: a coluna Editar mostra um traço em vez de uma caixa que
não muda nada.

### Nada muda para quem não mexer
Aba sem linha cadastrada segue o módulo. Fechar o módulo fecha as abas dele. A tela abre sempre
numa aba que o perfil pode ver — abrir numa fechada mostraria tela vazia e pareceria defeito.

### Testes
- `tests/permissions-abas.integration.test.ts` (10) — o registro e a matriz não podem divergir:
  toda aba virou linha com o pai certo e sem endereço próprio, o pai vem antes, não há chave
  repetida em todo o sistema, as 15 telas estão cobertas, fechar uma aba não mexe nas outras, e
  fechar o módulo fecha todas.
- `tests/abas-rotas.integration.test.ts` (7) — chama as rotas: com a aba fechada, lançar coleta,
  contar o cofre, pedir produto e lançar atestado voltam **403**; com ela aberta, não; e a ação de
  leitura não mapeada continua passando.
- Suíte inteira: **636 testes verdes**.

---

## v1.65.0 — 2026-09-04 (Permissão por parte em TODO o sistema — e a Escala deixa de ser porta aberta)

### O pedido
*"Preciso disso em todos os menus e submenus, literalmente todo o sistema."*

A v1.64.0 trouxe o mecanismo e estreou nas três abas da Minha área. Esta versão o espalha
por todas as **telas com endereço próprio**: 45 partes novas na matriz de perfis.

### Onde dá para liberar/fechar agora
| Módulo | Partes |
|---|---|
| Tarefas | Histórico · Correções pendentes · Fichas |
| Comandas | Conferência por leitor · Análise de comandas em aberto |
| Cancelamentos | Cancelamento de itens · Análise · Relatório |
| Notas Recebidas | Análise de gás |
| Gestão de Troco | Escritório (fila e envios) |
| Pessoas | Mapa de funções · Avaliação · Comissões · Experiência · Mudanças de função · **Escala** (com Folgas da unidade, Trocas de plantão e Avisos ao RH) |
| Pagamentos | Relatório de freelancers |
| Metas | Configuração da meta |
| Ocorrências | Registrar ocorrência |
| Gás · Atestados · Auditoria | Relatório de cada um |
| Configurações | **as 17 telas, uma a uma** (Unidades, Usuários, Perfis, Checklists, Modelos, Checklists de visita, Comandas, Tipos de escala, Troco, Desperdícios, Ocorrências, Fornecedores, Catálogo, Padrão de produtos, Pagamentos, Valor do freelancer, Integrações) |

### Um buraco de verdade, fechado no caminho
**A Escala não tinha módulo dono.** Nenhum `nav` da matriz prefixava `/modulos/escala`, e a guarda
de rota deixa passar o que está fora do mapa: **qualquer usuário autenticado** — o Caixa incluído —
abria a grade de presença de todas as unidades, e as telas de folgas, trocas e avisos ao RH,
escrevendo o endereço. Agora a Escala é parte de Pessoas e segue a permissão dela.

### As telas de Configurações nascem restritas
Elas caíam no módulo CONFIG, que é **aberto por padrão**: a guarda deixava entrar e só a tela
respondia "Restrito ao Administrador". Agora a recusa acontece antes. Cada tela nasce com o mesmo
público que ela já aplicava sozinha — Usuários, Fornecedores e Catálogo continuam abertos à
Supervisão; Troco à Supervisão e Coordenação; o resto, Admin e CEO. **Ninguém perde nem ganha
acesso**, muda só quem diz não.

E a lista de Configurações passou a ser **derivada da permissão**: liberar Fornecedores para a
Supervisão virou marcar uma caixa, em vez de editar o código com um `if` de perfil.

### O atalho some junto com a tela
Fechar uma parte e deixar o botão na tela dá o pior dos dois mundos: a pessoa clica e volta para
onde estava. Os cartões de Pessoas, os botões de Comandas, Cancelamentos, Troco, Metas, Tarefas e o
"Folgas da unidade" da Escala agora só aparecem para quem pode abrir (`src/lib/permissions/links.ts`,
mesma regra da guarda de rota).

### A matriz abre dobrada
De 31 para 76 linhas. Módulo com partes mostra uma seta e o número delas; mesmo dobrado, avisa em
âmbar **quantas partes estão fechadas** — restrição nenhuma acontece em silêncio.

### Testes
- `tests/permissions-rotas.integration.test.ts` (10) — percorre o **disco**, não uma lista escrita
  à mão: toda tela tem dono (tela nova sem dono quebra aqui), Admin e CEO abrem tudo, o Gerente
  mantém as 28 telas da rotina, as de Configurações recusam o Gerente e aceitam a Supervisão onde
  ela já entrava, e o Caixa perde a Escala.
- `tests/permissions-admin-render.test.tsx` (5) — a matriz abre dobrada, conta as partes e acusa as
  fechadas.
- `tests/route-guard.test.ts` — atualizado de propósito: a tela interna agora resolve para a parte
  dona, não para o módulo pai.
- Suíte inteira: **619 testes verdes**.

---

## v1.64.0 — 2026-09-04 (Permissão por aba: dá para fechar Folgas/férias e manter as tarefas)

### O pedido
*"Em cada módulo, mais opções de liberação por submenus. Exemplo: folgas/férias da Minha
área quero deixar restrito para o perfil Gerente, mas deixar liberado Minhas tarefas e
Bloco de notas — e isso hoje não é permitido."*

A matriz de perfis só sabia falar de módulo inteiro: ou o Gerente tinha a Minha área toda,
ou não tinha nenhuma.

### Novo — submenus na matriz de perfis
- **A matriz passou a ter partes de dentro do módulo.** Em Configurações → Perfis de acesso,
  as linhas recuadas com **↳** são pedaços de um módulo. A Minha área estreia com três:
  **Minhas tarefas**, **Bloco de notas** e **Folgas / férias**.
- **O módulo é o teto.** Fechar "Minha área" fecha as três abas junto, mesmo que alguma tenha
  linha liberando — senão a matriz se contradiria. Marcar "Ver" sem "Editar" deixa a aba em
  **consulta**: o conteúdo aparece e os botões de criar, alterar e excluir somem.
- **A aba fechada some da tela** e a Minha área abre na primeira aba que o perfil pode ver —
  abrir numa aba fechada mostraria a tela vazia e pareceria defeito.
- **O bloco "Meu horário de trabalho" acompanha a aba de folgas**, que é onde ele mora. Deixar
  a gravação do horário aberta com a aba fechada seria uma porta lateral para o mesmo assunto.
  O **Controle de gerentes** não é aba daqui: continua com a guarda própria (Admin/CEO).

### A parte que não é desenho
**Esconder a aba é conveniência; recusar na rota é o controle.** A rota `/api/manager-area` não
checava permissão nenhuma — qualquer usuário autenticado gravava tarefa, nota, folga e horário
pela rota. Agora cada operação é confrontada com o submenu dono dela antes de qualquer gravação.
A regra de qual submenu manda em qual operação mora num arquivo só
(`src/lib/permissions/manager-area.ts`), lido pela tela **e** pelo servidor: se cada lado
tivesse a sua, o botão apareceria e o servidor recusaria.

### Nada muda para quem não mexer
Submenu **sem linha cadastrada segue o pai**. Nenhum perfil perde nem ganha acesso enquanto o
Administrador não marcar algo. O Caixa, que nasce fechado, não ganha aba de brinde; Admin e CEO
continuam sem poder ser trancados para fora; e como submenu **não tem endereço próprio**, a
barra lateral e a guarda de rota não mudaram de comportamento.

### Testes
- `tests/manager-area-route.integration.test.ts` (7) — chama **a rota**: com a aba de folgas
  fechada, agendar e excluir folga voltam **403** e nada é gravado; o horário semanal cai junto;
  tarefas e notas continuam gravando; ver-sem-editar não grava; módulo fechado recusa as três.
  **Contra o código anterior, 5 dos 7 falham.**
- `tests/permissions-submodules.integration.test.ts` (16) — o pai é o teto, o filho sem linha
  segue o pai, ADMIN/CEO não se trancam, o Caixa segue fechado, todo submenu vem depois do pai
  na lista e nenhum tem `nav` próprio.
- `tests/manager-area-render.test.tsx` (7) — a aba fechada some do HTML, a tela abre numa aba
  que existe, a aba de consulta mostra o conteúdo sem os formulários, e sem nenhuma aba
  liberada a tela diz o que houve.

---

## v1.63.0 — 2026-09-02 (Leitor de comandas: bipar fora da faixa vira conferência completa)

### O problema
O leitor só aceitava os números da **faixa do dia**. Bipar a 350, com a faixa em 1–300, respondia
*"não pertence à sequência"* — e a **contagem completa da semana simplesmente não podia ser feita
por leitor**. O caixa ficava presa às 300.

### A regra nova
**Bipar uma comanda fora da faixa do dia significa que a conferência é completa.** Não há botão para
trocar de modo: quem decide é o que se bipa. Quando o caixa começa a passar a 350, é porque está
fazendo a contagem da semana — e o sistema acompanha.

- Enquanto só houver bipadas **dentro** da faixa, a conferência segue **parcial**: as guardadas não
  viram extraviadas e o indicador "última contagem completa" não é zerado.
- Na primeira bipada **fora** da faixa, o escopo passa a ser a **sequência inteira**, a tela troca o
  aviso e diz **qual comanda** provocou a mudança — sem isso o contador salta de 300 para 648 e o
  caixa acha que o sistema enlouqueceu.
- A conferência completa é gravada **sem escopo**, que é o que a faz valer como contagem completa e
  atualizar o indicador.
- A observação da contagem registra o motivo e os números fora da faixa, para o supervisor entender
  de onde saíram as divergências.
- **Código estranho não muda nada**: bipar algo que não é da unidade é erro de leitura, não decisão
  de contar tudo.

### Detalhe que sustenta isso
A regra vive num só lugar (`src/lib/commands/scan-scope.ts`) e é usada **pela tela e pelo servidor**.
Derivar o modo do que foi bipado — em vez de guardar num estado — é o que impede a tela dizer
"parcial" enquanto o servidor grava "completa".

### Testes
- `tests/commands-scan-scope.test.ts` (9) — a borda da faixa (300 não dispara, 301 dispara), número
  de outra unidade ignorado, faixa que cobre tudo, unidade sem faixa.
- `tests/commands-scan-completa.integration.test.ts` (8) — o contexto mandando todas as ativas,
  parcial mantendo o escopo e não zerando o indicador, e a bipada fora da faixa virando completa com
  as faltantes certas, sem escopo gravado e com o motivo na observação.

---

## v1.62.1 — 2026-09-02 (Pagamentos: o número da aba dizia o limite, não o total)

### O defeito
As listas de Pagamentos paravam em **100 linhas** — e o crachá de cada aba mostrava o **tamanho da
lista carregada**. Com 340 pendências, ele dizia **100**: o teto se olhando no espelho.

O efeito prático: o gestor aprovava as 100, a tela recarregava, apareciam outras 100 — e em momento
nenhum havia como saber quantas faltavam. O **"Selecionar todas (100)"** também marcava só as
visíveis, então "aprovar todas" nunca era todas.

### Corrigido
- **O crachá vem de um `count` de verdade.** Se são 340, a aba diz 340.
- **Teto de 100 → 500**, agora numa constante com nome (`LIMITE_DA_LISTA`). Antes era o número 100
  repetido em quatro consultas — o tipo de número que muda em três lugares e esquece o quarto.
- **A tela avisa quando a lista foi cortada**: *"Mostrando 500 de 640 lançamento(s). Resolva estes e
  recarregue — a fila continua depois deles."* O silêncio era o problema, não o teto.
- **"Selecionar todas" vira "Selecionar as carregadas"** quando a lista está no teto. Dizer "todas"
  faria o gestor aprovar 500 e achar que zerou a fila.

### Testes
`tests/payments-limite.integration.test.ts` (5) — o total vindo de `count` e não do tamanho da
lista, o teto respeitado, a relação "carregado < total" que dispara o aviso, e as contagens
respeitando o papel (quem não paga vê zero na fila de pagamento).

---

## v1.62.0 — 2026-08-31 (Escala: as folgas da unidade numa tela só)

### O problema, visto na tela
A grade estava **genérica**: a cozinha inteira folgando na sexta. A causa é o cadastro antigo, que
não perguntava o dia da folga — perguntava uma "data de início do ciclo", e quem cadastrou usou a
mesma para todos. Com âncora igual, o gerador dá folga no mesmo dia para todo mundo.

A configuração por colaborador (v1.60) resolve isso, mas **uma pessoa por vez**. Em 20
colaboradores × 15 unidades, ninguém abre 300 formulários — e a escala continua genérica.

### O que muda
**Escala → "Folgas da unidade"**: uma linha por pessoa, com o tipo de escala e o dia de folga.

- **"Buscar definições de cada colaborador"** traz o que cada um já tem — a tela abre assim, e o
  botão devolve a esse estado depois de mexidas que você quiser descartar.
- **Um único "Salvar folgas"**, com uma data de início comum. Cada gravação abre vigência e fecha a
  anterior na véspera, como no cadastro individual — os meses passados não mudam.
- **Contador por dia da semana** no alto, com o dia sem ninguém em vermelho. É o número que impede
  deixar a segunda-feira descoberta — ou repetir o problema de todo mundo no mesmo dia.
- **Quem está sem escala aparece na lista**, destacado. Escondê-los repetiria o problema que a tela
  veio resolver: são justamente os que somem da grade.
- **Um erro não derruba o lote**: salva o resto e diz quem faltou, com o motivo. Recusar tudo por
  causa de um obrigaria a refazer as 19 linhas que estavam certas.
- Ciclo que não fecha na semana (12x36) não oferece dia fixo e explica por quê.

### Testes
- `tests/folgas-lote.integration.test.ts` (11) — lista todos (inclusive sem escala), grava por dia,
  respeita a vigência, um erro não derruba o lote, 12x36 recusado com motivo, escopo por unidade.
- `tests/folgas-lote-render.test.tsx` (6) — o botão de buscar definições, o que a pessoa já tem, o
  contador por dia, quem está sem escala e a explicação do ciclo que não fecha na semana.

---

## v1.61.2 — 2026-08-31 (Escala: quem está sem escala aparece, e o Realizado para de "preencher")

### O relato
*"O botão preencher automaticamente deve funcionar para o Planejado; se quiser o Realizado igual, usa o Puxar."*

### O que se descobriu ao investigar
1. **O Planejado já é** o que se pedia: a escala inicial do mês, montada a partir da configuração de
   cada colaborador. **Nada no sistema cria ajuste manual no Planejado** — não há o que preencher.
2. **Quem está sem escala cadastrada some da grade em silêncio.** A lista já era calculada e
   **nunca era mostrada**. São exatamente as pessoas "faltando" no Planejado, e o gerente só
   descobria no fim do mês.

### O que muda
- **Faixa vermelha em todas as abas** com quem está fora da grade, os nomes, e um link que abre o
  cadastro de escala. Em **todas** as abas de propósito: a pessoa falta em todas, e o gerente vive
  no Realizado — mostrar só no Planejado esconderia o aviso de quem precisa vê-lo.
- **"Preencher automaticamente" deixou de existir no Realizado.** Virou **"Completar dias vazios"**,
  que é o que ele faz. O nome antigo sugeria planejar — e planejar é o que o Planejado faz sozinho.
- **"Puxar Realizado = Planejado" passa a avisar o que destrói**: o texto diz que faltas, atestados
  e férias já lançados serão substituídos pelo previsto.
- A aba Planejado explica de onde ela vem, para ninguém procurar um botão que não deve existir.

### Testes
`tests/schedule-client-render.test.tsx` (5) — o Realizado sem "Preencher automaticamente" e com
"Completar dias vazios", a faixa com os nomes de quem falta, e nenhum alarme quando não falta
ninguém.

---

## v1.61.1 — 2026-08-28 (Tipos de escala: a tela diz onde fica o dia da folga)

### Corrigido
Quem abria **Configurações → Tipos de escala** procurando o **dia da folga** não o encontrava — e a
conclusão natural era que o recurso não existe. Ele existe, mas é **de cada colaborador** e mora em
**Escala → "Cadastrar escala"**.

A tela agora avisa logo no alto, com link direto: *"Procurando o dia da folga? Não é aqui."* — e
explica a divisão: aqui fica o **ciclo** (6x1, 12x36), que vale para a rede; o dia da folga é da
pessoa.

O texto também deixou de falar em **"parte 2"**, que é vocabulário de quem constrói, não de quem usa
— e além disso já estava velho, porque a parte 2 foi publicada.

### Testes
`tests/schedule-templates-render.test.tsx` (+2) — o aviso aparece com o caminho, e a tela não menciona
mais "parte 2".

---

## v1.61.0 — 2026-08-28 (Escala: as antigas vêm para o formato novo, e o 12x36 fica correto)

Parte 3 de 3.

### O que a migração faz
Na tela de Escala, o Admin vê **"N escalas ainda no formato antigo"** e um botão para trazê-las,
escolhendo **a partir de quando** o formato novo vale.

- **O passado não muda.** A escala antiga é **fechada na véspera** da data escolhida e a nova vale
  dali em diante. Reescrever a vigência inteira também funcionaria, mas mudaria o Planejado de meses
  que a operação já conferiu.
- **6x1 e 5x2 não mudam nem no futuro**: o dia da folga é **deduzido da âncora** que a escala já
  usava. Há teste comparando os dois geradores dia a dia, por 8 semanas, para as 7 âncoras possíveis.
- **12x36 fica correto** — e aqui a mudança é o objetivo. A regra antiga decidia pela paridade do dia
  do mês e produzia `31/08 T · 01/09 T`, dois dias seguidos de trabalho em toda virada de mês com 31
  dias. A âncora da migração é escolhida para que **o dia do corte continue sendo o mesmo** (de
  trabalho ou de folga), senão a escala inverteria e a troca de turno da unidade iria junto.
- **Escala personalizada alternada** (ex.: `TFTFTFF`) **não é traduzida**: ela não é "trabalha X,
  folga Y", e traduzir com o mesmo número de dias produziria uma escala diferente da que a pessoa
  cumpre. A tela **diz o nome** de quem ficou de fora.
- Rodar o botão duas vezes não duplica nada.

### Horários na grade
A linha do colaborador passa a mostrar o **horário da escala** (o dele, ou o herdado do tipo) no
lugar do rótulo do turno.

### Testes
- `tests/schedule-legacy.test.ts` (13) — a tradução da máscara, a recusa da máscara alternada, a
  **prova de que 6x1/5x2 dão resultado idêntico** nos dois geradores, e o 12x36 mantendo o dia de
  trabalho no corte.
- `tests/schedule-migrate.integration.test.ts` (10) — só Admin migra, o passado fechado na véspera,
  o dia da folga deduzido, a personalizada intacta, e rodar de novo sem duplicar.

---

## v1.60.0 — 2026-08-28 (Escala: dia de folga por colaborador, com vigência)

Parte 2 de 3. É onde o **dia da folga** finalmente aparece — na parte 1 só existia o ciclo.

### Onde fica
**Escala → "Cadastrar escala" → Configuração de escala do colaborador.** Escolhe-se o colaborador, o
tipo de escala e então a folga.

### Três modos de folga
- **Folga fixa semanal** — o mesmo dia toda semana, sem variação.
- **Folga fixa + domingo em ciclo** — dia fixo, mas de N em N semanas a folga cai no **domingo**.
  Sem esse modo, "folga fixa na terça" significaria **nunca** folgar num domingo.
- **Folga somente em ciclo** — sem dia fixo; anda conforme o ciclo.

Os modos só aparecem quando o **ciclo fecha em 7 dias**. Num ciclo de 6 ou de 2 dias a folga anda de
dia da semana sozinha, e oferecer "dia fixo" seria prometer o que o gerador não cumpre — nesse caso
a tela pede o **início do ciclo** e diz por quê.

### A vigência: o passado para de mudar
Toda escala gravada vale **a partir da data informada**, e a anterior é **fechada na véspera** (não
sobrescrita). Antes havia **uma** configuração por pessoa, valendo para sempre: mudar a folga em
agosto reescrevia a grade de março. Agora cada dia da grade consulta a versão que valia **nele**.

### O 12x36 já sai certo nas escalas novas
O gerador das versões cadastradas conta **dias corridos** desde a âncora. O antigo usava a paridade
do dia do mês e produzia `31/08 T · 01/09 T` — dois dias seguidos de trabalho em toda virada de mês
com 31 dias. **As escalas antigas seguem no gerador de antes de propósito**: trocar o motor delas
mudaria grades já vistas, e isso é decisão da parte 3, não efeito colateral desta.

### Horários
Entrada, intervalo e saída podem ser do colaborador; em branco, herda do tipo de escala.

### Migração
Aditiva, com **backfill**: cada cadastro atual vira a primeira vigência, começando na própria
data-âncora — então o Planejado dos meses já vistos continua idêntico. A única remoção é o índice
**único** (colaborador, unidade), que era justamente o que impedia a segunda vigência de existir.
Nenhum dado é apagado.

### Testes
- `tests/schedule-vigencia.test.ts` (20) — qual versão vale em cada dia, bordas, antes da primeira
  vigência, versões sobrepostas, a âncora que faz a folga cair no dia certo, e os três modos.
- `tests/schedule-planned.test.ts` (14) — 6x1 e 5x2 com folgas consecutivas dando a volta na semana,
  4x2 andando, o modo domingo-em-ciclo sem deixar semana sem folga, e a **prova de que o 12x36 não
  produz "TT" em 60 dias**.
- `tests/employee-schedule.integration.test.ts` (12) — exigências por tipo de ciclo, a vigência
  fechando na véspera, regravar na mesma data corrigindo em vez de duplicar, e nunca duas vigências
  abertas ao mesmo tempo.

---

## v1.59.0 — 2026-08-28 (Escala: cadastro de tipos, no lugar da lista fixa)

Parte 1 de 3 da configuração de escala por colaborador.

### Por que um cadastro, e não mais opções no código
As escalas eram cinco, fixas no código (12x36 ímpar/par, 6x1, 5x2, personalizada). Toda escala nova
que o Ministério do Trabalho permite dependeria de uma alteração no sistema.

Há uma simplificação que resolve isso: quase toda escala é **"trabalha X dias, folga Y"** — 6x1,
5x2, 5x1, 4x2 — e o **12x36 também**, porque em dias de calendário ele é **1 × 1**, dia sim, dia
não. Guardando o **ciclo** em vez de um nome fechado, a operação cria o que precisar.

### O que muda
- **Configurações → Tipos de escala**: nome ("6x1 Tarde"), ciclo (X × Y) e horários padrão de
  **entrada, intervalo e saída**.
- A tela mostra o ciclo **em palavras** antes de salvar — *"trabalha 6, folga 1 · ciclo de 7 dia(s)
  · fecha na semana"*. Número de ciclo é abstrato; ver a frase evita o 6x2 digitado sem querer.
- **"Fecha na semana"** é o que permitirá, na parte 2, dizer *"folga sempre no domingo"*. Ciclo de
  outro tamanho faz a folga andar de dia da semana sozinha, e prometer dia fixo seria mentira.
- Recusas explicam: ciclo **sem folga** marcaria o mês inteiro como trabalho; **nome repetido** é
  recusado dizendo qual, porque o nome é a única coisa visível na hora de escolher o tipo do
  colaborador.
- Horário aceita `2217` e vira `22:17`; `25:00` é recusado em vez de "corrigido" para 01:00 —
  gravar um horário que ninguém digitou é pior do que pedir de novo.
- Os cinco tipos comuns nascem sozinhos na primeira abertura, **sem horários**: o mesmo 6x1 é de
  manhã numa unidade e à tarde na outra.

### O que vem depois
**Parte 2**: configuração por colaborador — tipo de escala, **dia fixo de folga**, horários próprios
e **vigência** ("a partir de quando vale"), para que mudar a folga não reescreva os meses passados.
**Parte 3**: o gerador do Planejado passando a contar **dias corridos** desde a âncora — o que
corrige o 12x36, hoje decidido pela paridade do dia do mês e que gera **dois dias seguidos de
trabalho** em toda virada de mês com 31 dias.

### Migração
Aditiva: tabela `schedule_templates`. Nada existente muda — a escala atual continua funcionando
como está até a parte 3.

### Testes
- `tests/schedule-templates.test.ts` (10) — normalização de horário, rótulo do ciclo, "fecha na
  semana" e os tipos padrão.
- `tests/schedule-templates.integration.test.ts` (12) — permissão, criar/editar, horário sem os
  dois pontos, hora impossível, nome repetido, ciclos sem sentido, inativar.
- `tests/schedule-templates-render.test.tsx` (7) — a tela mostra o ciclo em palavras, o 12x36 sem
  a promessa de dia fixo, horários com intervalo e o estado inativo.

---

## v1.58.0 — 2026-08-26 (Catálogo: importa a lista do fornecedor como ela vem)

### O que estava acontecendo
O importador exigia uma coluna chamada **Nome**. A lista real da rede (BEBIDAS.xlsx, 214 produtos)
vem assim:

```
BEBIDAS | QUANT | UN | COD. BARRAS
CERVEJA BRAHMA 600ML | 24 | UN | 7891149010400
```

O cabeçalho da primeira coluna **não é um rótulo — é o nome da categoria**. Sem coluna "Nome", o
importador ignorava as 214 linhas **em silêncio** e respondia "0 criados", sem dizer por quê.

### O que muda
- **A lista do fornecedor é aceita como vem.** Nomes na primeira coluna; se o cabeçalho dela não for
  um rótulo conhecido, vira a **categoria** de todos os produtos daquele arquivo. Colunas nomeadas
  (`Nome`, `Origem`, `Categoria`, `Medida`), quando existem, continuam tendo prioridade.
- **QUANT e COD. BARRAS passam a ser guardados** (`packSize`, `barcode`). O código sai e entra como
  **texto**: como número, "070847033301" perderia os zeros à esquerda e deixaria de ser o código do
  produto — 12 dos 214 estão nessa situação.
- **Reimportar a lista revisada atualiza, não duplica.** O produto é reconhecido pelo código de
  barras, então "600ML" → "600 ML" é atualização, não um segundo cadastro.
- **A origem virou escolha explícita** na tela, porque a planilha do fornecedor não fala de Fábrica
  ou CD — adivinhar em silêncio jogaria o catálogo inteiro para o lado errado.
- **O resultado conta o que aconteceu**: quantos criados, atualizados, quantas linhas sem nome foram
  ignoradas, qual categoria veio do cabeçalho e qual origem foi aplicada.
- **Arquivo trocado é recusado com motivo.** Uma coluna só, sem nenhum rótulo, é a forma de um .txt
  ou de um relatório com título na primeira linha: em vez de cadastrar "Relatório de estoque" como
  produto, a tela pede a coluna de nomes.
- **Exportar serve de modelo**: as colunas do export são exatamente as que a importação entende, e
  com o catálogo vazio sai só o cabeçalho para preencher.
- A busca do catálogo passa a achar por **código de barras**.

### Migração
Aditiva: `packSize` e `barcode` em `products`, com índice no código de barras. Nenhum produto
existente muda.

### Testes
- `tests/products-sheet.test.ts` (21) — o formato real (categoria no cabeçalho, QUANT, zeros à
  esquerda), o formato antigo continuando válido, e os casos que quebram planilha de verdade:
  linha em branco, linha sem nome, cabeçalho repetido no meio, planilha sem cabeçalho.
- `tests/products-import.integration.test.ts` (8) — grava com categoria/embalagem/código,
  reimportar atualiza, renomeado com o mesmo código não duplica, arquivo trocado é recusado, e o
  ciclo exportar → importar fecha nas mesmas colunas.
- `tests/product-catalog-render.test.tsx` (6) — a tela mostra a escolha de origem, explica o
  formato real e exibe embalagem e código.

---

## v1.57.1 — 2026-08-25 (Dashboard: o alerta de ocorrências volta a ter sujeito)

### Corrigido
O cartão "Precisa da sua atenção" mostrava **"141 aberta(s) há mais de 48h."** — aberta o quê? A
frase era montada juntando dois trechos, e só o **primeiro** nomeava o assunto. Com **zero
críticas** — o caso comum — o primeiro trecho sumia e levava o sujeito junto. No cartão mais
visível do sistema, um número sem assunto.

Agora o assunto vai no primeiro trecho que existir, e o segundo herda dele:

- com os dois: *"3 ocorrência(s) crítica(s) aberta(s) · 141 aberta(s) há mais de 48h."*
- só as antigas: *"141 ocorrência(s) aberta(s) há mais de 48h."*

Sem repetir "ocorrência(s)" duas vezes na mesma linha — o cartão existe para ser lido de relance.

### Testes
`tests/dashboard-attention-text.test.ts` (6) — cada combinação, o assunto aparecendo uma vez só,
toda frase terminando em ponto e números estranhos não quebrando o texto.

---

## v1.57.0 — 2026-08-25 (Cancelamento de ITENS, antes de virar cupom)

### O furo que faltava cobrir
O cupom cancelado já era controlado. O que ninguém via era o item retirado do **pedido em aberto**:
o garçom lança, o cliente desiste, o item sai da comanda — e se o produto **já tinha saído da
cozinha**, alguém consumiu e nada foi pago.

### Duas decisões que sustentam a tela
- **"O produto já tinha saído da cozinha?" é a pergunta central.** Cancelar antes de o produto sair
  é desistência e custa zero; cancelar depois é perda ou consumo sem pagamento. Somar os dois num
  total único esconderia justamente a parte que dói — por isso o painel mostra **valor cancelado** e
  **valor já entregue** separados.
- **A foto é cobrada só quando o produto saiu.** Exigir foto de uma desistência que nunca virou
  produto seria burocracia sem prova nenhuma — e burocracia inútil é o que faz o gerente parar de
  registrar. Quando o produto saiu, a foto dele de volta é a prova de que voltou.

### A troca não entra aqui
Trocar Coca por Fanta é feito **direto no Teknisa** e mantém a venda. E é justamente por a troca
existir que o cancelamento puro virou exceção a explicar — a tela diz isso antes do formulário, e a
lista de motivos padrão **não oferece "cliente mudou de ideia"**: oferecer ensinaria a cancelar onde
bastava trocar.

### Quem registra
O **gerente**. O PDV já exige a senha dele para cancelar item, então ele está presente em todo
cancelamento por definição — registrar aqui é anotar o que ele já faz, no momento em que já está
parado digitando a senha.

### Onde fica
Em **Cancelamentos → 🍽️ Cancelamento de itens** (`/modulos/cancelamentos/itens`). Tabela própria
(`ItemCancellation`), porque item tem produto, quantidade, garçom e mesa, enquanto cupom tem número
e total — forçar na mesma tabela deixaria metade dos campos vazios. Motivos também em lista própria.

### Migração
Aditiva: duas tabelas novas (`item_cancellations`, `item_cancellation_reasons`). Nada existente
muda. Os seis motivos padrão nascem sozinhos na primeira abertura da tela — e **só** com a tabela
vazia, para que um motivo apagado pelo Admin não volte por conta própria.

### Testes
- `tests/item-cancellations.integration.test.ts` (12) — foto cobrada só quando entregue, validações,
  unidade de outro gerente, hora futura, e os números do mês separando entregue de não entregue.
- `tests/item-cancellations-render.test.tsx` (6) — a tela aponta a troca, mostra a pergunta central,
  destaca o item entregue com a foto e monta sem registros e sem motivos.

---

## v1.56.0 — 2026-08-25 (Cancelamentos: registro na hora, com foto do cupom)

### Por que dentro do módulo que já existe
O controle de cancelamentos pedia motivo, foto do cupom e hora. **Motivo já existia** — assim como
número do cupom, valor, operador, pendência de justificativa, % justificado, ranking por operador e
os relatórios. Levar isso para Ocorrências custaria todos esses números (e alertaria a supervisão a
cada cupom, virando ruído); um módulo novo partiria o histórico em dois lugares.

### Parte 1 — o registro (esta versão)
- **"Registrar cancelamento (com foto)"** na tela de Cancelamentos, para o **gerente**: foto do
  cupom pela câmera (**obrigatória**), hora (já preenchida com "agora", editável), nº do cupom,
  valor, operador, motivo e observação.
- **Com motivo, nasce justificado** — voltar depois para justificar o que acabou de ser explicado
  seria trabalho repetido. Sem motivo, entra na fila de pendências como antes.
- **A foto se junta ao que veio do Teknisa** quando o cupom já foi importado, em vez de criar um
  segundo registro: duplicar contaria o mesmo cancelamento duas vezes no valor do mês.
  `"0042"` e `"42"` são o mesmo cupom (o Teknisa exporta com zeros à esquerda).
- **A hora decide o dia operacional**: um cancelamento à 01h pertence à operação do dia anterior, e
  tratar como "hoje" jogaria a conciliação para o dia errado.
- Na lista, cada cancelamento mostra a hora e **"Ver foto do cupom"** — ou **"Sem foto do cupom"**,
  que é justamente o caso que a parte 2 vai cobrar.

### Por que o CSV do Teknisa continua entrando
Ele é o que garante que **todo** cancelamento apareça. Se o controle dependesse só do lançamento
manual, o cancelamento suspeito simplesmente não seria lançado — e um controle que o controlado
pode omitir não controla nada. As duas pernas se cruzam na **parte 2** (conciliação).

### Migração
Aditiva: `photoPath`, `canceledAt`, `source` (IMPORT|MANUAL) e `registeredById` em
`cancellations`. Os registros existentes ficam como IMPORT e sem foto — que é o que são.

### Testes
- `tests/cancellations-register.integration.test.ts` (12) — sem foto não passa, com/sem motivo,
  duplicado, unidade de outro gerente, o encontro com o registro importado (sem duplicar, com zeros
  à esquerda), importado que já tem foto, madrugada caindo no dia anterior e hora futura recusada.
- `tests/cancellations-client-render.test.tsx` (7) — a tela monta para gerente e Admin, a foto
  aparece como link e a ausência dela aparece como aviso.

---

## v1.55.4 — 2026-08-24 (Comandas: o botão passa a mostrar que a conferência foi feita)

### O relato
*"Continua errado, clicar em confirmar conferência parece sempre pendente."*

A v1.55.3 pôs a hora no quadro do alto da tela — e estava certo, mas **insuficiente**: o botão fica
no fim de uma grade de 300 números, e a essa altura o topo já saiu da tela. Nada mudava perto do
dedo, e uma tela que não muda onde se está olhando **parece uma tarefa que não foi feita**.

### Corrigido
- **A confirmação mora junto do botão**: ao registrar, aparece ali mesmo
  *"✓ Conferência de hoje registrada às 15:33 (faixa do dia)"*.
- **O botão muda de papel**: vira *"Reenviar conferência (corrigir)"* e deixa de ser o botão
  principal da tela — porque a ação principal já foi feita.
- **O atalho "Todas presentes" para de gritar** quando o dia já está registrado: continua
  disponível para corrigir, sem se apresentar como pendência.
- A mudança é **imediata**, sem esperar o `router.refresh()`: o servidor confirma e a tela muda no
  mesmo instante.

### Testes
`tests/commands-client-render.test.tsx` (+3) — registrada vira "reenviar" com a confirmação ao
lado, sem contagem hoje o botão continua "Confirmar conferência", e contagem de **ontem** não conta
como feita hoje.

---

## v1.55.3 — 2026-08-24 (Comandas: a confirmação passa a ter prova visível)

### O relato
"Não confirma a conferência." E confirmava: o servidor gravava e a mensagem verde aparecia. Mas o
alto da tela dizia **"Contagem de hoje já registrada"** antes e depois do envio — texto idêntico,
porque a contagem do dia já constava. Sem nada mudando onde a pessoa olha, a conclusão certa a
tirar é que o botão não funcionou.

### Corrigido
- O quadro do alto passa a dizer **a hora e quem registrou**: *"Contagem de hoje registrada às
  15:13 por Alan (faixa do dia) — pode reenviar para corrigir."* **A hora muda a cada envio** — é
  ela que prova que foi.
- Coluna `updatedAt` em `command_counts` (migração **aditiva**). Reenviar para corrigir é rotina, e
  não havia registro de *quando* o último envio aconteceu.

### Um segundo defeito, achado no caminho
"Todas presentes" numa contagem **parcial** reabria a grade marcando **toda a sequência** de verde —
inclusive as comandas guardadas, que ninguém tocou. A tela afirmava que 651 comandas foram
conferidas quando só 251 foram. Agora a reabertura respeita o escopo da contagem
(`conferidasDaUltimaContagem`).

### Testes
- `tests/commands-client-render.test.tsx` (+3) — o alto mostra hora e autor, a completa não se
  anuncia como faixa do dia, e sem contagem hoje não há hora.
- `tests/commands-grid.test.ts` (+3) — "todas presentes" parcial vale só para o escopo; completa
  vale para a sequência inteira; contagem normal reabre com o que foi marcado.

---

## v1.55.2 — 2026-08-24 (Comandas: o atalho "todas presentes" segue a faixa do dia)

### Corrigido — achado ao conferir a v1.55.0 em produção
Dois problemas que a **faixa do dia** criou e passaram despercebidos:

1. **O atalho "Todas presentes" ignorava a faixa.** Ele mandava `allPresent` puro, sem escopo: com a
   faixa do dia aberta (2 a 300), um toque registrava as **651** como presentes **e marcava a
   contagem como COMPLETA** — zerando o indicador "última contagem completa" com uma contagem que
   nunca aconteceu. Um clique bem-intencionado apagava a única informação que dizia há quanto tempo
   ninguém confere o estoque guardado.
2. **Os avisos diziam "TODAS as comandas"** mesmo conferindo só a faixa. Texto de confirmação é
   exatamente onde a palavra errada faz alguém decidir errado.

Agora o atalho manda o **escopo da conferência aberta**, pergunta nomeando a faixa
("todas as comandas da FAIXA DO DIA (2 a 300)?") e a mensagem de sucesso diz o que foi registrado.
Unidade sem faixa configurada **não muda em nada**: segue registrando contagem completa.

### Detalhe que sustenta isso
O modo (faixa do dia / completa) subiu para o componente de Comandas: o atalho mora **fora** da
grade e precisava do mesmo modo, senão os dois registrariam coisas diferentes na mesma tela. E a
grade e o atalho passam a partir da **mesma lista** de conferíveis (`conferiveisDaGrade`) — antes
cada um calculava a sua, e o atalho registrava como presentes comandas que a grade nem deixava tocar.

### Testes
- `tests/commands-count-route.integration.test.ts` (+2) — "todas presentes" **com** escopo continua
  PARCIAL (não vira "última contagem completa"), e **sem** escopo continua completa.
- `tests/commands-grid.test.ts` (+3) — grade e atalho partindo da mesma lista.

---

## v1.55.1 — 2026-08-24 (Comandas: o servidor recusa faixas sobrepostas)

### Corrigido
A tela de Configurações sempre disse **"as faixas não devem se sobrepor"** — e o servidor aceitava
salvar. Uma unidade acabou com `2–300` e `1–700` ao mesmo tempo: as mesmas comandas em duas faixas,
uma dizendo "conferida na madrugada" e a outra "só na semanal". Regra que só existe como recado é
regra que vai ser violada.

- Criar ou editar faixa que invada outra é **recusado** (`409`), com mensagem dizendo **qual** faixa
  colide e **quais comandas** ficariam duplicadas — em vez do "Dados inválidos" genérico.
- `AdminResult` ganhou `message`: quando o caso conhece um detalhe que a rota não conhece, é ele
  que chega na tela.
- **Faixa inativa não disputa comanda** (está fora da sequência), mas **reativar é checado** — são o
  mesmo problema visto de dois ângulos.
- Faixas **encostadas** (`1–300` e `301–700`) continuam válidas: se isso acusasse colisão, o jeito
  certo de cadastrar seria impossível.

### Para quem já tem cadastro sobreposto
Ajuste primeiro a faixa **que invade** (a maior) e depois a outra. Corrigir a menor primeiro é
recusado — ela ainda colide com a maior. A mensagem diz com quem.

### Testes
- `tests/commands-ranges.test.ts` (11) — encostadas não colidem, uma dentro da outra colide,
  pontas, comanda única, e a mensagem no singular/plural.
- `tests/commands-sequence-admin.integration.test.ts` (6) — cadastro certo passa, `1–700` é
  recusado nomeando a faixa, editar para invadir é recusado **e não grava**, editar a própria faixa
  continua possível, inativa/reativar, e outra unidade não interfere.

---

## v1.55.0 — 2026-08-24 (Comandas: a grade respeita a faixa do dia)

### O problema
No meio da semana a unidade usa só parte das comandas (Moreira: 1 a 300) e guarda o resto. A grade
do gerente, porém, julgava a **sequência inteira** — as 348 guardadas caíam como faltantes **todo
dia**: centenas de divergências falsas e o supervisor alertado à toa.

A faixa já existia e o **leitor do caixa** já a respeitava (o campo "Madrugada" da sequência, em
Configurações → Comandas). A grade é que a ignorava.

### Corrigido
- A grade abre **na faixa do dia**: só esses números aparecem, e as guardadas não são julgadas nem
  viram extraviadas.
- Seletor **"Esta conferência: Faixa do dia (300) · Completa (648)"** no topo da grade, com uma
  linha dizendo o que cada uma julga. A completa é a da semana.
- A conferência do dia vai ao servidor como **contagem parcial** (`scopeNumbers`), então o
  indicador **"Última contagem completa"** continua honesto — a parcial não o zera.
- Contadores passam a contar **dentro do universo**: em faixa do dia, a marcação de uma contagem
  completa anterior não faz mais a tela dizer "648 ok / 300".
- "Limpar" só limpa o que está sendo conferido, e as **baixadas** exibidas ficam restritas à faixa.
- Unidade que confere tudo todo dia **não muda em nada**: sem faixa configurada, o seletor nem
  aparece. Faixa que cobre a sequência inteira também não conta como faixa.

### Testes
- `tests/commands-grid.test.ts` (+5) — universo por modo, sem faixa, faixa que cobre tudo, e as
  guardadas não caindo como faltantes.
- `tests/commands-client-render.test.tsx` (+3) — a grade **abre na faixa** (a 301 não é
  renderizada), o contador não fala da sequência inteira, e sem faixa tudo continua aparecendo.

---

## v1.54.3 — 2026-08-24 (Tarefas obedece o seletor de unidade do cabeçalho)

### O problema por trás do "voltar"
O app tinha **dois filtros de unidade que não se falavam**:

- o **seletor global** do cabeçalho (o chip com o nome da unidade) grava `?unidade=` + cookie;
- a tela de **Tarefas** lia só `?unit=`, o parâmetro dos atalhos do Dashboard.

Resultado: o cabeçalho dizia "Moreira" e a lista mostrava a rede inteira. A unidade que parecia
"perdida" ao voltar de uma tarefa **nunca esteve aplicada** — por isso a correção da v1.54.2, que
levava o filtro no link, não resolveu o caso de quem escolhe a unidade lá em cima.

### Corrigido
A tela de Tarefas passa a **obedecer o seletor**. Precedência, do mais explícito para o mais
implícito (`src/lib/scope/unit-filter.ts`):

1. `?unit=todas` — "ver todas", e vence o seletor;
2. `?unit=<ids>` — filtro explícito da tela (atalhos do Dashboard), aceita vários;
3. `?unidade=<id>` — o seletor refletido na URL;
4. o **cookie do seletor** — o que o chip mostra. É o padrão.

- **"Ver todas as unidades"** passou a ser explícito (`?unit=todas`): sem isso, um `/tarefas` sem
  parâmetro voltaria a cair no seletor e o link não sairia do lugar.
- Com **uma unidade só** no alcance, a tela nunca se diz "filtrada" — senão ofereceria um "ver
  todas" que não muda nada.
- Unidade fora do alcance do usuário continua ignorada: isto é filtro de tela, e quem garante o
  escopo é o `unitScopeWhere` no banco (regra nº 3).

### Testes
`tests/unit-filter.test.ts` (9) — cada nível da precedência, várias unidades, unidade de outro
grupo ignorada, usuário de uma unidade só e usuário sem unidade alguma.

---

## v1.54.2 — 2026-08-24 (Tarefas: o "voltar" devolve a lista da unidade)

### Corrigido
Abrir uma tarefa e clicar em **"← Tarefas"** caía na lista de **todas as unidades**. Quem estava
vendo Moreira perdia o lugar e tinha de filtrar de novo — a cada tarefa aberta.

O link do "voltar" era um `/tarefas` fixo, sem o filtro que a lista usa (`?unit=`). Agora o filtro
**viaja com o link**: a lista o manda no link do detalhe e o detalhe o devolve na volta.

- `src/lib/tasks/links.ts` — `hrefDetalheTarefa` e `hrefVoltarTarefas`, juntos porque só funcionam
  em par: se só um lado carregasse o parâmetro, a volta continuaria caindo na lista geral.
- O destino do "voltar" é **sempre** `/tarefas`; o parâmetro só reconstrói o filtro, e a lista o
  valida contra as unidades do usuário (escopo no servidor, regra nº 3).
- Tarefa de módulo ainda pendente continua abrindo o módulo, como antes.
- A seta **←** do cabeçalho já usava o histórico do navegador e sempre funcionou — o defeito era
  só do link dentro da página.

### Testes
- `tests/tasks-links.test.ts` (4) — ida e volta com o mesmo filtro, URL limpa sem filtro, várias
  unidades (`u1,u2`), e a volta nunca saindo de `/tarefas` com parâmetro malicioso.
- `tests/task-item-render.test.tsx` (4) — o link sai no HTML com a unidade, inclusive na tarefa
  **concluída** (a tela exata do relato).

---

## v1.54.1 — 2026-08-24 (URGENTE — a conferência em grade não estava registrando nada)

### O que estava acontecendo
A rota `/api/commands/count` **descartava a grade**. A tela mandava as comandas marcadas
(`presentNumbers`, `inUseNumbers`, `scopeNumbers`); a rota repassava só `absentNumbers`, que a grade
não usa. O servidor recebia uma grade vazia e concluía que **não faltava nada**:

- gravava a contagem do dia com **0 faltando**, qualquer que fosse a marcação;
- **não abria divergência** para comanda nenhuma, e o supervisor não era avisado;
- **aceitava sem observação**, porque para ele não havia falta;
- salvava a grade **em branco** — no dia seguinte ela reabria zerada.

A função `submitCount` estava certa e testada. O que faltava era teste **na rota**: os campos
morriam no caminho entre a tela e a função, e nenhum teste passava por ali.

### O beco sem saída do botão
Comandas **em apuração** e **baixadas** ficam na grade só para o número não sumir da sequência —
são desabilitadas e se resolvem no bloco de Divergências. A tela, porém, as contava como faltantes.
Com tudo o que dava para marcar marcado, o contador zerava e **o campo de observação sumia** — mas
a confirmação continuava recusando por falta de observação. Botão sem resposta possível.

### Corrigido
- A rota repassa `presentNumbers`, `inUseNumbers` e `scopeNumbers` (como `undefined` quando não
  vêm — `[]` significaria "nada marcado" e transformaria a sequência inteira em falta).
- A tela julga o mesmo universo que mostra (`ausentesDaGrade`, em `src/lib/commands/grid.ts`) e
  manda o **escopo** da conferência, para em apuração não reabrir divergência a cada contagem.
- A recusa por falta de observação agora **aparece no campo**: ele fica em vermelho, recebe o foco,
  a tela rola até ele e o texto diz que sem isso a conferência não é registrada. Antes o aviso saía
  num banner longe do botão e parecia que o botão estava quebrado.

### Testes
- `tests/commands-count-route.integration.test.ts` (5) — chama **a rota**: falta vira divergência,
  a grade é gravada, em uso conta como presente, contagem parcial só julga o escopo dela, e sem
  observação o **servidor** recusa. Contra o código anterior, 3 destes falham.
- `tests/commands-grid.test.ts` (5) — inclusive o beco sem saída.

---

## v1.54.0 — 2026-08-21 (Notas: vários boletos por nota, cada um acompanhado)

### Novo
- **A nota aceita vários boletos, sem limite de quantidade.** Abaixo do vencimento há "Adicionar outro boleto"; cada um tem
  vencimento e valor próprios. O **boleto 1 recebe automaticamente o que sobra** do valor da nota —
  quem lança não precisa recalcular à mão o que o sistema sabe fazer.
- **Cada boleto entra sozinho no acompanhamento de vencimentos**, com o valor dele, identificado
  como "boleto 2 de 3" — e **alerta a supervisão e o financeiro na data dele**.
- **Os boletos também se editam** em "Ver e editar" (Supervisão/Admin): corrigir vencimento, corrigir
  valor, acrescentar ou remover boleto de uma nota já lançada. Sem isso, um vencimento digitado
  errado ficaria errado para sempre — avisando no dia errado, que é pior do que não avisar.

### Por que isso importa mais do que parece
A nota tinha **um** vencimento. Com 3 boletos — e às vezes mais —, o 2º em diante simplesmente não existia para o
sistema: não apareciam na aba de Vencimentos e não disparavam alerta. Venciam sem ninguém saber.
O campo faltando no formulário era o sintoma; o risco era boleto vencendo no silêncio.

### Detalhes que sustentam isso
- O aviso é controlado **por parcela** (`alertedAt` na parcela, não na nota). Com o controle na
  nota, o alerta do 1º boleto silenciaria os outros dois.
- O `dueDate` da nota passa a ser o do **primeiro** boleto, e os boletos são ordenados por
  vencimento independentemente da ordem de digitação. Assim a lista, os alertas antigos e as
  exportações que já leem esse campo continuam corretos.
- **Nota de boleto único não muda em nada** — nem no formulário, nem na aba de Vencimentos.
- Editar uma nota **sem falar de boleto** (trocar o fornecedor, por exemplo) não apaga as parcelas.
- Gás fica de fora: não vem parcelado.

### Testes
- `tests/notes-installments.integration.test.ts` — 8 casos: ordenação e numeração, linha vazia
  descartada, os três gravados, **cada boleto aparecendo no acompanhamento com o próprio valor**,
  a nota parcelada não aparecendo em duplicidade, edição substituindo os boletos, edição de outro
  campo preservando-os, e a nota de boleto único inalterada.
- `tests/notes-client-render.test.tsx` — a tela de Notas **monta** em cinco estados. Toda tela que
  eu mexer passa a ter isto, pela lição de ontem.

282 testes no total.

---

## v1.53.2 — 2026-08-21 (A tela de Troco voltou a abrir)

### Corrigido — a tela de Troco não abria, para ninguém
- **"Application error: a client-side exception" ao entrar no Troco.** Defeito meu, publicado na
  v1.53.0: eu li a variável `chegou` **quatro linhas antes** do `useState` que a declara. Ler uma
  `const` antes da própria declaração estoura na hora, e como isso acontece no corpo do componente,
  a tela morria ao montar — **toda vez, para todo mundo**.
- O TypeScript não pegou porque a leitura estava dentro do callback de um `reduce`: ele não prova
  quando o callback roda. Os 265 testes também não pegaram — nenhum montava uma tela.
- **Também faltou aplicar** a melhoria que mostra o estado do ciclo na lista de solicitações
  ("aguardando o escritório" / "a caminho" / "recebido"). Ela estava num script que quebrou por
  outro motivo e eu reexecutei só parte dele, sem conferir o resultado.

### Testes
- `tests/vault-client-render.test.tsx` — monta a tela de Troco em quatro estados: cofre limpo,
  pedido aguardando o escritório, **troco a caminho** (o caso exato que quebrou) e troco já recebido.
  Se alguém repetir o erro, para aqui. 269 no total.
- Rodei também o **build de produção**, que passou — o que mostra que build passando não prova que a
  tela abre. Só o teste de renderização prova.

---

## v1.53.1 — 2026-08-21 (Teste de renderização de tela)

### Testes
- **Agora dá para testar se uma TELA monta**, não só se a regra de negócio calcula.
  `tests/commands-client-render.test.tsx` renderiza a tela de Comandas com as props que a Moreira
  produz hoje — 699 ativas, 48 baixadas, 3 em apuração, faixa de madrugada, 416 divergências
  abertas, contagem completa atrasada.
- Nasceu de uma investigação: a tela quebrou em produção com "Application error: a client-side
  exception" e eu não conseguia reproduzir sem entrar no sistema. Renderizar o componente fora do
  navegador pega exatamente essa classe de erro — o que estoura na montagem — sem precisar de
  sessão. **Os cinco casos passaram**, o que descartou o componente e apontou a investigação para
  o lado certo.
- `vitest.config.ts`: passa a incluir `.tsx` e a compilar JSX no modo automático, como o Next.

265 testes no total.

---

## v1.53.0 — 2026-08-21 (Troco: ciclo completo — solicitação, envio e confirmação)

### Novo — o ciclo ganha três etapas e três donos
`SOLICITADO` → `ENVIADO` (escritório) → `RECEBIDO` (gerente confirma) · `CANCELADO`

- **Aba do escritório** (`/modulos/troco/escritorio`, do Supervisor para cima; CEO em leitura):
  fila de **todas as unidades** com o pedido detalhado por denominação, e **relação de troco
  enviado** com filtro por unidade e período. O que chegou diferente aparece em vermelho na relação.
- **Registro do envio.** O escritório lança o que **realmente enviou** — pode ser menos do que se
  pediu, e o pedido original fica preservado ao lado. O formulário já vem preenchido com o pedido:
  o caso comum é mandar exatamente aquilo, e redigitar doze campos só criaria erro.
- **Confirmação do gerente.** Na tela de Troco aparece "chegou troco do escritório"; ele lança o que
  **realmente chegou**, por denominação.

### A regra que sustenta tudo
**O cofre só é atualizado na confirmação do recebimento**, nunca no envio. Enquanto o dinheiro está
a caminho ele não está na gaveta — se o saldo subisse no envio, o gerente conferiria o cofre contra
um número que ainda não chegou. O movimento registrado é o que **chegou**, não o que saiu.

### Recebido diferente do enviado
Vira alerta crítico para a supervisão na hora, com os dois valores e a diferença. Dinheiro que sai
do escritório e não chega na unidade é exatamente o risco que este fluxo existe para pegar — antes
ele só apareceria (ou não) no fechamento do mês, sem dono.

### Banco
`cash_change_requests` ganha os conjuntos e a autoria de **envio** e **recebimento**
(`sentJson`/`receivedJson` + quem, quando e observação), e o enum ganha `SENT` e `RECEIVED`.
Migração **aditiva**; `RESOLVED` continua existindo para os pedidos do fluxo antigo.

### Testes
`tests/cash-change-lifecycle.integration.test.ts` — 11 casos, incluindo os três que mais importam:
**o envio não mexe no cofre**, **a confirmação é que aplica**, e **o cofre recebe o que chegou, não
o que foi enviado**. Também: gerente não envia, escritório pode mandar menos, a diferença fica
registrada, não confirma duas vezes, não confirma o que não saiu, e o gerente não enxerga a fila do
escritório. 260 testes no total.

---

## v1.52.5 — 2026-08-20 (A limpeza de divergências volta a funcionar — e ganha os testes que faltavam)

### Corrigido
- **"Requisição inválida" ao apagar as divergências em lote.** A rota de exclusões tem uma guarda
  genérica que exige `id` (ou `ids`) — e esta operação é identificada por **unidade + dia**. Eu
  acrescentei o despacho e não olhei a guarda acima dele, então a chamada era recusada antes de
  chegar lá. O botão parecia quebrado e o motivo não aparecia em lugar nenhum. A guarda passou a
  reconhecer o alvo por unidade + dia, e o botão passou a enviar a ação.

### Testes — o que estava faltando
Subi uma ação **destrutiva sem nenhum teste**, e ela chegou quebrada em produção. Agora tem 9:
- só ADMIN executa · recusa data mal formada · dia sem divergência devolve zero
- **apaga só as ABERTAS, só do dia e só da unidade** — deixa intactas a que está em apuração, a
  encerrada, a de outro dia e a de outra unidade
- a exclusão fica registrada na auditoria
- e a **guarda da rota**, que virou função pura para poder ser testada: aceita o alvo por
  unidade + dia, recusa quando falta um dos dois, e mantém a exigência de `id` para as demais
  exclusões — inclusive o caso exato do defeito.

249 testes no total.

---

## v1.52.4 — 2026-08-20 (A limpeza de divergências oferece os dias em vez de pedir a data)

### Melhorado
- **O bloco de limpeza mostra um botão por dia que realmente tem divergência aberta**, com a
  contagem de cada um (ex.: `20/08/2026 · 413`). Antes era um campo de data vazio: o Admin tinha de
  **adivinhar o dia**, e o botão ficava apagado até acertar — o sistema sabia a resposta e ainda
  assim perguntava. Fricção que eu mesmo criei.
- A confirmação passa a dizer **quantas** serão apagadas naquele dia, não só a data.

---

## v1.52.3 — 2026-08-20 (Faixas sobrepostas: total certo e aviso na configuração)

### Corrigido
- **O total de comandas da unidade estava errado quando as faixas se sobrepunham.** A tela somava
  os tamanhos das faixas em vez de contar números distintos: uma unidade com `2–300` e `1–700`
  mostrava **999** comandas ativas, quando tem **700**. Número inventado — e, pior, ninguém percebia
  que as faixas se cruzavam. Agora a conta é por número distinto.
- **A tela avisa quando duas faixas se sobrepõem**, nomeando o par e o trecho em comum
  (ex.: `"Sequência 1" e "Madrugada" (2–300)`). Sobreposição não quebra a contagem — a sequência
  ativa é um conjunto —, mas confunde quem configura: a mesma comanda aparece em duas faixas e não
  fica claro qual rotina vale para ela.
- O resumo passa a separar por rotina: **quantas são conferidas na madrugada** e quantas ficam só
  para a contagem semanal. É a checagem que faltava para conferir a configuração de relance.
- O texto de ajuda agora diz explicitamente que **as faixas não devem se sobrepor**.

---

## v1.52.2 — 2026-08-20 (Indicador da última contagem completa)

### Novo
- **A tela de Comandas mostra há quantos dias foi a última contagem COMPLETA.** Ele existe por um
  motivo específico: com a contagem parcial rodando toda madrugada, a tela diria "contagem de hoje
  já registrada" todo dia — o que é verdade — enquanto as comandas fora da faixa poderiam estar sem
  conferência há semanas, sem ninguém notar.
- Uma contagem só conta como completa quando **não gravou escopo**. As contagens anteriores a esta
  funcionalidade também contam, porque antes dela toda contagem cobria a sequência inteira.
- **Passando de 8 dias, o aviso fica vermelho** e diz que as comandas fora da faixa da madrugada
  estão sem conferência desde então. 8 e não 7 porque de segunda a segunda dá exatamente 7.
- Se a unidade **nunca** teve contagem completa, o aviso diz isso — é o caso que mais importa.
- **Só aparece em unidade com faixa de madrugada.** Onde se confere tudo todo dia, "última completa"
  seria sempre "hoje" e viraria ruído.

### Testes
4 casos novos em `tests/commands-partial-count.integration.test.ts`: a parcial **não** conta como
completa · a completa é encontrada e os dias batem · passando do ritmo acusa atraso · e uma parcial
mais recente **não apaga** a completa anterior. 238 testes no total.
## v1.52.1 — 2026-08-20 (O leitor grava as bipadas · limpeza em lote de divergências)

### Corrigido — defeito meu, visível na primeira madrugada
- **A conferência por leitor não gravava quais comandas foram bipadas.** Ela mandava só a lista de
  AUSENTES, então `presentNumbers` ficava vazio sempre que houvesse ao menos uma faltante — e no dia
  seguinte a grade do gerente abria **"0 ok · 236 faltando"**, como se ninguém tivesse contado nada,
  depois de uma conferência inteira. Agora o leitor grava as bipadas e a grade abre com elas verdes.

### Novo
- **Limpeza em lote das divergências abertas de um dia** (Admin, na tela de Comandas). Aparece só
  quando há **mais de 20 divergências abertas** — volume assim é sinal de engano do SISTEMA, não de
  sumiço real: tipicamente uma conferência **parcial registrada como completa**, que abre divergência
  para tudo que ninguém se propôs a contar naquela noite.
  Apaga apenas as **abertas**, de **um dia** e de **uma unidade**, com registro em auditoria. As já
  investigadas ou encerradas não são tocadas. Escolhi apagar em vez de fechar como "recuperada":
  fechar mentiria no histórico, porque essas comandas nunca sumiram.

### Testes
2 casos novos: o leitor grava as bipadas mesmo havendo faltantes, e bipando tudo grava a faixa
inteira. 236 testes no total.

---

## v1.52.0 — 2026-08-20 (Contagem parcial da madrugada: o que não foi contado não vira extravio)

### Novo
- **Faixa de madrugada por sequência.** Em Configurações → Comandas, cada faixa ganha um botão
  **"Madrugada" / "Só na semanal"**. A rotina real da rede: o caixa confere de madrugada apenas uma
  parte (ex.: 1–300) e a **contagem completa acontece uma vez por semana**, normalmente na segunda.
- **A contagem passou a ter ESCOPO.** `submitCount` aceita `scopeNumbers`: o que está fora dele não
  é julgado — não vira faltante, não abre divergência, não alerta supervisor. Sem isso, toda noite
  as comandas que ninguém se propôs a contar seriam tratadas como extraviadas.
- **A tela do caixa avisa que é parcial**, em azul: quantas ele confere e quantas ficam de fora,
  com a frase de que as demais não serão tratadas como extraviadas. O contador "ativas" vira
  "nesta faixa". O caixa não precisa configurar nada — a faixa vem pronta.
- O escopo fica **gravado na contagem** (`scopeNumbers`), então o histórico distingue a parcial da
  completa. Contagem completa continua sem escopo e julgando tudo.
- **Nada muda em unidade sem faixa marcada**: o caixa confere todas as ativas, como sempre.

### Banco
`command_sequences.nightly` (boolean, padrão false) e `command_counts.scopeNumbers` (JSONB).
Migração **aditiva** — com o padrão `false`, nenhuma unidade muda de comportamento até alguém
marcar uma faixa.

### Testes
`tests/commands-partial-count.integration.test.ts` — 7 casos: a sequência separa madrugada de
semanal, a tela do caixa já vem no escopo, bipar a faixa inteira não deixa faltante, **as comandas
de fora não viram divergência** (o caso central), o escopo é gravado, "todas presentes" numa parcial
vale só para a faixa, e a contagem completa continua julgando tudo. 234 testes no total.

---

## v1.51.0 — 2026-08-19 (Permissão de módulo passa a valer no servidor — o Caixa só alcança a bipagem)

### Corrigido — controle de acesso
- **A matriz de perfis só escondia o item no MENU: dava para abrir qualquer tela digitando o
  endereço.** O perfil **Caixa**, que existe apenas para bipar comandas, alcançava
  `/modulos/executivo` (números da rede inteira), `/modulos/pessoas` (CPF e chave PIX) e
  `/modulos/atestados` — **CID, dado sensível de LGPD** — escrevendo a URL. Esconder no menu é
  conveniência; bloquear no servidor é controle de acesso.
- Agora existe **guarda de módulo no servidor** (`src/lib/permissions/route-guard.ts`), aplicada no
  layout autenticado: o caminho é resolvido para o módulo dono (o `nav` mais longo que o prefixa) e
  confrontado com a matriz de permissões. Quem não pode ver é mandado para uma tela que **pode**
  abrir — nunca para outra porta fechada, o que viraria laço de redirecionamento.
- O escopo por **unidade** já era verificado no servidor em cada consulta; o furo era só o de
  módulo.

### Nota
Nada muda para Admin, CEO, Gerente e Supervisor: os perfis abertos continuam com o mesmo acesso.
O que muda é que perfis restritos — Caixa hoje, e qualquer restrição que o Admin criar na matriz —
passam a ser restritos de verdade.

### Testes
14 casos novos: mapeamento caminho → módulo (incluindo `/modulos/notas/gas`, que é de NOTAS e não de
GÁS, e `/modulos/comandas-outro`, que não é de Comandas), o Caixa liberado só em Comandas e Ajuda,
bloqueado em Atestados/Pessoas/Pagamentos/Executivo/Configurações/Auditoria — inclusive nas telas
internas —, Admin e CEO inalterados, e a garantia de que o destino de cada perfil é sempre uma tela
que ele consegue abrir. 227 testes no total.

---

## v1.50.0 — 2026-08-19 (Troco, etapa 3: o pedido chega pré-preenchido pelo cofre)

### Novo
- **Botão "Sugerir pelo cofre"** no pedido de troco. A conta, em uma frase: o cofre precisa
  conseguir encher todos os baldes, então **o que falta de miúdos para cobrir a soma das metas é o
  que se pede** — pago com as notas grandes que estão sobrando. A tela mostra o cálculo em texto
  ("os baldes somam R$ 3.000 e o cofre tem R$ 800 em miúdos: faltam R$ 2.200…"), para o gerente
  julgar em vez de obedecer.
- **A composição dos miúdos vem do histórico da própria unidade.** A meta do balde é um valor total
  (R$ 500) — ela não diz quantas moedas de 0,50. Mas cada reposição de balde registra os deltas por
  denominação, ou seja, o que de fato sai do cofre para o caixa. A sugestão usa as **20 últimas
  reposições** da unidade. Sem histórico, divide igual entre os miúdos configurados — o que ao menos
  respeita quais denominações aquela unidade usa.
- **A sugestão fecha 1:1 de verdade.** A entrega é montada com as notas grandes que o cofre tem
  mesmo (da maior para a menor), e o pedido é ajustado para bater com o total resultante. Sugerir
  uma troca que o próprio formulário recusaria depois, por diferença de centavos, seria pior do que
  não sugerir.
- Quando não há o que sugerir, a tela **diz o porquê**: sem baldes com meta, miúdos suficientes, ou
  sem notas grandes para trocar.
- A sugestão **não grava nada** — preenche os campos e o gerente ajusta antes de enviar.

### Testes
`tests/cash-change-suggestion.integration.test.ts` — 7 casos, incluindo o que mais importa:
**a sugestão é aceita pelo próprio `requestChange`**. Também: não sugere sem baldes, não sugere com
miúdos sobrando, não sugere sem notas grandes, nunca entrega nota que o cofre não tem, os dois lados
fecham, e a composição segue as reposições da unidade. 213 testes no total.

---

## v1.49.1 — 2026-08-19 (A grade mostra TODOS os números, cada um com a cor do seu status)

### Melhorado
- **As comandas em apuração e as baixadas voltaram para a grade, coloridas.** Antes elas eram
  removidas: a grade pulava de 6 para 8, de 13 para 15, de 36 para 38 — e o gerente não tinha como
  saber se aquele número nunca existiu, foi baixado ou está em apuração. **Sumir não é informação.**
  Agora a grade mostra a sequência inteira, cada número com a sua cor:

  | Cor | Status |
  |---|---|
  | verde | conferida |
  | azul | em uso (com cliente) |
  | âmbar | **em apuração** — resolve no bloco Divergências |
  | cinza riscado | **baixada** (perdida, fora da sequência) |
  | sem cor | ainda não conferida |

- **Âmbar e cinza riscado não são clicáveis**, e o motivo aparece ao passar o mouse. Elas se
  resolvem no bloco de Divergências, não na contagem do dia. "Marcar todas" e "Marcar faixa"
  também as respeitam — o contador continua sendo sobre o que dá para conferir.
- Legenda das duas cores novas no topo da grade, com a contagem de cada uma.

### Acessibilidade
- A célula de baixada nasceu em `ink-400` e foi medida em **3,86:1** no tema claro e 4,25:1 no
  escuro — bem abaixo dos 7:1 exigidos para texto de 13px. Passou para `ink-500`: **7,01:1** e
  **7,02:1**. Os cinco estados foram medidos nos dois temas antes de subir.

---

## v1.49.0 — 2026-08-19 (A grade abre no status da última contagem, e "em uso" para de virar faltante)

### Corrigido — defeito sério
- **Comanda marcada "em uso" era enviada como FALTANTE.** A própria legenda da grade diz
  "2× = em uso (com cliente — **conta como presente**)", e o contador da tela tratava assim. Mas o
  envio calculava `ausentes = ativas − conferidas`, **sem descontar as em uso**: a comanda azul
  virava faltante, abria divergência e alertava o supervisor — o oposto do que o gerente lia na
  tela. O cálculo dos ausentes passou para o **servidor**, que recebe os dois conjuntos e tem uma
  definição só: ausente é o que não está nem conferido nem em uso.

### Melhorado
- **A grade abre no estado da última contagem.** Antes começava sempre vazia: mesmo com a contagem
  do dia registrada, a tela mostrava "0 ok · 648 faltando" e corrigir exigia remarcar as 648
  comandas uma a uma. Agora as conferidas voltam verdes e as em uso azuis, e registrar não limpa
  mais a grade.
- **A origem das marcas fica explícita.** Se a contagem é de hoje, aviso azul: "ajuste o que mudou e
  reenvie". Se é de um dia anterior, aviso **vermelho com a data**: "as marcas não são de hoje,
  confira a bandeja antes de confirmar". Uma grade que abre verde sem dizer de onde veio vira
  carimbo — o gerente confirma sem conferir, e o controle deixa de existir.

### Banco
- `command_counts`: colunas `presentNumbers` e `inUseNumbers` (JSONB). Migração **aditiva**.
  Contagens antigas não têm os conjuntos: nesses casos a grade abre vazia, como antes.

### Testes
4 casos novos em `tests/commands.integration.test.ts`: em uso não vira faltante (e não abre
divergência), o estado da grade é gravado, só o que não está conferido nem em uso fica faltando, e
"todas presentes" grava a sequência ativa inteira. 206 testes no total.

---

## v1.48.4 — 2026-08-19 (Só o leitor físico: sai o caminho por câmera das comandas)

### Removido
- **Tela de diagnóstico do leitor por câmera** (`/modulos/comandas/diagnostico-leitor`) e o
  componente `BarcodeDiagnostics`, além do atalho na Conferência por leitor. Decisão do Pedro: a
  conferência de comandas usa **somente o leitor físico**, que é o que está em uso no balcão.
- Nada da **calibração** foi perdido: o que a tela descobriu está gravado no parser
  (`src/lib/commands/barcode.ts`) e nos 23 testes — CODE_128 com o número em 4 dígitos, leitura
  exata para etiqueta curta, e o QR do cartão reconhecido como não-comanda. A tela era o
  instrumento de medida; a medida ficou.
- O leitor por **câmera das Notas Recebidas continua intacto** — ali a câmera lê a NFC-e e é o fluxo
  principal. O `@zxing` segue no projeto por causa dela.

### Melhorado
- Central de treinamento (`/ajuda`), guia "Conferência de comandas com leitor": explica que o cartão
  tem dois códigos e que o QR é ignorado sozinho, que a releitura do leitor apontado não é erro, e
  que a maioria dos leitores 2D permite **desativar a leitura de QR** no próprio aparelho — o que
  deixa a bipagem mais rápida.

---

## v1.48.3 — 2026-08-19 (Conferência por leitor: ignora o QR do cartão e a releitura do leitor de mão)

### Corrigido
- **O QR do Instagram impresso no cartão aparecia como erro em toda comanda bipada.** O cartão da
  rede traz, além do código de barras, um QR com
  `https://www.instagram.com/churrascariabeijaflor/` — e leitor de mão 2D lê os dois. A conferência
  registrava isso como **"código sem número", em vermelho**, como se fosse defeito. Não é defeito: é
  parte do cartão. O parser passa a reconhecer conteúdo que não é comanda (URL) e a tela **ignora em
  silêncio**, com um contador discreto no rodapé ("QR do cartão ignorado: N") — porque sumir sem
  dizer nada deixaria o operador sem entender por que o leitor bipou e a lista não mexeu.
- **Releitura imediata da mesma comanda enchia a lista de "já bipada".** Leitor de mão em modo
  contínuo relê o código enquanto está apontado para a etiqueta: a primeira leitura conferia e as
  seguintes viravam aviso, parecendo defeito. Agora a releitura **dentro de 2,5 s é ignorada**; fora
  dessa janela é o operador bipando de novo de propósito, e o aviso discreto continua útil.
  Também com contador no rodapé.
- O leitor por câmera das **Notas Recebidas** segue lendo QR de propósito — ali o QR é a NFC-e.
  A mudança vale só para a conferência de comandas.

### Testes
23 casos no parser: reconhecimento do QR do cartão como não-comanda, URL genérica, e a garantia de
que comanda não é confundida com URL. 202 testes no total.

### Como isso foi diagnosticado
Vídeo enviado da tela em operação (leitor físico, sessão do gerente). O vídeo é de **12:04** e a
v1.48.2 — que tirou o QR do leitor por **câmera** — entrou no ar às **12:07**: eram problemas
diferentes, no leitor físico, que a remoção do QR na câmera não alcançava.

---

## v1.48.2 — 2026-08-19 (Leitor de comanda calibrado: parser exato, leitura mais leve, Android consertado)

### O padrão da etiqueta, medido
Diagnóstico rodado num cartão real da rede (iPhone, 19/08/2026): formato **CODE_128**, conteúdo
**"0346"** — o número da comanda com zero à esquerda, 4 dígitos, **sem prefixo de unidade e sem
dígito verificador**. O cartão traz também um QR do Instagram, que não é comanda.

### Corrigido
- **O parser podia marcar presente a comanda ERRADA.** Ele testava janelas de dígitos e aceitava a
  primeira que existisse na sequência: "0346" gerava os palpites `[346, 34]` e **34 também é uma
  comanda válida**. Se a 346 não estivesse ativa, a conferência marcava a 34 — uma comanda que não
  está na mesa. Agora a **leitura exata tem precedência absoluta** e etiqueta de até 6 dígitos é
  lida só pelo número inteiro. As janelas continuam, mas só para códigos longos de padrão
  desconhecido, e **apenas quando apontam para UMA comanda ativa** — na ambiguidade, recusa e mostra
  o código lido. Num EAN de 13 dígitos as janelas chegavam a 1, 5 e 13 ao mesmo tempo e a primeira
  vencia; isso acabou.
- **O botão de abrir a câmera não aparecia no Android.** O efeito que inspeciona o leitor chamava
  `getSupportedFormats()` e um erro **síncrono** dela escapava do `.catch()`, derrubando o
  componente — e só onde a `BarcodeDetector` existe, que é o Android. No iPhone ela não existe, o
  `?.` curto-circuitava e nada quebrava: exatamente a assimetria relatada. Agora o efeito é
  defensivo e qualquer falha aparece como aviso na tela em vez de sumir com a página.
- **Leitura muito lenta no iPhone.** Três causas, todas medidas: decodificava o **quadro inteiro**
  (1080×1920, ~2 megapixels) a cada volta; procurava **8 formatos, incluindo QR** — o QR do
  Instagram do cartão foi lido **227 vezes** numa sessão; e rodava com `TRY_HARDER` ligado a 60
  tentativas por segundo, sem terminar uma antes de começar a próxima. Agora recorta a **faixa
  central** (92% da largura × 30% da altura — o código de barras é largo e baixo), procura **só
  formatos de barras**, desligou o `TRY_HARDER` e faz ~12 tentativas por segundo, cada uma com CPU
  inteira.
- A tela passou a mostrar **ms por tentativa** e a **área realmente decodificada**, para a próxima
  medição comparar. Leitura vazia deixou de entrar na lista.
- A faixa de indicadores virou 2 colunas no celular e os números quebram em vez de empurrar a
  página (mesma correção da v1.47.1, aplicada aqui na origem).

### Testes
20 casos no parser (eram 15): a etiqueta real "0346", sequência que passa de 600, recusa de
`1346` (não vira 346 por coincidência de sufixo), `candidateNumbers('0346')` = exatamente `[346]`,
recusa de código longo ambíguo, aceite de código longo sem ambiguidade, e precedência do exato
sobre a janela em etiqueta com muitos zeros à esquerda. 199 testes no total.

---

## v1.48.1 — 2026-08-19 (Diagnóstico do leitor de comanda — calibração antes de codar)

### Novo
- **`/modulos/comandas/diagnostico-leitor`** (Admin/Supervisão, atalho na tela de Conferência por
  leitor). Ferramenta de calibração para a conferência por câmera do celular. Responde no
  **aparelho real** as três perguntas que não dá para adivinhar de fora dele:
  1. **Qual motor de leitura o celular usa.** A `BarcodeDetector` nativa existe no Android/Chrome
     e **não existe no Safari do iPhone**, onde entra o `@zxing`. A tela diz qual entrou, antes e
     depois de abrir a câmera, e lista os formatos suportados.
  2. **Quantos códigos ele lê POR QUADRO.** A leitura nativa devolve uma lista — dá para ler várias
     comandas espalhadas na mesa de uma vez; o `@zxing` devolve uma por quadro. Com 605 comandas
     numa unidade, é isso que decide se conferir por câmera é viável.
  3. **O que a etiqueta traz REALMENTE codificado.** O cartão mostra "0346" impresso, mas o código
     pode trazer o número puro, com zeros à esquerda, com prefixo da unidade ou um EAN-13 com
     dígito verificador. A tela mostra o valor cru, o formato, o tamanho e **o que o parser
     tentaria** em cima daquela leitura.
- Bipe e vibração só em leitura **nova** (o mesmo código aparece em vários quadros seguidos),
  contador ao vivo, lanterna quando o aparelho permite, resolução pedida em 1920×1080 (a etiqueta é
  pequena e as barras finas somem num quadro de 640px) e botão que copia um resumo em texto.
- **Nada é enviado ao servidor**: a leitura fica no aparelho e o resumo é copiado à mão.

### Testes
- `tests/commands-barcode.test.ts`: casos da etiqueta real ("0346" e sequência que passa de 600) e
  um teste que **documenta a ambiguidade** do parser tolerante — dígitos extras podem casar com uma
  comanda válida errada, o que daria "presente" para uma comanda que não está na mesa. É exatamente
  o risco que a calibração elimina. 194 testes no total.

### Por que só o diagnóstico, e não a conferência por câmera inteira
Calibrar depois de construir custa retrabalho e, pior, um parser que acerta no teste e erra na
operação. O diagnóstico é a metade que não depende de palpite; a conferência por câmera vem quando
soubermos o que a etiqueta traz e quantos códigos cada aparelho lê por quadro.

---

## v1.48.0 — 2026-08-19 (Solicitação de troco por denominação, e atender já atualiza o cofre)

### Melhorado
- **O pedido de troco deixa de ser uma linha de texto.** Era um campo livre
  (`"R$ 100 em moedas de 0,50 e 0,25"`) mais um total opcional digitado à parte: o escritório lia
  prosa, nada era conferido, e o que chegava era digitado de novo na conferência do dia. Agora o
  pedido usa **as mesmas denominações da conferência**, em dois blocos — **PRECISO RECEBER**
  (moedas/miúdos) e **ENTREGO EM TROCA** (notas grandes) —, orientados pela configuração de
  denominações da unidade.
- **Os dois totais têm de fechar, e a tela mostra a diferença enquanto se digita.** É a mesma
  regra e a mesma tolerância (R$ 0,011) da troca com o escritório. O valor do pedido passa a ser a
  **soma do detalhe**: ninguém digita um total que possa divergir do que foi pedido.
- **Atender um pedido fechado aplica a troca no cofre sozinho** — entra no histórico como
  "Troca c/ escritório", com o nome de quem pediu. Antes a mesma troca era lançada duas vezes: uma
  no pedido, outra na tela do cofre. Pedido só com o lado "preciso receber" continua válido; nesse
  caso a supervisão registra à mão, como antes, e a tela avisa.
- A notificação para a supervisão passa a trazer **o detalhe por denominação**, não só o texto.
- A lista de solicitações mostra o detalhe ("precisa R$ 50,00 em 0,50 · entrega R$ 50,00 em 50")
  e marca as que estão fechadas.

### Corrigido
- **A grade de denominações estourava a largura no celular** — 50px de rolagem lateral em 375px.
  O rótulo era fixo em 160px e o `<input>` não encolhe abaixo da largura intrínseca dele sem
  `min-w-0`. Defeito **pré-existente**: atingia a **conferência diária do cofre**, não só o pedido
  novo. Verificado depois em 320/375/768/1280px, sem rolagem lateral em nenhuma.

### Banco
- `cash_change_requests`: colunas `needJson` e `giveJson` (JSONB) e `note` passa a aceitar nulo.
  Migração **aditiva**, aplicada nos dois bancos de desenvolvimento. Pedidos antigos continuam
  legíveis: sem detalhe, aparecem pelo texto que têm.

### Testes
- `tests/cash-change-request.integration.test.ts` — 10 casos: recusa pedido vazio, recusa valor que
  não é múltiplo da moeda, recusa troca desigual, aceita pedido só com "preciso", aceita a troca
  fechada, **atender aplica UM movimento no cofre** (total inalterado, composição trocada), não
  atende duas vezes, atender sem o lado da entrega não mexe no cofre, gerente não atende o próprio
  pedido, cancelar não mexe no cofre.

---

## v1.47.1 — 2026-08-19 (Conserto: rótulo literal no painel e rolagem lateral no celular)

### Corrigido
- **Painéis de Óleo e Gás mostravam o texto `{label}` no lugar do nome do indicador.** Bug meu,
  introduzido na v1.47.0 e publicado: a conversão em massa das faixas de estatística escreveu
  `<StatCard label="{label}" …/>` — com chaves DENTRO das aspas — nas duas funções auxiliares
  `Cell`. Como é uma string válida, o TypeScript aceitou, o lint aceitou e os 181 testes passaram.
- **Rolagem lateral no celular na faixa de estatística com valor em dinheiro.** Medido em 375px:
  o cartão "no mês" tem 109px de largura (75px úteis) e `R$ 128.470,50` em 24px exige **133px** —
  o número vazava e empurrava a página para 400px. Duas correções:
  o `StatCard` ganhou `min-w-0` (a coluna de grade tem `min-width: auto`, isto é, o min-content
  do texto — era isso que inflava a faixa) e `[overflow-wrap:anywhere]` no número, de modo que
  qualquer valor comprido **quebra em vez de empurrar a página**; e nas faixas com dinheiro
  (Notas, Caixa, Óleo, Gás) o cartão de valor passa a ocupar a linha inteira no celular,
  voltando a um terço a partir de 640px.
  Verificado: em 375px a página deixou de rolar de lado (excesso 25px → 0); em 768px e 1280px
  nada mudou.

### Manutenção
- **Portão novo: `scripts/check-jsx-props.cjs`**, ligado ao `lint:ds`. Falha em qualquer
  `prop="{expressao}"` — a classe de erro que passou por tsc, lint e testes e só apareceu em
  produção. Testado contra o bug real, e contra dois falsos positivos plausíveis (valor arbitrário
  do Tailwind e prop de texto normal).

---

## v1.47.0 — 2026-08-19 (Hierarquia, etapas 2 a 4: o corpo da tela cai para dois tamanhos)

### Melhorado
- **Etapa 2 — a faixa de estatística vira um componente só.** O mesmo "número em cima de um
  rótulo" estava escrito à mão em cada tela, com dez grafias diferentes. Agora 21 faixas passam
  pelo `StatCard` (Cancelamentos, Notas, Manutenção, Gás, Óleo, Supervisão, Caixa, Comissões),
  e os números que vivem em blocos próprios (anel da meta, KPI de atestados, total do cofre,
  conferência por leitor, painel da unidade, higiene, inventário) foram para o mesmo nível 24/600.
  O `StatCard` ganhou `tone` para o número vermelho de pendência e o verde de concluído —
  pela regra da escala, **cor sinaliza estado**, então isso precisava viajar junto.
- **Etapa 3 — o corpo tem dois tamanhos: 15 (conteúdo) e 13 (apoio).** 85% de todo o texto do
  sistema caía em 12px ou 14px, e o resto se espalhava por 13, 15 e 16 — seis estilos numa faixa
  de quatro pixels, que o olho não consegue ordenar. A escala foi definida no
  `tailwind.config.ts`, onde ela pertence: `text-xs` passa a valer 13/18 e `text-sm`/`text-base`
  15/20, alinhando **1430 usos em 143 arquivos de uma vez**, sem varredura cega arquivo a arquivo.
  Outras 113 grafias escritas em pixel solto (`text-[14px]`, `text-[13px]`…) foram para as
  classes da escala.
- **O peso 900 saiu do sistema.** `font-black` era o recurso de "gritar" e não existe mais em
  nenhuma tela de produção: número de painel usa 24/600, título usa negrito comum.
- **Etapa 4 — etiquetas e selos num nível só.** As cinco grafias de rótulo viraram o nível 6
  (`sgo-type-11`, 11/600 caixa alta): 85 rótulos, 39 cabeçalhos de seção (estes em tinta forte,
  para não se confundirem com rótulo de campo), o cabeçalho de tabela e o `StatusBadge` — que
  estava em 15/600, **o mesmo tamanho do nome do item que ele qualifica**.

### Manutenção
- **Portão novo: `scripts/check-type-scale.cjs`**, ligado ao `lint:ds` (que bloqueia o CI).
  Falha se voltar o peso 900, se um dado for escrito no 34px do título, se aparecer tamanho em
  pixel solto acima de 11px, ou se alguém escrever caixa alta fora do nível 6. Testado contra as
  quatro regressões antes de entrar.

### A verificar antes de liberar
As oito telas do diagnóstico **não foram remedidas** depois destas três etapas: a sessão do
navegador de desenvolvimento caiu junto com o banco no meio do trabalho. Foram conferidos por
medição a escala aplicada (13/18, 15/20, 11/14, 24/29), a ausência de peso 900, a galeria do
design system sem transbordo em 1280 e 375, além de tsc, lint, 181 testes e os 5 portões.
**Falta ver as telas com dados reais** — é uma mudança de tamanho de corpo em todas elas.

---

## v1.46.0 — 2026-08-18 (Hierarquia, etapa 1: o título da tela volta a ser o primeiro nível)

### Melhorado
- **O número dos painéis não compete mais com o nome da tela.** O `StatCard` desenhava o número
  em **34px negrito** — o mesmo tamanho e peso do título da página. Em Ocorrências isso colocava
  quatro elementos no primeiro nível (o nome da tela e os três contadores), e em Comandas outros
  quatro: tipograficamente indistinguíveis, sem nada dizendo o que é a tela e o que é dado dentro
  dela. O número passa a **24px semibold**, um degrau abaixo do título.
  Medido depois da mudança: Ocorrências, Comandas, Visão Executiva e Início agora têm
  **exatamente um elemento em 34px** — o título — contra quatro antes em duas delas.
- **Escala tipográfica ganha o nível 24** (`.sgo-type-24`, 24/29). Com ele a escala usada em
  produção fica nos seis níveis da proposta: **34 / 24 / 17 / 15 / 13 / 11**. Os níveis 28, 22, 20
  e 12 só aparecem nas páginas `/dev` e saem nas etapas seguintes.
- **Rótulo do cartão ganha o peso do nível** (11px semibold, caixa alta), e o esqueleto de
  carregamento acompanhou a nova altura para a tela não pular ao carregar.

Primeira das quatro etapas do plano de hierarquia. As próximas: unificar as dez grafias do
número-destaque, colapsar o corpo das listas em 15/13, e padronizar etiquetas e selos.

---

## v1.45.2 — 2026-08-18 (Digitar em formulário de folha para de jogar o foco no "X")

### Corrigido
- **Cadastro de fornecedor (e todas as demais folhas/janelas): cada letra digitada tirava o
  cursor do campo e o jogava no botão de fechar.** Era impossível preencher o formulário.
  A causa estava no comportamento compartilhado de diálogo (`useDialogBehavior`): o efeito
  que leva o foco para dentro da folha tinha o `onClose` na lista de dependências. Como todas
  as telas passam esse callback escrito na hora (`onClose={() => setAberto(false)}`), ele tem
  identidade nova a cada renderização — e em formulário cujo estado mora no mesmo componente,
  isso significa **uma remontagem por tecla**. A cada remontagem o efeito refazia o foco no
  primeiro elemento focável da folha, que é justamente o botão **Fechar**. Agora o `onClose`
  fica guardado numa ref: o efeito roda uma vez por abertura, e o Esc continua fechando com a
  versão mais recente do callback. Atinge de uma vez as folhas de **Fornecedores, Unidades,
  Usuários, Notas, Gás e Pagamentos**.
  Verificado no navegador: 27 teclas em dois campos do cadastro de fornecedor e 17 em Unidades,
  com o foco sempre no próprio campo e nenhuma ida ao "X"; Esc fecha e a rolagem do fundo destrava.

### Manutenção
- **Portão novo no CI: `scripts/check-dialog-focus.cjs`.** Falha se alguém devolver um callback
  (`on*`/`handle*`) para as dependências do efeito de diálogo, ou se a `onCloseRef` sumir — os
  dois jeitos de reintroduzir este bug. Testado contra o defeito real antes de entrar.
- **`check-dead-ternary` ligado ao `lint:ds`.** Ele existia desde a onda anterior mas não era
  executado por ninguém — nem no `lint:ds`, nem no CI. Portão que não roda não protege nada.

---

## v1.45.1 — 2026-08-18 (Troca de família vira link, não menu)

### Corrigido
- **O menu de troca entre módulos irmãos abria com os itens VAZIOS em produção** (visto em Comandas, no botão ao lado de Caixa). Não reproduzi em desenvolvimento — os itens apareciam certos aqui — mas achei no caminho um defeito real de HTML: o wrapper era `<span>` e o menu abre com `<div>`, aninhamento **inválido**, e cada navegador se recupera disso de um jeito.
- **A peça saiu inteira, em vez de ser remendada.** Um popover para escolher entre dois ou três irmãos não compra nada: custa um toque a mais, some da tela e traz posicionamento, recorte, foco e teclado para resolver. Agora são **links diretos**, visíveis sem clique — não há o que quebrar. Medido: contraste 9,46:1 no claro e 9,58:1 no escuro, e a página que já tinha trilho próprio (Notas) segue com **um** trilho.

> Não deixo navegação dependendo de algo que falha e eu não sei explicar.

## v1.45.0 — 2026-08-18 (Menu de 21 entradas cai para 11 · hub do celular refeito)

### Alterado
- **O menu encurtou de 21 para 11 entradas**, no celular e no desktop. Módulos irmãos passaram a morar juntos em **famílias**: **Caixa** (Comandas · Cancelamentos · Troco), **Suprimentos** (Notas Recebidas · Inventário · Pedidos), **Rotinas da unidade** (Coleta de Óleo · Higiene), **Performance** (Metas · Supervisão · Executivo), **Treinamentos** (Treinamentos + POPs, que no código já eram a mesma coisa) e **Pessoas** (Colaboradores + Controle de gerentes). Fonte única em `src/lib/nav-families.ts`, lida pela sidebar, pelo hub do celular e pelo ⌘K.
- **Desperdícios, Ocorrências, Pagamentos, Minha área e Comunicação ficaram sozinhos** de propósito: são diários e pesados, e agrupá-los só para reduzir a contagem esconderia o que mais se usa.
- **Hub do celular refeito.** Eram 21 cartões em grade de 2 colunas: **1.586px** de página (duas telas de rolagem) e cartões com **duas alturas** (98px e 118px), porque cinco rótulos quebravam em duas linhas. Virou lista agrupada de uma coluna, todas as linhas com **44px**, **866px** de página — 1,07 tela. Ganhou **busca** que ignora acento ("oleo" acha "Coleta de Óleo") e casa parcial.
- **"Treinamento da Plataforma" saiu do hub** — já é o 🎓 fixo no cabeçalho, em qualquer aparelho.

### Decisões de risco registradas
- **As rotas NÃO se moveram.** Os links de notificação ficam gravados em `Notification.link` apontando para `/modulos/*`; mover caminho quebraria todo aviso antigo (a pessoa toca na notificação e cai em 404). Link salvo e favorito continuam funcionando.
- **A família não virou trilho de abas.** Notas, Pessoas, Inventário, Pedidos e Supervisão **já têm trilho próprio**, e uma barra da família em cima recriaria os dois trilhos empilhados removidos na v1.44.0. Virou um botão ao lado do título ("Caixa ⌄"), reusando o menu de ações — um padrão só nas quinze páginas, com ou sem abas próprias.
- **O ⌘K passou a incluir os irmãos das famílias.** Sem isso, Troco, Cancelamentos, Inventário, Pedidos, POPs, Supervisão, Executivo e Controle de gerentes deixariam de ser **encontráveis na busca** — um menu curto que esconde destino é pior que um menu longo.
- **Permissões intactas:** as 30 chaves da matriz de Perfis seguem, e o botão de família só oferece irmão que o perfil pode ver.

## v1.44.0 — 2026-08-18 (Notas Recebidas reorganizado · gás salva com mensagem clara · categorias de manutenção)

### Corrigido
- **"Falha" ao salvar recebimento de gás.** A causa era **número de nota repetido**: o banco tem `@@unique([unitId, supplierId, noteNumber])`, o Prisma lançava `P2002`, **ninguém tratava**, a rota devolvia 500 sem corpo e a tela mostrava só "Falha" — sem dizer o que fazer. A restrição continua (recebimento duplicado entra na média de preço/kg e no abatimento do contrato), mas agora responde **409** dizendo o número e onde conferir.
- **Efeitos posteriores derrubavam a gravação.** Auditoria e notificação rodavam sem `try/catch` **depois** do `create`: se uma falhasse, a rota dava 500 com o recebimento **já gravado**, e o gerente lançava de novo — duplicando de verdade.
- **`REASONS[reason]` direto era armadilha, em 14 rotas.** Motivo fora do mapa dava `undefined.msg` e transformava validação conhecida em 500 sem corpo — o mesmo sintoma esperando acontecer em Desperdícios, Comandas, Ocorrências, Atestados, Óleo e Comunicação. Todas migradas para `reasonResponse()` (`src/lib/api/reason.ts`).
- **Mensagens de erro no lançamento de nota** deixaram de ser "Falha": cada faixa de código HTTP diz o que fazer (sessão expirada, sem acesso à unidade, servidor fora, anexo grande).
- **Pílula do *segmented control*, dashboard de gás e menu de ações**: números duplicados removidos (o "no filtro" repetia os cartões do Dashboard) e o item destrutivo do menu voltou a passar AAA no tema escuro (era 4,84:1, ficou 8,06:1).

### Alterado — Notas Recebidas
- **Cada nota tem um menu `···`** no lugar dos 5 botões soltos por linha. Com 147 notas eram 735 controles competindo com 147 informações. **Nenhuma ação saiu e nenhuma permissão mudou.** O valor ganhou coluna própria com dígitos alinhados.
- **Cinco abas viraram três** (Notas · Vencimentos · Análise de gás). "Registrar nota" era um formulário ocupando aba — virou o botão **Nova nota**, em folha. "Análise" era a **mesma lista** de "Notas" no código — fundiu, e o detalhe extra virou um interruptor (mesmo público de antes).
- **Análise de gás ganhou rota própria** (`/modulos/notas/gas`), acabando com os **dois trilhos de abas empilhados**. Efeito colateral relevante: a página de Notas parou de carregar dashboard, contratos e 300 recebimentos de gás **em toda visita** — 4 consultas a menos.
- **Uma barra de filtro só**, recolhida, com busca e total sempre à vista, nas quatro superfícies do módulo (eram quatro arranjos diferentes). O `FilterBar` existia desde a v1.40.0 para isso e nunca havia sido adotado.
- Histórico de gás e contratos passaram ao mesmo menu; "Novo contrato" virou folha.

### Alterado — resto do sistema
- **Formulários de cadastro saíram da frente da lista** em Unidades, Fornecedores e Usuários (viraram folha atrás de um botão). Quem entra nessas telas quase sempre vem conferir, não criar.
- Menu de ações também em **contratos de gás** e **Pagamentos** (onde dois botões usavam o mesmo ícone de lápis). A última fileira de filtro escrita à mão (Pagamentos) virou `FilterBar`.
- **Novos componentes/portões**: `ui/ds/action-menu.tsx` (não havia menu suspenso no sistema), `.sgo-control-icon` (alvo de toque quadrado de 44px em botão de ícone) e `scripts/check-row-actions.cjs`, que mede os três padrões que entulham tela.

### Adicionado
- **13 categorias padrão** para os tipos de ocorrência marcados como manutenção (Elétrica, Hidráulica e esgoto, Climatização, Exaustão e coifa, Instalação de gás, Cobertura e telhado, Estrutura e alvenaria, Piso, Pintura, Portas e fechaduras, Mobiliário, Área externa, Outros). Semeadas no boot, **só em tipo que está sem nenhuma** — quem já organizou a própria lista não é tocado. Sem categoria o sistema perde a detecção de reincidência, que compara tipo + categoria na mesma unidade em menos de 30 dias.

## v1.43.0 — 2026-08-17 (Ocorrências: destrava o registro e separa os dois eixos)

### Corrigido
- **Tipo sem categoria travava o registro.** Escolhendo um tipo sem categorias cadastradas (era o caso de "Manutenção e obras"), o campo Categoria abria **vazio** e a ocorrência era recusada sem explicação — beco sem saída. `Occurrence.categoryId` sempre foi opcional no banco; a obrigatoriedade era artificial, imposta pelo formulário e pelo `create.ts`. Agora a exigência acompanha o cadastro: tipo **com** categorias continua exigindo uma, tipo **sem** categorias registra sem ela e a tela explica por quê.
- **Os cartões do topo ignoravam a aba.** `getOccurrenceSummary` não recebia escopo, então nas abas Manutenção e TI os três números eram os da rede inteira — trocar de aba não mudava nada. Agora contam o assunto selecionado.
- **A lista cortava em 50 sem avisar.** Os cartões diziam 124 abertas e a tela mostrava 50 linhas, sem paginação e sem indicar que 74 tinham ficado de fora.
- **Reclassificar deixava categoria órfã.** Ao mover para um tipo sem escolher categoria nova, a **antiga** continuava colada — resultando em pares impossíveis como "Manutenção e obras — Atendimento". Corrigível só depois de `categoryName` aceitar nulo.
- O banner vermelho **repetia** o cartão ao lado; com 123 de 124 acima de 48h, "priorize estas antes das demais" não priorizava nada.

### Alterado
- **Os dois filtros deixaram de parecer a mesma coisa.** Eram trilhos de abas idênticos e empilhados, perguntando coisas diferentes: agora rotulados **ASSUNTO** (Geral / Manutenção / TI) e **SITUAÇÃO** (Todas / Abertas / Em andamento / Encerradas). A paginação preserva os dois ao navegar.
- **Lista paginada** (50 por página) com o rodapé dizendo o total: "Mostrando 1–50 de 124".
- **Formulário didático:** cada campo diz o que **decide** — o tipo mostra em qual aba a ocorrência vai cair, a gravidade diz quem ela avisa (Alta → supervisão; Crítica → supervisão **e** diretoria), a categoria explica que serve para detectar reincidência. O que falta aparece **antes** do clique, nomeando o campo.
- Cartão "Há mais de 48h" ganhou a proporção ("de N abertas"), que evita ler 123 como alarme quando é quase tudo o que está aberto.

### Banco
- Migração `20260817120000_ocorrencia_categoria_opcional`: `occurrences.categoryName` deixa de ser `NOT NULL`, acompanhando `categoryId`, que já era opcional. **Permissiva** (`DROP NOT NULL`), sem perda de dado e compatível com o código anterior.

## v1.42.0 — 2026-08-17 (Redesign Onda 8: a cara de iOS · seletor de tema)

> Onda visual. **Nada de funcionamento mudou**: sem alteração de banco, de rota
> ou de corpo de requisição. Roteiro do que olhar em
> `docs/roteiro-validacao-redesign.md`; detalhes técnicos em
> `docs/redesign-onda-8.md`.

### Adicionado
- **Seletor de tema em Meu Perfil → Aparência** (Claro / Escuro / Aparelho). Existia desde a Onda 0 mas estava montado **só em `/dev/ui`**: quem tinha o celular no modo escuro via o SGO escuro e **não tinha como voltar**. A escolha fica no cookie, por aparelho, e dura 1 ano.
- **Transição de página** no estilo iOS: no celular a tela entra pela direita; em ≥768px emerge com escala mínima. A fronteira é 768px porque é onde o app troca de barra inferior para barra lateral.
- **Recuo ao toque** em todo botão (encolhe na pressão, volta em mola). Linhas de lista acendem em vez de encolher.
- **Lista agrupada** (`Group`) em 13 telas: uma caixa só com fio recuado entre as linhas, em vez de cartões soltos.
- **Portões de qualidade**: `check-dead-ternary.cjs` (ternário cujos dois lados dão a mesma classe de cor), `check-palette-keys.cjs` (classe apontando para cor inexistente), `check-color-collapse.cjs` (consultivo).
- Token **`raised`** + `shadow-sgo-raised` — a única superfície que sobe acima de `sunken` nos **dois** temas.

### Alterado
- **Tema padrão volta a ser CLARO.** A Onda 7 havia posto em "seguir o aparelho"; o escuro passa a ser escolha explícita, como manda a regra de interface do projeto. O escuro continua inteiro para quem escolher.
- **Abas viraram *segmented control*** (trilho afundado + eleita em pílula elevada) em **21 telas**, no lugar de pílulas escritas à mão com a ativa em bordô sólido. Cada segmento tem a largura do seu texto e o trilho rola quando não couber — antes a largura era forçada igual e rótulos como "Lançar recebimento" vazavam em telas de 375px.
- **O acento passou a significar só "dá para tocar":** 235 títulos e nomes que usavam a cor da marca viraram tinta (`ink-900`); os 166 usos em elemento tocável ficaram. No tema escuro o bordô abre em rosa, e como a cor servia também de cor de título, cada tela lia como "rosa sobre preto".
- Item ativo do menu deixou de ser bloco cheio de acento e virou fundo tingido com texto da marca.
- Em Manutenção e Avaliação as abas perderam os ícones (o controle do iOS é texto puro **ou** ícone puro).
- Etiqueta de setor no editor de POPs virou cápsula tingida, não bloco sólido.

### Corrigido
- **Pílula do *segmented control* afundava no tema escuro.** Usava `bg-surface`, e no escuro `surface` (31 28 27) é mais escuro que o trilho `sunken` (42 38 36) — o inverso do que a elevação promete. Bug presente desde a Onda 2, em todos os usos.
- **Título de notificação não lida** havia ficado com os dois lados do ternário iguais na migração de cor, apagando a distinção lida/não lida. Achado pelo portão novo.
- Fio da lista agrupada começava a 16px enquanto as linhas usam 12px de recuo — desalinhado em relação ao texto.

## v1.41.1 — 2026-08-12 (Import de gás: CNPJ da unidade + zero à esquerda)
### Corrigido
- **Import em lote de notas de gás dava "Unidade não encontrada" em todas as linhas.** O import casa a nota à unidade **pelo CNPJ**, mas não havia como cadastrar o CNPJ da unidade (nem tela, nem RH sync, nem seed) — então `Unit.cnpj` era `null` em todas e nada batia.
  - **Cadastro de Unidades** (Configurações → Unidades) ganhou o campo **CNPJ** (criar e editar), normalizado para 14 dígitos; unidades sem CNPJ ganham um aviso de que ele é necessário para o import de gás. `createUnit`/`updateUnit`.
  - O casamento de CNPJ no import passou a **normalizar para 14 dígitos com zero à esquerda**, cobrindo o caso do Excel ler o CNPJ como número e comer o zero inicial (ex.: `05336082000163` → `5336082000163`). `src/lib/notes/gas-import.ts`.

## v1.41.0 — 2026-07-23 (Gás dentro de Notas Recebidas · vencimentos · dashboard de gás corrigido)
### Adicionado
- **Gás absorvido por Notas Recebidas**: o cadastro de fornecedor ganhou o marcador **"fornecedor de gás"**; ao escolher esse fornecedor no lançamento da nota, os campos viram os de **gás** (granel kg/preço ou botijão) + **vencimento do boleto**, e o lançamento alimenta a análise de gás. Nova aba **"Análise de gás"** dentro de Notas (dashboard, histórico, contratos e link do relatório de variação). O módulo "Recebimento de Gás" saiu da barra lateral — a rota `/modulos/gas` **redireciona** para Notas Recebidas.
- **Acompanhamento de vencimentos** (aba "Vencimentos" em Notas): lista os boletos **a vencer** (notas comuns + gás) com **filtros** (unidade, fornecedor, janela de dias, incluir vencidos) e destaque dos mais próximos. Um alerta diário avisa **a supervisão (supervisor+coordenador+admin) e o Financeiro** dos boletos que vencem em até 3 dias, sem repetir (`dueAlertedAt`). `src/lib/notes/due.ts`, `/api/notes/due`, job no scheduler.
### Corrigido
- **Dashboard de gás não variava com os filtros** — o filtro de mês nunca casava (regex sem barras) e o dashboard era montado ignorando unidade/fornecedor/mês. Agora os filtros afetam os números; adicionado o **volume comprado (kg)** por unidade e por fornecedor.
- Migração `20260723130000_gas_in_notes` (Supplier.isGas, GasReceipt.dueDate, dueAlertedAt em notas e gás).

## v1.40.0 — 2026-07-23 (Troco: solicitação + histórico + troca no caixa · busca no guia · onboarding)
### Adicionado
- **Colaboração no GitHub**: `.env.example` atualizado (VAPID/Caddy, aviso de valores de DEV) e novo **`docs/setup-dev.md`** (onboarding de colaboradores: clone → env → banco → rodar → PR).
- **Regra permanente** — "supervisor/coordenador/administrador" nas conversas = perfis **SUPERVISOR + COORDINATOR + ADMIN**. Helper `SUPERVISORY_ROLES`/`isSupervisory` + `notifySupervisory`.
- **Gestão de Troco — Solicitação de troco**: o gerente pede troco/moedas à supervisão pelo botão "Solicitar troco"; os três perfis são **notificados** e veem os pedidos abertos **destacados** ao abrir a aba (na unidade e na rede). Atender/cancelar; o solicitante é avisado quando atendido (`CashChangeRequest`).
- **Gestão de Troco — Troca no caixa**: para unidades **sem baldes** (ex.: Nova União), registra a troca de dinheiro feita direto no cofre com o caixa (movimento `REGISTER_CHANGE`, troca 1:1), com histórico.
- **Gestão de Troco — Histórico**: aba com **filtros completos** (tipo, usuário, período, valor mín/máx) e **ordenação** (data/valor), com totais de entradas/saídas.
- **Filtros padronizados**: componente `FilterBar` (compacto e responsivo) que corrige os filtros grandes/desfigurados — estreia no histórico do troco e será adotado nas demais telas.
- **Treinamento da Plataforma**: **barra de busca inteligente** (autocomplete, ignora acento, multi-termo) que filtra os guias em tempo real.

## v1.39.0 — 2026-07-22 (Conferência de comandas por leitor de código de barras)
### Adicionado
- **Perfil CAIXA** (`Role.CASHIER`, rótulo "Caixa"): login próprio criado em Configurações → Usuários. Nasce **fechado** — vê só Comandas e o Treinamento da Plataforma (novo `DEFAULT_ALLOW_ONLY` em `permissions.ts`; o Admin ainda pode liberar mais na matriz). Ao entrar, cai direto na conferência.
- **Conferência por leitor** (`/modulos/comandas/conferencia`, botão "📷 Conferir com leitor" na tela de Comandas): campo focado que recebe a bipagem (o leitor age como teclado, digita o código e dá Enter), contadores **conferidas / ativas / faltando** em tempo real, "Desfazer última", leituras repetidas sinalizadas ("já bipada") e código fora da sequência **avisado com o valor lido** em vez de aceito em silêncio. Substitui os 600+ toques da grade manual.
- Ao concluir: **faltantes = ativas − bipadas**, reaproveitando `submitCount` — mesmas divergências, mesmo alerta imediato ao supervisor, sem lógica paralela.
- **Cruzamento antifraude (itens 3 + 4)**: as faltantes são cruzadas com a **última análise de "Comandas em Aberto"** da unidade; comanda que sumiu da bandeja **E** está aberta com valor no Teknisa aparece destacada com data/hora e valor — o padrão da fraude das "2 comandas", pronto para o monitoramento buscar a câmera.
- `src/lib/commands/barcode.ts` (parser **tolerante**: número puro, zeros à esquerda, prefixos, EAN-13 com dígito verificador — só aceita palpite que exista na sequência ativa, nunca inventa comanda), `src/lib/commands/scan.ts`, `/api/commands/scan`, migração `20260722200000_cashier_role`. 12 testes novos.
- ⚠️ O parser será **calibrado** quando chegar 1 exemplo real do código de barras da comanda da rede.
### Corrigido
- **Servidor não subia com o push ligado** (pego na verificação em instância local, antes de qualquer deploy): o scheduler (`src/instrumentation.ts`) importa a Central de Notificações, que agora carrega `web-push`; o Next compila a instrumentação **também para o runtime edge**, onde `http`/`https` do Node não resolvem — o app respondia 500 em todas as telas. `next.config.mjs` passou a marcar `web-push` como externo no bundle edge (onde o `register()` já sai na primeira linha).

## v1.38.0 — 2026-07-22 (Notificações no celular — PWA + Web Push)
### Adicionado
- **App instalável (PWA)**: manifesto, ícones da marca (bordô + "BF") e service worker. No Android dá para "Instalar aplicativo"; no iPhone, "Adicionar à Tela de Início" (pré-requisito do push no iOS).
- **Notificações no celular (Web Push/VAPID)**: em **Meu Perfil → Notificações no celular**, o usuário ativa o aviso **em cada aparelho**; a notificação chega **com o app fechado** e, ao tocar, abre direto na tela do assunto. Envia teste, lista "Meus aparelhos" (com remoção) e **preferências por categoria** (Tarefas e metas, Comunicados, Ocorrências e manutenção, Operação do dia, Pessoas e escala, Gerais) — avisos **críticos ignoram a preferência**.
- O push é um **canal extra plugado na Central de Notificações**: todo aviso que já existia (`notifyUsers`/`notifyRole`/`notifyAdmins`/`notifyUnitRole`) passa a sair também no aparelho, sem mudança nos módulos. O registro no sino 🔔 continua sendo criado mesmo se o push falhar.
- Inscrições mortas (aparelho trocado/app desinstalado) são **removidas automaticamente** (404/410 do serviço de push ou 5 falhas seguidas).
- `src/lib/push/*` (send/manage/categories), `/api/push` + `/api/push/key`, models `PushSubscription`/`PushPreference`, migração `20260722190000_web_push`, `scripts/gen-vapid.mjs` e `scripts/gen-icons.mjs`. **Inerte sem as chaves** `VAPID_*` no `.env` (o sistema segue igual, só in-app). 10 testes novos.

## v1.37.0 — 2026-07-22 (Antifraude de cancelamentos + relatórios de comandas)
### Adicionado
- **Cancelamentos → Análise antifraude (PDF)** (Supervisão/Admin): sobe o **PDF** "Vendas/Itens Cancelados no Período" (Teknisa) e o SGO analisa por **caixa (terminal)**, por **autorizador (SUPERVISOR)**, por **horário** e **valor**, com **alertas automáticos** (concentração ≥50% do valor num caixa/autorizador, valor médio muito acima da mediana, cancelamentos altos, pico de horário) + maiores cancelamentos + histórico. `src/lib/cancellations/fraud-analysis.ts` (parser via pdf-parse), model `CancellationAnalysis`.
- **Comandas em aberto**: **relatório A4 dedicado para o Monitoramento** (corrige o "Imprimir" que saía desfigurado) + **Consolidado da rede para o Administrativo** (comandas a travar por unidade e data, imprimível). Histórico já existente.

## v1.36.0 — 2026-07-21 (Módulo Solicitação de Produtos — Fase 1)
### Adicionado
- **Solicitação de Produtos (Fábrica/CD)**: catálogo (`Configurações → Catálogo de Produtos`, CRUD + **import/export Excel**); **pedido mobile** com **busca inteligente** (ignora acento), agrupado por categoria e quantidade por item; ao enviar, o sistema **separa automaticamente em Fábrica e CD** (gera 1 pedido por destino). **Meus pedidos** com status (Novo→Em separação→Enviado→Recebido) e **confirmação de recebimento** pelo gerente; **visão Fábrica/CD** (Supervisão/Admin) move os status e imprime a separação. `src/lib/products.ts`, models `Product`/`ProductRequest`. Fábrica/CD por e-mail entra na fase seguinte.

## v1.35.0 — 2026-07-21 (Higiene dos banheiros — QR + notificação + análise)
### Adicionado
- **Módulo Higiene dos banheiros**: QR do banheiro aponta para uma **página pública** (`/higiene/<unidade>`, sem login) onde o cliente escolhe o banheiro, o problema e uma avaliação e envia — o **gerente é notificado na hora** (in-app). Módulo interno com **análise** (solicitações, em aberto, tempo médio de resposta, horário de pico, banheiros com mais pedidos), **resolver** solicitação, **cadastro de banheiros** e o **link do QR** por unidade. Substitui o antigo Forms→WhatsApp; **WhatsApp fica para a fase 2** (Evolution API do CEO). `src/lib/hygiene.ts`, models `HygieneLocation`/`HygieneRequest`.

## v1.34.0 — 2026-07-21 (Antifraude: análise de comandas em aberto)
### Adicionado
- **Comandas → Análise de comandas em aberto** (Supervisão/Admin): sobe o relatório do Teknisa (.xlsx/.csv) e o SGO destaca **comandas abertas com valor e data de abertura anterior ao corte** (possível fraude das "2 comandas") — nº, data/hora, dias em aberto, valor e itens; ordena pelas mais antigas; imprimível para o monitoramento buscar câmeras. Histórico das análises por unidade. `src/lib/commands/open-analysis.ts`, `OpenCommandAnalysis`.

## v1.33.0 — 2026-07-21 (Painel resumo da unidade — reunião supervisor×gerente)
### Adicionado
- **Painel da unidade** (`/modulos/painel-unidade`, Supervisão/Admin): uma tela por unidade+mês para a reunião com o gerente — **performance** (meta, uso, checklists, desperdício), **preenchimento operacional** (checklists concluídos/atrasados/não realizados, cobertura de comandas/desperdício, notas, movimentos do cofre, ocorrências) e **detalhamento da meta**. Seletor de unidade/mês + **Imprimir/PDF**. Reaproveita os números de `getUsageBoard`/`getMetaBreakdown` (sem divergência). Link na Rotina do Supervisor.

## v1.32.0 — 2026-07-21 (Comunicados em tela cheia ao abrir o app)
### Adicionado
- **Comunicados pendentes aparecem em TELA CHEIA ao abrir o app** (como um anúncio): o gerente lê e **confirma ali mesmo**. Um por vez (urgentes/fixados primeiro), com anexos e, quando exigido, campo de resposta. "Ver depois" pula sem confirmar. `/api/communications/pending` + `CommunicationInterstitial` no layout.

## v1.31.0 — 2026-07-21 (Calendário de gerentes + Resumo de checklists)
### Adicionado
- **Calendário de gerentes**: nova **grade semanal por horário** (linha de horas à esquerda) mostrando o **nome dos gerentes** em cada faixa e destacando em vermelho as **horas sem gerente**; nomes também nas células do mês; **alerta na aba** para gerentes 7+ dias sem folga (além da notificação a supervisores E admins); botão **"Todos os dias"** (gerente sem folga fixa marca a folga depois).
- **Configurações → Checklists → aba "Resumo por unidade"**: **matriz checklist × unidade** (✓ habilitado; âmbar = checklist comum faltando na unidade) + busca + filtro "só possíveis faltas" + total por unidade. Ajuda o supervisor a achar checklists faltando.

## v1.30.0 — 2026-07-21 (Pagamentos: admin/CEO podem se autoaprovar)
### Alterado
- **Autoaprovação de pagamentos** liberada para **ADMIN/CEO** (decisão do Pedro). Demais perfis seguem com a segregação de funções (quem lança não aprova o próprio). Investigação do caso Jefferson documentada em `docs/antifraude-e-automacoes.md`.

## v1.29.0 — 2026-07-21 (Troco: editar/excluir baldes)
### Adicionado
- **Gestão de Troco → baldes dos caixas**: Supervisão/Admin agora **editam o nome E o valor-alvo** (antes só o valor) e podem **excluir o balde inteiro** (o histórico de movimentos preserva o nome). Auditado.

## v1.28.0 — 2026-07-21 (pacote 20/07 — bloco 3.1: Admin cadastra horário do gerente)
### Adicionado
- **Admin/CEO cadastram o horário de qualquer gerente** direto no **Calendário de gerentes** (botão "Editar horário" em cada gerente): marca os dias + horário e salva (auditado). Antes só o próprio gerente podia; agora o admin também preenche por eles.

## v1.27.0 — 2026-07-21 (pacote 20/07 — bloco 3: Controle de gerentes)
### Adicionado
- **"Folgas da equipe" → "Controle de gerentes"** (nova nomenclatura na sidebar e no módulo).
- **Horário de trabalho do gerente** (padrão semanal): cada gerente cadastra em **Minha área → Folgas / férias** os dias que trabalha + horário.
- **Calendário de gerentes** (nova aba): visão mensal por unidade da cobertura de gerência (padrão semanal − folgas/férias). **Dias sem nenhum gerente ficam em vermelho** ("buraco de gerência") para o supervisor realocar reservas; badges de dias sem cobertura e gerentes sem horário.
- **Alerta automático ao supervisor** quando um gerente **não lança folga há 7+ dias** (scheduler diário, anti-spam de 7 dias).

## v1.26.0 — 2026-07-20 (pacote 20/07 — bloco 2: Pagamentos por dia/unidade + detalhes)
### Alterado
- **Pagamentos — todas as abas** (Minhas, Para Aprovar, Pagar, Histórico): lançamentos **agrupados por DIA e por UNIDADE** (dia mais recente primeiro, total do dia no cabeçalho) para a conferência do supervisor.
- **Clicar na solicitação abre os detalhes completos** (freelancer+PIX, cobertura de setor, dia/horário/horas, VT, motivo, beneficiário/fornecedor, observações, quem aprovou/pagou e quando, anexo) — em qualquer aba.

## v1.25.0 — 2026-07-20 (pacote 20/07 — bloco 1: Tarefas N/A + Notificações + Gás)
### Adicionado
- **Checklist: "Não se aplica" (⚪)** — 4ª opção por item, neutra (não gera ocorrência, não entra em correções).
- **Histórico de checklists recolhível** — cada dia abre/fecha (o mais recente aberto); em modo de exclusão fica aberto.
- **Notificações com filtros por tipo** — chips Todas / 💳 Pagamentos / 👥 Pessoal / 🍽️ Operação / Outros (com contagem).
- **Gás: editar lançamento** (kg + valor) por erro de digitação do gerente — Supervisão/Admin, recalcula preço/kg; **não interfere na meta** (só a edição de DATA penaliza).

## v1.24.0 — 2026-07-20 (ajustes pós-revisão do Pedro)
### Corrigido / Ajustado
- **Ocorrências (lista "Todas")**: cards agora mostram a **data/hora de criação**; unidades vêm **recolhidas** (abre ao tocar); nova **barra de busca** (nº, tipo, categoria, descrição) e **filtros no topo** (unidade + gravidade).
- **Desperdício — Lanchonete** passa a ser lançada em **UNIDADES** (não kg), com **sub-itens por tipo de salgado** somando o total. (A funcionalidade já existia desde a v1.19; faltava a categoria estar marcada como "un" — corrigido no dado + seed.)
- **Notas recebidas**: ordenação por **data de lançamento (mais recente primeiro)** confirmada no ar — antes a produção rodava uma imagem antiga.
- **Pagamentos — cobertura de setor do freelancer**: recurso confirmado no ar; o seletor aparece assim que houver **setores+valores cadastrados** para o freelancer (Configurações → Pagamentos).

## v1.23.0 — 2026-07-16 (pacote 16/07 — bloco 7: Central da Meta + Simulação do Mapa)
### Adicionado
- **Configuração da Meta centralizada** (`Metas → Configuração da Meta`; Admin edita, Supervisão visualiza): TODOS os componentes num lugar só — Checklists (peso por checklist), **NOVOS componentes diários "Desperdício" e "Comandas"** (cobertura mensal: dias preenchidos ÷ dias decorridos — sem preenchimento o % cai; **nascem com peso 0**), Comunicados, Treinamentos, Avaliações da equipe e a **penalidade por correções da supervisão** (fora do prazo).
- **Mapa de Funções — simulação salvável**: ao ver um **dia futuro** na projeção, o gerente monta uma **simulação de alocação** (quem fica em qual setor naquele dia) e **salva** — sem alterar o quadro padrão; a simulação salva reaparece ao voltar na data.

## v1.22.0 — 2026-07-16 (pacote 16/07 — bloco 6: Troco reformulado como COFRE)
### Alterado
- **Gestão de Troco reformulada** (modelo correto confirmado pelo Pedro + foto): agora é um **COFRE por unidade** com saldo **por denominação** (valor em R$ de cada nota/moeda, como a folha do gerente — 200/100/50/…/0,05 + "Outros") que alimenta os **baldes dos caixas** (valor-alvo fixado pela supervisão).
### Adicionado
- **Conferência diária**: lança a contagem completa por denominação (substitui o saldo; primeira contagem = posição inicial).
- **Reposição de balde**: registra o que **saiu** do cofre (miúdos) e o que **entrou** (notas grandes do balde) — troca 1:1 validada.
- **Troca com o escritório**: envia notas grandes, recebe moedas/miúdos (mesmo valor, validado).
- **Retirada para pagamento (PROIBIDA)**: dá para registrar em emergência, mas em **vermelho com aviso forte** — supervisão e admins avisados **na hora** (trava total virá depois, como combinado).
- **Indicador "hora de pedir troca"**: % de notas grandes no cofre (alerta ≥50%).
- Painel da rede (Supervisão): cofres e **retiradas proibidas do mês por unidade**; Visão Executiva e Painel de Uso atualizados para o novo modelo.

## v1.21.0 — 2026-07-16 (pacote 16/07 — bloco 5: Contratos de Gás)
### Adicionado
- **Gás — Contratos por unidade+fornecedor**: nova aba **Contratos** no módulo (Supervisão/Admin gerenciam): período, **quantidade (kg)** e **preço/kg acordados**, com espaço para lançar a **posição atual** de contrato que já estava andando ("já comprado"). A **baixa é automática** pelos recebimentos lançados da unidade+fornecedor dentro do período.
- **Gás — Dashboard**: **% cumprido de cada contrato vigente** (barra verde/âmbar/vermelha) + **filtros de unidade, fornecedor e mês** com o total **comprado no filtro** (kg, R$ e nº de recebimentos).
- **Gás — Histórico com filtros**: busca + unidade + fornecedor sobre todos os lançamentos.

## v1.20.0 — 2026-07-16 (pacote 16/07 — bloco 4: Checklist↔Ocorrência)
### Adicionado
- **Checklist — problema em aberto sinalizado**: quando um item "A corrigir" gera uma ocorrência, os checklists dos **dias seguintes mostram o aviso** "⚠ Problema em aberto desde DD/MM (ocorrência nº X)" naquele item, **sem criar pendência nova todo dia** — o aviso some quando a ocorrência é encerrada.
- **Ocorrências — fases de andamento**: timeline "Andamento" na ocorrência — registre cada fase (técnico acionado, peça pedida…) até o encerramento; cada registro guarda autor e horário.
- **Ocorrências — reclassificar**: mude o **tipo/categoria** de qualquer ocorrência aberta (inclusive as geradas pelo checklist) — tipos de Manutenção/TI movem a ocorrência para a sub-aba correspondente.

## v1.19.0 — 2026-07-16 (pacote 16/07 — bloco 3: Pagamentos + Desperdícios)
### Adicionado
- **Pagamentos — cobertura temporária de setor** (freelancer): o Admin cadastra no freelancer os **setores com valor por DIA** (Configurações → Pagamentos → editar freelancer); no lançamento, o gerente marca "Cobertura temporária de setor", escolhe o setor e o valor sai **automático** (valor do dia + VT opcional).
- **Pagamentos — vale-transporte na Hora Extra**: campo VT opcional que soma ao total.
- **Consolidação de freelancers — fechamento semanal**: além do mês, escolha uma data e o relatório fecha a semana **segunda → domingo** (pelo dia do trabalho), como o pagamento de segunda-feira. Excel idem.
- **Desperdícios — categoria em UNIDADES com sub-itens**: categoria pode ser **kg** ou **un** (Configurações → Desperdícios). Categorias em "un" (ex.: lanchonete) ganham **sub-itens por produto** (nome + quantidade) com **soma total automática**.

## v1.18.0 — 2026-07-16 (pacote 16/07 — bloco 2: Notas + Comandas)
### Alterado
- **Notas — aba "Notas" reformulada**: lista por **data de lançamento (mais nova → mais antiga)**, sem agrupamento por fornecedor; **filtros completos** (busca por fornecedor/nº/CNPJ/produto/obs/valor, fornecedor, unidade, status, período); **padrão últimos 60 dias** (troca no filtro: 90/180/365).
- **Notas — sem botão "Paga"**: pagamento é controlado no Teknisa; aqui fica só recebimento/**problema**/**devolução** (o status "Paga" antigo permanece como legado nos filtros).
- **Notas — fornecedor SÓ da lista de cadastrados** ao lançar (acabou a digitação livre; a tela orienta pedir cadastro ao Admin quando faltar).
- **Notas — Análise completa**: mesmos filtros da lista + totais + **campos completos** (CNPJ, emissão, produto, obs, problema) + **editar/excluir** para Supervisão/Admin + **Excel e Imprimir/PDF** (`/api/notes/export`).
- **Notas — meta**: além da correção de data, **nota lançada pela Supervisão/Admin** (gerente esqueceu) agora também desconta na meta (marcada em vermelho no card).
- **Comandas — grade com 3 estados**: toque 1× = **conferida** (verde), 2× = **em uso** (azul — com cliente, conta como presente), 3× = limpa; não marcadas viram **apuração**. Comandas **em apuração ou perdidas saem da grade** (tratadas no bloco de Divergências).

## v1.17.0 — 2026-07-16 (pacote 16/07 — bloco 1)
### Corrigido
- **Celular — módulos que não apareciam**: a página "Módulos" (navegação do celular) estava desatualizada — agora espelha o menu do computador: **Minha área, Folgas da equipe, Rotina do Supervisor, Visão Executiva, Treinamentos, Gestão de Troco e Ajuda** entraram, agrupados como no desktop e respeitando a matriz de Perfis.
- **Túnel de publicação — proteção**: criado watchdog que verifica a cada 5 minutos se o túnel Cloudflare está vivo e o religa sozinho (causa da queda de 13→14/07: o processo encerrou quando a internet caiu e nada o reiniciava). Desfazer: `schtasks /Delete /TN "sgo-tunnel-watchdog" /F`.
### Adicionado
- **Meu Perfil** (toque no seu nome/avatar no topo): o próprio usuário completa **nome completo e CPF** e **troca a própria senha** (exige a atual). Supervisor/CEO ganham **visualização dos usuários** (Configurações → Usuários, sem edição).
- **Escala — status "Atraso" (AT)** no Realizado: colaborador trabalhou mas chegou atrasado — segue aparecendo no Mapa do dia e o atraso entra automaticamente nos **Avisos ao RH** (conferência de ponto). *(Verificado também: atestado lançado já ajusta a Escala automaticamente — nenhuma correção necessária.)*

## v1.16.0 — 2026-07-08 (pacote 07/07 — parte 2: Pessoas + Integrações RH)
### Adicionado
- **Central "APIs & Integrações"** (`Configurações → APIs & Integrações`, Admin/CEO): tudo que o SGO consome e expõe — API do RH (status/chave mascarada), **endpoints de recepção RH→SGO** (URLs prontas para colar no painel do RH + token), **webhook de férias SGO→RH** (destino + token para combinar com o RH) e os **últimos eventos** de integração. Toda nova API entra aqui.
- **Recepção RH→SGO**: endpoints `/api/integracoes/rh/{inclusao|desligamento|periodo-aquisitivo|exclusao-periodo}` com token Bearer. Admissão cria/reativa colaborador (por CPF/matrícula) e vincula à unidade; desligamento inativa por CPF; períodos aquisitivos ficam registrados. **O sync automático atual continua intocado.**
- **Webhook de férias SGO→RH**: solicitar férias (planejamento) e excluir férias (cancelamento) agora avisam o RH automaticamente no endereço da doc (inerte até o token ser colado no painel do RH; disparos registrados na central).
- **CPF no cadastro**: o sync do RH agora grava o CPF do colaborador (base do casamento de eventos de desligamento).
- **Escala — Avisos ao RH**: toda variação lançada no Realizado (falta, atestado, férias…) gera um **aviso automático registrado**, com tela de **relatório por período** (`Escala → Avisos ao RH`); quando a API do RH aceitar estes eventos, passam a ser enviados na hora.
- **Avaliação do colaborador — filtro de unidade** na barra (para quem tem mais de uma unidade).
- **Comissões & Mobilidade — histórico ao lançar**: ao escolher o colaborador, aparecem os últimos lançamentos dele com a **variação de valor** (verde/vermelho).

## v1.15.0 — 2026-07-08 (pacote de ajustes 07/07 — parte 1)
### Adicionado
- **Ocorrências — segmento TI**: nova sub-aba **TI** (igual à de Manutenção): tipos marcados como "TI" em Configurações → Ocorrências aparecem separados, preparado para a futura integração com sistema de gestão de TI.
- **Lançamento fora do prazo (conta na meta)**: em **Pagamentos, Notas, Gás e Óleo**, a data da solicitação aparece no lançamento e o histórico é ordenado da mais nova para a mais antiga. **Admin/Supervisor podem corrigir a data** quando o gerente esqueceu de lançar — cada correção marca o lançamento, avisa o gerente e **desconta % na meta do mês** (padrão 2%/lançamento, ajustável pelo Admin na tela de Metas). Linha "Fora do prazo" aparece no detalhamento da meta.
- **POPs nos Treinamentos**: abrir um POP a partir de Treinamentos agora é **só visualização** (sem editor) e o botão vira "Confirmar leitura e marcar treinado" — confirma a leitura E completa o treinamento de uma vez.
### Alterado
- **Manutenção saiu da sidebar** — acesso via Ocorrências → sub-aba Manutenção (que já leva a chamados e preventivas).
- **Configurações — Checklists unificados**: Checklists das unidades, Biblioteca de modelos e Checklists de supervisor agora são **uma página com 3 abas** (menos botões nas Configurações).
### Removido
- **Unidades de teste** (Beija Flor Centro, Orla e Shopping) excluídas com todos os históricos vinculados (backup 3-2-1 feito antes; auditado). 11 unidades reais intactas.

## v1.14.0 — 2026-07-08
### Adicionado
- **Novo módulo: Visão Executiva** (`Gestão → Visão Executiva`, restrito a CEO/Admin por padrão): a rede inteira em uma tela por mês — cartões consolidados (meta média, uso do sistema, desperdício total, dias de atestado, divergências de troco, custo de manutenção, ocorrências graves, visitas de supervisão) + **tabela por unidade** ordenada pela meta, com semáforo de uso. Botão **Imprimir/PDF** para reunião de diretoria. Tudo composto do que os módulos já calculam (mesmos números das telas de origem).

## v1.13.0 — 2026-07-08
### Adicionado
- **Recorrência de visitas** (Rotina do Supervisor): defina por unidade "visitar a cada N dias" — concluir uma visita reagenda a próxima automaticamente; visita **vencida gera aviso diário** ao supervisor da unidade + Admins (0 = desliga).
- **Resumo semanal de aderência (automático)**: 1×/semana o sistema avalia os últimos 7 dias de cada unidade (dias sem desperdício/comandas, checklists < 70%) e **cobra sozinho**: supervisor da unidade recebe o alerta e os Admins um consolidado.
- **Exports Excel/CSV dos módulos novos**: Gestão de Troco (`/api/cash/export`), Comissões & Mobilidade (`/api/people/payouts/export`, com total) e Visitas do Supervisor (`/api/supervision/export`, com feedback e itens não OK) — botão "Excel do mês" nas telas.
- **+15 testes** (62 no total): cadeia do troco (divergência, um caixa por vez, fechamento transacional) e regras da avaliação na meta (peso 0 padrão, mês corrente não penaliza).

## v1.12.0 — 2026-07-07 (fecha a Onda 4 e o lote de ajustes jul/2026)
### Adicionado
- **Novo módulo: Rotina do Supervisor** (item 17, Onda 4) em `Gestão → Rotina do Supervisor` (visível por padrão para Supervisão/Admin/CEO; ajustável na matriz de Perfis):
  - **Fase A — Painel de uso dos gerentes**: consolida por unidade/mês % de checklists, cobertura de desperdício e comandas (dias com lançamento ÷ dias decorridos), ocorrências, notas, caixas de troco e meta, com **indicador de uso correto** (🟢🟡🔴) e piores primeiro.
  - **Fase B — Visitas & Feedbacks**: agenda de visitas por unidade (gerente é notificado), conclusão com **feedback obrigatório** (gerente recebe), números do mês (feitas/agendadas/atrasadas) e histórico.
  - **Fase C — Checklists de supervisor**: criados em `Configurações → Checklists de supervisor` (Admin), preenchidos na visita item a item (OK/Não + observação), resultados congelados na visita.

## v1.11.0 — 2026-07-07
### Adicionado
- **Novo módulo: Gestão de Troco** (item 16, Onda 4) em `Operação → Gestão de Troco`: **sessões de caixa em cadeia** — o fechamento de um caixa é a **abertura esperada** do próximo (o troco "pernoita" entre dias). Abertura digitada diferente do fechamento anterior gera **divergência com alerta automático** ao supervisor da unidade + Admins. Vários caixas por dia (um aberto por vez), resumo do dia, **dashboard de divergências do mês por unidade** e histórico. Admin exclui sessões (auditado). Módulo `CASH` na matriz de Perfis.

## v1.10.0 — 2026-07-07 (fecha a Onda 3 — Pessoas/RH)
### Adicionado
- **Pessoas — Comissões & Mobilidade** (item 14): Supervisão/Admin lança valores (comissão do Teknisa / mobilidade) por colaborador/mês, com **dashboard** (totais do mês, por unidade, maiores do mês, tendência 12 meses) e **histórico mensal**. Admin exclui lançamentos (auditado).
- **Pessoas — Solicitar férias ao RH** (item 11, provisório até a API do RH): na aba Férias, o gerente escolhe colaborador + período e **pede ao RH** — o pedido fica "Solicitada ao RH" e os **Admins são avisados**. Anti-duplicidade de período por colaborador.
- **Escala — Trocas → RH** (item 15): novo registro de trocas (`Escala → Trocas de escala (RH)`): só de dia, entre dois colaboradores ou troca completa, com motivo. Cada registro **notifica os Admins** para informar o RH (pronto para plugar a futura API).

## v1.9.0 — 2026-07-07
### Adicionado
- **Pessoas — Mudanças de função/setor → RH** (item 12, Onda 3): no **Mapa de Funções**, ao editar um alocado dá para trocar também a **função (cargo)**. Mudança de **setor** vale na hora no SGO e gera registro; mudança de **função** vira **solicitação ao RH** (o cadastro vem do RH — o cargo atualiza no próximo sync). Toda mudança **notifica os Admins** e entra no **registro consolidado** `Pessoas → Mudanças de função/setor (RH)` (pronto para plugar a futura API do RH).

## v1.8.0 — 2026-07-07
### Adicionado
- **Pessoas — Avaliação do colaborador** (item 13, Onda 3): nova tela (`Pessoas → Avaliação do colaborador`) com **observações do dia a dia** (texto livre, com autor e data — sem mexer no cadastro, que continua vindo do RH) e **avaliação mensal** (1 por colaborador/mês) com 4 critérios de 1–5 ★ (Pontualidade, Desempenho, Trabalho em equipe, Apresentação/higiene) + comentário, com **histórico dos últimos 12 meses**.
- **Meta — componente "Avaliações da equipe"**: as avaliações contam na meta do gerente como componente único com **peso configurável pelo Admin (padrão 0 = desligado — as notas atuais não mudam)**. Só penaliza colaborador sem avaliação em **mês já encerrado**. Peso ajustável na própria tela (Admin).
- **Admin**: pode excluir avaliações e observações lançadas (auditado), via padrão de exclusão da Operação.

## v1.7.0 — 2026-07-07
### Adicionado
- **Pessoas — Período de Experiência**: nova tela (`Pessoas → Período de Experiência`) que lista automaticamente os colaboradores com **até 90 dias de casa** (admissão vinda do RH), com barra de dias (X/90) e alerta quando faltam ≤15 dias. O gestor **aprova ou reprova** o período com **anotações**; a decisão notifica os Admins para avisar o RH. (1º bloco da Onda 3 — Pessoas/RH.)

## v1.6.0 — 2026-07-06
### Adicionado
- **Notas — aba Análise**: supervisores/admins têm uma aba de **análise/histórico** que filtra por **fornecedor, unidade e status**, com totais (nº de notas + valor).
- **Notas — devolução**: ao receber uma nota errada, dá para marcá-la como **Devolvida** (com o motivo) — novo status ao lado de Recebida/Paga/Problema.
- **Folgas/Férias — consolidado da equipe**: novo **/modulos/folgas-equipe** para gestores, com **período selecionável** e agrupamento por unidade. **Quem vê é configurável** em Configurações → Perfis de acesso (padrão: Supervisão/Admin/CEO). Atalho na aba Folgas da Minha área.

## v1.5.0 — 2026-07-06
### Adicionado
- **Comandas — seleção em lote**: na conferência em grade dá para **marcar/desmarcar uma faixa** de comandas de uma vez (ex.: sequências guardadas que não se confere todos os dias), além do "Marcar todas"/"Limpar".
- **Minha área — tarefas melhores**: agora dá para **editar e excluir** cada tarefa pessoal, e o horário do lembrete é escolhido em **passos de 30 minutos** (data + hora em lista).
- **Minha área — notas ricas**: o bloco de notas ganhou **título** (nomear a nota), **edição** e **texto formatado** (negrito, itálico, sublinhado, listas, subtítulo, link) — o mesmo editor dos POPs.
- **Pagamentos — filtros no histórico**: filtre por **tipo** (freelancer/hora extra/avulso), **unidade**, **status** e busca por **prestador/beneficiário**.
### Alterado
- **Metas — seletor de mês em lista**: a escolha do mês passou de botões para uma **lista suspensa** (mais compacta).
- **Consolidação de freelancers — filtros em lista**: mês e unidade agora são **listas suspensas** no lugar dos botões.

## v1.4.0 — 2026-07-06
### Adicionado
- **Manutenção (módulo novo)**: `/modulos/manutencao` com duas abas. **Chamados** — abra um chamado (o que precisa, equipamento, prestador, prazo) e acompanhe o status **Aberto → Em andamento → Concluído** (com custo e o que foi feito); painel com abertos, em andamento, atrasados, feitos no mês e custo do mês; supervisão avisada na abertura. **Preventiva** — planos recorrentes por equipamento (ex.: limpar a coifa a cada 30 dias); quando vencem, gerente e supervisão são avisados na Central de Notificações; "Registrar execução" agenda a próxima e guarda o histórico. Acessível também pela sub-aba Manutenção das Ocorrências. Admin exclui chamados e planos.
- **Cupons — relatório PDF/Excel**: botão "Relatório" na tela de Cancelamentos abre a visão do mês (por unidade) para exportar em **Excel** (cupons + ranking por operador) ou salvar em **PDF**.
- **Auditoria — export PDF/CSV**: botão "Relatório / Export" no Log de Auditoria, com filtro de período (7/30/90 dias) e módulo; salva em **PDF** ou baixa o **CSV** completo (com entidade, ID e IP).
- **Backup 3-2-1 agendado**: instalador `scripts/install-backup-task.ps1` registra a Tarefa Agendada `sgo-backup` (diária, 03:00) que roda o `backup-db.ps1` (dump do PostgreSQL + fotos, retenção e 2ª cópia opcional via `BACKUP_MIRROR_DIR`).
### Alterado
- **POPs — editor rico + blocos reordenáveis**: o conteúdo do POP agora é montado em **blocos** (Texto com **negrito/itálico/listas/subtítulo/link**, Checklist, Imagem e Vídeo), que podem ser **reordenados arrastando** (ou por ▲▼) e removidos individualmente.

## v1.3.3 — 2026-07-06
### Adicionado
- **Comandas — conferência em grade**: nova forma de conferir as comandas do dia direto no sistema, como no papel. O gerente vê **todas as comandas ativas em botões numerados** e vai **tocando em cada uma conferida** (fica verde). As **não marcadas** contam como faltando — ao confirmar, o sistema já **registra a contagem e alerta os supervisores** sobre as comandas ausentes (com observação obrigatória quando há falta). Tem contador ao vivo (conferidas/faltando), filtro por número e botões "Marcar todas"/"Limpar". Continua disponível o atalho "Todas presentes" e o lançamento manual de ausentes (recolhido).
### Alterado
- **Minha área para todos os usuários**: a aba **Minha área** (tarefas pessoais, notas e folgas) agora aparece para **todos os usuários** do sistema, individualmente — não só para os gerentes.
- **Notas recebidas — edição/exclusão restrita**: apenas **supervisores, administradores e CEO** podem **editar e excluir** notas já lançadas. Gerentes continuam lançando notas e marcando como Paga/Problema, mas não editam nem apagam.

## v1.3.2 — 2026-07-05
### Adicionado
- **Padrão de produtos por foto (IA)**: Admin cadastra em **Configurações → Padrão de produtos** os produtos que podem estar nas vitrines (nome + categoria + **foto de referência**). No checklist, nos itens com checagem por IA, o gerente tira a foto e o botão **"Conferir padrão de produtos (IA)"** aponta os itens **fora do padrão** da rede. Inerte sem chave de IA.

## v1.3.1 — 2026-07-05
### Adicionado
- **Desligamentos** (Pessoas): o gerente seleciona o colaborador e abre a solicitação de desligamento (tipo de aviso trabalhado/indenizado + justificativa + motivo). O sistema **puxa automaticamente** o tempo de empresa (admissão do RH) e os **atestados/dias afastados** lançados. Sobe para o **supervisor aprovar/recusar**; **relatório em PDF** para o RH. Idade é informada manualmente (o RH não fornece a data de nascimento).

## v1.3.0 — 2026-07-05
### Adicionado
- **Minha área (do gerente)**: nova aba no menu com **tarefas pessoais** (agenda simples; o sistema **lembra por notificação** na data/hora marcada), **bloco de notas** livre e **folgas/férias**. Nos dias de folga/férias, os **checklists não aparecem** na aba Tarefas do gerente (ele ainda entra no sistema).

## v1.2.3 — 2026-07-05
### Alterado
- **Fotos por item no checklist**: cada item que exige foto tem o **seu próprio botão de foto**, e na visão concluída as fotos aparecem **agrupadas sob o item** (antes ficavam todas juntas no fim, sem indicar de qual item eram). Fotos gerais (sem item) continuam numa seção "Outras fotos".

## v1.2.2 — 2026-07-05
### Adicionado
- **Recebimento de Gás por botijão (P45)**: além do granel (kg), agora dá para lançar por **botijão** — nº de botijões × kg por botijão (P45 = 45kg) + valor total, com **botijões devolvidos (troca)**. Converte para kg automaticamente, mantendo os dashboards e o alerta de variação de preço/kg.

## v1.2.1 — 2026-07-05
### Adicionado
- **Notas Recebidas — abrir/editar**: o gestor clica em "Ver/Editar" e ajusta fornecedor, CNPJ, número, datas, valor, produto e observação do lançamento.
- **Fornecedor digitado**: ao lançar uma nota com um fornecedor **não cadastrado**, sobe uma **pendência (notificação) para o supervisor/admin** cadastrarem em Fornecedores.

## v1.2.0 — 2026-07-04
### Adicionado
- **Freelancer — valor automático**: o pedido de pagamento calcula sozinho **horas × valor/hora do dia + vale transporte**. O valor/hora é cadastrado por **unidade × tipo de dia** (dia útil / fim de semana / feriado) em **Configurações → Valor do freelancer**, com **cadastro de feriados**. Campo de **vale transporte** e **observações** no pedido. Sem valor/hora cadastrado, cai no modo manual (com aviso).

## v1.1.3 — 2026-07-04
### Adicionado
- **Tolerância de tempo nos checklists** (Configurações → Checklists, Admin): concluir até N minutos após o horário-limite ainda conta **no prazo** (padrão **10 min**). Vale para todos os checklists.

## v1.1.2 — 2026-07-04
### Alterado
- **Ocorrências**: lista **agrupada por unidade** (cabeçalho por empresa) quando há mais de uma.
- **Notas Recebidas**: lista **agrupada por empresa** (fornecedor), com total por empresa.
- **Coleta de Óleo**: **filtro por unidade** no histórico (Todas + cada unidade).

## v1.1.1 — 2026-07-03
### Adicionado
- **Correções de checklist por período**: a tela de correções agora aceita um intervalo (De→Até) e **várias unidades / todas** (antes era só um dia e uma unidade).
- **Tarefas de hoje minimizáveis por unidade**: o mini-dashboard de cada unidade fica sempre visível e a lista de checklists recolhe (recolhida por padrão quando há várias unidades), para o gestor ver o resumo de todas de uma vez.

## v1.1.0 — 2026-07-03
### Alterado
- **Filtro de unidades padronizado (compacto)**: as listas largas de unidades viraram um seletor compacto. Histórico de checklists com **"Selecionar todas"** e **agrupado por unidade dentro de cada dia**; Metas, Treinamentos, Mapa de Funções, Desperdícios e Comandas com seletor compacto.

## v1.0.1 — 2026-07-03
### Corrigido
- **Treinamentos por setor**: POP não pode mais ser "inicial" e setorial ao mesmo tempo (aparecia para todos). Exclusividade reforçada; POPs de teste normalizados.
- **Mapa da unidade**: aviso claro quando há gente no quadro padrão mas sem escala (o mapa segue a Escala).
### Adicionado
- **Versão do app** no rodapé do menu e no login; `CHANGELOG.md`.

## v1.0.0 — 2026-07-02 (base em produção)
Primeira versão consolidada, já em uso pelos gerentes. Módulos entregues:

- **Dashboard** (gerente: meta/atalhos; CEO/Admin/Supervisor: semáforo/ranking/alertas).
- **Tarefas / Checklists** (geração por dia operacional, conclusão transacional, evidência fotográfica, conferência por IA, correções do dia, histórico).
- **Central de Comunicação** (leitura obrigatória, painel de leitura, conta na meta).
- **Desperdícios**, **Ocorrências**, **Comandas**, **Cancelamento de Cupons**, **Inventário** (Teknisa + Equipamentos), **Notas Recebidas** (QR/código de barras), **Recebimento de Gás**, **Coleta de Óleo**.
- **Pagamentos** (freelancer/HE/avulso, delegação, relatório de freelancers).
- **Pessoas**: Escala (planejado/realizado/comparação), Mapa de Funções (quadro padrão, mapa em tempo real/dia+hora/projeção, freelancers do dia), **Central de Atestados** (foto + IA, CID restrito ao RH, painel, relatório).
- **POPs** + **Treinamentos** (por setor, conta na meta).
- **Metas** (ranking, minha meta, histórico, export).
- **Auditoria**, **Configurações** (unidades, usuários, perfis de acesso, cadastros dos módulos, fornecedores, LGPD).
- **Central de Notificações** (sino + badges).
- **IA** (leitura de atestados e conferência de fotos de checklist) ligada em produção.
- Publicado em https://sgorestaurantesgbf.com.br (Docker + Cloudflare Tunnel), backup diário do banco.

## v1.0.1 — 2026-07-03 (correções)
### Corrigido
- **Treinamentos por setor**: POP marcado como "inicial" **e** com setor aparecia para todos os colaboradores. Agora "inicial" e "setorial" são **exclusivos** (escolher setor = não é inicial), reforçado no servidor e no editor de POP. Os 2 POPs de teste foram corrigidos para setoriais.
- **Mapa da unidade**: quando há gente no quadro padrão mas ninguém escalado, o aviso agora explica que o mapa segue a **Escala** e orienta a cadastrá-la (antes o mapa só ficava vazio sem explicação).
### Adicionado
- **Versão do app** visível no rodapé do menu e na tela de login; `CHANGELOG.md`.

## v1.1.0 — 2026-07-03 (padronização do filtro de unidades — parte 1)
### Alterado
- **Filtro de unidades compacto** no lugar das listas largas de "pills" que ocupavam a tela:
  - **Histórico de checklists**: filtro compacto com **"Selecionar todas"** (multi) e lista **agrupada por unidade dentro de cada dia**.
  - **Metas, Treinamentos, Mapa de Funções, Desperdícios, Comandas**: seletor de unidade compacto (dropdown único), preservando os demais filtros (mês/data).
- Componentes reutilizáveis: `UnitFilter` (multi + todas) e `UnitSelectNav` (único).

<!--
## v1.1.x — (em desenvolvimento)
### Próximos: Correções por período; agrupar por empresa em Ocorrências/Notas/Óleo;
### Tarefas de hoje minimizável por unidade; fotos por item no checklist.
-->
