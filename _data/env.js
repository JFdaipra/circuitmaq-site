// CMQ_DRAFTS=1 (npm run dev) inclui posts com draft: true e materiais com ativo: false.
export default {
  drafts: process.env.CMQ_DRAFTS === "1",
};
