# Plano de implementação: [FEATURE]

**Branch**: `[###-nome-da-feature]` | **Data**: [DATA] | **Spec**: [link]

**Entrada**: especificação da feature em `/specs/[###-nome-da-feature]/spec.md`

**Nota**: este modelo é preenchido pelo comando `/speckit-plan`.

## Resumo (Summary)

[Da spec: o requisito principal + a abordagem técnica da pesquisa]

## Contexto técnico (Technical Context)

<!--
  A stack está fixada na constitution (`.specify/memory/constitution.md`): só registre aqui
  o que esta feature usa dela e o que acrescenta, com o motivo.
-->

**Linguagem/Versão**: [ex.: TypeScript sobre Node.js 26.14.0]

**Dependências principais**: [ex.: Fastify 5.12.8, Eta 4.6.1, pg 8.23.1]

**Armazenamento**: [ex.: PostgreSQL 18.7; tabelas que esta feature cria ou altera]

**Testes**: [ex.: Vitest 5.1.2 — unidade, integração contra o Postgres real, ponta a ponta por HTTP]

**Plataforma**: [ex.: servidor Linux em container]

**Tipo de projeto**: [ex.: serviço web, páginas renderizadas no servidor + API]

**Metas de desempenho**: [do brief, ex.: "confirmado em até 5 s", "propagação em até 10 s" ou N/A]

**Restrições**: [ex.: R07 sob compras simultâneas; trabalho depois da resposta durável]

**Escala/Escopo**: [ex.: páginas e rotas desta feature]

## Verificação da constitution (Constitution Check)

*GATE: passa antes da Fase 0 de pesquisa; conferir de novo depois do desenho da Fase 1.*

[Gates derivados da constitution]

## Consome e Provê (Consumes / Provides)

<!--
  Para cada item da seção Consome e Provê da spec: onde ele está ou vai estar no código
  (módulo, tabela, rota, função) e a interface usada. Consumir é usar o que a feature
  provedora já entregou na `main`, sem reimplementar.
-->

| Item (da spec) | Direção | Feature | Onde no código / interface |
|---|---|---|---|
| [capacidade ou dado] | [consome / provê] | [F0N] | [ex.: `src/ingressos/repositorio.ts`, `ocuparVagaOuRecusar()`] |

## Critérios cross-feature (Cross-Feature Criteria)

<!--
  Para cada critério X-… da spec: o teste automatizado que o cobre e o que ele monta e
  observa pelo produto.
-->

| ID | Teste (arquivo) | O que o teste monta e observa |
|---|---|---|
| [X-F0N-F0M-n] | [ex.: `tests/integracao/...test.ts`] | [ex.: "cancela o evento e confere o check-in"] |

## Estrutura do projeto (Project Structure)

### Documentação (desta feature)

```text
specs/[###-feature]/
├── plan.md              # Este arquivo (saída do /speckit-plan)
├── research.md          # Saída da Fase 0 (/speckit-plan)
├── data-model.md        # Saída da Fase 1 (/speckit-plan)
├── quickstart.md        # Saída da Fase 1 (/speckit-plan)
├── contracts/           # Saída da Fase 1 (/speckit-plan): contratos de interface
└── tasks.md             # Saída da Fase 2 (/speckit-tasks, NÃO criado pelo /speckit-plan)
```

### Código-fonte (raiz do repositório)
<!--
  Troque a árvore abaixo pela estrutura concreta desta feature, com os caminhos reais.
  A constitution fixa um projeto só (um processo serve páginas e API).
-->

```text
src/
├── [módulo da feature]/
└── ...

tests/
├── unidade/
├── integracao/
└── ponta-a-ponta/
```

**Decisão de estrutura**: [a estrutura escolhida e os diretórios reais acima]

## Controle de complexidade (Complexity Tracking)

> **Preencha SÓ se a verificação da constitution tiver violações que precisam de justificativa**

| Violação | Por que é necessária | Alternativa mais simples rejeitada porque |
|----------|----------------------|-------------------------------------------|
| [ex.: dependência nova] | [necessidade atual] | [por que o que já existe não basta] |
