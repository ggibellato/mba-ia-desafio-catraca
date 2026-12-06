# Checklist de qualidade da especificação: Check-in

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

- Os textos das cinco mensagens de R10 e os nomes "Código do ingresso" e "Fazer check-in" são requisitos do brief e do PRD; por isso aparecem na spec.
- Os sete F05-AC estão nos cenários: AC1 na História 1; AC2 na 2; AC3, AC4 e AC5 na 3; AC6 e AC7 na 4.
- Os quatro critérios cross-feature em que a F05 é consumidora (X-F02-F05-1 e 2, X-F03-F05-1, X-F04-F05-1) estão nas Histórias 1, 3 e 4 e serão cobrados no contrato da F05; o X-F05-F07-1 fica no da F07.
- A fronteira com a F06 (wave paralela) está numa seção própria de Consome e Provê.
- Os dois marcadores (campo em evento cancelado; normalização do código) foram resolvidos nos Esclarecimentos.
