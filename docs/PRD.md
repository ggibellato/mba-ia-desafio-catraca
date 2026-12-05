# Catraca

## 1. Resumo executivo

A Catraca é uma plataforma de venda de ingressos para eventos pequenos (shows em bar, workshops, meetups). Organizadores criam e operam os próprios eventos; participantes compram um ingresso por vez na vitrine; parceiros externos vendem os mesmos ingressos por uma API com contrato fixo. Na porta do evento, o organizador faz o check-in pelo código do ingresso e acompanha vendas, check-ins, receita e estornos num painel por evento.

O valor central é a coerência entre as partes: a lotação nunca é ultrapassada, nem com compras simultâneas pela vitrine e pela API; um evento cancelado deixa de vender e de deixar gente entrar; o painel conta o que de fato aconteceu com cada ingresso, inclusive estornos. Toda compra nasce pendente, ocupa vaga na hora e é respondida sem esperar o gateway de pagamento, que no modo padrão é simulado e responde conforme o final do cartão.

O produto sobe localmente com um único comando, já com a seed carregada (dois organizadores, um participante e a chave de parceiro), e roda sem nenhuma chave de pagamento real.

## 2. Problema e oportunidade

### O problema

**Lotação estourada sob pico de vendas**
- Num pico de vendas, um show de 100 lugares vendeu 112 ingressos: 12% acima da capacidade.
- Vendas por dois canais (vitrine e parceiros) disputam as mesmas vagas ao mesmo tempo.
- Compra aguardando o pagamento que não reserva vaga abre espaço para vender a mesma vaga duas vezes.

**Cancelamento que não chega às outras partes**
- Evento cancelado continuava deixando gente entrar no check-in.
- Ingressos de evento cancelado ficavam com status de confirmados, sem estorno.
- Resposta tardia do gateway (até 40 segundos) podia reverter um ingresso já cancelado.

**Painel que não bate com os ingressos**
- O painel somava estorno como receita.
- Mudança de preço recalculava vendas antigas com o preço novo.
- Vendas pela API não apareciam nos mesmos números que as da vitrine.

**Features que funcionam sozinhas e quebram juntas**
- Cada parte (compra, check-in, cancelamento) passava nos próprios testes e falhava na integração.
- Nenhum critério testava a fronteira entre duas partes.

### A oportunidade

- **Lotação estourada** → compra única, pendente desde o primeiro instante e ocupando vaga, com garantia de lotação sob concorrência compartilhada pela vitrine e pela API (F03, F04).
- **Cancelamento que não chega** → cancelamento irreversível que tira o evento de venda (F02); propagação que estorna e cancela os ingressos em até 10 segundos e ignora respostas tardias do gateway (F06); reflexo no check-in (F05), na API (F04) e no painel (F07).
- **Painel incoerente** → painel calculado a partir do status de cada ingresso, com o preço vigente em cada compra (F07).
- **Integração frágil** → cada dependência entre features tem um critério de aceite próprio que prova a passagem de dados entre elas (Seção 9).

## 3. Público-alvo

### Usuários principais

**Visitante**
- Navega sem login.
- Vê a vitrine com os eventos publicados e não cancelados.
- Precisa criar conta ou entrar para comprar.

**Participante**
- Cria a própria conta com nome, e-mail e senha; entra e sai.
- Compra um ingresso por vez, com cartão de 16 dígitos.
- Acompanha em "Meus ingressos" o evento, o status e o código de cada ingresso.

**Organizador**
- Não se cadastra pelo produto: a conta vem da seed.
- Cria, edita, publica e cancela os próprios eventos e faz o check-in na porta.
- Vê o painel de cada evento e nunca enxerga eventos de outro organizador.

**Parceiro**
- Sistema externo, sem interface, autenticado pelo cabeçalho `X-Api-Key`.
- Lista eventos à venda, compra ingressos e consulta ingressos de qualquer canal.
- Depende de um contrato estável: rotas, campos, status HTTP e códigos de erro fixos.

### Perfil comportamental

- Uso em eventos pequenos, com lotações de unidades a poucas centenas de lugares.
- Picos curtos de compra concorrente quando um evento é publicado.
- Recarregar a página para ver um status novo é aceitável; não há atualização em tempo real.

## 4. Objetivos

### Objetivos do produto

1. **Garantir** que as vagas ocupadas nunca passem da lotação, em qualquer canal e sob compras simultâneas.
2. **Confirmar** ou recusar cada compra conforme a resposta do gateway, sem bloquear quem compra.
3. **Propagar** o cancelamento de um evento a vitrine, API, check-in e painel.
4. **Exibir** no painel números que batem com o estado real dos ingressos.
5. **Subir** o produto inteiro com um comando, a partir de um clone limpo, sem chave de pagamento.

### Métricas de sucesso

1. Em duas rodadas, cada uma num evento novo de lotação 5, 30 compras simultâneas pela API resultam em exatamente 5 respostas `202` e 25 respostas `409`.
2. Compra com cartão de final `0001` fica `confirmed` em até 5 segundos; a resposta à compra chega antes do gateway responder, com status `pending`.
3. Em até 10 segundos após o cancelamento, 100% dos ingressos confirmados ficam `refunded` e 100% dos pendentes ficam `cancelled`, e continuam assim depois de 45 segundos.
4. Em todos os passos de verificação, os seis números do painel coincidem com a contagem dos ingressos por status (0 divergências).
5. Num clone limpo, um único comando deixa o produto acessível com a seed carregada; derrubar e subir de novo funciona sem erro.

## 5. Histórias de usuário

