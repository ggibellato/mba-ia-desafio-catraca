# Plano de implementação: API de parceiros

**Branch**: `004-api-parceiros` | **Data**: 2026-12-06 | **Spec**: [spec.md](spec.md)

**Entrada**: especificação da feature em `/specs/004-api-parceiros/spec.md`

## Resumo (Summary)

A F04 é uma borda HTTP de contrato fixo sobre o que já existe. Um plugin Fastify no prefixo `/api/partner`, no mesmo processo das páginas, confere a chave de parceiro no `onRequest` (antes de ler o corpo), lê o corpo da compra como texto e o valida ele mesmo (para que todo corpo ilegível seja `422`, nunca `400` ou `415`), e serve as três rotas. A compra chama o núcleo `comprar()` da F03 com `canal: "api"`, então a vaga, o preço vigente, o código único e o gateway são os mesmos da vitrine; a F04 só garante a ordem dos erros do contrato e o formato das respostas. Ids com prefixo (`evt_42`, `tkt_51`). Sem migração e sem dependência nova. As escolhas e o porquê estão em [research.md](research.md).

## Contexto técnico (Technical Context)

**Linguagem/Versão**: TypeScript 7.0.2 sobre Node.js 26.14.0, sem build.

**Dependências principais**: as da F01 (Fastify 5.12.8, `pg` 8.23.1). Nenhuma nova.

**Armazenamento**: PostgreSQL 18.7; nenhuma migração. Lê `chaves_parceiro` (F01), `eventos` (F02/F03) e `ingressos` (F03); escreve ingressos só por `comprar()` ([data-model.md](data-model.md)).

**Testes**: Vitest 5.1.2: unidade (leitura do corpo, ids, `startsAt`, e-mail) e ponta a ponta por HTTP contra o Postgres real (uma suíte por história, os seis critérios cross-feature consumidos e a concorrência de R07 pela API).

**Plataforma**: a da F01 (containers da aplicação e do banco, Docker Compose v2).

**Tipo de projeto**: serviço web único; a API é um plugin do mesmo servidor das páginas.

**Metas de desempenho**: do brief: compra respondida sem esperar o gateway (SC-002: menos de 2 s com `0003`); `confirmed` em até 5 s com `0001` (F04-AC10); `declined` passados 45 s com `0004` (F04-AC9). 30 compras simultâneas atendidas sem erro de servidor (X-F03-F04-2).

**Restrições**: contrato fixo ao pé da letra (princípio I); ordem `401` → `422` → `404` → `409`; R07 garantido pelo núcleo da F03 (princípio II), sem caminho de compra paralelo.

**Escala/Escopo**: três rotas ([contracts/api-parceiros.md](contracts/api-parceiros.md)).

## Verificação da constitution (Constitution Check)

| Princípio | Como este plano o atende | Situação |
|---|---|---|
| I. O brief é a fonte | Rotas, campos, status e códigos copiados do brief para [contracts/api-parceiros.md](contracts/api-parceiros.md), seção 1, sem alteração; respostas montadas campo a campo e testadas com igualdade exata. Spec e contrato citam F04-AC1 a AC10, X-F01-F04-1, X-F02-F04-1 e 2, X-F03-F04-1 a 3 e R02, R03, R05 a R09, R11. O que o brief deixa aberto (formato dos ids, corpo ilegível, regra do e-mail) está nos Esclarecimentos da spec e no research. | Passa |
| II. Lotação garantida pelo banco | A compra pela API é a mesma `comprar()` da F03: `UPDATE` condicional + `INSERT` na mesma transação. A F04 não conta vagas nem trava nada em memória. | Passa |
| III. Trabalho depois da resposta é durável | A resposta do gateway do ingresso da API é a da F03 (gravada no ingresso, aplicada pelo laço). A F04 responde `202` sem esperar. | Passa |
| IV. Testes contra o real | Ponta a ponta por HTTP contra o Postgres real; o teste de concorrência do princípio IV (30 compras simultâneas pela API, lotação 5, exatamente 5 `202` e 25 `409`, repetido em evento novo) é desta feature e passa pela prova por mutação (contar e depois inserir precisa reprovar). Atraso do gateway encurtado só nos testes (fator 0,1); F04-AC10 roda com o tempo real. | Passa |
| V. Simples e no escopo | Um processo, uma porta; sem migração; sem dependência nova; sem paginação, limite de chamadas nem avisos ao parceiro. | Passa |
| Stack e restrições | Sem mudança de versão. | Passa |
| Fluxo de trabalho | Spec, plano e contrato entram na `main` por PR antes da implementação; avaliação por agente separado; modo padrão com o gateway simulado. | Passa |

