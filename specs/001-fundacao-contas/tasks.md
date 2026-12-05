# Tarefas: Fundação e contas

**Entrada**: artefatos de `/specs/001-fundacao-contas/`

**Pré-requisitos**: plan.md, spec.md, research.md, data-model.md, contracts/paginas.md

**Testes**: obrigatórios (constitution, princípio IV, e F01-AC4: os gates rodam testes automatizados). Em cada história, os testes vêm antes da implementação e falham antes dela.

## Formato: `[ID] [P?] [História] Descrição`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência)
- **[US1]…[US5]**: história da spec

## Fase 1: Setup

- [X] T001 Criar `package.json` com versões exatas (fastify 5.12.8, eta 4.6.1, pg 8.23.1, @fastify/view 12.0.1, @fastify/formbody 9.0.2, @fastify/cookie 11.1.5; dev: typescript 7.0.2, vitest 5.1.2, @types/node 26.6.11, @types/pg 8.23.1), `"type": "module"`, `engines.node` e os scripts `typecheck` e `test`; gerar o `package-lock.json`
- [X] T002 [P] Criar `tsconfig.json` com `noEmit`, `strict`, `erasableSyntaxOnly`, `allowImportingTsExtensions`, `module`/`moduleResolution` `nodenext` (research.md §6)
- [X] T003 [P] Criar `vitest.config.ts` (testes de integração e ponta a ponta em série, `DATABASE_URL` do ambiente)
- [X] T004 [P] Acrescentar `node_modules/` e `.env` ao `.gitignore`; criar `.dockerignore`

## Fase 2: Fundação (bloqueia todas as histórias)

- [X] T005 Criar `Dockerfile` com os estágios `base` (`node:26.14.0-slim`), `dependencias` (`npm ci`), `app` (só dependências de produção, `CMD node src/servidor.ts`) e `teste` (todas as dependências, `CMD npm run typecheck && npm test`)
- [X] T006 Criar `src/config.ts`: `PORTA` (padrão 3000), `DATABASE_URL`, `GATEWAY_MODO` (padrão `simulado`; outro valor encerra a partida com mensagem) (research.md §9)
- [X] T007 [P] Criar `src/banco/pool.ts` (pool do `pg` a partir de `config.ts`)
- [X] T008 Criar `db/migracoes/001_contas.sql` com `migracoes`, `contas`, `sessoes` e `chaves_parceiro`, incluindo o índice único de data-model.md `contas.email` (sobre `lower(email)`), o `check` de `contas.papel`, `sessoes.conta_id` com `on delete cascade` e `sessoes.expira_em`
- [X] T009 Criar `src/banco/migrar.ts`: aplica os arquivos de `db/migracoes/` em ordem, registra em `migracoes`, sob `pg_advisory_lock` (research.md §7)
- [X] T010 [P] Criar `src/contas/senha.ts`: `gerarHash()` e `conferirSenha()` com `scrypt`, sal por conta, formato de data-model.md `contas.senha_hash`, comparação com `timingSafeEqual` (research.md §8)
- [X] T011 Criar `src/seed.ts`: três contas e a chave de research.md §10, com `on conflict do nothing` (data-model.md, Seed)
- [X] T012 Criar `src/app.ts` (Fastify com `@fastify/formbody`, `@fastify/cookie`, `@fastify/view` + Eta) e `src/servidor.ts` (migrar → seed → ouvir em `0.0.0.0:PORTA`), registrando no log da partida a linha `Gateway: simulado` (contrato C11)
- [X] T013 Criar `views/layout.eta` com o cabeçalho de contracts/paginas.md (visitante, logado, organizador) e `src/paginas/rotas.ts` com `GET /saude` e `GET /` (`views/inicio.eta`)
- [X] T014 Criar `compose.yaml`: `name: catraca`; serviço `banco` (`postgres:18.7`, `POSTGRES_USER` e `POSTGRES_DB` = `catraca`, volume nomeado `banco` em `/var/lib/postgresql`, healthcheck `pg_isready`, sem porta no host); serviço `app` (estágio `app`, porta `3000:3000`, `depends_on` com `service_healthy`, healthcheck com `fetch` em `/saude`) (research.md §2, §4, §5)

**Checkpoint**: `docker compose up -d --build --wait` sobe e `GET /` responde 200.

## Fase 3: História 1 — Subir, derrubar e gates (P1) 🎯 MVP

**Objetivo**: os três comandos e a seed idempotente (F01-AC1 a AC5, AC7).

**Teste independente**: clone limpo → `npm run subir` → `curl $WEB` 200 → login do organizador A → `npm run derrubar` → nenhum container nem porta → `npm run subir` de novo → `npm run gates`.

### Testes