### F01. Fundação e contas
- Como mantenedor, quero subir tudo com um comando a partir de um clone limpo, com a seed carregada, para não depender de passos manuais.
- Como mantenedor, quero um comando que derrube tudo o que a subida iniciou, para não deixar porta nem container rodando.
- Como mantenedor, quero um comando que rode os gates do projeto, testes automatizados incluídos, para saber se a `main` está saudável.
- Como agente de código, quero um `AGENTS.md` na raiz com os comandos, as regras e o mapa dos artefatos, para trabalhar sem perguntar.
- Como visitante, quero criar uma conta de participante com nome, e-mail e senha, para poder comprar.
- Como participante ou organizador, quero entrar e sair com e-mail e senha, para acessar a minha área.
- Como o sistema, quero que a seed crie dois organizadores e um participante e possa rodar de novo sem erro, para que o ambiente seja reproduzível.

### F02. Gestão de eventos
- Como organizador, quero criar um evento com nome, data e hora de início, local, lotação e preço, para começar a vendê-lo.
- Como organizador, quero que o evento nasça como rascunho e só apareça na vitrine quando eu publicar, para revisar antes.
- Como organizador, quero editar lotação e preço de um evento publicado, para ajustar a venda.
- Como organizador, quero cancelar um evento publicado, para tirá-lo de venda de forma definitiva.
- Como organizador, quero uma página de gestão com endereço próprio para cada evento, para operar tudo dele num só lugar.
- Como organizador, quero ver só os meus eventos, para não misturar dados com outros organizadores.
- Como visitante, quero ver na vitrine os eventos publicados e não cancelados, para escolher o que comprar.

### F03. Compra na vitrine
- Como participante, quero comprar um ingresso na vitrine com o número do cartão, para garantir minha vaga.
- Como participante, quero que a compra responda na hora como pendente, sem esperar o pagamento, para não ficar travado na tela.
- Como participante, quero ver `Ingressos esgotados` quando não houver vaga, para saber que não dá para comprar.
- Como participante, quero ver em "Meus ingressos" o evento, o status e o código de cada ingresso, para usá-lo no check-in.
- Como o sistema, quero que a compra pendente ocupe vaga até a resposta do gateway e que a recusa libere a vaga, para nunca vender além da lotação.

### F04. API de parceiros
- Como parceiro, quero listar os eventos à venda com vagas disponíveis e preço em centavos, para oferecê-los aos meus clientes.
- Como parceiro, quero comprar um ingresso informando e-mail do comprador e cartão, recebendo o código na hora, para entregá-lo ao comprador.
- Como parceiro, quero consultar um ingresso de qualquer canal pelo id, para acompanhar a confirmação e o check-in.
- Como parceiro, quero respostas de erro previsíveis (`401`, `422`, `404`, `409`), para tratar cada caso no meu sistema.

### F05. Check-in
- Como organizador, quero informar o código de um ingresso na página de gestão e ver uma mensagem clara, para decidir se a pessoa entra.
- Como organizador, quero que um ingresso já usado seja barrado, para que o mesmo código não entre duas vezes.
- Como organizador, quero que o check-in de evento cancelado não libere entrada, para não deixar gente entrar num evento que não vai acontecer.
- Como organizador, quero que ingressos vendidos por parceiros passem pelo mesmo check-in, para ter uma única porta de entrada.

### F06. Estorno e cancelamento de ingressos
- Como o sistema, quero estornar os ingressos confirmados e cancelar os pendentes em até 10 segundos depois que o evento é cancelado, para que ninguém fique com ingresso válido de evento cancelado.
- Como o sistema, quero ignorar respostas do gateway que cheguem depois do cancelamento, para que o status final não seja revertido.
- Como participante, quero ver em "Meus ingressos" que o meu ingresso foi estornado ou cancelado, para saber o que aconteceu.
- Como parceiro, quero consultar pela API o status estornado ou cancelado dos ingressos que vendi, para avisar os compradores.

### F07. Painel do evento
- Como organizador, quero ver Confirmados, Pendentes, Check-ins, Vagas disponíveis, Receita e Estornados na página de gestão, para acompanhar o evento.
- Como organizador, quero que a receita use o preço vigente em cada compra e não conte estornos, para saber quanto de fato recebi.
- Como organizador, quero que as vendas da API apareçam nos mesmos números que as da vitrine, para ter uma visão única do evento.

## 6. Funcionalidades

### F01. Fundação e contas

**Provê:**
- Contas: organizador A, organizador B e participante da seed, com e-mail e senha documentados no README, e contas de participante criadas pelo cadastro (nome, e-mail, papel) (usadas por F02, F03)
- Chave de parceiro válida, documentada no README (usada por F04)
- Páginas base: cabeçalho com "Entrar", "Criar conta" e "Sair", página inicial (a vitrine, ainda sem eventos) e página inicial da área de organizador, já protegida pelo papel (usadas por F02)

**Capacidades:**
- Comando de subida: a partir de um clone limpo, sobe todos os serviços em containers, aplica a estrutura do banco e carrega a seed, sem nenhum outro passo. O único pré-requisito na máquina é Linux ou macOS com Docker, Git e Node.js LTS.
- Comando de derrubada: encerra tudo o que a subida iniciou; nenhuma porta do produto responde e nenhum container do projeto continua rodando.
- Comando de gates: roda as checagens do projeto, testes automatizados incluídos, e passa na `main`.
- Seed idempotente: cria dois organizadores, um participante e uma chave de parceiro; rodar de novo não gera erro nem duplica contas.
- Modo padrão com gateway simulado, sem nenhuma chave de pagamento real.
- Desenvolvimento em paralelo: várias cópias do produto, uma por worktree, rodam ao mesmo tempo sobre uma única instância de PostgreSQL, cada uma com o próprio banco e a própria porta; sem configuração, a cópia usa a porta 3000 (enunciado, requisito 4).
- `AGENTS.md` na raiz com os comandos de subir, derrubar e gates, as regras do projeto e o mapa dos artefatos; o arquivo específico da ferramenta de agente, se houver, aponta para ele.
- Cadastro de participante: nome, e-mail (formato válido, único) e senha, todos obrigatórios. Não existe cadastro de organizador.
- Login e logout por e-mail e senha para participantes e organizadores; cada conta tem um papel (participante ou organizador).
- Área de organizador acessível só a contas com papel de organizador; participante e visitante não acessam (R13).

