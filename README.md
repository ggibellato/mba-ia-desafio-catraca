# Catraca

Plataforma de venda de ingressos e check-in para eventos.

## Como rodar

Pré-requisitos: Linux ou macOS (no Windows, WSL) com Docker (Compose v2), Git e Node.js LTS. Nenhuma outra instalação, nenhum arquivo de ambiente e nenhuma chave de pagamento: o modo padrão usa o gateway simulado.

| Comando | O que faz |
|---|---|
| `npm run subir` | Constrói e sobe a aplicação e o banco, aplica a estrutura do banco e carrega a seed. Só devolve o terminal com o produto respondendo e termina com `Produto no ar em http://localhost:3000`. |
| `npm run derrubar` | Encerra os containers e libera a porta. Os dados do banco ficam no volume, e a seed roda de novo sem erro na próxima subida. |
| `npm run gates` | Checagem de tipos, lint e testes automatizados, num container à parte e num banco descartável. Termina com o código de saída dos testes e não deixa container nem banco. |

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

## Desenvolvimento em paralelo (worktrees)

Para rodar várias cópias do produto ao mesmo tempo, uma por worktree, todas usam a mesma instância de PostgreSQL, cada uma com o próprio banco e a própria porta. O clone principal, sem nenhuma configuração, continua na porta 3000 com o banco `catraca`.

```bash
npm run nova-worktree -- <branch> [base]   # cria ../<pasta do clone>-<branch> com o .env dela
cd ../<pasta do clone>-<branch> && npm run subir
```

O `.env` da worktree fica fora do Git. O `nova-worktree` copia o `.env.example` versionado, que traz os valores fixos, e acrescenta as variáveis que dependem do nome da branch. Para mudar a faixa de portas de todas as worktrees novas, edite o `.env.example`; para uma worktree só, o `.env` dela.

| Variável | Exemplo | Uso |
|---|---|---|
| `COMPOSE_PROJECT_NAME` | `catraca-f05` | nome dos containers da aplicação da worktree; derivada da branch |
| `CATRACA_BANCO` | `catraca_f05` | banco da worktree na instância única; derivada da branch |
| `CATRACA_PORTAS_APP` | `3001-3010` | faixa de portas da aplicação: a subida usa a primeira livre e informa o endereço; vem do `.env.example` |
| `GATEWAY_MODO` | `simulado` | modo do gateway de pagamento; o único é o simulado, que já é o padrão sem `.env`; fica comentada no `.env.example` |

Na worktree, `npm run derrubar` encerra só a aplicação dela; a instância de PostgreSQL só para quando nenhuma cópia a usa. Os gates de cópias diferentes podem rodar ao mesmo tempo. Para apagar o banco de uma worktree que não existe mais: `docker compose -p catraca-banco -f compose.banco.yaml exec -T banco psql -U catraca -d postgres -c "drop database <banco> with (force)"`.
