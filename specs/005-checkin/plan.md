# Plano de implementação: Check-in

**Branch**: `005-checkin` | **Data**: 2026-12-06 | **Spec**: [spec.md](spec.md)

**Entrada**: especificação da feature em `/specs/005-checkin/spec.md`

## Resumo (Summary)

O check-in entra na página de gestão do evento: um formulário com "Código do ingresso" e "Fazer check-in", para eventos publicados e cancelados. O núcleo `fazerCheckin` (módulo próprio `src/checkin/`) normaliza o código e, numa transação que trava o evento antes do ingresso, decide a primeira situação verdadeira de R10; só `Entrada liberada` escreve, com um `UPDATE` condicional em `checked_in`, que garante uma única entrada mesmo com tentativas simultâneas. "Evento cancelado" vem do status do evento, sem depender da propagação da F06. Sem migração e sem dependência nova. As escolhas e o porquê estão em [research.md](research.md).

## Contexto técnico (Technical Context)

**Linguagem/Versão**: TypeScript 7.0.2 sobre Node.js 26.14.0, sem build.

**Dependências principais**: as da F01 (Fastify 5.12.8, Eta 4.6.1 com `@fastify/view`, `@fastify/formbody`, `pg` 8.23.1). Nenhuma nova.

**Armazenamento**: PostgreSQL 18.7; nenhuma migração. Escreve só `ingressos.checked_in` ([data-model.md](data-model.md)).

**Testes**: Vitest 5.1.2: unidade (normalização, mensagens), integração contra o Postgres real (cada caso de R10, simultaneidade, check-in × cancelamento) e ponta a ponta por HTTP (página de gestão, vitrine, API, R13).

**Plataforma**: a da F01.

**Tipo de projeto**: serviço web único, páginas renderizadas no servidor.

**Metas de desempenho**: nenhuma além do brief; o check-in responde na hora, com a mensagem na mesma página.

**Restrições**: mensagens exatas e ordem de R10; uma única `Entrada liberada` por ingresso (FR-004); ordem de travas evento → ingresso (wave paralela); fronteira com a F06 (spec, "Fronteira com a F06").

**Escala/Escopo**: `GET /organizador/eventos/:id` (muda) e `POST /organizador/eventos/:id/checkin` ([contracts/paginas.md](contracts/paginas.md)).

## Verificação da constitution (Constitution Check)

| Princípio | Como este plano o atende | Situação |
|---|---|---|
| I. O brief é a fonte | As cinco mensagens de R10 ao pé da letra, na ordem; spec e contrato citam F05-AC1 a AC7, X-F02-F05-1 e 2, X-F03-F05-1, X-F04-F05-1 e R04, R09, R10, R11, R13. O que o brief deixa aberto (campo em evento cancelado, normalização do código) está nos Esclarecimentos | Passa |
| II. Lotação garantida pelo banco | A F05 não mexe em vagas nem em status | Passa (não se aplica) |
| III. Trabalho depois da resposta é durável | O check-in é síncrono; não deixa trabalho para depois | Passa (não se aplica) |
| IV. Testes contra o real | Integração contra o Postgres real, inclusive dois check-ins simultâneos e check-in × cancelamento; ponta a ponta por HTTP com as mensagens literais | Passa |
| V. Simples e no escopo | Sem migração, sem dependência, sem desfazer check-in nem leitor de código | Passa |
| Stack e restrições | Sem mudança de versão | Passa |
| Fluxo de trabalho | Spec, plano e contrato na `main` antes da wave; avaliação por agente separado | Passa |

Conferida de novo depois do desenho da Fase 1: sem violação, a tabela de complexidade fica vazia.

## Consome e Provê (Consumes / Provides)

