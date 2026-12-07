# Pesquisa: Painel do evento

Cada decisão com o que foi escolhido, o porquê e as alternativas consideradas. Nenhuma dependência nova e nenhuma migração: o painel só lê o que as outras features gravam (`eventos.lotacao` e `status`, da F02; `ingressos.status` e `preco_pago`, da F03; `checked_in`, da F05; `refunded` e `cancelled`, da F06).

## 1. Os seis números numa consulta só

- **Decisão**: `calcularPainel(pool, eventoId)` em `src/painel/painel.ts` faz um único `select` no evento com as contagens dos ingressos dele:

  ```sql
  select e.status, e.lotacao,
         count(*) filter (where i.status = 'confirmed')                  as confirmados,
         count(*) filter (where i.status = 'pending')                    as pendentes,
         count(*) filter (where i.status = 'confirmed' and i.checked_in) as checkins,
         coalesce(sum(i.preco_pago) filter (where i.status = 'confirmed'), 0) as receita,
         count(*) filter (where i.status = 'refunded')                   as estornados
    from eventos e left join ingressos i on i.evento_id = e.id
   where e.id = $1
   group by e.id
  ```

  e devolve `{ confirmados, pendentes, checkins, vagasDisponiveis, receita, estornados }`, com a receita em centavos.
- **Porquê**: um comando só enxerga um único estado do banco (no `READ COMMITTED` do PostgreSQL, cada comando lê o mesmo instante do começo ao fim). Assim os seis números não se contradizem, nem durante um pico de compras ou uma propagação (FR-012). As definições de R12 viram filtros literais: Confirmados conta os `confirmed`, inclusive com check-in (FR-002); Check-ins conta só `confirmed` com `checked_in` (FR-004), então um estornado que tinha entrado sai de Check-ins; Receita soma `preco_pago`, o preço gravado no momento da compra (R03), só dos `confirmed` (FR-006). O índice `ingressos_evento` da F03 já serve a junção.
- **Alternativas**: seis consultas separadas (podem ler momentos diferentes e mostrar, por exemplo, Confirmados 5 com Vagas disponíveis 1); guardar contadores no evento e atualizá-los em cada transição (mais escrita em quatro features, e a contagem direta é barata no volume do produto).

## 2. Vagas disponíveis pela regra que já existe

- **Decisão**: Vagas disponíveis = `vagasDisponiveis({ status, lotacao, vagasOcupadas: pendentes + confirmados })`, a função de `src/ingressos/vagas.ts` (F03), com as contagens da mesma consulta.
- **Porquê**: é a definição literal de R05 ("pendentes mais confirmados"; "em evento cancelado, zero"), e a mesma função já decide as vagas da vitrine e o `availableSeats` da API. Contar a partir dos ingressos, na mesma consulta, mantém o número coerente com Confirmados e Pendentes (FR-012). O contador `eventos.vagas_ocupadas` da F03 é igual a essa soma (invariante da compra e da propagação); o teste de integração confere os dois.
- **Alternativas**: ler `eventos.vagas_ocupadas` (dá o mesmo número; preferimos a definição de R05 escrita com os mesmos dados dos outros números, que também confere o invariante).

## 3. Receita em reais com o formatador que já existe

- **Decisão**: a receita sai em centavos (`sum` de `integer` vem como `bigint`, que o `pg` entrega como texto: convertido com `Number`) e é exibida com `formatarPreco` (`src/eventos/formato.ts`), que já escreve `R$ 350,00` e `R$ 1.500,00`.
- **Porquê**: Esclarecimentos da spec (milhar com ponto); o formatador já é o do preço na vitrine e na página de gestão, sem regra nova. Centavos inteiros evitam arredondamento (`R$ 50,50` soma exato).
- **Alternativas**: `Intl.NumberFormat("pt-BR")` (depende dos dados de localidade do Node; escreve um espaço não separável entre `R$` e o número, o que atrapalha a comparação exata no contrato).

## 4. O painel em toda renderização da página de gestão

- **Decisão**: em `src/eventos/rotas-organizador.ts`, a função `gestao(...)`, que renderiza a página de gestão em todas as rotas (abrir a página, `409` de ação indisponível, resposta do check-in), passa a calcular o painel e entregá-lo à view. A view `views/organizador/evento.eta` ganha o bloco "Painel", em qualquer status do evento (Esclarecimentos).
- **Porquê**: a página de gestão é uma só (R04); se o painel dependesse da rota, a resposta do check-in mostraria a página sem ele. A barreira de dono já está antes de `gestao` (`eventoDoPedido`/`buscarDoOrganizador`): outro organizador recebe `404` "Página não encontrada", que não renderiza a página de gestão e, portanto, nenhum número (FR-011, R13). Participante e visitante são barrados pela área de organizador (F01).
- **Alternativas**: uma rota própria para o painel (`/organizador/eventos/:id/painel`; o brief põe o painel na página de gestão); calcular o painel só no `GET` (o painel sumiria depois de um check-in).

## 5. Marcação estável para cada número

- **Decisão**: no bloco "Painel", uma lista `<dl class="painel">` com um par por número, na mesma linha: `<dt>Confirmados</dt><dd>3</dd>`. O título do bloco é `<h2>Painel</h2>`.
- **Porquê**: os rótulos são os exatos do brief (FR-001), e o par na mesma linha deixa o contrato ler cada número com um `grep -o 'Confirmados</dt><dd>[^<]*'`, sem depender de layout. Qualidade visual não é avaliada (brief, "Fora de escopo").
- **Alternativas**: tabela (mais marcação para seis números); atributos `data-*` próprios (o rótulo visível já identifica o número).

## 6. Sem trava e sem transação explícita

- **Decisão**: a leitura do painel é um `select` simples, sem `for share` nem transação.
- **Porquê**: o painel não escreve nada; a consistência entre os seis números vem do comando único (decisão 1). Travar o evento atrasaria compras, check-ins e a propagação sem ganho.
- **Alternativas**: `for share` no evento (bloquearia o cancelamento enquanto alguém lê o painel).

## 7. Testes

- **Unidade**: a montagem do painel a partir das contagens (Vagas disponíveis em evento cancelado → 0; receita formatada).
- **Integração** (Postgres real), `calcularPainel` com ingressos criados direto no banco pelo apoio de teste da F03/F05 (que ocupa vaga como a compra): cada status no seu número; Check-ins só de confirmados; estornado com check-in fora de Check-ins; receita com dois preços (R$ 100,00 e R$ 150,00 → R$ 350,00) e com milhar; evento cancelado com Vagas 0; evento sem ingressos; Vagas disponíveis igual a `lotacao - vagas_ocupadas` do evento.
- **Ponta a ponta** (HTTP, `subirApp`): os rótulos na página de gestão em rascunho, publicado e cancelado; o organizador B, o participante e o visitante sem nenhum número; e os seis critérios cross-feature (vitrine, API com mudança de preço, 30 compras simultâneas pela API, check-in, cancelamento com propagação).
- **Prova de mutação**: trocar o filtro da receita para incluir `refunded` faz reprovar X-F06-F07-1; contar Check-ins sem exigir `confirmed` faz reprovar o caso do estornado com check-in.
