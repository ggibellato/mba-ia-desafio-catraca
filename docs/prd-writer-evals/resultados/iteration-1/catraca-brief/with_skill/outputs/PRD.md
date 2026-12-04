# Catraca

## 1. Resumo Executivo

Catraca é uma plataforma web de venda de ingressos e controle de entrada para eventos. Organizadores (contas criadas pela seed) cadastram eventos, publicam, ajustam lotação e preço, cancelam e fazem o check-in na porta. Participantes criam a própria conta, compram ingressos na vitrine pública e acompanham o status e o código de cada ingresso em "Meus ingressos". Parceiros externos vendem os mesmos ingressos por uma API de contrato fixo, autenticada pelo cabeçalho `X-Api-Key`.

O valor central é vender sem nunca ultrapassar a lotação, mesmo com compras simultâneas vindas da vitrine e da API, e manter um único estado consistente de cada ingresso do pagamento até a catraca. Toda compra é de um ingresso, nasce `pending` (pendente), ocupa vaga imediatamente e é respondida sem esperar o gateway de pagamento; a resposta do gateway (simulado, decidida pelo final do cartão) leva o ingresso a `confirmed` (confirmado) ou `declined` (recusado). O cancelamento do evento é irreversível e, em até 10 segundos, estorna os confirmados e cancela os pendentes.

Em alto nível: um único aplicativo local serve a vitrine, a área do participante, a área do organizador (uma página de gestão com URL própria por evento, com edição, publicação, cancelamento, check-in e painel) e a API de parceiros, sobre um banco relacional transacional que é a fonte única de verdade de eventos e ingressos. Um processo de fundo simula o gateway e aplica as respostas apenas a ingressos que ainda estão pendentes.

## 2. Problema e Oportunidade

### O Problema

**Overbooking em vendas concorrentes**
- Quando dois canais (vitrine e parceiro) vendem a mesma lotação, verificações "conta e depois insere" sem exclusão mútua deixam passar vendas além da capacidade.
- Em um evento de 2 vagas com 50 tentativas simultâneas, um sistema ingênuo pode emitir vários ingressos acima do limite.
- Cada ingresso vendido além da lotação é uma pessoa barrada na porta e um estorno manual.

**Pagamento lento travando a venda**
- Gateways podem levar de 2 a 40 segundos para responder; esperar a resposta segura a requisição do comprador e do parceiro.
- Sem reserva imediata de vaga, a vaga pode ser vendida a outro comprador enquanto o primeiro paga.
- Respostas que chegam tarde (depois do cancelamento do evento) podem "ressuscitar" ingressos se não houver regra de precedência.

**Entrada sem controle confiável**
- Sem código único por ingresso, o mesmo ingresso pode entrar duas vezes ou um ingresso de outro evento ser aceito.
- Ingressos ainda pendentes ou recusados podem ser aceitos por engano na porta.
- Sem mensagens padronizadas, o porteiro não sabe por que um ingresso foi barrado.

**Cancelamento e números divergentes**
- Cancelar um evento exige estornar confirmados e cancelar pendentes; feito à mão, leva horas e deixa ingressos em estado errado.
- Vendas de parceiros ficam fora dos relatórios do organizador, que não sabe a receita real nem as vagas restantes.
- Mudanças de preço recalculam vendas passadas e distorcem a receita.

**Acesso indevido entre organizadores**
- Organizadores que acessam por URL a página de gestão de outro organizador podem ver ou alterar eventos alheios.
- Participantes e visitantes não devem chegar à área de organizador.

### A Oportunidade

- **Overbooking** → reserva de vaga atômica por evento (Motor de ingressos), com teste automatizado de concorrência que prova que as vagas ocupadas nunca passam da lotação.
- **Pagamento lento** → compra respondida imediatamente como `pending`, vaga já ocupada, e gateway processado em segundo plano com transição apenas a partir de pendente.
- **Entrada sem controle** → código único de 8 caracteres por ingresso e check-in com cinco mensagens fixas avaliadas em ordem.
- **Cancelamento e números** → cancelamento irreversível com cascata imediata sobre os ingressos e painel que conta vitrine e API juntos, com receita pelo preço vigente no momento de cada compra.
- **Acesso indevido** → isolamento por dono em toda a área de organizador, inclusive no acesso direto por URL.

O diferencial é tratar vitrine e API como dois canais do mesmo motor de ingressos: lotação, painel, check-in e cancelamento valem igualmente para as duas origens.

## 3. Público-Alvo

### Usuários Principais

**Organizador de eventos**
- Conta criada pela seed; não se cadastra pelo produto.
- Precisa criar, publicar, editar, cancelar e acompanhar vários eventos próprios, cada um com página de gestão em URL própria.
- Opera o check-in na porta digitando o código do ingresso e precisa de uma resposta inequívoca em segundos.

**Participante**
- Cria a própria conta com nome, e-mail e senha; entra e sai quando quiser.
- Compra um ingresso por vez na vitrine, com cartão de 16 dígitos.
- Quer ver em "Meus ingressos" o evento, o status e o código de cada ingresso, recarregando a página para atualizar.

**Visitante**
- Sem login; navega pela vitrine de eventos publicados.
- Ao tentar comprar, é levado a entrar ou criar conta.

**Parceiro (sistema externo)**
- Revende ingressos pela API de parceiros, autenticado pela chave documentada no README.
- Precisa de um contrato estável: rotas, campos, códigos HTTP e códigos de erro fixos.
- Consulta o status do ingresso por polling, pois não há notificações.

### Perfil Comportamental

- Todos dependem de o status do ingresso ser o mesmo em qualquer tela ou rota que o mostre.
- Nenhum recebe atualização em tempo real; recarregar a página ou consultar a API de novo basta.
- Operam em ambiente local; datas usadas nos fluxos têm pelo menos um dia de folga, sem preocupação com fuso horário.

## 4. Objetivos

### Objetivos do Produto

1. **Garantir** que as vagas ocupadas de um evento nunca ultrapassem a lotação, em qualquer combinação de compras simultâneas pela vitrine e pela API.
2. **Responder** a toda compra sem esperar o gateway, com o ingresso já criado como `pending` e a vaga ocupada.
3. **Liberar** a entrada apenas de ingressos confirmados, uma única vez, com a mensagem correta entre as cinco de R10.
4. **Cancelar** eventos de forma irreversível, levando todos os ingressos ao status final correto em até 10 segundos.
5. **Isolar** cada organizador nos próprios eventos e cumprir o contrato da API de parceiros sem desvios.

### Métricas de Sucesso

