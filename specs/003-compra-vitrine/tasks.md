# Tarefas: Compra na vitrine

**Entrada**: artefatos de `/specs/003-compra-vitrine/`

**Pré-requisitos**: plan.md, spec.md, research.md, data-model.md, contracts/paginas.md

**Testes**: obrigatórios (constitution, princípio IV). Em cada fase, os testes vêm antes da implementação e falham antes dela. Os testes de ponta a ponta sobem a aplicação com `fatorAtraso` 0,1 (respostas do gateway de 0,2 a 0,45 s e de 3 a 3,95 s), salvo onde a tarefa diz outro (research.md §4). Datas sempre relativas ao relógio do teste.

## Formato: `[ID] [P?] [História] Descrição`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência)
- **[US1]…[US6]**: história da spec

## Fase 1: Setup

- [ ] T001 Conferir a base da `main` em `package.json` e `compose.yaml`: `npm run subir` responde na 3000 e `npm run gates` passa (nenhuma dependência nova nesta feature; plan.md, Contexto técnico)

## Fase 2: Fundação (bloqueia todas as histórias)

### Testes

- [ ] T002 [P] `tests/unidade/gateway-simulado.test.ts`: `decidir` aprova os finais `0001` e `0003` e recusa `0002`, `0004` e outro final (ex.: `0009`); com sorteio 0 e sorteio 1, o atraso fica nos extremos de 2 a 4,5 s (`0001`, `0002`, outro) e de 30 a 39,5 s (`0003`, `0004`); `fatorAtraso` 0,1 multiplica os extremos; `respondeEm` = agora + atraso (research.md §4)
- [ ] T003 [P] `tests/unidade/cartao.test.ts`: `4000000000000001` e o mesmo com espaços nas pontas são válidos; 15 e 17 dígitos, letras, espaços no meio e vazio são inválidos (research.md §5)
- [ ] T004 [P] `tests/unidade/codigo.test.ts`: 8 caracteres, só do alfabeto `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`; 1.000 sorteios sem `0`, `O`, `1`, `I` (research.md §6)
- [ ] T005 [P] `tests/unidade/status-ingresso.test.ts`: `pending` → pendente, `confirmed` → confirmado, `declined` → recusado, `cancelled` → cancelado, `refunded` → estornado (research.md §7)
- [ ] T006 [P] `tests/integracao/compra.test.ts`: a migração 003 recusa `vagas_ocupadas` acima da lotação ou negativa, status fora da lista, `canal` `vitrine` sem `conta_id` e código repetido (data-model.md `Evento.vagas_ocupadas`, `Ingresso.status`, `Ingresso.canal`, `Ingresso.conta_id`, `Ingresso.codigo`); `comprar` num publicado com vaga cria um ingresso `pending` com `checked_in` falso, `preco_pago` igual ao `eventos.preco`, `canal`, `email_comprador`, `gateway_aprova`, `gateway_responde_em` e `vagas_ocupadas` +1; `comprar` devolve `cartao_invalido` sem abrir transação, `esgotado` sem vaga, `indisponivel` em cancelado e `inexistente` em rascunho e em id que não existe, sempre sem ingresso e sem mudar vagas; **concorrência**: 30 `comprar` simultâneos num evento de lotação 5 dão exatamente 5 ingressos e 25 `esgotado`, repetido em dois eventos novos; o invariante `vagas_ocupadas` = pendentes + confirmados vale ao fim; `canal: "api"` sem conta ocupa a mesma vaga (research.md §1, §2; X-F03-F04-1, X-F03-F04-2, X-F03-F05-1, X-F03-F07-1)
- [ ] T007 [P] `tests/integracao/laco-gateway.test.ts`: com um ingresso `pending` de `gateway_responde_em` no passado, uma volta do laço o confirma (aprova) ou o recusa e devolve a vaga (recusa); ingresso de evento `cancelado` continua `pending` e as vagas não mudam; ingresso fora de `pending` não muda; duas voltas simultâneas (dois laços) sobre a mesma recusa devolvem a vaga uma vez só; um laço novo, iniciado com ingressos já vencidos no banco, aplica todos na primeira volta (reinício) (research.md §3; FR-012, FR-013; X-F03-F04-3, X-F03-F06-1)

### Implementação

