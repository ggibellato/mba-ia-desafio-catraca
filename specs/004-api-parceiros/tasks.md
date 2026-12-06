# Tarefas: API de parceiros

**Entrada**: artefatos de `/specs/004-api-parceiros/`

**Pré-requisitos**: plan.md, spec.md, research.md, data-model.md, contracts/api-parceiros.md

**Testes**: obrigatórios (constitution, princípio IV). Em cada fase, os testes vêm antes da implementação e falham antes dela pelo motivo certo. Os testes de ponta a ponta sobem a aplicação com `subirApp()` (`fatorAtraso` 0,1), salvo onde a tarefa diz outro, e chamam a API por `fetch` com o cabeçalho `X-Api-Key`. Toda resposta é comparada com `toEqual` sobre o corpo inteiro (chaves exatas) e confere `content-type` `application/json` (research.md §9). Datas dos eventos sempre relativas ao relógio do teste.

## Formato: `[ID] [P?] [História] Descrição`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência)
- **[US1]…[US4]**: história da spec

## Fase 1: Setup

- [ ] T001 Conferir a base da `main` em `package.json`: `npm run gates` passa e `npm run subir` responde na 3000; nenhuma dependência nova nem migração nesta feature (plan.md, Contexto técnico)

## Fase 2: Fundação (bloqueia todas as histórias)

### Testes

- [ ] T002 [P] `tests/unidade/corpo-compra-api.test.ts`: `lerPedidoDeCompra(contentType, texto)` devolve `{ buyerEmail, cardNumber }` para `application/json` e para `application/json; charset=utf-8` e `Application/JSON` com corpo válido, ignorando campos a mais; devolve `null` para: `text/plain`, `application/x-www-form-urlencoded`, `Content-Type` ausente, tipo inventado; JSON quebrado (`{x`), texto vazio; `[]`, `1`, `"x"`, `null`; sem `buyerEmail`, sem `cardNumber`; `cardNumber` como número, `null` ou lista; `buyerEmail` como número; e-mail `ana@`, `@x.com`, `ana@x`, `ana example@x.com`, `a@@x.com`; cartão `123`, 15 e 17 dígitos, com letra, com espaços nas pontas ou no meio (data-model.md, Regras de validação do corpo da compra; research.md §3)
- [ ] T003 [P] `tests/unidade/ids-api.test.ts`: `idDoEvento(42)` = `evt_42`, `idDoIngresso(51)` = `tkt_51`; `lerIdDoEventoDaApi` lê `evt_42` e `evt_999999999999999` e devolve `null` para `42`, `evt_`, `evt_042`, `evt_0`, `evt_abc`, `evt_1234567890123456` (16 dígitos), `tkt_42`, `EVT_42`; `lerIdDoIngresso` simétrico com `tkt_` (data-model.md, Ids `Evento` e `Ingresso`; research.md §5)
- [ ] T004 [P] Em `tests/unidade/datas.test.ts`, casos de `paraIsoComFuso`: um instante criado por `lerDataHora("2026-12-05T21:00")` vira `2026-12-05T21:00:00-03:00`; um instante perto da meia-noite UTC cai no dia certo do fuso (data-model.md, Evento à venda.startsAt; research.md §7)
- [ ] T005 [P] `tests/unidade/email.test.ts`: `emailValido` aceita `ana@example.com`, `carga7@example.com`, `a.b+c@x.co`; recusa vazio, `ana@`, `@x.com`, `ana@x`, `ana @x.com`, `a@@x.com` (research.md §4)

### Implementação