**Experiência:**
- Cabeçalho com "Entrar" e "Criar conta" para visitantes; com o nome da conta e "Sair" para quem está logado; organizadores veem também o link para a área de organizador.
- Formulário de cadastro com os campos nome, e-mail e senha; erros de validação aparecem ao lado de cada campo, sem perder o que já foi digitado.
- Após o cadastro, o participante já entra logado e volta para a vitrine.
- Após o login, o organizador vai para a área de organizador e o participante para a vitrine.
- Visitante ou participante que abre um endereço da área de organizador é levado para o login ou vê uma página de acesso negado, sem nenhum dado de evento.

**Tratamento de erros:**
- E-mail já cadastrado: "Este e-mail já está em uso"; a conta não é criada.
- Credenciais erradas: "E-mail ou senha incorretos", sem dizer qual dos dois errou.
- Seed rodando de novo com as contas existentes: não duplica e termina sem erro.
- Porta do produto já ocupada na subida: o comando falha com uma mensagem que diz qual porta está em uso.
- Sessão expirada ao abrir a área de organizador: volta para o login.

### F02. Gestão de eventos

**Consome:**
- F01: contas de organizador da seed (organizador A, organizador B, papel); páginas base (cabeçalho, página inicial e página inicial da área de organizador, protegida pelo papel)

**Provê:**
- Evento: id, nome, data e hora de início, local, lotação, preço vigente, status do evento (rascunho, publicado, cancelado), momento do cancelamento e organizador dono (usado por F03, F04, F05, F06, F07)
- Vitrine com a página de cada evento à venda e a edição de evento com a validação de lotação (usadas por F03)
- Página de gestão do evento, com endereço próprio e acesso restrito ao organizador dono (usada por F05, F07)

**Capacidades:**
- Campos do evento (R01): nome (obrigatório), data e hora de início (obrigatória, no futuro ao criar e ao editar), local (obrigatório), lotação (inteiro, mínimo 1) e preço (em reais, maior que zero).
- Todo evento nasce como rascunho; a ação "Publicar" o torna publicado (R02).
- A vitrine pública lista só eventos publicados e não cancelados, com nome, data e hora, local e preço; os demais não aparecem e não aceitam compras (R02).
- Edição de evento não cancelado: aumentar a lotação é aceito; a mudança de preço vale só para as compras feitas depois dela (R03). A regra de que a lotação nunca fica menor que as vagas ocupadas é completada pela F03, dona das vagas.
- Cancelamento (R11): o organizador pode cancelar um evento publicado; o cancelamento é irreversível. O evento passa a cancelado, com o momento do cancelamento registrado, sai da vitrine, não vende mais e não pode ser editado nem republicado. A propagação aos ingressos é da F06.
- Cada evento tem uma página de gestão com endereço próprio, onde o organizador edita, publica, cancela, faz o check-in e vê o painel (R04).
- A lista de eventos da área de organizador mostra só os eventos do organizador logado; a página de gestão de um evento não exibe nenhum dado dele (nome, números ou ingressos) a outro organizador, a participante ou a visitante, mesmo acessada pelo endereço direto (R13).

**Experiência:**
- Lista "Meus eventos" com nome, data, status (rascunho, publicado, cancelado) e link para a página de gestão; botão "Criar evento".
- Formulário de criação e edição com os cinco campos; o preço é digitado em reais (ex.: 100,00) e exibido como "R$ 100,00".
- Página de gestão com os dados do evento, o botão "Publicar" enquanto for rascunho, "Editar" enquanto não estiver cancelado, "Cancelar evento" enquanto estiver publicado, e as seções de check-in e painel.
- "Cancelar evento" pede uma confirmação que explica que a ação é irreversível; depois, a página mostra o status cancelado, sem as ações de editar, publicar e cancelar.
- Vitrine com um cartão por evento à venda; clicar abre a página do evento com a área de compra.

**Tratamento de erros:**
- Data de início no passado, ao criar ou editar: "A data de início precisa estar no futuro"; nada é salvo.
- Lotação menor que 1 ou preço menor ou igual a zero: erro no campo; nada é salvo.
- Edição, publicação ou novo cancelamento de evento cancelado: a ação não é oferecida e uma tentativa direta é rejeitada sem alterar o evento.
- Cancelamento de rascunho: a ação não é oferecida; rascunho não está à venda.
- Outro organizador, participante ou visitante abrindo a página de gestão: acesso negado ou "não encontrado", sem nenhum dado do evento.

### F03. Compra na vitrine

**Consome:**
- F01: conta de participante (nome, e-mail)
- F02: evento (id, nome, lotação, preço vigente, status do evento); vitrine com a página de cada evento à venda; edição de evento com a validação de lotação

**Provê:**
- Núcleo de compra: validação do cartão, reserva de vaga com garantia de lotação sob concorrência, criação do ingresso pendente com código único, envio ao gateway e transição para `confirmed` ou `declined` (usado por F04)
- Ingressos: id, código, evento, status, `checkedIn`, preço pago, canal de venda e e-mail do comprador (usados por F04, F05, F06, F07)
- Vagas ocupadas e vagas disponíveis por evento, conforme R05 (usadas por F04, F07)
- Transição de status do ingresso que só altera ingresso ainda pendente de evento não cancelado (usada por F06)

**Capacidades:**
- Status do ingresso, com o rótulo na interface e o valor na API:
  - **pendente** (`pending`): compra criada, aguardando a resposta do gateway
  - **confirmado** (`confirmed`): o gateway aprovou
  - **recusado** (`declined`): o gateway recusou
  - **cancelado** (`cancelled`): estava pendente quando o evento foi cancelado
  - **estornado** (`refunded`): estava confirmado quando o evento foi cancelado