1. Em um teste automatizado com 100 compras simultâneas (50 pela vitrine, 50 pela API) contra um evento de lotação 5, exatamente 5 ingressos são criados e 95 tentativas recebem `Ingressos esgotados` / `sold_out`; o teste roda 10 vezes seguidas sem falhar.
2. 95% das compras (vitrine e API) respondem em menos de 1 segundo, medido localmente com o gateway configurado para 30 a 40 segundos (final `0003`).
3. 100% dos casos de uma bateria de 5 cenários de check-in (um por mensagem de R10) exibem a mensagem exata; zero ingressos com duas entradas liberadas em 20 tentativas simultâneas com o mesmo código.
4. 100% dos ingressos de um evento cancelado com 10 confirmados e 10 pendentes estão `refunded` ou `cancelled` em até 10 segundos após o cancelamento, e continuam assim depois de todas as respostas tardias do gateway (até 40 segundos).
5. Zero acessos bem-sucedidos de um organizador a eventos de outro em uma bateria que testa todas as ações da página de gestão por URL direta; 100% das respostas da API de parceiros conferem com o contrato (status HTTP e corpo) em uma bateria cobrindo cada rota e cada código de erro.

## 5. Histórias de Usuário

### F01. Fundação, contas e controle de acesso
- Como participante, quero criar minha conta informando nome, e-mail e senha para poder comprar ingressos.
- Como participante, quero entrar com e-mail e senha e sair quando quiser para proteger minha conta.
- Como organizador, quero entrar com a conta que veio da seed para acessar a área de organizador.
- Como sistema, quero bloquear a área de organizador para visitantes e participantes para que só organizadores operem eventos.
- Como avaliador, quero subir o produto localmente com um comando documentado no README, já com as contas de organizador da seed e a chave de parceiro, para testar sem configuração manual.

### F02. Gestão de eventos
- Como organizador, quero criar um evento com nome, data e hora de início, local, lotação e preço para começar a vendê-lo.
- Como organizador, quero que o evento nasça como rascunho para revisá-lo antes de publicar.
- Como organizador, quero publicar um rascunho para que ele apareça na vitrine e na API de parceiros.
- Como organizador, quero editar um evento rascunho ou publicado, inclusive lotação e preço, sem reduzir a lotação abaixo das vagas ocupadas.
- Como organizador, quero cancelar um evento publicado, com confirmação explícita, sabendo que é irreversível.
- Como organizador, quero uma página de gestão com URL própria por evento para editar, publicar, cancelar, fazer check-in e ver o painel no mesmo lugar.
- Como organizador, quero ver na lista da área de organizador apenas os meus eventos.

### F03. Motor de ingressos e gateway simulado
- Como sistema, quero reservar a vaga e criar o ingresso `pending` de forma atômica para que a lotação nunca seja ultrapassada, mesmo com compras simultâneas.
- Como sistema, quero gerar um código único para cada ingresso para que ele possa ser usado no check-in.
- Como sistema, quero registrar o valor pago com o preço vigente no momento da compra para que mudanças de preço não alterem vendas passadas.
- Como sistema, quero enviar a compra ao gateway simulado em segundo plano e aplicar a resposta (aprovado ou recusado) apenas se o ingresso ainda estiver pendente.
- Como sistema, quero, ao cancelamento do evento, estornar os confirmados e cancelar os pendentes em até 10 segundos e ignorar respostas tardias do gateway.

### F04. Vitrine e "Meus ingressos"
- Como visitante, quero ver a lista de eventos publicados e não cancelados com data, local, preço e vagas disponíveis.
- Como visitante, quero ser levado ao login ao tentar comprar e voltar à página do evento depois de entrar.
- Como participante, quero comprar um ingresso informando o número do cartão e ver na hora o código e o status pendente.
- Como participante, quero ver `Ingressos esgotados` no lugar do botão de compra quando não há vaga, ou como resposta se a vaga acabar durante minha tentativa.
- Como participante, quero ver em "Meus ingressos" o evento, o status e o código de cada ingresso que comprei, e recarregar para ver o status novo.

### F05. API de parceiros
- Como parceiro, quero listar os eventos à venda com o preço em centavos e as vagas disponíveis.
- Como parceiro, quero comprar um ingresso informando o e-mail do comprador e o cartão e receber `202` com o ingresso pendente.
- Como parceiro, quero receber erros com códigos fixos, na ordem do contrato, para tratar cada caso automaticamente.
- Como parceiro, quero consultar um ingresso pelo `ticketId`, de qualquer canal de venda, para acompanhar status e check-in.

### F06. Check-in
- Como organizador, quero digitar o código de um ingresso na página de gestão do evento e ver uma das cinco mensagens fixas.
- Como organizador, quero que um ingresso já utilizado seja barrado com `Ingresso já utilizado`, mesmo se dois porteiros digitarem o mesmo código ao mesmo tempo.
- Como organizador, quero que códigos de outro evento sejam recusados com `Ingresso inválido para este evento`.

### F07. Painel do evento
- Como organizador, quero ver na página de gestão os números Confirmados, Pendentes, Check-ins, Vagas disponíveis, Receita e Estornados do evento.
- Como organizador, quero que o painel conte as vendas da vitrine e da API juntas.
- Como organizador, quero que a Receita use o preço vigente no momento de cada compra, não o preço atual.

## 6. Funcionalidades

### F01. Fundação, contas e controle de acesso

**Fornece:**
- Contas de organizador da seed (id, nome, e-mail) e identificação do organizador logado para filtrar eventos por dono (usado por F02)
- Conta do participante logado (id, nome, e-mail) para vincular compras da vitrine e listar "Meus ingressos" (usado por F04)

**Capacidades:**
- Aplicação web única, executada localmente, que serve vitrine, área do participante, área de organizador e a API de parceiros; banco relacional transacional (PostgreSQL) como fonte única de verdade; processo de fundo no mesmo projeto para tarefas assíncronas.
- Subida local com um comando documentado no README, que cria o esquema, roda a seed e inicia aplicação e processo de fundo.
- Seed com 2 organizadores (necessários para provar o isolamento de R13), com e-mail e senha listados no README; a seed é idempotente (rodar de novo não duplica contas).
- README documenta também a chave de parceiro usada no cabeçalho `X-Api-Key` (valor configurável por variável de ambiente, com valor padrão documentado).
- Cadastro de participante: nome (2 a 100 caracteres), e-mail (formato válido, único, comparado sem diferenciar maiúsculas), senha (mínimo 8 caracteres) e confirmação de senha. Não existe cadastro de organizador pelo produto.
- Senhas guardadas com hash adaptativo (bcrypt ou argon2), nunca em texto.
- Sessão por cookie HttpOnly, válida por 7 dias ou até o logout.
- Papéis: visitante (sem sessão), participante e organizador. Rotas sob `/organizador` exigem papel organizador; `/meus-ingressos` e a compra na vitrine exigem participante.
- Organizador logado não compra pela vitrine (a compra exige papel participante).

