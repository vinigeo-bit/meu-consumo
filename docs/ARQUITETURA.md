# Arquitetura — Meu Consumo

## Visão geral

```
 Celular (PWA React)                         Google (sua conta)                     SEFAZ-RS
 ┌──────────────────────────┐  HTTPS + código  ┌─────────────────────────────┐
 │ QR Code (câmera/foto)    │ ───────────────▶ │ Apps Script (App da Web)    │ ──▶ portal oficial
 │ interpreta HTML da NFC-e │ ◀── HTML ─────── │  fetchNfce: só hosts da     │     da NFC-e
 │ Conferência e edição     │                  │  SEFAZ-RS, redirecionamento │
 │ Confirmação              │ ───────────────▶ │  saveReceipt: upsert por id │
 │ Painel / relatórios      │ ◀── dados ────── │  getData                    │
 │ cópia local + fila       │                  │ Planilha (6 abas) = banco   │
 └──────────────────────────┘                  └─────────────────────────────┘
```

Princípios:

1. **Dados oficiais, nada inventado.** Os itens vêm da consulta pública da SEFAZ-RS.
   Campo ausente na página fica vazio e gera aviso; a data nunca é presumida.
2. **Nada é salvo sem confirmação.** O QR Code gera um rascunho; só "Confirmar e salvar" grava.
3. **A planilha é o banco de dados.** Cada registro tem um UUID; o servidor faz *upsert* por id
   sob trava (`LockService`), então reenviar após falha de rede nunca duplica.
4. **Duplicidade:** pela chave de acesso da NFC-e (44 dígitos); sem ela, por loja + data + total.
   O app avisa antes e o servidor bloqueia de novo, salvo confirmação explícita.
5. **Dinheiro em centavos inteiros** no app; reais com formato `R$` na planilha. Datas como data
   real (formato dd/mm/aaaa) na planilha e ISO `AAAA-MM-DD` no app.
6. **Comparação de preço só normalizada** (R$/kg, R$/L, R$/un), sempre do mesmo produto.
7. **Funciona sem internet:** cópia local dos dados para abrir na hora; notas confirmadas
   offline entram numa fila e são reenviadas automaticamente.

## Decisões

| Tema | Escolha | Motivo |
|---|---|---|
| Fonte dos dados | QR Code da NFC-e + página da SEFAZ | Gratuito e exato; sem custo de IA |
| Backend | Google Apps Script | Sem conta extra; a planilha já é o destino |
| Interpretação do HTML | No app (DOMParser) | Mais robusto que regex e testável; servidor só busca a página |
| Segurança do backend | Código de acesso + lista fixa de hosts | Endpoint público não vira proxy aberto |
| CORS | `Content-Type: text/plain` | Evita pré-verificação, que o Apps Script não suporta |
| QR Code | `BarcodeDetector` nativo, senão jsQR | Rápido no Android, compatível com iPhone |
| Categoria | Aprendida das compras anteriores; senão palavras-chave | Sem IA e melhora com o uso |
| Produto | Reconhecido pelo nome impresso em compras anteriores | Mesmo produto vinculado automaticamente |

## Abas da planilha

| Aba | Chave | Conteúdo |
|---|---|---|
| Compras | id | data, estabelecimento, total, desconto, chave de acesso, impressão digital |
| Itens | id | nota, produto, texto impresso, quantidade, unidade, preço, total, categoria |
| Produtos | id | nome padronizado, marca, embalagem, categoria, chave de comparação |
| Estabelecimentos | id | nome, CNPJ |
| Categorias | id | nome, cor |
| Histórico de preços | id do item | produto, loja, data, preço pago, preço por kg/L/un |

## Roteiro

1. ✅ Interface, regras de negócio e testes.
2. ✅ NFC-e do RS pelo QR Code, conferência, gravação na planilha, fila offline.
3. Publicação com HTTPS (instalação no celular e câmera ao vivo).
4. Padronização de produtos entre lojas diferentes (vincular "ARROZ T1 5KG" de dois mercados).
5. Opcional: notas sem QR Code (lançamento manual ou leitura por IA) e outros estados.
