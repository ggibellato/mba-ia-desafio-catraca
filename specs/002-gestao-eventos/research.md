# Pesquisa: Gestão de eventos

Cada decisão com o que foi escolhido, o porquê e as alternativas consideradas. Nenhuma dependência nova: a F02 usa só o que a F01 instalou.

## 1. Tabela `eventos` e quem é dono de cada coluna

- **Decisão**: migração `db/migracoes/002_eventos.sql` com a tabela `eventos`: identidade, organizador dono (`contas.id`), nome, início, local, lotação, preço em centavos, status e momento do cancelamento. As regras do R01 que não dependem do relógio também ficam no banco (`check`): nome e local não vazios, lotação ≥ 1, preço > 0, status em `rascunho`/`publicado`/`cancelado` e "cancelado se, e só se, tem momento do cancelamento".
- **Porquê**: o banco recusa um evento inválido mesmo que um caminho do código esqueça a validação; a F03, a F04 e a F06 leem o evento direto da tabela.
- **Fronteira com a F03**: a F02 **não** cria coluna de vagas ocupadas nem a regra "lotação ≥ ocupadas". A F03 é dona das vagas (PRD, Provê da F03) e acrescenta, numa migração dela, o que precisar (constitution, princípio II). Isso evita que duas features mexam no mesmo `check`.
- **Alternativas**: validação só na aplicação (o banco aceitaria lixo vindo de outro caminho); status como `enum` do Postgres (mudar valores pede `ALTER TYPE`; o `check` com texto é mais simples de ler e emendar).

## 2. Valores do status

- **Decisão**: `rascunho`, `publicado` e `cancelado`, os mesmos rótulos que a interface mostra (PRD, F02 Experiência). As transições permitidas são só rascunho → publicado e publicado → cancelado.
- **Porquê**: o status do evento não aparece na API de parceiros (o contrato da API só expõe eventos à venda), então não há valor em inglês fixado pelo brief; usar o rótulo evita uma tabela de tradução.

## 3. Ações condicionais num único `UPDATE`

- **Decisão**: publicar, editar e cancelar são um `UPDATE … WHERE id = $1 AND organizador_id = $2 AND status = <status permitido>`. Se nenhuma linha muda, a ação é rejeitada sem alterar o evento: `404` quando o evento não é do organizador (ou não existe), `409` quando o status não permite.
- **Porquê**: dono e status são conferidos no mesmo comando que altera, então não há janela entre "conferir" e "gravar" (um cancelamento simultâneo com uma edição nunca deixa o evento cancelado e editado). É o mesmo padrão que a constitution exige para a vaga (princípio II).
- **Alternativas**: `SELECT` seguido de `UPDATE` (janela de corrida); trava `FOR UPDATE` (correta, mas mais código para o mesmo efeito).

## 4. Evento de outro organizador ou inexistente

- **Decisão**: dentro da área de organizador, um evento que não é do organizador logado responde `404` com a página "Página não encontrada", igual a um id que não existe. Participante continua recebendo `403` "Acesso negado" e visitante `303` para `/entrar`, pela barreira da F01, antes de qualquer consulta ao evento.
- **Porquê**: R13 pede "não vê nenhum dado"; responder igual para "não existe" e "não é seu" não revela quais ids existem.

## 5. Data e hora de início e o fuso

- **Decisão**: o formulário usa `<input type="datetime-local">` (valor `AAAA-MM-DDTHH:MM`, sem fuso). O produto tem um fuso único, o de Brasília, com deslocamento fixo `-03:00` (o horário de verão não existe desde 2019), guardado numa constante em `src/eventos/datas.ts`. A data digitada vira um instante com esse deslocamento e é gravada em `timestamptz`; a exibição volta a `DD/MM/AAAA HH:MM` no mesmo fuso. "No futuro" compara o instante digitado com o relógio do servidor, ao criar e ao editar.
- **Porquê**: o brief manda usar um fuso só (fora de escopo, "fusos horários"); o exemplo da API de parceiros usa `-03:00` (`"startsAt": "2026-12-05T21:00:00-03:00"`), então a F04 formata com o mesmo deslocamento sem conversão. Deslocamento fixo não depende da base de fusos do sistema nem do `TZ` do container.
- **Alternativas**: `America/Sao_Paulo` pelo `Intl` ou pelo Postgres (mesmo resultado hoje, mais uma dependência de configuração); guardar texto sem fuso (comparar com "agora" ficaria ambíguo).