- [ ] T006 [P] Criar `src/contas/email.ts` com `emailValido` (a expressão `FORMATO_DE_EMAIL` que hoje está em `src/contas/rotas.ts`) e fazer `src/contas/rotas.ts` usá-la, sem mudar o comportamento do cadastro (research.md §4)
- [ ] T007 [P] Criar `src/parceiros/ids.ts` (`idDoEvento`, `idDoIngresso`, `lerIdDoEventoDaApi`, `lerIdDoIngresso`) conforme data-model.md, Ids
- [ ] T008 [P] Em `src/eventos/datas.ts`, acrescentar `paraIsoComFuso(instante)` usando `DESLOCAMENTO_DO_FUSO` e o mesmo deslocamento das outras funções (research.md §7)
- [ ] T009 Criar `src/parceiros/corpo.ts` com `lerPedidoDeCompra(contentType, texto)` pura, usando `emailValido` e `^\d{16}$` (data-model.md, Regras de validação do corpo da compra)
- [ ] T010 [P] Criar `src/parceiros/chave.ts` (`chaveValida(pool, chave)`: `select 1 from chaves_parceiro where chave = $1`; falso para ausente ou vazia sem consultar o banco) e `src/parceiros/formato.ts` (`eventoParaApi`, `compraParaApi`, `ingressoParaApi`, `erroDaApi(codigo)`), cada um montando só os campos de data-model.md, Projeções da API (`Evento à venda`, `Compra aceita`, `Ingresso`, `Erros`)
- [ ] T011 [P] Em `src/ingressos/repositorio.ts`, acrescentar `buscarIngressoPorId(pool, id)` → `{ id, codigo, eventoId, status, checkedIn } | null` (data-model.md, Ingresso; research.md §8)
- [ ] T012 Criar `src/parceiros/rotas.ts` com o plugin `rotasDeParceiros(app, { pool, fatorAtraso })`: gancho `onRequest` que responde `401` `erroDaApi("unauthorized")` quando `chaveValida` é falsa; `removeAllContentTypeParsers()` e `addContentTypeParser("*", { parseAs: "string" }, …)`; ainda sem rotas. Registrar em `src/app.ts` com `prefix: "/api/partner"` e o `fatorAtraso` de `criarApp` (research.md §1, §2, §3)
- [ ] T013 Criar `tests/ponta-a-ponta/apoio-api.ts`: `chamarApi(base, caminho, { metodo, chave, corpo, contentType })` com a chave da seed por padrão (`CHAVE_PARCEIRO_SEED.chave`) e opção de omitir o cabeçalho; `comprarPelaApi(base, eventoId, cartao, email?)`; `idNaApi(evento)`; `esperarStatusNaApi(base, ticketId, status, limiteMs)` por sondagem curta, sem espera fixa

**Checkpoint**: T002 a T005 passam; os gates passam com o plugin vazio registrado, e os testes da vitrine (`tests/ponta-a-ponta/compra-*.test.ts`) continuam verdes, provando que o leitor de corpo da API não alcança o formulário (research.md §3, segundo experimento).

## Fase 3: História 1 — Parceiro lista os eventos à venda (P1) 🎯 MVP

**Objetivo**: F04-AC1, X-F02-F04-1, X-F02-F04-2 (parte da listagem), R03 na listagem.

**Teste independente**: o da História 1 na spec.

### Testes

- [ ] T014 [P] [US1] `tests/ponta-a-ponta/api-eventos.test.ts`: evento publicado de lotação 2 e R$ 100,00 sem vendas aparece exatamente como `{ id: "evt_N", name, startsAt: "…-03:00", priceCents: 10000, availableSeats: 2 }`; rascunho ausente e, depois de publicado, presente com `priceCents` 10000; cancelado pela rota de gestão (`POST /organizador/eventos/:id/cancelar` com o organizador A) sai da listagem; preço editado para R$ 150,00 → `priceCents` 15000; evento publicado sem vaga continua com `availableSeats` 0; a ordem segue o início do evento (F04-AC1, X-F02-F04-1, X-F02-F04-2, R02, R03, R05)

### Implementação

- [ ] T015 [US1] Em `src/parceiros/rotas.ts`, `GET /events`: `listarAVenda` + `eventoParaApi` com `idDoEvento`, `paraIsoComFuso` e `vagasDisponiveis` (data-model.md, Evento à venda.id, .startsAt, .priceCents, .availableSeats)

## Fase 4: História 2 — Parceiro compra um ingresso (P1)

**Objetivo**: F04-AC2, F04-AC7, X-F03-F04-1, X-F03-F04-2, R03, R06, R07, SC-002.

**Teste independente**: o da História 2 na spec.

### Testes

