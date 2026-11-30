# Alinhamento dos três prompts — Pedidos de serviço (Manutenção, TI e Meio Ambiente)

Lidos em 30/11/2026:

| Documento | Para quem | O que é |
|---|---|---|
| **A** — Módulo de Pedidos no SGO | SGO Restaurantes e SGO Postos | O módulo inteiro: tela, fila, adaptador, destino SGE ligado |
| **B** — Pedidos do SGO no Meio Ambiente | SGO Restaurantes e SGO Postos | O que o tipo Meio ambiente (GMA) precisa a mais |
| **C** — Integração SGO com o TI | Lucas (sistema de TI) | O contrato que o TI vai expor — é o outro lado, não é trabalho do SGO |

Os três descrevem **um módulo e um adaptador só**. O que segue é o que eles dizem de diferente entre si, o
que bate de frente com o SGO Restaurantes de hoje, e o que precisa de decisão antes de programar.

## 1. O que os três concordam (pode programar como está)

- Base `…/api/publico/sgo`, cabeçalho `x-sge-chave`, uma chave por origem, tudo chamado pelo servidor.
- `POST /chamados` · `GET /chamados?desde=` ou `?ids=` (até 500) · `POST /chamados/{idExterno}/avaliacao`.
- Sete situações: RECEBIDO · COM_TECNICO · EM_ATENDIMENTO · AGUARDANDO · AGUARDANDO_AVALIACAO · ENCERRADO · CANCELADO.
- Gravar primeiro no SGO ("Enviando"), fila 1 min · 5 min · 15 min · de hora em hora até 24 h; só repete em
  rede/5xx; 400, 401 e 422 param e avisam o administrador.
- Consulta a cada 5 minutos, guardando o maior `atualizadoEm`.
- Avaliação de 1 a 5, nota abaixo de 3 exige comentário e reabre; prazo de 7 dias depois de `executadoEm`,
  configurável; só quem pediu ou o administrador avalia.
- Foto reduzida no aparelho (1600 px, JPEG 80%), câmera do celular.
- Tela "Destinos dos pedidos" (ativo, URL, chave cifrada só de escrita, foto obrigatória, prazo, de-para).

## 2. Onde os documentos divergem entre si

| # | Ponto | A (módulo) | B (Meio Ambiente) | C (TI) | Como alinhar |
|---|---|---|---|---|---|
| 1 | Situação de cada destino | SGE ligado; TI e GMA "prontos e desligados" | GMA é para **ligar**; TI "depois" | TI em construção | SGE agora; GMA assim que a chave chegar; TI quando o Lucas devolver os 9 critérios |
| 2 | Campos da tela | "Iguais para os três tipos", com **Setor** | Troca Setor por **Tipo de serviço** (lista por segmento) | — | Campos por tipo: Manutenção e TI = Setor; Meio ambiente = Tipo de serviço. O resto é igual |
| 3 | Corpo do POST | Sem `cnpj` nem `tipo` | Pede `cnpj` (sempre) e `tipo` | Não cita | Mandar `cnpj` e `tipo` em todo envio; B afirma que SGE e TI ignoram — **confirmar com a engenharia** |
| 4 | Foto | 1 a 4, **obrigatória** na Manutenção | 0 a 4, opcional (pedir em vazamento, derramamento, solo, autuação) | 0 a 4, opcional | Já previsto no campo "Foto obrigatória" do destino; em B, um aviso na tela conforme o tipo de serviço |
| 5 | Situação no 201 | `"ABERTO"` | `"RECEBIDO"` | `"RECEBIDO"` | "ABERTO" não está entre as sete: tratar como RECEBIDO |
| 6 | Formato do GET | "cada item da resposta" (sem dizer a chave) | `{ ok, pedidos: [...] }` | `{ ok, pedidos: [...] }` | Assumir `pedidos`; **confirmar com a engenharia do SGE** |
| 7 | De-para de unidades | Tabela à mão, por nome | Por **CNPJ**, montado sozinho por `GET /opcoes` | Por nome | De-para por destino; no GMA preenchido pelo `/opcoes`, com o nome como reserva |
| 8 | `GET /opcoes` | Não existe | Existe (tipos e unidades, 1×/dia) | Não existe | Método opcional do adaptador; só o GMA implementa |
| 9 | Nota mínima | 3, fixa no texto | 3 | **Parâmetro** do TI | Nota mínima por destino na tela de Destinos (padrão 3); o 400 do destino é a palavra final |
| 10 | Idempotência | Só `idExterno` | `idExterno` + origem | `idExterno` + origem | Risco no SGE: o pedido "4521" do Restaurante e o "4521" dos Postos. **Confirmar que o SGE separa por chave**; senão, prefixo `rest-` como nas vagas |
| 11 | REABERTO | Devolvido pela avaliação | Idem | Idem, e explica: depois volta RECEBIDO/COM_TECNICO com os campos limpos | REABERTO é só a resposta da avaliação; o SGO guarda o ciclo anterior no histórico do pedido |
| 12 | Cancelar | Quem pediu cancela em "Enviando" ou "Recebido" — mas a API **não recebe cancelamento** | Repete "Enviando ou Recebido" | Só o TI cancela | Contradição interna: em "Recebido" o pedido já está no destino. Ver decisão 4 |
| 13 | Protocolo | `CH-2026-01095` + OS | `SS-2026-137`, `os` sempre nulo | `TI-2026-00087`, `os` pode ser nulo | A tela mostra o número do destino e a OS só quando vier |
| 14 | Cabeçalho | `x-sge-chave` | `x-sge-chave` (aceita também `x-chave-sgo`) | `x-sge-chave` | Usar só `x-sge-chave` |