- Ter passado pelo check-in não é status: é a informação à parte `checkedIn`, que nasce `false`.
- Vagas ocupadas = ingressos pendentes + confirmados; vagas disponíveis = lotação − vagas ocupadas; em evento cancelado, zero (R05). A vitrine passa a mostrar as vagas disponíveis de cada evento.
- A edição de lotação da F02 passa a rejeitar lotação menor que as vagas ocupadas (R03).
- Cada compra é de um ingresso; nasce pendente, já ocupa vaga e é respondida sem esperar o gateway (R06).
- Sem vaga disponível, a compra é recusada; as vagas ocupadas nunca passam da lotação, nem com compras simultâneas de qualquer canal (R07).
- Gateway aprova → `confirmed`; recusa → `declined` e a vaga é liberada (R08). Resposta do gateway só altera ingresso que ainda está pendente e cujo evento não foi cancelado; se o evento já foi cancelado, a resposta é descartada, mesmo antes de a propagação da F06 rodar (R11).
- Gateway simulado, modo padrão, conforme o final do número do cartão:
  - final `0001`: aprovado, com resposta entre 2 e 5 segundos
  - final `0002`: recusado, com resposta entre 2 e 5 segundos
  - final `0003`: aprovado, com resposta entre 30 e 40 segundos
  - final `0004`: recusado, com resposta entre 30 e 40 segundos
  - qualquer outro final: recusado, com resposta entre 2 e 5 segundos
- O número do cartão tem 16 dígitos (ex.: `4000000000000001`); fora disso, a compra é rejeitada antes de criar o ingresso.
- Cada ingresso tem um código único em todo o produto, usado no check-in, e guarda o preço vigente no momento da compra (R09, R03).
- "Meus ingressos" lista, para o participante logado, o evento, o status (rótulo) e o código de cada ingresso que ele comprou (R09).

**Experiência:**
- Na página do evento na vitrine, visitante vê "Entrar para comprar"; participante vê o campo do número do cartão e o botão "Comprar".
- Sem vaga disponível, a página exibe `Ingressos esgotados` no lugar da compra; se a vaga acabar entre abrir a página e comprar, a tentativa responde com `Ingressos esgotados`.
- Após comprar, o participante vai para "Meus ingressos", onde o novo ingresso aparece como pendente com o código; recarregando a página, vê o status novo.

**Tratamento de erros:**
- Cartão sem 16 dígitos: "O número do cartão precisa ter 16 dígitos"; nenhum ingresso é criado e nenhuma vaga é ocupada.
- Sem vaga (inclusive por compra simultânea): `Ingressos esgotados`; nenhum ingresso é criado.
- Evento em rascunho, cancelado ou inexistente: a compra é recusada e nenhum ingresso é criado.
- Gateway recusa: o ingresso fica recusado e a vaga volta a ficar disponível.
- Lotação reduzida abaixo das vagas ocupadas: "A lotação não pode ser menor que as vagas ocupadas (N)"; a lotação anterior é mantida.

### F04. API de parceiros

**Consome:**
- F01: chave de parceiro válida
- F02: evento (id, nome, data e hora de início, preço vigente, status do evento)
- F03: núcleo de compra; ingressos (id, código, evento, status, `checkedIn`, e-mail do comprador); vagas disponíveis

**Provê:**
- Ingressos vendidos pela API, com e-mail do comprador, e a consulta `GET /api/partner/tickets/{ticketId}` (usados por F05, F06, F07)

**Capacidades:**
- Contrato fixo, copiado sem alteração. Toda rota exige o cabeçalho `X-Api-Key` com a chave de parceiro documentada no README; sem ele, ou com chave inválida, a resposta é `401` com `{"error":"unauthorized"}`. Os IDs são strings, no formato que a implementação escolher.
- Eventos à venda (publicados e não cancelados), com `availableSeats` igual às vagas disponíveis de R05:

```
GET /api/partner/events

200
[
  {
    "id": "evt_8f2k",
    "name": "Jazz no Porão",
    "startsAt": "2026-12-05T21:00:00-03:00",
    "priceCents": 10000,
    "availableSeats": 2
  }
]
```

- Compra de um ingresso:

```
POST /api/partner/events/{eventId}/purchases
Content-Type: application/json

{ "buyerEmail": "ana@example.com", "cardNumber": "4000000000000001" }

202
{ "ticketId": "tkt_51xq", "code": "K7Q2M9XA", "status": "pending" }
```

- Depois da chave, os erros da compra são verificados nesta ordem: corpo inválido (campo faltando, e-mail mal formado ou cartão sem 16 dígitos) responde `422` com `{"error":"invalid_request"}`; evento inexistente, em rascunho ou cancelado responde `404` com `{"error":"event_not_available"}`; falta de vaga responde `409` com `{"error":"sold_out"}`.
- Consulta de um ingresso, de qualquer canal de venda:

```
GET /api/partner/tickets/{ticketId}

200
{ "ticketId": "tkt_51xq", "code": "K7Q2M9XA", "eventId": "evt_8f2k", "status": "confirmed", "checkedIn": false }
```

- Ingresso inexistente responde `404` com `{"error":"ticket_not_found"}`.
- Compras pela API não ficam vinculadas a contas de participante, mas usam o mesmo núcleo de compra da F03 e valem para lotação, painel, check-in e cancelamento exatamente como as da vitrine.
- `priceCents` é o preço vigente do evento em centavos; `checkedIn` é lido do ingresso.

**Experiência:**
- Sem interface: o parceiro conversa com a API pela linha de comando ou pelo próprio sistema.
- A compra responde `202` imediatamente com `pending`; o parceiro consulta o ingresso para ver `confirmed` ou `declined`.
- O README documenta o endereço da API e a chave de parceiro.

**Tratamento de erros:**
- Sem `X-Api-Key` ou com chave errada, em qualquer das três rotas: `401` `{"error":"unauthorized"}`.
- `"cardNumber":"123"`, e-mail mal formado ou campo faltando: `422` `{"error":"invalid_request"}`, mesmo que o evento não exista.
- Evento inexistente, em rascunho ou cancelado: `404` `{"error":"event_not_available"}`.
- Sem vaga, inclusive entre compras simultâneas: `409` `{"error":"sold_out"}`.
- `ticketId` inexistente: `404` `{"error":"ticket_not_found"}`.

