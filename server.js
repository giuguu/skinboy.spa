/* =====================================================================
   SkinBody Spa — SERVIDOR + PAGOS WEBPAY PLUS / MERCADO PAGO
   ---------------------------------------------------------------------
   Instalar:  npm install           (una vez: instala el SDK de Transbank)
   Iniciar:   node server.js        (requiere Node.js 18 o superior)
   Configurar: copiar .env.example a .env y completar los valores.

   - Sirve el sitio (index.html) y el panel (admin.html).
   - Guarda toda la información en data/db.json (una sola agenda para
     todas las clientas, profesionales y la administradora).
   - Cobra el abono con WEBPAY PLUS (Transbank: débito, crédito y
     prepago) y/o MERCADO PAGO Checkout Pro. La clienta elige.
   - Confirma la reserva automáticamente cuando Mercado Pago aprueba el
     pago (webhook + verificación al volver al sitio + revisión antes de
     liberar la hora).
   - Bloquea la hora mientras la clienta paga y la libera si no paga.
   - Envía correos de confirmación y recordatorio (Resend, opcional).
   Única dependencia externa: transbank-sdk (SDK oficial de Transbank).
   ===================================================================== */
"use strict";
const { WebpayPlus, Options, Environment, IntegrationCommerceCodes, IntegrationApiKeys } = require("transbank-sdk");
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const vm = require("vm");

const ROOT = __dirname;

/* ---------- configuración (.env) ---------- */
(function loadEnv() {
  const f = path.join(ROOT, ".env");
  if (!fs.existsSync(f)) return;
  for (const line of fs.readFileSync(f, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
})();
process.env.TZ = process.env.TZ || "America/Santiago";

const PORT = Number(process.env.PORT) || 3000;
const BASE_URL = (!process.env.BASE_URL || /tu-dominio/.test(process.env.BASE_URL) ? `http://localhost:${PORT}` : process.env.BASE_URL).replace(/\/+$/, "");
const IS_LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(BASE_URL);
const MP_TOKEN = process.env.MP_ACCESS_TOKEN || "";
const MP_SECRET = process.env.MP_WEBHOOK_SECRET || "";
/* Webpay Plus (Transbank), con el SDK oficial. Credenciales SOLO en .env.
   - WEBPAY_ENV=integration (por defecto): si no hay credenciales propias se usan
     las de prueba que trae el SDK (IntegrationCommerceCodes.WEBPAY_PLUS /
     IntegrationApiKeys.WEBPAY) contra Environment.Integration.
   - WEBPAY_ENV=production: exige WEBPAY_COMMERCE_CODE y WEBPAY_API_KEY propios. */
const WP_ENV = (process.env.WEBPAY_ENV || "integration").toLowerCase() === "production" ? "production" : "integration";
const WP_CODE = process.env.WEBPAY_COMMERCE_CODE || (WP_ENV === "integration" ? IntegrationCommerceCodes.WEBPAY_PLUS : "");
const WP_KEY = process.env.WEBPAY_API_KEY || (WP_ENV === "integration" ? IntegrationApiKeys.WEBPAY : "");
const MP_LIVE = !!MP_TOKEN && !/^TEST-/.test(MP_TOKEN);
/* El ambiente de PRUEBAS de Webpay se apaga solo cuando hay un cobro real
   configurado: así nadie puede "pagar" con tarjetas de prueba y quedar confirmada. */
const WP_ON = (process.env.WEBPAY_ENABLED || "true") !== "false" && !!WP_CODE && !!WP_KEY && (WP_ENV === "production" || !MP_LIVE);
const LIVE = (WP_ON && WP_ENV === "production") || MP_LIVE;          // se cobra dinero real
const webpayTx = () => new WebpayPlus.Transaction(new Options(WP_CODE, WP_KEY, WP_ENV === "production" ? Environment.Production : Environment.Integration));
const RESEND_KEY = process.env.RESEND_API_KEY || "";
const MAIL_FROM = process.env.MAIL_FROM || "SkinBody Spa <onboarding@resend.dev>";
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT, "data");
const DB_FILE = path.join(DATA_DIR, "db.json");

/* ---------- motor de agenda: el MISMO js/store.js del sitio ---------- */
const ctx = {
  SB_NODE: true, console, Date, Math, JSON, Number, String, Object, Array, Map, Set, Promise,
  encodeURIComponent, setTimeout, clearTimeout, setInterval: () => 0, alert: () => {},
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  window: { addEventListener() {} }
};
vm.createContext(ctx);
const loadScript = f => vm.runInContext(fs.readFileSync(path.join(ROOT, "js", f), "utf8").replace(/^const (\w+)\s*=/gm, "var $1 ="), ctx, { filename: f });
loadScript("data.js");
loadScript("store.js");
const SB = ctx.SB;
const { t2m, todayStr, addDays, money, fmtDate } = ctx;

/* ---------- base de datos (archivo JSON) ---------- */
let rev = 1, writeTimer = null;
function normalize(d) {
  for (const k of Object.keys(ctx.DEFAULT_DATA)) if (d[k] === undefined) d[k] = JSON.parse(JSON.stringify(ctx.DEFAULT_DATA[k]));
  d.settings = Object.assign({}, ctx.DEFAULT_DATA.settings, d.settings);
  return d;
}
/* ---------- respaldos automáticos ----------
   Una copia por día en DATA_DIR/respaldos (db-AAAA-MM-DD.json); se guardan los
   últimos BACKUP_DAYS días (30 por defecto). Además, una copia por mes en
   DATA_DIR/respaldos/mensuales que no se borra nunca. Si db.json se daña, el servidor
   arranca con el respaldo más reciente y guarda el archivo dañado aparte. */
const BACKUP_DIR = path.join(DATA_DIR, "respaldos");
const BACKUP_DAYS = Math.max(1, Number(process.env.BACKUP_DAYS) || 30);
const backupFiles = () => fs.existsSync(BACKUP_DIR) ? fs.readdirSync(BACKUP_DIR).filter(f => /^db-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort() : [];
function backupDB() {
  try {
    if (!fs.existsSync(DB_FILE)) return;
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    const name = `db-${todayStr()}.json`, dest = path.join(BACKUP_DIR, name);
    if (!fs.existsSync(dest)) {
      JSON.parse(fs.readFileSync(DB_FILE, "utf8"));   // sólo se respalda un archivo válido
      fs.copyFileSync(DB_FILE, dest);
      console.log(`  Respaldo diario guardado: respaldos/${name}`);
    }
    // copia mensual permanente (no se borra nunca): respaldos/mensuales/db-AAAA-MM.json
    const MONTHLY = path.join(BACKUP_DIR, "mensuales"), mName = `db-${todayStr().slice(0, 7)}.json`;
    fs.mkdirSync(MONTHLY, { recursive: true });
    if (!fs.existsSync(path.join(MONTHLY, mName))) { fs.copyFileSync(dest, path.join(MONTHLY, mName)); console.log(`  Respaldo mensual guardado: respaldos/mensuales/${mName}`); }
    const all = backupFiles();
    for (const f of all.slice(0, Math.max(0, all.length - BACKUP_DAYS))) fs.unlinkSync(path.join(BACKUP_DIR, f));
  } catch (e) { console.error("[respaldo]", e.message); }
}
function readDBFile(f) { const j = JSON.parse(fs.readFileSync(f, "utf8")); if (!j || !j.data) throw new Error("sin datos"); return j; }
function loadDB() {
  if (fs.existsSync(DB_FILE)) {
    let j;
    try { j = readDBFile(DB_FILE); }
    catch (e) {
      const bad = path.join(DATA_DIR, `db-danado-${Date.now()}.json`);
      fs.copyFileSync(DB_FILE, bad);
      for (const f of backupFiles().reverse()) { try { j = readDBFile(path.join(BACKUP_DIR, f)); console.error(`\n  ⚠ db.json estaba dañado (se guardó como ${path.basename(bad)}). Se recuperó el respaldo ${f}.`); fs.writeFileSync(DB_FILE, JSON.stringify(j)); break; } catch (e2) {} }
      if (!j) throw new Error(`db.json está dañado y no hay respaldos válidos. El archivo dañado se guardó como ${path.basename(bad)}.`);
    }
    SB.data = normalize(j.data); rev = j.rev || 1;
  } else {
    SB.data = normalize(JSON.parse(JSON.stringify(ctx.DEFAULT_DATA)));
    writeNow();
  }
}
function writeNow() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DB_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify({ rev, data: SB.data }));
  fs.renameSync(tmp, DB_FILE);
}
SB.mode = "server";
SB.onSave = () => { rev++; clearTimeout(writeTimer); writeTimer = setTimeout(writeNow, 200); };
SB.onNotify = n => { sendMail(n); };
loadDB();
backupDB();
setInterval(backupDB, 3600000);   // revisa cada hora si ya se hizo el respaldo del día

