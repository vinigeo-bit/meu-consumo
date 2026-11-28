# Configuração — planilha Google + Apps Script

Tempo estimado: 10 minutos. Não é preciso cartão de crédito nem chave de IA.

## 1. Criar a planilha

1. Acesse <https://sheets.new> com sua conta Google.
2. Dê um nome, por exemplo **Meu Consumo**.

## 2. Colar o código do servidor

1. Na planilha, abra **Extensões → Apps Script**.
2. Apague o conteúdo do arquivo `Código.gs` e cole todo o conteúdo de [`apps-script/Code.gs`](../apps-script/Code.gs).
3. Em **Configurações do projeto** (ícone de engrenagem), marque
   **"Mostrar o arquivo de manifesto appsscript.json no editor"**.
   Volte ao editor, abra `appsscript.json` e substitua pelo conteúdo de
   [`apps-script/appsscript.json`](../apps-script/appsscript.json).
4. Salve (ícone de disquete).

## 3. Executar a configuração inicial

1. No topo do editor, escolha a função **`setup`** e clique em **Executar**.
2. O Google pedirá autorização. Ele mostra "o Google não verificou este app" porque
   o script é seu: clique em **Avançado → Acessar Meu Consumo (não seguro) → Permitir**.
   As permissões pedidas são: editar *esta* planilha e acessar serviços externos
   (o portal da SEFAZ-RS).
3. Ao terminar, abra **Registro de execução**: aparece o **código de acesso**
   (64 letras e números). Copie e guarde em local seguro — ele funciona como senha.
4. A planilha agora tem as abas: Compras, Itens, Produtos, Estabelecimentos,
   Categorias e Histórico de preços.

> Esqueceu o código? Em **Configurações do projeto → Propriedades do script**,
> veja o valor de `APP_TOKEN`. Para trocar, apague a propriedade e execute `setup` de novo.

## 4. Publicar como App da Web

1. Clique em **Implantar → Nova implantação**.
2. Em "Selecionar tipo", escolha **App da Web**.
3. Configure:
   - **Executar como:** Eu
   - **Quem pode acessar:** Qualquer pessoa
4. Clique em **Implantar** e copie a **URL do app da Web** (termina em `/exec`).

"Qualquer pessoa" significa que o endereço responde sem login Google — necessário
para o app no celular conseguir chamá-lo. Sem o código de acesso, nenhuma ação é
executada, e o servidor só consulta os endereços oficiais da SEFAZ-RS.

## 5. Conectar o app

1. Abra o Meu Consumo → ícone de engrenagem (**Ajustes**).
2. Cole a URL e o código de acesso → **Testar e conectar**.
3. O aviso de "Modo demonstração" desaparece e o app passa a usar a sua planilha.

## Atualizar o código do servidor depois

Cole a nova versão do `Code.gs` e vá em **Implantar → Gerenciar implantações →
(lápis) Editar → Versão: Nova versão → Implantar**. A URL continua a mesma.

## Dicas de uso da planilha

- Pode renomear ou recolorir categorias na aba **Categorias** (mantenha a coluna `id`).
- Evite apagar ou reordenar colunas — o app lê pela posição.
- Para excluir uma nota, apague a linha em **Compras**, as linhas dela em **Itens** e em
  **Histórico de preços** (coluna `compra_id`).

## Problemas comuns

| Mensagem no app | O que fazer |
|---|---|
| "Resposta inesperada do servidor" | A URL não termina em `/exec` ou o acesso não está como "Qualquer pessoa". |
| "Código de acesso inválido" | Confira o código em Propriedades do script → `APP_TOKEN`. |
| "A SEFAZ-RS não retornou os itens" | Nota emitida há poucos minutos ou portal instável — tente mais tarde. |
| "Esta nota é de SP" (ou outro estado) | Por enquanto só NFC-e do RS. |