### F05. Check-in

**Consome:**
- F02: status do evento; página de gestão do evento
- F03: ingressos (código, evento, status, `checkedIn`)
- F04: ingressos vendidos pela API; consulta `GET /api/partner/tickets/{ticketId}`

**Provê:**
- Marcação `checkedIn` do ingresso (usada por F07)

**Capacidades:**
- Na página de gestão do evento, o organizador informa o código de um ingresso; a primeira situação verdadeira, na ordem, define a mensagem exibida (R10):
  1. O código não existe ou é de outro evento: `Ingresso inválido para este evento`
  2. O evento está cancelado: `Evento cancelado`
  3. O ingresso não está confirmado: `Ingresso não confirmado`
  4. O ingresso já passou pelo check-in: `Ingresso já utilizado`
  5. Nenhuma das anteriores: `Entrada liberada`
- Só o caso 5 altera dados: marca `checkedIn` como verdadeiro; o status do ingresso continua `confirmed`.
- Em evento cancelado, a mensagem `Evento cancelado` pode aparecer no lugar do campo de check-in; se o campo continuar disponível, vale a lista.
- Vale igualmente para ingressos da vitrine e da API.

**Experiência:**
- Campo "Código do ingresso" com botão "Fazer check-in" na página de gestão.
- A mensagem aparece logo abaixo do campo, com o texto exato da lista; o campo é limpo para o próximo código.

**Tratamento de erros:**
- Dois check-ins do mesmo código ao mesmo tempo: só um resulta em `Entrada liberada`; o outro, em `Ingresso já utilizado`.
- Código de outro evento: `Ingresso inválido para este evento`, sem revelar dados do outro evento.
- Quem não é o organizador dono do evento não alcança o check-in daquele evento (R13).

### F06. Estorno e cancelamento de ingressos

**Consome:**
- F02: evento (status do evento, momento do cancelamento)
- F03: ingressos (status); transição de status do ingresso que só altera ingresso ainda pendente de evento não cancelado
- F04: ingressos vendidos pela API; consulta `GET /api/partner/tickets/{ticketId}`

**Provê:**
- Ingressos com status `refunded` e `cancelled` (usados por F07)

**Capacidades:**
- Em até 10 segundos depois que um evento passa a cancelado, os ingressos `confirmed` dele passam a `refunded` e os `pending` a `cancelled` (R11).
- Resposta do gateway que chegue depois não muda o status de nenhum desses ingressos (R11).
- Ingressos `declined` continuam `declined`; `checkedIn` não muda.
- Vale igualmente para ingressos da vitrine e da API.
- Compra que fique pendente durante o cancelamento também passa a `cancelled` dentro do mesmo prazo.

**Experiência:**
- Em "Meus ingressos", o participante vê os rótulos estornado e cancelado; o parceiro vê `refunded` e `cancelled` na consulta da API.
- Recarregar a página mostra o status novo; não há atualização em tempo real.

**Tratamento de erros:**
- Gateway aprova ou recusa um ingresso já `cancelled` ou `refunded`, ou um ingresso ainda pendente de evento já cancelado: a resposta é descartada, e o ingresso termina `cancelled` ou `refunded` conforme o status que tinha no momento do cancelamento.
- Processo de propagação interrompido: ao voltar, conclui a propagação dos eventos cancelados que ficaram com ingressos `confirmed` ou `pending`.
- Cancelamento com centenas de ingressos: todos mudam dentro dos 10 segundos.

### F07. Painel do evento

**Consome:**
- F02: evento (lotação, status do evento); página de gestão do evento
- F03: ingressos (status, preço pago); vagas disponíveis
- F04: ingressos vendidos pela API
- F05: marcação `checkedIn` do ingresso
- F06: ingressos com status `refunded` e `cancelled`

**Capacidades:**
- Seis números na página de gestão, contando vendas da vitrine e da API (R12):
  - **Confirmados:** ingressos confirmados, inclusive os que já passaram pelo check-in
  - **Pendentes:** ingressos pendentes
  - **Check-ins:** ingressos confirmados que já passaram pelo check-in
  - **Vagas disponíveis:** conforme R05
  - **Receita:** soma do valor pago pelos ingressos confirmados, com o preço vigente no momento de cada compra
  - **Estornados:** ingressos estornados
- Ingressos recusados, cancelados e estornados não entram na receita (R12).
- Receita exibida em reais com duas casas (ex.: "R$ 350,00").
- Os números refletem o estado atual dos ingressos ao carregar a página.

**Experiência:**
- Bloco "Painel" na página de gestão, com os seis números rotulados exatamente como acima.
- Recarregar a página atualiza os números.
- Só o organizador dono do evento vê o painel (R13).

## 7. Fora de escopo

**Ambiente**
- Deploy e qualquer ambiente além do local.

**Integrações**
- Gateway de pagamento real, e-mail e notificações.

**Plataformas e visual**
- App mobile e qualidade visual: nenhum critério avalia design.

**Contas**
- Cadastro de organizador pelo produto.

**Ingressos**
- Mais de um ingresso por compra, mapa de assentos, cancelamento ou transferência de ingresso pelo participante.

**Atualização**
- Atualização em tempo real: recarregar a página para ver o status novo basta.

**Datas**
- Tratamento de fusos horários: o produto usa um único fuso; as datas usadas têm pelo menos um dia de folga.

## 8. Grafo de dependências

| # | Feature | Prioridade | Dependências |
|---|---------|------------|--------------|
| F01 | Fundação e contas | 1 | Nenhuma |
| F02 | Gestão de eventos | 1 | F01 |
| F03 | Compra na vitrine | 1 | F01, F02 |
| F04 | API de parceiros | 1 | F01, F02, F03 |
| F05 | Check-in | 1 | F02, F03, F04 |
| F06 | Estorno e cancelamento de ingressos | 1 | F02, F03, F04 |
| F07 | Painel do evento | 1 | F02, F03, F04, F05, F06 |