- [X] T015 [P] [US1] `tests/integracao/migrar.test.ts`: aplicar duas vezes não falha e registra cada migração uma vez
- [X] T016 [P] [US1] `tests/integracao/seed.test.ts`: rodar a seed duas vezes deixa exatamente dois organizadores, um participante e a chave `catraca-parceiro-demo` (F01-AC2, F01-AC7, X-F01-F04-1)
- [X] T017 [P] [US1] `tests/unidade/config.test.ts`: sem variáveis, `GATEWAY_MODO` é `simulado`; outro valor é recusado (F01-AC5)

### Implementação

- [X] T018 [US1] Criar `compose.gates.yaml` (projeto `catraca-gates`: banco com `tmpfs`, serviço `gates` do estágio `teste`) e `ferramentas/gates.mjs` (roda `run --rm --build gates`, sempre `down -v`, sai com o código dos testes) (research.md §3)
- [X] T019 [US1] Criar `ferramentas/subir.mjs` (confere a porta 3000 antes de `docker compose up -d --build --wait` e sai com mensagem que cita a porta se outro processo a ocupa) e acrescentar ao `package.json` os scripts `subir` (`node ferramentas/subir.mjs`), `derrubar` (`docker compose down --remove-orphans`) e `gates` (`node ferramentas/gates.mjs`) (research.md §1, §5)
- [X] T020 [US1] Criar `README.md` com "Como rodar" (os três comandos e o pré-requisito), "Endereços" (`$WEB` = `$API` = `http://localhost:3000`) e "Credenciais" (as três contas e a chave de research.md §10) (F01-AC7)
- [X] T021 [US1] Rodar o teste independente num clone limpo em `/tmp` e conferir: subida devolve o terminal com `GET /` 200; `docker ps --filter label=com.docker.compose.project=catraca -q` vazio depois de derrubar; derrubar de novo com tudo parado termina sem erro; três ciclos de subir e derrubar sem erro, com a seed sem duplicar (SC-003); gates com código 0 e "passed"; com a porta 3000 ocupada, a subida falha citando a porta

**Checkpoint**: F01-AC1 a AC5 e AC7 verificáveis.

## Fase 4: História 2 — `AGENTS.md` (P1)

**Objetivo**: F01-AC6.

- [X] T022 [US2] Preencher a seção "Comandos" do `AGENTS.md` com `npm run subir`, `npm run derrubar` e `npm run gates`, o que cada um faz e o endereço `http://localhost:3000`; acrescentar `README.md`, `compose.yaml` e `db/migracoes/` ao mapa dos artefatos
- [X] T023 [US2] Conferir que o `CLAUDE.md` começa apontando para o `AGENTS.md` e que cada comando do `AGENTS.md` roda como escrito

## Fase 5: História 3 — Cadastro, login e logout (P1)

**Objetivo**: F01-AC8, com as mensagens literais de contracts/paginas.md.

### Testes

- [X] T024 [P] [US3] `tests/unidade/senha.test.ts`: o hash confere a senha certa, recusa a errada e não contém a senha
- [X] T025 [P] [US3] `tests/ponta-a-ponta/contas.test.ts`: cadastro → `303` para `/` com cookie e o nome no cabeçalho; sair → cabeçalho de visitante; entrar de novo → nome; e-mail repetido (inclusive com maiúsculas) → `422` com "Este e-mail já está em uso" e os valores mantidos; logado em `GET /criar-conta` ou `GET /entrar` → `303` para `/`; campo vazio → "Campo obrigatório"; e-mail inválido → "E-mail inválido"; credenciais erradas → `401` com "E-mail ou senha incorretos" (F01-AC8, X-F01-F03-1)
- [X] T026 [P] [US3] `tests/integracao/contas.test.ts`: o cadastro grava `papel = 'participante'` e `senha_hash` no formato de data-model.md `contas.senha_hash`

### Implementação

- [X] T027 [US3] Criar `src/contas/repositorio.ts`: `criarParticipante()`, `buscarPorEmail()` (sem diferença de maiúsculas), `buscarContaPorId()`
- [X] T028 [US3] Criar `src/sessao/sessao.ts`: criar sessão (token de 32 bytes, `expira_em` = agora + 8 h, cookie `sessao` `HttpOnly`/`SameSite=Lax`), carregar `request.conta` a cada requisição, apagar sessão expirada (data-model.md `sessoes.expira_em`)
- [X] T029 [US3] Criar `src/contas/rotas.ts` e `views/entrar.eta`, `views/criar-conta.eta`: `GET/POST /criar-conta`, `GET/POST /entrar`, `POST /sair`, com o redirecionamento por papel e os erros ao lado de cada campo (contracts/paginas.md)

## Fase 6: História 4 — Barreira da área de organizador (P1)

**Objetivo**: F01-AC9, R13.

### Testes

- [X] T030 [P] [US4] `tests/ponta-a-ponta/area-organizador.test.ts`: organizador A e B entram e são levados a `/organizador` (`200`, link no cabeçalho); participante da seed em `/organizador` e `/organizador/qualquer` → `403` "Acesso negado" sem dado da área; visitante → `303` para `/entrar`; sessão com `expira_em` no passado → `303` para `/entrar` (F01-AC9, R13, X-F01-F02-1)

