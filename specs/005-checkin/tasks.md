# Tarefas: Check-in

**Entrada**: artefatos de `/specs/005-checkin/`

**Pré-requisitos**: plan.md, spec.md, research.md, data-model.md, contracts/paginas.md

**Testes**: obrigatórios (constitution, princípio IV). Em cada fase, os testes vêm antes da implementação e falham antes dela pelo motivo certo. Os testes de ponta a ponta sobem a aplicação com `subirApp()` (fator 0,1 no gateway) e conferem as mensagens literais de R10. Esta feature roda ao mesmo tempo que a F06: não mexer em `src/servidor.ts`, `subirApp`, `src/cancelamento/` nem em `src/ingressos/` (spec, "Fronteira com a F06").

## Formato: `[ID] [P?] [História] Descrição`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência)
- **[US1]…[US5]**: história da spec

## Fase 1: Setup

- [X] T001 Conferir a base: `npm run gates` passa na branch recém-criada a partir da `main`; nenhuma dependência nova nem migração (plan.md, Contexto técnico)

## Fase 2: Fundação (bloqueia todas as histórias)

### Testes

- [X] T002 [P] `tests/unidade/checkin-codigo.test.ts`: `normalizarCodigo` tira espaços das pontas e passa para maiúsculas (`" tc97rnpg "` → `"TC97RNPG"`, `""` → `""`); `mensagemDoCheckin` devolve o texto exato de cada resultado (data-model.md, Resultado do check-in)
- [X] T003 [P] Em `tests/unidade/acoes-evento.test.ts`, o caso `checkin`: permitido em `publicado` e `cancelado`, não em `rascunho` (research.md §4)
- [X] T004 [P] `tests/integracao/checkin.test.ts` (Postgres real, com `bancoComSeed` de `tests/integracao/apoio-ingressos.ts`): `fazerCheckin` em cada caso de R10, na ordem (data-model.md, Resultado do check-in: `invalido`, `evento_cancelado`, `nao_confirmado`, `ja_utilizado`, `liberado`): código inexistente, vazio e de outro evento → `invalido`; evento cancelado com ingresso confirmado → `evento_cancelado`; evento cancelado e código de outro evento → `invalido`; pendente, recusado, cancelado e estornado → `nao_confirmado`; confirmado → `liberado` e depois `ja_utilizado`; código em minúsculas com espaços → achado. Só `liberado` muda `ingressos.checked_in` (data-model.md, Ingresso.checked_in); nenhum caso muda `ingressos.status` (data-model.md, Ingresso.status). **Simultaneidade**: para 10 ingressos confirmados, dois `fazerCheckin` simultâneos do mesmo código → exatamente um `liberado` e um `ja_utilizado`. **Check-in × cancelamento, determinístico**: um cliente abre uma transação com `update eventos set status = 'cancelado', cancelado_em = now()` sem commit; `fazerCheckin` de um confirmado desse evento fica esperando (não resolve em 300 ms); depois do commit, devolve `evento_cancelado` e `checked_in` continua falso. Com `rollback` no lugar do commit, devolve `liberado` (research.md §2; X-F05-F07-1)

### Implementação

- [X] T005 [P] Criar `src/checkin/mensagens.ts` (`ResultadoDoCheckin`, `mensagemDoCheckin`) com os textos de data-model.md, Resultado do check-in
- [X] T006 Criar `src/checkin/checkin.ts`: `normalizarCodigo` e `fazerCheckin(pool, eventoId, codigo)` com `emTransacao`: `for share` no evento, busca por `evento_id` e código, decisão na ordem de R10 e o `update` condicional de `checked_in` (research.md §2, §3; data-model.md, Ingresso.checked_in)
- [X] T007 Em `src/eventos/acoes.ts`, `checkin: ["publicado", "cancelado"]` em `STATUS_QUE_PERMITEM` (research.md §4)

**Checkpoint**: T002 a T004 passam. Provas por mutação: tirar `and not checked_in` do `update` reprova a simultaneidade de T004; tirar o `for share` do evento reprova o caso determinístico de check-in × cancelamento (sai `liberado`); restaurar.

## Fase 3: História 1 — Liberar a entrada (P1) 🎯 MVP

**Objetivo**: F05-AC1, X-F02-F05-1 (campo), X-F03-F05-1 e X-F04-F05-1 (entrada liberada).

**Teste independente**: o da História 1 na spec.

### Testes

- [X] T008 [P] [US1] `tests/ponta-a-ponta/apoio-checkin.ts`: `fazerCheckinPelaPagina(base, cookie, eventoId, codigo)` → `{ status, mensagem, campoVazio }` lendo a mensagem do `<p class="checkin">` e o valor do campo `codigo`
- [X] T009 [US1] `tests/ponta-a-ponta/checkin-pagina.test.ts`: a página de gestão de um publicado tem "Código do ingresso" e "Fazer check-in"; a de um rascunho não tem; ingresso confirmado da vitrine (compra `0001`, esperar `confirmado`) → `Entrada liberada`, `200`, campo vazio, o status no banco continua `confirmed`; ingresso confirmado da API (`0001`, esperar `confirmed` pela consulta) com o código em minúsculas e espaços → `Entrada liberada`, e a consulta da API mostra `checkedIn` `true` (F05-AC1, X-F02-F05-1, X-F03-F05-1, X-F04-F05-1; contracts/paginas.md)

