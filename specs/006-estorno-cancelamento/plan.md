# Plano de implementação: Estorno e cancelamento de ingressos

**Branch**: `006-estorno-cancelamento` | **Data**: 2026-12-06 | **Spec**: [spec.md](spec.md)

**Entrada**: especificação da feature em `/specs/006-estorno-cancelamento/spec.md`

## Resumo (Summary)

Um laço no processo da aplicação, a cada segundo, procura eventos cancelados que ainda têm ingressos pendentes ou confirmados e os propaga: numa transação por evento, trava o evento, muda todos os ingressos com um único `UPDATE` condicional (`confirmed` → `refunded`, `pending` → `cancelled`) e devolve as vagas no mesmo passo. A "propagação pendente" não é guardada à parte: é derivada do banco, então um reinício só retoma de onde parou. O mecanismo de repetição do laço é extraído do laço do gateway (F03) para um módulo comum, usado pelos dois. Nada muda nas páginas nem na API: os rótulos e os valores de status já existem. Sem migração e sem dependência nova. As escolhas e o porquê estão em [research.md](research.md).

## Contexto técnico (Technical Context)

**Linguagem/Versão**: TypeScript 7.0.2 sobre Node.js 26.14.0, sem build.

**Dependências principais**: as da F01 (`pg` 8.23.1, Fastify 5.12.8). Nenhuma nova.

**Armazenamento**: PostgreSQL 18.7; nenhuma migração. Escreve `ingressos.status` e `eventos.vagas_ocupadas` ([data-model.md](data-model.md)).

**Testes**: Vitest 5.1.2: integração contra o Postgres real (cada transição, 300 ingressos, propagação simultânea, resposta tardia do gateway, reinício, regressão do laço do gateway) e ponta a ponta por HTTP (vitrine e API, com o gateway encurtado e a propagação a cada 200 ms).

**Plataforma**: a da F01.

**Tipo de projeto**: serviço web único, com laços de fundo no mesmo processo.

**Metas de desempenho**: do brief: tudo propagado em até 10 s depois do cancelamento (R11), inclusive com centenas de ingressos (SC-005: 300); laço a cada 1 s, primeira volta imediata.

**Restrições**: R11 (irreversível, resposta tardia não muda nada); princípio II (vaga devolvida na mesma transação); princípio III (trabalho no banco, laço no processo); ordem de travas evento → ingresso (wave paralela); fronteira com a F05.

**Escala/Escopo**: nenhuma rota nova ([contracts/efeitos.md](contracts/efeitos.md)).

## Verificação da constitution (Constitution Check)

| Princípio | Como este plano o atende | Situação |
|---|---|---|
| I. O brief é a fonte | Status `refunded` e `cancelled`, rótulos estornado e cancelado, prazo de 10 s, como no brief e no PRD; spec e contrato citam F06-AC1 a AC3, X-F02-F06-1, X-F03-F06-1, X-F04-F06-1 e 2 e R08, R11 | Passa |
| II. Lotação garantida pelo banco | A propagação devolve `vagas_ocupadas` na mesma transação que muda os status; o invariante pendentes + confirmados continua | Passa |
| III. Trabalho depois da resposta é durável | O que falta é derivado do banco (evento cancelado com ingressos pendentes/confirmados) e executado por um laço no processo; reinício retoma; resposta do gateway só muda ingresso pendente de evento não cancelado (laço da F03, inalterado) | Passa |
| IV. Testes contra o real | Integração contra o Postgres real, inclusive propagação simultânea e 300 ingressos; ponta a ponta por HTTP pela vitrine e pela API; provas por mutação | Passa |
| V. Simples e no escopo | Sem tabela nova, sem fila, sem serviço a mais; um laço no mesmo processo, que reaproveita o mecanismo do laço do gateway | Passa |
| Stack e restrições | Sem mudança de versão | Passa |
| Fluxo de trabalho | Spec, plano e contrato na `main` antes da wave; avaliação por agente separado | Passa |

Conferida de novo depois do desenho da Fase 1: sem violação, a tabela de complexidade fica vazia.

## Consome e Provê (Consumes / Provides)

| Item (da spec) | Direção | Feature | Onde no código / interface |
|---|---|---|---|
| Status do evento e o cancelamento | consome | F02 | `eventos.status`; `cancelar` (`src/eventos/repositorio.ts`) e `POST /organizador/eventos/:id/cancelar`, sem mudança |
| Ingressos (status), vagas e a regra do gateway | consome | F03 | `ingressos.status`, `eventos.vagas_ocupadas`; `aplicarRespostasVencidas` (`src/ingressos/laco-gateway.ts`) já pula evento cancelado e ingresso fora de `pending` |
| Ingressos da API e a consulta | consome | F04 | `GET /api/partner/tickets/{ticketId}` lê o status a cada chamada |
| Ingressos `refunded` e `cancelled`, vagas devolvidas | provê | F07 | `ingressos.status`, `eventos.vagas_ocupadas` |

