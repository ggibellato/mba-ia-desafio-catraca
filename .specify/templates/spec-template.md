# Especificação da feature: [NOME DA FEATURE]

**Feature no PRD**: [F0N — nome, como em `docs/PRD.md`]

**Branch**: `[###-nome-da-feature]`

**Criada em**: [DATA]

**Situação**: Rascunho

**Entrada**: descrição: "$ARGUMENTS"

## Cenários de uso e testes (User Scenarios & Testing) *(obrigatória)*

<!--
  As histórias são jornadas ordenadas por prioridade (P1 é a mais importante).
  Cada história é testável sozinha DENTRO desta feature, contando que as features das quais
  ela depende (seção Consome e Provê) já estão na `main`. O que só se verifica junto com outra
  feature vai para a seção Critérios cross-feature, não para cá.
  Mensagens, status, rotas e campos do brief entram ao pé da letra.
-->

### História 1 - [Título curto] (Prioridade: P1)

[A jornada em linguagem simples]

**Por que esta prioridade**: [o valor e o motivo da prioridade]

**Teste independente**: [como testar só esta história, ex.: "abrir a vitrine com um evento publicado e ver ..."]

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** [estado inicial], **quando** [ação], **então** [resultado esperado] ([F0N-ACn], [Rnn])
2. **Dado** [estado inicial], **quando** [ação], **então** [resultado esperado] ([F0N-ACn])

---

### História 2 - [Título curto] (Prioridade: P2)

[A jornada em linguagem simples]

**Por que esta prioridade**: [o valor e o motivo da prioridade]

**Teste independente**: [como testar só esta história]

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** [estado inicial], **quando** [ação], **então** [resultado esperado] ([F0N-ACn])

---

[Mais histórias, se necessário, cada uma com prioridade]

### Casos de borda (Edge Cases)

- O que acontece quando [condição de limite]?
- Como o sistema trata [cenário de erro]?

## Consome e Provê (Consumes / Provides) *(obrigatória)*

<!--
  Copiado do bloco Consome/Provê desta feature no PRD, com os mesmos IDs. É o acordo com as
  outras features: o que esta usa pronto e o que ela entrega para as próximas. Não invente
  item que o PRD não tem; se faltar algo, a correção é no PRD.
-->

### Consome

| De | O quê | Critério do PRD que o verifica |
|---|---|---|
| [F0N] | [capacidade ou dado, ex.: "sessão do organizador"] | [X-F0N-F0M-n] |

### Provê

| O quê | Usado por | Critério do PRD que o verifica |
|---|---|---|
| [capacidade ou dado] | [F0M, F0K] | [F0N-ACn / X-F0N-F0M-n] |

## Requisitos (Requirements) *(obrigatória)*

### Requisitos funcionais (Functional Requirements)

- **FR-001**: O sistema DEVE [capacidade específica] ([F0N-ACn], [Rnn])
- **FR-002**: O sistema DEVE [capacidade específica] ([F0N-ACn])
- **FR-003**: O [papel] DEVE conseguir [interação] ([F0N-ACn])

*Exemplo de requisito com dúvida:*

- **FR-004**: O sistema DEVE [capacidade] [NEEDS CLARIFICATION: o que o brief não diz]

### Entidades principais (Key Entities) *(se a feature envolve dados)*

- **[Entidade 1]**: [o que representa e os atributos principais, sem implementação]
- **[Entidade 2]**: [o que representa e a relação com outras entidades]

## Critérios cross-feature (Cross-Feature Criteria) *(obrigatória)*

<!--
  Todos os critérios X-… do PRD que envolvem esta feature, como consumidora ou provedora,
  copiados com o ID. Cada um diz o papel desta feature e como ele é verificado de ponta a
  ponta pelo produto (não por chamada interna). Cada um é item obrigatório do contrato de pelo
  menos uma das features envolvidas: o da que o executa de ponta a ponta, em geral a consumidora,
  porque a provedora é avaliada antes de a consumidora existir. "Como verificar" diz em qual contrato.
-->

| ID | Critério (como no PRD) | Papel desta feature | Como verificar |
|---|---|---|---|
| [X-F0N-F0M-n] | [texto do critério] | [provê / consome] | [passos pelo produto: página, API, `curl`] |

## Critérios de sucesso (Success Criteria) *(obrigatória)*

### Resultados mensuráveis (Measurable Outcomes)

- **SC-001**: [métrica mensurável do brief, ex.: "confirmada em até 5 segundos com o cartão final `0001`"]
- **SC-002**: [métrica mensurável]

## Premissas (Assumptions)

- [Premissa sobre escopo, ex.: "atualização em tempo real está fora de escopo; recarregar a página basta"]
- [Dependência de outra feature já na `main`]
