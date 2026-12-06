# Especificação da feature: API de parceiros

**Feature no PRD**: F04 — API de parceiros, como em `docs/PRD.md`

**Branch**: `004-api-parceiros`

**Criada em**: 2026-12-06

**Situação**: Rascunho

**Entrada**: descrição: "F04 API de parceiros: as Seções 5, 6 e 9 da F04 no `docs/PRD.md` (três rotas de contrato fixo com o cabeçalho `X-Api-Key`: listagem dos eventos à venda com `availableSeats` e `priceCents`, compra de um ingresso por e-mail do comprador e cartão com resposta `202` pendente, consulta de ingresso de qualquer canal; erros `401`, `422`, `404`, `409` na ordem do contrato; compras pela API usam o núcleo de compra da F03) e os critérios cross-feature em que a F04 é a consumidora (X-F01-F04-1, X-F02-F04-1 e 2, X-F03-F04-1 a 3)"

## Esclarecimentos (Clarifications)

### Sessão 2026-12-06

- P: Qual o formato dos ids na API de parceiros (o brief deixa a escolha à implementação)? → R: Prefixo do tipo seguido do número: `evt_42` para evento, `tkt_51` para ingresso; um id sem o prefixo certo é inexistente (`404`).
- P: O que a compra responde quando o corpo chega sem `Content-Type: application/json`, com outro tipo ou com JSON quebrado? → R: `422` com `{"error":"invalid_request"}`, depois da chave: corpo que não pode ser lido como objeto JSON é corpo inválido; nenhuma resposta `400` ou `415` sai da API.
- P: Que regra o `buyerEmail` precisa seguir para ser bem formado? → R: A mesma do cadastro de contas: sem espaços, exatamente um `@`, algo antes dele e um domínio com ponto e algo depois do ponto (`x@dominio.tld`).

## Cenários de uso e testes (User Scenarios & Testing) *(obrigatória)*

### História 1 - Parceiro lista os eventos à venda (Prioridade: P1)

O sistema do parceiro pede, com a chave de parceiro, a lista dos eventos à venda. Cada item traz o id, o nome, a data e hora de início, o preço vigente em centavos e as vagas disponíveis, que é o que ele precisa para oferecer o evento aos clientes dele. Rascunhos e eventos cancelados não aparecem.

**Por que esta prioridade**: sem a listagem o parceiro não descobre o id do evento, e a compra não começa.

**Teste independente**: com a chave da seed, publicar um evento de lotação 2 e preço R$ 100,00, chamar a listagem e ver o evento com `priceCents` 10000 e `availableSeats` 2; um rascunho do mesmo organizador não aparece.

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** um evento publicado de lotação 2 sem vendas, **quando** o parceiro chama `GET /api/partner/events` com a chave válida, **então** a resposta é `200` com uma lista em que cada item tem `id`, `name`, `startsAt`, `priceCents` e `availableSeats`, e esse evento aparece com `availableSeats` 2 (F04-AC1, R02, R05)
2. **Dado** um rascunho, **quando** o parceiro lista, **então** ele não aparece; **dado** que ele é publicado com preço R$ 100,00, **quando** o parceiro lista de novo, **então** aparece com `priceCents` 10000 (X-F02-F04-1, R02)
3. **Dado** um evento publicado que aparece na listagem, **quando** o organizador o cancela, **então** ele sai da listagem (X-F02-F04-2, R02, R11)
4. **Dado** um evento publicado cujo preço mudou de R$ 100,00 para R$ 150,00, **quando** o parceiro lista, **então** `priceCents` é 15000, o preço vigente (R03)

---

### História 2 - Parceiro compra um ingresso e recebe o código na hora (Prioridade: P1)

O parceiro envia o e-mail do comprador e o número do cartão para um evento à venda. A compra responde na hora, sem esperar o pagamento, com o id do ingresso, o código e o status `pending`. O ingresso ocupa vaga desde esse instante, pelo mesmo núcleo de compra da vitrine, e o gateway simulado decide depois, pelo final do cartão.

