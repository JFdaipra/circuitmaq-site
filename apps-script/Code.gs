/**
 * Circuitmaq: recebe os leads do site e:
 *   1. salva na base "Leads do Site" do Notion (com a origem);
 *   2. avisa a equipe comercial por e-mail;
 *   3. se o lead veio de um material, envia o link do PDF para o visitante.
 *
 * Configuração (Projeto > Configurações do projeto > Propriedades do script):
 *   NOTION_TOKEN       token da integração interna do Notion (começa com "ntn_" ou "secret_")
 *   NOTION_DATABASE_ID id da base "Leads do Site"
 *   ALERTA_PARA        e-mail(s) que recebem o alerta, separados por vírgula (padrão: comercial@circuitmaq.com.br)
 *
 * Publicação: Implantar > Nova implantação > App da Web
 *   Executar como: Eu   ·   Quem pode acessar: Qualquer pessoa
 * Copie a URL /exec para "leadEndpoint" em _data/site.json.
 */

var SITE = 'https://circuitmaq.com.br';
var REMETENTE = 'Circuitmaq';
var NOTION_VERSION = '2022-06-28';
var LIMITE_DIA = 300;            // trava de segurança contra abuso
var DOMINIOS_PESSOAIS = /@(gmail|googlemail|hotmail|outlook|live|msn|yahoo|ymail|icloud|me|uol|bol|terra|ig|globo|r7|proton|protonmail)\.(com|com\.br|br)$/i;

function doPost(e) {
  try {
    var d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var lead = validar_(d);
    if (!lead) return json_({ ok: true }); // robô ou inválido: responde "ok" sem fazer nada

    if (!dentroDoLimite_(lead.email)) return json_({ ok: false, erro: 'limite' });

    var material = null;
    if (lead.tipo === 'material') {
      material = buscarMaterial_(lead.material);
      if (!material) return json_({ ok: false, erro: 'material' });
    }

    var notionUrl = '';
    try { notionUrl = salvarNotion_(lead, material); }
    catch (err) { console.error('Notion: ' + err); }   // não perde o lead: o alerta por e-mail ainda sai

    alertarEquipe_(lead, material, notionUrl);
    if (material) enviarMaterial_(lead, material);

    return json_({ ok: true });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, erro: 'interno' });
  }
}

/** GET simples para testar se a implantação está no ar. */
function doGet() {
  return json_({ ok: true, servico: 'leads circuitmaq' });
}

// ---------- validação ----------

function validar_(d) {
  if (d.site) return null;                         // honeypot preenchido
  if (Number(d.tempo) > 0 && Number(d.tempo) < 3) return null; // enviado rápido demais
  var s = function (v, max) { return String(v || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max || 200); };
  var lead = {
    tipo: d.tipo === 'material' ? 'material' : 'contato',
    nome: s(d.nome, 120),
    empresa: s(d.empresa, 160),
    email: s(d.email, 160).toLowerCase(),
    whatsapp: s(d.whatsapp, 40),
    assunto: s(d.assunto, 160),
    mensagem: String(d.mensagem || '').trim().slice(0, 3000),
    material: s(d.material, 120),
    pagina: s(d.pagina, 500),
    referrer: s(d.referrer, 500),
    utm: ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content']
      .filter(function (k) { return d[k]; })
      .map(function (k) { return k.replace('utm_', '') + '=' + s(d[k], 100); }).join(' · '),
  };
  if (!lead.nome || !lead.empresa) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email)) return null;
  if (lead.pagina && lead.pagina.indexOf(SITE) !== 0 && lead.pagina.indexOf('http://localhost') !== 0) lead.pagina = '';
  lead.emailPessoal = DOMINIOS_PESSOAIS.test(lead.email);
  lead.origem = lead.tipo === 'material' ? 'Baixou PDF' : 'Pediu contato';
  return lead;
}

/** Até 3 envios por e-mail a cada 10 min e LIMITE_DIA por dia no total. */
function dentroDoLimite_(email) {
  var cache = CacheService.getScriptCache();
  var k = 'e:' + email, n = Number(cache.get(k) || 0);
  if (n >= 3) return false;
  cache.put(k, String(n + 1), 600);
  var dia = 'd:' + Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyyMMdd');
  var total = Number(cache.get(dia) || 0);
  if (total >= LIMITE_DIA) return false;
  cache.put(dia, String(total + 1), 21600);
  return true;
}

/** Só aceita materiais publicados no site (lista em /materiais/index.json). */
function buscarMaterial_(slug) {
  if (!slug) return null;
  var cache = CacheService.getScriptCache();
  var txt = cache.get('materiais');
  if (!txt) {
    var r = UrlFetchApp.fetch(SITE + '/materiais/index.json', { muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) return null;
    txt = r.getContentText();
    cache.put('materiais', txt, 600);
  }
  var lista = JSON.parse(txt);
  for (var i = 0; i < lista.length; i++) {
    var m = lista[i];
    if (m.slug === slug && m.arquivo.indexOf(SITE + '/') === 0) return m;
  }
  return null;
}

// ---------- Notion ----------

function salvarNotion_(lead, material) {
  var p = PropertiesService.getScriptProperties();
  var token = p.getProperty('NOTION_TOKEN'), db = p.getProperty('NOTION_DATABASE_ID');
  if (!token || !db) throw new Error('NOTION_TOKEN/NOTION_DATABASE_ID não configurados');
  var txt = function (v) { return { rich_text: v ? [{ text: { content: String(v).slice(0, 1900) } }] : [] }; };
  var props = {
    'Nome': { title: [{ text: { content: lead.nome } }] },
    'Empresa': txt(lead.empresa),
    'E-mail': { email: lead.email },
    'WhatsApp': { phone_number: lead.whatsapp || null },
    'Origem': { select: { name: lead.origem } },
    'Material': txt(material ? material.titulo : ''),
    'Assunto': txt(lead.assunto),
    'Mensagem': txt(lead.mensagem),
    'Página': { url: lead.pagina || null },
    'UTM': txt(lead.utm || (lead.referrer ? 'referrer=' + lead.referrer : '')),
    'E-mail pessoal': { checkbox: lead.emailPessoal },
    'Status': { select: { name: 'Novo' } },
    'Data': { date: { start: new Date().toISOString() } },
  };
  var r = UrlFetchApp.fetch('https://api.notion.com/v1/pages', {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + token, 'Notion-Version': NOTION_VERSION },
    payload: JSON.stringify({ parent: { database_id: db }, properties: props }),
    muteHttpExceptions: true,
  });
  if (r.getResponseCode() >= 300) throw new Error(r.getResponseCode() + ' ' + r.getContentText());
  return JSON.parse(r.getContentText()).url || '';
}

