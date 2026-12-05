# Contrato de interface: páginas e rotas da F02

Formulários enviados como `application/x-www-form-urlencoded`. Redirecionamentos com `303 See Other`. As rotas da F01 continuam como estão em `specs/001-fundacao-contas/contracts/paginas.md`; `GET /` e `GET /organizador` mudam de conteúdo.

## Vitrine (pública)

| Rota | Quem | Resposta |
|---|---|---|
| `GET /` | qualquer um | `200`; um cartão por evento `publicado` (nome, data e hora, local, preço `R$ 100,00`), cada um com link para `/eventos/:id`, do início mais próximo ao mais distante. Sem eventos: "Nenhum evento à venda no momento." |
| `GET /eventos/:id` | qualquer um | `publicado`: `200` com nome, data e hora, local e preço. `cancelado`: `200` com os mesmos dados e o aviso "Evento cancelado", sem área de compra. `rascunho`, inexistente ou id inválido: `404` "Página não encontrada" |

## Área de organizador

Toda rota abaixo passa pela barreira da F01: visitante ou sessão expirada → `303` para `/entrar`; participante → `403` "Acesso negado". "Evento do organizador" = existe e `organizador_id` é a conta logada; senão, `404` "Página não encontrada", sem dado algum do evento.

| Rota | Resposta |
|---|---|
| `GET /organizador` | `200` "Meus eventos": tabela com nome, data, status (rascunho, publicado, cancelado) e link "Gerenciar" para `/organizador/eventos/:id`, só dos eventos do organizador logado; botão "Criar evento" (link para `/organizador/eventos/novo`) |
| `GET /organizador/eventos/novo` | `200` formulário com `nome`, `inicio`, `local`, `lotacao`, `preco` |
| `POST /organizador/eventos` | válido: cria em `rascunho`, `303` para `/organizador/eventos/:id`. Inválido: `422` com o formulário, os valores digitados e o erro ao lado de cada campo |
| `GET /organizador/eventos/:id` | evento do organizador: `200` página de gestão com nome, data e hora, local, lotação, preço, status e as ações do status: "Publicar" (rascunho), "Editar" (não cancelado), "Cancelar evento" (publicado). Cancelado: o aviso "Evento cancelado" e nenhuma ação |
| `POST /organizador/eventos/:id/publicar` | `rascunho` → `publicado`, `303` para a página de gestão. Outro status: `409` com a página de gestão e a mensagem de ação indisponível |
| `GET /organizador/eventos/:id/editar` | não cancelado: `200` formulário preenchido. Cancelado: `409` com a página de gestão e a mensagem de ação indisponível |
| `POST /organizador/eventos/:id/editar` | não cancelado e válido: grava os cinco campos, `303` para a página de gestão. Inválido: `422` com o formulário. Cancelado: `409`, nada muda |
| `GET /organizador/eventos/:id/cancelar` | `publicado`: `200` página de confirmação com o texto de irreversibilidade e o botão "Confirmar cancelamento". Outro status: `409` com a página de gestão e a mensagem de ação indisponível |
| `POST /organizador/eventos/:id/cancelar` | `publicado` → `cancelado` com `cancelado_em`, `303` para a página de gestão. Outro status: `409`, nada muda |
| qualquer outro `/organizador/*` | `404` "Página não encontrada" (como na F01) |

## Formulário de evento

| Campo | Rótulo | Tipo |
|---|---|---|
| `nome` | Nome | texto |
| `inicio` | Data e hora de início | `datetime-local` |
| `local` | Local | texto |
| `lotacao` | Lotação | número inteiro |
| `preco` | Preço (R$) | texto, ex.: `100,00` |

## Mensagens literais

| Situação | Mensagem |
|---|---|
| Campo vazio | `Campo obrigatório` |
| Data e hora em formato inválido | `Data e hora inválidas` |
| Data de início no passado | `A data de início precisa estar no futuro` |
| Lotação inválida ou menor que 1 | `A lotação precisa ser um número inteiro maior ou igual a 1` |
| Preço em formato inválido | `Preço inválido: use reais, como 100,00` |
| Preço zero ou negativo | `O preço precisa ser maior que zero` |
| Ação fora do status | `Esta ação não está disponível para um evento <status>.` |
| Página de confirmação | `O cancelamento é irreversível: o evento sai da vitrine, não vende mais e não pode ser editado nem publicado de novo.` |
| Evento cancelado (vitrine e gestão) | `Evento cancelado` |
| Vitrine vazia | `Nenhum evento à venda no momento.` |

## O que as próximas features acrescentam a estas páginas

| Página | Feature | O quê |
|---|---|---|
| `GET /eventos/:id` (publicado) | F03 | vagas disponíveis e a área de compra, ou `Ingressos esgotados` |
| `GET /` | F03 | vagas disponíveis em cada cartão |
| `POST /organizador/eventos/:id/editar` | F03 | rejeitar lotação menor que as vagas ocupadas |
| `GET /organizador/eventos/:id` | F05, F07 | as seções de check-in e de painel |
