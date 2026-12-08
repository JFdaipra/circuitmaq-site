const DRAFTS = process.env.CMQ_DRAFTS === "1";

export default {
  layout: "material.njk",
  eleventyComputed: {
    permalink: (data) => (data.ativo === false && !DRAFTS ? false : `/materiais/${data.page.fileSlug}/`),
    noindex: (data) => data.ativo === false,
  },
};
