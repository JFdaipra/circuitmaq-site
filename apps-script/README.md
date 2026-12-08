# Backend de leads (Google Apps Script)

O site é estático (GitHub Pages) e não tem servidor. Os formulários enviam os dados para este script, que roda grátis na sua conta Google e faz três coisas:

1. salva o lead na base **Leads do Site** do Notion (CENTRAL COMERCIAL CIRCUITMAQ), com a **Origem** ("Pediu contato" ou "Baixou PDF") e o material;
2. manda um **e-mail de alerta** para comercial@circuitmaq.com.br, com botões para chamar no WhatsApp e abrir o lead no Notion;
3. quando o lead pediu um material, envia ao visitante um **e-mail com o link do PDF**.

O script só envia links de materiais que estão publicados em `https://circuitmaq.com.br/materiais/index.json`. Ele também limita os envios por e-mail e por dia, para não ser usado para spam.

## Configuração (uma vez, uns 10 minutos)

### 1. Integração do Notion
1. Acesse https://www.notion.so/profile/integrations e clique em **Nova integração**. Escolha o tipo **Interna**, dê o nome "Site Circuitmaq" e selecione o workspace da Circuitmaq.
2. Em *Capacidades*, deixe marcado **Inserir conteúdo**. Salve e copie o **token** (começa com `ntn_`).
3. Abra a base **Leads do Site** no Notion e vá em `•••` > **Conexões** > **Adicionar conexão** > "Site Circuitmaq".

ID da base: `430ebee5cf9c819380dfd53ee30404fb`

### 2. Apps Script
1. Acesse https://script.google.com e clique em **Novo projeto**. Chame-o de "Leads site Circuitmaq".
2. Apague o conteúdo de `Código.gs` e cole o conteúdo de [`Code.gs`](Code.gs).
3. Em **Configurações do projeto** (engrenagem), marque *Mostrar o arquivo de manifesto "appsscript.json"* e cole nele o conteúdo de [`appsscript.json`](appsscript.json).
4. Ainda em Configurações, em **Propriedades do script**, adicione:
   - `NOTION_TOKEN`: o token do passo 1.
   - `NOTION_DATABASE_ID`: `430ebee5cf9c819380dfd53ee30404fb`
   - `ALERTA_PARA` (opcional): os e-mails que recebem o alerta, separados por vírgula.
5. Volte ao editor, selecione a função **testeManual** e clique em **Executar**. O Google vai pedir autorização (enviar e-mail e acessar serviços externos); aceite. Deve aparecer um lead "Teste do site" no Notion e um e-mail de alerta. Depois, apague o lead de teste.
6. Clique em **Implantar** > **Nova implantação** > tipo **App da Web**:
   - Executar como: **Eu**
   - Quem pode acessar: **Qualquer pessoa**
7. Copie a **URL do app da Web** (termina em `/exec`) e coloque em `leadEndpoint` no arquivo [`_data/site.json`](../_data/site.json). Faça o commit.

Enquanto `leadEndpoint` estiver vazio:
- o formulário de **contato** continua indo para o Google Form antigo;
- o formulário de **materiais** libera o download, mas não salva o lead nem envia e-mail.

### Para atualizar o script depois
Edite o código e vá em **Implantar** > **Gerenciar implantações** > lápis > Versão: **Nova versão**. Assim a URL continua a mesma.

## Limites da conta Google gratuita
O `MailApp` envia até 100 e-mails por dia numa conta Gmail comum e 1.500 no Google Workspace. Cada lead de material gasta 2 (alerta e PDF); cada contato gasta 1.