// ---------- e-mails ----------

function alertarEquipe_(lead, material, notionUrl) {
  var para = PropertiesService.getScriptProperties().getProperty('ALERTA_PARA') || 'comercial@circuitmaq.com.br';
  var titulo = material ? 'Baixou PDF: ' + material.titulo : 'Pediu contato' + (lead.assunto ? ' (' + lead.assunto + ')' : '');
  var wa = lead.whatsapp.replace(/\D/g, '');
  if (wa && wa.length <= 11) wa = '55' + wa;
  var linhas = [
    ['Nome', lead.nome], ['Empresa', lead.empresa],
    ['E-mail', lead.email + (lead.emailPessoal ? ' (e-mail pessoal)' : '')],
    ['WhatsApp', lead.whatsapp], ['Origem', titulo], ['Mensagem', lead.mensagem],
    ['Página', lead.pagina], ['UTM / origem do tráfego', lead.utm || lead.referrer],
  ].filter(function (l) { return l[1]; });
  var html = '<h2 style="font-family:Arial;color:#11314d">Novo lead do site</h2><table style="font-family:Arial;font-size:14px;border-collapse:collapse">' +
    linhas.map(function (l) { return '<tr><td style="padding:6px 12px 6px 0;color:#6d8090;vertical-align:top">' + esc_(l[0]) + '</td><td style="padding:6px 0;color:#11314d">' + esc_(l[1]).replace(/\n/g, '<br>') + '</td></tr>'; }).join('') +
    '</table><p style="font-family:Arial;font-size:14px">' +
    (wa ? '<a href="https://wa.me/' + wa + '">Chamar no WhatsApp</a> · ' : '') +
    '<a href="mailto:' + encodeURIComponent(lead.email) + '">Responder por e-mail</a>' +
    (notionUrl ? ' · <a href="' + notionUrl + '">Abrir no Notion</a>' : ' · <b>(não foi salvo no Notion, veja o log do Apps Script)</b>') + '</p>';
  MailApp.sendEmail({
    to: para,
    subject: '[Site] ' + titulo + ' · ' + lead.nome + ' / ' + lead.empresa,
    htmlBody: html,
    replyTo: lead.email,
    name: 'Site Circuitmaq',
  });
}

function enviarMaterial_(lead, m) {
  // Só letras do primeiro nome: o e-mail vai para um endereço digitado no site, então nada de links vindos do formulário
  var primeiro = (lead.nome.split(' ')[0].match(/[A-Za-zÀ-ÿ'-]+/) || ['tudo bem'])[0].slice(0, 30);
  var html = '<div style="font-family:Arial;font-size:15px;color:#344b5e;max-width:560px">' +
    '<p>Olá, ' + esc_(primeiro) + '!</p>' +
    '<p>Obrigado pelo interesse. Aqui está o material que você pediu:</p>' +
    '<p><a href="' + m.arquivo + '" style="display:inline-block;background:#f28c28;color:#11314d;padding:12px 20px;border-radius:6px;text-decoration:none;font-weight:bold">Baixar: ' + esc_(m.titulo) + '</a></p>' +
    '<p>Se quiser conversar sobre um projeto de automação, painel elétrico, placa eletrônica ou software, é só responder este e-mail ou chamar no WhatsApp <a href="https://wa.me/5554996742455">(54) 99674-2455</a>.</p>' +
    '<p>Equipe Circuitmaq<br><a href="' + SITE + '">circuitmaq.com.br</a></p>' +
    '<p style="font-size:12px;color:#8a9aa8">Você recebeu este e-mail porque pediu este material no site da Circuitmaq. Para não receber mais contatos, responda com "remover".</p></div>';
  MailApp.sendEmail({
    to: lead.email,
    subject: 'Seu material: ' + m.titulo,
    htmlBody: html,
    replyTo: 'comercial@circuitmaq.com.br',
    name: REMETENTE,
  });
}

// ---------- utilidades ----------

function esc_(s) {
  return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/** Rode uma vez pelo editor para autorizar e testar (não envia e-mail para o visitante). */
function testeManual() {
  var lead = validar_({ tipo: 'contato', nome: 'Teste do site', empresa: 'Circuitmaq', email: 'teste@circuitmaq.com.br',
    whatsapp: '(54) 99999-9999', assunto: 'Teste', mensagem: 'Lead de teste criado pelo testeManual().', pagina: SITE + '/', tempo: 10 });
  var url = salvarNotion_(lead, null);
  alertarEquipe_(lead, null, url);
  console.log('OK, salvo em: ' + url);
}
