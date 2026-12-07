# Tarefas: Painel do evento

**Entrada**: artefatos de `/specs/007-painel-evento/`

**Pré-requisitos**: plan.md, spec.md, research.md, data-model.md, contracts/paginas.md

**Testes**: obrigatórios (constitution, princípio IV). Em cada fase, os testes vêm antes da implementação e falham antes dela pelo motivo certo. Os testes de ponta a ponta sobem a aplicação com `subirApp()` (fator 0,1 no gateway, laços do gateway e da propagação ligados) e leem os números pelos rótulos exatos de R12. A F07 só lê: nenhuma tarefa escreve em `eventos` ou `ingressos` fora dos testes.

## Formato: `[ID] [P?] [História] Descrição`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência)
- **[US1]…[US5]**: história da spec

## Fase 1: Setup

- [ ] T001 Conferir a base: `npm run gates` passa na branch recém-criada a partir da `main`; nenhuma dependência nova nem migração (plan.md, Contexto técnico)

## Fase 2: Fundação (bloqueia todas as histórias)

### Testes

- [ ] T002 [P] `tests/unidade/painel.test.ts`: `montarPainel(contagens)` com `status`, `lotacao`, `confirmados`, `pendentes`, `checkins`, `receita` (centavos) e `estornados` → os seis valores para exibir: Vagas disponíveis = lotação − pendentes − confirmados, e 0 em evento `cancelado`; Receita formatada (`35000` → `R$ 350,00`, `150000` → `R$ 1.500,00`, `5050` → `R$ 50,50`, `0` → `R$ 0,00`) (data-model.md, Painel; research.md §2, §3)
- [ ] T003 [P] `tests/integracao/painel.test.ts` (Postgres real, com `bancoComSeed`, `eventoPublicado` e `ingressoNoBanco` de `tests/integracao/apoio-ingressos.ts`): `calcularPainel(pool, eventoId)` num evento com ingressos em cada status conta cada um no seu número (data-model.md, Painel: Confirmados inclui `confirmed` com `checked_in`; Pendentes só `pending`; Check-ins só `confirmed` com `checked_in`; Estornados só `refunded`; `declined` e `cancelled` em nenhum); um `refunded` com `checked_in` fica fora de Check-ins; receita com ingressos de preços diferentes (`preco_pago` 10000, 10000 e 15000 → 35000) só dos `confirmed` (data-model.md, `ingressos.preco_pago`); evento sem ingressos → zeros e Vagas = lotação; evento `cancelado` (data-model.md, `eventos.status`) → Vagas 0, num evento com ingressos só `refunded` e `cancelled` (sem válidos, para o laço da propagação, que roda nos testes de ponta a ponta no mesmo banco, não mudar os números no meio do teste); pendentes + confirmados igual a `eventos.vagas_ocupadas` (data-model.md, Regras: invariante); evento inexistente → `null` (research.md §1)

### Implementação

- [ ] T004 Criar `src/painel/painel.ts`: `calcularPainel(pool, eventoId)` com a consulta única de research.md §1 (lê `eventos.status`, `eventos.lotacao`, `ingressos.status`, `ingressos.checked_in` e `ingressos.preco_pago`, conforme data-model.md, Campos lidos) e `montarPainel` com `vagasDisponiveis` (`src/ingressos/vagas.ts`) e `formatarPreco` (`src/eventos/formato.ts`) (research.md §1 a §3)

**Checkpoint**: T002 e T003 passam. Provas por mutação: incluir `refunded` no filtro da receita reprova T003; tirar `i.status = 'confirmed'` do filtro de Check-ins reprova o caso do estornado com check-in; restaurar.

## Fase 3: História 1 — Os seis números na página de gestão (P1) 🎯 MVP

**Objetivo**: F07-AC1, F07-AC2, F07-AC3, X-F02-F07-1 (bloco na página), X-F03-F07-1.

**Teste independente**: o da História 1 na spec.

### Testes

- [ ] T005 [P] [US1] `tests/ponta-a-ponta/apoio-painel.ts`: `lerPainel(base, cookie, eventoId)` → `{ status, numeros }`, com os seis números lidos pelos rótulos exatos (`grep` de `Rótulo</dt><dd>valor`, contracts/paginas.md); `numeros` vazio quando o bloco não aparece
- [ ] T006 [US1] `tests/ponta-a-ponta/painel-pagina.test.ts`: a página de gestão de um rascunho, de um publicado e de um cancelado mostra o título `Painel` e os seis rótulos (rascunho: zeros, Vagas = lotação, `R$ 0,00`); compras na vitrine com `0001` (esperar `confirmado`), `0002` (esperar `recusado`) e `0003` (pendente): Confirmados, Pendentes, Vagas disponíveis e Receita batem com a contagem dos ingressos do evento por status, lida no banco; o recusado não ocupa vaga; recarregar depois que o pendente é confirmado atualiza os números (F07-AC1, F07-AC2, F07-AC3, X-F02-F07-1, X-F03-F07-1; contracts/paginas.md)

### Implementação

