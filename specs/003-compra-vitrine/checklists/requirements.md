# Checklist de qualidade da especificação: Compra na vitrine

**Objetivo**: validar que a especificação está completa e com qualidade antes do planejamento
**Criada em**: 2026-12-05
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

- Os nove F03-AC estão nos cenários: AC1, AC2, AC7 e AC9 na História 1; AC3 e AC5 na 2; AC4 e AC8 na 3; AC6 na 5.
- Os quatro critérios cross-feature em que a F03 é consumidora (X-F01-F03-1, X-F02-F03-1 a 3) estão nas Histórias 1, 4 e 6 e serão cobrados no contrato da F03; os seis em que ela é provedora ficam nos contratos de F04 a F07.
- "Sem esperar o gateway" (R06) virou o SC-001 medido com o cartão final `0003`, que leva mais de 30 segundos: se a compra espera o gateway, a diferença é evidente.
- O mecanismo da garantia de lotação (constitution, princípio II) e do trabalho durável (princípio III) é do plano; a spec só exige o comportamento (FR-008, FR-013).
- `/speckit-clarify`: uma pergunta (organizador na página do evento na vitrine), resolvida nos Esclarecimentos; o formato do código do ingresso fica para o plano (o brief só exige unicidade, R09).
