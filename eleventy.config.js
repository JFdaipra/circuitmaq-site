import markdownIt from "markdown-it";
import markdownItAnchor from "markdown-it-anchor";

const DRAFTS = process.env.CMQ_DRAFTS === "1";
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho",
  "agosto", "setembro", "outubro", "novembro", "dezembro"];

const slugify = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "")
  .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const stripHtml = (html) => String(html || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

export default function (eleventyConfig) {
  // Arquivos estáticos copiados como estão
  for (const p of ["index.html", "privacidade.html", "quem-somos", "img", "js", "style.css",
    "CNAME", "robots.txt", "materiais/arquivos",
    // Acesso da Central ao Search Console: se apagar, o Google retira o acesso.
    "googlec1bc604525002ec2.html"]) {
    eleventyConfig.addPassthroughCopy(p);
  }
  eleventyConfig.ignores.add("README.md");
  eleventyConfig.ignores.add("apps-script/**");
  eleventyConfig.ignores.add("node_modules/**");

  // Markdown com âncoras nos títulos (para o sumário e links diretos)
  const md = markdownIt({ html: true, linkify: true, typographer: true })
    .use(markdownItAnchor, { level: [2, 3], slugify });
  eleventyConfig.setLibrary("md", md);

  // Coleções
  const isPublished = (item) => DRAFTS || !item.data.draft;
  eleventyConfig.addCollection("posts", (api) =>
    api.getFilteredByGlob("content/blog/*.md").filter(isPublished)
      .sort((a, b) => b.date - a.date));
  eleventyConfig.addCollection("materiais", (api) =>
    api.getFilteredByGlob("content/materiais/*.md").filter((m) => DRAFTS || m.data.ativo !== false)
      .sort((a, b) => b.date - a.date));
  eleventyConfig.addCollection("categorias", (api) => {
    const map = new Map();
    for (const p of api.getFilteredByGlob("content/blog/*.md").filter(isPublished)) {
      const nome = p.data.category;
      if (!nome) continue;
      const slug = slugify(nome);
      if (!map.has(slug)) map.set(slug, { nome, slug, posts: [] });
      map.get(slug).posts.push(p);
    }
    for (const c of map.values()) c.posts.sort((a, b) => b.date - a.date);
    return [...map.values()].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  });

  // Filtros
  eleventyConfig.addFilter("slug", slugify);
  eleventyConfig.addFilter("dataBR", (d) => {
    const dt = new Date(d);
    return `${dt.getUTCDate()} de ${MESES[dt.getUTCMonth()]} de ${dt.getUTCFullYear()}`;
  });
  eleventyConfig.addFilter("iso", (d) => new Date(d).toISOString().slice(0, 10));
  eleventyConfig.addFilter("rfc822", (d) => new Date(d).toUTCString());
  eleventyConfig.addFilter("tempoLeitura", (html) => {
    const palavras = stripHtml(html).split(" ").filter(Boolean).length;
    return Math.max(1, Math.ceil(palavras / 200));
  });
  eleventyConfig.addFilter("resumo", (html, max = 300) => {
    const t = stripHtml(html);
    return t.length > max ? t.slice(0, max).replace(/\s+\S*$/, "") + "…" : t;
  });
  // Sumário: lista dos H2 (com id) do conteúdo já renderizado
  eleventyConfig.addFilter("sumario", (html) => {
    const itens = [];
    const re = /<h2 id="([^"]+)"[^>]*>([\s\S]*?)<\/h2>/g;
    let m;
    while ((m = re.exec(html))) itens.push({ id: m[1], texto: stripHtml(m[2]) });
    return itens;
  });
  eleventyConfig.addFilter("absoluto", (path, base) =>
    /^https?:\/\//.test(path) ? path : String(base).replace(/\/$/, "") + path);
  // "<" escapado: um texto com "</script>" não fecha o bloco de JSON-LD antes da hora.
  eleventyConfig.addFilter("json", (v) => JSON.stringify(v).replace(/</g, "\\u003c"));
  // Perguntas do front matter (faq: [{ question, answer }]) no formato do Schema FAQPage.
  eleventyConfig.addFilter("faqSchema", (faq) =>
    (faq || [])
      .filter((f) => f && f.question && f.answer)
      .map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })),
  );
  // Relacionados: mesma categoria primeiro, depois os mais recentes
  eleventyConfig.addFilter("relacionados", (posts, url, categoria, n = 3) => {
    const outros = posts.filter((p) => p.url !== url);
    const mesma = outros.filter((p) => p.data.category === categoria);
    const resto = outros.filter((p) => p.data.category !== categoria);
    return [...mesma, ...resto].slice(0, n);
  });
  // Material em PDF no meio do texto: a linha [[material:nome]] vira o quadro com o formulário (post.njk)
  eleventyConfig.addFilter("partesDoPost", (html) =>
    String(html || "").split(/<p>\[\[material:([a-z0-9-]+)\]\]<\/p>/)
      .map((t, i) => (i % 2 ? { material: t } : { html: t.trim() }))
      .filter((p) => p.material || p.html));
  eleventyConfig.addFilter("buscaMaterial", (materiais, slug) =>
    materiais.find((m) => m.fileSlug === slug));

  // Lista oficial dos materiais (lida pelo Apps Script para validar o link enviado por e-mail)
  eleventyConfig.addFilter("materiaisJson", (materiais, base) => JSON.stringify(materiais.map((m) => ({
    slug: m.fileSlug,
    titulo: m.data.title,
    descricao: m.data.description,
    arquivo: /^https?:/.test(m.data.arquivo) ? m.data.arquivo : base + m.data.arquivo,
    pagina: base + m.url,
  })), null, 2));

  return {
    dir: { input: ".", includes: "_includes", data: "_data", output: "_site" },
    templateFormats: ["md", "njk"],
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
  };
}