## Critérios cross-feature (Cross-Feature Criteria)

| ID | Teste (arquivo) | O que o teste monta e observa |
|---|---|---|
| X-F02-F06-1 | `tests/ponta-a-ponta/cancelamento-vitrine.test.ts` | cancelar pela rota de gestão; em até 10 s, zero ingressos `pending`/`confirmed` do evento |
| X-F03-F06-1 | `tests/ponta-a-ponta/cancelamento-vitrine.test.ts` | vitrine `0001` (esperar confirmado) e `0003`; cancelar; "estornado" e "cancelado" em "Meus ingressos"; depois do tempo do gateway, os mesmos |
| X-F04-F06-1 | `tests/ponta-a-ponta/cancelamento-api.test.ts` | API T5 `0003` e T6 `0001` (esperar `confirmed`); cancelar; `cancelled` e `refunded` em até 10 s; T5 igual depois do tempo do gateway |
| X-F04-F06-2 | `tests/ponta-a-ponta/cancelamento-api.test.ts` | compra `0001` e cancelamento imediato; `cancelled` e continua depois do tempo do gateway |
| X-F06-F07-1 | `tests/integracao/propagacao.test.ts` | depois da propagação, contagem por status e `vagas_ocupadas` zero |

## Estrutura do projeto (Project Structure)

### Documentação (desta feature)

```text
specs/006-estorno-cancelamento/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/efeitos.md
├── checklists/requirements.md
├── contrato.md          # contrato de avaliação
└── tasks.md             # /speckit-tasks
```

### Código-fonte (raiz do repositório)

```text
src/
├── banco/
│   └── laco-periodico.ts     # novo: iniciarLacoPeriodico(volta, { intervaloMs, aoFalhar }) → parar()
├── cancelamento/
│   ├── propagacao.ts         # propagarCancelamento(pool, eventoId); propagarCancelamentosPendentes(pool)
│   └── laco-propagacao.ts    # iniciarLacoDaPropagacao(pool, { intervaloMs = 1000, aoFalhar })
├── ingressos/
│   └── laco-gateway.ts       # (muda) usa iniciarLacoPeriodico; mesmo comportamento
└── servidor.ts               # (muda) inicia e para o laço da propagação
tests/
├── integracao/
│   ├── laco-periodico.test.ts    # agenda, não sobrepõe voltas, para esperando a volta atual
│   └── propagacao.test.ts
└── ponta-a-ponta/
    ├── apoio-http.ts             # (muda) subirApp inicia e para o laço da propagação (intervalo 200 ms)
    ├── apoio-cancelamento.ts     # contagem por status de um evento; esperar sem pendentes/confirmados
    ├── cancelamento-vitrine.test.ts
    └── cancelamento-api.test.ts
```

O `AGENTS.md` ganha, no mapa, `cancelamento/` na lista de módulos e uma linha para o laço da propagação. Fora do escopo desta feature (são da F05): `src/checkin/`, `src/eventos/acoes.ts`, `src/eventos/rotas-organizador.ts`, `views/organizador/evento.eta`.

**Decisão de estrutura**: núcleo em `src/cancelamento/` (pasta própria, decisão da wave). O mecanismo de repetir sai do laço do gateway para `src/banco/laco-periodico.ts`, porque dois laços com o mesmo agendamento copiado seriam duplicação; o laço do gateway só troca o agendamento próprio pela chamada, sem mudar o que ele faz em cada volta.

## Fronteiras com a F05 e a F07

| Ponto | Dono | Como as outras usam |
|---|---|---|
| `ingressos.status` depois do cancelamento | F06 | a F05 só lê (e decide "evento cancelado" pelo evento); a F07 conta `refunded` como Estornados |
| `ingressos.checked_in` | F05 | a F06 não toca |
| `eventos.vagas_ocupadas` | F03, com a F06 devolvendo na propagação | a F07 mostra as vagas disponíveis (zero em evento cancelado) |
| `src/servidor.ts`, `subirApp` | F06 (na wave) | a F05 não mexe |
| `src/banco/laco-periodico.ts` | F06 | o laço do gateway (F03) passa a usá-lo |

## Controle de complexidade (Complexity Tracking)

Sem violações.