### Features de fundação
Estas features montam a infraestrutura compartilhada do projeto. Num projeto novo, precisam ser implementadas em sequência, antes ou junto de qualquer feature que dependa delas:
- **F01 Fundação e contas** — esqueleto da aplicação, banco e sua estrutura, comandos de subir, derrubar e gates, seed, `AGENTS.md`, contas, login e papéis

### Waves de execução
Features da mesma wave podem ser construídas em paralelo. Uma wave só começa depois que todas as features das waves anteriores estão concluídas.

**Nota:** features de fundação (ver "Features de fundação" acima) não podem rodar em paralelo num projeto novo, mesmo que apareçam juntas numa wave: elas compartilham arquivos de base e precisam ser implementadas em sequência até a base existir.

- **Wave 1**: F01
- **Wave 2**: F02
- **Wave 3**: F03
- **Wave 4**: F04
- **Wave 5**: F05, F06
- **Wave 6**: F07

### Níveis de prioridade
- **1** = Essencial — o produto não funciona sem ela
- **2** = Importante — agrega valor significativo
- **3** = Desejável — melhoria incremental

```mermaid
graph TD
  F01[Fundação] --> F02[Eventos]
  F01 --> F03[Compra]
  F02 --> F03
  F01 --> F04[API]
  F02 --> F04
  F03 --> F04
  F02 --> F05[Check-in]
  F03 --> F05
  F04 --> F05
  F02 --> F06[Estorno]
  F03 --> F06
  F04 --> F06
  F02 --> F07[Painel]
  F03 --> F07
  F04 --> F07
  F05 --> F07
  F06 --> F07
```

## 9. Critérios de aceite

### F01. Fundação e contas
- [ ] **F01-AC1** — Num clone limpo, o comando de subida deixa o produto acessível, com a seed carregada, sem nenhum outro passo (Harness mínimo)
- [ ] **F01-AC2** — Depois de derrubar, subir de novo funciona sem erro, inclusive na seed, e as credenciais da seed continuam funcionando (Harness mínimo)
- [ ] **F01-AC3** — O comando de derrubar encerra tudo o que a subida iniciou: nenhuma porta do produto responde e nenhum container do projeto aparece em `docker ps` (Harness mínimo)
- [ ] **F01-AC4** — O comando de gates roda testes automatizados e passa na `main` (Harness mínimo)
- [ ] **F01-AC5** — O produto sobe sem nenhuma chave de pagamento configurada, e a configuração padrão aponta para o gateway simulado (Harness mínimo)
- [ ] **F01-AC6** — O `AGENTS.md` da raiz tem os comandos de subir, derrubar e gates e o mapa dos artefatos; o arquivo específico da ferramenta de agente aponta para ele (Harness mínimo)
- [ ] **F01-AC7** — A seed cria dois organizadores e um participante; as credenciais e a chave de parceiro estão no README (Harness mínimo)
- [ ] **F01-AC8** — Um visitante cria uma conta de participante com nome, e-mail e senha, sai e entra de novo com as mesmas credenciais; e-mail repetido é rejeitado (Quem usa)
- [ ] **F01-AC9** — Participante logado e visitante não acessam nenhum endereço da área de organizador; organizador da seed acessa (R13)

### F02. Gestão de eventos
- [ ] **F02-AC1** — Evento criado com nome, data e hora de início, local, lotação 2 e preço R$ 100,00 é salvo como rascunho (R01, R02)
- [ ] **F02-AC2** — Criar ou editar evento com data de início no passado (ex.: ontem) é rejeitado, e nada é salvo (R01)
- [ ] **F02-AC3** — Lotação menor que 1 ou preço menor ou igual a zero é rejeitado (R01)
- [ ] **F02-AC4** — Rascunho não aparece na vitrine para um visitante; depois de publicado, aparece (R02)
- [ ] **F02-AC5** — Evento publicado aceita aumento de lotação e mudança de preço (R03)
- [ ] **F02-AC6** — Cada evento tem uma página de gestão com endereço próprio, que reabre o mesmo evento ao ser acessada diretamente (R04)
- [ ] **F02-AC7** — Na área de organizador, o organizador B não vê o evento do organizador A na lista e, abrindo o endereço da página de gestão desse evento, não vê nenhum dado dele (R13)
- [ ] **F02-AC8** — Logado como o participante da seed, e depois deslogado, o endereço da página de gestão de um evento não exibe nenhum dado dele (R13)
- [ ] **F02-AC9** — Evento publicado cancelado sai da vitrine, não pode ser editado nem republicado, e a ação de cancelar não volta a ser oferecida (R11, R02)
- [ ] **F02-AC10** — O organizador B não consegue cancelar evento do organizador A (R13)

### F03. Compra na vitrine
- [ ] **F03-AC1** — Compra na vitrine com o cartão `4000000000000001` responde sem esperar o gateway e o ingresso aparece em "Meus ingressos" como pendente, com evento, status e código (R06, R09)
- [ ] **F03-AC2** — Recarregando "Meus ingressos", o mesmo ingresso aparece como confirmado em até 5 segundos (R08, R09)
- [ ] **F03-AC3** — Ingresso pendente ocupa vaga: num evento de lotação 1 com uma compra pendente de final `0003`, a vitrine exibe `Ingressos esgotados` (R05, R06, R07)
- [ ] **F03-AC4** — Com o cartão final `0002`, o ingresso fica recusado e a vaga volta a ficar disponível (R05, R08)
- [ ] **F03-AC5** — Sem vaga disponível, a vitrine exibe `Ingressos esgotados` no lugar da compra ou como resposta à tentativa, e nenhum ingresso é criado (R07)
- [ ] **F03-AC6** — Cartão com menos ou mais de 16 dígitos é rejeitado antes de criar o ingresso, e as vagas disponíveis não mudam (Gateway de pagamento simulado)
- [ ] **F03-AC7** — Em 10 compras seguidas na vitrine, em dois eventos diferentes, os 10 códigos exibidos em "Meus ingressos" são diferentes entre si (R09)
- [ ] **F03-AC8** — Com o cartão final `0003`, o ingresso continua pendente por pelo menos 30 segundos e fica confirmado em até 40 segundos; com o final `0004`, fica recusado no mesmo intervalo (Gateway de pagamento simulado, R08)
- [ ] **F03-AC9** — Sem nenhuma chave de pagamento configurada, uma compra na vitrine com o cartão `4000000000000001` fica confirmada no modo padrão (Harness mínimo, Gateway de pagamento simulado)