**Por que esta prioridade**: é a razão de existir da API; o check-in, o estorno e o painel tratam os ingressos da API como os da vitrine.

**Teste independente**: comprar pela API com o cartão `4000000000000001` num evento publicado, receber `202` com `ticketId`, `code` e `pending`, e ver na listagem uma vaga a menos.

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** um evento publicado com vaga, **quando** o parceiro envia `POST /api/partner/events/{eventId}/purchases` com `buyerEmail` e `cardNumber` válidos, **então** a resposta é `202` com `ticketId`, `code` e `status` igual a `pending` (F04-AC2, R06)
2. **Dado** a compra com o cartão final `0003`, que leva mais de 30 segundos no gateway, **quando** o parceiro envia, **então** a resposta `202` chega sem esperar o gateway (R06)
3. **Dado** um evento de lotação 2 com uma compra confirmada pela vitrine, **quando** o parceiro compra com o cartão final `0003` (fica pendente), **então** a listagem mostra `availableSeats` 0, outra compra pela API responde `409` com `{"error":"sold_out"}` e a página do evento na vitrine exibe `Ingressos esgotados` (X-F03-F04-1, R05, R07)
4. **Dado** um evento sem vaga, **quando** o parceiro compra, **então** a resposta é `409` com `{"error":"sold_out"}` e nenhum ingresso é criado (F04-AC7, R07)
5. **Dado** um evento novo de lotação 5, **quando** 30 compras chegam ao mesmo tempo pela API, **então** exatamente 5 respondem `202` e 25 respondem `409`, e o evento tem 5 ingressos; o mesmo vale numa segunda rodada, em outro evento novo de lotação 5 (X-F03-F04-2, R07)
6. **Dado** um evento publicado de preço R$ 100,00, **quando** o preço muda para R$ 150,00 e o parceiro compra, **então** o ingresso guarda R$ 150,00 (R03)

---

### História 3 - Parceiro consulta um ingresso de qualquer canal (Prioridade: P1)

Com o id do ingresso, o parceiro consulta o código, o evento, o status e se já houve check-in. Assim ele acompanha a confirmação ou a recusa do pagamento. A consulta vale para ingressos vendidos pela API e pela vitrine.

**Por que esta prioridade**: a compra responde `pending`; sem a consulta o parceiro nunca sabe se o ingresso foi confirmado.

**Teste independente**: comprar pela API com o cartão `4000000000000001` e consultar o `ticketId` devolvido: `pending` logo depois e `confirmed` em até 5 segundos, com `checkedIn` `false`.

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** um ingresso comprado pela API, **quando** o parceiro chama `GET /api/partner/tickets/{ticketId}`, **então** a resposta é `200` com `ticketId`, `code`, `eventId`, `status` e `checkedIn` (F04-AC3)
2. **Dado** uma compra pela API com o cartão `4000000000000001`, **quando** o parceiro consulta, **então** o ingresso aparece `confirmed` em até 5 segundos (F04-AC10, R08)
3. **Dado** uma compra pela API com o cartão `4000000000000004`, **quando** o parceiro consulta, **então** a compra respondeu `202` `pending` e a consulta mostra `declined` passados 45 segundos (F04-AC9, R08)
4. **Dado** uma compra pela API com o cartão final `0002`, **quando** o gateway recusa, **então** a consulta mostra `declined` e a listagem devolve a vaga a `availableSeats` (X-F03-F04-3, R05, R08)
5. **Dado** um ingresso comprado na vitrine, **quando** o parceiro consulta o id dele, **então** a resposta é `200` com os mesmos campos (R09)
6. **Dado** um `ticketId` inexistente, **quando** o parceiro consulta, **então** a resposta é `404` com `{"error":"ticket_not_found"}` (F04-AC8)

---

### História 4 - Erros previsíveis, na ordem do contrato (Prioridade: P1)