Conferida de novo depois do desenho da Fase 1: sem violação, a tabela de complexidade fica vazia.

## Consome e Provê (Consumes / Provides)

| Item (da spec) | Direção | Feature | Onde no código / interface |
|---|---|---|---|
| Chave de parceiro válida da seed | consome | F01 | tabela `chaves_parceiro`; `CHAVE_PARCEIRO_SEED` em `src/seed.ts`; README, "Credenciais" |
| Evento (id, nome, início, preço vigente em centavos, status) | consome | F02 | `listarAVenda` em `src/eventos/repositorio.ts`; `DESLOCAMENTO_DO_FUSO` em `src/eventos/datas.ts` |
| Núcleo de compra | consome | F03 | `comprar(pool, pedido, opcoes)` em `src/ingressos/compra.ts`, com `canal: "api"`, `contaId: null` |
| Ingressos (id, código, evento, status, `checkedIn`) | consome | F03 | tabela `ingressos`; leitura nova `buscarIngressoPorId` em `src/ingressos/repositorio.ts` |
| Vagas disponíveis | consome | F03 | `vagasDisponiveis(evento)` em `src/ingressos/vagas.ts` |
| Ingressos vendidos pela API (canal `api`, e-mail do comprador, sem conta) | provê | F05, F06, F07 | linhas de `ingressos` com `canal = 'api'`, criadas por `comprar()` |
| Consulta `GET /api/partner/tickets/{ticketId}` | provê | F05, F06 | `src/parceiros/rotas.ts`; `status` e `checkedIn` lidos do ingresso a cada chamada |

## Critérios cross-feature (Cross-Feature Criteria)

Os seis em que a F04 consome são cobrados no contrato e nos testes desta feature. Os cinco em que ela provê são cobrados nos contratos de F05, F06 e F07; aqui os testes cobrem o que eles precisam da F04: o ingresso da API com canal e e-mail e a consulta que lê `status` e `checkedIn` do banco.

| ID | Teste (arquivo) | O que o teste monta e observa |
|---|---|---|
| X-F01-F04-1 | `tests/ponta-a-ponta/api-chave.test.ts` | `CHAVE_PARCEIRO_SEED.chave` aceita nas três rotas; outra chave e nenhuma → `401` `unauthorized` nas três |
| X-F02-F04-1 | `tests/ponta-a-ponta/api-eventos.test.ts` | rascunho de R$ 100,00 ausente da listagem; publicado → presente com `priceCents` 10000 |
| X-F02-F04-2 | `tests/ponta-a-ponta/api-eventos.test.ts` | cancelado pela rota de gestão → ausente da listagem; compra → `404` `event_not_available` |
| X-F03-F04-1 | `tests/ponta-a-ponta/api-compra.test.ts` | lotação 2; compra na vitrine `0001` e pela API `0003`; listagem com `availableSeats` 0; compra pela API → `409`; página do evento com `Ingressos esgotados` |
| X-F03-F04-2 | `tests/ponta-a-ponta/api-concorrencia.test.ts` | duas rodadas de 30 `POST` simultâneos em eventos novos de lotação 5 → 5 × `202`, 25 × `409`, 5 ingressos `canal = 'api'` |
| X-F03-F04-3 | `tests/ponta-a-ponta/api-consulta.test.ts` | lotação 1, compra `0002` (fator 0,1) → consulta `declined`, listagem `availableSeats` 1 |
| X-F04-F05-1, X-F04-F06-1 e 2 | `tests/ponta-a-ponta/api-consulta.test.ts` | a consulta reflete `status` e `checked_in` alterados direto no banco (o que F05 e F06 vão fazer) |
| X-F04-F07-1 e 2 | `tests/ponta-a-ponta/api-compra.test.ts` | ingresso da API com `canal = 'api'`, `conta_id` nulo, `email_comprador` e `preco_pago` do preço vigente |