### F04. API de parceiros
- [ ] **F04-AC1** — `GET /api/partner/events` com a chave válida responde `200` com uma lista em que cada item tem `id`, `name`, `startsAt`, `priceCents` e `availableSeats`, e um evento publicado de lotação 2 sem vendas aparece com `availableSeats` 2 (R02, R05)
- [ ] **F04-AC2** — `POST /api/partner/events/{eventId}/purchases` com corpo válido responde `202` com `ticketId`, `code` e `status` igual a `pending` (R06)
- [ ] **F04-AC3** — `GET /api/partner/tickets/{ticketId}` responde `200` com `ticketId`, `code`, `eventId`, `status` e `checkedIn` (API de parceiros)
- [ ] **F04-AC4** — Nas três rotas, sem o cabeçalho `X-Api-Key` e com uma chave errada, a resposta é `401` com `{"error":"unauthorized"}` (API de parceiros)
- [ ] **F04-AC5** — Compra com `"cardNumber":"123"`, com e-mail mal formado ou com campo faltando responde `422` com `{"error":"invalid_request"}` (API de parceiros, Gateway de pagamento simulado)
- [ ] **F04-AC6** — Compra de evento inexistente ou em rascunho responde `404` com `{"error":"event_not_available"}`, e corpo inválido para evento inexistente responde `422` (R02, API de parceiros)
- [ ] **F04-AC7** — Compra sem vaga responde `409` com `{"error":"sold_out"}` (R07)
- [ ] **F04-AC8** — Consulta de `ticketId` inexistente responde `404` com `{"error":"ticket_not_found"}` (API de parceiros)
- [ ] **F04-AC9** — Compra com o cartão `4000000000000004` responde `202` `pending`, e a consulta mostra `declined` passados 45 segundos (R08)
- [ ] **F04-AC10** — Compra com o cartão `4000000000000001` fica `confirmed` na consulta em até 5 segundos (R08)

### F05. Check-in
- [ ] **F05-AC1** — Código de ingresso confirmado sem check-in resulta em `Entrada liberada` (R10)
- [ ] **F05-AC2** — O mesmo código de novo resulta em `Ingresso já utilizado` (R10)
- [ ] **F05-AC3** — Código de ingresso pendente ou recusado resulta em `Ingresso não confirmado` (R10)
- [ ] **F05-AC4** — Código inexistente (ex.: `ZZZZZZZZ`) resulta em `Ingresso inválido para este evento` (R10)
- [ ] **F05-AC5** — Código de ingresso de outro evento resulta em `Ingresso inválido para este evento` (R10)
- [ ] **F05-AC6** — Em evento cancelado, código de ingresso do evento resulta em `Evento cancelado`, ou a mensagem aparece no lugar do campo (R10, R11)
- [ ] **F05-AC7** — Se o campo de check-in continuar disponível em evento cancelado, código de outro evento resulta em `Ingresso inválido para este evento` (R10)

### F06. Estorno e cancelamento de ingressos
- [ ] **F06-AC1** — Em até 10 segundos após o cancelamento do evento, ingressos confirmados aparecem como estornado e pendentes como cancelado em "Meus ingressos" (R11)
- [ ] **F06-AC2** — Ingresso pendente de cartão final `0003` cancelado junto com o evento continua cancelado passados 45 segundos da compra (R11)
- [ ] **F06-AC3** — Ingresso recusado antes do cancelamento continua recusado depois dele (R11)

### F07. Painel do evento
- [ ] **F07-AC1** — O painel mostra os seis números com os rótulos Confirmados, Pendentes, Check-ins, Vagas disponíveis, Receita e Estornados (R12)
- [ ] **F07-AC2** — Confirmados inclui os ingressos que já passaram pelo check-in, e Pendentes conta só os pendentes (R12)
- [ ] **F07-AC3** — Ingressos recusados não entram em nenhum número nem na receita, e liberam vaga em Vagas disponíveis (R05, R12)
- [ ] **F07-AC4** — Num evento de R$ 100,00 com dois ingressos confirmados, a mudança do preço para R$ 150,00 e da lotação para 3, seguida de uma terceira compra confirmada, resulta em Confirmados 3, Pendentes 0, Check-ins 0, Vagas disponíveis 0, Receita R$ 350,00 e Estornados 0 (R03, R12)
- [ ] **F07-AC5** — Só o organizador dono vê o painel do evento (R13)

