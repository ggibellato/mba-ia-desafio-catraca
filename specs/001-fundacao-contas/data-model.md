# Modelo de dados: Fundação e contas

Migração `db/migracoes/001_contas.sql`.

## migracoes

| Coluna | Tipo | Regra |
|---|---|---|
| `nome` | `text` | chave primária; nome do arquivo aplicado |
| `aplicada_em` | `timestamptz` | padrão `now()` |

## contas

| Coluna | Tipo | Regra |
|---|---|---|
| `id` | `bigint` gerado | chave primária |
| `nome` | `text` | obrigatório, não vazio |
| `email` | `text` | obrigatório; único sem diferença de maiúsculas (`unique` sobre `lower(email)`) |
| `senha_hash` | `text` | `scrypt$<sal>$<hash>`; nunca a senha legível |
| `papel` | `text` | `participante` ou `organizador` (`check`) |
| `criada_em` | `timestamptz` | padrão `now()` |

- O cadastro sempre grava `papel = 'participante'`; contas de organizador só vêm da seed.
- E-mail repetido no cadastro: o `insert` viola o índice único, e a rota responde com "Este e-mail já está em uso".

## sessoes

| Coluna | Tipo | Regra |
|---|---|---|
| `token` | `text` | chave primária; 32 bytes aleatórios em base64url |
| `conta_id` | `bigint` | referencia `contas(id)`, `on delete cascade` |
| `expira_em` | `timestamptz` | login + 8 horas |

- Sessão com `expira_em` no passado é tratada como ausente e apagada.

## chaves_parceiro

| Coluna | Tipo | Regra |
|---|---|---|
| `chave` | `text` | chave primária |
| `nome` | `text` | obrigatório |

- A seed cria uma linha; a F04 consulta esta tabela para autenticar `X-Api-Key`.

## Seed (idempotente)

Três contas e uma chave, com os valores de research.md §10, inseridas com `on conflict do nothing`: rodar de novo não falha nem duplica. A senha de cada conta da seed é gerada com `scrypt` na primeira inserção; numa subida seguinte a linha já existe e não é tocada.