Toda rota exige a chave de parceiro no cabeçalho `X-Api-Key`. Na compra, depois da chave, o corpo é validado antes de o evento ser procurado, e o evento antes de a vaga ser reservada. Cada caso tem um status e um código de erro fixos, que o sistema do parceiro trata sem ler texto.

**Por que esta prioridade**: o contrato é fixo porque quem avalia conversa com a API pela linha de comando; um status ou um código diferente é uma verificação que falha.

**Teste independente**: chamar as três rotas sem o cabeçalho e com uma chave errada (`401`); comprar com `"cardNumber":"123"` num evento inexistente (`422`, não `404`); comprar com corpo válido num rascunho (`404`).

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** qualquer das três rotas, **quando** a chamada vem sem o cabeçalho `X-Api-Key` ou com uma chave errada, **então** a resposta é `401` com `{"error":"unauthorized"}` (F04-AC4)
2. **Dado** a chave de parceiro da seed, documentada no README, **quando** o parceiro chama as três rotas, **então** todas a aceitam; com outra chave, as três respondem `401` (X-F01-F04-1)
3. **Dado** um evento publicado com vaga, **quando** a compra vem com `"cardNumber":"123"`, com um e-mail mal formado ou com um campo faltando, **então** a resposta é `422` com `{"error":"invalid_request"}` e nenhum ingresso é criado (F04-AC5)
4. **Dado** um evento inexistente ou em rascunho, **quando** a compra vem com corpo válido, **então** a resposta é `404` com `{"error":"event_not_available"}` (F04-AC6, R02)
5. **Dado** um evento inexistente, **quando** a compra vem com corpo inválido, **então** a resposta é `422`, porque o corpo é verificado antes do evento (F04-AC6)
6. **Dado** um evento cancelado, **quando** a compra vem com corpo válido, **então** a resposta é `404` com `{"error":"event_not_available"}` e nenhum ingresso é criado (X-F02-F04-2, R02, R11)
7. **Dado** uma chave errada e um corpo inválido, **quando** a compra é enviada, **então** a resposta é `401`, porque a chave é verificada antes de tudo

---

### Casos de borda (Edge Cases)

- O corpo da compra não é JSON válido, vem vazio, vem sem o cabeçalho `Content-Type: application/json` ou com outro tipo: é corpo inválido, `422` com `{"error":"invalid_request"}`, desde que a chave seja válida; nunca `400` nem `415`.
- `buyerEmail` sem `@`, com dois `@`, sem domínio, sem ponto no domínio ou com espaço: `422`.
- `cardNumber` com espaços, letras, 15 ou 17 dígitos: `422` (o brief pede 16 dígitos, a mesma regra da vitrine).
- `cardNumber` ou `buyerEmail` enviados como número, `null` ou lista: `422`.
- Campos a mais no corpo: são ignorados.
- O `eventId` ou o `ticketId` em formato que nunca seria gerado (texto qualquer): é evento inexistente (`404` `event_not_available`, depois de validar o corpo) ou ingresso inexistente (`404` `ticket_not_found`).
- O cabeçalho `X-Api-Key` vazio: chave errada, `401`.
- Evento publicado sem vaga disponível: continua na listagem, com `availableSeats` 0 (está à venda; só não tem vaga).
- Duas compras pela API e uma pela vitrine disputam a última vaga ao mesmo tempo: uma cria o ingresso, as outras respondem esgotado (`409` na API, `Ingressos esgotados` na vitrine).
- Ingresso pendente da API cujo evento foi cancelado: a resposta tardia do gateway não o muda (garantia da F03); a transição para `cancelled` ou `refunded` é da F06, e a consulta da F04 mostra o status que estiver gravado.
- A aplicação reinicia com compras da API pendentes: a resposta do gateway chega depois, como para as da vitrine (garantia da F03).

## Consome e Provê (Consumes / Provides) *(obrigatória)*

### Consome

