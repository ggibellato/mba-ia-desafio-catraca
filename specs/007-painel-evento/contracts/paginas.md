# Contrato de interface: página de gestão com o painel (F07)

As rotas da F01 a F06 continuam como estão nos `contracts/` delas. A F07 não cria rota: muda só o conteúdo da página de gestão.

## Página de gestão do evento

| Rota | Quem | Resposta |
|---|---|---|
| `GET /organizador/eventos/:id` (muda) | organizador dono, evento em qualquer status | como na F02 e na F05, mais o bloco "Painel" |
| | outro organizador, id inexistente ou ilegível | `404` "Página não encontrada", sem nenhum número do painel (como na F02) |
| | participante / visitante | `403` "Acesso negado" / `303` para `/entrar` (como na F01) |

Toda resposta que mostra a página de gestão traz o painel: também o `409` de ação indisponível (F02) e o `200` do check-in (F05).

## Bloco "Painel"

Um título `Painel` e uma lista com seis pares, cada par numa linha, nesta ordem:

```html
<h2>Painel</h2>
<dl class="painel">
  <dt>Confirmados</dt><dd>3</dd>
  <dt>Pendentes</dt><dd>0</dd>
  <dt>Check-ins</dt><dd>0</dd>
  <dt>Vagas disponíveis</dt><dd>0</dd>
  <dt>Receita</dt><dd>R$ 350,00</dd>
  <dt>Estornados</dt><dd>0</dd>
</dl>
```

- Rótulos exatos de R12: `Confirmados`, `Pendentes`, `Check-ins`, `Vagas disponíveis`, `Receita`, `Estornados`.
- Números inteiros sem separador; Receita como `R$ <reais>,<centavos>`, com ponto no milhar (`R$ 1.500,00`) e `R$ 0,00` sem confirmados.
- Leitura de um número pela linha de comando: `curl -s -b <cookie> $WEB/organizador/eventos/<id> | grep -o 'Receita</dt><dd>[^<]*' | sed 's/.*<dd>//'`.
- Os números refletem os ingressos no momento em que a página é gerada; recarregar a página atualiza.