## 6. Preço digitado e exibido

- **Decisão**: o campo aceita reais com vírgula ou ponto e até duas casas (`100`, `100,5`, `100,00`, `100.00`); vira centavos inteiros, guardados na coluna `preco` (a unidade está no modelo de dados, `Evento.preco`). A exibição é `R$ 100,00`, montada por uma função própria em `src/eventos/formato.ts`: `R$`, **espaço comum**, milhar com ponto e duas casas com vírgula.
- **Porquê**: centavos inteiros não têm erro de arredondamento e são o que a F04 entrega em `priceCents`. O `Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" })` escreve `R$` seguido de um espaço **não separável** (U+00A0); quem avalia procura `R$ 350,00` com espaço comum no painel (fluxo do avaliador) e um `grep` ou uma comparação de texto falharia. Formatar à mão deixa o texto idêntico ao do brief.
- **Alternativas**: `Intl` com troca do U+00A0 depois (funciona, mas depende de um detalhe da implementação do ICU); `numeric` em reais no banco (a F04 precisaria converter).

## 7. Rotas e confirmação do cancelamento sem JavaScript

- **Decisão**: páginas renderizadas no servidor, como na F01. "Cancelar evento" na página de gestão é um link para `GET /organizador/eventos/:id/cancelar`, uma página que explica que o cancelamento é irreversível e tem o botão "Confirmar cancelamento" (`POST` na mesma rota). Todas as rotas estão em [contracts/paginas.md](contracts/paginas.md).
- **Porquê**: a confirmação funciona sem JavaScript, é verificável com `curl` (o `GET` não altera nada; só o `POST` cancela) e não depende de `confirm()` do navegador.
- **Alternativas**: `confirm()` em JavaScript (um clique sem querer em navegador sem JS cancelaria; não é verificável por HTTP).

## 8. Ação fora do status por envio direto

- **Decisão**: um `POST` de publicar, editar ou cancelar que o status não permite responde `409` com a página de gestão e a mensagem "Esta ação não está disponível para um evento <status>." O evento não muda. Um segundo envio de "Publicar" ou "Confirmar cancelamento" cai no mesmo caso.
- **Porquê**: o PRD pede "rejeitada sem alterar o evento" e o caso de borda pede "sem erro de servidor"; a página de gestão mostra o estado real logo em seguida.

## 9. Mensagens de validação

| Campo | Situação | Mensagem |
|---|---|---|
| nome, local, início, lotação, preço | vazio | `Campo obrigatório` (a mesma da F01) |
| início | formato inválido | `Data e hora inválidas` |
| início | no passado ou agora | `A data de início precisa estar no futuro` (PRD, literal) |
| lotação | não inteiro ou menor que 1 | `A lotação precisa ser um número inteiro maior ou igual a 1` |
| preço | formato inválido | `Preço inválido: use reais, como 100,00` |
| preço | zero ou negativo | `O preço precisa ser maior que zero` |

Os campos inválidos voltam preenchidos com o que foi digitado, com resposta `422`, como no cadastro da F01.

## 10. Páginas da F01 que a F02 preenche

- **Decisão**: `GET /` passa a listar os eventos à venda (ordem: início mais próximo primeiro, depois id); sem eventos, "Nenhum evento à venda no momento.". `GET /organizador` passa a ser "Meus eventos" (o título "Seus eventos" da F01 muda para o texto do PRD), com a tabela nome, data, status e link "Gerenciar", e o botão "Criar evento". O teste da F01 que procura a marca da área passa a procurar "Meus eventos".
- **Porquê**: FR-018 e PRD, F02 Experiência ("Lista "Meus eventos"").

## 11. Testes

- **Unidade**: preço (leitura e formatação, inclusive o espaço comum), data (leitura com o deslocamento, "no futuro"), validação do formulário.
- **Integração (Postgres real)**: migração 002 e os `check`s; criar; publicar, editar e cancelar condicionais (dono errado e status errado mudam zero linhas).
- **Ponta a ponta (HTTP)**: uma suíte por história (criar, publicar e vitrine, gestão e edição, isolamento R13, cancelamento), mais o X-F01-F02-1.
- Datas nos testes: sempre relativas ao relógio do teste (amanhã, ontem), nunca fixas, para não vencerem.