| De | O quê | Critério do PRD que o verifica |
|---|---|---|
| F01 | Chave de parceiro válida da seed, documentada no README | X-F01-F04-1 |
| F02 | Evento: id, nome, data e hora de início, preço vigente (em centavos), status do evento | X-F02-F04-1, X-F02-F04-2 |
| F03 | Núcleo de compra: validação do cartão, reserva de vaga com garantia de lotação sob concorrência, ingresso pendente com código único, gateway simulado e transição para `confirmed` ou `declined` | X-F03-F04-1, X-F03-F04-2, X-F03-F04-3 |
| F03 | Ingressos: id, código, evento, status, `checkedIn`, canal de venda e e-mail do comprador | X-F03-F04-1, X-F03-F04-3 |
| F03 | Vagas disponíveis por evento, conforme R05 | X-F03-F04-1, X-F03-F04-3 |

### Provê

| O quê | Usado por | Critério do PRD que o verifica |
|---|---|---|
| Ingressos vendidos pela API, com o e-mail do comprador e o canal `api`, sem conta de participante | F05, F06, F07 | F04-AC2, X-F04-F05-1, X-F04-F06-1, X-F04-F06-2, X-F04-F07-1, X-F04-F07-2 |
| Consulta `GET /api/partner/tickets/{ticketId}`, com `status` e `checkedIn` lidos do ingresso | F05, F06 | F04-AC3, X-F04-F05-1, X-F04-F06-1, X-F04-F06-2 |

## Contrato fixo da API (copiado do brief, sem alteração)

A API de parceiros tem contrato fixo porque o avaliador conversa com ela pela linha de comando. Toda rota exige o cabeçalho `X-Api-Key` com a chave de parceiro documentada no README; sem ele, ou com chave inválida, a resposta é `401` com `{"error":"unauthorized"}`. Os IDs são strings, no formato que a implementação escolher.

Eventos à venda (publicados e não cancelados), com `availableSeats` igual às vagas disponíveis de R05:

```
GET /api/partner/events

200
[
  {
    "id": "evt_8f2k",
    "name": "Jazz no Porão",
    "startsAt": "2026-12-05T21:00:00-03:00",
    "priceCents": 10000,
    "availableSeats": 2
  }
]
```

Compra de um ingresso:

```
POST /api/partner/events/{eventId}/purchases
Content-Type: application/json

{ "buyerEmail": "ana@example.com", "cardNumber": "4000000000000001" }

202
{ "ticketId": "tkt_51xq", "code": "K7Q2M9XA", "status": "pending" }
```

Depois da chave, os erros da compra são verificados nesta ordem: corpo inválido (campo faltando, e-mail mal formado ou cartão sem 16 dígitos) responde `422` com `{"error":"invalid_request"}`; evento inexistente, em rascunho ou cancelado responde `404` com `{"error":"event_not_available"}`; falta de vaga responde `409` com `{"error":"sold_out"}`.

Consulta de um ingresso, de qualquer canal de venda:

```
GET /api/partner/tickets/{ticketId}

200
{ "ticketId": "tkt_51xq", "code": "K7Q2M9XA", "eventId": "evt_8f2k", "status": "confirmed", "checkedIn": false }
```

Ingresso inexistente responde `404` com `{"error":"ticket_not_found"}`. Compras pela API não ficam vinculadas a contas de participante, mas valem para lotação, painel, check-in e cancelamento exatamente como as da vitrine.

## Requisitos (Requirements) *(obrigatória)*

### Requisitos funcionais (Functional Requirements)

