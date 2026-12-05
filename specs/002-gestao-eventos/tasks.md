# Tarefas: Gestão de eventos

**Entrada**: artefatos de `/specs/002-gestao-eventos/`

**Pré-requisitos**: plan.md, spec.md, research.md, data-model.md, contracts/paginas.md

**Testes**: obrigatórios (constitution, princípio IV). Em cada história, os testes vêm antes da implementação e falham antes dela. Datas dos testes sempre relativas ao relógio do teste (research.md §11).

## Formato: `[ID] [P?] [História] Descrição`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência)
- **[US1]…[US5]**: história da spec

## Fase 1: Setup

- [ ] T001 Conferir a base da `main` em `package.json` e `compose.yaml`: `npm run subir` responde na 3000 e `npm run gates` passa (nenhuma dependência nova nesta feature; plan.md, Contexto técnico)

## Fase 2: Fundação (bloqueia todas as histórias)

### Testes

- [ ] T002 [P] `tests/unidade/formato.test.ts`: `100`, `100,5`, `100,00` e `100.00` viram centavos; mais de duas casas e texto são inválidos; 10000 centavos exibe exatamente `R$ 100,00` com espaço comum (sem U+00A0) e 123456 exibe `R$ 1.234,56` (research.md §6)
- [ ] T003 [P] `tests/unidade/datas.test.ts`: `AAAA-MM-DDTHH:MM` vira o instante com deslocamento `-03:00`; formato inválido é recusado; a exibição volta a `DD/MM/AAAA HH:MM`; "no futuro" compara com o relógio injetado (research.md §5)
- [ ] T004 [P] `tests/unidade/validacao-evento.test.ts`: cada mensagem de contracts/paginas.md, "Mensagens literais", para o campo certo, inclusive lotação `2.5` e `abc`; formulário válido devolve os dados prontos para gravar (data-model.md, Validação do formulário)
- [ ] T005 [P] `tests/integracao/eventos.test.ts`: a migração 002 recusa nome e local vazios, lotação 0, preço 0, status fora da lista e `cancelado` sem `cancelado_em` (data-model.md `Evento.nome`, `Evento.local`, `Evento.lotacao`, `Evento.preco_centavos`, `Evento.status`, `Evento.cancelado_em`); criar grava `rascunho`; publicar, editar e cancelar com dono errado ou status não permitido alteram zero linhas e não mudam o evento (data-model.md, Transições de status; research.md §3)

### Implementação

- [ ] T006 Criar `db/migracoes/002_eventos.sql` com a tabela `eventos`, os `check`s e os índices de data-model.md (`Evento.id`, `Evento.organizador_id`, `Evento.nome`, `Evento.inicio`, `Evento.local`, `Evento.lotacao`, `Evento.preco_centavos`, `Evento.status`, `Evento.cancelado_em`, `Evento.criado_em`), sem coluna de vagas (research.md §1)
- [ ] T007 [P] Criar `src/eventos/formato.ts`: ler reais → centavos e exibir `R$ 1.234,56` à mão, sem `Intl` (research.md §6)
- [ ] T008 [P] Criar `src/eventos/datas.ts`: constante do deslocamento `-03:00`, ler `datetime-local`, exibir `DD/MM/AAAA HH:MM`, conferir "no futuro" contra um relógio recebido (research.md §5)
- [ ] T009 Criar `src/eventos/validacao.ts`: formulário → dados ou erros por campo, com as mensagens literais de contracts/paginas.md (research.md §9; data-model.md, Validação do formulário)
- [ ] T010 Criar `src/eventos/repositorio.ts`: `criar`, `listarDoOrganizador`, `listarAVenda`, `buscarPorId`, `buscarDoOrganizador`, e `publicar`, `editar`, `cancelar` como `UPDATE` condicional por dono e status, devolvendo se mudou (data-model.md, Transições de status e Leituras; research.md §3)
- [ ] T011 Criar `tests/ponta-a-ponta/apoio-eventos.ts`: entrar como uma conta da seed, criar, publicar e cancelar evento por HTTP, e datas relativas (amanhã, ontem) no formato do formulário

**Checkpoint**: T002 a T005 passam nos gates.

## Fase 3: História 1 — Criar evento como rascunho (P1) 🎯 MVP

**Objetivo**: F02-AC1, F02-AC2, F02-AC3.

