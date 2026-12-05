# Pesquisa: Compra na vitrine

Cada decisão com o que foi escolhido, o porquê e as alternativas consideradas. Nenhuma dependência nova: a F03 usa só o que a F01 instalou.

## 1. Vagas ocupadas como contador no evento

- **Decisão**: a migração `db/migracoes/003_ingressos.sql` acrescenta a `eventos` a coluna `vagas_ocupadas integer not null default 0`, com `check (vagas_ocupadas >= 0 and vagas_ocupadas <= lotacao)`. Vagas disponíveis não são guardadas: são `lotacao - vagas_ocupadas`, ou zero se o evento está cancelado (R05), calculadas na leitura.
- **Porquê**: a constitution (princípio II) fixa a forma: `ocupadas = ocupadas + 1` com a condição `ocupadas < lotação`, no mesmo `UPDATE`. O `check` é a última barreira: mesmo que um caminho do código esqueça a condição, o banco recusa passar da lotação. A coluna é da F03, dona das vagas, como a fronteira da F02 previu.
- **Invariante**: `vagas_ocupadas` = número de ingressos `pending` + `confirmed` do evento. Toda transição que muda esse número (compra, recusa do gateway e, na F06, estorno e cancelamento) atualiza o contador na mesma transação (princípio II). Um teste de integração confere o invariante depois de compras simultâneas e recusas.
- **Alternativas**: contar os ingressos a cada compra (`select count(*)` e depois `insert`), proibido pelo princípio II porque duas compras simultâneas leem a mesma contagem; `select … for update` no evento e depois contar (correto, mas trava o evento por mais tempo e tem mais passos que o `UPDATE` único).

## 2. A compra numa transação: reservar, gravar o preço e criar o ingresso

- **Decisão**: o núcleo de compra (`src/ingressos/compra.ts`, função `comprar`) faz, nesta ordem:
  1. valida o cartão fora do banco (decisão 5); inválido não abre transação;
  2. `begin`;
  3. `update eventos set vagas_ocupadas = vagas_ocupadas + 1 where id = $1 and status = 'publicado' and vagas_ocupadas < lotacao returning preco`;
  4. se nenhuma linha voltou, `rollback` e uma leitura do evento diz o motivo: não existe ou é rascunho (`inexistente`), cancelado (`indisponivel`) ou sem vaga (`esgotado`);
  5. `insert` do ingresso `pending`, com `preco_pago` = o `preco` devolvido no passo 3 e a resposta do gateway já sorteada (decisão 3);
  6. `commit`.
  O resultado é um valor com o ingresso criado ou o motivo da recusa, sem HTTP: a vitrine traduz para página e a F04 vai traduzir para `202`, `409` `sold_out` e `404` `event_not_available`.
- **Porquê**: a vaga e o preço vêm do mesmo `UPDATE`, então o ingresso guarda o preço vigente exatamente no momento em que a vaga foi ocupada (R03), sem janela entre ler o preço e gravar. O status `publicado` no `WHERE` garante que rascunho e cancelado nunca vendem (R02, R11), também por envio direto.
- **Alternativas**: ler o evento antes e conferir status e vaga na aplicação (janela de corrida com um cancelamento ou com outra compra).

## 3. Resposta do gateway durável: gravada no ingresso, aplicada por um laço

- **Decisão**: no momento da compra, o gateway simulado decide o resultado e a hora da resposta, e os dois ficam no próprio ingresso: `gateway_aprova boolean` e `gateway_responde_em timestamptz`. Um laço no processo da aplicação (`src/ingressos/laco-gateway.ts`) roda a cada 250 ms e procura ingressos `pending` com `gateway_responde_em <= now()`. Para cada um, numa transação:
  1. `select status from eventos where id = $1 for update`; se `cancelado`, não faz nada (R11);
  2. `update ingressos set status = 'confirmed' | 'declined' where id = $1 and status = 'pending'`;
  3. se ficou `declined` e a linha mudou, `update eventos set vagas_ocupadas = vagas_ocupadas - 1` (princípio II: libera a vaga na mesma transação).
  O número do cartão nunca é gravado: só a decisão e a hora.
- **Porquê**:
  - o princípio III pede que o que falta fique no banco, com a hora em que deve acontecer, e que um laço no processo execute; se a aplicação reiniciar, os ingressos `pending` com a hora já vencida são aplicados na primeira volta do laço (FR-013, SC-007);
  - guardar a resposta no ingresso, e não numa tabela de tarefas, evita uma tabela e uma limpeza: o ingresso deixa de ser candidato quando sai de `pending`, e a resposta tardia de um evento cancelado é descartada naturalmente (o laço pula o evento cancelado e a F06 tira o ingresso de `pending`);
  - travar a linha do evento antes da do ingresso dá uma ordem única de travas (evento → ingresso), a mesma da compra. Com isso, uma resposta e um cancelamento simultâneos não se cruzam: ou a resposta é aplicada antes de o evento ficar cancelado, ou ela vê o evento cancelado e não muda nada;
  - com mais de um processo, dois laços podem pegar o mesmo ingresso; o segundo `update` encontra o ingresso fora de `pending`, muda zero linhas e não devolve vaga de novo.
