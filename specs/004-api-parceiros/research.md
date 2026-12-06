# Pesquisa: API de parceiros

Cada decisão com o que foi escolhido, o porquê e as alternativas consideradas. Nenhuma dependência nova e nenhuma migração: a F04 é uma borda HTTP sobre o que a F01, a F02 e a F03 já guardam (`chaves_parceiro`, `eventos`, `ingressos`).

## 1. Um plugin Fastify no prefixo `/api/partner`

- **Decisão**: módulo `src/parceiros/`, com o plugin `rotasDeParceiros` registrado em `src/app.ts` com `prefix: "/api/partner"`. Dentro dele: o gancho da chave (decisão 2), o leitor de corpo (decisão 3) e as três rotas. O mesmo processo e a mesma porta das páginas, então `$API` = `$WEB` (`http://localhost:3000`, já no README).
- **Porquê**: o princípio V pede um processo para páginas e API. O plugin encapsula o que é só da API (chave, leitor de corpo, respostas JSON) sem mexer no comportamento das páginas: o experimento da decisão 3 mostrou que o leitor de corpo do plugin não alcança o formulário da vitrine.
- **Alternativas**: servidor separado numa segunda porta (mais um endereço para subir, derrubar e documentar, sem ganho); rotas soltas no `app.ts` com a checagem da chave repetida em cada uma.

## 2. A chave é conferida no `onRequest`, antes de ler o corpo

- **Decisão**: um gancho `onRequest` no plugin lê o cabeçalho `X-Api-Key` e consulta `select 1 from chaves_parceiro where chave = $1`. Sem cabeçalho, vazio, repetido ou desconhecido → `401` com `{"error":"unauthorized"}`, e a requisição para ali.
- **Porquê**: o contrato manda verificar a chave antes de tudo ("Depois da chave, os erros da compra são verificados nesta ordem", enunciado, "API de parceiros (contrato fixo)"). No Fastify o corpo é lido entre o `onRequest` e o `preHandler`; com os leitores padrão e a chave no `preHandler`, um corpo ilegível sem chave responderia `400` antes do `401`. Com o leitor da decisão 3 a leitura nunca falha, mas o `onRequest` continua sendo o lugar certo: a chave independe de qualquer leitor, e uma chamada sem chave é recusada sem ler o corpo. O experimento confirmou: com a chave no `onRequest`, `POST` sem chave e com JSON quebrado responde `401`.
- **Detalhes**: a chave vem da tabela da seed (F01), não de variável de ambiente, para valer a mesma fonte que o README documenta. Uma consulta por requisição por chave primária é barata nesta escala; sem cache, para que uma chave removida deixe de valer na hora.
- **Alternativas**: comparar com uma constante no código (duplicaria a seed); `preHandler` (quebra a ordem com corpo ilegível, acima).

## 3. O corpo da compra é lido pela própria API: sempre `422`, nunca `400` ou `415`

- **Experimento** (Fastify 5.12.8 instalado, `app.inject`, plugin com o gancho da decisão 2):

  | Corpo enviado | Padrão do Fastify | Com o leitor da API |
  |---|---|---|
  | JSON válido | `200`, objeto | texto, lido pela rota |
  | JSON quebrado (`{x`) | `400` `FST_ERR_CTP_INVALID_JSON_BODY` | texto |
  | `Content-Type: application/json` e corpo vazio | `400` `FST_ERR_CTP_EMPTY_JSON_BODY` | texto vazio |
  | `text/plain` com JSON | `200`, **texto** | texto |
  | `application/x-www-form-urlencoded` | `200`, **objeto** (via `@fastify/formbody` da vitrine) | texto |
  | sem `Content-Type`, com corpo | `415` `FST_ERR_CTP_INVALID_MEDIA_TYPE` | texto |
  | tipo inventado (`foo/bar`) | `415` | texto |

  Com o padrão, a API teria respostas fora do contrato (`400`, `415`) e, pior, aceitaria uma compra por formulário (`buyerEmail=…&cardNumber=…`). Um segundo teste confirmou o encapsulamento: com o leitor dentro do plugin, `POST` de formulário fora de `/api` continua virando objeto.