## 3. Onde os prompts batem de frente com o SGO Restaurantes de hoje

1. **O nome "Pedidos" já tem dono.** `/modulos/pedidos` é a lista de pedidos por setor ao CD/Fábrica
   (v1.185.0), em uso diário. O módulo novo precisa de outro nome e outro endereço.
2. **Já existem três lugares para pedir manutenção e TI:** o módulo Manutenção (chamados internos e
   preventiva), e as abas Manutenção e TI de Ocorrências. Sem decidir o que acontece com eles, o gerente passa
   a ter dois caminhos para a mesma coisa.
3. **Setor:** a lista de A é dos postos (Pista, Loja de conveniência). No Restaurante: Cozinha, Salão,
   Churrasqueira, Lanchonete, Banheiros, Escritório, Câmara fria, Área externa, Outro.
4. **Telefone:** os prompts dizem que "vem do cadastro do usuário". O usuário do SGO Restaurantes **não tem
   telefone** no cadastro — precisa de um campo novo (Meu Perfil) ou ser digitado no primeiro pedido e lembrado.
5. **Foto por link:** os três recomendam `{ "url": "https://<sgo>/arquivos/…?assinatura=…" }`. No Restaurante
   as fotos só abrem para quem está logado; link assinado exigiria uma rota pública nova. As três APIs também
   aceitam `multipart` e `base64` — mandar por **multipart** evita abrir essa porta.
6. **Chave cifrada no banco:** hoje os tokens do RH gravados pela tela ficam em texto no banco. O prompt exige
   cifra; isso pede uma chave-mestra no `.env` do servidor (alguém com acesso ao droplet).
7. **CNPJ:** a unidade tem CNPJ no cadastro, mas há unidade com mais de um (Nova União) e CNPJ vazio em
   algumas. Conferir antes de ligar o GMA.
8. **Homologação:** os critérios pedem teste em homologação. O Restaurante não tem ambiente de homologação no
   ar (a porta 3101 está reservada, sem nada rodando).
9. **Lista de tipos do GMA para restaurantes** (Caixa de gordura · Estação de tratamento de esgoto ·
   Dedetização · Reparos gerais · Coleta de resíduo · Outro) vem do `/opcoes`, segmento `RESTAURANTE`; as
   unidades CD e Produtos precisam de segmento definido pelo Meio Ambiente.

## 4. Decisões que precisam ser suas

1. **Nome do módulo** no Restaurante (sugestão: "Chamados" ou "Pedidos de serviço").
2. **Manutenção e Ocorrências de hoje:** o módulo novo substitui os chamados do módulo Manutenção e as abas
   Manutenção/TI de Ocorrências, ou convivem? (Sugestão: substitui a abertura de chamado; a preventiva e o
   histórico ficam.)
3. **Quem abre pedido:** "gerentes e funcionários" — no Restaurante, quais perfis? (Sugestão: Gerente,
   Coordenador e Supervisor; Caixa e Separador não.)
4. **Cancelamento:** enquanto as APIs não recebem cancelamento, quem pediu cancela só antes de o pedido chegar
   ao destino ("Enviando", "Aguardando configuração", "Erro no envio"); depois, a tela manda falar com a área.
5. **Telefone:** campo novo em Meu Perfil, ou digitado no pedido.
6. **Foto:** enviar por multipart (sem link público) — confirma?

## 5. O que pedir a cada área antes de começar

| A quem | O quê |
|---|---|
| Engenharia (SGE) | Chave do SGO Restaurantes (canal separado) · lista de nomes das unidades · confirmar itens 3, 6 e 10 da tabela · base de homologação |
| Meio Ambiente (Thuan / Daniele) | Chave do SGO Restaurantes · confirmação de que a homologação do GMA está no ar · segmento do CD e de Produtos |
| TI (Lucas) | Nada agora: o documento C é para ele. Quando terminar, devolve base, chaves, nomes das unidades e a equivalência das situações |

Nenhuma chave deve ser mandada por este documento, por WhatsApp ou colada em conversa.