**Experiência:**
- Cabeçalho em todas as páginas: link "Eventos" (vitrine); para visitante, "Entrar" e "Criar conta"; para participante, "Meus ingressos", nome e "Sair"; para organizador, "Meus eventos", nome e "Sair".
- `/cadastro`: formulário com nome, e-mail, senha e confirmação; validação por campo ao enviar, com a mensagem abaixo do campo; sucesso entra automaticamente e leva à vitrine.
- `/entrar`: e-mail e senha; após login, participante volta à página de origem (parâmetro de retorno interno) ou à vitrine; organizador vai a `/organizador/eventos`.
- "Sair" encerra a sessão e leva à vitrine.
- Visitante que acessa `/organizador/...` ou `/meus-ingressos` é levado a `/entrar`; participante que acessa `/organizador/...` recebe a página "Acesso restrito a organizadores" com status HTTP 403.

**Tratamento de Erros:**
- E-mail já cadastrado: "Este e-mail já está cadastrado", sem criar a conta.
- Credenciais inválidas: "E-mail ou senha incorretos", mensagem única que não revela se o e-mail existe.
- Senha e confirmação diferentes: "As senhas não conferem".
- Sessão expirada durante uma ação protegida: redireciona a `/entrar` com retorno à página atual, sem executar a ação.
- Banco indisponível na subida: o processo encerra com mensagem no console indicando a falha de conexão, em vez de subir sem banco.

### F02. Gestão de eventos

**Consome:**
- F01: identificação do organizador logado e contas de organizador da seed (id, nome, e-mail)

**Fornece:**
- Evento com id, nome, data e hora de início, local, lotação, preço vigente e estado (rascunho, publicado, cancelado) (usado por F03, F04, F05, F06, F07)
- Página de gestão do evento com URL própria, restrita ao dono, onde são montados check-in e painel (usado por F06, F07)
- Ação de cancelamento do evento, que dispara a cascata sobre os ingressos (usado por F03)

**Capacidades:**
- Campos do evento (R01): nome (1 a 120 caracteres), data e hora de início (obrigatória, no futuro ao criar e ao editar), local (1 a 200 caracteres), lotação (inteiro, mínimo 1), preço em reais (maior que zero, duas casas decimais, guardado em centavos).
- IDs de evento são strings no formato `evt_` seguido de 10 caracteres alfanuméricos minúsculos aleatórios.
- Estados: rascunho → publicado → cancelado. Todo evento nasce rascunho (R02). Só rascunho pode ser publicado; só publicado pode ser cancelado (R11). Cancelado é final: não pode ser editado nem republicado.
- Edição permitida em rascunho e publicado. A nova lotação precisa ser maior ou igual às vagas ocupadas (pendentes + confirmados) no momento da gravação (R03); a verificação é feita sob o mesmo bloqueio do evento usado pela compra (F03), para que uma compra simultânea não invalide a checagem.
- Mudança de preço vale só para compras posteriores (R03): ingressos já criados mantêm o valor pago gravado (F03).
- Cada evento tem a página de gestão em `/organizador/eventos/{id}` (R04).
- Isolamento (R13): a listagem `/organizador/eventos` mostra apenas eventos do organizador logado; qualquer página ou ação sobre evento de outro organizador responde "Evento não encontrado" com HTTP 404, sem revelar que o evento existe.
- Cancelamento: na mesma transação marca o evento como cancelado e aciona a cascata de ingressos de F03; o evento sai imediatamente da vitrine e da API (R11).

**Experiência:**
- `/organizador/eventos`: tabela com nome, data e hora, estado ("Rascunho", "Publicado", "Cancelado"), lotação e vagas disponíveis, ordenada por data de início crescente; botão "Novo evento". Sem eventos: "Você ainda não criou eventos".
- "Novo evento": formulário com os cinco campos; ao salvar com sucesso, leva à página de gestão do evento recém-criado com o aviso "Evento criado como rascunho".
- Página de gestão: cabeçalho com nome, estado e dados do evento; seções "Dados do evento" (formulário de edição), "Check-in" (F06) e "Painel" (F07); botões "Publicar" (só em rascunho) e "Cancelar evento" (só em publicado).
- "Publicar": muda o estado e mostra "Evento publicado".
- "Cancelar evento": abre confirmação com o texto "O cancelamento é irreversível: ingressos confirmados serão estornados e pendentes serão cancelados." e os botões "Confirmar cancelamento" e "Voltar". Após confirmar, a página mostra o estado "Cancelado", o formulário fica somente leitura e os botões de publicar e cancelar somem.
- Validações por campo ao salvar: "Informe o nome", "A data de início precisa estar no futuro", "Informe o local", "A lotação deve ser um número inteiro maior ou igual a 1", "O preço deve ser maior que zero".

**Tratamento de Erros:**
- Redução de lotação abaixo das vagas ocupadas: "A lotação não pode ser menor que as vagas ocupadas (N)", com N atual; nada é gravado.
- Edição, publicação ou cancelamento de evento já cancelado (por exemplo, em outra aba): "Evento cancelado não pode ser alterado"; nada muda.
- Publicação de evento já publicado ou cancelamento de rascunho: ação recusada com "Ação não permitida no estado atual do evento".
- Acesso ou ação sobre evento de outro organizador: HTTP 404 "Evento não encontrado", sem efeito.
- Falha no meio do cancelamento: a transação é desfeita por inteiro; o evento continua publicado e a mensagem "Não foi possível cancelar o evento. Tente novamente." é exibida.

### F03. Motor de ingressos e gateway simulado

**Consome:**
- F02: evento com id, lotação, preço vigente e estado; ação de cancelamento do evento

**Fornece:**
- Operação de compra de um ingresso (evento, e-mail do comprador, número do cartão, participante opcional) com resultado: ingresso criado, evento indisponível, esgotado ou cartão inválido (usado por F04, F05)
- Ingresso com id, código, evento, status, `checkedIn`, valor pago, canal de origem, e-mail do comprador e participante vinculado (quando houver) (usado por F04, F05, F06, F07)
- Vagas ocupadas e vagas disponíveis por evento conforme R05 (usado por F04, F05, F07)