- **Decisão**: no plugin, `removeAllContentTypeParsers()` e `addContentTypeParser("*", { parseAs: "string" }, …)`: todo corpo chega à rota como texto. A função pura `lerPedidoDeCompra(contentType, texto)` (`src/parceiros/corpo.ts`) devolve `{ buyerEmail, cardNumber }` ou `null`, e `null` vira `422` `{"error":"invalid_request"}`. É `null` quando:
  1. o tipo de mídia do `Content-Type` não é `application/json` (parâmetros como `; charset=utf-8` são aceitos; maiúsculas no tipo também);
  2. o texto não passa no `JSON.parse`, ou não é um objeto (lista, número, `null`);
  3. falta `buyerEmail` ou `cardNumber`, ou algum deles não é texto;
  4. `buyerEmail` não segue `FORMATO_DE_EMAIL` (decisão 4);
  5. `cardNumber` não casa com `^\d{16}$` (sem `trim`: espaço é inválido).
  Campos a mais são ignorados.
- **Porquê**: os Esclarecimentos da spec decidiram que corpo ilegível é corpo inválido (`422`). Ler o texto na rota põe a validação inteira num só lugar, testável sem HTTP.
- **Alternativas**: `setErrorHandler` traduzindo os códigos `FST_ERR_CTP_*` para `422` (não pega `text/plain` nem formulário, que passam como sucesso); schema JSON do Fastify na rota (gera `400` por padrão e exigiria outro tradutor de erro, para uma validação de dois campos).

## 4. E-mail: a regra do cadastro, num módulo comum

- **Decisão**: `FORMATO_DE_EMAIL` sai de `src/contas/rotas.ts` para `src/contas/email.ts` (`emailValido(texto)`), usado pelo cadastro e pela API. Regra: `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`.
- **Porquê**: decisão dos Esclarecimentos (a mesma regra do cadastro). Uma regra em dois lugares diverge com o tempo.
- **Alternativas**: copiar a expressão na API; biblioteca de validação (dependência nova sem critério que a peça, princípio V).

## 5. Ids com prefixo: `evt_42`, `tkt_51`

- **Decisão**: `src/parceiros/ids.ts` com `idDoEvento(n) → "evt_" + n`, `idDoIngresso(n) → "tkt_" + n` e as leituras `lerIdDoEventoDaApi(texto)` e `lerIdDoIngresso(texto)`, que aceitam só `^evt_[1-9]\d{0,14}$` e `^tkt_[1-9]\d{0,14}$` e devolvem o número ou `null`.
- **Porquê**: escolha registrada nos Esclarecimentos. A forma canônica (sem zero à esquerda) faz cada número ter um id só, igual ao que a API devolveu. O limite de 15 dígitos é o mesmo de `lerIdDoEvento` das páginas: um texto como `evt_99999999999999999999` estouraria o `bigint` no PostgreSQL e viraria `500`; aqui ele vira inexistente (`404`) sem consultar o banco.
- **Ordem**: na compra, o corpo é validado antes do id do evento; um id ilegível com corpo válido é `404` `event_not_available`, e com corpo inválido é `422` (F04-AC6).
- **Alternativas**: o número como texto (`"42"`) e id opaco; os trade-offs estão nos Esclarecimentos da spec.

## 6. A compra reaproveita `comprar()` da F03 e só traduz o resultado

- **Decisão**: a rota chama `comprar(pool, { eventoId, canal: "api", contaId: null, email: buyerEmail, cartao: cardNumber }, { agora: new Date(), sortear: Math.random, fatorAtraso })` e traduz:

  | Resultado de `comprar` | Resposta |
  |---|---|
  | `ok` | `202` `{ "ticketId": "tkt_N", "code": "…", "status": "pending" }` |
  | `inexistente` (não existe ou rascunho) | `404` `{"error":"event_not_available"}` |
  | `indisponivel` (cancelado) | `404` `{"error":"event_not_available"}` |
  | `esgotado` | `409` `{"error":"sold_out"}` |
  | `cartao_invalido` | não acontece: o cartão já foi validado com a regra mais estrita da decisão 3; se acontecer, `422` |

- **Porquê**: a vaga, o preço vigente, o código único e a resposta do gateway (princípios II e III) já estão no núcleo e são provados pelos testes da F03. A F04 não reescreve nenhuma dessas regras; ela só garante a ordem do contrato antes de chamar o núcleo e o formato da resposta depois. `fatorAtraso` vem de `criarApp`, como na vitrine (1 no modo padrão, 0,1 nos testes).
- **Alternativas**: um caminho de compra próprio da API (duplicaria a garantia de R07, que é exatamente o que o X-F03-F04-1 cobra que seja a mesma).