- [ ] T008 Criar `db/migracoes/003_ingressos.sql`: `alter table eventos add column vagas_ocupadas` com o `check`, e a tabela `ingressos` com as colunas, `check`s e índices de data-model.md (`Ingresso.id`, `Ingresso.codigo`, `Ingresso.evento_id`, `Ingresso.status`, `Ingresso.checked_in`, `Ingresso.preco_pago`, `Ingresso.canal`, `Ingresso.conta_id`, `Ingresso.email_comprador`, `Ingresso.gateway_aprova`, `Ingresso.gateway_responde_em`, `Ingresso.criado_em`)
- [ ] T009 [P] Criar `src/ingressos/gateway-simulado.ts`: `decidir(cartao, agora, { sortear, fatorAtraso })` → `{ aprova, respondeEm }`, pura (research.md §4)
- [ ] T010 [P] Criar `src/ingressos/cartao.ts` (`cartaoValido`) e `src/ingressos/codigo.ts` (`sortearCodigo` com `crypto.randomInt`) (research.md §5, §6)
- [ ] T011 [P] Criar `src/ingressos/status.ts` (rótulos) e `src/ingressos/vagas.ts` (`vagasDisponiveis(evento)`: zero se cancelado, senão `lotacao - vagasOcupadas`) (research.md §7; data-model.md, Vagas disponíveis)
- [ ] T012 Em `src/eventos/repositorio.ts`, acrescentar `vagas_ocupadas as "vagasOcupadas"` a `COLUNAS` e `vagasOcupadas` ao tipo `Evento`; em `paraExibir` (`src/eventos/rotas-organizador.ts`), acrescentar `vagasDisponiveis`
- [ ] T013 Criar `src/ingressos/compra.ts`: `comprar(pool, { eventoId, canal, contaId, email, cartao }, { agora, sortear, fatorAtraso })` com a validação do cartão antes do `begin`, o `UPDATE` condicional `returning preco`, o `insert` com novo sorteio do código por `savepoint` em violação do índice único (até 3 vezes) e o resultado `{ ok, ingresso } | { ok: false, motivo }` (research.md §2, §6; plan.md, Consome e Provê)
- [ ] T014 Criar `src/ingressos/laco-gateway.ts`: `aplicarRespostasVencidas(pool)` (uma volta: candidatos `pending` vencidos; por ingresso, transação com `select … from eventos … for update`, pular cancelado, `update` condicional do ingresso e `-1` nas vagas na recusa) e `iniciarLacoDoGateway(pool, { intervaloMs: 250 })` que devolve `parar()`; erro numa volta é registrado no log e não derruba o laço (research.md §3)
- [ ] T015 Ligar o laço: `src/servidor.ts` inicia depois de migrar e da seed e para antes de fechar o pool no `SIGTERM`/`SIGINT`; `criarApp` aceita `fatorAtraso` (padrão 1) e o repassa às rotas; `tests/ponta-a-ponta/apoio-http.ts` aceita `subirApp({ fatorAtraso })` (padrão 0,1), inicia o laço e o para em `fechar` (plan.md, Estrutura)
- [ ] T016 Criar `tests/ponta-a-ponta/apoio-compra.ts`: comprar por HTTP (`POST /eventos/:id/comprar`), ler as linhas de "Meus ingressos", e esperar um status com tempo-limite (sondagem curta, sem espera fixa)

**Checkpoint**: T002 a T007 passam nos gates. Prova de que T006 não passa à toa: trocar o `UPDATE` condicional por "contar e depois inserir" reprova a concorrência; restaurar.

## Fase 3: História 1 — Comprar e acompanhar em "Meus ingressos" (P1) 🎯 MVP

**Objetivo**: F03-AC1, F03-AC2, F03-AC7, F03-AC9, X-F01-F03-1.

**Teste independente**: o da História 1 na spec.

### Testes

- [ ] T017 [P] [US1] `tests/ponta-a-ponta/compra-vitrine.test.ts`: participante da seed na página de um publicado vê o campo "Número do cartão" e "Comprar"; compra com `4000000000000001` → `303` para `/meus-ingressos`, que mostra o evento, `pendente` e o código; 10 compras em dois eventos → 10 códigos distintos em "Meus ingressos" (lotações suficientes); conta criada em `/criar-conta` compra e vê o ingresso; visitante vê "Entrar para comprar" e o `POST` direto → `303` `/entrar` sem ingresso; sessão expirada → `303` `/entrar` sem ingresso; organizador vê "Só participantes compram ingressos" e o `POST` direto → `403` "Acesso negado" sem ingresso; `GET /meus-ingressos`: visitante → `303` `/entrar`, organizador → `403`, participante sem compras → "Você ainda não tem ingressos."; outro participante não vê os ingressos do primeiro; o cabeçalho do participante tem "Meus ingressos" (F03-AC1, F03-AC7, X-F01-F03-1; contracts/paginas.md)
- [ ] T018 [US1] Em `tests/ponta-a-ponta/compra-vitrine.test.ts`, com `subirApp({ fatorAtraso: 1 })`, compra `0001` e, recarregando "Meus ingressos", `confirmado` em até 5 s desde a compra (F03-AC2, SC-002). O modo padrão sem chave de pagamento (F03-AC9) não passa por aqui, porque `subirApp` não lê a configuração: ele já é provado por `tests/unidade/config.test.ts` (sem `GATEWAY_MODO`, o gateway é o simulado) e, de ponta a ponta, pela compra `0001` com `npm run subir` no quickstart (T034) e no contrato