### Implementação

- [X] T010 [US1] Em `src/eventos/rotas-organizador.ts`, `POST /eventos/:id/checkin`: `eventoDoPedido` (404 se não é da conta), `permite(status, "checkin")` (409 com a página se rascunho), `fazerCheckin` e `200` com `gestao(...)` recebendo a mensagem; em `views/organizador/evento.eta`, o formulário quando `acoes.checkin`, com o campo `codigo` vazio e a mensagem em `<p class="checkin" role="status">` logo abaixo (research.md §4, §5; contracts/paginas.md)

## Fase 4: História 2 — O mesmo código não entra duas vezes (P1)

**Objetivo**: F05-AC2, FR-004.

### Testes

- [X] T011 [US2] Em `tests/ponta-a-ponta/checkin-pagina.test.ts`: o mesmo código de novo → `Ingresso já utilizado`; dois envios simultâneos pela página de um confirmado novo → um `Entrada liberada` e um `Ingresso já utilizado` (F05-AC2)

### Implementação

- [X] T012 [US2] Ajustar só o que T011 reprovar (a garantia vem do `update` condicional da Fundação); se nada reprovar, registrar no PR

## Fase 5: História 3 — Mensagem certa para quem não entra (P1)

**Objetivo**: F05-AC3, F05-AC4, F05-AC5, X-F02-F05-1 (outro evento), X-F03-F05-1 e X-F04-F05-1 (não confirmado).

### Testes

- [X] T013 [US3] Em `tests/ponta-a-ponta/checkin-pagina.test.ts`: pendente da vitrine (`0003`) e pendente da API (`0004`) → `Ingresso não confirmado`; recusado (`0002`, esperar `recusado`) → `Ingresso não confirmado`; `ZZZZZZZZ` → `Ingresso inválido para este evento`; código de um ingresso de outro evento do mesmo organizador e de um evento do organizador B → `Ingresso inválido para este evento`, e a página não contém o nome do outro evento; nenhum desses muda `checked_in` nem `status` (F05-AC3, F05-AC4, F05-AC5)

### Implementação

- [X] T014 [US3] Ajustar só o que T013 reprovar; se nada reprovar, registrar no PR

## Fase 6: História 4 — Evento cancelado (P1)

**Objetivo**: F05-AC6, F05-AC7, X-F02-F05-2.

### Testes

- [X] T015 [US4] `tests/ponta-a-ponta/checkin-cancelado.test.ts`: com um confirmado, cancelar o evento pela rota de gestão e, logo em seguida, fazer o check-in dele → `Evento cancelado` (antes de qualquer propagação: o status do ingresso no banco ainda é `confirmed`); a página do evento cancelado ainda tem o campo; código de outro evento → `Ingresso inválido para este evento`; um ingresso com `checked_in` verdadeiro antes do cancelamento → `Evento cancelado` (F05-AC6, F05-AC7, X-F02-F05-2)

### Implementação

- [X] T016 [US4] Ajustar só o que T015 reprovar; se nada reprovar, registrar no PR. Prova por mutação: verificar "evento cancelado" antes de "ingresso inexistente" reprova o caso F05-AC7; restaurar

## Fase 7: História 5 — Só o dono (P1)

**Objetivo**: R13 no check-in.

### Testes

- [X] T017 [US5] `tests/ponta-a-ponta/checkin-acesso.test.ts`: `POST /organizador/eventos/:id/checkin` do evento do organizador A como organizador B → `404` "Página não encontrada"; como participante → `403`; como visitante → `303` `/entrar`; num rascunho do próprio organizador → `409`; em todos, o `checked_in` de um ingresso confirmado do evento continua falso (R13; contracts/paginas.md)

### Implementação

- [X] T018 [US5] Ajustar só o que T017 reprovar; se nada reprovar, registrar no PR

## Fase 8: Acabamento

- [X] T019 [P] `AGENTS.md`: `checkin/` na lista de módulos de `src/` (só a linha da F05)
- [X] T020 [P] `docs/estado.json`: só a linha da F05, `em_implementacao`
- [X] T021 Rodar o roteiro de [quickstart.md](quickstart.md) com `npm run subir` e registrar as saídas no PR
- [X] T022 `npm run gates` verde; marcar as tarefas concluídas neste arquivo

## Dependências e ordem

- **Fase 1 → Fase 2 → Fases 3 a 7 → Fase 8.**
- A Fase 3 cria a rota e a view; as Fases 4 a 7 só acrescentam testes e ajustes, em sequência (mesmos arquivos de teste).
- T005 antes de T006; T006 e T007 antes de T010.

## Paralelismo

- Fundação: T002, T003 e T004 juntas; depois T005 e T007.
- Acabamento: T019 e T020 juntas.

## Estratégia

- **MVP**: Fases 1 a 3 (o check-in libera a entrada de um confirmado).
- **Incremento**: as outras mensagens e as barreiras, cada fase com os gates verdes.
- O contrato de avaliação (`contrato.md`) roda contra o produto subido por `npm run subir`.
