# Prompt: receber as vagas do SGO Restaurante no GBF-RH

Para a equipe do GBF-RH. Pode ser colado inteiro no assistente de programação de vocês.

## Contexto

O SGO Restaurante (https://sgorestaurantesgbf.com.br) publicou o módulo **Solicitação de Vagas**. Ele
substitui a antiga Central de Currículos do Restaurante e segue **o mesmo contrato de vagas que o RH já tem com
o SGO Operacional (postos)**: o gerente pede a vaga, o supervisor aprova e o SGO envia ao RH; o RH devolve cada
passo da vaga e a situação de cada currículo.

Nada muda para o SGO Operacional. O que este prompt pede é que o RH passe a **aceitar um segundo sistema de
origem** na mesma integração e **devolva os retornos para o sistema que criou a vaga**.

## O que muda em relação ao SGO Operacional

| | SGO Operacional | SGO Restaurante |
|---|---|---|
| Campo `sistema` no corpo | não envia | `"SGO Restaurante"` em todo envio |
| `sgoVagaId` | `vaga-<n>` | `rest-vaga-<n>` |
| `sgoCurriculoId` | `cv-<n>` | `rest-cv-<n>` |
| Código que o gerente vê | `VAG-0012` | `VAGR-0012` |
| `unidade.sgoUnidadeId` | número | **texto** (identificador interno) |
| `unidade.cidade` / `unidade.uf` | preenchidos | `null` (o cadastro do Restaurante não tem) |
| `posicoes[].salario` | valor | sempre `null` (o RH define pelo cargo) |

## O que o RH precisa fazer

1. **Aceitar a origem nova** em `POST /api/integracoes/sgo/vagas`: `sistema: "SGO Restaurante"` e os
   identificadores com prefixo `rest-vaga-` e `rest-cv-`. A autenticação é a de sempre
   (`Authorization: Bearer`), com a chave de saída do SGO Restaurante — a mesma que ele já usa para atestados,
   desligamentos e demandas. Não há chave nova.
2. **Guardar o `sistema` de cada vaga** e enviar os retornos para o SGO que a criou. Vaga com
   `sistema: "SGO Restaurante"` devolve para o Restaurante; as demais continuam indo para o Operacional.
3. **Aceitar as quatro ações** vindas do Restaurante: `criar`, `atualizar` (o supervisor editou a vaga depois de
   entregue), `cancelar` e `curriculo` (currículo novo anexado a uma vaga já entregue).
4. **Aceitar `posicoes[].salario: null`**, `unidade.sgoUnidadeId` em texto e `unidade.cidade`/`uf` nulos, sem
   recusar a vaga por isso.
5. `posicoes[].substitui.cpf` só vem quando o gerente escolheu o colaborador na lista; trate como opcional.

Resposta esperada no envio: **2xx** (ou **409** se a vaga já foi recebida) com `rhVagaId` e, quando houver,
`codigoVaga`. O SGO trata 400/413/422 e 401/403 como recusa definitiva (o supervisor vê o motivo e reenvia) e
repete sozinho em 404/408/429/5xx e falha de rede (5 min, 15 min, 1 h, 3 h e depois a cada 6 h). Por isso o
mesmo `sgoVagaId` nunca pode criar uma segunda vaga.

## Para onde devolver (RH → SGO Restaurante)

Autenticação nas duas rotas: `Authorization: Bearer <chave de entrada do RH no SGO Restaurante>` — a mesma chave
que o RH já usa para devolver a situação dos atestados ao Restaurante.

### Cada passo da vaga

`POST https://sgorestaurantesgbf.com.br/api/integracoes/rh/vaga-situacao`

```json
{ "sgoVagaId": "rest-vaga-12", "situacao": "vaga_numerada", "rhEventoId": "<id único do evento>",
  "codigoVaga": "<código no RH>", "candidato": "nome, sem documento", "observacao": "texto",
  "ocorridoEm": "2026-11-30T14:00:00-03:00", "sgoCurriculoId": "rest-cv-31" }
```

`situacao`: `recebida` · `vaga_numerada` · `em_selecao` · `consulta_cadastral` · `entrevista_agendada` ·
`candidato_aprovado` · `candidato_reprovado` · `em_admissao` · `concluida` · `cancelada`.

### Situação de cada currículo

`POST https://sgorestaurantesgbf.com.br/api/integracoes/rh/curriculo-situacao`

Um objeto, ou um lote em `{ "curriculos": [ ... ] }` (até 200; a resposta traz `resultados` com o código de cada
item).

```json
{ "sgoCurriculoId": "rest-cv-31", "situacao": "Entrevista técnica", "observacao": "texto",
  "rhEventoId": "<id único do evento>", "ocorridoEm": "2026-11-30T14:00:00-03:00" }
```

`situacao`: recebido · em_analise · recrutamento_selecao · entrevista_tecnica · em_avaliacao_final · aprovado ·
reprovado · banco_de_talentos · desistencia · contratado (acento, maiúsculas e barra são tolerados).

### Respostas do SGO Restaurante nas duas rotas

| Código | Quando |
|---|---|
| 200 `{ ok, status }` | Gravado |
| 200 `{ ok, repetido: true }` | Mesmo `rhEventoId` já recebido — não duplica |
| 400 | Corpo inválido, situação desconhecida (a resposta traz a lista) ou **CPF em `candidato`/`observacao`** |
| 401 | Chave errada |
| 404 | Vaga ou currículo inexistente, ou identificador com prefixo de outro sistema |
| 500 | Erro do SGO — repita |

O SGO Restaurante só aceita o próprio prefixo (`rest-`). Retorno de vaga do Operacional enviado para o
Restaurante responde 404.

## Regras

- **Nunca mande CPF** em `candidato` nem em `observacao`: o SGO recusa com 400.
- `rhEventoId` precisa ser único por evento; repetir o mesmo id é seguro.
- A chave de entrada do SGO Restaurante **não vai neste documento**. Se o RH ainda não a tiver, o Daniel
  entrega por canal seguro — nunca por WhatsApp, e-mail comum ou junto com este texto.

## Critérios de aceite

1. Vaga criada no Restaurante e aprovada pelo supervisor chega no RH com `sistema: "SGO Restaurante"` e
   `sgoVagaId: "rest-vaga-<n>"`; o RH responde 2xx com `rhVagaId`.
2. O mesmo `sgoVagaId` enviado de novo responde 409 (ou 2xx) sem criar outra vaga.
3. `atualizar`, `cancelar` e `curriculo` do Restaurante são aceitos.
4. Vaga com `salario: null` e unidade sem cidade/UF é aceita.
5. Ao mudar a situação da vaga no RH, o retorno chega em `/api/integracoes/rh/vaga-situacao` do Restaurante e
   responde 200; o gerente vê o passo na tela.
6. Ao mudar a situação de um currículo, o retorno chega em `/api/integracoes/rh/curriculo-situacao` e responde
   200.
7. As vagas do SGO Operacional continuam indo e voltando como antes.

## O que devolver para o SGO Restaurante

1. A confirmação de que os 7 critérios passaram.
2. A data em que isso entra em produção no RH.
3. Um `sgoVagaId` de teste recebido, para conferência dos dois lados.

Enquanto o RH não publicar, nada se perde: a vaga aprovada fica como "Indo para o RH" no Restaurante e é
reenviada sozinha.