### Integração entre features (Cross-Feature Integration)
- [ ] **X-F01-F02-1** — Só uma conta de organizador da seed (F01) alcança a área de organizador e cria eventos (F02); o organizador A e o organizador B da seed veem cada um só os próprios eventos (F01 → F02) (R13)
- [ ] **X-F01-F03-1** — Uma conta de participante criada pela interface (F01) compra na vitrine e vê o ingresso em "Meus ingressos" (F03); visitante deslogado não consegue comprar (F01 → F03) (R06, R09)
- [ ] **X-F02-F03-1** — Evento publicado (F02) aceita compra na vitrine (F03), e rascunho não aceita; a compra feita depois de uma mudança de preço guarda o preço novo (F02 → F03) (R02, R03)
- [ ] **X-F02-F03-2** — Reduzir a lotação de um evento (F02) para menos que as vagas ocupadas pelas compras (F03) é rejeitado; aumentar é aceito e abre vagas na vitrine (F02 → F03) (R03, R05)
- [ ] **X-F02-F03-3** — Depois de cancelado (F02), a página do evento na vitrine, aberta pelo endereço direto, não oferece compra (F03), e uma tentativa direta de compra é recusada sem criar ingresso (F02 → F03) (R02, R11)
- [ ] **X-F01-F04-1** — A chave de parceiro da seed, documentada no README (F01), é aceita pelas três rotas da API (F04); outra chave recebe `401` (F01 → F04) (API de parceiros)
- [ ] **X-F02-F04-1** — Rascunho (F02) não aparece em `GET /api/partner/events` (F04); depois de publicado, aparece com `priceCents` igual ao preço vigente em centavos (ex.: `10000` para R$ 100,00) (F02 → F04) (R02)
- [ ] **X-F02-F04-2** — Depois de cancelado (F02), o evento sai de `GET /api/partner/events` e a compra dele pela API (F04) responde `404` com `{"error":"event_not_available"}` (F02 → F04) (R02, R11)
- [ ] **X-F03-F04-1** — Compra pela API (F04) ocupa vaga no mesmo núcleo de compra da vitrine (F03): num evento de lotação 2 com uma compra confirmada pela vitrine e uma pendente pela API, `availableSeats` é 0, outra compra pela API responde `409` `sold_out` e a vitrine exibe `Ingressos esgotados` (F03 → F04) (R05, R07)
- [ ] **X-F03-F04-2** — Em duas rodadas, cada uma num evento novo com lotação 5, 30 compras simultâneas pela API (F04) resultam em exatamente 5 respostas `202` e 25 respostas `409`, e o núcleo de compra (F03) registra 5 ingressos (F03 → F04) (R07)
- [ ] **X-F03-F04-3** — Ingresso recusado pelo gateway (F03) aparece como `declined` na consulta da API (F04) e devolve a vaga a `availableSeats` (F03 → F04) (R08, R05)
- [ ] **X-F02-F05-1** — O check-in (F05) aparece na página de gestão do evento (F02) e só alcança ingressos daquele evento: código de outro evento resulta em `Ingresso inválido para este evento` (F02 → F05) (R04, R10)
- [ ] **X-F02-F05-2** — Depois que o organizador cancela o evento (F02), o check-in (F05) de um ingresso confirmado dele resulta em `Evento cancelado`, ou a mensagem aparece no lugar do campo (F02 → F05) (R10, R11)
- [ ] **X-F03-F05-1** — Ingresso confirmado comprado na vitrine (F03) resulta em `Entrada liberada` no check-in (F05), e ingresso pendente da vitrine resulta em `Ingresso não confirmado` (F03 → F05) (R09, R10)
- [ ] **X-F04-F05-1** — Ingresso confirmado comprado pela API (F04) resulta em `Entrada liberada` no check-in (F05) e a consulta da API passa a mostrar `checkedIn` `true`; ingresso da API com final `0004` ainda pendente resulta em `Ingresso não confirmado` (F04 → F05) (R10)
- [ ] **X-F02-F06-1** — O cancelamento feito na página de gestão (F02) dispara a propagação (F06): em até 10 segundos nenhum ingresso do evento continua `confirmed` ou `pending` (F02 → F06) (R11)
- [ ] **X-F03-F06-1** — Com um ingresso da vitrine pendente de final `0003` e outro confirmado de final `0001` (F03), cancelar o evento leva o confirmado a estornado e o pendente a cancelado (F06), e a resposta tardia do gateway não muda nenhum dos dois (F03 → F06) (R08, R11)
- [ ] **X-F04-F06-1** — Com a página de gestão do evento aberta antes das compras, T5 (final `0003`, pendente) e T6 (final `0001`, confirmado) comprados pela API (F04), cancelar o evento por essa página antes de 30 segundos da compra de T5 leva T6 a `refunded` e T5 a `cancelled` na consulta da API em até 10 segundos (F06), e T5 continua `cancelled` passados 45 segundos da compra (F04 → F06) (R11)
- [ ] **X-F04-F06-2** — Um ingresso comprado pela API (F04) com o cartão final `0001` logo antes do cancelamento do evento, ainda pendente no momento do cancelamento, termina `cancelled` na consulta da API em até 10 segundos e continua `cancelled` depois que o gateway responde: nunca `confirmed`, `refunded` nem `declined` (F04 → F06) (R11)
- [ ] **X-F02-F07-1** — O painel (F07) aparece na página de gestão do evento (F02), e o organizador B, abrindo o endereço da página de gestão de um evento do organizador A, não vê nenhum número do painel (F02 → F07) (R04, R13)
- [ ] **X-F03-F07-1** — Compras da vitrine (F03) contam no painel (F07): Confirmados, Pendentes, Vagas disponíveis e Receita batem com a contagem dos ingressos da vitrine por status (F03 → F07) (R05, R12)
- [ ] **X-F04-F07-1** — Depois de 30 compras simultâneas pela API (F04) num evento de lotação 5 com o cartão final `0001`, o painel (F07) mostra Confirmados 5 e Vagas disponíveis 0 em até 10 segundos (F04 → F07) (R07, R12)
- [ ] **X-F04-F07-2** — Num evento de R$ 100,00 com um ingresso confirmado da vitrine e um confirmado pela API (F04), o preço muda para R$ 150,00 e um terceiro ingresso é confirmado pela API; o painel (F07) mostra Confirmados 3 e Receita R$ 350,00 (F04 → F07) (R03, R12)
- [ ] **X-F05-F07-1** — Depois de um `Entrada liberada` no check-in (F05), o painel (F07) mostra Check-ins 1 e mantém o ingresso em Confirmados (F05 → F07) (R10, R12)
- [ ] **X-F06-F07-1** — Depois de cancelar um evento com um ingresso confirmado e um pendente (F06), o painel (F07) mostra Confirmados 0, Pendentes 0, Check-ins 0, Vagas disponíveis 0, Receita R$ 0,00 e Estornados 1: o estorno sai da receita (F06 → F07) (R11, R12)