## Estrutura do projeto (Project Structure)

### Documentação (desta feature)

```text
specs/004-api-parceiros/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/api-parceiros.md
├── checklists/requirements.md
├── contrato.md          # contrato de avaliação (pré-requisitos, itens, mapeamento)
└── tasks.md             # /speckit-tasks
```

### Código-fonte (raiz do repositório)

```text
src/
├── parceiros/
│   ├── rotas.ts        # plugin: onRequest da chave, leitor de corpo como texto, as três rotas
│   ├── chave.ts        # chaveValida(pool, texto)
│   ├── corpo.ts        # lerPedidoDeCompra(contentType, texto) → { buyerEmail, cardNumber } | null
│   ├── ids.ts          # evt_/tkt_: formatar e ler
│   └── formato.ts      # evento, compra e ingresso → JSON do contrato; corpo de erro
├── contas/
│   ├── email.ts        # nova: emailValido (FORMATO_DE_EMAIL sai de rotas.ts)
│   └── rotas.ts        # (muda) usa emailValido
├── eventos/
│   └── datas.ts        # (muda) paraIsoComFuso(instante)
├── ingressos/
│   └── repositorio.ts  # (muda) buscarIngressoPorId(pool, id)
└── app.ts              # (muda) registra rotasDeParceiros com prefix "/api/partner" e fatorAtraso
tests/
├── unidade/{corpo-compra-api,ids-api,datas,email}.test.ts   # datas.test.ts já existe e ganha casos
└── ponta-a-ponta/
    ├── apoio-api.ts                # chamar a API com e sem chave; esperar status pela consulta
    ├── api-chave.test.ts           # História 4 (chave), X-F01-F04-1
    ├── api-eventos.test.ts         # História 1, X-F02-F04-1 e 2
    ├── api-compra.test.ts          # História 2, X-F03-F04-1
    ├── api-consulta.test.ts        # História 3, X-F03-F04-3
    ├── api-erros.test.ts           # História 4 (ordem 422 → 404 → 409, corpo ilegível)
    └── api-concorrencia.test.ts    # X-F03-F04-2 (princípio IV)
```

O `AGENTS.md` ganha, no mapa, o módulo `parceiros/` na linha do código. O README já traz `$API` e a chave; não muda.

**Decisão de estrutura**: módulo `parceiros`, irmão de `ingressos` e `eventos`, dono só da borda HTTP. Regras de negócio (vaga, preço, código, gateway, quais eventos estão à venda) continuam nos módulos que as possuem; `parceiros` chama e formata.

## Fronteiras com as próximas features

| Ponto | Dono | Como as outras usam |
|---|---|---|
| Ingresso da API (`canal = 'api'`, sem conta) | F03 grava, a F04 pede | F05 faz check-in pelo código como o da vitrine; F06 cancela e estorna os da API junto com os da vitrine; F07 conta os dois canais |
| `GET /api/partner/tickets/{ticketId}` | F04 | F05 e F06 não mudam a rota: ela lê `status` e `checked_in` a cada chamada, então o que elas gravarem aparece |
| `paraIsoComFuso` | F04 (em `src/eventos/datas.ts`) | disponível para qualquer saída que precise de data com deslocamento |
| `emailValido` | F01 (movida para `src/contas/email.ts`) | cadastro e API |

## Controle de complexidade (Complexity Tracking)

Sem violações.