**Capacidades:**
- Vagas ocupadas = ingressos `pending` + `confirmed`; vagas disponíveis = lotação − vagas ocupadas, e zero em evento cancelado (R05).
- Compra (R06): um ingresso por compra. Ordem de verificação: cartão com exatamente 16 dígitos numéricos (senão é rejeitada antes de criar o ingresso); evento existente, publicado e não cancelado; vaga disponível. A compra bloqueia a linha do evento (transação com `SELECT ... FOR UPDATE`), conta as vagas ocupadas, cria o ingresso `pending` e confirma a transação; sem vaga, nada é criado e o resultado é esgotado (R07). Isso serializa compras e edições de lotação do mesmo evento, garantindo que vagas ocupadas nunca passem da lotação, nem com compras simultâneas.
- A prova de R07 é um teste automatizado que dispara 100 compras simultâneas contra um evento de lotação 5 e verifica que exatamente 5 ingressos foram criados; roda no conjunto de testes padrão.
- A compra retorna assim que a transação confirma, sem esperar o gateway (meta: menos de 1 segundo).
- Ingresso: id `tkt_` + 10 caracteres alfanuméricos minúsculos; código único global de 8 caracteres maiúsculos `A-Z0-9` (ex.: `K7Q2M9XA`), garantido por índice único com nova geração em caso de colisão (R09); valor pago = preço vigente do evento no momento da compra (R03); `checkedIn` começa `false`.
- Status e rótulos: `pending` (pendente), `confirmed` (confirmado), `declined` (recusado), `cancelled` (cancelado), `refunded` (estornado).
- Gateway simulado, modo padrão: cada compra gera uma resposta agendada e persistida no banco, com atraso aleatório uniforme conforme o final do cartão: `0001` aprovado em 2 a 5 s; `0002` recusado em 2 a 5 s; `0003` aprovado em 30 a 40 s; `0004` recusado em 30 a 40 s; qualquer outro final recusado em 2 a 5 s.
- O processo de fundo verifica respostas vencidas a cada 500 ms e as aplica com atualização condicional (só se o status ainda for `pending`): aprovado → `confirmed`; recusado → `declined`, liberando a vaga (R08). Resposta para ingresso que não está mais pendente é descartada sem alterar nada (R11).
- Cascata de cancelamento (R11): na transação do cancelamento do evento (F02), todos os `confirmed` passam a `refunded` e todos os `pending` a `cancelled`; como é síncrona, ocorre bem antes do limite de 10 segundos. `declined` não muda. `checkedIn` é preservado.
- Compras pela API não ficam vinculadas a contas de participante, mas valem para lotação, painel, check-in e cancelamento exatamente como as da vitrine.

**Experiência:**
- Funcionalidade sem tela própria: seus resultados aparecem em F04 (confirmação da compra, `Ingressos esgotados`, "Meus ingressos"), F05 (respostas da API), F06 (check-in) e F07 (painel).
- O status novo fica visível em qualquer canal na próxima leitura (recarregar a página ou consultar a API), sem atualização em tempo real.

**Tratamento de Erros:**
- Duas compras simultâneas para a última vaga: exatamente uma cria o ingresso; a outra recebe o resultado esgotado.
- Colisão de código ao gerar: nova tentativa automática (até 5); se todas colidirem, a transação é desfeita e a compra falha com erro interno, sem ocupar vaga.
- Reinício do processo de fundo com respostas pendentes: como as respostas agendadas ficam no banco, são aplicadas ao voltar; nenhum ingresso fica pendente para sempre por causa do reinício.
- Resposta do gateway chegando depois do cancelamento: descartada pela atualização condicional; o ingresso permanece `refunded` ou `cancelled`.
- Falha ao gravar a resposta do gateway: a resposta continua agendada e é tentada de novo no próximo ciclo de 500 ms.

### F04. Vitrine e "Meus ingressos"

**Consome:**
- F01: conta do participante logado (id, nome, e-mail)
- F02: evento com id, nome, data e hora de início, local, preço vigente e estado
- F03: operação de compra de um ingresso; ingresso com código, evento, status e participante vinculado; vagas disponíveis por evento

**Fornece:**
- Ingressos vendidos pela vitrine, com canal de origem vitrine (usado por F07)

**Capacidades:**
- Vitrine `/`: apenas eventos publicados e não cancelados (R02), ordenados por data de início crescente, com nome, data e hora, local, preço em reais (ex.: "R$ 100,00") e vagas disponíveis (R05). Acesso livre para visitantes.
- Página do evento `/eventos/{id}`: mesmos dados e a área de compra. Evento em rascunho, cancelado ou inexistente responde "Evento não disponível" com HTTP 404.
- Com vagas disponíveis igual a zero, a área de compra mostra `Ingressos esgotados` no lugar do formulário (R07).
- Compra exige participante logado; o e-mail do comprador é o e-mail da conta; o ingresso fica vinculado ao participante.
- Campo número do cartão: exatamente 16 dígitos numéricos, sem espaços (ex.: `4000000000000001`); fora disso a compra é rejeitada antes de criar o ingresso.
- "Meus ingressos" `/meus-ingressos`: todos os ingressos do participante, do mais recente para o mais antigo, com nome do evento, rótulo do status (`pendente`, `confirmado`, `recusado`, `cancelado`, `estornado`) e código (R09); ingressos de evento cancelado continuam listados, com o status novo.

**Experiência:**
- Visitante que clica em "Comprar ingresso" vai a `/entrar` e, após login como participante, volta à página do evento.
- Participante preenche o número do cartão e clica em "Comprar ingresso"; o botão fica desabilitado até a resposta para evitar envio duplo.
- Sucesso: a página mostra "Compra registrada" com o código do ingresso, o status `pendente` e o texto "Recarregue \"Meus ingressos\" para ver a confirmação do pagamento", com link para "Meus ingressos".
- Sem vaga no momento do envio: a página mostra `Ingressos esgotados` como resposta à tentativa e esconde o formulário.
- Vitrine vazia: "Nenhum evento à venda no momento". "Meus ingressos" vazio: "Você ainda não comprou ingressos", com link para a vitrine.

**Tratamento de Erros:**
- Cartão sem 16 dígitos: "O número do cartão deve ter 16 dígitos", nenhum ingresso criado e nenhuma vaga ocupada.
- Esgotado no envio: `Ingressos esgotados`, nenhum ingresso criado.
- Evento cancelado ou despublicado entre o carregamento e o envio: "Evento não disponível para compra", nenhum ingresso criado.
- Sessão expirada no envio: redireciona a `/entrar` com retorno à página do evento, sem criar ingresso.
- Erro interno na compra: "Não foi possível concluir a compra. Tente novamente.", sem ingresso criado (a transação é desfeita).

### F05. API de parceiros