/* ---------- correos ---------- */
function mailHtml(n) {
  return `<div style="font-family:Georgia,serif;max-width:560px;margin:auto;color:#3b2f26">
    <h2 style="font-weight:500;color:#6f5039">SkinBody Spa</h2>
    <p style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6">${String(n.body).replace(/[<>&]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[c]))}</p>
    <p style="font-family:Arial,sans-serif;font-size:12px;color:#85766a">Este es un mensaje automático de ${BASE_URL}</p></div>`;
}
async function sendMail(n) {
  if (!n.to) { n.delivery = "sin correo"; return; }
  if (!RESEND_KEY) { n.delivery = "simulado"; console.log(`[correo simulado] ${n.to} · ${n.subject}`); return; }
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: MAIL_FROM, to: [n.to], subject: n.subject, html: mailHtml(n) })
    });
    n.delivery = r.ok ? "entregado" : "error " + r.status;
  } catch (e) { n.delivery = "error de conexión"; }
  SB.save();
}

/* ---------- avisos por WhatsApp a la profesional ----------
   Cada reserva confirmada (pagada en la web o creada en el panel) avisa al
   WhatsApp de la profesional que la atiende (campo "WhatsApp" en Profesionales).
   WA_PROVIDER=meta      -> API oficial de WhatsApp Business (Meta), con plantilla aprobada
   WA_PROVIDER=callmebot -> CallMeBot (gratis, para probar; cada profesional activa su clave)
   sin WA_PROVIDER       -> aviso simulado: queda en la consola y en el historial de la reserva */
const WA_PROVIDER = (process.env.WA_PROVIDER || "").toLowerCase();
const WA_TOKEN = process.env.WA_TOKEN || "";
const WA_PHONE_ID = process.env.WA_PHONE_ID || "";
const WA_TEMPLATE = process.env.WA_TEMPLATE || "nueva_reserva";
const WA_TEMPLATE_LANG = process.env.WA_TEMPLATE_LANG || "es";
const WA_API_VERSION = process.env.WA_API_VERSION || "v23.0";
const WA_COPY_TO = process.env.WA_COPY_TO || "";
const WA_GREEN_URL = (process.env.WA_GREEN_URL || "https://api.green-api.com").replace(/\/+$/, "");
const WA_GREEN_ID = process.env.WA_GREEN_ID || "";
const WA_GREEN_TOKEN = process.env.WA_GREEN_TOKEN || "";
const WA_ON = WA_PROVIDER === "meta" ? !!(WA_TOKEN && WA_PHONE_ID)
  : WA_PROVIDER === "greenapi" ? !!(WA_GREEN_ID && WA_GREEN_TOKEN)
  : WA_PROVIDER === "callmebot";
