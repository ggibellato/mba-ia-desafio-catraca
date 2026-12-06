# Roteiro de validação: Check-in

Cenários para conferir a feature com o produto no ar. Rotas e mensagens em [contracts/paginas.md](contracts/paginas.md); regras em [data-model.md](data-model.md).

## Pré-requisitos

```bash
npm run subir      # "Produto no ar em http://localhost:3000"
WEB=http://localhost:3000; KEY=catraca-parceiro-demo
```

No navegador, entrar como organizador A (`organizador.a@catraca.local` / `catraca-org-a`), criar e publicar o evento "Check-in" (lotação 5). Como participante da seed, comprar dois ingressos na vitrine: um com `4000000000000001` (confirma em até 5 s) e um com `4000000000000003` (fica pendente por 30 s). Pela API, comprar um com `4000000000000001` e um com `4000000000000004`. Anotar os quatro códigos (em "Meus ingressos" e nas respostas da API).

## 1. Campo na página de gestão (X-F02-F05-1)

Abrir a página de gestão do evento: há "Código do ingresso" e "Fazer check-in". Num rascunho, o campo não aparece.

## 2. As cinco mensagens (F05-AC1 a AC5, X-F03-F05-1, X-F04-F05-1)

| Código informado | Esperado |
|---|---|
| o confirmado da vitrine | `Entrada liberada` |
| o mesmo de novo | `Ingresso já utilizado` |
| o pendente da vitrine (antes de 30 s) | `Ingresso não confirmado` |
| o confirmado da API, em minúsculas e com espaços | `Entrada liberada`; `curl -s -H "X-Api-Key: $KEY" $WEB/api/partner/tickets/<ticketId>` mostra `"checkedIn":true` e `"status":"confirmed"` |
| o `0004` da API (antes de 30 s) | `Ingresso não confirmado` |
| `ZZZZZZZZ` | `Ingresso inválido para este evento` |
| um código de outro evento (de qualquer organizador) | `Ingresso inválido para este evento` |

Depois de cada envio, a mensagem aparece abaixo do campo, e o campo está vazio.

## 3. Evento cancelado (F05-AC6, F05-AC7, X-F02-F05-2)

Num evento com um ingresso confirmado, cancelar pela página de gestão e, logo em seguida, informar o código dele: `Evento cancelado`. O campo continua; um código de outro evento: `Ingresso inválido para este evento`.

## 4. Só o dono (R13)

Como organizador B, enviar o formulário para o endereço do evento do A (`POST /organizador/eventos/<id>/checkin`): `404` "Página não encontrada", nada muda.

## 5. Gates

```bash
npm run gates
```
