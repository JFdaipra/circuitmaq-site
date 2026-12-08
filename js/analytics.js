/* GA4: só carrega se window.CMQ.ga4Id estiver preenchido (_data/site.json). */
(function () {
  var id = window.CMQ && window.CMQ.ga4Id;
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  if (!id) return;
  // Sem publicidade: só medição de audiência (ver política de privacidade)
  gtag("consent", "default", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "granted" });
  var s = document.createElement("script");
  s.async = true;
  s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(id);
  document.head.appendChild(s);
  gtag("js", new Date());
  gtag("config", id, { anonymize_ip: true });

  // Cliques em WhatsApp e e-mail também contam como intenção de contato
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a) return;
    var h = a.getAttribute("href");
    if (/wa\.me|api\.whatsapp\.com/.test(h)) gtag("event", "contact_whatsapp", { link_url: h });
    else if (/^mailto:/.test(h)) gtag("event", "contact_email", { link_url: h });
  });
})();