const WA_FILE = path.join(DATA_DIR, "whatsapp-avisos.json");
let waSent = null, waBusy = false, waTimer = null;

/* número chileno a formato internacional sin "+": 9 1234 5678 -> 56912345678 */
function waNumber(v) {
  let d = String(v || "").replace(/\D/g, "");
  if (d.length === 9 && d.startsWith("9")) d = "56" + d;
  else if (d.length === 8) d = "569" + d;
  return d.length >= 10 ? d : "";
}
function waSave() { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(WA_FILE, JSON.stringify([...waSent])); }
function waLoad() {
  try { waSent = new Set(JSON.parse(fs.readFileSync(WA_FILE, "utf8"))); }
  catch (e) {
    // primera vez: las reservas que ya existían no se avisan
    waSent = new Set(SB.data.bookings.filter(b => b.status === "confirmed").map(b => b.id));
    waSave();
  }
}
/* datos del mensaje, en el orden de la plantilla {{1}}...{{6}} */
function waParams(b) {
  const sv = SB.service(b.serviceId), br = SB.branch(b.branchId);
  return [b.clientName || "Clienta", b.phone || "sin teléfono", (sv && sv.name) || "Servicio", fmtDate(b.date), b.start, (br && br.name) || ""];
}
function waText(b) {
  const [cl, tel, sv, fe, ho, br] = waParams(b);
  return `Nueva reserva en SkinBody Spa\nClienta: ${cl} (${tel})\nServicio: ${sv}\nDía: ${fe} a las ${ho} hrs\nSucursal: ${br}\nCódigo: ${b.code}`;
}
async function waSend(pro, to, b) {
  if (!WA_ON) { console.log(`[whatsapp simulado] +${to} · ${waText(b).replace(/\n/g, " · ")}`); return "simulado"; }
  if (WA_PROVIDER === "meta") {
    const r = await fetch(`https://graph.facebook.com/${WA_API_VERSION}/${WA_PHONE_ID}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${WA_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp", to, type: "template",
        template: { name: WA_TEMPLATE, language: { code: WA_TEMPLATE_LANG },
          components: [{ type: "body", parameters: waParams(b).map(t => ({ type: "text", text: String(t) })) }] }
      })
    });
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(`Meta ${r.status}${j.error && j.error.message ? ": " + j.error.message : ""}`); }
    return "enviado";
  }
  if (WA_PROVIDER === "greenapi") {
    // GREEN-API: envía desde el WhatsApp del spa vinculado con código QR
    const r = await fetch(`${WA_GREEN_URL}/waInstance${WA_GREEN_ID}/sendMessage/${WA_GREEN_TOKEN}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chatId: `${to}@c.us`, message: waText(b) })
    });
    if (!r.ok) { const t = await r.text().catch(() => ""); throw new Error(`GREEN-API ${r.status}${r.status === 466 ? ": se superó el límite de 3 chats del plan gratis" : t ? ": " + t.slice(0, 120) : ""}`); }
    return "enviado";
  }
  // CallMeBot: cada número tiene su propia clave
  const key = pro && to === waNumber(pro.whatsapp) ? pro.whatsappKey : process.env.WA_COPY_KEY;
  if (!key) throw new Error("falta la clave de CallMeBot de este número");
  const r = await fetch(`https://api.callmebot.com/whatsapp.php?phone=${to}&apikey=${encodeURIComponent(key)}&text=${encodeURIComponent(waText(b))}`);
  if (!r.ok) throw new Error(`CallMeBot ${r.status}`);
  return "enviado";
}
async function waScan() {
  if (waBusy) return;
  waBusy = true;
  let changed = false;
  try {
    if (!waSent) waLoad();
    const today = todayStr();
    for (const b of SB.data.bookings) {
      if (b.status !== "confirmed" || waSent.has(b.id) || b.date < today) continue;
      waSent.add(b.id); waSave(); changed = true;
      const pro = SB.pro(b.proId);
      const targets = [...new Set([waNumber(pro && pro.whatsapp), waNumber(WA_COPY_TO)].filter(Boolean))];
      if (!targets.length) { b.log.push({ at: Date.now(), text: `Aviso por WhatsApp no enviado: ${(pro && pro.name) || "la profesional"} no tiene WhatsApp registrado.` }); continue; }
      for (const to of targets) {
        try { const st = await waSend(pro, to, b); b.log.push({ at: Date.now(), text: `Aviso de la reserva por WhatsApp ${st} a +${to}.` }); }
        catch (e) { console.error("[whatsapp]", e.message); b.log.push({ at: Date.now(), text: `No se pudo enviar el aviso por WhatsApp a +${to} (${e.message}).` }); }
      }
    }
  } catch (e) { console.error("[whatsapp]", e.message); }
  finally { waBusy = false; if (changed) SB.save(); }
}
{ const save = SB.onSave; SB.onSave = () => { save(); clearTimeout(waTimer); waTimer = setTimeout(waScan, 500); }; }
setTimeout(waScan, 2000);

