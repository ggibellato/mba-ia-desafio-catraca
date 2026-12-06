# Modelo de dados: Estorno e cancelamento de ingressos

A F06 não cria tabela, coluna nem migração. Ela lê e escreve campos que já existem.

## Campos usados

| Tabela.coluna | Dona | Uso na F06 |
|---|---|---|
| `eventos.status` | F02 (a F02 escreve `cancelado`) | lido: só eventos `cancelado` são propagados; travado com `for update` durante a propagação |
| `eventos.cancelado_em` | F02 | não é necessário para decidir (o status basta); fica como registro do momento |
| `eventos.vagas_ocupadas` | F03 | **subtraído** do número de ingressos que saem de `pending`/`confirmed`, na mesma transação |
| `ingressos.status` | F03 (compra e gateway) e **F06** | `confirmed` → `refunded`; `pending` → `cancelled`; os demais não mudam |
| `ingressos.checked_in` | F05 | não é tocado |
| `ingressos.gateway_aprova`, `ingressos.gateway_responde_em` | F03 | não são tocados; o laço do gateway já não aplica resposta a ingresso de evento cancelado nem a ingresso fora de `pending` |

## Transições de status da F06

| De | Para | Quando |
|---|---|---|
| `confirmed` | `refunded` | o evento do ingresso está `cancelado` |
| `pending` | `cancelled` | o evento do ingresso está `cancelado` |
| `declined`, `cancelled`, `refunded` | — | nunca mudam pela F06 |

Depois da propagação, nenhum ingresso do evento está `pending` nem `confirmed`, e nenhuma outra transição volta um ingresso a esses status: um evento cancelado é irreversível (R11), não vende (F03, F04) e o laço do gateway o pula.

## Regras

- **Evento.vagas_ocupadas**: continua igual ao número de ingressos `pending` + `confirmed` do evento (invariante da F03); depois da propagação, zero.
- **Ingresso.status**: a F06 só escreve com `where status in ('pending', 'confirmed')`, então rodar a propagação duas vezes, ou em dois processos, muda cada ingresso uma vez só.
- **Ordem de travas**: evento antes dos ingressos, a mesma da compra, do gateway e do check-in.

## "Propagação pendente" (derivada, não guardada)

Um evento com `status = 'cancelado'` e pelo menos um ingresso `pending` ou `confirmed`. A consulta do laço:

```sql
select distinct e.id
  from eventos e join ingressos i on i.evento_id = e.id
 where e.status = 'cancelado' and i.status in ('pending', 'confirmed')
 limit 50
```