**Consome:**
- F02: evento com id, nome, data e hora de início, preço vigente e estado
- F03: operação de compra de um ingresso; ingresso com id, código, evento, status e `checkedIn`; vagas disponíveis por evento

**Fornece:**
- Ingressos vendidos pela API, com canal de origem API e `buyerEmail`, sem participante vinculado (usado por F07)

**Capacidades:**
- Contrato fixo, copiado do brief, sem campos ou rotas adicionais.
- Toda rota exige o cabeçalho `X-Api-Key` com a chave de parceiro documentada no README; sem ele, ou com chave inválida, a resposta é `401` com `{"error":"unauthorized"}`. A chave é verificada antes de qualquer outra validação.
- `GET /api/partner/events` → `200` com a lista de eventos à venda (publicados e não cancelados), cada um com `id`, `name`, `startsAt` (ISO 8601 com deslocamento, ex.: `2026-12-05T21:00:00-03:00`), `priceCents` (preço vigente em centavos, inteiro) e `availableSeats` (vagas disponíveis de R05). Sem eventos à venda: `[]`.
- `POST /api/partner/events/{eventId}/purchases` com `Content-Type: application/json` e corpo `{ "buyerEmail": "...", "cardNumber": "..." }` → `202` com `{ "ticketId": "...", "code": "...", "status": "pending" }`.
- Erros da compra, depois da chave, nesta ordem: corpo inválido (campo faltando, e-mail mal formado ou cartão sem 16 dígitos; JSON malformado também conta como corpo inválido) → `422` com `{"error":"invalid_request"}`; evento inexistente, em rascunho ou cancelado → `404` com `{"error":"event_not_available"}`; falta de vaga → `409` com `{"error":"sold_out"}`.
- `GET /api/partner/tickets/{ticketId}` → `200` com `{ "ticketId", "code", "eventId", "status", "checkedIn" }`, para ingresso de qualquer canal de venda; ingresso inexistente → `404` com `{"error":"ticket_not_found"}`.
- IDs são strings (`evt_...`, `tkt_...`); `status` usa os valores da API (`pending`, `confirmed`, `declined`, `cancelled`, `refunded`).
- Respostas com `Content-Type: application/json`.

**Experiência:**
- O parceiro lista os eventos, compra com `POST` e recebe `202` imediatamente (sem esperar o gateway); depois consulta `GET /api/partner/tickets/{ticketId}` até o status deixar de ser `pending`.
- Exemplo de uso com `curl` documentado no README para as três rotas.

**Tratamento de Erros:**
- Sem `X-Api-Key` ou chave inválida, em qualquer rota (inclusive com corpo inválido ou evento inexistente): `401` `{"error":"unauthorized"}`.
- Corpo inválido para evento inexistente: `422` `{"error":"invalid_request"}` (a ordem do contrato prevalece).
- Evento cancelado com vagas: `404` `{"error":"event_not_available"}`.
- Evento sem vaga: `409` `{"error":"sold_out"}`, nenhum ingresso criado.
- `ticketId` inexistente: `404` `{"error":"ticket_not_found"}`.

### F06. Check-in

**Consome:**
- F02: página de gestão do evento (restrita ao dono) e estado do evento
- F03: ingresso com código, evento, status e `checkedIn`

**Fornece:**
- Marcação `checkedIn` dos ingressos que tiveram entrada liberada (usado por F07)

**Capacidades:**
- Campo "Código do ingresso" na seção "Check-in" da página de gestão (R04), disponível também em evento cancelado (decisão: o campo continua disponível e vale a lista de R10).
- O código digitado é aparado (espaços nas pontas) e convertido para maiúsculas antes da busca.
- Avaliação em ordem; a primeira situação verdadeira define a mensagem (R10):
  1. O código não existe ou é de outro evento: `Ingresso inválido para este evento`
  2. O evento está cancelado: `Evento cancelado`
  3. O ingresso não está confirmado: `Ingresso não confirmado`
  4. O ingresso já passou pelo check-in: `Ingresso já utilizado`
  5. Nenhuma das anteriores: `Entrada liberada`
- `Entrada liberada` grava `checkedIn = true` com atualização condicional (só se ainda `false`), de modo que, com dois envios simultâneos do mesmo código, apenas um recebe `Entrada liberada` e o outro `Ingresso já utilizado`.
- Check-in não muda o status do ingresso; é informação à parte (`checkedIn`).
- Só o organizador dono do evento faz check-in (R13).

**Experiência:**
- O organizador digita o código e pressiona Enter ou "Validar"; a mensagem aparece logo abaixo do campo, que é limpo e volta a receber o foco para o próximo código.
- `Entrada liberada` aparece em destaque de sucesso; as demais em destaque de alerta, com o texto exato.
- Campo vazio: "Informe o código do ingresso", sem consulta.

**Tratamento de Erros:**
- Código de ingresso de outro evento, mesmo do mesmo organizador: `Ingresso inválido para este evento`, sem alterar nada.
- Dois envios simultâneos do mesmo código confirmado: um `Entrada liberada`, outro `Ingresso já utilizado`.
- Ingresso `pending`, `declined`, `cancelled` ou `refunded` em evento não cancelado: `Ingresso não confirmado`, sem marcar check-in.
- Tentativa de check-in via requisição direta em evento de outro organizador: HTTP 404 "Evento não encontrado", sem marcar check-in.

### F07. Painel do evento

**Consome:**
- F02: página de gestão do evento (restrita ao dono), lotação e estado do evento
- F03: ingressos do evento com status, `checkedIn` e valor pago; vagas disponíveis por evento
- F04: ingressos vendidos pela vitrine
- F05: ingressos vendidos pela API
- F06: marcação `checkedIn` dos ingressos

**Capacidades:**
- Seção "Painel" da página de gestão (R12), com seis números, contando juntos os ingressos da vitrine e da API:
  - **Confirmados:** ingressos confirmados, inclusive os que já passaram pelo check-in
  - **Pendentes:** ingressos pendentes
  - **Check-ins:** ingressos confirmados que já passaram pelo check-in
  - **Vagas disponíveis:** conforme R05 (zero em evento cancelado)
  - **Receita:** soma do valor pago pelos ingressos confirmados, com o preço vigente no momento de cada compra, exibida em reais (ex.: "R$ 1.250,00")
  - **Estornados:** ingressos estornados
- Valores calculados na leitura a partir dos ingressos (não há contadores gravados que possam divergir).
- Painel visível apenas ao organizador dono (R13), em qualquer estado do evento.

**Experiência:**
- Seis indicadores com o rótulo exato (Confirmados, Pendentes, Check-ins, Vagas disponíveis, Receita, Estornados) e o valor; evento sem vendas mostra zeros e "R$ 0,00".
- Atualização ao recarregar a página; texto auxiliar "Recarregue a página para atualizar os números".

