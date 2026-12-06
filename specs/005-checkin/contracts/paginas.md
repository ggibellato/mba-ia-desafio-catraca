# Contrato de interface: páginas e rotas da F05

Formulários enviados como `application/x-www-form-urlencoded`. As rotas da F01 a F03 continuam como estão nos `contracts/paginas.md` delas; a marcada "muda" ganha conteúdo.

## Página de gestão do evento

| Rota | Quem | Resposta |
|---|---|---|
| `GET /organizador/eventos/:id` (muda) | organizador dono | como na F02; em evento `publicado` ou `cancelado`, também o formulário de check-in; em `rascunho`, sem ele |
| | outro organizador, id inexistente ou ilegível | `404` "Página não encontrada" (como na F02) |
| | participante / visitante | `403` "Acesso negado" / `303` para `/entrar` (como na F01) |

Formulário de check-in:

- `POST /organizador/eventos/:id/checkin`, campo `codigo`, rótulo "Código do ingresso", botão "Fazer check-in".
- Logo abaixo do campo, depois de um envio: a mensagem do resultado, com o texto exato.

## Check-in

| Rota | Quem / situação | Resposta |
|---|---|---|
| `POST /organizador/eventos/:id/checkin` | visitante ou sessão expirada | `303` para `/entrar`; nada muda |
| | participante | `403` "Acesso negado"; nada muda |
| | outro organizador, id inexistente ou ilegível | `404` "Página não encontrada"; nada muda |
| | organizador dono, evento `rascunho` | `409` com a página de gestão e "Esta ação não está disponível para um evento rascunho."; nada muda |
| | organizador dono, evento `publicado` ou `cancelado` | `200` com a página de gestão, o campo vazio e uma mensagem (tabela abaixo) |

Mensagem: a primeira situação verdadeira, na ordem (R10), com o código sem espaços nas pontas e em maiúsculas.

| Situação | Mensagem | Muda dados? |
|---|---|---|
| nenhum ingresso com o código neste evento (inexistente, vazio ou de outro evento) | `Ingresso inválido para este evento` | não |
| o evento está cancelado | `Evento cancelado` | não |
| o ingresso não está `confirmed` (pendente, recusado, cancelado, estornado) | `Ingresso não confirmado` | não |
| o ingresso já passou pelo check-in | `Ingresso já utilizado` | não |
| nenhuma das anteriores | `Entrada liberada` | sim: `checked_in` verdadeiro; o status continua `confirmed` |

Efeito fora da página: a consulta `GET /api/partner/tickets/{ticketId}` (F04) passa a mostrar `"checkedIn": true` para o ingresso liberado.