### Implementação

- [ ] T019 [US1] Criar `src/ingressos/repositorio.ts` (`listarDaConta`: código, status, `criado_em`, id e nome do evento, mais recentes primeiro) e `src/ingressos/rotas.ts` com `POST /eventos/:id/comprar` (visitante → `/entrar`; organizador → `403`; participante → `comprar` com `canal: "vitrine"` e o e-mail da conta; resultados como contracts/paginas.md, Compra) e `GET /meus-ingressos`; registrar em `src/app.ts` (research.md §9, §10)
- [ ] T020 [US1] Criar `views/meus-ingressos.eta` (tabela evento, status, código; mensagem de vazio) e acrescentar o link "Meus ingressos" ao cabeçalho de `views/layout.eta` para participante
- [ ] T021 [US1] Em `src/eventos/rotas-vitrine.ts` e `views/evento.eta`, a área de compra de um publicado por papel (formulário, "Entrar para comprar", "Só participantes compram ingressos") e "Vagas disponíveis: N"; a mesma view atende as respostas `422` e `409` da compra, com a mensagem (research.md §8)

## Fase 4: História 2 — Vaga ocupada pela pendente e lotação sem estouro (P1)

**Objetivo**: F03-AC3, F03-AC5, R05, R07 pela vitrine.

**Teste independente**: o da História 2 na spec.

### Testes

- [ ] T022 [P] [US2] `tests/ponta-a-ponta/compra-vagas.test.ts`: vitrine e página do evento mostram "Vagas disponíveis: N" e a página diminui a cada compra; lotação 1 com compra `0003` pendente → a página exibe `Ingressos esgotados` no lugar da compra, para participante, visitante e organizador; nova tentativa → `409` com `Ingressos esgotados` e o número de ingressos não muda; 10 `POST` simultâneos de participantes num evento de lotação 3 → exatamente 3 `303` e 7 `409`, 3 ingressos e `vagas_ocupadas` 3 (F03-AC3, F03-AC5, R07)

### Implementação

- [ ] T023 [US2] Em `views/inicio.eta`, "Vagas disponíveis: N" em cada cartão; em `views/evento.eta`, `Ingressos esgotados` no lugar da compra quando as vagas disponíveis são zero (antes do papel); resposta `409` com a página do evento no motivo `esgotado` em `src/ingressos/rotas.ts` (research.md §8, §9)

## Fase 5: História 3 — O gateway decide e a recusa devolve a vaga (P1)

**Objetivo**: F03-AC4, F03-AC8, R08, R11.

**Teste independente**: o da História 3 na spec.

### Testes

- [ ] T024 [P] [US3] `tests/ponta-a-ponta/compra-gateway.test.ts` (fator 0,1): lotação 1, compra `0002` → `recusado` em "Meus ingressos" e a página volta a "Vagas disponíveis: 1" com o formulário; final `0009` → `recusado`; `0003` → `pendente` por pelo menos 3 s e `confirmado` até 4,5 s; `0004` → `pendente` por 3 s e `recusado` até 4,5 s (o fator encurta só a resposta do gateway, 3 a 3,95 s; o laço continua passando a cada 250 ms); a compra com `0003` responde em menos de 2 s; ingresso `pendente` de `0003` num evento cancelado pela gestão continua `pendente` depois do prazo, e `vagas_ocupadas` não muda (F03-AC4, F03-AC8, SC-001, SC-003, R11)

### Implementação

- [ ] T025 [US3] Ajustes que o teste apontar em `src/ingressos/laco-gateway.ts` e no apoio; a lógica é da Fase 2 (T013, T014). Se nada falhar, registrar no PR que a história passou com a fundação

## Fase 6: História 4 — Só evento à venda aceita compra, pelo preço vigente (P1)

**Objetivo**: X-F02-F03-1, X-F02-F03-3, R02, R03, R11.

**Teste independente**: o da História 4 na spec.

### Testes

