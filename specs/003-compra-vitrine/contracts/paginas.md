# Contrato de interface: páginas e rotas da F03

Formulários enviados como `application/x-www-form-urlencoded`. Redirecionamentos com `303 See Other`. As rotas da F01 e da F02 continuam como estão em `specs/001-fundacao-contas/contracts/paginas.md` e `specs/002-gestao-eventos/contracts/paginas.md`; as marcadas "muda" ganham conteúdo.

## Vitrine (pública)

| Rota | Quem | Resposta |
|---|---|---|
| `GET /` (muda) | qualquer um | como na F02, e cada cartão mostra "Vagas disponíveis: N" |
| `GET /eventos/:id` (muda) | qualquer um | `publicado`: como na F02, mais "Vagas disponíveis: N" e a área de compra abaixo. `cancelado`, `rascunho`, inexistente: como na F02 |

Área de compra de um evento `publicado`, no lugar da compra:

| Situação | Mostra |
|---|---|
| vagas disponíveis = 0 (qualquer um) | `Ingressos esgotados` |
| visitante, com vaga | link "Entrar para comprar" para `/entrar` |
| participante, com vaga | formulário `POST /eventos/:id/comprar` com o campo `cartao` (rótulo "Número do cartão") e o botão "Comprar" |
| organizador, com vaga | o aviso "Só participantes compram ingressos", sem formulário |

## Compra

| Rota | Quem | Resposta |
|---|---|---|
| `POST /eventos/:id/comprar` | visitante ou sessão expirada | `303` para `/entrar`; nada é criado |
| | organizador | `403` "Acesso negado"; nada é criado |
| | participante | ver a tabela abaixo |

Para o participante, campo `cartao`:

| Situação | Resposta |
|---|---|
| compra aceita | `303` para `/meus-ingressos`; ingresso `pending` criado |
| `cartao` sem exatamente 16 dígitos | `422`, página do evento com "O número do cartão precisa ter 16 dígitos" junto ao campo (vazio); nada é criado, vagas iguais |
| sem vaga, inclusive por compra simultânea | `409`, página do evento com `Ingressos esgotados`; nada é criado |
| evento `cancelado` | `409`, página do evento com "Evento cancelado", sem compra; nada é criado |
| evento `rascunho`, inexistente ou id inválido | `404` "Página não encontrada"; nada é criado |

A resposta não espera o gateway: com o cartão final `0003` (resposta em 30 a 40 s), o `303` chega em menos de 2 s (SC-001).

## Meus ingressos

| Rota | Quem | Resposta |
|---|---|---|
| `GET /meus-ingressos` | visitante ou sessão expirada | `303` para `/entrar` |
| | organizador | `403` "Acesso negado" |
| | participante | `200` "Meus ingressos": tabela com evento (nome, link para `/eventos/:id`), status (rótulo) e código, só dos ingressos dele, do mais recente ao mais antigo. Sem ingressos: "Você ainda não tem ingressos." |

Rótulos do status: `pending` → pendente, `confirmed` → confirmado, `declined` → recusado, `cancelled` → cancelado, `refunded` → estornado.

O cabeçalho (`views/layout.eta`) mostra o link "Meus ingressos" para o participante logado.

## Edição do evento (área de organizador, muda)

| Rota | Resposta nova |
|---|---|
| `POST /organizador/eventos/:id/editar` | com `lotacao` menor que as vagas ocupadas: `422` com o formulário preenchido e, junto à lotação, "A lotação não pode ser menor que as vagas ocupadas (N)", N = vagas ocupadas; a lotação anterior fica. As demais respostas, como na F02 |

## Gateway simulado (interno)

Sem rota. O modo padrão (`GATEWAY_MODO` ausente ou `simulado`) decide pelo final do cartão e aplica a resposta pelo laço, conforme [research.md](../research.md), decisões 3 e 4.
