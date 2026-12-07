# Modelo de dados: Painel do evento

A F07 não cria tabela, coluna nem migração, e não escreve nada. Ela lê campos que as outras features gravam.

## Campos lidos

| Tabela.coluna | Dona | Uso na F07 |
|---|---|---|
| `eventos.id` | F02 | o evento da página de gestão (já conferido como do organizador logado) |
| `eventos.status` | F02 | `cancelado` → Vagas disponíveis 0 (R05) |
| `eventos.lotacao` | F02 (a F03 impede ficar menor que as vagas ocupadas) | base de Vagas disponíveis |
| `ingressos.evento_id` | F03 | junta os ingressos ao evento |
| `ingressos.status` | F03 (compra e gateway) e F06 (propagação) | separa os números |
| `ingressos.checked_in` | F05 | Check-ins |
| `ingressos.preco_pago` | F03 (o preço vigente no momento da compra, em centavos) | Receita |

## Painel (calculado, não guardado)

| Número | Definição (R12) | Consulta |
|---|---|---|
| Confirmados | ingressos confirmados, inclusive os que já passaram pelo check-in | `status = 'confirmed'` |
| Pendentes | ingressos pendentes | `status = 'pending'` |
| Check-ins | ingressos confirmados que já passaram pelo check-in | `status = 'confirmed' and checked_in` |
| Vagas disponíveis | lotação menos pendentes e confirmados; em evento cancelado, 0 (R05) | `vagasDisponiveis({ status, lotacao, vagasOcupadas: pendentes + confirmados })` |
| Receita | soma do valor pago pelos confirmados, com o preço vigente em cada compra (R03) | `sum(preco_pago)` com `status = 'confirmed'`; 0 sem confirmados; exibida com `formatarPreco` |
| Estornados | ingressos estornados | `status = 'refunded'` |

Ingressos `declined` e `cancelled` não entram em nenhum número.

## Regras

- **Mesmo instante**: os seis números saem de um único comando (pesquisa, decisão 1); nunca se contradizem.
- **Invariante conferido**: `pendentes + confirmados` = `eventos.vagas_ocupadas` (mantido pela compra da F03 e pela propagação da F06); o teste de integração confere.
- **Valores possíveis**: todos inteiros ≥ 0; Vagas disponíveis ≤ lotação; Check-ins ≤ Confirmados.