- [ ] T026 [P] [US4] `tests/ponta-a-ponta/compra-a-venda.test.ts`: compra num publicado → `303`; `POST` direto num rascunho, num id inexistente e num id inválido (`abc`) → `404` "Página não encontrada" sem ingresso; preço de R$ 100,00 mudado pela edição para R$ 150,00 → a compra seguinte grava `preco_pago` 15000 e a anterior continua 10000; evento cancelado pela gestão → `GET /eventos/:id` com "Evento cancelado", sem "Comprar", sem "Entrar para comprar" e sem "Vagas disponíveis", e `POST` direto → `409` com "Evento cancelado" sem ingresso (X-F02-F03-1, X-F02-F03-3)

### Implementação

- [ ] T027 [US4] Em `src/ingressos/rotas.ts`, `inexistente` → `404` com `nao-encontrada.eta` e `indisponivel` → `409` com a página do evento cancelado; em `views/evento.eta`, evento cancelado sem vagas e sem área de compra (research.md §9)

## Fase 7: História 5 — Cartão inválido rejeitado antes do ingresso (P2)

**Objetivo**: F03-AC6.

**Teste independente**: o da História 5 na spec.

### Testes

- [ ] T028 [P] [US5] `tests/ponta-a-ponta/compra-cartao.test.ts`: 15 dígitos, 17 dígitos, letras, `4000 0000 0000 0001` e vazio → `422` com "O número do cartão precisa ter 16 dígitos", o campo vazio, nenhum ingresso e "Vagas disponíveis" igual à de antes; o número digitado não aparece na resposta (F03-AC6)

### Implementação

- [ ] T029 [US5] Em `src/ingressos/rotas.ts` e `views/evento.eta`, o motivo `cartao_invalido` → `422` com a mensagem junto ao campo e o campo vazio (research.md §5)

## Fase 8: História 6 — A lotação não fica menor que as vagas ocupadas (P2)

**Objetivo**: X-F02-F03-2, R03.

**Teste independente**: o da História 6 na spec.

### Testes

- [ ] T030 [P] [US6] `tests/ponta-a-ponta/compra-lotacao.test.ts`: evento de lotação 3 com 2 compras `0003`; editar para 1 → `422` com "A lotação não pode ser menor que as vagas ocupadas (2)" junto à lotação, os valores digitados de volta e `lotacao` 3 no banco; editar para 2 → aceito e a página do evento exibe `Ingressos esgotados`; editar para 5 → aceito e "Vagas disponíveis: 3" na vitrine (X-F02-F03-2, R03, R05)
- [ ] T031 [P] [US6] Em `tests/integracao/eventos.test.ts`, `editar` com lotação menor que `vagas_ocupadas` muda zero linhas; e, num evento de lotação 3 com 2 vagas ocupadas, `editar` para lotação 2 e `comprar` disparados ao mesmo tempo terminam com `vagas_ocupadas <= lotacao` (uma das duas operações perde, nenhuma quebra o `check`)

### Implementação

- [ ] T032 [US6] Em `src/eventos/repositorio.ts`, `editar` com `and vagas_ocupadas <= $6`; em `src/eventos/rotas-organizador.ts`, quando a edição não muda a linha e o evento não está cancelado, ler `vagasOcupadas` e responder `422` com o formulário e a mensagem no campo lotação (research.md §11)

## Fase 9: Acabamento

- [ ] T033 Acrescentar ao mapa do `AGENTS.md` o módulo `src/ingressos/`, a migração `003_ingressos.sql` e a nota de que o laço do gateway roda no processo da aplicação
- [ ] T034 Rodar `npm run gates` e o roteiro de quickstart.md com o produto no ar (cartões `0003` e `0002` com os tempos reais); conferir a contagem de testes na saída
- [ ] T035 Atualizar `docs/estado.json` (F03 em implementação) no PR de implementação

## Dependências

- Fase 1 → Fase 2 → Fase 3. A Fase 3 (comprar e "Meus ingressos") vem antes das outras histórias, porque todas compram pela interface; as Fases 4 a 8 dependem só da 3 e podem seguir em qualquer ordem.
- Dentro de cada fase, os testes [P] vêm primeiro e falham antes da implementação.

## Exemplos de paralelismo

- Fase 2: T002 a T007 juntos; depois T009, T010 e T011 juntos.
- Fases 4 a 8: os testes T022, T024, T026, T028 e T030 podem ser escritos juntos, depois de T021.

## Estratégia

MVP = Fases 1 a 3: o participante compra, a resposta não espera o gateway e "Meus ingressos" mostra o status que muda. Depois esgotado e concorrência pela vitrine (Fase 4), gateway lento e recusa (Fase 5), evento fora de venda e preço vigente (Fase 6), cartão inválido (Fase 7) e lotação na edição (Fase 8), cada uma fechando com os gates verdes.