- **Alternativas**: `setTimeout` em memória por compra (perde a resposta se o processo reiniciar, proibido pelo princípio III); tabela própria de tarefas (mais uma tabela e o passo de apagar ou marcar a tarefa feita, sem ganho para a F03; a F06 pode criar a dela se precisar); `LISTEN/NOTIFY` (não resolve o agendamento no tempo).

## 4. Os tempos do gateway simulado

- **Decisão**: a tabela do brief, com o atraso sorteado de forma uniforme dentro de uma faixa um pouco mais estreita:

  | Final | Resultado | Brief | Sorteio |
  |---|---|---|---|
  | `0001` | aprova | 2 a 5 s | 2 a 4,5 s |
  | `0002` | recusa | 2 a 5 s | 2 a 4,5 s |
  | `0003` | aprova | 30 a 40 s | 30 a 39,5 s |
  | `0004` | recusa | 30 a 40 s | 30 a 39,5 s |
  | outro | recusa | 2 a 5 s | 2 a 4,5 s |

  A função `decidir(cartao, agora, opcoes)` em `src/ingressos/gateway-simulado.ts` é pura: recebe o sorteio (`() => number`) e um fator de atraso, para o teste de unidade conferir as faixas sem esperar.
- **Porquê**: o laço passa a cada 250 ms, então a resposta é aplicada até 250 ms depois da hora sorteada. Sortear até 4,5 s deixa a confirmação dentro dos 5 s de F03-AC2 com folga para a recarga da página; o mínimo de 30 s mantém F03-AC8 ("pendente por pelo menos 30 segundos"). Toda resposta continua dentro da faixa do brief.
- **Fator de atraso nos testes**: `criarApp` e o laço recebem `fatorAtraso` (padrão 1). Os testes automatizados usam um fator menor (0,1: respostas de 0,2 a 0,45 s e de 3 a 3,95 s), e um teste com fator 1 confere F03-AC2 de verdade. Não há variável de ambiente para isso: o produto subido por `npm run subir` sempre usa o fator 1, o modo de quem avalia (constitution, princípio IV e fluxo de trabalho 5; enunciado, "Dicas").
- **Alternativas**: sortear em toda a faixa de 2 a 5 s (com a volta do laço, a confirmação passaria de 5 s em parte das compras); relógio falso nos testes (mais complexo que um fator, e não testaria o laço real).

## 5. Validação do número do cartão

- **Decisão**: o campo `cartao` vale se, depois de tirar espaços das pontas, tiver exatamente 16 dígitos (`/^\d{16}$/`). Espaços no meio, letras, vazio, 15 ou 17 dígitos: `422` com a página do evento e a mensagem literal "O número do cartão precisa ter 16 dígitos" junto ao campo; o campo volta vazio. Nenhuma transação é aberta.
- **Porquê**: o brief diz "16 dígitos" e "rejeitada antes de criar o ingresso"; validar antes do `begin` garante que nenhuma vaga é ocupada (F03-AC6). O número não é devolvido na página nem escrito no log.
- **Alternativas**: aceitar espaços e tirá-los (o brief não pede; a spec decidiu tratar como inválido, com a mensagem dizendo o que corrigir).

## 6. Código do ingresso