- **FR-001**: As três rotas DEVEM seguir exatamente o contrato fixo acima: caminhos, métodos, nomes e tipos dos campos, status HTTP e códigos de erro, sem campos a mais nem a menos nas respostas (API de parceiros)
- **FR-002**: Toda rota DEVE exigir o cabeçalho `X-Api-Key` com uma chave de parceiro válida; sem ele, vazio ou com chave inválida, DEVE responder `401` com `{"error":"unauthorized"}` antes de qualquer outra verificação (F04-AC4, X-F01-F04-1)
- **FR-003**: A chave de parceiro criada pela seed e documentada no README DEVE ser aceita pelas três rotas (X-F01-F04-1)
- **FR-004**: `GET /api/partner/events` DEVE listar só os eventos publicados e não cancelados, inclusive os sem vaga, cada um com `id`, `name`, `startsAt`, `priceCents` e `availableSeats` (F04-AC1, X-F02-F04-1, X-F02-F04-2, R02)
- **FR-005**: `priceCents` DEVE ser o preço vigente do evento em centavos, e `availableSeats` as vagas disponíveis de R05 (lotação menos pendentes e confirmados) no momento da chamada (F04-AC1, X-F02-F04-1, X-F03-F04-1, X-F03-F04-3, R03, R05)
- **FR-006**: `startsAt` DEVE ser a data e hora de início do evento no formato do contrato, com o deslocamento do fuso (`2026-12-05T21:00:00-03:00`)
- **FR-007**: `POST /api/partner/events/{eventId}/purchases` DEVE, depois da chave, verificar nesta ordem: corpo inválido → `422` `{"error":"invalid_request"}`; evento inexistente, em rascunho ou cancelado → `404` `{"error":"event_not_available"}`; sem vaga → `409` `{"error":"sold_out"}` (F04-AC5, F04-AC6, F04-AC7, X-F02-F04-2)
- **FR-008**: O corpo da compra DEVE ser considerado inválido quando não pode ser lido como objeto JSON (JSON quebrado, vazio, sem `Content-Type: application/json` ou com outro tipo), quando falta `buyerEmail` ou `cardNumber`, quando algum deles não é texto, quando o e-mail é mal formado (fora do formato `x@dominio.tld`: sem espaços, exatamente um `@`, algo antes dele e um domínio com ponto e algo depois do ponto, a mesma regra do cadastro de contas) ou quando o cartão não tem exatamente 16 dígitos (F04-AC5)
- **FR-009**: A compra aceita DEVE responder `202` com `ticketId`, `code` e `status` `pending`, sem esperar o gateway (F04-AC2, R06)
- **FR-010**: A compra pela API DEVE usar o mesmo núcleo de compra da vitrine: ocupa vaga desde o primeiro instante, nunca deixa as vagas ocupadas passarem da lotação, inclusive com compras simultâneas pelos dois canais, guarda o preço vigente e recebe um código único (X-F03-F04-1, X-F03-F04-2, R03, R06, R07, R09)
- **FR-011**: O ingresso comprado pela API DEVE registrar o canal de venda API e o e-mail do comprador, sem conta de participante, e nascer com `checkedIn` falso
- **FR-012**: O gateway simulado DEVE decidir o ingresso da API pelo final do cartão, como na vitrine: `0001` confirmado em até 5 segundos; `0004` recusado depois de 30 a 40 segundos; a recusa devolve a vaga (F04-AC9, F04-AC10, X-F03-F04-3, R08)
- **FR-013**: `GET /api/partner/tickets/{ticketId}` DEVE responder `200` com `ticketId`, `code`, `eventId`, `status` (`pending`, `confirmed`, `declined`, `cancelled` ou `refunded`) e `checkedIn`, para ingressos de qualquer canal (F04-AC3)
- **FR-014**: Um `ticketId` inexistente, inclusive em formato que nunca seria gerado, DEVE responder `404` com `{"error":"ticket_not_found"}` (F04-AC8)
- **FR-015**: Os ids devolvidos (`id` do evento, `ticketId`, `eventId`) DEVEM ser strings, e o id de um evento na listagem DEVE ser o mesmo aceito na compra; o de um ingresso na compra, o mesmo aceito na consulta. O id do evento tem o prefixo `evt_` e o do ingresso, `tkt_`, seguidos do número (`evt_42`, `tkt_51`); um id sem o prefixo certo é tratado como inexistente
- **FR-016**: Toda resposta da API, inclusive as de erro, DEVE ser JSON