- [ ] T016 [P] [US2] `tests/ponta-a-ponta/api-compra.test.ts`: compra válida → `202` com exatamente `{ ticketId: "tkt_N", code, status: "pending" }`, `code` no alfabeto do ingresso; no banco, o ingresso tem `canal = 'api'`, `conta_id` nulo, `email_comprador` igual ao `buyerEmail`, `checked_in` falso e `preco_pago` igual ao preço vigente (R$ 150,00 depois de mudar de R$ 100,00); compra com `0003` responde em menos de 2 s; evento sem vaga → `409` `{ error: "sold_out" }` sem ingresso novo; **X-F03-F04-1**: lotação 2, compra na vitrine com `0001` pelo participante da seed (apoio de `tests/ponta-a-ponta/apoio-compra.ts`), **esperar esse ingresso ficar `confirmed`** (fator 0,1, até 0,5 s) e só então comprar pela API com `0003` (pendente por mais de 3 s) → listagem com `availableSeats` 0, nova compra pela API → `409`, `GET /eventos/:id` com `Ingressos esgotados` (F04-AC2, F04-AC7, SC-002, R03, R05, R06, R07)
- [ ] T017 [P] [US2] `tests/ponta-a-ponta/api-concorrencia.test.ts`: duas rodadas, cada uma num evento novo de lotação 5: 30 `POST` simultâneos (`Promise.all`) com e-mails distintos e `0001` → exatamente 5 × `202` e 25 × `409`, 5 ingressos `canal = 'api'` no evento, `vagas_ocupadas` = 5, nenhum `500`; **rodada mista**: num evento novo de lotação 1, 5 compras pela API e 5 pela vitrine (participantes distintos, `POST /eventos/:id/comprar`) ao mesmo tempo → exatamente 1 ingresso no evento, as compras da API que perderam respondem `409` e as da vitrine `409` (X-F03-F04-2, X-F03-F04-1, R07; constitution, princípio IV)

### Implementação

- [ ] T018 [US2] Em `src/parceiros/rotas.ts`, `POST /events/:eventId/purchases`: `lerPedidoDeCompra(request.headers["content-type"], request.body)` → `422` se `null`; `lerIdDoEventoDaApi` → `404` `event_not_available` se `null`; `comprar(pool, { eventoId, canal: "api", contaId: null, email: buyerEmail, cartao: cardNumber }, { agora: new Date(), sortear: Math.random, fatorAtraso })`; tradução do resultado pela tabela de research.md §6; `202` com `compraParaApi` (data-model.md, Compra aceita.ticketId, .code, .status)

**Checkpoint**: prova por mutação do princípio IV: em `src/ingressos/compra.ts`, trocar o `UPDATE` condicional por "contar os ingressos `pending` + `confirmed` e depois inserir" faz o T017 reprovar (mais de 5 × `202`); restaurar o código e ver o T017 verde de novo.

## Fase 5: História 3 — Parceiro consulta um ingresso (P1)

**Objetivo**: F04-AC3, F04-AC8, F04-AC9, F04-AC10, X-F03-F04-3, consulta de ingresso da vitrine, e o que F05 e F06 precisam da consulta.

**Teste independente**: o da História 3 na spec.

### Testes

- [ ] T019 [P] [US3] `tests/ponta-a-ponta/api-consulta.test.ts`: ingresso comprado pela API → `200` com exatamente `{ ticketId, code, eventId: "evt_N", status: "pending", checkedIn: false }`; com `subirApp({ fatorAtraso: 1 })`, compra `0001` → `confirmed` em até 5 s desde a compra (F04-AC10); com fator 0,1, `0004` → `pending` logo depois e `declined` até 4,5 s (F04-AC9, tempos reais no contrato); **X-F03-F04-3**: lotação 1, `0002` → `declined` e listagem com `availableSeats` 1; ingresso comprado na vitrine → `200` com os mesmos cinco campos; `status` e `checked_in` alterados direto no banco (`cancelled`, `refunded`, `checked_in = true`) aparecem na consulta seguinte; `tkt_999999999`, `tkt_abc`, `51` → `404` `{ error: "ticket_not_found" }` (F04-AC3, F04-AC8, F04-AC9, F04-AC10, R05, R08)

### Implementação

- [ ] T020 [US3] Em `src/parceiros/rotas.ts`, `GET /tickets/:ticketId`: `lerIdDoIngresso` → `404` `ticket_not_found` se `null`; `buscarIngressoPorId` → `404` se não existe; `200` com `ingressoParaApi` (data-model.md, Ingresso.ticketId, .code, .eventId, .status, .checkedIn)

## Fase 6: História 4 — Erros previsíveis, na ordem do contrato (P1)

**Objetivo**: F04-AC4, F04-AC5, F04-AC6, X-F01-F04-1, X-F02-F04-2 (parte da compra), a ordem `401` → `422` → `404` → `409` e os Esclarecimentos (corpo ilegível, e-mail).

**Teste independente**: o da História 4 na spec.

### Testes