- [ ] T007 [US1] Em `src/eventos/rotas-organizador.ts`, `gestao(...)` calcula o painel com `calcularPainel` e o entrega à view em toda renderização da página de gestão (abrir, `409`, resposta do check-in); em `views/organizador/evento.eta`, o bloco `<h2>Painel</h2>` com `<dl class="painel">` e os seis pares `<dt>…</dt><dd>…</dd>`, um por linha, em qualquer status (research.md §4, §5; contracts/paginas.md)

## Fase 4: História 2 — Receita com o preço vigente (P1)

**Objetivo**: F07-AC4, X-F04-F07-2.

### Testes

- [ ] T008 [US2] Em `tests/ponta-a-ponta/painel-pagina.test.ts`: evento de R$ 100,00 e lotação 2, duas compras `0001` confirmadas, edição para R$ 150,00 e lotação 3, terceira compra `0001` confirmada → Confirmados 3, Pendentes 0, Check-ins 0, Vagas disponíveis 0, Receita `R$ 350,00`, Estornados 0 (F07-AC4); evento de R$ 100,00 com um confirmado da vitrine e um da API, preço para R$ 150,00, terceiro confirmado pela API → Confirmados 3 e Receita `R$ 350,00` (X-F04-F07-2)

### Implementação

- [ ] T009 [US2] Ajustar só o que T008 reprovar (a receita vem do `preco_pago` gravado na compra pela F03); se nada reprovar, registrar no PR

## Fase 5: História 3 — Vendas da API nos mesmos números (P1)

**Objetivo**: X-F04-F07-1.

### Testes

- [ ] T010 [US3] `tests/ponta-a-ponta/painel-concorrencia.test.ts`: evento de lotação 5, 30 compras simultâneas pela API com `0001` → exatamente 5 respostas `202`; em até 10 s o painel mostra Confirmados 5 e Vagas disponíveis 0 (X-F04-F07-1, SC-004)

### Implementação

- [ ] T011 [US3] Ajustar só o que T010 reprovar (a lotação é garantida pela compra da F03); se nada reprovar, registrar no PR

## Fase 6: História 4 — Check-ins e cancelamento no painel (P1)

**Objetivo**: X-F05-F07-1, X-F06-F07-1.

### Testes

- [ ] T012 [US4] Em `tests/ponta-a-ponta/painel-pagina.test.ts`: check-in de um confirmado pela página (`Entrada liberada`) → Check-ins 1 e Confirmados igual a antes; a própria resposta do check-in já traz o painel com Check-ins 1 (X-F05-F07-1). `tests/ponta-a-ponta/painel-cancelamento.test.ts`: evento com um confirmado (`0001`) e um pendente (`0003`); cancelar pela rota de gestão; logo depois, Vagas disponíveis 0; depois da propagação (sondagem curta até 10 s), Confirmados 0, Pendentes 0, Check-ins 0, Vagas disponíveis 0, Receita `R$ 0,00`, Estornados 1 (X-F06-F07-1). Prova por mutação: incluir `refunded` na receita reprova este teste; restaurar

### Implementação

- [ ] T013 [US4] Ajustar só o que T012 reprovar; se nada reprovar, registrar no PR

## Fase 7: História 5 — Só o dono (P1)

**Objetivo**: F07-AC5, X-F02-F07-1 (organizador B), R13.

### Testes

- [ ] T014 [US5] `tests/ponta-a-ponta/painel-acesso.test.ts`: `GET /organizador/eventos/:id` de um evento do organizador A com ingressos confirmados: como B → `404` e nenhum dos seis rótulos nem o título `Painel`; como participante → `403`; como visitante → `303` `/entrar`; nenhuma dessas respostas tem números do painel (F07-AC5, X-F02-F07-1, R13)

### Implementação

- [ ] T015 [US5] Ajustar só o que T014 reprovar; se nada reprovar, registrar no PR

## Fase 8: Acabamento

- [ ] T016 [P] `AGENTS.md`: `painel/` na lista de módulos de `src/`
- [ ] T017 [P] `docs/estado.json`: a linha da F07, `em_implementacao`
- [ ] T018 Rodar o roteiro de [quickstart.md](quickstart.md) com `npm run subir` e registrar as saídas no PR
- [ ] T019 `npm run gates` verde; marcar as tarefas concluídas neste arquivo

## Dependências e ordem

- **Fase 1 → Fase 2 → Fases 3 a 7 → Fase 8.**
- A Fase 3 liga o painel à página; as Fases 4 a 7 acrescentam testes e ajustes, em sequência quando dividem o arquivo `painel-pagina.test.ts`.
- T004 antes de T007; T005 antes de T006.

## Paralelismo

- Fundação: T002 e T003 juntas.
- Fases 5 e 7 (arquivos de teste próprios) podem andar junto da Fase 4.
- Acabamento: T016 e T017 juntas.

## Estratégia

- **MVP**: Fases 1 a 3 (os seis números na página de gestão).
- **Incremento**: receita, pico da API, check-in e cancelamento, acesso; cada fase com os gates verdes.
- O contrato de avaliação (`contrato.md`) roda contra o produto subido por `npm run subir`.
