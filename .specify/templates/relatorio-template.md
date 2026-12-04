# Avaliação: [F0N — nome da feature] — [AAAA-MM-DD HH:MM]

<!--
  Um arquivo novo por avaliação, em specs/[###-nome]/avaliacoes/AAAA-MM-DD-HHMM.md.
  Depois de commitado, este arquivo não se altera: uma reavaliação gera outro arquivo.
-->

- **Data**: [AAAA-MM-DDTHH:MM:SS±hh:mm, de `date -Iseconds`]
- **Commit avaliado**: [hash completo, de `git rev-parse HEAD` no commit avaliado] (branch [nome])
- **Ferramenta**: [ex.: Claude Code 2.1.332, subagente `avaliador` (`.claude/agents/avaliador.md`)]
- **Modelo**: [ID exato do modelo que fez a avaliação]
- **Contrato**: [caminho do `contrato.md`, como estava no commit avaliado]
- **Veredito geral**: [APROVADO | REPROVADO] — [n] de [m] itens aprovados

## Ambiente

[Os comandos usados para preparar o ambiente, na ordem, com o resultado de cada um.]

## Itens

### C1 — [descrição curta do item] — [APROVADO | REPROVADO | NÃO VERIFICADO]

**Como verifiquei**:

```
[comando exato, ou os passos na interface]
```

**Evidência**:

```
[saída do comando, resposta HTTP ou descrição do screenshot, sem editar]
```

**Observação**: [só se houver: diferença entre o esperado e o obtido]

## Critérios do PRD

| Critério | Itens | Veredito |
|---|---|---|
| [F0N-AC1] | [C1] | [APROVADO] |

## Para o implementador

[Lista dos itens reprovados ou não verificados, com o que foi esperado e o que foi obtido. Vazio se tudo aprovou.]
