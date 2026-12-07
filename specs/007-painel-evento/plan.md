# Plano de implementação: Painel do evento

**Branch**: `007-painel-evento` | **Data**: 2026-12-07 | **Spec**: [spec.md](spec.md)

**Entrada**: especificação da feature em `/specs/007-painel-evento/spec.md`

## Resumo (Summary)

O painel entra na página de gestão do evento como um bloco "Painel" com os seis números de R12, em qualquer status do evento. O núcleo `calcularPainel` (módulo próprio `src/painel/`) lê, num único comando, o evento e as contagens dos ingressos dele por status, para os seis números saírem do mesmo instante; Vagas disponíveis usa a regra de R05 que já existe (`vagasDisponiveis`) e a receita, o formatador de reais que já existe (`formatarPreco`). A página de gestão calcula o painel em toda renderização, atrás da barreira de dono que já existe. Sem migração, sem escrita e sem dependência nova. As escolhas e o porquê estão em [research.md](research.md).

## Contexto técnico (Technical Context)

**Linguagem/Versão**: TypeScript 7.0.2 sobre Node.js 26.14.0, sem build.

**Dependências principais**: as da F01 (Fastify 5.12.8, Eta 4.6.1 com `@fastify/view`, `pg` 8.23.1). Nenhuma nova.

**Armazenamento**: PostgreSQL 18.7; nenhuma migração. Só leitura ([data-model.md](data-model.md)).

**Testes**: Vitest 5.1.2: unidade (montagem do painel), integração contra o Postgres real (cada número, receita com dois preços, cancelado, invariante das vagas) e ponta a ponta por HTTP (página de gestão, R13 e os seis critérios cross-feature).

**Plataforma**: a da F01.

**Tipo de projeto**: serviço web único, páginas renderizadas no servidor.

**Metas de desempenho**: o painel reflete 30 compras simultâneas pela API em até 10 s (X-F04-F07-1); a página carrega com uma consulta a mais.

**Restrições**: rótulos exatos de R12; os seis números do mesmo instante (FR-012); só o dono vê (R13).

**Escala/Escopo**: `GET /organizador/eventos/:id` e as outras respostas que mostram a página de gestão (mudam) ([contracts/paginas.md](contracts/paginas.md)).

## Verificação da constitution (Constitution Check)

| Princípio | Como este plano o atende | Situação |
|---|---|---|
| I. O brief é a fonte | Rótulos e definições de R12 ao pé da letra; spec e contrato citam F07-AC1 a AC5, os seis X-…-F07 e R03, R04, R05, R12, R13. O que o brief deixa aberto (painel no rascunho, milhar) está nos Esclarecimentos | Passa |
| II. Lotação garantida pelo banco | A F07 só lê; Vagas disponíveis segue R05 com a mesma função da vitrine e da API | Passa (não se aplica) |
| III. Trabalho depois da resposta é durável | O painel é lido na hora; não deixa trabalho para depois | Passa (não se aplica) |
| IV. Testes contra o real | Integração contra o Postgres real; ponta a ponta por HTTP, inclusive 30 compras simultâneas pela API e a propagação com tempo real | Passa |
| V. Simples e no escopo | Sem migração, sem contador novo, sem atualização em tempo real; reusa `vagasDisponiveis` e `formatarPreco` | Passa |
| Stack e restrições | Sem mudança de versão | Passa |
| Fluxo de trabalho | Spec, plano e contrato na `main` antes da implementação; avaliação por agente separado | Passa |

Conferida de novo depois do desenho da Fase 1: sem violação, a tabela de complexidade fica vazia.

## Consome e Provê (Consumes / Provides)