/* ---------- Mercado Pago ---------- */
async function mp(method, p, body) {
  const r = await fetch("https://api.mercadopago.com" + p, {
    method,
    headers: { Authorization: `Bearer ${MP_TOKEN}`, "Content-Type": "application/json", "X-Idempotency-Key": crypto.randomUUID() },
    body: body ? JSON.stringify(body) : undefined
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Mercado Pago ${r.status}: ${j.message || JSON.stringify(j)}`);
  return j;
}
function isoLocal(ms) {
  const d = new Date(ms), off = -d.getTimezoneOffset(), p = n => String(Math.floor(Math.abs(n))).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}.000${off >= 0 ? "+" : "-"}${p(off / 60)}:${p(off % 60)}`;
}
async function createPreference(b) {
  const sv = SB.service(b.serviceId), br = SB.branch(b.branchId);
  const back = `${BASE_URL}/?bk=${encodeURIComponent(b.id)}`;
  const body = {
    items: [{ id: sv.id, title: `Abono reserva · ${sv.name}`, description: `${br.name} · ${b.date} ${b.start} hrs`, quantity: 1, currency_id: "CLP", unit_price: Number(b.deposit) }],
    payer: { name: b.clientName, email: b.email },
    external_reference: b.id,
    metadata: { booking_id: b.id, code: b.code },
    back_urls: { success: back, failure: back, pending: back },
    statement_descriptor: "SKINBODY SPA",
    binary_mode: true,                         // sólo aprobado o rechazado (sin pagos "pendientes")
    payment_methods: { installments: 1 },
    expires: true,
    expiration_date_from: isoLocal(Date.now() - 60000),
    expiration_date_to: isoLocal(b.holdUntil)
  };
  if (BASE_URL.startsWith("https://")) {
    body.auto_return = "approved";
    body.notification_url = `${BASE_URL}/api/mp/webhook`;
  }
  return mp("POST", "/checkout/preferences", body);
}
async function findApprovedPayment(bookingId) {
  const j = await mp("GET", `/v1/payments/search?external_reference=${encodeURIComponent(bookingId)}&sort=date_created&criteria=desc`);
  return (j.results || []).find(p => p.status === "approved") || null;
}

/* Registra un pago aprobado en la reserva (también si llegó tarde).
   pay = { ref, amount, currency, method } */
const mpPay = p => ({ ref: p.id, amount: p.transaction_amount, currency: p.currency_id, method: "Mercado Pago" });
function settle(b, pay) {
  const ref = String(pay.ref);
  if (b.payments.some(x => String(x.ref) === ref)) return b;
  if (pay.currency && pay.currency !== "CLP") return b;
  if (Number(pay.amount) + 0.5 < Number(b.deposit)) {
    b.log.push({ at: Date.now(), text: `Pago ${ref} por monto menor al abono (${money(pay.amount)}). Revisar.` });
    SB.save(); return b;
  }
  if (b.status === "pending" && b.holdUntil >= Date.now()) {
    SB.confirmPayment(b.id, pay.method, ref);
  } else if (b.status === "pending" || b.status === "expired") {
    const c = SB.conflict(b.branchId, b.proId, b.date, t2m(b.start), t2m(b.end), { admin: true, ignoreId: b.id });
    if (!c) {
      b.status = "pending"; b.holdUntil = Date.now() + 60000;
      SB.confirmPayment(b.id, pay.method, ref);
      b.log.push({ at: Date.now(), text: "El pago llegó después del tiempo límite, pero el horario seguía libre: reserva confirmada." });
    } else {
      b.status = "paid_conflict";
      b.payments.push({ id: SB.uid("pay"), amount: Number(pay.amount), method: pay.method, ref, type: "Abono", at: Date.now() });
      b.paid = b.payments.reduce((a, x) => a + Number(x.amount), 0);
      b.log.push({ at: Date.now(), text: `Pago recibido tarde y el horario ya fue tomado (${c}). Contactar a la clienta para reagendar o devolver el abono.` });
      SB.attachClient(b);
    }
  }
  SB.save();
  return b;
}
async function processPayment(paymentId) {
  const p = await mp("GET", `/v1/payments/${encodeURIComponent(paymentId)}`);
  const b = SB.data.bookings.find(x => x.id === p.external_reference);
  if (b && p.status === "approved") settle(b, mpPay(p));
  return { payment: p, booking: b };
}
function validSignature(req, dataId) {
  if (!MP_SECRET) return true;
  const sig = String(req.headers["x-signature"] || ""), reqId = String(req.headers["x-request-id"] || "");
  const parts = Object.fromEntries(sig.split(",").map(s => s.trim().split("=")));
  if (!parts.ts || !parts.v1) return false;
  const manifest = `id:${String(dataId).toLowerCase()};request-id:${reqId};ts:${parts.ts};`;
  const h = crypto.createHmac("sha256", MP_SECRET).update(manifest).digest("hex");
  return h.length === parts.v1.length && crypto.timingSafeEqual(Buffer.from(h), Buffer.from(parts.v1));
}

/* ---------- Webpay Plus (Transbank, SDK oficial transbank-sdk) ---------- */
const WP_TYPES = { VD: "Débito", VN: "Crédito", VC: "Crédito en cuotas", SI: "Crédito 3 cuotas sin interés", S2: "Crédito 2 cuotas sin interés", NC: "Crédito cuotas sin interés", VP: "Prepago" };
/* Transaction.create(buy_order, session_id, amount, return_url) → { token, url } */
async function webpayCreate(b) {
  const buyOrder = (b.code + Date.now().toString(36).toUpperCase()).replace(/[^\w]/g, "").slice(0, 26);
  const amount = Math.round(Number(b.deposit));
  const r = await webpayTx().create(buyOrder, b.id.slice(0, 61), amount, `${BASE_URL}/api/webpay/return`);
  b.webpay = { token: r.token, buyOrder, amount, createdAt: Date.now() };
  b.log.push({ at: Date.now(), text: `La clienta inició el pago con Webpay (orden ${buyOrder})` });
  SB.save();
  return r;
}
/* Transaction.commit(token). Aprobado SOLO si status == "AUTHORIZED" y response_code == 0. */
async function webpayCommit(b) {
  if (b.webpay.committed) return !!b.webpay.approved;
  const r = await webpayTx().commit(b.webpay.token);
  const ok = r.status === "AUTHORIZED" && r.response_code === 0;
  const card = r.card_detail && r.card_detail.card_number;
  b.webpay = Object.assign(b.webpay, { committed: true, approved: ok, status: r.status, responseCode: r.response_code, authorizationCode: r.authorization_code, paymentType: r.payment_type_code, installments: r.installments_number, card, amount: r.amount ?? b.webpay.amount });
  if (ok) {
    settle(b, { ref: `WP-${r.buy_order}-${r.authorization_code}`, amount: r.amount, currency: "CLP", method: `Webpay · ${WP_TYPES[r.payment_type_code] || "Tarjeta"}${card ? " ****" + card : ""}` });
  } else {
    b.log.push({ at: Date.now(), text: `Pago Webpay rechazado (código ${r.response_code}).` });
  }
  SB.save();
  return ok;
}

/* ---------- tareas automáticas ---------- */
let ticking = false;
async function tick() {
  if (ticking) return; ticking = true;
  try {
    const now = Date.now();
    if (MP_TOKEN) {
      // antes de liberar una hora, confirmar con Mercado Pago que realmente no se pagó
      for (const b of SB.data.bookings.filter(b => b.status === "pending" && b.holdUntil < now && b.mpPref && !b.mpChecked)) {
        b.mpChecked = true;
        try { const p = await findApprovedPayment(b.id); if (p) settle(b, mpPay(p)); } catch (e) { console.error("[mp]", e.message); }
      }
    }
    if (WP_ON) {
      // si la clienta pagó en Webpay pero no volvió al sitio, se confirma igual
      for (const b of SB.data.bookings.filter(b => b.status === "pending" && b.holdUntil < now && b.webpay && !b.webpay.committed && !b.webpay.checked)) {
        b.webpay.checked = true;
        try { await webpayCommit(b); } catch (e) { /* la clienta no alcanzó a pagar */ }
      }
    }
    SB.housekeeping();
  } finally { ticking = false; }
}
setInterval(tick, 20000);

/* ---------- vistas de datos ---------- */
const ACTIVE = b => b.status === "confirmed" || b.status === "completed" || (b.status === "pending" && b.holdUntil > Date.now());
const pubBooking = b => b && ({ id: b.id, code: b.code, status: b.status, serviceId: b.serviceId, proId: b.proId, branchId: b.branchId, date: b.date, start: b.start, end: b.end, price: b.price, paid: b.paid, deposit: b.deposit, holdUntil: b.holdUntil, clientName: b.clientName, email: b.email,
  webpay: b.webpay ? { buyOrder: b.webpay.buyOrder, amount: b.webpay.amount ?? b.deposit, status: b.webpay.status || null, approved: !!b.webpay.approved, authorizationCode: b.webpay.authorizationCode || null, paymentType: WP_TYPES[b.webpay.paymentType] || null, card: b.webpay.card || null } : null });
const slimBooking = b => ({ id: b.id, branchId: b.branchId, proId: b.proId, date: b.date, start: b.start, end: b.end, status: b.status, holdUntil: b.holdUntil, clientName: "", phone: "", email: "", serviceId: b.serviceId, price: 0, paid: 0, deposit: 0, payments: [], log: [] });
function publicData() {
  const d = SB.data, from = addDays(todayStr(), -1);
  return Object.assign({}, d, {
    professionals: d.professionals.map(({ pin, whatsapp, whatsappKey, ...p }) => p),
    reviews: d.reviews.filter(r => r.approved),
    bookings: d.bookings.filter(b => ACTIVE(b) && b.date >= from).map(slimBooking),
    blocks: d.blocks.filter(k => k.date >= from),
    clients: [], notifications: []
  });
}
function dataFor(user) {
  if (user.role === "admin") return SB.data;
  const d = SB.data;
  return Object.assign({}, d, {
    professionals: d.professionals.map(({ pin, whatsappKey, ...p }) => p),
    bookings: d.bookings.filter(b => b.proId === user.id || ACTIVE(b)).map(b => b.proId === user.id ? b : slimBooking(b)),
    clients: [], notifications: []
  });
}

/* Aplica los cambios enviados desde el panel, validando box y profesionales */
function httpErr(code, msg) { return Object.assign(new Error(msg), { code }); }
function applyChanges(ch, user) {
  const d = SB.data;
  if (!ch || typeof ch !== "object") throw httpErr(400, "Datos inválidos");
  if (user.role !== "admin") {
    if (Object.keys(ch).some(k => k !== "bookings")) throw httpErr(403, "Sin permiso para modificar esa información");
    if ((ch.bookings.del || []).length) throw httpErr(403, "Sin permiso");
    ch.bookings.up = (ch.bookings.up || []).map(b => {
      const cur = d.bookings.find(x => x.id === b.id);
      if (!cur || cur.proId !== user.id) throw httpErr(403, "Sólo puedes modificar tus propias citas");
      return Object.assign({}, cur, { status: b.status === "completed" && cur.status === "confirmed" ? "completed" : cur.status, log: Array.isArray(b.log) ? b.log : cur.log });
    });
  }
  // validación de choques (box, profesional en otra ciudad, disponibilidad)
  for (const b of (ch.bookings && ch.bookings.up) || []) {
    if (!ACTIVE(b)) continue;
    const cur = d.bookings.find(x => x.id === b.id);
    const moved = !cur || !ACTIVE(cur) || ["date", "start", "end", "proId", "branchId"].some(k => cur[k] !== b[k]);
    if (!moved) continue;
    const c = SB.conflict(b.branchId, b.proId, b.date, t2m(b.start), t2m(b.end), { admin: true, ignoreId: b.id });
    if (c) throw httpErr(409, `${c} (${fmtDate(b.date)} ${b.start} hrs). Es posible que otra reserva haya ingresado recién.`);
  }
  const newMails = [];
  for (const k of ctx.SB_ARR) {
    const c = ch[k]; if (!c) continue;
    const list = d[k];
    for (const item of c.up || []) {
      if (!item || !item.id) continue;
      const i = list.findIndex(x => x.id === item.id);
      if (i >= 0) list[i] = item; else { list.push(item); if (k === "notifications" && item.status === "enviado" && !item.delivery) newMails.push(item); }
    }
    if ((c.del || []).length) d[k] = list.filter(x => !c.del.includes(x.id));
  }
  for (const k of ctx.SB_OBJ) {
    const c = ch[k]; if (!c) continue;
    Object.assign(d[k], c.up || {});
    for (const key of c.del || []) delete d[k][key];
  }
  SB.save();
  newMails.forEach(sendMail);
}

/* ---------- sesiones ---------- */
const sessions = new Map();
const attempts = new Map();
function limited(key, max, ms) {
  const now = Date.now(), a = (attempts.get(key) || []).filter(t => now - t < ms);
  a.push(now); attempts.set(key, a);
  return a.length > max;
}
function auth(req) {
  const t = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const s = t && sessions.get(t);
  if (!s || s.exp < Date.now()) return null;
  const user = SB.pro(s.proId);
  return user && user.active ? user : null;
}

/* ---------- HTTP ---------- */
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".gif": "image/gif", ".txt": "text/plain; charset=utf-8" };
function send(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
  res.end(body);
}
function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on("data", c => { size += c.length; if (size > limit) { reject(httpErr(413, "Contenido demasiado grande")); req.destroy(); } else chunks.push(c); });
    req.on("end", () => { const raw = Buffer.concat(chunks).toString("utf8"); try { resolve({ raw, json: raw ? JSON.parse(raw) : {} }); } catch (e) { resolve({ raw, json: {} }); } });
    req.on("error", reject);
  });
}
function serveStatic(req, res, pathname) {
  if (pathname === "/") pathname = "/index.html";
  const ok = ["/index.html", "/admin.html"].includes(pathname) || /^\/(css|js|img)\//.test(pathname);
  const file = path.normalize(path.join(ROOT, decodeURIComponent(pathname)));
  if (!ok || !file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }); return res.end("No encontrado");
  }
  const ext = path.extname(file).toLowerCase();
  res.writeHead(200, { "Content-Type": TYPES[ext] || "application/octet-stream", "Cache-Control": pathname.startsWith("/img/") ? "public, max-age=86400" : "no-cache", "X-Content-Type-Options": "nosniff" });
  fs.createReadStream(file).pipe(res);
}
const clientIp = req => String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;

