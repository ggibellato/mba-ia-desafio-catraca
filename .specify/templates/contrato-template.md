# Contrato da feature: [F0N — nome da feature]

**Feature no PRD**: [F0N], em `docs/PRD.md` | **Spec**: `specs/[###-nome]/spec.md` | **Plano**: `specs/[###-nome]/plan.md`

<!--
  O contrato é o acordo entre quem implementa e quem avalia: é o que o avaliador vai exercitar.
  - Cada item é verificável por um comando ou por um efeito observável no produto (página,
    resposta HTTP, `docker ps`), nunca pela leitura do código.
  - Cada critério da feature no PRD (F0N-ACn) aparece no mapeamento com pelo menos um item.
  - Cada critério cross-feature (X-…) que cabe a esta feature aparece no mapeamento.
  - Mensagens, status, rotas e códigos ao pé da letra do brief.
  - Depois que a feature entra em avaliação, mudar o contrato exige uma nova avaliação.
-->

## Pré-requisitos de ambiente

- **Ambiente**: [ex.: produto no ar pelo comando de subida do `AGENTS.md`; nada além de Docker, Git e Node.js LTS]
- **Dados**: [ex.: seed carregada (organizador A, organizador B, participante, chave de parceiro); outros dados que o avaliador cria nos itens]
- **Endereços e variáveis**: [ex.: `$WEB`, `$API`, `$KEY`, como no README]
- **Estado inicial**: [ex.: banco recém-subido; nenhum evento além dos criados nos itens]

## Itens verificáveis

| Item | O que fazer (comando ou ação) | Resultado esperado (observável) |
|---|---|---|
| C1 | [ex.: `curl -s -o /dev/null -w "%{http_code}" "$WEB"`] | [ex.: `200`] |
| C2 | [ação na interface, passo a passo] | [o que aparece, com o texto literal] |

## Mapeamento critério → itens

| Critério do PRD | Itens que o cobrem |
|---|---|
| [F0N-AC1] | [C1] |
| [F0N-AC2] | [C2, C3] |
| [X-F0M-F0N-1] | [C7] |