**Teste independente**: o da História 1 na spec.

### Testes

- [ ] T012 [P] [US1] `tests/ponta-a-ponta/eventos-criacao.test.ts`: o organizador A cria com lotação 2 e preço `100,00` → `303` para `/organizador/eventos/:id`, e "Meus eventos" mostra o evento com status `rascunho` e `R$ 100,00`; data de ontem → `422` com "A data de início precisa estar no futuro"; lotação 0 e preço 0 → `422` com a mensagem de cada campo; nome vazio → "Campo obrigatório"; em todos os `422`, os valores digitados voltam no formulário e nada é gravado (F02-AC1, F02-AC2, F02-AC3)

### Implementação

- [ ] T013 [US1] Criar `src/eventos/rotas-organizador.ts` dentro do plugin com prefixo `/organizador` (a barreira da F01 continua valendo): `GET /` ("Meus eventos"), `GET /eventos/novo` e `POST /eventos`; tirar `GET /organizador` de `src/paginas/rotas.ts` e manter lá o `404` de `/organizador/*` registrado depois das rotas de eventos (contracts/paginas.md)
- [ ] T014 [US1] Criar `views/organizador/evento-form.eta` (os cinco campos, erro ao lado de cada um, valores digitados preservados) e reescrever `views/organizador/inicio.eta` como "Meus eventos": tabela com nome, data, status e "Gerenciar", e o botão "Criar evento" (FR-016)
- [ ] T015 [US1] Trocar a marca "Seus eventos" por "Meus eventos" em `tests/ponta-a-ponta/area-organizador.test.ts` (research.md §10)

## Fase 4: História 2 — Publicar e ver na vitrine (P1)

**Objetivo**: F02-AC4.

**Teste independente**: o da História 2 na spec.

### Testes

- [ ] T016 [P] [US2] `tests/ponta-a-ponta/eventos-vitrine.test.ts`: rascunho fora de `GET /` para visitante; depois de "Publicar", aparece com nome, data e hora, local e `R$ 100,00`, com link para `/eventos/:id`; `GET /eventos/:id` publicado → `200` com os dados; rascunho e id inexistente → `404` "Página não encontrada"; vitrine sem eventos à venda → "Nenhum evento à venda no momento."; um segundo "Publicar" do mesmo evento → `409` e o evento não muda (F02-AC4, X-F02-F03-1, X-F02-F04-1)

### Implementação

- [ ] T017 [US2] `POST /organizador/eventos/:id/publicar` em `src/eventos/rotas-organizador.ts`: `303` para a página de gestão; status não permitido → `409` com a mensagem de ação indisponível (research.md §8)
- [ ] T018 [US2] Criar `src/eventos/rotas-vitrine.ts` com `GET /` (cartões, ordem de research.md §10) e `GET /eventos/:id`; tirar `GET /` de `src/paginas/rotas.ts`; registrar as rotas de eventos em `src/app.ts`
- [ ] T019 [US2] Reescrever `views/inicio.eta` como vitrine e criar `views/evento.eta` (página pública do evento)

## Fase 5: História 3 — Página de gestão e edição (P1)

**Objetivo**: F02-AC5, F02-AC6 (e F02-AC2 na edição).

**Teste independente**: o da História 3 na spec.

### Testes

- [ ] T020 [P] [US3] `tests/ponta-a-ponta/eventos-gestao.test.ts`: o endereço da página de gestão, aberto diretamente, mostra o mesmo evento; rascunho mostra "Publicar" e "Editar" sem "Cancelar evento"; publicado mostra "Editar" e "Cancelar evento" sem "Publicar"; editar o publicado de lotação 2 para 3 e preço `100,00` para `150,00` → `303`, e a gestão e a vitrine mostram os valores novos; edição com data de ontem → `422` e nada muda (F02-AC5, F02-AC6, F02-AC2, X-F02-F03-2)

### Implementação

- [ ] T021 [US3] `GET /organizador/eventos/:id` (gestão, ações conforme o status, FR-011), `GET /organizador/eventos/:id/editar` e `POST /organizador/eventos/:id/editar` em `src/eventos/rotas-organizador.ts`, com a validação de T009 (contracts/paginas.md)
- [ ] T022 [US3] Criar `views/organizador/evento.eta` (dados, status, ações e a mensagem de ação indisponível) e reaproveitar `views/organizador/evento-form.eta` na edição