async function route(req, res) {
  const url = new URL(req.url, "http://x");
  const p = url.pathname, m = req.method;
  if (!p.startsWith("/api/")) return m === "GET" || m === "HEAD" ? serveStatic(req, res, p) : send(res, 405, { error: "Método no permitido" });

  /* ----- públicos ----- */
  if (p === "/api/ping") return send(res, 200, { ok: true, mp: !!MP_TOKEN, mpLive: MP_LIVE, webpay: WP_ON, webpayEnv: WP_ENV, live: LIVE });
  if (p === "/api/public" && m === "GET") { SB.housekeeping(); return send(res, 200, { rev, data: publicData() }); }

  if (p === "/api/hold" && m === "POST") {
    if (limited("hold:" + clientIp(req), 20, 10 * 60000)) return send(res, 429, { error: "Demasiados intentos. Espera unos minutos." });
    if (!WP_ON && !MP_TOKEN) return send(res, 503, { error: "El pago online no está disponible en este momento. Escríbenos por WhatsApp para agendar." });
    const { json: q } = await readBody(req, 20000);
    const sv = SB.service(q.serviceId), br = SB.branch(q.branchId);
    const name = String(q.name || "").trim(), phone = String(q.phone || "").trim(), email = String(q.email || "").trim().toLowerCase();
    if (!br || !sv || !sv.active || !sv.branches.includes(br.id)) return send(res, 400, { error: "Servicio o sucursal inválidos" });
    if (q.proId !== "any" && !SB.prosForBranch(br.id).some(x => x.id === q.proId)) return send(res, 400, { error: "Profesional inválida" });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(q.date || "") || !/^\d{2}:\d{2}$/.test(q.start || "") || q.date > addDays(todayStr(), 120)) return send(res, 400, { error: "Fecha u hora inválida" });
    if (name.length < 2 || name.length > 80 || phone.replace(/\D/g, "").length < 8 || phone.length > 20 || !EMAIL_RE.test(email)) return send(res, 400, { error: "Revisa tu nombre, teléfono y correo" });
    SB.housekeeping();
    const r = SB.createHold({ branchId: br.id, serviceId: sv.id, proId: q.proId, date: q.date, start: q.start, name, phone, email });
    if (r.error) return send(res, 409, { error: r.error });
    return send(res, 200, { booking: pubBooking(r.booking), methods: { webpay: WP_ON, mp: !!MP_TOKEN } });
  }

  let mm;
  /* iniciar el pago con el medio elegido */
  if ((mm = p.match(/^\/api\/pay\/([\w-]+)\/(webpay|mp)$/)) && m === "POST") {
    const b = SB.data.bookings.find(x => x.id === mm[1]);
    if (!b) return send(res, 404, { error: "Reserva no encontrada" });
    if (b.status !== "pending" || b.holdUntil < Date.now()) return send(res, 409, { error: "El tiempo para pagar expiró y el horario fue liberado. Por favor vuelve a agendar." });
    try {
      if (mm[2] === "webpay") {
        if (!WP_ON) return send(res, 400, { error: "Webpay no está disponible" });
        const r = await webpayCreate(b);
        return send(res, 200, { url: r.url, token: r.token });
      }
      if (!MP_TOKEN) return send(res, 400, { error: "Mercado Pago no está disponible" });
      const pref = await createPreference(b);
      b.mpPref = pref.id; SB.save();
      return send(res, 200, { url: pref.init_point });
    } catch (e) {
      console.error(`[${mm[2]}] inicio de pago:`, e.message);
      return send(res, 502, { error: "No pudimos conectar con el medio de pago. Intenta nuevamente o elige otro medio." });
    }
  }

  /* return_url de Webpay. Transbank vuelve aquí (POST, o GET):
     - sólo token_ws          → pago terminado: commit y se revisa status/response_code
     - TBK_TOKEN (± token_ws) → la clienta anuló el pago (o hubo error en el formulario)
     - sólo TBK_ID_SESION     → se acabó el tiempo en el formulario de Webpay */
  if (p === "/api/webpay/return" && (m === "GET" || m === "POST")) {
    let q = url.searchParams;
    if (m === "POST") { const { raw } = await readBody(req, 20000); q = new URLSearchParams(raw); }
    const tokenWs = q.get("token_ws"), tbkToken = q.get("TBK_TOKEN"), sess = q.get("TBK_ID_SESION");
    let b = null, estado = "rechazado";
    if (tokenWs && !tbkToken) {
      b = SB.data.bookings.find(x => x.webpay && x.webpay.token === tokenWs);
      if (b) { try { estado = (await webpayCommit(b)) ? "aprobado" : "rechazado"; } catch (e) {
        // 422 = Transbank no acepta el commit (no pagada, expirada o ya confirmada)
        if (/status code 422/.test(e.message)) { estado = "rechazado"; Object.assign(b.webpay, { committed: true, approved: false, status: "NO_AUTORIZADO" }); SB.save(); }
        else { console.error("[webpay] commit:", e.message); estado = "error"; }
      } }
    } else {
      b = SB.data.bookings.find(x => x.webpay && (x.webpay.token === tbkToken || x.id === sess));
      estado = tbkToken ? "anulado" : "tiempo";
      if (b && !b.webpay.committed) {
        Object.assign(b.webpay, { committed: true, approved: false, status: tbkToken ? "ANULADO" : "TIEMPO_EXCEDIDO" });
        b.log.push({ at: Date.now(), text: tbkToken ? "La clienta anuló el pago en Webpay." : "Se acabó el tiempo en el formulario de Webpay." });
        SB.save();
      }
    }
    res.writeHead(303, { Location: b ? `/?bk=${encodeURIComponent(b.id)}&medio=webpay&estado=${estado}` : `/?medio=webpay&estado=error` });
    return res.end();
  }
  if ((mm = p.match(/^\/api\/hold\/([\w-]+)\/cancel$/)) && m === "POST") { SB.cancelHold(mm[1]); return send(res, 200, { ok: true }); }

  if ((mm = p.match(/^\/api\/booking\/([\w-]+)$/)) && m === "GET") {
    const b = SB.data.bookings.find(x => x.id === mm[1]);
    if (!b) return send(res, 404, { error: "Reserva no encontrada" });
    let payStatus = url.searchParams.get("status") || url.searchParams.get("collection_status") || null;
    const pid = url.searchParams.get("payment_id") || url.searchParams.get("collection_id");
    if (MP_TOKEN && pid && pid !== "null" && b.status !== "confirmed") {
      try { const r = await processPayment(pid); if (r.payment.external_reference === b.id) payStatus = r.payment.status; } catch (e) { console.error("[mp] verificación:", e.message); }
    } else if (MP_TOKEN && b.status === "pending" && b.mpPref && !pid) {
      try { const pay = await findApprovedPayment(b.id); if (pay) settle(b, mpPay(pay)); } catch (e) {}
    }
    SB.housekeeping();
    return send(res, 200, { booking: pubBooking(b), paymentStatus: payStatus });
  }

  if (p === "/api/mp/webhook" && m === "POST") {
    const { json: body } = await readBody(req, 100000);
    const type = body.type || url.searchParams.get("type") || url.searchParams.get("topic");
    const id = (body.data && body.data.id) || url.searchParams.get("data.id") || url.searchParams.get("id");
    if (!validSignature(req, url.searchParams.get("data.id") || id)) return send(res, 401, { error: "Firma inválida" });
    send(res, 200, { ok: true });
    if (type === "payment" && id && MP_TOKEN) processPayment(id).catch(e => console.error("[mp] webhook:", e.message));
    return;
  }

  if (p === "/api/reviews" && m === "POST") {
    if (limited("rev:" + clientIp(req), 5, 60 * 60000)) return send(res, 429, { error: "Demasiadas reseñas. Intenta más tarde." });
    const { json: q } = await readBody(req, 10000);
    const name = String(q.name || "").trim().slice(0, 40), text = String(q.text || "").trim().slice(0, 500);
    if (name.length < 2 || text.length < 5) return send(res, 400, { error: "Completa tu nombre y comentario" });
    const rating = Math.min(5, Math.max(1, Math.round(Number(q.rating) || 5)));
    SB.data.reviews.push({ id: SB.uid("rev"), name, service: String(q.service || "").slice(0, 80), rating, text, approved: !!SB.s.reviewsAutoPublish, source: "web" });
    SB.save();
    return send(res, 200, { ok: true, approved: !!SB.s.reviewsAutoPublish });
  }

  /* ----- equipo ----- */
  if (p === "/api/login" && m === "POST") {
    if (limited("login:" + clientIp(req), 10, 10 * 60000)) return send(res, 429, { error: "Demasiados intentos. Espera 10 minutos." });
    const { json: q } = await readBody(req, 5000);
    const pro = SB.pro(q.proId);
    if (!pro || !pro.active || String(pro.pin) !== String(q.pin || "")) return send(res, 401, { error: "PIN incorrecto" });
    const token = crypto.randomBytes(32).toString("hex");
    sessions.set(token, { proId: pro.id, exp: Date.now() + 12 * 3600000 });
    return send(res, 200, { token, user: { id: pro.id, name: pro.name, role: pro.role } });
  }
  const user = auth(req);
  if (!user) return send(res, 401, { error: "Sesión no válida" });

  if (p === "/api/logout" && m === "POST") { sessions.delete(String(req.headers.authorization || "").replace(/^Bearer\s+/i, "")); return send(res, 200, { ok: true }); }
  if (p === "/api/db" && m === "GET") {
    SB.housekeeping();
    if (url.searchParams.get("rev") === String(rev)) return send(res, 200, { changed: false, rev });
    return send(res, 200, { rev, data: dataFor(user) });
  }
  if (p === "/api/db" && m === "PATCH") {
    const { json: q } = await readBody(req, 25 * 1024 * 1024);
    applyChanges(q.changes, user);
    return send(res, 200, { rev, data: dataFor(user) });
  }
  if (p === "/api/db" && m === "PUT") {
    if (user.role !== "admin") return send(res, 403, { error: "Sin permiso" });
    const { json: q } = await readBody(req, 50 * 1024 * 1024);
    if (!q.data || !q.data.version) return send(res, 400, { error: "Respaldo inválido" });
    SB.data = normalize(q.data); SB.save();
    return send(res, 200, { rev, data: dataFor(user) });
  }
  return send(res, 404, { error: "No encontrado" });
}

