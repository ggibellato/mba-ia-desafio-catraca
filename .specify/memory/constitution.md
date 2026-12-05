# Constitution da Catraca

## Princípios

### I. O brief é a fonte

- Todo artefato (PRD, spec, plano, contrato, relatório, README, código e mensagens de commit) é
  escrito em português do Brasil.
- Mensagens, status, rotas, campos e códigos do brief são copiados ao pé da letra; o contrato da
  API de parceiros não é redesenhado.
- Cada feature segue o `docs/PRD.md`: a spec e o contrato citam os IDs de critério do PRD
  (`F03-AC2`, `X-F02-F03-1`) e as regras R01–R13 que verificam, e declaram o que consomem e
  proveem de outras features.
- Nenhuma spec inventa requisito fora do brief; o que o brief deixa em aberto é decidido no
  plano e registrado com o porquê.

Motivo: as features só se encontram se todas falarem a mesma língua e os mesmos IDs.

### II. A lotação é garantida pelo banco

- A vaga é ocupada por um único `UPDATE` condicional (`ocupadas = ocupadas + 1` com a condição
  `ocupadas < lotação`) na mesma transação do `INSERT` do ingresso. Se nenhuma linha foi
  atualizada, a compra é recusada com `sold_out`.
- É proibido contar as vagas e depois inserir, e é proibido depender de trava em memória do
  processo: a garantia vale com qualquer número de processos da aplicação.
- Toda transição que libera vaga (recusa do gateway, estorno, cancelamento) devolve a vaga na
  mesma transação que muda o status do ingresso.

Motivo: R07 exige que as vagas ocupadas nunca passem da lotação, nem com compras simultâneas.

### III. O trabalho depois da resposta é durável

- A compra é respondida sem esperar o gateway; o que falta (a resposta do gateway, a propagação
  do cancelamento) fica registrado no banco, com a hora em que deve acontecer, e é executado por
  um laço no próprio processo da aplicação.
- Se a aplicação reiniciar, o laço retoma os pendentes a partir do banco; nenhum ingresso fica
  pendente para sempre por causa de um temporizador perdido.
- Uma resposta do gateway só muda um ingresso que ainda está pendente e cujo evento não está
  cancelado.

Motivo: R06 e R11 dependem de trabalho que acontece segundos depois da resposta HTTP.

### IV. Testes contra o real

- Os testes de integração rodam contra o PostgreSQL real em container, não contra imitação do
  banco: só ele mostra o comportamento de transações simultâneas.
- R07 tem um teste de concorrência (30 compras simultâneas pela API, lotação 5, exatamente 5
  `202` e 25 `409`, repetido em eventos novos) que reprova contra a versão que conta e depois
  insere.
- A vitrine tem teste de ponta a ponta por HTTP: login, compra pelo formulário e "Meus
  ingressos" recarregado, conferindo as mensagens literais.
- O atraso do gateway simulado pode ser encurtado no ambiente de testes; o modo padrão segue a
  tabela do brief.

Motivo: um teste que passa pelo motivo errado não prova a regra.

### V. Simples e no escopo

- Um processo da aplicação serve as páginas e a API; o banco é o único serviço a mais.
- Nada fora do brief e do que o enunciado lista como fora de escopo: sem gateway real, e-mail,
  notificações nem atualização em tempo real (recarregar a página basta).
- Dependência nova só entra com o motivo registrado no plano da feature.

Motivo: cada peça a mais é algo que o agente pode errar e que o avaliador precisa subir.

## Stack e restrições

| Peça | Escolha | Versão |
|---|---|---|
| Linguagem e runtime | TypeScript sobre Node.js LTS | Node 26.14.0 |
| Servidor HTTP, páginas e API | Fastify, com páginas renderizadas no servidor por Eta | Fastify 5.12.8, Eta 4.6.1 |
| Banco | PostgreSQL em container, driver `pg` | PostgreSQL 18.7, `pg` 8.23.1 |
| Testes | Vitest (unidade, integração e ponta a ponta por HTTP) | Vitest 5.1.2 |
| Lint | Biome, só como linter (regras recomendadas; avisos reprovam) | Biome 2.6.10 |

- A máquina de quem avalia tem só Linux ou macOS, Docker, Git e Node.js LTS: qualquer runtime
  além do Node roda em container. No Windows, o desenvolvimento é no WSL.
- Versões fixadas exatamente no `package.json` e na imagem do compose; trocar uma versão é
  emenda desta constitution.
- Um comando sobe tudo a partir de um clone limpo com a seed, um derruba tudo que a subida
  iniciou e um roda os gates.

## Fluxo de trabalho

1. **Quem implementa não avalia.** Quem implementa uma feature não a avalia: a avaliação é feita
   contra o contrato da feature por um agente com contexto separado (outra sessão ou um
   subagente novo, de contexto vazio).
2. **O relatório não se altera.** Cada avaliação gera um relatório novo, com data, commit
   avaliado, ferramenta, modelo e veredito por item com evidência; o relatório não se altera
   depois de commitado. Item reprovado volta para correção e para uma nova avaliação.
3. **Tudo entra na `main` por PR.** Cada feature trabalha na sua branch e entra na `main` por PR,
   inclusive as features de uma wave paralela.
4. **Os gates passam antes do merge.** Os gates (checagem de tipos, lint e testes automatizados)
   passam na branch antes do merge, e continuam passando na `main` depois dele. O CI
   (`.github/workflows/ci.yml`) roda lint, build e gates em todo PR para a `main` e em todo push nela.
5. **O modo padrão usa o gateway simulado.** O produto sobe e vende no modo padrão com o gateway
   simulado, sem nenhuma chave de pagamento real; é esse o modo de quem avalia.

## Governança

- Esta constitution prevalece sobre specs, planos e tarefas; o `/speckit-plan` confere cada
  plano contra ela, e um plano que a viole só segue com a justificativa na tabela de
  complexidade.
- Emenda: muda este arquivo num PR próprio, com o motivo, e atualiza o `AGENTS.md` quando a
  emenda mexe em comandos ou regras de trabalho.
- Versionamento semântico: MAJOR quando um princípio é removido ou redefinido; MINOR quando um
  princípio ou seção é acrescentado; PATCH para redação.
- O `AGENTS.md` é o guia de execução dos agentes e aponta para este arquivo.

**Versão**: 1.1.0 | **Ratificada**: 2026-12-04 | **Última emenda**: 2026-12-05 (lint com Biome e CI)