## Fase 6: História 4 — Cada organizador vê só os próprios eventos (P1)

**Objetivo**: F02-AC7, F02-AC8, F02-AC10, R13, X-F01-F02-1.

**Teste independente**: o da História 4 na spec.

### Testes

- [ ] T023 [P] [US4] `tests/ponta-a-ponta/eventos-isolamento.test.ts`: o organizador A cria um evento; o B não o vê em "Meus eventos" e recebe `404` sem o nome do evento em `GET /organizador/eventos/:id`, `/editar` e `/cancelar`; os `POST` de publicar, editar e cancelar do B → `404`, e o evento continua idêntico no banco; o participante da seed recebe `403` "Acesso negado" e o visitante `303` para `/entrar` no mesmo endereço e em `/organizador/eventos/novo`; `POST /organizador/eventos` de visitante (ou de sessão expirada) → `303` para `/entrar` e nenhum evento gravado; id inexistente → `404` igual ao de outro organizador (F02-AC7, F02-AC8, F02-AC10, R13, X-F01-F02-1, X-F02-F05-1, X-F02-F07-1)

### Implementação

- [ ] T024 [US4] Em `src/eventos/rotas-organizador.ts`, toda rota com `:id` lê o evento só com `buscarDoOrganizador` e responde `404` "Página não encontrada" quando ele não volta; nas ações, `UPDATE` sem efeito vira `404` ou `409` conforme o evento seja ou não do organizador (data-model.md, Transições de status; research.md §4)

## Fase 7: História 5 — Cancelar evento publicado (P1)

**Objetivo**: F02-AC9, R11.

**Teste independente**: o da História 5 na spec.

### Testes

- [ ] T025 [P] [US5] `tests/ponta-a-ponta/eventos-cancelamento.test.ts`: `GET .../cancelar` de um publicado mostra o texto de irreversibilidade e não muda nada; `POST .../cancelar` → `303`, o evento fica `cancelado` com `cancelado_em` preenchido, sai de `GET /`, e a gestão mostra "Evento cancelado" sem nenhuma ação; `GET /eventos/:id` do cancelado → `200` com os dados e "Evento cancelado", sem área de compra; publicar, editar e cancelar de novo por `POST`, e o `GET .../editar` → `409` e nada muda; cancelar um rascunho → `409` e nada muda (F02-AC9, R11, X-F02-F03-3, X-F02-F04-2, X-F02-F05-2, X-F02-F06-1)

### Implementação

- [ ] T026 [US5] `GET` e `POST /organizador/eventos/:id/cancelar` em `src/eventos/rotas-organizador.ts` (data-model.md `Evento.status`, `Evento.cancelado_em`; research.md §7)
- [ ] T027 [US5] Criar `views/organizador/cancelar.eta` (o texto de contracts/paginas.md e o botão "Confirmar cancelamento") e acrescentar o aviso "Evento cancelado" em `views/organizador/evento.eta` e `views/evento.eta`

## Fase 8: Acabamento

- [ ] T028 Acrescentar ao mapa do `AGENTS.md` o módulo `src/eventos/` e a migração `002_eventos.sql`
- [ ] T029 Rodar `npm run gates` e o roteiro de quickstart.md com o produto no ar; conferir a contagem de testes na saída
- [ ] T030 Atualizar `docs/estado.json` (F02 em implementação) no PR de implementação

## Dependências

- Fase 1 → Fase 2 → Fases 3 a 7. A Fase 3 (criar) vem antes das outras histórias, porque todas precisam de um evento criado pela interface; as Fases 4 a 7 dependem só da 3 e podem seguir em qualquer ordem.
- Dentro de cada fase, os testes [P] vêm primeiro e falham antes da implementação.

## Exemplos de paralelismo

- Fase 2: T002, T003, T004 e T005 juntos; depois T007 e T008 juntos.
- Fases 4 a 7: os testes T016, T020, T023 e T025 podem ser escritos juntos, depois de T013.

## Estratégia

MVP = Fases 1 a 3: o organizador já cria e vê os próprios eventos. Depois publicar e vitrine (Fase 4), gestão e edição (Fase 5), isolamento (Fase 6) e cancelamento (Fase 7), cada uma fechando com os gates verdes.