http.createServer((req, res) => {
  route(req, res).catch(e => {
    if (!e.code) console.error(e);
    if (!res.headersSent) send(res, e.code || 500, { error: e.code ? e.message : "Error interno del servidor" });
  });
}).listen(PORT, () => {
  console.log(`\n  SkinBody Spa funcionando en ${BASE_URL}  (puerto ${PORT})`);
  console.log(`  Panel de administración: ${BASE_URL}/admin.html`);
  console.log(WP_ON ? `  Webpay Plus: ACTIVO (${WP_ENV === "production" ? "PRODUCCIÓN: cobros reales" : "ambiente de PRUEBAS de Transbank"})` : "  Webpay Plus: desactivado");
  console.log(MP_TOKEN ? `  Mercado Pago: ACTIVO (${MP_TOKEN.startsWith("TEST-") ? "credenciales de prueba" : "credenciales reales"})` : "  Mercado Pago: no configurado (opcional: agrega MP_ACCESS_TOKEN en .env)");
  if (MP_TOKEN && !BASE_URL.startsWith("https://")) console.log("  Aviso: BASE_URL no es https, así que Mercado Pago no podrá enviar avisos (webhook). La confirmación se hará al volver al sitio.");
  if (WP_ENV === "production" && !WP_ON && (process.env.WEBPAY_ENABLED || "true") !== "false") console.log("  ⚠ WEBPAY_ENV=production pero faltan WEBPAY_COMMERCE_CODE o WEBPAY_API_KEY en .env: Webpay quedó apagado.");
  if (MP_LIVE && WP_ENV !== "production" && (process.env.WEBPAY_ENABLED || "true") !== "false") console.log("  Webpay de PRUEBAS se apagó porque Mercado Pago cobra dinero real.");
  console.log(LIVE ? "\n  ███ COBRANDO DINERO REAL ███" : WP_ON || MP_TOKEN ? "\n  Modo de PRUEBAS: no se cobra dinero real" : "\n  ⚠ Ningún medio de pago activo: no se pueden tomar reservas online");
  if (LIVE && IS_LOCAL) console.log("  Aviso: el sitio sólo es accesible desde este computador (BASE_URL=localhost). Para que tus clientas paguen, publícalo en internet con https.");
  console.log(WA_ON ? `  Avisos por WhatsApp: ACTIVOS (${WA_PROVIDER === "meta" ? "WhatsApp Business de Meta" : WA_PROVIDER === "greenapi" ? "GREEN-API" : "CallMeBot"})` : WA_PROVIDER === "meta" ? "  ⚠ WA_PROVIDER=meta pero faltan WA_TOKEN o WA_PHONE_ID: avisos por WhatsApp simulados" : WA_PROVIDER === "greenapi" ? "  ⚠ WA_PROVIDER=greenapi pero faltan WA_GREEN_ID o WA_GREEN_TOKEN: avisos por WhatsApp simulados" : "  Avisos por WhatsApp: simulados (configura WA_PROVIDER en .env para enviarlos)");
  console.log(RESEND_KEY ? "  Correos: ACTIVOS (Resend)\n" : "  Correos: simulados (agrega RESEND_API_KEY en .env para enviarlos)\n");
});