## 7. Fora de Escopo

**Ambiente e infraestrutura**
- Deploy e qualquer ambiente além do local.
- Escala horizontal, filas externas e alta disponibilidade.

**Pagamento e comunicação**
- Gateway de pagamento real; apenas o gateway simulado descrito.
- Estorno financeiro real: `refunded` é apenas o status do ingresso.
- E-mail e notificações de qualquer tipo.
- Atualização em tempo real: recarregar a página ou consultar a API de novo basta.

**Contas**
- Cadastro de organizador pelo produto (contas vêm da seed).
- Recuperação de senha, edição de perfil e exclusão de conta.
- Gestão de chaves de parceiro pela interface (uma chave configurada e documentada no README).

**Ingressos e eventos**
- Mais de um ingresso por compra, mapa de assentos, cancelamento ou transferência de ingresso pelo participante.
- Exclusão de eventos, despublicação de evento publicado e reativação de evento cancelado.
- Desfazer check-in.
- Vínculo de compras da API a contas de participante.

**Produto**
- App mobile e qualidade visual: nenhum critério avalia design.
- Tratamento de fuso horário: o produto usa o horário de Brasília (`-03:00`) em todas as datas.

## 8. Grafo de Dependências

| # | Funcionalidade | Prioridade | Dependências |
|---|----------------|------------|--------------|
| F01 | Fundação, contas e controle de acesso | 1 | Nenhuma |
| F02 | Gestão de eventos | 1 | F01 |
| F03 | Motor de ingressos e gateway simulado | 1 | F02 |
| F04 | Vitrine e "Meus ingressos" | 1 | F01, F02, F03 |
| F05 | API de parceiros | 1 | F02, F03 |
| F06 | Check-in | 1 | F02, F03 |
| F07 | Painel do evento | 1 | F02, F03, F04, F05, F06 |

O Painel (F07) depende diretamente de cinco funcionalidades porque R12 exige contar as vendas da vitrine (F04) e da API (F05) e os check-ins (F06) sobre a página de gestão (F02) e os ingressos (F03); sem qualquer uma delas, um dos seis números não pode ser verificado.

### Funcionalidades de Fundação
Estas funcionalidades montam a infraestrutura compartilhada do projeto. Em um projeto novo, precisam ser implementadas em sequência, antes ou junto de qualquer funcionalidade que dependa delas:
- **F01 Fundação, contas e controle de acesso** — cria o projeto da aplicação, o esquema do banco e as migrações, a seed (organizadores e chave de parceiro), o processo de fundo, o layout com cabeçalho, as rotas base, a sessão e o middleware de papéis.

### Ondas de Execução
Funcionalidades da mesma onda podem ser construídas em paralelo. Uma onda só começa depois que todas as funcionalidades das ondas anteriores estiverem concluídas.

**Observação:** funcionalidades de fundação (ver "Funcionalidades de Fundação" acima) não podem rodar em paralelo em um projeto novo, mesmo que apareçam juntas em uma onda: compartilham arquivos de estrutura e precisam ser implementadas em sequência até a base estar pronta.

- **Onda 1**: F01
- **Onda 2**: F02
- **Onda 3**: F03
- **Onda 4**: F04, F05, F06
- **Onda 5**: F07

### Níveis de prioridade
- **1** = Essencial — o produto não funciona sem ela
- **2** = Importante — agrega valor significativo
- **3** = Desejável — melhoria incremental

```mermaid
graph TD
  F01[F01 Fundação] --> F02[F02 Eventos]
  F02 --> F03[F03 Motor]
  F01 --> F04[F04 Vitrine]
  F02 --> F04
  F03 --> F04
  F02 --> F05[F05 API]
  F03 --> F05
  F02 --> F06[F06 Check-in]
  F03 --> F06
  F02 --> F07[F07 Painel]
  F03 --> F07
  F04 --> F07
  F05 --> F07
  F06 --> F07
```

## 9. Critérios de Aceite

### F01. Fundação, contas e controle de acesso
- [ ] **F01-AC1** — Com um único comando documentado no README, o produto sobe localmente com banco, seed e processo de fundo; os 2 organizadores da seed entram com as credenciais do README e a chave de parceiro do README é aceita no cabeçalho `X-Api-Key`. (R13)
- [ ] **F01-AC2** — Um visitante cria conta com nome, e-mail e senha de 8+ caracteres, fica logado e vê "Meus ingressos" e "Sair" no cabeçalho; tentar cadastrar o mesmo e-mail de novo mostra "Este e-mail já está cadastrado" e não cria conta. (R09)
- [ ] **F01-AC3** — Login com senha errada mostra "E-mail ou senha incorretos"; "Sair" encerra a sessão e `/meus-ingressos` passa a redirecionar para `/entrar`. (R09)
- [ ] **F01-AC4** — Visitante que acessa qualquer URL sob `/organizador` é levado a `/entrar`; participante logado recebe HTTP 403 "Acesso restrito a organizadores". (R13)
- [ ] **F01-AC5** — Não existe tela ou rota de cadastro de organizador: contas criadas em `/cadastro` sempre têm papel participante e não acessam `/organizador`. (R13)

### F02. Gestão de eventos
- [ ] **F02-AC1** — O organizador cria um evento com nome, data e hora futura, local, lotação 1 e preço R$ 0,01; o evento é salvo como "Rascunho" e a página de gestão abre em `/organizador/eventos/{id}`. (R01, R02, R04)
- [ ] **F02-AC2** — Criar ou editar com data de início no passado, lotação 0, lotação não inteira, preço 0 ou negativo é recusado com a mensagem do campo, sem gravar. (R01)
- [ ] **F02-AC3** — Evento em rascunho não aparece na vitrine nem em `GET /api/partner/events`; após "Publicar" passa a aparecer nos dois. (R02)
- [ ] **F02-AC4** — Com 3 vagas ocupadas (pendentes + confirmados), reduzir a lotação para 2 é recusado com "A lotação não pode ser menor que as vagas ocupadas (3)"; reduzir para 3 é aceito. (R03, R05)
- [ ] **F02-AC5** — Editar e publicar um evento cancelado é recusado com "Evento cancelado não pode ser alterado"; a página de gestão de um cancelado não mostra os botões "Publicar" e "Cancelar evento". (R11)
- [ ] **F02-AC6** — "Cancelar evento" exige a confirmação "Confirmar cancelamento"; ao escolher "Voltar", o evento continua publicado. (R11)
- [ ] **F02-AC7** — A página de gestão de cada evento reúne edição, publicação, cancelamento, check-in e painel na mesma URL própria. (R04)
- [ ] **F02-AC8** — O organizador A vê em `/organizador/eventos` apenas os próprios eventos; ao acessar a URL da página de gestão de um evento do organizador B, ou enviar edição, publicação ou cancelamento para ele, recebe HTTP 404 "Evento não encontrado" e o evento de B não muda. (R13)

