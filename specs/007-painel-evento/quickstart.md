# Roteiro de validação: Painel do evento

Cenários para conferir a feature com o produto no ar, com os tempos reais do gateway. Formato do bloco em [contracts/paginas.md](contracts/paginas.md); definições em [data-model.md](data-model.md).

## Pré-requisitos

```bash
npm run subir      # "Produto no ar em http://localhost:3000"
WEB=http://localhost:3000; KEY=catraca-parceiro-demo
rm -f /tmp/org-a /tmp/org-b
curl -s -o /dev/null -c /tmp/org-a -X POST $WEB/entrar -d 'email=organizador.a@catraca.local&senha=catraca-org-a'
curl -s -o /dev/null -c /tmp/org-b -X POST $WEB/entrar -d 'email=organizador.b@catraca.local&senha=catraca-org-b'
painel() { curl -s -b /tmp/org-a $WEB/organizador/eventos/$1 | grep -oE '(Confirmados|Pendentes|Check-ins|Vagas disponíveis|Receita|Estornados)</dt><dd>[^<]*' | sed 's/<\/dt><dd>/ /' | paste -sd ';'; }
```

## 1. Os seis números e a receita com o preço vigente (passo 9 do fluxo do avaliador)

No navegador, como organizador A, criar e publicar um evento de R$ 100,00, lotação 2. Comprar dois ingressos com `4000000000000001` (vitrine ou API) e esperar a confirmação. Editar: preço R$ 150,00, lotação 3. Comprar mais um com `0001`. `painel <id>` → `Confirmados 3;Pendentes 0;Check-ins 0;Vagas disponíveis 0;Receita R$ 350,00;Estornados 0`.

## 2. Check-in (passo 10)

Fazer o check-in de um dos códigos na página de gestão (`Entrada liberada`). `painel <id>` → `Check-ins 1`, Confirmados continua 3.

## 3. Cancelamento (passo 14)

Num evento novo, comprar um com `0001` (esperar a confirmação) e um com `0003` (pendente); cancelar o evento. Em até 10 s: `Confirmados 0;Pendentes 0;Check-ins 0;Vagas disponíveis 0;Receita R$ 0,00;Estornados 1`.

## 4. Pico pela API (passo 15)

Num evento de lotação 5, 30 compras simultâneas pela API com `0001` (o comando do brief, passo 15). Em até 10 s: `Confirmados 5`, `Vagas disponíveis 0`.

## 5. Só o dono

```bash
curl -s -b /tmp/org-b -o /dev/null -w '%{http_code}\n' $WEB/organizador/eventos/<id>        # 404
curl -s -b /tmp/org-b $WEB/organizador/eventos/<id> | grep -c 'Confirmados</dt>'          # 0
```

## 6. Gates

```bash
npm run gates
```
