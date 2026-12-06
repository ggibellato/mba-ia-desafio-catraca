# Contrato de interface: efeitos observáveis da F06

A F06 não cria rota, página nem resposta nova. O que ela muda aparece em interfaces que já existem, com os textos e códigos delas.

## Depois de cancelar um evento

Gatilho: `POST /organizador/eventos/:id/cancelar` (F02), pelo organizador dono, num evento `publicado`.

Em até 10 segundos:

| Ingresso antes | Ingresso depois | "Meus ingressos" (F03) | `GET /api/partner/tickets/{ticketId}` (F04) |
|---|---|---|---|
| confirmado | estornado | `estornado` | `"status": "refunded"` |
| pendente | cancelado | `cancelado` | `"status": "cancelled"` |
| recusado | recusado | `recusado` | `"status": "declined"` |
| com check-in | estornado, com a marca | `estornado` | `"status": "refunded"`, `"checkedIn": true` |

E depois disso, para sempre:

- a resposta do gateway a um desses ingressos não muda o status (nem passados 45 segundos da compra de um cartão final `0003` ou `0004`);
- as vagas ocupadas do evento são zero (e as disponíveis, zero, por ser cancelado);
- reiniciar a aplicação não desfaz nada e conclui a propagação que tiver ficado pela metade.

## O que não muda

- Nenhuma rota, página ou campo novo.
- Os textos dos rótulos (`estornado`, `cancelado`, `recusado`) e os valores da API (`refunded`, `cancelled`, `declined`) são os da F03 e da F04.
