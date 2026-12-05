# Plano de implementação: Gestão de eventos

**Branch**: `002-gestao-eventos` | **Data**: 2026-12-05 | **Spec**: [spec.md](spec.md)

**Entrada**: especificação da feature em `/specs/002-gestao-eventos/spec.md`

## Resumo (Summary)

A F02 cria o evento e tudo o que o organizador faz com ele antes das vendas: criar em rascunho, editar, publicar e cancelar de forma irreversível, cada ação conferindo dono e status no mesmo `UPDATE`. Preenche as páginas base da F01: a página inicial vira a vitrine com os eventos à venda e a área de organizador vira "Meus eventos". Cada evento ganha uma página pública na vitrine e uma página de gestão com endereço próprio, restrita ao organizador dono (R13). Sem dependência nova. As escolhas e o porquê estão em [research.md](research.md).

## Contexto técnico (Technical Context)

**Linguagem/Versão**: TypeScript 7.0.2 sobre Node.js 26.14.0, sem build (como na F01).

**Dependências principais**: as da F01 (Fastify 5.12.8, Eta 4.6.1 com `@fastify/view` 12.0.1, `@fastify/formbody` 9.0.2, `@fastify/cookie` 11.1.5, `pg` 8.23.1). Nenhuma nova.

**Armazenamento**: PostgreSQL 18.7; migração nova `002_eventos.sql` com a tabela `eventos` ([data-model.md](data-model.md)).

**Testes**: Vitest 5.1.2 — unidade (preço, data, validação), integração contra o Postgres real (migração, `check`s, ações condicionais) e ponta a ponta por HTTP (uma suíte por história e o X-F01-F02-1).

**Plataforma**: a da F01 (containers da aplicação e do banco, Docker Compose v2).

**Tipo de projeto**: serviço web único, páginas renderizadas no servidor.

**Metas de desempenho**: nenhuma além da F01; páginas sem consulta pesada (índices em `organizador_id` e em `status, inicio`).

**Restrições**: fuso único com deslocamento `-03:00`; preço exibido como `R$ 100,00` com espaço comum ([research.md](research.md), decisões 5 e 6).

**Escala/Escopo**: rotas `/`, `/eventos/:id` e `/organizador/eventos/…` ([contracts/paginas.md](contracts/paginas.md)).

## Verificação da constitution (Constitution Check)

| Princípio | Como este plano o atende | Situação |
|---|---|---|
| I. O brief é a fonte | Mensagens literais do PRD ("A data de início precisa estar no futuro", "Evento cancelado"); spec e contrato citam F02-AC1 a AC10, R01–R04, R11, R13; nada fora do brief (sem excluir, duplicar nem despublicar evento). | Passa |
| II. Lotação garantida pelo banco | A F02 não ocupa vagas. As ações sobre o evento seguem o mesmo padrão de `UPDATE` condicional; a coluna e a regra das vagas ficam para a F03, dona delas. | Passa |
| III. Trabalho depois da resposta é durável | Não se aplica: o cancelamento só grava status e momento; a propagação aos ingressos é da F06, que lê `cancelado_em` do banco. | N/A |
| IV. Testes contra o real | Integração e ponta a ponta contra o PostgreSQL real em container, nos gates. | Passa |
| V. Simples e no escopo | Nenhuma dependência nova; confirmação de cancelamento sem JavaScript; um módulo `eventos`. | Passa |
| Stack e restrições | Sem mudança de versão. | Passa |
| Fluxo de trabalho | Spec, plano e contrato entram na `main` por PR antes da implementação; avaliação por agente separado. | Passa |

Conferida de novo depois do desenho da Fase 1: sem violação, a tabela de complexidade fica vazia.

## Consome e Provê (Consumes / Provides)

| Item (da spec) | Direção | Feature | Onde no código / interface |
|---|---|---|---|
| Contas de organizador da seed, com papel | consome | F01 | `request.conta` (`src/sessao/sessao.ts`); `CONTAS_SEED` nos testes |
| Páginas base e barreira da área de organizador | consome | F01 | `views/layout.eta`, `views/inicio.eta`, `views/organizador/inicio.eta`; `exigirOrganizador` no plugin com prefixo `/organizador` |
| Evento (id, nome, início, local, lotação, preço vigente, status, `cancelado_em`, dono) | provê | F03, F04, F05, F06, F07 | tabela `eventos`; leituras em `src/eventos/repositorio.ts` |
| Vitrine e página do evento à venda | provê | F03 | `GET /` (`views/inicio.eta`), `GET /eventos/:id` (`views/evento.eta`) |
| Edição com validação de lotação | provê | F03 | `POST /organizador/eventos/:id/editar`; validação em `src/eventos/validacao.ts`, onde a F03 acrescenta a regra das vagas |
| Página de gestão restrita ao dono | provê | F05, F07 | `GET /organizador/eventos/:id` (`views/organizador/evento.eta`) |