### F03. Motor de ingressos e gateway simulado
- [ ] **F03-AC1** — Uma compra válida cria um ingresso `pending` com código único de 8 caracteres e é respondida antes de o gateway responder (menos de 1 segundo com cartão final `0003`); a vaga já fica ocupada. (R05, R06, R09)
- [ ] **F03-AC2** — Teste automatizado: 100 compras simultâneas contra um evento de lotação 5 criam exatamente 5 ingressos, e as demais recebem o resultado esgotado; repetido 10 vezes, nunca há mais de 5 vagas ocupadas. (R07)
- [ ] **F03-AC3** — Cartão final `0001` leva o ingresso a `confirmed` entre 2 e 5 segundos; final `0002` a `declined` entre 2 e 5 segundos; final `0003` a `confirmed` entre 30 e 40 segundos; final `0004` a `declined` entre 30 e 40 segundos; final `0005` a `declined` entre 2 e 5 segundos. (R08)
- [ ] **F03-AC4** — Quando um ingresso passa a `declined`, a vaga é liberada: em evento de lotação 1, após a recusa, uma nova compra é aceita. (R05, R08)
- [ ] **F03-AC5** — Cartão com 15 ou 17 dígitos, ou com letras, é rejeitado sem criar ingresso e sem ocupar vaga. (R06)
- [ ] **F03-AC6** — Ingresso comprado a R$ 100,00 mantém valor pago de R$ 100,00 depois que o preço do evento muda para R$ 150,00; a compra seguinte grava R$ 150,00. (R03)
- [ ] **F03-AC7** — Ao cancelar um evento com ingressos confirmados e pendentes, em até 10 segundos os confirmados estão `refunded` e os pendentes `cancelled`; `declined` não muda. (R11)
- [ ] **F03-AC8** — Ingresso pendente com cartão final `0003` em evento cancelado durante a espera continua `cancelled` depois que a resposta de aprovação do gateway chega (30 a 40 segundos). (R11)
- [ ] **F03-AC9** — Em evento cancelado, as vagas disponíveis são zero, independentemente da lotação. (R05)

### F04. Vitrine e "Meus ingressos"
- [ ] **F04-AC1** — A vitrine lista apenas eventos publicados e não cancelados, com nome, data e hora, local, preço e vagas disponíveis, sem exigir login. (R02, R05)
- [ ] **F04-AC2** — Visitante que clica em "Comprar ingresso" é levado a `/entrar` e, após entrar como participante, volta à página do evento. (R06)
- [ ] **F04-AC3** — Participante compra com `4000000000000001`, vê "Compra registrada" com o código e o status `pendente`, e o ingresso aparece em "Meus ingressos" com evento, status e código. (R06, R09)
- [ ] **F04-AC4** — Evento com vagas disponíveis zero mostra `Ingressos esgotados` no lugar do formulário de compra. (R07)
- [ ] **F04-AC5** — Se a última vaga é vendida entre o carregamento da página e o envio, a tentativa mostra `Ingressos esgotados` e nenhum ingresso é criado. (R07)
- [ ] **F04-AC6** — Cartão com menos de 16 dígitos mostra "O número do cartão deve ter 16 dígitos", nenhum ingresso aparece em "Meus ingressos" e as vagas disponíveis não mudam. (R06)
- [ ] **F04-AC7** — "Meus ingressos" mostra os rótulos `pendente`, `confirmado`, `recusado`, `cancelado` e `estornado` (nunca os valores da API) e lista apenas os ingressos do participante logado. (R09)
- [ ] **F04-AC8** — A página de um evento em rascunho ou cancelado responde "Evento não disponível" (HTTP 404) e não permite compra. (R02, R11)

### F05. API de parceiros
- [ ] **F05-AC1** — Qualquer rota sem `X-Api-Key`, ou com chave inválida, responde `401` com `{"error":"unauthorized"}`, inclusive quando o corpo também é inválido; nenhuma listagem ou compra acontece. (R02, R06)
- [ ] **F05-AC2** — `GET /api/partner/events` responde `200` com apenas eventos publicados e não cancelados, cada um com `id`, `name`, `startsAt`, `priceCents` e `availableSeats` igual às vagas disponíveis de R05. (R02, R05)
- [ ] **F05-AC3** — `POST /api/partner/events/{eventId}/purchases` com `buyerEmail` e `cardNumber` válidos responde `202` com `ticketId`, `code` e `status` `pending`, sem esperar o gateway. (R06)
- [ ] **F05-AC4** — Corpo sem `buyerEmail`, com e-mail mal formado ou com `cardNumber` sem 16 dígitos responde `422` `{"error":"invalid_request"}`, mesmo para evento inexistente. (R06)
- [ ] **F05-AC5** — Compra válida para evento inexistente, em rascunho ou cancelado responde `404` `{"error":"event_not_available"}`. (R02, R11)
- [ ] **F05-AC6** — Compra válida para evento publicado sem vaga responde `409` `{"error":"sold_out"}` e não cria ingresso. (R07)
- [ ] **F05-AC7** — `GET /api/partner/tickets/{ticketId}` responde `200` com `ticketId`, `code`, `eventId`, `status` e `checkedIn`; `ticketId` inexistente responde `404` `{"error":"ticket_not_found"}`. (R09)

### F06. Check-in
- [ ] **F06-AC1** — Código inexistente, ou de ingresso de outro evento, mostra `Ingresso inválido para este evento`. (R10)
- [ ] **F06-AC2** — Em evento cancelado, o código de um ingresso desse evento mostra `Evento cancelado`. (R10, R11)
- [ ] **F06-AC3** — Ingresso `pending` ou `declined` de evento não cancelado mostra `Ingresso não confirmado` e não marca check-in. (R10)
- [ ] **F06-AC4** — Ingresso `confirmed` mostra `Entrada liberada` na primeira vez e `Ingresso já utilizado` na segunda. (R10)
- [ ] **F06-AC5** — Dois envios simultâneos do mesmo código confirmado resultam em exatamente um `Entrada liberada` e um `Ingresso já utilizado`. (R10)
- [ ] **F06-AC6** — O código é aceito com espaços nas pontas e em minúsculas, e o status do ingresso continua `confirmed` após o check-in. (R10)
- [ ] **F06-AC7** — Um organizador não consegue fazer check-in em evento de outro organizador, nem por requisição direta: recebe HTTP 404 e o ingresso não é marcado. (R13)

