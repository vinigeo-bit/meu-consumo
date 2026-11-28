# Meu Consumo

PWA pessoal para controle de despesas domésticas a partir de fotos de notas fiscais.

> **Etapa atual: 2 — Leitura da NFC-e do RS pelo QR Code + gravação na planilha Google.**
> Sem planilha conectada, o app mostra dados de demonstração (fictícios, com aviso permanente).
> Para conectar: [docs/CONFIGURACAO.md](docs/CONFIGURACAO.md).

## Como rodar

```bash
npm install
npm run dev        # desenvolvimento em http://localhost:5173
npm test           # testes unitários e de interface (Vitest)
npm run build      # build de produção + service worker do PWA
npm run preview    # serve o build (testar instalação do PWA)
```

Para abrir no celular durante o desenvolvimento: `npm run dev -- --host` e acesse o IP da máquina na mesma rede.
Sem HTTPS o navegador bloqueia a câmera ao vivo; use **"Ler de uma foto"**, que funciona em qualquer caso.
A instalação como app ("Adicionar à tela inicial") e a câmera ao vivo exigem HTTPS — funcionam após a publicação (próxima etapa).

## Publicação (GitHub Pages)

Cada envio para a branch `main` roda os testes e publica o app automaticamente
(`.github/workflows/deploy.yml`) em `https://USUARIO.github.io/meu-consumo/`.
Uma única vez: no repositório, **Settings → Pages → Source: GitHub Actions**.

## Versão em arquivo único (computador)

```bash
npm run build:html   # gera dist-html/meu-consumo.html
```

Abra o arquivo com dois cliques no Chrome ou Edge do computador. Não precisa de servidor.
Não instala no celular e não guarda o app para uso offline; os dados ficam na planilha.

## Estrutura

```
src/
  App.tsx                  Rotas
  main.tsx                 Entrada, router, provedor de dados, registro do service worker
  types/domain.ts          Tipos de domínio (centavos inteiros, datas ISO)
  lib/                     Regras de negócio puras e testadas
    nfce/parseSvrs.ts      Leitura da página oficial da NFC-e (padrão SVRS/RS)
    draft.ts               Rascunho em conferência → registros a gravar
    categorize.ts          Sugestão de categoria por palavras-chave
    qr.ts                  Leitura de QR Code (câmera ao vivo ou foto)
    money.ts               Formatação/parse em R$, aritmética em centavos
    units.ts               Normalização g→kg, ml→L, preço por kg/L/un
    receiptValidation.ts   Conferência soma dos itens × total (com descontos)
    duplicates.ts          Detecção de notas possivelmente duplicadas
    prices.ts              Histórico de preços, menor preço, comparação entre lojas
    analytics.ts           Totais por mês, categoria, loja, produtos mais comprados
    csv.ts / date.ts / text.ts
  services/
    DataContext.tsx        Dados: planilha + cópia local + fila offline (ou demo)
    api.ts                 Cliente do Apps Script, com novas tentativas
    outbox.ts              Fila de notas a enviar quando sem internet
  data/demo.ts             Dados de DEMONSTRAÇÃO
  components/
    layout/                AppShell, menu inferior, aviso de demonstração
    ui/                    Card, Button, Badge, Stat, EmptyState, PageHeader
    charts/                Rosca de categorias, barras mensais, linha de preços
  features/
    dashboard/             Início
    capture/               QR Code: câmera, foto ou chave digitada
    review/                Conferência e edição antes de salvar
    settings/              Conexão com a planilha e sincronização
    receipts/              Lista e detalhe de notas
    prices/                Comparação de preços
    reports/               Relatórios e exportação CSV
apps-script/               Servidor (Google Apps Script) + testes com simulação do Google
docs/ARQUITETURA.md        Decisões de arquitetura e roteiro
```

Veja [docs/ARQUITETURA.md](docs/ARQUITETURA.md).
