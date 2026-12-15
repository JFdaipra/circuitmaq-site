# Site Circuitmaq

Site institucional da Circuitmaq (https://circuitmaq.com.br). Ele é gerado com [Eleventy](https://www.11ty.dev/) e publicado no GitHub Pages: cada push no `main` roda `.github/workflows/deploy.yml`, que faz o build e publica.

## Como publicar um post no blog
1. Crie `content/blog/<url-do-post>.md`. O nome do arquivo vira a URL: `/blog/<url-do-post>/`.
2. Copie o cabeçalho (front matter) de um post existente e preencha:
   - `title` e `description`: a description tem até ~155 caracteres e aparece no Google e no WhatsApp.
   - `date`, `category` (`Cases`, `Automação e gestão`… uma categoria nova cria a página dela sozinha) e `tags`.
   - `cover` e `coverAlt`: imagem em `img/` e a descrição dela.
   - `material`: opcional, nome de um material de `content/materiais/` para mostrar o formulário de download no fim do post.
   - `draft: true`: opcional, para não publicar ainda.
3. Escreva em Markdown e use `##` para os subtítulos. Uma linha só com `[[material:nome-do-material]]` mostra ali o quadro do PDF, que pede nome e e-mail. Com 3 ou mais `##`, o post ganha um sumário automático.
4. Faça o commit. Índice, categorias, feed RSS, sitemap e "Continue lendo" se atualizam sozinhos.

## Como publicar um material (PDF)
O jeito mais fácil é pela Central de Crescimento, no botão "Adicionar PDF" do texto de um post. À mão:
1. Coloque o PDF em `materiais/arquivos/`, com um nome difícil de adivinhar.
2. Copie `content/materiais/exemplo.md` para `content/materiais/<url>.md`, preencha e troque `ativo: false` por `ativo: true`.
3. Faça o commit. A landing `/materiais/<url>/` aparece na vitrine `/materiais/`.

## Leads
Os formulários enviam para um Google Apps Script, que salva no Notion ("Leads do Site") e manda os e-mails. Veja [apps-script/README.md](apps-script/README.md). A URL do script e o ID do GA4 ficam em [_data/site.json](_data/site.json).

## Rodar no computador
```
npm install
npm run dev      # http://localhost:8080 (mostra rascunhos)
npm run build    # gera _site/
```

As páginas `index.html`, `quem-somos/` e `privacidade.html` são HTML puro, copiadas como estão.