### Entidades principais (Key Entities)

- **Chave de parceiro**: o valor que autentica um parceiro; criada pela seed (F01) e documentada no README. A F04 só a lê.
- **Evento à venda (visto pela API)**: um evento publicado e não cancelado, exposto com id, nome, início, preço vigente em centavos e vagas disponíveis.
- **Ingresso (visto pela API)**: o ingresso da F03, exposto com id, código, id do evento, status em inglês e `checkedIn`. Os da API têm canal API, e-mail do comprador e nenhuma conta de participante.

## Critérios cross-feature (Cross-Feature Criteria) *(obrigatória)*

Os seis critérios em que a F04 é a consumidora (X-F01-F04-1, X-F02-F04-1 e 2, X-F03-F04-1 a 3) são cobrados no contrato da F04, que os executa de ponta a ponta. Os cinco em que ela é a provedora são cobrados no contrato da feature consumidora (F05, F06, F07), que vem depois; o contrato da F04 cobra o que ela entrega para eles: o ingresso da API com o canal e o e-mail do comprador e a consulta com `status` e `checkedIn` lidos do ingresso.

| ID | Critério (como no PRD) | Papel desta feature | Como verificar |
|---|---|---|---|
| X-F01-F04-1 | A chave de parceiro da seed, documentada no README (F01), é aceita pelas três rotas da API (F04); outra chave recebe `401` (F01 → F04) (API de parceiros) | consome | No contrato da F04: ler a chave no README, chamar as três rotas com ela (nenhum `401`) e com outra chave (`401` `unauthorized` nas três) |
| X-F02-F04-1 | Rascunho (F02) não aparece em `GET /api/partner/events` (F04); depois de publicado, aparece com `priceCents` igual ao preço vigente em centavos (ex.: `10000` para R$ 100,00) (F02 → F04) (R02) | consome | No contrato da F04: criar um rascunho de R$ 100,00, listar (ausente), publicar e listar (`priceCents` 10000) |
| X-F02-F04-2 | Depois de cancelado (F02), o evento sai de `GET /api/partner/events` e a compra dele pela API (F04) responde `404` com `{"error":"event_not_available"}` (F02 → F04) (R02, R11) | consome | No contrato da F04: cancelar um evento publicado pela página de gestão, listar (ausente) e comprar (`404`) |
| X-F03-F04-1 | Compra pela API (F04) ocupa vaga no mesmo núcleo de compra da vitrine (F03): num evento de lotação 2 com uma compra confirmada pela vitrine e uma pendente pela API, `availableSeats` é 0, outra compra pela API responde `409` `sold_out` e a vitrine exibe `Ingressos esgotados` (F03 → F04) (R05, R07) | consome | No contrato da F04: comprar na vitrine com `0001`, pela API com `0003`, listar (`availableSeats` 0), comprar de novo pela API (`409`) e abrir a página do evento |
| X-F03-F04-2 | Em duas rodadas, cada uma num evento novo com lotação 5, 30 compras simultâneas pela API (F04) resultam em exatamente 5 respostas `202` e 25 respostas `409`, e o núcleo de compra (F03) registra 5 ingressos (F03 → F04) (R07) | consome | No contrato da F04: duas rodadas de 30 `curl` em paralelo, contando os status e os ingressos do evento no banco |
| X-F03-F04-3 | Ingresso recusado pelo gateway (F03) aparece como `declined` na consulta da API (F04) e devolve a vaga a `availableSeats` (F03 → F04) (R08, R05) | consome | No contrato da F04: comprar pela API com `0002` num evento de lotação 1, consultar (`declined` em até 5 s) e listar (`availableSeats` 1) |
| X-F04-F05-1 | Ingresso confirmado comprado pela API (F04) resulta em `Entrada liberada` no check-in (F05) e a consulta da API passa a mostrar `checkedIn` `true`; ingresso da API com final `0004` ainda pendente resulta em `Ingresso não confirmado` (F04 → F05) (R10) | provê | No contrato da F05 |
| X-F04-F06-1 | Com a página de gestão do evento aberta antes das compras, T5 (final `0003`, pendente) e T6 (final `0001`, confirmado) comprados pela API (F04), cancelar o evento por essa página antes de 30 segundos da compra de T5 leva T6 a `refunded` e T5 a `cancelled` na consulta da API em até 10 segundos (F06), e T5 continua `cancelled` passados 45 segundos da compra (F04 → F06) (R11) | provê | No contrato da F06 |
| X-F04-F06-2 | Um ingresso comprado pela API (F04) com o cartão final `0001` logo antes do cancelamento do evento, ainda pendente no momento do cancelamento, termina `cancelled` na consulta da API em até 10 segundos e continua `cancelled` depois que o gateway responde: nunca `confirmed`, `refunded` nem `declined` (F04 → F06) (R11) | provê | No contrato da F06 |
| X-F04-F07-1 | Depois de 30 compras simultâneas pela API (F04) num evento de lotação 5 com o cartão final `0001`, o painel (F07) mostra Confirmados 5 e Vagas disponíveis 0 em até 10 segundos (F04 → F07) (R07, R12) | provê | No contrato da F07 |
| X-F04-F07-2 | Num evento de R$ 100,00 com um ingresso confirmado da vitrine e um confirmado pela API (F04), o preço muda para R$ 150,00 e um terceiro ingresso é confirmado pela API; o painel (F07) mostra Confirmados 3 e Receita R$ 350,00 (F04 → F07) (R03, R12) | provê | No contrato da F07 |

