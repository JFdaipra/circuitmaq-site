/* Captura de leads da Circuitmaq.
   Formulários com data-lead="contato" ou data-lead="material" são enviados para o
   Google Apps Script configurado em window.CMQ.leadEndpoint (_data/site.json).
   O backend salva no Notion e manda os e-mails (ver apps-script/). */
(function () {
  var CFG = window.CMQ || {};
  var PESSOAIS = /@(gmail|googlemail|hotmail|outlook|live|msn|yahoo|ymail|icloud|me|uol|bol|terra|ig|globo|r7|proton|protonmail)\.(com|com\.br|br)$/i;
  var inicio = Date.now();

  function utm() {
    var p = new URLSearchParams(location.search), o = {};
    ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"].forEach(function (k) {
      var v = p.get(k) || sessionStorage.getItem("cmq_" + k);
      if (p.get(k)) sessionStorage.setItem("cmq_" + k, p.get(k));
      if (v) o[k] = v;
    });
    return o;
  }
  utm(); // guarda as UTMs da página de entrada para os próximos formulários

  function val(f, n) { var el = f.elements[n]; return el ? String(el.value || "").trim() : ""; }
  function digitos(s) { return s.replace(/\D/g, ""); }

  // Google Form antigo: usado para o contato enquanto o Apps Script não estiver configurado
  var GFORM = "https://docs.google.com/forms/d/e/1FAIpQLSecUAmB2SQyQxVN8B-dgSI75b9qxerlfmAloVvZRpXYdyDxlQ/formResponse";
  function enviarGoogleForm(d) {
    var b = new URLSearchParams();
    b.set("entry.1594606388", d.nome); b.set("entry.1946539334", d.empresa); b.set("entry.360238422", d.email);
    b.set("entry.1877078588", d.whatsapp); b.set("entry.253880028", d.assunto); b.set("entry.917640775", d.mensagem);
    return fetch(GFORM, { method: "POST", mode: "no-cors", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: b.toString() });
  }

  function enviar(dados) {
    if (dados.site) return Promise.resolve({ ok: true }); // robô: finge sucesso e não envia
    if (!CFG.leadEndpoint) {
      return dados.tipo === "contato" ? enviarGoogleForm(dados) : Promise.reject(new Error("sem endpoint"));
    }
    // text/plain evita a requisição prévia de CORS, que o Apps Script não responde
    return fetch(CFG.leadEndpoint, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(dados),
    }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j || !j.ok) throw new Error((j && j.erro) || "falha");
      return j;
    });
  }

  function baixar(url) {
    var a = document.createElement("a");
    a.href = url; a.download = ""; a.rel = "noopener";
    document.body.appendChild(a); a.click(); a.remove();
  }

  function iniciar(f) {
    var tipo = f.getAttribute("data-lead");
    var out = f.querySelector('[role="status"]');
    var btn = f.querySelector('button[type="submit"]');
    var email = f.elements.email;

    if (email) email.addEventListener("blur", function () {
      if (tipo === "material" && PESSOAIS.test(email.value.trim()) && out)
        out.textContent = "Dica: use o e-mail da empresa, se tiver. Mas pode seguir com este.";
    });

    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var nome = val(f, "nome"), empresa = val(f, "empresa"), mail = val(f, "email"), tel = val(f, "tel");
      // O formulário curto (dentro dos posts) pede só nome e e-mail
      var temEmpresa = Boolean(f.elements.empresa);
      if (!nome || !mail || (temEmpresa && !empresa)) {
        out.textContent = temEmpresa ? "Preencha nome, empresa e e-mail." : "Preencha nome e e-mail.";
        return;
      }
      if (!temEmpresa) empresa = "Não informada";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) { out.textContent = "Confira o e-mail."; return; }
      if (tipo === "material" && f.elements.tel && digitos(tel).length < 10) { out.textContent = "Informe o WhatsApp com DDD."; return; }
      if (f.elements.ok && !f.elements.ok.checked) { out.textContent = "Marque a concordância para continuar."; return; }

      var dados = Object.assign({
        tipo: tipo,
        nome: nome, empresa: empresa, email: mail, whatsapp: tel,
        assunto: val(f, "tipo"), mensagem: val(f, "msg"),
        material: f.getAttribute("data-material") || "",
        pagina: location.href.split("#")[0],
        referrer: document.referrer || "",
        site: val(f, "site"),                 // honeypot: humanos deixam vazio
        tempo: Math.round((Date.now() - inicio) / 1000),
      }, utm());

      btn.disabled = true;
      out.textContent = tipo === "material" ? "Liberando o material..." : "Enviando...";

      enviar(dados).catch(function (erro) {
        if (erro.message !== "material") throw erro;
        // Material publicado há poucos minutos: o backend ainda não o conhece. O contato é salvo mesmo assim.
        return enviar(Object.assign({}, dados, {
          tipo: "contato", assunto: "Baixou PDF: " + (f.getAttribute("data-titulo") || dados.material),
        })).then(function () { return { semEmail: true }; });
      }).then(function (r) {
        if (window.gtag) gtag("event", "generate_lead", { lead_tipo: tipo, material: dados.material || undefined });
        if (tipo === "material") liberar(f, !(r && r.semEmail));
        else { f.reset(); out.textContent = "Recebemos a sua solicitação. Nossa equipe retorna em breve."; }
      }).catch(function () {
        if (tipo === "material") {
          // Não penaliza o visitante: libera o download mesmo se o envio falhar
          liberar(f, false);
        } else {
          out.innerHTML = 'Não foi possível enviar agora. Fale conosco pelo <a href="https://wa.me/' + CFG.whatsapp +
            '" target="_blank" rel="noopener">WhatsApp</a> ou por <a href="mailto:' + CFG.email + '">e-mail</a>.';
        }
      }).then(function () { btn.disabled = false; });
    });

    function liberar(form, enviado) {
      var arq = form.getAttribute("data-arquivo");
      var ok = form.querySelector(".lead-ok");
      Array.prototype.forEach.call(form.children, function (c) { if (c !== ok) c.hidden = true; });
      if (ok) {
        ok.hidden = false;
        if (!enviado) ok.querySelector("p").innerHTML = "<strong>Pronto!</strong> O download começou.";
      }
      if (window.gtag) gtag("event", "file_download", { file_name: arq, material: form.getAttribute("data-material") });
      baixar(arq);
    }
  }

  function setup() {
    document.querySelectorAll("form[data-lead]").forEach(iniciar);
    // Botões com data-tipo pré-selecionam o assunto do formulário de contato
    var sel = document.getElementById("f-tipo");
    if (sel) document.querySelectorAll("[data-tipo]").forEach(function (a) {
      a.addEventListener("click", function () {
        var v = a.getAttribute("data-tipo");
        for (var i = 0; i < sel.options.length; i++) if (sel.options[i].text === v) { sel.selectedIndex = i; break; }
      });
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setup);
  else setup();
})();