## Critérios cross-feature (Cross-Feature Criteria)

O X-F01-F02-1 é cobrado no contrato e nos testes desta feature. Os demais têm a F02 como provedora e são cobrados nos contratos das consumidoras (spec, Critérios cross-feature); aqui os testes cobrem o que eles precisam da F02:

| ID | Teste (arquivo) | O que o teste monta e observa |
|---|---|---|
| X-F01-F02-1 | `tests/ponta-a-ponta/eventos-isolamento.test.ts` | organizador A cria evento; B não o vê na lista nem pelo endereço; participante e visitante não alcançam "Criar evento" |
| X-F02-F03-1, X-F02-F04-1 | `tests/ponta-a-ponta/eventos-vitrine.test.ts` | rascunho fora da vitrine, publicado dentro, com o preço vigente |
| X-F02-F03-2 | `tests/ponta-a-ponta/eventos-gestao.test.ts` | aumentar lotação é aceito (a recusa abaixo das vagas é da F03) |
| X-F02-F03-3, X-F02-F04-2, X-F02-F06-1, X-F02-F05-2 | `tests/ponta-a-ponta/eventos-cancelamento.test.ts` | cancelado sai da vitrine, a página pública mostra "Evento cancelado" sem compra, `cancelado_em` gravado |
| X-F02-F05-1, X-F02-F07-1 | `tests/ponta-a-ponta/eventos-isolamento.test.ts` | página de gestão com endereço próprio, invisível a outro organizador |

## Estrutura do projeto (Project Structure)

### Documentação (desta feature)

```text
specs/002-gestao-eventos/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/paginas.md
├── checklists/requirements.md
├── contrato.md          # contrato de avaliação (pré-requisitos, itens, mapeamento)
└── tasks.md             # /speckit-tasks
```

### Código-fonte (raiz do repositório)

```text
db/migracoes/
└── 002_eventos.sql             # tabela eventos, checks e índices
src/
├── app.ts                      # registra as rotas de eventos
├── eventos/
│   ├── datas.ts                # deslocamento -03:00; ler datetime-local; exibir DD/MM/AAAA HH:MM
│   ├── formato.ts              # preço: ler reais → centavos; exibir "R$ 100,00"
│   ├── validacao.ts            # formulário do evento → dados ou erros por campo
│   ├── repositorio.ts          # criar, listar, buscar, publicar, editar, cancelar (UPDATE condicional)
│   ├── rotas-vitrine.ts        # GET /, GET /eventos/:id
│   └── rotas-organizador.ts    # /organizador e /organizador/eventos/…
└── paginas/rotas.ts            # deixa de responder GET / e GET /organizador (passam ao módulo eventos)
views/
├── inicio.eta                  # vitrine com os cartões
├── evento.eta                  # página pública do evento
└── organizador/
    ├── inicio.eta              # "Meus eventos"
    ├── evento.eta              # página de gestão
    ├── evento-form.eta         # criar e editar
    └── cancelar.eta            # confirmação do cancelamento
tests/
├── unidade/{datas,formato,validacao-evento}.test.ts
├── integracao/eventos.test.ts
└── ponta-a-ponta/
    ├── apoio-eventos.ts        # entrar, criar, publicar e cancelar por HTTP; datas relativas
    ├── eventos-criacao.test.ts
    ├── eventos-vitrine.test.ts
    ├── eventos-gestao.test.ts
    ├── eventos-isolamento.test.ts
    └── eventos-cancelamento.test.ts
```

O teste `tests/ponta-a-ponta/area-organizador.test.ts` da F01 passa a procurar "Meus eventos" no lugar de "Seus eventos". O `AGENTS.md` ganha, no mapa, a linha do módulo `src/eventos/`.

**Decisão de estrutura**: módulo de domínio `eventos`, irmão de `contas` e `sessao` (como o plano da F01 previu). As rotas de `GET /` e `GET /organizador` saem de `src/paginas/rotas.ts` para o módulo `eventos`, que é quem tem os dados; `src/paginas/rotas.ts` fica com `/saude` e o 404 da área.

## Fronteiras com as próximas features

Para as features seguintes não disputarem os mesmos arquivos e regras:

| Ponto | Dono | Como as outras usam |
|---|---|---|
| Tabela `eventos` | F02 | leitura; a F03 acrescenta colunas próprias (vagas) por migração dela |
| Regra "lotação ≥ vagas ocupadas" | F03 | acrescentada em `src/eventos/validacao.ts` ou no `UPDATE` de edição, pela F03 |
| `views/evento.eta` (vitrine) | F02 | a F03 acrescenta a área de compra |
| `views/organizador/evento.eta` (gestão) | F02 | F05 e F07 acrescentam as seções de check-in e de painel |
| `cancelado_em` | F02 grava | a F06 usa para propagar; a F03 e a F04 recusam compra de evento cancelado |

## Controle de complexidade (Complexity Tracking)

Sem violações.