| Item (da spec) | Direção | Feature | Onde no código / interface |
|---|---|---|---|
| Evento (lotação, status) e página de gestão, com a barreira de dono | consome | F02 | `eventos.lotacao`, `eventos.status`; `buscarDoOrganizador` e `gestao(...)` (`src/eventos/rotas-organizador.ts`), `views/organizador/evento.eta` |
| Ingressos da vitrine (status, preço pago) e vagas disponíveis | consome | F03 | `ingressos.status`, `ingressos.preco_pago`; `vagasDisponiveis` (`src/ingressos/vagas.ts`) |
| Ingressos da API | consome | F04 | os mesmos registros de `ingressos` (canal `api`), contados sem distinção |
| Marcação de check-in | consome | F05 | `ingressos.checked_in` |
| Ingressos `refunded` e `cancelled` | consome | F06 | `ingressos.status`, escrito pela propagação (`src/cancelamento/propagacao.ts`) |

## Critérios cross-feature (Cross-Feature Criteria)

| ID | Teste (arquivo) | O que o teste monta e observa |
|---|---|---|
| X-F02-F07-1 | `tests/ponta-a-ponta/painel-acesso.test.ts` | o bloco "Painel" na página de gestão do dono; o organizador B no endereço do evento de A → `404` sem nenhum rótulo do painel |
| X-F03-F07-1 | `tests/ponta-a-ponta/painel-pagina.test.ts` | compras na vitrine com `0001`, `0002` e `0003`; Confirmados, Pendentes, Vagas disponíveis e Receita batem com a contagem por status no banco |
| X-F04-F07-1 | `tests/ponta-a-ponta/painel-concorrencia.test.ts` | 30 compras simultâneas pela API num evento de lotação 5 com `0001`; em até 10 s, Confirmados 5 e Vagas disponíveis 0 |
| X-F04-F07-2 | `tests/ponta-a-ponta/painel-pagina.test.ts` | um confirmado da vitrine e um da API a R$ 100,00, preço para R$ 150,00, um terceiro pela API; Confirmados 3 e Receita R$ 350,00 |
| X-F05-F07-1 | `tests/ponta-a-ponta/painel-pagina.test.ts` | check-in de um confirmado (`Entrada liberada`); Check-ins 1 e Confirmados igual |
| X-F06-F07-1 | `tests/ponta-a-ponta/painel-cancelamento.test.ts` | um confirmado e um pendente; cancelar; depois da propagação: Confirmados 0, Pendentes 0, Check-ins 0, Vagas disponíveis 0, Receita R$ 0,00, Estornados 1 |

A consistência entre os seis números (FR-012) é garantida pelo desenho, a consulta única (research §1), e não tem teste próprio: provocar a leitura no meio de uma escrita de forma determinística exigiria travas que o painel não usa. Os testes de T010 (30 compras simultâneas) e T012 (propagação) a exercitam indiretamente.

## Estrutura do projeto (Project Structure)

### Documentação (desta feature)

```text
specs/007-painel-evento/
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
├── painel/
│   └── painel.ts            # calcularPainel(pool, eventoId) → Painel; montarPainel(contagens) para exibir
└── eventos/
    └── rotas-organizador.ts # (muda) gestao(...) calcula o painel em toda renderização
views/
└── organizador/evento.eta   # (muda) bloco "Painel" com os seis pares <dt>/<dd>
tests/
├── unidade/painel.test.ts
├── integracao/painel.test.ts
└── ponta-a-ponta/
    ├── apoio-painel.ts             # ler os seis números da página de gestão
    ├── painel-pagina.test.ts       # Histórias 1, 2 e 4 (check-in); X-F03, X-F04-2, X-F05
    ├── painel-concorrencia.test.ts # História 3; X-F04-F07-1
    ├── painel-cancelamento.test.ts # História 4 (cancelamento); X-F06-F07-1
    └── painel-acesso.test.ts       # História 5; X-F02-F07-1, R13
```

O `AGENTS.md` ganha, no mapa, `painel/` na lista de módulos.

**Decisão de estrutura**: núcleo em `src/painel/` (módulo próprio por domínio, como `checkin/` e `cancelamento/`); a renderização continua com a página de gestão, que já tem a barreira de dono (research §4).

## Controle de complexidade (Complexity Tracking)

Sem violações.