| Item (da spec) | Direção | Feature | Onde no código / interface |
|---|---|---|---|
| Status do evento e página de gestão, com a barreira de dono | consome | F02 | `buscarDoOrganizador` (`src/eventos/repositorio.ts`), `rotasDoOrganizador` (`src/eventos/rotas-organizador.ts`), `views/organizador/evento.eta`, `STATUS_QUE_PERMITEM` (`src/eventos/acoes.ts`) |
| Ingressos da vitrine (código, evento, status, `checked_in`) | consome | F03 | tabela `ingressos`; `emTransacao` (`src/banco/transacao.ts`) |
| Ingressos da API e a consulta com `checkedIn` | consome | F04 | `GET /api/partner/tickets/{ticketId}` lê `checked_in` a cada chamada |
| Marcação `checked_in` | provê | F07 | coluna `ingressos.checked_in`, escrita só por `fazerCheckin` |

## Critérios cross-feature (Cross-Feature Criteria)

| ID | Teste (arquivo) | O que o teste monta e observa |
|---|---|---|
| X-F02-F05-1 | `tests/ponta-a-ponta/checkin-pagina.test.ts` | página de gestão com o campo; código de ingresso de outro evento → `Ingresso inválido para este evento` |
| X-F02-F05-2 | `tests/ponta-a-ponta/checkin-cancelado.test.ts` | cancelar pela rota de gestão; check-in de um confirmado → `Evento cancelado` |
| X-F03-F05-1 | `tests/ponta-a-ponta/checkin-pagina.test.ts` | compras na vitrine `0001` (esperar `confirmado`) e `0003` → `Entrada liberada` e `Ingresso não confirmado` |
| X-F04-F05-1 | `tests/ponta-a-ponta/checkin-pagina.test.ts` | compras pela API `0001` e `0004`; check-in → `Entrada liberada` (consulta com `checkedIn` `true`) e `Ingresso não confirmado` |
| X-F05-F07-1 | `tests/integracao/checkin.test.ts` | depois de `liberado`, `checked_in` verdadeiro e `status` `confirmed` |

## Estrutura do projeto (Project Structure)

### Documentação (desta feature)

```text
specs/005-checkin/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/paginas.md
├── checklists/requirements.md
├── contrato.md          # contrato de avaliação
└── tasks.md             # /speckit-tasks
```

### Código-fonte (raiz do repositório)

```text
src/
├── checkin/
│   ├── checkin.ts          # normalizarCodigo; fazerCheckin(pool, eventoId, codigo) → resultado
│   └── mensagens.ts        # resultado → texto exato de R10
├── eventos/
│   ├── acoes.ts            # (muda) checkin: ["publicado", "cancelado"]
│   └── rotas-organizador.ts # (muda) POST /eventos/:id/checkin; gestao(...) recebe a mensagem
views/
└── organizador/evento.eta  # (muda) formulário de check-in e a mensagem abaixo do campo
tests/
├── unidade/{checkin-codigo,acoes-evento}.test.ts   # acoes-evento já existe e ganha o caso checkin
├── integracao/checkin.test.ts
└── ponta-a-ponta/
    ├── apoio-checkin.ts            # fazer check-in por HTTP e ler a mensagem da página
    ├── checkin-pagina.test.ts      # Histórias 1 a 3, X-F02-F05-1, X-F03-F05-1, X-F04-F05-1
    ├── checkin-cancelado.test.ts   # História 4, X-F02-F05-2
    └── checkin-acesso.test.ts      # História 5 (R13)
```

O `AGENTS.md` ganha, no mapa, `checkin/` na lista de módulos. Fora do escopo desta feature (são da F06): `src/servidor.ts`, `subirApp`, `src/cancelamento/`.

**Decisão de estrutura**: núcleo em `src/checkin/` (pasta própria, decisão da wave); a rota fica com as outras ações da página de gestão, porque precisa da mesma barreira de dono e da mesma renderização da página (research §4).

## Fronteiras com a F06 e a F07

| Ponto | Dono | Como as outras usam |
|---|---|---|
| `ingressos.checked_in` | F05 (único que escreve) | a F06 não muda; a F07 conta |
| `ingressos.status` | F03 e F06 | a F05 só lê |
| Ordem de travas evento → ingresso | F03 | a F05 trava o evento com `for share`; a F06 com `for update` |
| Página de gestão e `STATUS_QUE_PERMITEM` | F02, com a parte do check-in da F05 | a F06 não muda páginas; a F07 acrescenta o painel depois |

## Controle de complexidade (Complexity Tracking)

Sem violações.