### Implementação

- [X] T031 [US4] Acrescentar `exigirOrganizador` em `src/sessao/sessao.ts` e registrá-lo para todo o prefixo `/organizador`
- [X] T032 [US4] Criar `GET /organizador` com `views/organizador/inicio.eta` e `views/acesso-negado.eta`

## Fase 7: Acabamento

- [X] T033 Rodar `npm run gates` e conferir a contagem de testes na saída
- [X] T034 Atualizar `docs/estado.json` (F01 em implementação) no PR de implementação

## Fase 8: História 5 — Desenvolvimento em paralelo por worktree (P2, emenda de 2026-12-05)

**Objetivo**: FR-023 a FR-029 e SC-007 (research.md §3, §11, §12), sem mudar o modo padrão de quem avalia.

**Teste independente**: o da História 5 na spec; automatizado pelo bloco "harness em paralelo" da validação do harness e pelos itens C24 a C29 do contrato.

- [X] T035 [US5] Criar `compose.banco.yaml` (`name: catraca-banco`; serviço `banco` com `postgres:18.7`, volume `dados` em `/var/lib/postgresql`, healthcheck `pg_isready`, rede `catraca-rede` com nome fixo, sem porta no host) e tirar o serviço `banco` e o volume do `compose.yaml`; no `compose.yaml`, a `app` entra na `catraca-rede` como rede externa, com `DATABASE_URL` no banco `${CATRACA_BANCO:-catraca}` e porta `${CATRACA_PORTA_APP:-3000}:3000`
- [X] T036 [US5] Criar `ferramentas/ambiente.mjs`: ler o `.env` da cópia; validar `CATRACA_BANCO` e `CATRACA_PORTAS_APP`; garantir a instância (`up -d --wait` do `compose.banco.yaml`) e o banco da cópia (`createdb` se não existir); conferir se uma porta está livre; listar os containers ligados à `catraca-rede` fora do projeto `catraca-banco`
- [X] T037 [US5] Reescrever `ferramentas/subir.mjs`: instância e banco; porta 3000 no modo padrão (com a checagem de porta ocupada de antes) ou a primeira livre da faixa, mantendo a porta se a aplicação da cópia já está no ar e falhando com a faixa na mensagem se ela está toda ocupada; `docker compose up -d --build --wait app`; imprimir "Produto no ar em http://localhost:<porta>"
- [X] T038 [US5] Criar `ferramentas/derrubar.mjs` (aplicação da cópia com `--remove-orphans`; a instância só se ninguém mais estiver na `catraca-rede`) e trocar o script `derrubar` do `package.json` para ele
- [X] T039 [US5] Reescrever `compose.gates.yaml` (só o serviço `gates`, na `catraca-rede`, banco `${CATRACA_BANCO_GATES}`) e `ferramentas/gates.mjs` (sufixo aleatório; cria o banco; projeto `catraca-gates-<sufixo>`; sempre derruba o projeto, apaga o banco e encerra a instância se foi ele que a subiu e ninguém mais a usa)
- [X] T040 [US5] Criar `ferramentas/nova-worktree.mjs` e o script `nova-worktree` no `package.json`: worktree irmã do clone, branch criada a partir da base (padrão `HEAD`) se não existir, `.env` com `COMPOSE_PROJECT_NAME`, `CATRACA_BANCO` e `CATRACA_PORTAS_APP=3001-3010`
- [X] T041 [US5] Atualizar o `README.md` ("Como rodar": o modo padrão sem mudança; seção "Desenvolvimento em paralelo" com o `.env` e o comando de worktree) e o `AGENTS.md` (comandos, consulta ao banco com `compose.banco.yaml`, mapa com `compose.banco.yaml`)
- [X] T042 [US5] Rodar o teste independente da História 5 e o T021 de novo num clone limpo; conferir C1 a C29 do contrato e `npm run gates`

## Dependências

- Fase 1 → Fase 2 → Fase 3 (MVP). As Fases 4, 5 e 6 dependem da Fase 2; a 6 depende da sessão criada na 5 (T028). A Fase 8 depende da Fase 3 (muda o harness dela); T035 e T036 vêm antes de T037 a T040, e T041 e T042 fecham.
- Dentro de cada história, os testes [P] vêm primeiro e falham antes da implementação.

## Exemplos de paralelismo

- Fase 1: T002, T003 e T004 juntos.
- Fase 3: T015, T016 e T017 juntos.
- Fase 5: T024, T025 e T026 juntos.

## Estratégia

MVP = Fases 1 a 3: o harness funcionando num clone limpo já desbloqueia a avaliação. Depois US2 (documentação), US3 e US4, cada uma fechando com os gates verdes.
