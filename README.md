# Catraca

Plataforma de venda de ingressos e check-in para eventos.

## Como rodar

Pré-requisitos: Linux ou macOS (no Windows, WSL) com Docker (Compose v2), Git e Node.js LTS. Nenhuma outra instalação, nenhum arquivo de ambiente e nenhuma chave de pagamento: o modo padrão usa o gateway simulado.

| Comando | O que faz |
|---|---|
| `npm run subir` | Constrói e sobe a aplicação e o banco, aplica a estrutura do banco e carrega a seed. Só devolve o terminal com o produto respondendo. |
| `npm run derrubar` | Encerra os containers e libera a porta. Os dados do banco ficam no volume, e a seed roda de novo sem erro na próxima subida. |
| `npm run gates` | Checagem de tipos e testes automatizados, em containers à parte com um banco descartável. Termina com o código de saída dos testes e não deixa container. |

Nenhum dos três precisa de `npm install` antes.

## Endereços

| O quê | Endereço |
|---|---|
| Web (`$WEB`) | http://localhost:3000 |
| API (`$API`) | http://localhost:3000 |

A porta 3000 precisa estar livre; se estiver ocupada, a subida falha com uma mensagem que cita a porta.

## Credenciais

Criadas pela seed:

| Conta | E-mail | Senha |
|---|---|---|
| Organizador A | `organizador.a@catraca.local` | `catraca-org-a` |
| Organizador B | `organizador.b@catraca.local` | `catraca-org-b` |
| Participante | `participante@catraca.local` | `catraca-participante` |

Chave de parceiro (cabeçalho `X-Api-Key` da API): `catraca-parceiro-demo`.