## Critérios de sucesso (Success Criteria) *(obrigatória)*

### Resultados mensuráveis (Measurable Outcomes)

- **SC-001**: As três rotas respondem com os campos, os status e os códigos de erro do contrato fixo em 100% das chamadas cobradas no contrato da feature, sem campo a mais nem a menos.
- **SC-002**: A compra responde ao parceiro sem esperar o gateway: com o cartão final `0003`, que leva mais de 30 segundos, a resposta `202` chega em menos de 2 segundos.
- **SC-003**: Com o cartão final `0001`, a consulta mostra `confirmed` em até 5 segundos depois da compra; com `0004`, `declined` passados 45 segundos.
- **SC-004**: Em duas rodadas de 30 compras simultâneas num evento de lotação 5, exatamente 5 compras são aceitas e 25 recebem `sold_out`, sem nenhum ingresso a mais.
- **SC-005**: Zero ingressos criados por chamada sem chave válida, com corpo inválido, para evento fora de venda ou sem vaga.
- **SC-006**: Uma compra pela API e uma pela vitrine no mesmo evento são vistas igualmente nas vagas disponíveis da listagem da API e da vitrine.

## Premissas (Assumptions)

- F01, F02 e F03 estão na `main`: a chave de parceiro da seed no README, eventos com status e preço vigente em centavos, e o núcleo de compra com o gateway simulado e as vagas por evento.
- A API fica no mesmo endereço do produto: `$API` é igual a `$WEB` no README.
- O e-mail do comprador é guardado como enviado, sem confirmação; a regra de formato está no FR-008.
- O número do cartão nunca aparece numa resposta da API.
- A listagem segue a ordem da vitrine: início do evento, do mais próximo ao mais distante.
- O atraso do gateway simulado pode ser encurtado no ambiente de testes; o modo padrão, o de quem avalia, segue a tabela do brief.
- A API não tem paginação, limite de chamadas nem gestão de chaves pela interface: o brief não pede.
- A transição para `cancelled` e `refunded` é da F06, e o check-in que muda `checkedIn` é da F05; a consulta da F04 mostra o que estiver gravado no ingresso.
- Mais de um ingresso por compra e avisos ao parceiro quando o status muda estão fora de escopo (brief, "Fora de escopo": mais de um ingresso por compra; e-mail e notificações). O parceiro também não cancela ingressos: a API tem só as três rotas do contrato.
