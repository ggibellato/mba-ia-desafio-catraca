# Tarefas: Estorno e cancelamento de ingressos

**Entrada**: artefatos de `/specs/006-estorno-cancelamento/`

**Pré-requisitos**: plan.md, spec.md, research.md, data-model.md, contracts/efeitos.md

**Testes**: obrigatórios (constitution, princípio IV). Em cada fase, os testes vêm antes da implementação e falham antes dela pelo motivo certo. Os testes de ponta a ponta sobem a aplicação com `subirApp()` (fator 0,1 no gateway; propagação a cada 200 ms depois da T010). Esta feature roda ao mesmo tempo que a F05: não mexer em `src/checkin/`, `src/eventos/acoes.ts`, `src/eventos/rotas-organizador.ts` nem `views/` (spec, "Fronteira com a F05").

## Formato: `[ID] [P?] [História] Descrição`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência)
- **[US1]…[US4]**: história da spec

## Fase 1: Setup

- [X] T001 Conferir a base: `npm run gates` passa na branch recém-criada a partir da `main`; nenhuma dependência nova nem migração (plan.md, Contexto técnico)

## Fase 2: Fundação (bloqueia todas as histórias)

### Testes

- [X] T002 [P] `tests/integracao/laco-periodico.test.ts`: `iniciarLacoPeriodico(volta, { intervaloMs })` roda a primeira volta na hora; não começa uma volta antes de a anterior terminar; `parar()` espera a volta em andamento e não agenda outra; uma volta que lança erro chama `aoFalhar` e o laço continua (research.md §3)
- [X] T003 [P] `tests/integracao/propagacao.test.ts` (Postgres real, `bancoComSeed` de `tests/integracao/apoio-ingressos.ts`): num evento cancelado com ingressos `confirmed`, `pending`, `declined` e um `confirmed` com `checked_in` verdadeiro, `propagarCancelamento` leva os confirmados a `refunded` e os pendentes a `cancelled`, mantém `declined` e `checked_in` (data-model.md, Ingresso.status, Ingresso.checked_in) e deixa `vagas_ocupadas` em zero, igual a pendentes + confirmados (data-model.md, Evento.vagas_ocupadas); rodar de novo não muda nada; evento publicado não é tocado; **300 ingressos** mudam numa volta em menos de 10 s; **dois `propagarCancelamento` simultâneos** do mesmo evento → cada ingresso muda uma vez e `vagas_ocupadas` termina zero (não negativo); **resposta tardia**: depois da propagação, `aplicarRespostasVencidas` com o `gateway_responde_em` do ex-pendente vencido não muda nada; **reinício**: com dois eventos cancelados e ingressos ainda `pending`/`confirmed` no banco, `iniciarLacoDaPropagacao` os conclui na primeira volta (research.md §1, §2, §3; X-F06-F07-1)

### Implementação

- [X] T004 [P] Criar `src/banco/laco-periodico.ts` (`iniciarLacoPeriodico`) com o mecanismo hoje dentro de `iniciarLacoDoGateway` (research.md §3)
- [X] T005 Em `src/ingressos/laco-gateway.ts`, `iniciarLacoDoGateway` passa a usar `iniciarLacoPeriodico`, com a mesma assinatura e o mesmo comportamento; `tests/integracao/laco-gateway.test.ts` continua verde sem mudança (regressão)
- [X] T006 Criar `src/cancelamento/propagacao.ts`: `propagarCancelamento(pool, eventoId)` (transação: `for update` no evento cancelado, um `UPDATE` condicional dos ingressos, `vagas_ocupadas - n`) e `propagarCancelamentosPendentes(pool, aoFalhar)` (a consulta de data-model.md, "Propagação pendente"; uma falha num evento não para os outros) (research.md §2; data-model.md, Ingresso.status, Evento.vagas_ocupadas)
- [X] T007 Criar `src/cancelamento/laco-propagacao.ts`: `iniciarLacoDaPropagacao(pool, { intervaloMs = 1000, aoFalhar })` com `iniciarLacoPeriodico` (research.md §3)

**Checkpoint**: T002 e T003 passam; a suíte inteira continua verde. Provas por mutação: sem o `- n` nas vagas, o caso do invariante reprova; sem o `status in ('pending','confirmed')`, o caso do recusado reprova; restaurar.

## Fase 3: História 1 — O cancelamento estorna e cancela (P1) 🎯 MVP

**Objetivo**: F06-AC1, X-F02-F06-1, X-F03-F06-1 (estado final), X-F04-F06-1 (estado final).

### Testes

