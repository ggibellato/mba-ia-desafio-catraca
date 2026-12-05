# Modelo de dados: Gestão de eventos

Migração nova: `db/migracoes/002_eventos.sql`. As tabelas da F01 (`contas`, `sessoes`, `chaves_parceiro`) não mudam.

## Evento (`eventos`)

| Coluna | Tipo | Regra | Origem |
|---|---|---|---|
| `id` | `bigint` identidade | chave primária; é o id do endereço da página de gestão e da vitrine | R04 |
| `organizador_id` | `bigint` | referência a `contas(id)`, não nulo; a conta é de papel organizador (garantido pela rota, que só existe na área de organizador) | R13 |
| `nome` | `text` | não nulo, `btrim(nome) <> ''` | R01 |
| `inicio` | `timestamptz` | não nulo; no futuro ao criar e ao editar (conferido na aplicação, porque depende do relógio) | R01 |
| `local` | `text` | não nulo, `btrim(local) <> ''` | R01 |
| `lotacao` | `integer` | não nulo, `lotacao >= 1` | R01 |
| `preco` | `integer` | **em centavos** (`10000` = R$ 100,00); não nulo, `preco > 0`; é o preço vigente | R01, R03 |
| `status` | `text` | não nulo, em `rascunho`, `publicado`, `cancelado`; padrão `rascunho` | R02, R11 |
| `cancelado_em` | `timestamptz` | nulo até o cancelamento; `check ((status = 'cancelado') = (cancelado_em is not null))` | R11 |
| `criado_em` | `timestamptz` | não nulo, padrão `now()` | — |

Índices: `eventos (organizador_id)` para "Meus eventos"; `eventos (status, inicio)` para a vitrine.

Não estão aqui, de propósito: vagas ocupadas e a regra "lotação ≥ ocupadas" (da F03, dona das vagas) e o preço pago de cada compra (guardado no ingresso, pela F03).

## Transições de status

```text
rascunho --Publicar--> publicado --Cancelar evento (confirmado)--> cancelado
```

| Ação | Permitida quando | Efeito | Fora disso |
|---|---|---|---|
| Criar | sempre (organizador logado) | `status = 'rascunho'`, `organizador_id` = conta logada | — |
| Publicar | `status = 'rascunho'` | `status = 'publicado'` | `409`, nada muda |
| Editar | `status <> 'cancelado'` | os cinco campos, com as validações do R01 | `409`, nada muda |
| Cancelar | `status = 'publicado'` | `status = 'cancelado'`, `cancelado_em = now()` | `409`, nada muda |

Cada ação é um `UPDATE` com `organizador_id` e o status permitido no `WHERE` (research, decisão 3): zero linhas alteradas significa "não é seu ou não existe" (`404`) ou "status não permite" (`409`), distinguidos por uma leitura do evento do próprio organizador depois do `UPDATE` sem efeito.

## Leituras que outras features usam

| Leitura | Condição | Quem usa |
|---|---|---|
| Eventos à venda | `status = 'publicado'` | vitrine (F02), F03, F04 |
| Evento do organizador | `id = $1 and organizador_id = $2` | página de gestão (F02), F05, F07 |
| Evento por id, qualquer status | `id = $1` | página da vitrine (F02), F03, F06 |
| Cancelamento | `status = 'cancelado'` e `cancelado_em` | F06 (propagação), F05, F04 |

## Validação do formulário (aplicação)

| Campo do formulário | Vira | Regra |
|---|---|---|
| `nome` | `nome` | obrigatório depois de tirar espaços das pontas |
| `inicio` (`AAAA-MM-DDTHH:MM`) | `inicio` com deslocamento `-03:00` | obrigatório, formato válido, depois de agora |
| `local` | `local` | obrigatório depois de tirar espaços das pontas |
| `lotacao` | `lotacao` | inteiro ≥ 1 |
| `preco` (`100,00`, em reais) | `preco` (em centavos) | número com até duas casas, vírgula ou ponto, maior que zero; reais × 100 |