- [ ] T021 [P] [US4] `tests/ponta-a-ponta/api-chave.test.ts`: as três rotas, sem o cabeçalho, com ele vazio e com `errada` → `401` `{ error: "unauthorized" }`; com a chave da seed, nenhuma `401`; `POST` sem chave com JSON quebrado → `401` (chave antes do corpo); a chave documentada no README (lida de `README.md`, linha "Chave de parceiro") é igual a `CHAVE_PARCEIRO_SEED.chave` (F04-AC4, X-F01-F04-1)
- [ ] T022 [P] [US4] `tests/ponta-a-ponta/api-erros.test.ts`: num evento publicado com vaga, `"cardNumber":"123"`, e-mail mal formado, sem `buyerEmail`, `Content-Type: text/plain` com JSON válido, formulário `application/x-www-form-urlencoded` com os dois campos, sem `Content-Type`, `{x` e corpo vazio → `422` `{ error: "invalid_request" }`, sem ingresso e sem mudar vagas; corpo inválido para `evt_999999999` → `422`; corpo válido para `evt_999999999`, para um rascunho, para `evt_abc` e para `evt_99999999999999999999` → `404` `{ error: "event_not_available" }` (nunca `500`); evento cancelado pela rota de gestão → `404`; nenhuma resposta da API sai com `400` ou `415` (F04-AC5, F04-AC6, X-F02-F04-2, R02, R11)

### Implementação

- [ ] T023 [US4] Ajustar `src/parceiros/rotas.ts`, `src/parceiros/corpo.ts` ou `src/parceiros/chave.ts` só no que T021 e T022 reprovarem; a ordem deve sair do desenho (chave no `onRequest`, corpo antes do id na rota). Se nada reprovar, registrar no PR que a fase não exigiu mudança
- [ ] T024 [US4] Prova por mutação de T021 e T022 (os testes podem passar de primeira, porque a ordem vem da Fundação; constitution, princípio IV): (a) conferir a chave dentro da rota de compra, depois de `lerPedidoDeCompra` → T021 reprova em "sem chave com JSON quebrado" (sai `422`, não `401`); (b) tirar `removeAllContentTypeParsers()` e o leitor `*` → T022 reprova no formulário (compra aceita) e nos casos de `400`/`415`; (c) validar o id do evento antes do corpo → T022 reprova em "corpo inválido para `evt_999999999`" (sai `404`, não `422`). Restaurar o código depois de cada mutação, ver os testes verdes de novo e registrar no PR

## Fase 7: Acabamento

- [ ] T025 [P] `AGENTS.md`: no mapa, `parceiros/` na lista de módulos de `src/` e uma linha para a API de parceiros (`src/parceiros/rotas.ts`, prefixo `/api/partner`, contrato em `specs/004-api-parceiros/contracts/api-parceiros.md`)
- [ ] T026 [P] `docs/estado.json`: F04 `em_implementacao`, `pasta` `specs/004-api-parceiros`
- [ ] T027 Rodar o roteiro de [quickstart.md](quickstart.md) com `npm run subir` (porta 3000, tempos reais), inclusive `0004` `declined` passados 45 s e as duas rodadas de 30 compras com `xargs`, e registrar as saídas no PR
- [ ] T028 `npm run gates` verde; marcar as tarefas concluídas neste arquivo

## Dependências e ordem

- **Fase 1 → Fase 2 → Fases 3 a 6 → Fase 7.**
- Fases 3 a 6 dependem só da Fundação; entre si, só compartilham `src/parceiros/rotas.ts` (cada uma acrescenta a sua rota). Em sequência: US1 → US2 → US3 → US4, porque US2 usa a listagem para achar o id e US3 usa a compra.
- Dentro de cada fase: testes (reprovam) → implementação → testes (passam).
- T006 antes de T009 (`corpo.ts` usa `emailValido`); T007 e T010 antes de T012; T012 antes de T015, T018 e T020.

## Paralelismo

- Fundação: T002, T003, T004 e T005 juntas; depois T006, T007, T008, T010 e T011 juntas; T009 depois de T006.
- História 2: T016 e T017 juntas.
- História 4: T021 e T022 juntas.
- Acabamento: T025 e T026 juntas.

## Estratégia

- **MVP**: Fases 1 a 3 (chave + listagem). Com ela, o parceiro já descobre os eventos à venda e o `401` funciona.
- **Incremento**: compra (Fase 4, com a prova de R07), consulta (Fase 5), ordem dos erros (Fase 6). Cada fase termina com os gates verdes.
- O contrato de avaliação (`contrato.md`) é executado contra o produto subido por `npm run subir`, com os tempos reais do gateway.