- [X] T008 [P] [US1] `tests/ponta-a-ponta/apoio-cancelamento.ts`: `statusDoEvento(pool, eventoId)` → contagem por status; `esperarSemValidos(pool, eventoId, limiteMs)` por sondagem curta, sem espera fixa
- [X] T009 [US1] `tests/ponta-a-ponta/cancelamento-vitrine.test.ts`: participante compra `0001` (esperar `confirmado`) e `0003` (pendente); o organizador cancela pela rota de gestão (`POST /organizador/eventos/:id/cancelar`); em até 10 s, "Meus ingressos" mostra `estornado` e `cancelado`, e o evento tem zero `pending`/`confirmed` e `vagas_ocupadas` zero (F06-AC1, X-F02-F06-1, X-F03-F06-1); `tests/ponta-a-ponta/cancelamento-api.test.ts`: T5 (`0003`) e T6 (`0001`, esperar `confirmed` pela consulta) pela API; cancelar; em até 10 s, a consulta mostra T6 `refunded` e T5 `cancelled` (X-F04-F06-1)

### Implementação

- [X] T010 [US1] Ligar o laço: `src/servidor.ts` inicia `iniciarLacoDaPropagacao` depois de migrar e da seed (com `aoFalhar` no log) e o para antes de fechar o pool no `SIGTERM`/`SIGINT`; `subirApp` (`tests/ponta-a-ponta/apoio-http.ts`) o inicia com `intervaloMs` 200 e o para em `fechar` (research.md §4)

## Fase 4: História 2 — A resposta tardia não desfaz (P1)

**Objetivo**: F06-AC2, X-F03-F06-1 e X-F04-F06-1 (depois do gateway), X-F04-F06-2.

### Testes

- [ ] T011 [US2] Em `cancelamento-vitrine.test.ts` e `cancelamento-api.test.ts`: depois do tempo do gateway (fator 0,1: esperar 4,5 s desde a compra `0003`), o pendente continua `cancelado`/`cancelled` e o estornado continua `estornado`/`refunded` (F06-AC2, X-F03-F06-1, X-F04-F06-1); compra pela API com `0001` e cancelamento logo em seguida, numa `subirApp({ fatorAtraso: 1 })` (tempos reais: o gateway responde em 2 a 4,5 s, janela folgada para cancelar antes; com o fator 0,1 seria uma corrida de 0,2 s); o teste confere que o ingresso ainda estava `pending` ao cancelar → `cancelled` em até 10 s e ainda `cancelled` 5 s depois da compra (X-F04-F06-2)

### Implementação

- [ ] T012 [US2] Ajustar só o que T011 reprovar (a garantia vem da ordem de travas e do laço do gateway da F03); se nada reprovar, registrar no PR

## Fase 5: História 3 — Recusados e check-ins ficam como estavam (P1)

**Objetivo**: F06-AC3, FR-004.

### Testes

- [ ] T013 [US3] Em `cancelamento-vitrine.test.ts`: um recusado (`0002`, esperar `recusado`) continua `recusado` depois do cancelamento; um confirmado com `checked_in` verdadeiro (marcado direto no banco, porque o check-in é da F05) fica `refunded` e continua com `checked_in` verdadeiro na consulta da API (`checkedIn` `true`) (F06-AC3, FR-004)

### Implementação

- [ ] T014 [US3] Ajustar só o que T013 reprovar; se nada reprovar, registrar no PR

## Fase 6: História 4 — Retoma depois de reiniciar (P1)

**Objetivo**: FR-007, SC-004.

### Testes

- [ ] T015 [US4] Em `tests/ponta-a-ponta/cancelamento-api.test.ts`: com a aplicação parada (`fechar` de um `subirApp`), um evento cancelado direto no banco com ingressos `confirmed` e `pending`; um `subirApp` novo conclui a propagação em até 10 s (FR-007)

### Implementação

- [ ] T016 [US4] Ajustar só o que T015 reprovar (a garantia vem da primeira volta imediata e da propagação derivada do banco); se nada reprovar, registrar no PR. Prova por mutação: sem o laço em `subirApp`, T009 e T015 reprovam por tempo; restaurar

## Fase 7: Acabamento

- [ ] T017 [P] `AGENTS.md`: `cancelamento/` na lista de módulos de `src/` e uma linha para o laço da propagação (só as linhas da F06)
- [ ] T018 [P] `docs/estado.json`: só a linha da F06, `em_implementacao`
- [ ] T019 Rodar o roteiro de [quickstart.md](quickstart.md) com `npm run subir` e os tempos reais (45 s depois da compra `0003`) e registrar as saídas no PR
- [ ] T020 `npm run gates` verde; marcar as tarefas concluídas neste arquivo

## Dependências e ordem

- **Fase 1 → Fase 2 → Fase 3 → Fases 4 a 6 → Fase 7.**
- T004 antes de T005 e T007; T006 antes de T007; T007 antes de T010.
- As Fases 4 a 6 só acrescentam testes e ajustes; em sequência (mesmos arquivos de teste).

## Paralelismo

- Fundação: T002 e T003 juntas; depois T004 e T006.
- Acabamento: T017 e T018 juntas.

## Estratégia

- **MVP**: Fases 1 a 3 (o cancelamento estorna e cancela pela vitrine e pela API).
- **Incremento**: a resposta tardia, os recusados e check-ins, o reinício, cada fase com os gates verdes.
- O contrato de avaliação (`contrato.md`) roda contra o produto subido por `npm run subir`, com os tempos reais.