- **Decisão**: 8 caracteres sorteados com `crypto.randomInt` do alfabeto `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (sem `0`, `O`, `1`, `I`, para não confundir na digitação do check-in), com índice único em `ingressos.codigo`. Na colisão (violação do índice único), a compra sorteia de novo, até 3 vezes, dentro da mesma transação, usando um `savepoint`.
- **Porquê**: único em todo o produto (R09) pelo banco, não pela sorte; 32⁸ ≈ 10¹² combinações tornam a colisão rara; curto o bastante para o organizador digitar no check-in (F05). Um código aleatório também não revela quantos ingressos o evento vendeu.
- **Alternativas**: derivar do id (sequencial e previsível); UUID (único, mas longo demais para digitar na porta do evento).

## 7. Valores do status do ingresso

- **Decisão**: a coluna `status` guarda os valores da API (`pending`, `confirmed`, `declined`, `cancelled`, `refunded`), com `check`. A interface mostra os rótulos do PRD (pendente, confirmado, recusado, cancelado, estornado) por uma tabela em `src/ingressos/status.ts`.
- **Porquê**: os valores em inglês estão fixados pelo contrato da API de parceiros (brief); a F04 os devolve sem tradução, e só a página traduz. É o caminho oposto ao do status do evento, que não aparece na API (pesquisa da F02, decisão 2).

## 8. Quem compra e o que cada um vê

- **Decisão** (Esclarecimentos da spec): a página `GET /eventos/:id` de um evento à venda mostra as vagas disponíveis e, no lugar da compra:

  | Quem | Com vaga | Sem vaga |
  |---|---|---|
  | visitante | link "Entrar para comprar" (`/entrar`) | `Ingressos esgotados` |
  | participante | campo do número do cartão e botão "Comprar" | `Ingressos esgotados` |
  | organizador | aviso "Só participantes compram ingressos" | `Ingressos esgotados` |

  `POST /eventos/:id/comprar`: visitante ou sessão expirada → `303` para `/entrar`; organizador → `403` "Acesso negado"; participante → o núcleo de compra. Evento cancelado continua mostrando só os dados e "Evento cancelado", com vagas disponíveis zero e sem nenhuma das linhas da tabela.
- **Porquê**: R06 (compra pelo participante) e a decisão do `/speckit-clarify`; `Ingressos esgotados` vem antes do papel porque é o que o brief manda exibir "no lugar da compra" (R07).

## 9. Respostas da compra pela vitrine

| Resultado do núcleo | Resposta | Página |
|---|---|---|
| ingresso criado | `303` para `/meus-ingressos` | "Meus ingressos" com o ingresso `pendente` |
| cartão inválido | `422` | página do evento com "O número do cartão precisa ter 16 dígitos" |
| esgotado | `409` | página do evento com `Ingressos esgotados` |
| evento cancelado | `409` | página do evento com "Evento cancelado", sem compra |
| rascunho, inexistente ou id inválido | `404` | "Página não encontrada" |

Nenhum desses casos, fora o primeiro, cria ingresso ou muda as vagas.

## 10. "Meus ingressos"

- **Decisão**: `GET /meus-ingressos`, só para participante (visitante → `303` `/entrar`; organizador → `403` "Acesso negado"), com uma tabela evento, status (rótulo) e código, do mais recente ao mais antigo. Sem ingressos: "Você ainda não tem ingressos.". O cabeçalho ganha o link "Meus ingressos" para o participante logado.
- **Porquê**: R09 e PRD, F03 Experiência; a compra pela API não tem conta (`conta_id` nulo) e não aparece aqui.

## 11. Lotação menor que as vagas ocupadas

- **Decisão**: o `update` de `editar` (`src/eventos/repositorio.ts`) ganha a condição `and vagas_ocupadas <= $6` (a lotação nova). Se o evento existe, é do organizador, não está cancelado e a linha não mudou, a rota lê `vagas_ocupadas` e responde `422` com o formulário preenchido e, no campo lotação, "A lotação não pode ser menor que as vagas ocupadas (N)". A lotação anterior fica.
- **Porquê**: a condição no mesmo `UPDATE` vale também com uma compra simultânea (não há janela entre ler as vagas e gravar a lotação), e o `check` da decisão 1 é a segunda barreira. A mensagem é a literal do PRD.
- **Alternativas**: validar na aplicação com uma leitura antes (janela de corrida).

## 12. Testes

- **Unidade**: `decidir` do gateway (resultado por final e faixas de atraso com sorteio 0 e 1, fator); validação do cartão; gerador de código (alfabeto e tamanho); rótulos do status.
- **Integração (Postgres real)**: migração 003 e os `check`s (`vagas_ocupadas` acima da lotação é recusado pelo banco); `comprar` para cada resultado; **concorrência**: 30 compras simultâneas por `comprar` num evento de lotação 5 dão exatamente 5 ingressos e 25 `esgotado`, repetido em dois eventos novos (constitution, princípio IV); invariante contador = pendentes + confirmados; laço: aprova, recusa e devolve a vaga, ignora evento cancelado, não devolve vaga duas vezes com dois laços, e aplica ingressos vencidos ao começar (reinício).
- **Ponta a ponta (HTTP)**: uma suíte por história, com login, compra pelo formulário e "Meus ingressos" recarregado, conferindo as mensagens literais (princípio IV); inclui o tempo de resposta da compra com `0003` (SC-001) e os quatro critérios cross-feature em que a F03 consome.
- A prova de que o teste de concorrência não passa à toa é feita na implementação: trocando o `UPDATE` condicional por "contar e depois inserir", o teste tem de reprovar.
