# Modelo de dados: Check-in

A F05 não cria tabela, coluna nem migração. Ela lê e escreve campos que já existem.

## Campos usados

| Tabela.coluna | Dona | Uso na F05 |
|---|---|---|
| `eventos.id`, `eventos.organizador_id` | F02 | o evento da página e a barreira de dono (R13) |
| `eventos.status` | F02 (a F02 escreve `cancelado`) | lido com `for share`: decide `Evento cancelado` e trava o evento durante o check-in |
| `ingressos.codigo` | F03 | busca, junto com `evento_id`, depois de normalizado (sem espaços nas pontas, maiúsculas) |
| `ingressos.evento_id` | F03 | só ingressos do evento da página são achados |
| `ingressos.status` | F03 (pela compra e pelo gateway), F06 (pela propagação) | lido: só `confirmed` pode entrar |
| `ingressos.checked_in` | F03 cria falso; **a F05 é a única que escreve** | `true` só no caso `Entrada liberada`; nunca volta a falso |

## Regras

- **Ingresso.checked_in**: muda de falso para verdadeiro uma única vez, por um `update … where status = 'confirmed' and not checked_in`. Nenhuma outra feature escreve essa coluna; a F06 não a muda (PRD, F06).
- **Ingresso.status**: a F05 nunca escreve. Um ingresso com `checked_in` verdadeiro continua `confirmed` (R10); se o evento for cancelado depois, a F06 o leva a `refunded`, e `checked_in` continua verdadeiro.
- **Ordem de travas**: evento (`for share`) antes do ingresso, a mesma da compra, do laço do gateway e da propagação da F06.

## Resultado do check-in (não é guardado)

| Resultado | Mensagem (R10) | Condição, na ordem |
|---|---|---|
| `invalido` | `Ingresso inválido para este evento` | nenhum ingresso com o código (normalizado) **neste** evento |
| `evento_cancelado` | `Evento cancelado` | o evento está `cancelado` |
| `nao_confirmado` | `Ingresso não confirmado` | o status do ingresso não é `confirmed` |
| `ja_utilizado` | `Ingresso já utilizado` | `checked_in` já é verdadeiro, ou outro check-in ganhou a corrida |
| `liberado` | `Entrada liberada` | nenhuma das anteriores; marca `checked_in` |