### F07. Painel do evento
- [ ] **F07-AC1** — O painel mostra os rótulos `Confirmados`, `Pendentes`, `Check-ins`, `Vagas disponíveis`, `Receita` e `Estornados`; evento sem vendas mostra 0, 0, 0, lotação, "R$ 0,00" e 0. (R12)
- [ ] **F07-AC2** — Com 2 confirmados (1 com check-in), 1 pendente e lotação 10, o painel mostra Confirmados 2, Pendentes 1, Check-ins 1 e Vagas disponíveis 7. (R05, R12)
- [ ] **F07-AC3** — Com um confirmado comprado a R$ 100,00 e outro a R$ 150,00 depois da mudança de preço, a Receita é "R$ 250,00"; ingressos pendentes e recusados não entram na Receita. (R03, R12)
- [ ] **F07-AC4** — Após o cancelamento, Confirmados e Pendentes vão a 0, Estornados mostra o número de antigos confirmados e Vagas disponíveis é 0. (R05, R11, R12)
- [ ] **F07-AC5** — O painel de um evento de outro organizador não é acessível (HTTP 404). (R13)

### Integração entre Funcionalidades
- [ ] **X-F01-F02-1** — O organizador A da seed entra (F01) e vê em `/organizador/eventos` (F02) apenas os eventos que criou, nunca os do organizador B. (F01 → F02) (R13)
- [ ] **X-F01-F02-2** — Uma sessão de participante (F01) não consegue abrir nem acionar nenhuma página de gestão de evento (F02), e um visitante é levado a `/entrar`. (F01 → F02) (R13)
- [ ] **X-F01-F04-1** — Um participante recém-cadastrado (F01) compra na vitrine (F04) e o ingresso aparece só em "Meus ingressos" dele; outro participante não o vê. (F01 → F04) (R06, R09)
- [ ] **X-F02-F03-1** — Um evento em rascunho (F02) não aceita compra no motor (F03); após publicá-lo, a compra é aceita. (F02 → F03) (R02, R06)
- [ ] **X-F02-F03-2** — Ao aumentar a lotação de um evento esgotado de 1 para 2 (F02), o motor (F03) aceita exatamente mais uma compra. (F02 → F03) (R03, R05, R07)
- [ ] **X-F02-F03-3** — O cancelamento confirmado na página de gestão (F02) leva, em até 10 segundos, os ingressos do motor (F03) a `refunded` e `cancelled`. (F02 → F03) (R11)
- [ ] **X-F02-F04-1** — Publicar um evento (F02) faz ele aparecer na vitrine (F04); cancelá-lo faz ele sumir da vitrine. (F02 → F04) (R02, R11)
- [ ] **X-F02-F04-2** — Mudar o preço na gestão (F02) altera o preço exibido na vitrine (F04) para as próximas compras. (F02 → F04) (R03)
- [ ] **X-F03-F04-1** — Compra na vitrine (F04) com final `0001` aparece em "Meus ingressos" como `pendente` e, ao recarregar após 5 segundos, como `confirmado`, com o mesmo código gerado pelo motor (F03). (F03 → F04) (R06, R08, R09)
- [ ] **X-F03-F04-2** — Quando o motor (F03) registra vagas disponíveis zero (por compras de qualquer canal), a vitrine (F04) mostra `Ingressos esgotados`; após uma recusa do gateway libera a vaga, o formulário volta a aparecer. (F03 → F04) (R07, R08)
- [ ] **X-F02-F05-1** — Publicar (F02) faz o evento aparecer em `GET /api/partner/events` (F05) com `priceCents` igual ao preço vigente; cancelar faz ele sumir e a compra passar a responder `404` `{"error":"event_not_available"}`. (F02 → F05) (R02, R11)
- [ ] **X-F03-F05-1** — Compra pela API (F05) decrementa `availableSeats` em 1; com final `0001`, `GET /api/partner/tickets/{ticketId}` mostra `confirmed` após 5 segundos; após o cancelamento do evento mostra `refunded`. (F03 → F05) (R05, R06, R08, R11)
- [ ] **X-F03-F05-2** — Um ingresso comprado na vitrine é retornado por `GET /api/partner/tickets/{ticketId}` (F05) com o mesmo `code` e `status` registrados pelo motor (F03). (F03 → F05) (R09)
- [ ] **X-F03-F05-3** — Compras simultâneas pela vitrine e pela API contra o mesmo evento (F03) nunca ocupam mais vagas que a lotação; a API responde `409` `{"error":"sold_out"}` às excedentes. (F03 → F05) (R07)
- [ ] **X-F02-F06-1** — O campo de check-in (F06) fica na página de gestão do evento (F02), e um código de ingresso de outro evento do mesmo organizador é recusado com `Ingresso inválido para este evento`. (F02 → F06) (R04, R10)
- [ ] **X-F02-F06-2** — Depois que o evento é cancelado na gestão (F02), o check-in (F06) de um ingresso desse evento mostra `Evento cancelado`. (F02 → F06) (R10, R11)
- [ ] **X-F03-F06-1** — Um ingresso comprado pela API e confirmado pelo gateway (F03) recebe `Entrada liberada` no check-in (F06), e em seguida `GET /api/partner/tickets/{ticketId}` mostra `checkedIn` `true`; um ingresso ainda `pending` recebe `Ingresso não confirmado`. (F03 → F06) (R08, R10)
- [ ] **X-F02-F07-1** — O painel (F07) aparece na página de gestão (F02) e, após o cancelamento do evento, mostra Vagas disponíveis 0. (F02 → F07) (R04, R05, R12)
- [ ] **X-F03-F07-1** — Uma compra (F03) aparece em Pendentes no painel (F07); após a aprovação do gateway, passa a Confirmados; após uma recusa, sai de Pendentes e Vagas disponíveis volta a subir. (F03 → F07) (R08, R12)
- [ ] **X-F04-F07-1** — Uma compra confirmada pela vitrine (F04) entra em Confirmados e na Receita do painel (F07). (F04 → F07) (R12)
- [ ] **X-F05-F07-1** — Uma compra confirmada pela API (F05) entra em Confirmados e na Receita do painel (F07) exatamente como uma da vitrine; após o cancelamento, conta em Estornados. (F05 → F07) (R11, R12)
- [ ] **X-F06-F07-1** — Um check-in com `Entrada liberada` (F06) aumenta Check-ins em 1 no painel (F07) sem reduzir Confirmados. (F06 → F07) (R12)
