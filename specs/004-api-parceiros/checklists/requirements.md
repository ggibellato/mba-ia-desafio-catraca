# Checklist de qualidade da especificação: API de parceiros

**Objetivo**: validar que a especificação está completa e com qualidade antes do planejamento
**Criada em**: 2026-12-06
**Feature**: [spec.md](../spec.md)

## Qualidade do conteúdo

- [x] Sem detalhes de implementação (linguagens, frameworks, APIs)
- [x] Focada no valor para quem usa o produto e no negócio
- [x] Escrita para quem não é técnico
- [x] Todas as seções obrigatórias preenchidas

## Completude dos requisitos

- [x] Nenhum marcador [NEEDS CLARIFICATION] restante
- [x] Requisitos testáveis e sem ambiguidade
- [x] Critérios de sucesso mensuráveis
- [x] Critérios de sucesso sem tecnologia
- [x] Todos os cenários de aceite definidos
- [x] Casos de borda identificados
- [x] Escopo bem delimitado
- [x] Dependências e premissas identificadas

## Prontidão da feature

- [x] Todo requisito funcional tem critério de aceite claro
- [x] Os cenários cobrem os fluxos principais
- [x] A feature atende aos resultados mensuráveis dos critérios de sucesso
- [x] Nenhum detalhe de implementação vaza para a especificação

## Notas

- A feature é uma API de contrato fixo: rotas, campos, status HTTP e códigos de erro são o próprio requisito (brief, "API de parceiros (contrato fixo)"), por isso aparecem na spec. Linguagem, framework e banco ficam fora dela.
- Os dez F04-AC estão nos cenários: AC1 na História 1; AC2 e AC7 na 2; AC3, AC8, AC9 e AC10 na 3; AC4, AC5 e AC6 na 4.
- Os seis critérios cross-feature em que a F04 é consumidora (X-F01-F04-1, X-F02-F04-1 e 2, X-F03-F04-1 a 3) estão nas Histórias 1 a 4 e serão cobrados no contrato da F04; os cinco em que ela é provedora ficam nos contratos de F05, F06 e F07.
- "Sem esperar o gateway" (R06) virou o SC-002, medido com o cartão final `0003`, como na F03.
- O marcador do FR-015 (formato dos ids na API, que o brief deixa a cargo da implementação) foi resolvido nos Esclarecimentos: `evt_42` e `tkt_51`.
