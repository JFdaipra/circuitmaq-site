const DRAFTS = process.env.CMQ_DRAFTS === "1";

export default {
  layout: "post.njk",
  ogType: "article",
  eleventyComputed: {
    // URL igual à antiga: /blog/<nome-do-arquivo>/
    permalink: (data) => (data.draft && !DRAFTS ? false : `/blog/${data.page.fileSlug}/`),
    noindex: (data) => Boolean(data.draft),
  },
};