## 7. Listagem: `listarAVenda` e `vagasDisponiveis`, com `startsAt` no fuso do produto

- **Decisão**: `GET /events` usa `listarAVenda(pool)` (F02, já filtra `status = 'publicado'` e ordena por início) e monta cada item com exatamente cinco campos: `id` (`evt_N`), `name`, `startsAt`, `priceCents` (`evento.preco`, já em centavos) e `availableSeats` (`vagasDisponiveis(evento)`, F03). `startsAt` vem de uma função nova `paraIsoComFuso(instante)` em `src/eventos/datas.ts`: `AAAA-MM-DDTHH:MM:SS-03:00`, no mesmo fuso fixo (`DESLOCAMENTO_DO_FUSO`) que as páginas usam.
- **Porquê**: a vitrine e a API mostram a mesma lista e as mesmas vagas (SC-006), lidas da mesma fonte. O formato com deslocamento é o do contrato (`2026-12-05T21:00:00-03:00`); o fuso é livre (enunciado, "Fora de escopo"), e o produto já fixou `-03:00`.
- **Alternativas**: `toISOString()` (sai em UTC com `Z`, diferente do exemplo do contrato); uma consulta própria (duplicaria o filtro de R02).

## 8. Consulta: uma leitura nova no repositório de ingressos

- **Decisão**: `buscarIngressoPorId(pool, id)` em `src/ingressos/repositorio.ts`, com `id`, `codigo`, `evento_id`, `status` e `checked_in`. A rota devolve exatamente `ticketId` (`tkt_N`), `code`, `eventId` (`evt_N`), `status` (o valor gravado, já em inglês) e `checkedIn`. Inexistente ou id ilegível → `404` `{"error":"ticket_not_found"}`. Sem filtro de canal: vale para ingresso da vitrine.
- **Porquê**: o ingresso é da F03; a leitura mora no repositório dele. O status é guardado com os valores da API desde a F03, então não há tradução.

## 9. Respostas com os campos exatos, sempre JSON

- **Decisão**: cada resposta é montada campo a campo numa função de formato (`src/parceiros/formato.ts`), nunca espalhando a linha do banco. Os testes de ponta a ponta comparam o corpo inteiro com `toEqual` (chaves exatas) e o `content-type` `application/json`.
- **Porquê**: FR-001 (nenhum campo a mais nem a menos) e o princípio I (o contrato não é redesenhado). O número do cartão e o e-mail nunca aparecem numa resposta.
- **Rotas inexistentes no prefixo** (`/api/partner/qualquer`, método errado): ficam com o `404` JSON padrão do Fastify. O contrato só define as três rotas; inventar um código de erro para o resto seria redesenhá-lo.

## 10. Testes

- **Unidade**: `lerPedidoDeCompra` (cada linha da tabela da decisão 3 e cada motivo de `null`), ids (formato e leitura, zero à esquerda, 16 dígitos, prefixo trocado), `paraIsoComFuso`, `emailValido`.
- **Ponta a ponta por HTTP** (`subirApp`, `fetch`, Postgres real), uma suíte por história mais os seis critérios cross-feature consumidos: listagem; compra; consulta; chave e ordem dos erros; concorrência.
- **R07 pela API (princípio IV)**: duas rodadas, cada uma num evento novo de lotação 5, de 30 `POST` simultâneos → exatamente 5 × `202`, 25 × `409` e 5 ingressos no banco. **Prova por mutação** na implementação: trocar o `UPDATE` condicional por "contar e depois inserir" precisa reprovar esse teste; o código é restaurado em seguida.
- **Tempos do gateway**: F04-AC10 (`0001` → `confirmed` em até 5 s) roda com o fator 1, os tempos reais, como o F03-AC2. F04-AC9 (`0004` → `declined` depois de 45 s) e X-F03-F04-3 rodam com o fator 0,1 (até 4,5 s); os 45 s reais ficam no contrato, porque a regra do tempo é do núcleo, já provada na F03, e um teste de 45 s nos gates não acrescenta cobertura.
- **Encapsulamento**: um teste da vitrine existente (compra pelo formulário) continua passando, provando que o leitor de corpo da API não vazou.
