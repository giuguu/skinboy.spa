/* =====================================================================
   SkinBody Spa — PANEL DE ADMINISTRACIÓN
   - Administradora: ve y gestiona ambas sucursales y todas las agendas.
   - Profesionales: ven sólo su propia agenda y sus citas.
   ===================================================================== */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const STATUS = { confirmed: "Confirmada", pending: "Esperando pago", cancelled: "Cancelada", expired: "Liberada (sin pago)", completed: "Realizada", paid_conflict: "Pagada · sin horario" };
const PAY_METHODS = ["Mercado Pago", "Transferencia", "Efectivo", "Débito / Crédito"];
const SERVICE_TYPES = ["Limpieza", "Tratamiento", "Sesión individual", "Evaluación", "Pack"];

let USER = null;
let TAB = "resumen";
const view = { branch: null, date: todayStr(), availPro: null, availBranch: null, resFilter: { branch: "", status: "active", from: "", to: "", q: "" }, cliQ: "" };

function toast(msg, ms = 3200) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), ms); }
function openModal(html, cls = "") {
  $("#modalBox").className = "modal-box " + cls;
  $("#modalBox").innerHTML = `<button class="modal-close" data-close aria-label="Cerrar">×</button><div class="m-scroll">${html}</div>`;
  $("#modal").hidden = false; document.body.classList.add("no-scroll");
  const f = $("#modalBox input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file])");
  if (f && window.matchMedia("(min-width: 900px)").matches) setTimeout(() => f.focus(), 50);
}
function closeModal() { $("#modal").hidden = true; document.body.classList.remove("no-scroll"); }
document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("#modal").hidden) closeModal(); });
const mHead = (title, sub = "", icon = "") => `<div class="m-head">${icon ? `<span class="m-ico">${ico(icon, 22)}</span>` : ""}<div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ""}</div></div>`;
$("#modal").addEventListener("click", e => { if (e.target.id === "modal" || e.target.closest("[data-close]")) closeModal(); });
const isAdmin = () => USER && USER.role === "admin";
const branchOpts = (sel, list = SB.data.branches) => list.map(b => `<option value="${b.id}" ${b.id === sel ? "selected" : ""}>${esc(b.name)}</option>`).join("");
const chip = st => `<span class="chip ${st}">${STATUS[st] || st}</span>`;

/* ---------- íconos ---------- */
const ICON = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
  calendar: '<rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  receipt: '<path d="M6 2.5h12v19l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14.5c2.4.2 4 1.7 4.5 4.5"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.8-4.4 4.3 1 6.1L12 17l-5.4 2.8 1-6.1-4.4-4.3 6.1-.8z"/>',
  sparkle: '<path d="M12 3c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7z"/><path d="M19 16c.2 1.6.9 2.3 2.5 2.5-1.6.2-2.3.9-2.5 2.5-.2-1.6-.9-2.3-2.5-2.5 1.6-.2 2.3-.9 2.5-2.5z"/>',
  tag: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="2"/><path d="m3 18 5-5 4 4 3-3 6 6"/>',
  team: '<circle cx="12" cy="7.5" r="3.5"/><path d="M5 21c.7-4.2 3.4-6.5 7-6.5s6.3 2.3 7 6.5"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  logout: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4"/><path d="M10 17l5-5-5-5M15 12H4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>',
  money: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9.5v5M18 9.5v5"/>',
  alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  card: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6.5 15h4"/>'
};
const ico = (k, size = 18) => `<svg class="ico" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k] || ""}</svg>`;
const initials = n => String(n || "?").trim().split(/\s+/).slice(0, 2).map(w => w[0]).join("").toUpperCase();
const avatar = (p, cls = "") => p && p.photo ? `<span class="av ${cls}">${imgTag(p.photo, p.name)}</span>` : `<span class="av ${cls}"><b>${initials(p && (p.name || p.clientName))}</b></span>`;

/* =====================================================================
   LOGIN
   ===================================================================== */
function renderLogin() {
  const pros = SB.data.professionals.filter(p => p.active);
  $("#app").innerHTML = `
    <div class="login">
      <div class="login-art">
        ${imgTag(SB.s.heroImage, "SkinBody Spa")}
        <div class="login-art-txt">
          <span class="logo-text light">SkinBody <em>Spa</em></span>
          <p>Tu agenda, tus clientas y tus pagos,<br>en un solo lugar.</p>
        </div>
      </div>
      <div class="login-panel">
        <form class="login-card" id="loginForm">
          <p class="eyebrow">Acceso del equipo</p>
          <h1>Bienvenida</h1>
          <p class="muted">Selecciona tu perfil e ingresa tu PIN.</p>
          <div class="who-pick">${pros.map((p, i) => `
            <label class="who-opt"><input type="radio" name="pro" value="${p.id}" ${i === 0 ? "checked" : ""}>
              ${avatar(p)}<span><strong>${esc(p.name)}</strong><small>${p.role === "admin" ? "Administradora" : esc(p.title || "Profesional")}</small></span></label>`).join("")}
          </div>
          <label class="pin-field">PIN<input name="pin" type="password" inputmode="numeric" required autocomplete="current-password" placeholder="••••"></label>
          <button class="btn btn-primary btn-block" id="loginBtn">Ingresar</button>
          ${SB.mode === "local" ? `<p class="tiny muted center">PIN de prueba: administradora 1234 · profesionales 2222 / 3333</p>` : ""}
          <a href="index.html" class="back-link">← Volver al sitio web</a>
        </form>
      </div>
    </div>`;
  $("#loginForm").onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target), proId = f.get("pro"), pin = f.get("pin");
    if (SB.mode === "remote") {
      const btn = $("#loginBtn"); btn.disabled = true; btn.textContent = "Ingresando…";
      try {
        const r = await SB.api("POST", "api/login", { proId, pin });
        sessionStorage.setItem("sb_token", r.token); sessionStorage.setItem("sb_user", r.user.id);
        return start();
      } catch (err) { btn.disabled = false; btn.textContent = "Ingresar"; return toast(err.message); }
    }
    const p = SB.pro(proId);
    if (!p || String(p.pin) !== pin) return toast("PIN incorrecto");
    sessionStorage.setItem("sb_user", p.id);
    start();
  };
}
async function start() {
  if (SB.mode === "remote") {
    SB.token = sessionStorage.getItem("sb_token");
    if (!SB.token) return renderLogin();
    try { await SB.loadAdmin(); }
    catch (e) { sessionStorage.removeItem("sb_token"); SB.token = null; try { await SB.loadPublic(); } catch (_) {} return renderLogin(); }
  }
  USER = SB.pro(sessionStorage.getItem("sb_user"));
  if (!USER) return renderLogin();
  view.branch = view.branch || USER.branches[0] || SB.data.branches[0].id;
  if (!isAdmin()) TAB = ["agenda", "citas"].includes(TAB) ? TAB : "agenda";
  renderShell();
}

/* =====================================================================
   ESTRUCTURA
   ===================================================================== */
const MENU_ADMIN = [
  ["Principal", [["resumen", "home", "Resumen"], ["agenda", "calendar", "Agenda"], ["disponibilidad", "clock", "Disponibilidad"]]],
  ["Clientas y ventas", [["citas", "receipt", "Reservas y pagos"], ["clientas", "users", "Clientas"], ["resenas", "star", "Reseñas"]]],
  ["Sitio web", [["servicios", "sparkle", "Servicios"], ["promociones", "tag", "Promociones"], ["galeria", "image", "Galería"], ["profesionales", "team", "Profesionales"]]],
  ["Ajustes", [["sucursales", "pin", "Sucursales"], ["notificaciones", "mail", "Correos"], ["config", "gear", "Configuración"]]]
];
const MENU_PRO = [["Mi trabajo", [["agenda", "calendar", "Mi agenda"], ["citas", "receipt", "Mis citas"]]]];
const TITLES = { resumen: "Resumen", agenda: "Agenda", disponibilidad: "Disponibilidad", citas: "Reservas y pagos", clientas: "Clientas", servicios: "Servicios", promociones: "Promociones", galeria: "Galería", profesionales: "Profesionales", resenas: "Reseñas", sucursales: "Sucursales", notificaciones: "Correos", config: "Configuración" };

function menuBadge(k) {
  if (k === "resenas") { const n = SB.data.reviews.filter(r => !r.approved).length; return n ? `<span class="badge-n">${n}</span>` : ""; }
  if (k === "citas" && isAdmin()) { const n = SB.data.bookings.filter(b => b.status === "paid_conflict").length; return n ? `<span class="badge-n warn">${n}</span>` : ""; }
  return "";
}
function renderShell() {
  const menu = isAdmin() ? MENU_ADMIN : MENU_PRO;
  $("#app").innerHTML = `
    <div class="admin">
      <aside class="sidebar" id="sidebar">
        <div class="sb-brand"><span class="logo-text light">SkinBody <em>Spa</em></span><small>Panel de gestión</small></div>
        <div class="sb-user">${avatar(USER)}<div><strong>${esc(USER.name)}</strong><small>${isAdmin() ? "Administradora" : "Profesional"}</small></div></div>
        <nav>${menu.map(([g, items]) => `<p class="sb-group">${g}</p>` + items.map(([k, ic, l]) => `<button data-tab="${k}" class="${k === TAB ? "active" : ""}">${ico(ic)}<span>${l}</span>${menuBadge(k)}</button>`).join("")).join("")}</nav>
        <div class="sb-bottom">
          <a href="index.html" target="_blank">${ico("external", 16)} Ver sitio web</a>
          <button id="logout">${ico("logout", 16)} Cerrar sesión</button>
        </div>
      </aside>
      <div class="sb-backdrop" id="sbBackdrop"></div>
      <main class="admin-main" id="main"></main>
    </div>`;
  $$("#sidebar nav button").forEach(b => b.onclick = () => { TAB = b.dataset.tab; renderShell(); window.scrollTo(0, 0); });
  $("#sbBackdrop").onclick = () => $("#sidebar").classList.remove("open");
  $("#logout").onclick = async () => {
    if (SB.mode === "remote") { try { await SB.api("POST", "api/logout"); } catch (e) {} sessionStorage.removeItem("sb_token"); }
    sessionStorage.removeItem("sb_user"); location.reload();
  };
  renderTab();
}
function renderTab() {
  SB.housekeeping();
  ({ resumen: tResumen, agenda: tAgenda, disponibilidad: tDisponibilidad, citas: tCitas, clientas: tClientas, servicios: tServicios,
     promociones: tPromos, galeria: tGaleria, profesionales: tPros, resenas: tResenas, sucursales: tSucursales, notificaciones: tNotif, config: tConfig }[TAB] || tAgenda)();
}
function pageTop(title, tools = "") {
  const d = new Date();
  return `<header class="ad-head">
    <div class="ad-head-l"><button class="icon-btn admin-menu-toggle" onclick="document.getElementById('sidebar').classList.add('open')">${ico("menu")}</button>
      <div><p class="ad-crumb">${DAYS[d.getDay()]} ${d.getDate()} de ${MONTHS[d.getMonth()].toLowerCase()}</p><h1>${title}</h1></div></div>
    <div class="toolbar">${tools}</div></header>`;
}

/* =====================================================================
   FORMULARIO GENÉRICO (para servicios, promociones, etc.)
   ===================================================================== */
function fieldHTML(f, v) {
  const n = f.name, val = v ?? "";
  const cls = f.full ? "full" : "";
  switch (f.type) {
    case "textarea": return `<label class="${cls || "full"}">${f.label}<textarea name="${n}" rows="${f.rows || 3}">${esc(val)}</textarea></label>`;
    case "lines": return `<label class="full">${f.label}<textarea name="${n}" rows="${f.rows || 4}" placeholder="Una línea por ítem">${esc((val || []).join("\n"))}</textarea></label>`;
    case "select": return `<label class="${cls}">${f.label}<select name="${n}">${f.options.map(o => { const [ov, ol] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(ov)}" ${String(ov) === String(val) ? "selected" : ""}>${esc(ol)}</option>`; }).join("")}</select></label>`;
    case "checks": return `<div class="${cls || "full"}"><label>${f.label}</label><div class="checks">${f.options.map(([ov, ol]) => `<label><input type="checkbox" name="${n}" value="${ov}" ${(val || []).map(String).includes(String(ov)) ? "checked" : ""}> ${esc(ol)}</label>`).join("")}</div></div>`;
    case "checkbox": return `<label class="switch-row ${cls}"><span>${f.label}</span><input type="checkbox" class="switch" name="${n}" ${val ? "checked" : ""}></label>`;
    case "image": return `<div class="full"><label>${f.label}</label><div class="img-edit" data-img="${n}">
        <div class="prev">${imgTag(val, "Imagen")}</div>
        <div class="ctrl"><input name="${n}" value="${esc(String(val).startsWith("data:") ? "" : val)}" placeholder="img/carpeta/archivo.jpg" data-data="${String(val).startsWith("data:") ? "1" : ""}">
        <label class="file-btn">${ico("image", 16)} Subir foto<input type="file" accept="image/*" hidden></label><small class="muted">O escribe la ruta de un archivo de la carpeta /img.</small></div></div></div>`;
    default: return `<label class="${cls}">${f.label}<input name="${n}" type="${f.type || "text"}" value="${esc(val)}" ${f.required ? "required" : ""} ${f.step ? `step="${f.step}"` : ""} ${f.min !== undefined ? `min="${f.min}"` : ""}></label>`;
  }
}
function formModal({ title, fields, values = {}, onSave, onDelete, cls = "wide", intro = "", sub = "", icon = "", saveLabel = "Guardar cambios" }) {
  openModal(`${title ? mHead(title, sub, icon) : ""}${intro}<form class="admin-form" id="gForm">${fields.map(f => fieldHTML(f, values[f.name])).join("")}
    <div class="actions m-foot">${onDelete ? `<button type="button" class="btn btn-ghost-danger btn-sm" id="gDel">Eliminar</button>` : ""}
    <span class="grow"></span><button type="button" class="btn btn-outline btn-sm" data-close>Cancelar</button><button class="btn btn-primary btn-sm">${saveLabel}</button></div></form>`, cls);
  const imgData = {};
  $$("#gForm [data-img]").forEach(box => {
    const name = box.dataset.img, txt = $(`input[name="${name}"]`, box), file = $("input[type=file]", box);
    if (txt.dataset.data) imgData[name] = values[name];
    txt.oninput = () => { delete imgData[name]; $(".prev", box).innerHTML = imgTag(txt.value, "Imagen"); };
    file.onchange = async () => {
      if (!file.files[0]) return;
      imgData[name] = await fileToDataURL(file.files[0]);
      txt.value = ""; $(".prev", box).innerHTML = imgTag(imgData[name], "Imagen");
    };
  });
  $("#gForm").onsubmit = e => {
    e.preventDefault();
    const fd = new FormData(e.target), out = {};
    for (const f of fields) {
      if (f.type === "checks") out[f.name] = fd.getAll(f.name).map(x => f.numeric ? Number(x) : x);
      else if (f.type === "checkbox") out[f.name] = fd.get(f.name) === "on";
      else if (f.type === "lines") out[f.name] = String(fd.get(f.name) || "").split("\n").map(s => s.trim()).filter(Boolean);
      else if (f.type === "number") out[f.name] = fd.get(f.name) === "" ? "" : Number(fd.get(f.name));
      else if (f.type === "image") out[f.name] = imgData[f.name] || fd.get(f.name);
      else out[f.name] = fd.get(f.name);
    }
    if (onSave(out) !== false) { closeModal(); renderTab(); }
  };
  if (onDelete) $("#gDel").onclick = () => { if (confirm("¿Eliminar definitivamente?")) { if (onDelete() === false) return; SB.save(); closeModal(); renderTab(); } };
}

/* estado de las pasarelas (Webpay y Mercado Pago) */
function payStatus(short) {
  if (SB.mode !== "remote") return `<div class="mp-status off"><span class="dot"></span>${short ? "Modo sin servidor (pagos simulados)" : "El sitio está abierto sin servidor: los pagos son simulados. Inicia el servidor (node server.js) para cobrar con Webpay y Mercado Pago."}</div>`;
  const wp = !SB.wpEnabled ? ["off", short ? "Webpay desactivado" : "Webpay desactivado."]
    : SB.wpEnv === "production" ? ["on", short ? "Webpay activo" : "Webpay Plus activo: los abonos se pagan con débito, crédito o prepago y llegan a la cuenta de la empresa."]
    : ["sim", short ? "Webpay en ambiente de pruebas" : "Webpay Plus en AMBIENTE DE PRUEBAS de Transbank: funciona con tarjetas de prueba y no cobra dinero real. Para cobrar, agrega tu código de comercio y llave secreta en .env y pon WEBPAY_ENV=production."];
  const mp = SB.mpEnabled ? [SB.mpLive ? "on" : "sim", SB.mpLive ? (short ? "Mercado Pago activo" : "Mercado Pago conectado: los abonos llegan directo a tu cuenta de Mercado Pago.") : (short ? "Mercado Pago de prueba" : "Mercado Pago con credenciales de PRUEBA (TEST-): no cobra dinero real.")]
    : ["off", short ? "Mercado Pago sin configurar" : "Mercado Pago sin configurar (opcional): agrega MP_ACCESS_TOKEN en .env para ofrecerlo también."];
  const head = SB.live ? `<div class="live-banner on">💰 <b>Cobrando dinero real.</b> Los abonos llegan a la cuenta de la empresa.</div>`
    : `<div class="live-banner test">🧪 <b>Modo de pruebas:</b> todavía no se cobra dinero real.${short ? "" : " Para cobrar, agrega las credenciales de producción en el archivo .env (ver LEEME.md)."}</div>`;
  return head + [wp, mp].map(([c, t]) => `<div class="mp-status ${c}"><span class="dot"></span>${t}</div>`).join("");
}

/* =====================================================================
   RESUMEN
   ===================================================================== */
function tResumen() {
  const t = todayStr(), act = SB.data.bookings.filter(b => ["confirmed", "completed"].includes(b.status));
  const today = act.filter(b => b.date === t).sort((a, b) => a.start.localeCompare(b.start));
  const upcoming = act.filter(b => b.date >= t && b.status === "confirmed").sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  const month = t.slice(0, 7);
  const abonosMes = SB.data.bookings.filter(b => b.date.startsWith(month)).reduce((a, b) => a + b.payments.filter(p => p.type === "Abono").reduce((x, p) => x + p.amount, 0), 0);
  const cobradoMes = SB.data.bookings.filter(b => b.date.startsWith(month)).reduce((a, b) => a + b.paid, 0);
  const saldo = upcoming.reduce((a, b) => a + Math.max(0, b.price - b.paid), 0);
  const pendRev = SB.data.reviews.filter(r => !r.approved).length;
  const conflicts = SB.data.bookings.filter(b => b.status === "paid_conflict");
  const waiting = SB.data.bookings.filter(b => b.status === "pending" && b.holdUntil > Date.now()).length;
  const d = new Date();
  const alerts = [
    conflicts.length ? `<button class="alert-item warn" data-goto="citas">${ico("alert")}<span><strong>${conflicts.length} pago(s) sin horario</strong><small>Pagaron tarde y el horario ya estaba tomado. Reagenda o devuelve el abono.</small></span></button>` : "",
    pendRev ? `<button class="alert-item" data-goto="resenas">${ico("star")}<span><strong>${pendRev} reseña(s) por revisar</strong><small>Apruébalas para que aparezcan en el sitio.</small></span></button>` : "",
    waiting ? `<div class="alert-item info">${ico("clock")}<span><strong>${waiting} horario(s) esperando pago</strong><small>Se liberan solos si la clienta no paga.</small></span></div>` : ""
  ].join("");
  $("#main").innerHTML = pageTop("Resumen") + `
    <section class="welcome">
      ${imgTag(SB.s.heroImage, "")}
      <div class="welcome-txt">
        <p class="eyebrow light">${DAYS[d.getDay()]} ${d.getDate()} de ${MONTHS[d.getMonth()].toLowerCase()}</p>
        <h2>Hola, ${esc(USER.name.split(" ")[0])} ✨</h2>
        <p>${today.length ? `Hoy tienes <strong>${today.length} cita${today.length > 1 ? "s" : ""}</strong> agendada${today.length > 1 ? "s" : ""}.` : "Hoy no hay citas agendadas."} ${upcoming.length ? `En total hay ${upcoming.length} próximas citas.` : ""}</p>
        <div class="welcome-actions">
          <button class="btn btn-light btn-sm" id="qaNew">${ico("plus", 16)} Nueva reserva</button>
          <button class="btn btn-ghost-light btn-sm" id="qaBlock">${ico("lock", 16)} Bloquear horas</button>
          <button class="btn btn-ghost-light btn-sm" data-goto="agenda">${ico("calendar", 16)} Ver agenda</button>
        </div>
      </div>
    </section>
    <div class="stats">
      ${statCard("calendar", "Citas hoy", today.length, "c1")}
      ${statCard("clock", "Próximas citas", upcoming.length, "c2")}
      ${statCard("card", "Abonos del mes", money(abonosMes), "c3")}
      ${statCard("money", "Saldo por cobrar", money(saldo), "c4")}
      ${statCard("users", "Clientas", SB.data.clients.length, "c5")}
    </div>
    <div class="dash-grid">
      <div class="card">
        <div class="card-head"><h3>Citas de hoy</h3><button class="link-btn" data-goto="agenda">Ver agenda →</button></div>
        ${today.length ? `<div class="timeline">${today.map(b => `
          <button class="tl-item" data-bk="${b.id}">
            <span class="tl-time">${b.start}<small>${b.end}</small></span>
            <span class="tl-dot ${b.status}"></span>
            <span class="tl-body"><strong>${esc(b.clientName)}</strong><small>${esc(SB.service(b.serviceId)?.name || "")} · ${esc(SB.pro(b.proId)?.name || "")}</small></span>
            <span class="chip">${esc(SB.branch(b.branchId)?.name)}</span>
          </button>`).join("")}</div>`
        : `<div class="empty">${ico("calendar", 34)}<p>No hay citas para hoy.</p></div>`}
      </div>
      <div class="dash-side">
        <div class="card">
          <h3>Pagos del mes</h3>
          <div class="money-row"><span>Total cobrado</span><strong>${money(cobradoMes)}</strong></div>
          <div class="money-row"><span>Abonos online</span><strong>${money(abonosMes)}</strong></div>
          <div class="money-row"><span>Saldo por cobrar (próximas)</span><strong>${money(saldo)}</strong></div>
          ${payStatus(true)}
        </div>
        <div class="card"><h3>Pendientes</h3>${alerts || `<div class="empty small">${ico("sparkle", 28)}<p>Todo al día 🎉</p></div>`}</div>
      </div>
    </div>
    <div class="card"><div class="card-head"><h3>Próximas citas</h3><button class="link-btn" data-goto="citas">Ver todas →</button></div>${bookingTable(upcoming.slice(0, 12))}</div>`;
  bindBookingTable();
  $$("[data-goto]").forEach(b => b.onclick = () => { TAB = b.dataset.goto; renderShell(); });
  $("#qaNew").onclick = () => newBookingModal({ branchId: view.branch, date: todayStr() });
  $("#qaBlock").onclick = () => blockModal({ branchId: view.branch, date: todayStr() });
}
function statCard(ic, label, value, cls) {
  return `<div class="stat ${cls}"><span class="stat-ico">${ico(ic, 20)}</span><div><small>${label}</small><strong>${value}</strong></div></div>`;
}

function bookingTable(list, cols = { branch: true }) {
  if (!list.length) return `<p class="muted">No hay reservas.</p>`;
  return `<div class="table-wrap"><table class="tbl tbl-cards"><thead><tr><th>Fecha</th><th>Hora</th>${cols.branch ? "<th>Sucursal</th>" : ""}<th>Clienta</th><th>Servicio</th><th>Profesional</th><th>Estado</th><th>Valor</th><th>Abono / pagado</th><th>Saldo</th><th></th></tr></thead><tbody>
  ${list.map(b => `<tr>
    <td data-l="Fecha">${fmtDateShort(b.date)}</td><td data-l="Hora">${b.start}</td>${cols.branch ? `<td data-l="Sucursal">${esc(SB.branch(b.branchId)?.name)}</td>` : ""}
    <td class="td-main"><div class="who-cell">${avatar({ name: b.clientName })}<div><strong>${esc(b.clientName)}</strong><small class="muted">${esc(b.phone)}</small></div></div></td>
    <td data-l="Servicio">${esc(SB.service(b.serviceId)?.name || "—")}</td><td data-l="Profesional">${esc(SB.pro(b.proId)?.name || "—")}</td>
    <td data-l="Estado">${chip(b.status)}</td><td data-l="Valor">${money(b.price)}</td><td data-l="Pagado">${money(b.paid)}</td><td data-l="Saldo"><strong>${money(Math.max(0, b.price - b.paid))}</strong></td>
    <td class="td-act"><button class="icon-btn" data-bk="${b.id}">Ver detalle</button></td></tr>`).join("")}
  </tbody></table></div>`;
}
function bindBookingTable() { $$("[data-bk]").forEach(b => b.onclick = () => bookingDetail(b.dataset.bk)); }

/* =====================================================================
   AGENDA (vista diaria por sucursal)
   ===================================================================== */
function tAgenda() {
  const branches = isAdmin() ? SB.data.branches : SB.data.branches.filter(b => USER.branches.includes(b.id));
  if (!branches.find(b => b.id === view.branch)) view.branch = branches[0].id;
  const br = SB.branch(view.branch), date = view.date;
  const pros = isAdmin() ? SB.prosForBranch(br.id) : [USER];
  const step = Number(SB.s.slotStep || 30), open = t2m(br.open), close = t2m(br.close);
  const rows = (close - open) / step, H = 34;
  const act = SB.activeBookings().filter(b => b.date === date);
  const blocks = SB.data.blocks.filter(k => k.date === date && k.branchId === br.id);

  let grid = `<div class="col-head" style="border-left:0"></div>` + pros.map(p => {
    const wh = SB.proWorkingHours(p.id, br.id, date);
    return `<div class="col-head">${avatar(p, "sm")}<span>${esc(p.name)}</span><small>${wh ? `${m2t(wh.start)} – ${m2t(wh.end)}` : "No disponible en " + esc(br.name)}</small></div>`;
  }).join("");
  for (let r = 0; r < rows; r++) {
    const t = open + r * step;
    grid += `<div class="time">${m2t(t)}</div>`;
    for (const p of pros) {
      const wh = SB.proWorkingHours(p.id, br.id, date);
      const off = !wh || t < wh.start || t >= wh.end;
      let evs = "";
      // citas de esta profesional (en esta y en otra sucursal)
      act.filter(b => b.proId === p.id && t2m(b.start) >= t && t2m(b.start) < t + step).forEach(b => {
        const h = (t2m(b.end) - t2m(b.start)) / step * H - 4, other = b.branchId !== br.id;
        evs += `<div class="ev ${other ? "other" : b.status}" style="height:${h}px" data-bk="${b.id}">
          <strong>${b.start} ${other ? "· En " + esc(SB.branch(b.branchId).name) : esc(b.clientName)}</strong>${other ? "" : esc(SB.service(b.serviceId)?.name || "")}${b.status === "pending" ? " · esperando pago" : ""}</div>`;
      });
      // box ocupado por otra profesional
      if (Number(br.boxes) === 1) act.filter(b => b.branchId === br.id && b.proId !== p.id && t2m(b.start) >= t && t2m(b.start) < t + step).forEach(b => {
        const h = (t2m(b.end) - t2m(b.start)) / step * H - 4;
        evs += `<div class="ev other" style="height:${h}px;opacity:.75" data-bk="${isAdmin() ? b.id : ""}"><strong>Box ocupado</strong>${isAdmin() ? "con " + esc(SB.pro(b.proId)?.name) : ""}</div>`;
      });
      blocks.filter(k => (!k.proId || k.proId === p.id) && t2m(k.start) >= t && t2m(k.start) < t + step).forEach(k => {
        const h = (t2m(k.end) - t2m(k.start)) / step * H - 4;
        evs += `<div class="ev block" style="height:${h}px" data-blk="${k.id}"><strong>🔒 ${k.start}–${k.end}</strong>${esc(k.reason || (k.proId ? "Bloqueado" : "Box bloqueado"))}</div>`;
      });
      grid += `<div class="cell ${off ? "off" : ""}" data-pro="${p.id}" data-t="${m2t(t)}">${evs}</div>`;
    }
  }
  $("#main").innerHTML = pageTop(isAdmin() ? "Agenda" : "Mi agenda", `
      <select id="agBranch">${branchOpts(br.id, branches)}</select>
      <button class="icon-btn" id="agPrev">‹</button><input type="date" id="agDate" value="${date}"><button class="icon-btn" id="agNext">›</button>
      <button class="icon-btn" id="agToday">Hoy</button>
      ${isAdmin() ? `<button class="btn btn-outline btn-sm" id="agBlock">🔒 Bloquear horas</button><button class="btn btn-primary btn-sm" id="agNew">+ Nueva reserva</button>` : ""}`) + `
    <p class="muted"><strong>${fmtDate(date)}</strong> · Sucursal ${esc(br.name)} · ${br.boxes} box${Number(br.boxes) > 1 ? "es" : ""} de atención</p>
    <div class="legend"><span style="--c:#f0e6d8">Confirmada</span><span style="--c:#fff1d6">Esperando pago (bloqueo temporal)</span><span style="--c:#e4e9f3">Realizada</span><span style="--c:#e7e1da">Bloqueo manual</span><span style="--c:#f1f1f1">Box ocupado / cita en otra sucursal</span></div>
    <div class="table-wrap"><div class="agenda" style="grid-template-columns:60px repeat(${pros.length}, minmax(170px,1fr))">${grid}</div></div>
    ${isAdmin() ? `<p class="tiny muted">Haz clic en un espacio libre para agendar o bloquear. Las zonas rayadas son horarios en que la profesional no está disponible en esta sucursal.</p>` : ""}`;
  $("#agBranch").onchange = e => { view.branch = e.target.value; tAgenda(); };
  $("#agDate").onchange = e => { if (e.target.value) { view.date = e.target.value; tAgenda(); } };
  $("#agPrev").onclick = () => { view.date = addDays(view.date, -1); tAgenda(); };
  $("#agNext").onclick = () => { view.date = addDays(view.date, 1); tAgenda(); };
  $("#agToday").onclick = () => { view.date = todayStr(); tAgenda(); };
  $$(".ev[data-bk]").forEach(e => e.onclick = ev => { ev.stopPropagation(); if (e.dataset.bk) bookingDetail(e.dataset.bk); });
  $$(".ev[data-blk]").forEach(e => e.onclick = ev => { ev.stopPropagation(); if (isAdmin()) blockDetail(e.dataset.blk); });
  if (isAdmin()) {
    $("#agNew").onclick = () => newBookingModal({ branchId: br.id, date });
    $("#agBlock").onclick = () => blockModal({ branchId: br.id, date });
    $$(".cell:not(.off)").forEach(c => c.onclick = () => {
      openModal(`${mHead(`${c.dataset.t} hrs`, `${fmtDate(date)} · ${esc(SB.pro(c.dataset.pro).name)} · ${esc(br.name)}`, "clock")}
        <div class="choice-list"><button class="choice" id="cNew">${ico("plus", 20)}<span><strong>Agendar aquí</strong><small>Crear una reserva en este horario</small></span></button>
        <button class="choice" id="cBlk">${ico("lock", 20)}<span><strong>Bloquear desde aquí</strong><small>Reservar el tiempo para otra cosa</small></span></button></div>`, "narrow");
      $("#cNew").onclick = () => newBookingModal({ branchId: br.id, date, proId: c.dataset.pro, start: c.dataset.t });
      $("#cBlk").onclick = () => blockModal({ branchId: br.id, date, proId: c.dataset.pro, start: c.dataset.t });
    });
  }
}

/* ----- detalle de reserva ----- */
function bookingDetail(id) {
  const b = SB.data.bookings.find(x => x.id === id); if (!b) return;
  const sv = SB.service(b.serviceId), pro = SB.pro(b.proId), br = SB.branch(b.branchId);
  const canEdit = isAdmin(), live = ["confirmed", "pending", "paid_conflict"].includes(b.status);
  const saldo = Math.max(0, b.price - b.paid), pct = b.price ? Math.min(100, Math.round(b.paid / b.price * 100)) : 100;
  const wa = String(b.phone || "").replace(/\D/g, "");
  const row = (label, value) => `<div class="bd-row"><span>${label}</span><strong>${value}</strong></div>`;
  openModal(`
    <div class="bd-head">
      ${avatar({ name: b.clientName }, "lg")}
      <div class="bd-title">
        <h2>${esc(b.clientName)}</h2>
        <div class="bd-meta">${chip(b.status)}<span>Código <b>${b.code}</b></span><span>${b.source === "web" ? "Reserva web" : "Creada en el panel"}</span></div>
      </div>
    </div>
    ${b.status === "paid_conflict" ? `<div class="notice">⚠️ Esta clienta pagó el abono después del tiempo límite y su horario ya había sido tomado. <strong>Reagenda su hora</strong> o devuélvele el abono desde Mercado Pago y luego cancela la reserva.</div>` : ""}
    <div class="bd-grid">
      <section class="bd-card">
        <h4>${ico("calendar", 16)} Cita</h4>
        ${row("Servicio", `${esc(sv?.name || "—")}`)}
        ${row("Fecha", fmtDate(b.date))}
        ${row("Horario", `${b.start} – ${b.end} hrs <small>(${sv?.duration || "—"} min)</small>`)}
        ${row("Sucursal", esc(br?.name || "—"))}
        ${row("Profesional", esc(pro?.name || "—"))}
      </section>
      <section class="bd-card">
        <h4>${ico("users", 16)} Clienta</h4>
        ${row("Teléfono", esc(b.phone || "—"))}
        ${row("Correo", `<span class="break">${esc(b.email || "—")}</span>`)}
        <div class="bd-contact">
          ${wa ? `<a class="btn btn-wa btn-sm" href="https://wa.me/${wa}" target="_blank" rel="noopener">WhatsApp</a>` : ""}
          ${b.email ? `<a class="btn btn-outline btn-sm" href="mailto:${esc(b.email)}">Correo</a>` : ""}
          ${canEdit && b.clientId ? `<button class="btn btn-outline btn-sm" id="dCli">Ficha</button>` : ""}
        </div>
      </section>
    </div>
    <section class="bd-pay">
      <div class="bd-pay-top">
        <div><small>Valor del servicio</small><strong>${money(b.price)}</strong></div>
        <div><small>Pagado</small><strong class="ok">${money(b.paid)}</strong></div>
        <div><small>Saldo pendiente</small><strong class="${saldo ? "due" : "ok"}">${money(saldo)}</strong></div>
      </div>
      <div class="progress"><div style="width:${pct}%"></div></div>
      <p class="bd-pct">${saldo ? `${pct}% pagado` : "✓ Pagado completo"}</p>
      ${b.payments.length ? `<ul class="pay-list">${b.payments.map(p => `
        <li><span class="pl-ico">${ico(p.method.startsWith("Mercado") ? "card" : "money", 16)}</span>
          <div><strong>${esc(p.type)} · ${esc(p.method)}</strong><small>${new Date(p.at).toLocaleString("es-CL", { dateStyle: "medium", timeStyle: "short" })}</small></div>
          <b>${money(p.amount)}</b></li>`).join("")}</ul>` : `<p class="muted tiny">Aún no hay pagos registrados.</p>`}
    </section>
    <details class="bd-log"><summary>Historial de la reserva (${(b.log || []).length})</summary>
      <ul>${(b.log || []).map(l => `<li><small>${new Date(l.at).toLocaleString("es-CL", { dateStyle: "short", timeStyle: "short" })}</small>${esc(l.text)}</li>`).join("")}</ul></details>
    <div class="m-foot bd-actions">
      ${canEdit && live ? `<button class="btn btn-ghost-danger btn-sm" id="dCan">Cancelar reserva</button>` : ""}
      <span class="grow"></span>
      ${canEdit && live ? `<button class="btn btn-outline btn-sm" id="dRes">${ico("calendar", 16)} Reagendar</button>` : ""}
      ${canEdit && !["cancelled", "expired"].includes(b.status) && saldo > 0 ? `<button class="btn btn-outline btn-sm" id="dPay">${ico("money", 16)} Registrar pago</button>` : ""}
      ${b.status === "confirmed" ? `<button class="btn btn-ok btn-sm" id="dDone">✓ Marcar realizada</button>` : ""}
    </div>`, "wide");
  const re = () => { closeModal(); renderTab(); };
  $("#dDone") && ($("#dDone").onclick = () => { SB.complete(b.id); toast("Atención marcada como realizada"); re(); });
  $("#dPay") && ($("#dPay").onclick = () => payModal(b));
  $("#dRes") && ($("#dRes").onclick = () => rescheduleModal(b));
  $("#dCan") && ($("#dCan").onclick = () => confirmModal({
    title: "¿Cancelar esta reserva?", text: `${esc(b.clientName)} · ${fmtDate(b.date)} ${b.start} hrs. El horario quedará libre${b.email ? " y se avisará a la clienta por correo" : ""}.`,
    input: "Motivo (opcional)", okLabel: "Sí, cancelar", danger: true,
    onOk: reason => { SB.cancel(b.id, reason); toast("Reserva cancelada. El horario quedó libre."); re(); }, onBack: () => bookingDetail(b.id)
  }));
  $("#dCli") && ($("#dCli").onclick = () => clientFile(b.clientId));
}

/* ----- confirmación amigable (reemplaza confirm/prompt del navegador) ----- */
function confirmModal({ title, text, input, okLabel = "Confirmar", danger, onOk, onBack }) {
  openModal(`<div class="confirm-box"><span class="m-ico ${danger ? "danger" : ""}">${ico(danger ? "alert" : "sparkle", 24)}</span>
    <h3>${title}</h3><p class="muted">${text}</p>
    ${input ? `<label class="cf-input">${input}<input id="cfIn" maxlength="200"></label>` : ""}
    <div class="m-foot"><button class="btn btn-outline btn-sm" id="cfBack">Volver</button><span class="grow"></span><button class="btn ${danger ? "btn-danger" : "btn-primary"} btn-sm" id="cfOk">${okLabel}</button></div></div>`, "narrow");
  $("#cfBack").onclick = () => onBack ? onBack() : closeModal();
  $("#cfOk").onclick = () => onOk(input ? $("#cfIn").value.trim() : true);
}

/* ----- registrar pago ----- */
function payModal(b) {
  const saldo = Math.max(0, b.price - b.paid);
  let method = "Efectivo";
  openModal(`${mHead("Registrar pago", `${esc(b.clientName)} · ${esc(SB.service(b.serviceId)?.name || "")}`, "money")}
    <div class="pm-sum">
      <div><small>Valor</small><strong>${money(b.price)}</strong></div>
      <div><small>Pagado</small><strong>${money(b.paid)}</strong></div>
      <div class="due"><small>Saldo</small><strong>${money(saldo)}</strong></div>
    </div>
    <form id="pmForm" class="pm-form">
      <label class="pm-amount"><span>Monto a registrar</span>
        <div class="money-input"><b>$</b><input name="amount" type="number" inputmode="numeric" min="1" step="1" value="${saldo}" required></div>
      </label>
      <div class="pm-quick">
        <button type="button" class="chip-btn" data-amt="${saldo}">Saldo completo · ${money(saldo)}</button>
        ${saldo > 10000 ? `<button type="button" class="chip-btn" data-amt="${Math.round(saldo / 2)}">Mitad · ${money(Math.round(saldo / 2))}</button>` : ""}
      </div>
      <p class="pm-label">Medio de pago</p>
      <div class="pm-methods">${PAY_METHODS.map(m => `<label class="pm-method"><input type="radio" name="method" value="${m}" ${m === method ? "checked" : ""}><span>${ico(m.startsWith("Mercado") || m.startsWith("Débito") ? "card" : "money", 18)}${m}</span></label>`).join("")}</div>
      <div class="m-foot"><button type="button" class="btn btn-outline btn-sm" id="pmBack">Volver</button><span class="grow"></span><button class="btn btn-primary btn-sm">Registrar pago</button></div>
    </form>`, "narrow");
  $$("[data-amt]").forEach(x => x.onclick = () => { $("#pmForm").amount.value = x.dataset.amt; });
  $("#pmBack").onclick = () => bookingDetail(b.id);
  $("#pmForm").onsubmit = e => {
    e.preventDefault();
    const fd = new FormData(e.target), amt = Math.round(Number(fd.get("amount")));
    if (!(amt > 0)) return toast("Ingresa un monto válido");
    if (amt > saldo && !confirm(`El monto supera el saldo pendiente (${money(saldo)}). ¿Registrar igual?`)) return;
    SB.addPayment(b.id, amt, fd.get("method"));
    toast(`Pago de ${money(amt)} registrado`);
    bookingDetail(b.id); renderTabSoft();
  };
}
function renderTabSoft() { const m = $("#modal").hidden; $("#modal").hidden = true; renderTab(); $("#modal").hidden = m; }

/* ----- selector de horario (con validación box/profesional/sucursal) ----- */
function slotPicker(ctx) {
  // ctx: {branchId, serviceId, proId, date, start, ignoreId}
  const sl = SB.slots(ctx.branchId, ctx.serviceId, ctx.proId, ctx.date, { admin: true, ignoreId: ctx.ignoreId });
  const opts = sl.map(s => `<option ${s.time === ctx.start ? "selected" : ""}>${s.time}</option>`).join("");
  return opts ? `<select name="start">${opts}</select>` : `<select name="start" disabled><option>Sin horarios disponibles</option></select>`;
}
function newBookingModal(ctx) {
  const br = SB.branch(ctx.branchId), svs = SB.servicesForBranch(br.id), pros = SB.prosForBranch(br.id);
  const st = { serviceId: ctx.serviceId || svs[0]?.id, proId: ctx.proId || pros[0]?.id, date: ctx.date, start: ctx.start };
  openModal(`${mHead("Nueva reserva", "Sucursal " + esc(br.name), "plus")}
    <form class="admin-form" id="nbForm">
      <label class="full">Servicio<select name="serviceId">${svs.map(s => `<option value="${s.id}" ${s.id === st.serviceId ? "selected" : ""}>${esc(s.name)} · ${s.duration} min · ${money(s.price)}</option>`).join("")}</select></label>
      <label>Profesional<select name="proId">${pros.map(p => `<option value="${p.id}" ${p.id === st.proId ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select></label>
      <label>Fecha<input type="date" name="date" value="${st.date}"></label>
      <label>Hora disponible<span id="nbSlot"></span></label>
      <label>Abono<select name="deposit"><option value="">Sin abono pagado</option>${PAY_METHODS.map(m => `<option>${m}</option>`).join("")}</select></label>
      <label class="full">Clienta existente (opcional)<input list="cliList" id="nbCli" placeholder="Escribe para buscar…"><datalist id="cliList">${SB.data.clients.map(c => `<option value="${esc(c.name)} · ${esc(c.phone)}" data-id="${c.id}">`).join("")}</datalist></label>
      <label>Nombre<input name="name" required></label>
      <label>Teléfono<input name="phone" required></label>
      <label class="full">Correo (para confirmación y recordatorio)<input name="email" type="email"></label>
      <div class="actions m-foot"><span class="grow"></span><button type="button" class="btn btn-outline btn-sm" data-close>Cancelar</button><button class="btn btn-primary btn-sm">Agendar</button></div>
    </form>`, "wide");
  const f = $("#nbForm");
  const refresh = () => { st.serviceId = f.serviceId.value; st.proId = f.proId.value; st.date = f.date.value; $("#nbSlot").innerHTML = slotPicker({ branchId: br.id, ...st }); };
  ["serviceId", "proId", "date"].forEach(n => f[n].onchange = refresh);
  refresh();
  $("#nbCli").oninput = e => {
    const c = SB.data.clients.find(c => `${c.name} · ${c.phone}` === e.target.value);
    if (c) { f.name.value = c.name; f.phone.value = c.phone; f.email.value = c.email || ""; }
  };
  f.onsubmit = e => {
    e.preventDefault();
    if (!f.start || f.start.disabled) return toast("No hay horario disponible para esa combinación");
    const r = SB.adminCreate({ branchId: br.id, serviceId: f.serviceId.value, proId: f.proId.value, date: f.date.value, start: f.start.value, name: f.name.value, phone: f.phone.value, email: f.email.value, depositPaid: f.deposit.value });
    if (r.error) return toast("No se pudo agendar: " + r.error, 5000);
    toast("Reserva creada"); view.date = f.date.value; closeModal(); renderTab();
  };
}
function rescheduleModal(b) {
  const br = SB.branch(b.branchId), pros = SB.prosForBranch(br.id);
  openModal(`${mHead("Reagendar", `${esc(b.clientName)} · ${esc(SB.service(b.serviceId).name)} · ${esc(br.name)}`, "calendar")}
    <form class="admin-form" id="rsForm">
      <label>Profesional<select name="proId">${pros.map(p => `<option value="${p.id}" ${p.id === b.proId ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select></label>
      <label>Fecha<input type="date" name="date" value="${b.date}"></label>
      <label class="full">Nueva hora<span id="rsSlot"></span></label>
      <div class="actions m-foot"><span class="grow"></span><button type="button" class="btn btn-outline btn-sm" id="rsBack">Volver</button><button class="btn btn-primary btn-sm">Reagendar</button></div>
    </form>`, "wide");
  const f = $("#rsForm");
  const refresh = () => $("#rsSlot").innerHTML = slotPicker({ branchId: br.id, serviceId: b.serviceId, proId: f.proId.value, date: f.date.value, start: b.start, ignoreId: b.id });
  f.proId.onchange = f.date.onchange = refresh; refresh();
  $("#rsBack").onclick = () => bookingDetail(b.id);
  f.onsubmit = e => {
    e.preventDefault();
    if (!f.start || f.start.disabled) return toast("No hay horario disponible");
    const r = SB.reschedule(b.id, { date: f.date.value, start: f.start.value, proId: f.proId.value });
    if (r.error) return toast(r.error);
    toast("Reserva reagendada y notificada"); view.date = f.date.value; closeModal(); renderTab();
  };
}

/* ----- bloqueo manual de horas ----- */
function blockModal(ctx) {
  const br = SB.branch(ctx.branchId), pros = SB.prosForBranch(br.id);
  const start = ctx.start || br.open;
  formModal({
    title: "Bloquear horario · " + esc(br.name),
    intro: `<p class="muted tiny">Bloquear el box impide reservas de todas las profesionales en esta sucursal. Bloquear a una profesional sólo afecta su agenda en esta sucursal.</p>`,
    fields: [
      { name: "target", label: "¿Qué bloquear?", type: "select", options: [["", "Todo el box / sucursal"], ...pros.map(p => [p.id, "Sólo " + p.name])], full: true },
      { name: "from", label: "Desde el día", type: "date" }, { name: "to", label: "Hasta el día", type: "date" },
      { name: "start", label: "Hora inicio", type: "time", step: 300 }, { name: "end", label: "Hora término", type: "time", step: 300 },
      { name: "allDay", label: "Día completo", type: "checkbox" },
      { name: "reason", label: "Motivo (opcional)", full: true }
    ],
    values: { target: ctx.proId || "", from: ctx.date, to: ctx.date, start, end: m2t(Math.min(t2m(start) + 60, t2m(br.close))), allDay: false },
    onSave: v => {
      if (!v.from || !v.to || v.to < v.from) return toast("Revisa las fechas"), false;
      const s = v.allDay ? br.open : v.start, e = v.allDay ? br.close : v.end;
      if (!s || !e || e <= s) return toast("Revisa las horas"), false;
      let d = v.from, n = 0;
      while (d <= v.to && n < 370) { SB.data.blocks.push({ id: SB.uid("blk"), branchId: br.id, proId: v.target || null, date: d, start: s, end: e, reason: v.reason }); d = addDays(d, 1); n++; }
      SB.save(); toast(`Bloqueo creado (${n} día${n > 1 ? "s" : ""})`);
    }
  });
}
function blockDetail(id) {
  const k = SB.data.blocks.find(x => x.id === id);
  openModal(`${mHead("Horario bloqueado", `${fmtDate(k.date)} · ${k.start} – ${k.end} hrs`, "lock")}
    <div class="bd-card">${[["Afecta a", k.proId ? esc(SB.pro(k.proId).name) : "Todo el box"], ["Sucursal", esc(SB.branch(k.branchId).name)], ["Motivo", esc(k.reason || "—")]].map(([a, v]) => `<div class="bd-row"><span>${a}</span><strong>${v}</strong></div>`).join("")}</div>
    <div class="m-foot"><span class="grow"></span><button class="btn btn-outline btn-sm" data-close>Cerrar</button><button class="btn btn-danger btn-sm" id="unblk">Desbloquear</button></div>`, "narrow");
  $("#unblk").onclick = () => { SB.data.blocks = SB.data.blocks.filter(x => x.id !== id); SB.save(); closeModal(); renderTab(); toast("Horario desbloqueado"); };
}

/* =====================================================================
   DISPONIBILIDAD (independiente por profesional y sucursal)
   ===================================================================== */
const BR_COLORS = ["#a0603c", "#5f8a6a", "#5a6f9a", "#9a5a8a"];
const brColor = id => BR_COLORS[Math.max(0, SB.data.branches.findIndex(b => b.id === id)) % BR_COLORS.length];
const brShort = b => b.name.length > 10 ? b.name.split(" ").map(w => w[0]).join("").toUpperCase() : b.name;
function wdList(arr) {
  const order = [1, 2, 3, 4, 5, 6, 0], sel = order.filter(d => arr.includes(d));
  if (!sel.length) return "ningún día";
  // detecta rangos seguidos: "lunes a sábado"
  const idx = sel.map(d => order.indexOf(d));
  if (sel.length > 2 && idx[idx.length - 1] - idx[0] === sel.length - 1) return `${DAYS[sel[0]].toLowerCase()} a ${DAYS[sel[sel.length - 1]].toLowerCase()}`;
  return sel.map(d => DAYS[d].toLowerCase()).join(", ").replace(/, ([^,]*)$/, " y $1");
}
function ruleText(av) {
  const when = av.mode === "always" ? "todo el mes" : av.mode === "monthDays" ? `del día <b>${av.fromDay}</b> al <b>${av.toDay}</b> de cada mes` : null;
  if (!when) return "No atiende aquí, salvo en las fechas que habilites.";
  return `Atiende ${when}, de <b>${wdList(av.weekdays)}</b>, de <b>${av.start}</b> a <b>${av.end}</b> hrs.`;
}
function tDisponibilidad() {
  const pros = SB.data.professionals.filter(p => p.active);
  view.availPro = view.availPro && SB.pro(view.availPro) ? view.availPro : pros[0].id;
  const pro = SB.pro(view.availPro);
  view.availBranch = pro.branches.includes(view.availBranch) ? view.availBranch : pro.branches[0];
  view.availMonth = view.availMonth || 0;
  const br = SB.branch(view.availBranch), av = SB.avail(pro.id, br.id);
  const myBranches = pro.branches.map(id => SB.branch(id)).filter(Boolean);

  $("#main").innerHTML = pageTop("Disponibilidad") + `
    <p class="lead-help">Define <strong>qué días y en qué horario atiende cada profesional en cada sucursal</strong>. Las clientas sólo pueden reservar en los días marcados con color.</p>

    <div class="av-step"><span class="n">1</span><h3>Elige a la profesional</h3></div>
    <div class="pro-pick">${pros.map(p => `<button class="pro-chip ${p.id === pro.id ? "on" : ""}" data-pp="${p.id}">${avatar(p)}<span><strong>${esc(p.name)}</strong><small>${p.branches.map(id => esc(SB.branch(id)?.name || "")).join(" · ")}</small></span></button>`).join("")}</div>

    <div class="card av-overview">
      <div class="card-head"><h3>Calendario de ${esc(pro.name.split(" ")[0])}</h3>
        <div class="month-nav"><button class="icon-btn" id="mPrev" ${view.availMonth <= 0 ? "disabled" : ""}>‹</button><strong id="mLbl"></strong><button class="icon-btn" id="mNext">›</button></div></div>
      <div class="av-legend">${myBranches.map(b => `<span><i style="background:${brColor(b.id)}"></i>Atiende en ${esc(b.name)}</span>`).join("")}<span><i class="off"></i>No atiende</span><span><i class="closed"></i>Sucursal cerrada</span></div>
      <div id="bigCal"></div>
      <p class="tiny muted av-tip">💡 Toca un día para bloquearlo o habilitarlo rápidamente.</p>
    </div>

    <div class="av-step"><span class="n">2</span><h3>Horario habitual por sucursal</h3></div>
    <div class="br-tabs">${myBranches.map(b => `<button class="br-tab ${b.id === br.id ? "on" : ""}" data-bt="${b.id}" style="--bc:${brColor(b.id)}"><i></i>${esc(b.name)}<small>${ruleText(SB.avail(pro.id, b.id)).replace(/<[^>]+>/g, "")}</small></button>`).join("")}</div>
    <div class="card av-rule" style="--bc:${brColor(br.id)}">
      <div class="rule-summary"><span class="dot"></span><p>${ruleText(av)}</p></div>
      <form id="avForm">
        <p class="f-lbl">¿Qué días del mes atiende en ${esc(br.name)}?</p>
        <div class="mode-pick">
          ${[["always", "Todo el mes", "Todas las semanas"], ["monthDays", "Sólo algunos días", "Ej: del 1 al 10 de cada mes"], ["never", "No atiende", "Sólo fechas que habilites"]].map(([v, t, d]) => `
          <label class="mode-opt"><input type="radio" name="mode" value="${v}" ${av.mode === v ? "checked" : ""}><span><strong>${t}</strong><small>${d}</small></span></label>`).join("")}
        </div>
        <div class="md-range" id="mdBox">Del día <input type="number" name="fromDay" min="1" max="31" value="${av.fromDay}"> al día <input type="number" name="toDay" min="1" max="31" value="${av.toDay}"> de cada mes</div>
        <div id="wkBox">
        <p class="f-lbl">Días de la semana</p>
        <div class="wd-pick">${[1, 2, 3, 4, 5, 6, 0].map(d => `<label class="${br.weekdays.includes(d) ? "" : "closed"}" title="${br.weekdays.includes(d) ? "" : "La sucursal no abre este día"}"><input type="checkbox" name="wd" value="${d}" ${av.weekdays.includes(d) ? "checked" : ""}><span>${DAYS[d].slice(0, 3)}</span></label>`).join("")}</div>
        <p class="f-lbl">Horario</p>
        <div class="hr-pick"><input type="time" name="start" value="${av.start}" step="900"><span>a</span><input type="time" name="end" value="${av.end}" step="900"><small class="muted">La sucursal abre de ${br.open} a ${br.close}</small></div>
        </div>
        <div class="rule-actions"><button class="btn btn-primary btn-sm">Guardar horario de ${esc(br.name)}</button></div>
      </form>
    </div>

    <div class="av-step"><span class="n">3</span><h3>Excepciones: vacaciones, días libres o días extra</h3></div>
    <div class="card">
      <p class="muted tiny" style="margin-top:0">Tienen prioridad sobre el horario habitual. Por ejemplo: bloquea del 1 al 7 de enero en Santiago y habilita esas fechas en La Serena.</p>
      <form id="exForm" class="ex-form">
        <div class="seg"><label><input type="radio" name="type" value="block" checked><span>🔒 Bloquear</span></label><label><input type="radio" name="type" value="open"><span>✅ Habilitar</span></label></div>
        <select name="branch">${myBranches.map(b => `<option value="${b.id}" ${b.id === br.id ? "selected" : ""}>en ${esc(b.name)}</option>`).join("")}</select>
        <label>Desde<input type="date" name="from" required></label>
        <label>Hasta<input type="date" name="to"></label>
        <input name="note" placeholder="Motivo (ej: vacaciones)">
        <button class="btn btn-primary btn-sm">Agregar</button>
      </form>
      <div class="ex-list">${myBranches.flatMap(b => SB.avail(pro.id, b.id).exceptions.map(x => ({ x, b }))).sort((a, c) => a.x.from < c.x.from ? -1 : 1).map(({ x, b }) => `
        <div class="ex-item ${x.type}">
          <span class="ex-ico">${x.type === "open" ? "✅" : "🔒"}</span>
          <div><strong>${x.type === "open" ? "Habilitado" : "Bloqueado"} en ${esc(b.name)}</strong>
            <small>${x.from === x.to ? fmtDate(x.from) : `${fmtDateShort(x.from)} al ${fmtDateShort(x.to)}`}${x.note ? " · " + esc(x.note) : ""}</small></div>
          <button class="icon-btn danger" data-delex="${x.id}" data-exbr="${b.id}">Quitar</button>
        </div>`).join("") || `<div class="empty small"><p>No hay excepciones. ${esc(pro.name.split(" ")[0])} sigue su horario habitual.</p></div>`}</div>
    </div>`;

  // calendario grande
  const drawCal = () => {
    const n = new Date(), d0 = new Date(n.getFullYear(), n.getMonth() + view.availMonth, 1), y = d0.getFullYear(), m = d0.getMonth();
    $("#mLbl").textContent = `${MONTHS[m]} ${y}`;
    const days = new Date(y, m + 1, 0).getDate(), off = (d0.getDay() + 6) % 7, today = todayStr();
    let g = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map(x => `<div class="bc-h">${x}</div>`).join("") + `<div class="bc-e"></div>`.repeat(off);
    for (let d = 1; d <= days; d++) {
      const ds = toDateStr(new Date(y, m, d)), wd = new Date(y, m, d).getDay();
      const open = myBranches.filter(b => b.weekdays.includes(wd));
      const work = myBranches.map(b => ({ b, h: SB.proWorkingHours(pro.id, b.id, ds) })).filter(x => x.h);
      const cls = !open.length ? "closed" : work.length ? "on" : "off";
      g += `<button class="bc-d ${cls} ${ds < today ? "past" : ""} ${ds === today ? "today" : ""}" data-day="${ds}" ${!open.length ? "disabled" : ""}>
        <span class="num">${d}</span>
        ${work.map(x => `<span class="tag" style="--bc:${brColor(x.b.id)}"><b>${esc(brShort(x.b))}</b><em>${m2t(x.h.start)}–${m2t(x.h.end)}</em></span>`).join("")}
        ${cls === "off" ? `<span class="tag none">Libre</span>` : ""}
      </button>`;
    }
    $("#bigCal").innerHTML = `<div class="bigcal">${g}</div>`;
    $$("#bigCal [data-day]").forEach(c => c.onclick = () => dayAvailModal(pro, c.dataset.day, myBranches));
  };
  drawCal();
  $("#mPrev").onclick = () => { view.availMonth = Math.max(0, view.availMonth - 1); tDisponibilidad(); };
  $("#mNext").onclick = () => { view.availMonth++; tDisponibilidad(); };
  $$("[data-pp]").forEach(b => b.onclick = () => { view.availPro = b.dataset.pp; tDisponibilidad(); });
  $$("[data-bt]").forEach(b => b.onclick = () => { view.availBranch = b.dataset.bt; tDisponibilidad(); });

  const f = $("#avForm");
  const md = () => { const v = f.querySelector("[name=mode]:checked").value; $("#mdBox").style.display = v === "monthDays" ? "flex" : "none"; $("#wkBox").style.display = v === "never" ? "none" : ""; };
  $$("[name=mode]", f).forEach(r => r.onchange = md); md();
  f.onsubmit = e => {
    e.preventDefault();
    const fd = new FormData(f), mode = fd.get("mode");
    const v = { mode, fromDay: Number(fd.get("fromDay")), toDay: Number(fd.get("toDay")), start: fd.get("start"), end: fd.get("end"), weekdays: fd.getAll("wd").map(Number) };
    if (mode === "monthDays" && !(v.fromDay >= 1 && v.toDay <= 31 && v.fromDay <= v.toDay)) return toast("Revisa los días del mes (ej: del 1 al 10)");
    if (mode !== "never" && !v.weekdays.length) return toast("Marca al menos un día de la semana");
    if (mode !== "never" && (!v.start || !v.end || v.end <= v.start)) return toast("La hora de término debe ser posterior a la de inicio");
    Object.assign(av, v);
    SB.save(); toast(`Horario de ${br.name} guardado`); tDisponibilidad();
  };
  $("#exForm").onsubmit = e => {
    e.preventDefault();
    const fd = new FormData(e.target), from = fd.get("from"), to = fd.get("to") || from;
    if (to < from) return toast("La fecha final debe ser igual o posterior a la inicial");
    SB.avail(pro.id, fd.get("branch")).exceptions.push({ id: SB.uid("ex"), type: fd.get("type"), from, to, note: fd.get("note") });
    SB.save(); toast("Excepción agregada"); tDisponibilidad();
  };
  $$("[data-delex]").forEach(b => b.onclick = () => { const a = SB.avail(pro.id, b.dataset.exbr); a.exceptions = a.exceptions.filter(x => x.id !== b.dataset.delex); SB.save(); toast("Excepción quitada"); tDisponibilidad(); });
}

/* al tocar un día del calendario */
function dayAvailModal(pro, ds, branches) {
  const wd = parseDate(ds).getDay();
  const rows = branches.filter(b => b.weekdays.includes(wd)).map(b => {
    const h = SB.proWorkingHours(pro.id, b.id, ds);
    const n = SB.activeBookings().filter(x => x.proId === pro.id && x.branchId === b.id && x.date === ds).length;
    return `<div class="day-row" style="--bc:${brColor(b.id)}">
      <div><strong><i></i>${esc(b.name)}</strong><small>${h ? `Atiende de ${m2t(h.start)} a ${m2t(h.end)}` : "No atiende este día"}${n ? ` · ${n} cita${n > 1 ? "s" : ""} agendada${n > 1 ? "s" : ""}` : ""}</small></div>
      ${h ? `<button class="btn btn-outline btn-sm" data-act="block" data-b="${b.id}">🔒 Bloquear</button>` : `<button class="btn btn-primary btn-sm" data-act="open" data-b="${b.id}">✅ Habilitar</button>`}
    </div>`;
  }).join("");
  openModal(`${mHead(fmtDate(ds), esc(pro.name), "calendar")}
    <div class="day-rows">${rows}</div>
    <p class="tiny muted">Bloquear no cancela citas ya agendadas; sólo impide nuevas reservas. Si habilitas a la misma profesional en dos sucursales el mismo día, el sistema igual evita que tenga dos citas a la misma hora.</p>
    <div class="m-foot"><span class="grow"></span><button class="btn btn-outline btn-sm" data-close>Cerrar</button></div>`, "narrow");
  $$("[data-act]").forEach(btn => btn.onclick = () => {
    SB.avail(pro.id, btn.dataset.b).exceptions.push({ id: SB.uid("ex"), type: btn.dataset.act, from: ds, to: ds, note: "" });
    SB.save(); closeModal(); toast(btn.dataset.act === "open" ? "Día habilitado" : "Día bloqueado"); tDisponibilidad();
  });
}

/* =====================================================================
   RESERVAS Y PAGOS
   ===================================================================== */
function tCitas() {
  const F = view.resFilter;
  let list = SB.data.bookings.slice();
  if (!isAdmin()) list = list.filter(b => b.proId === USER.id);
  if (F.branch) list = list.filter(b => b.branchId === F.branch);
  if (F.status === "active") list = list.filter(b => (["confirmed", "pending"].includes(b.status) && b.date >= todayStr()) || b.status === "paid_conflict");
  else if (F.status) list = list.filter(b => b.status === F.status);
  if (F.from) list = list.filter(b => b.date >= F.from);
  if (F.to) list = list.filter(b => b.date <= F.to);
  if (F.q) { const q = F.q.toLowerCase(); list = list.filter(b => (b.clientName + b.phone + b.email + b.code).toLowerCase().includes(q)); }
  list.sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  if (F.status !== "active") list.reverse();
  const tot = list.filter(b => !["cancelled", "expired"].includes(b.status));
  $("#main").innerHTML = pageTop(isAdmin() ? "Reservas y pagos" : "Mis citas", `
    ${isAdmin() ? `<select id="fBr"><option value="">Ambas sucursales</option>${branchOpts(F.branch)}</select>` : ""}
    <select id="fSt"><option value="active">Próximas</option><option value="">Todas</option>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${F.status === k ? "selected" : ""}>${v}</option>`).join("")}</select>
    <input type="date" id="fFrom" value="${F.from}" title="Desde"><input type="date" id="fTo" value="${F.to}" title="Hasta">
    <input id="fQ" placeholder="Buscar clienta / código" value="${esc(F.q)}">`) + `
    <div class="stats">
      <div class="stat"><small>Reservas</small><strong>${tot.length}</strong></div>
      <div class="stat"><small>Total servicios</small><strong>${money(tot.reduce((a, b) => a + b.price, 0))}</strong></div>
      <div class="stat"><small>Abonos / pagado</small><strong>${money(tot.reduce((a, b) => a + b.paid, 0))}</strong></div>
      <div class="stat"><small>Saldo pendiente</small><strong>${money(tot.reduce((a, b) => a + Math.max(0, b.price - b.paid), 0))}</strong></div>
    </div>
    <div class="card">${bookingTable(list)}</div>`;
  if (F.status === "") $("#fSt").value = "";
  $("#fBr") && ($("#fBr").onchange = e => { F.branch = e.target.value; tCitas(); });
  $("#fSt").onchange = e => { F.status = e.target.value; tCitas(); };
  $("#fFrom").onchange = e => { F.from = e.target.value; tCitas(); };
  $("#fTo").onchange = e => { F.to = e.target.value; tCitas(); };
  $("#fQ").onchange = e => { F.q = e.target.value; tCitas(); };
  bindBookingTable();
}

/* =====================================================================
   CLIENTAS + FICHA INDIVIDUAL
   ===================================================================== */
function tClientas() {
  const q = view.cliQ.toLowerCase();
  const list = SB.data.clients.filter(c => !q || (c.name + c.phone + c.email).toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name));
  $("#main").innerHTML = pageTop("Clientas", `
    <input id="cQ" placeholder="Buscar nombre, teléfono o correo" value="${esc(view.cliQ)}">
    <button class="btn btn-outline btn-sm" id="cImp">⬆ Importar Excel (CSV)</button>
    <button class="btn btn-outline btn-sm" id="cExp">⬇ Exportar</button>
    <button class="btn btn-primary btn-sm" id="cNew">+ Nueva clienta</button>`) + `
    <div class="card"><div class="table-wrap"><table class="tbl tbl-cards"><thead><tr><th>Nombre</th><th>Teléfono</th><th>Correo</th><th>Ingreso</th><th>Atenciones</th><th>Packs activos</th><th>Saldo pendiente</th><th></th></tr></thead><tbody>
    ${list.map(c => {
      const bks = SB.clientBookings(c.id).filter(b => !["cancelled", "expired"].includes(b.status));
      const saldo = bks.reduce((a, b) => a + Math.max(0, b.price - b.paid), 0);
      return `<tr><td class="td-main"><div class="who-cell">${avatar(c)}<div><strong>${esc(c.name)}</strong><small class="muted">${esc(c.email || "")}</small></div></div></td><td data-l="Teléfono">${esc(c.phone)}</td><td data-l="Correo">${esc(c.email)}</td><td data-l="Ingreso">${c.createdAt ? fmtDateShort(c.createdAt) : "—"}</td>
        <td data-l="Atenciones">${bks.length}</td><td data-l="Packs activos">${c.packs.filter(p => p.done < p.total).length}</td><td data-l="Saldo">${saldo ? `<strong>${money(saldo)}</strong>` : "—"}</td>
        <td class="td-act"><button class="icon-btn" data-cli="${c.id}">Ver ficha</button></td></tr>`;
    }).join("") || `<tr><td colspan="8" class="muted">Aún no hay clientas. Se registran automáticamente al reservar, o puedes importarlas desde Excel.</td></tr>`}
    </tbody></table></div></div>`;
  $("#cQ").oninput = e => { view.cliQ = e.target.value; clearTimeout(window._cq); window._cq = setTimeout(() => { tClientas(); $("#cQ").focus(); $("#cQ").setSelectionRange(99, 99); }, 300); };
  $$("[data-cli]").forEach(b => b.onclick = () => clientFile(b.dataset.cli));
  $("#cNew").onclick = () => formModal({
    title: "Nueva clienta", fields: [{ name: "name", label: "Nombre", required: true }, { name: "phone", label: "Teléfono" }, { name: "email", label: "Correo", type: "email", full: true }],
    onSave: v => { if (!v.name) return false; const c = SB.upsertClient(v); SB.save(); setTimeout(() => clientFile(c.id), 50); }
  });
  $("#cExp").onclick = exportClients;
  $("#cImp").onclick = importClientsModal;
}
function clientFile(id) {
  const c = SB.client(id); if (!c) return;
  const bks = SB.clientBookings(c.id);
  const valid = bks.filter(b => !["cancelled", "expired"].includes(b.status));
  const totalPaid = valid.reduce((a, b) => a + b.paid, 0), totalVal = valid.reduce((a, b) => a + b.price, 0);
  const packSvcs = SB.data.services.filter(s => Number(s.sessions) > 1);
  openModal(`
    <div class="bd-head">${avatar(c, "lg")}<div class="bd-title"><h2>${esc(c.name)}</h2><div class="bd-meta"><span>${esc(c.phone || "")}</span><span>${esc(c.email || "")}</span><span>Desde ${c.createdAt ? fmtDateShort(c.createdAt) : "—"}</span></div></div></div>
    <div class="subtabs" id="cfTabs"><button data-t="datos" class="active">Datos</button><button data-t="hist">Historial (${bks.length})</button><button data-t="packs">Packs (${c.packs.length})</button><button data-t="notas">Apuntes (${c.notes.length})</button></div>
    <div data-p="datos">
      <form class="admin-form" id="cfForm">
        <label>Nombre<input name="name" value="${esc(c.name)}" required></label>
        <label>Teléfono<input name="phone" value="${esc(c.phone)}"></label>
        <label>Correo<input name="email" type="email" value="${esc(c.email)}"></label>
        <label>Fecha de ingreso al sistema<input name="createdAt" type="date" value="${c.createdAt || ""}"></label>
        <label class="full">Otros datos (fecha de nacimiento, dirección, alergias, etc.)<textarea name="extra" rows="2">${esc(c.extra || "")}</textarea></label>
        <div class="actions"><button type="button" class="btn btn-danger btn-sm" id="cfDel" style="margin-right:auto">Eliminar clienta</button><button class="btn btn-primary btn-sm">Guardar datos</button></div>
      </form>
      <div class="stats" style="margin-top:1rem">
        <div class="stat"><small>Atenciones</small><strong>${valid.length}</strong></div>
        <div class="stat"><small>Total servicios</small><strong>${money(totalVal)}</strong></div>
        <div class="stat"><small>Total pagado</small><strong>${money(totalPaid)}</strong></div>
        <div class="stat"><small>Saldo</small><strong>${money(Math.max(0, totalVal - totalPaid))}</strong></div>
      </div>
    </div>
    <div data-p="hist" hidden>${bookingTable(bks)}</div>
    <div data-p="packs" hidden>
      ${c.packs.map(p => `<div class="pack"><div class="pack-head"><strong>${esc(p.name)}</strong><span class="muted tiny">Contratado ${fmtDateShort(p.createdAt)} · ${esc(SB.branch(p.branchId)?.name || "")} · ${money(p.price)}</span></div>
        <div class="progress"><div style="width:${p.done / p.total * 100}%"></div></div>
        <div class="pack-head" style="margin-top:.5rem"><span><strong>${p.done}</strong> realizadas · <strong>${p.total - p.done}</strong> pendientes de ${p.total}</span>
        <span><button class="icon-btn" data-pk="${p.id}" data-d="-1">−1</button> <button class="icon-btn" data-pk="${p.id}" data-d="1">+1 sesión realizada</button> <button class="icon-btn danger" data-pkdel="${p.id}">Quitar</button></span></div></div>`).join("") || `<p class="muted">Sin packs contratados.</p>`}
      <form class="toolbar" id="pkForm" style="margin-top:1rem"><select name="svc">${packSvcs.map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join("")}<option value="custom">Otro (personalizado)</option></select>
        <input name="sessions" type="number" min="1" placeholder="N° sesiones" style="width:120px"><input name="price" type="number" min="0" placeholder="Valor" style="width:120px">
        <select name="branch">${branchOpts("")}</select><button class="btn btn-outline btn-sm">+ Agregar pack</button></form>
    </div>
    <div data-p="notas" hidden>
      <form id="ntForm" style="display:grid;gap:.6rem;margin-bottom:1rem"><textarea name="text" rows="3" placeholder="Apunte, observación o recomendación de la atención…" required></textarea>
        <div><button class="btn btn-primary btn-sm">Guardar apunte</button></div></form>
      ${c.notes.slice().reverse().map(n => `<div class="note"><small>${fmtDateShort(n.date)} · ${esc(n.by)}</small><div>${esc(n.text).replace(/\n/g, "<br>")}</div><button class="link-btn" data-ntdel="${n.id}">eliminar</button></div>`).join("") || `<p class="muted">Sin apuntes.</p>`}
    </div>`, "xwide");
  const reopen = (tab) => { SB.save(); clientFile(id); if (tab) $(`#cfTabs [data-t="${tab}"]`).click(); };
  $$("#cfTabs button").forEach(b => b.onclick = () => { $$("#cfTabs button").forEach(x => x.classList.toggle("active", x === b)); $$("[data-p]", $("#modalBox")).forEach(p => p.hidden = p.dataset.p !== b.dataset.t); });
  $("#cfForm").onsubmit = e => { e.preventDefault(); const fd = new FormData(e.target); Object.assign(c, { name: fd.get("name"), phone: fd.get("phone"), email: fd.get("email").toLowerCase(), createdAt: fd.get("createdAt"), extra: fd.get("extra") }); SB.save(); toast("Datos guardados"); };
  $("#cfDel").onclick = () => { if (!confirm("¿Eliminar la ficha de esta clienta? Sus reservas se conservan.")) return; SB.data.clients = SB.data.clients.filter(x => x.id !== id); SB.save(); closeModal(); renderTab(); };
  $$("[data-pk]").forEach(b => b.onclick = () => { const p = c.packs.find(x => x.id === b.dataset.pk); p.done = Math.min(p.total, Math.max(0, p.done + Number(b.dataset.d))); reopen("packs"); });
  $$("[data-pkdel]").forEach(b => b.onclick = () => { if (confirm("¿Quitar este pack?")) { c.packs = c.packs.filter(x => x.id !== b.dataset.pkdel); reopen("packs"); } });
  $("#pkForm").onsubmit = e => {
    e.preventDefault(); const fd = new FormData(e.target), sv = SB.service(fd.get("svc"));
    const total = Number(fd.get("sessions")) || Number(sv?.sessions) || 0;
    if (!total) return toast("Indica el número de sesiones");
    c.packs.push({ id: SB.uid("pack"), serviceId: sv?.id || null, name: sv?.name || prompt("Nombre del pack:", "Pack corporal") || "Pack", total, done: 0, price: Number(fd.get("price")) || Number(sv?.price) || 0, branchId: fd.get("branch"), createdAt: todayStr() });
    reopen("packs");
  };
  $("#ntForm").onsubmit = e => { e.preventDefault(); c.notes.push({ id: SB.uid("nt"), date: todayStr(), by: USER.name, text: new FormData(e.target).get("text") }); reopen("notas"); };
  $$("[data-ntdel]").forEach(b => b.onclick = () => { c.notes = c.notes.filter(n => n.id !== b.dataset.ntdel); reopen("notas"); });
  $$("[data-bk]", $("#modalBox")).forEach(b => b.onclick = () => bookingDetail(b.dataset.bk));
}

/* ----- importar / exportar (Excel -> CSV) ----- */
function parseCSV(txt) {
  txt = txt.replace(/^﻿/, "");
  const first = txt.split(/\r?\n/)[0];
  const sep = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ";" : (first.includes("\t") ? "\t" : ",");
  const rows = []; let row = [], cur = "", q = false;
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i];
    if (q) { if (ch === '"') { if (txt[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cur); cur = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && txt[i + 1] === "\n") i++; row.push(cur); rows.push(row); row = []; cur = ""; }
    else cur += ch;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim()));
}
function importClientsModal() {
  openModal(`${mHead("Importar clientas", "Desde tu planilla de Excel", "users")}
    <ol class="muted"><li>Abre tu Excel y verifica que la primera fila tenga títulos como: <strong>Nombre, Teléfono, Correo, Notas, Fecha</strong>.</li>
    <li>Ve a <em>Archivo → Guardar como → CSV (delimitado por comas o punto y coma)</em>.</li><li>Selecciona ese archivo aquí.</li></ol>
    <input type="file" accept=".csv,text/csv,.txt" id="impFile"><div id="impPrev" style="margin-top:1rem"></div>`, "wide");
  $("#impFile").onchange = async e => {
    const rows = parseCSV(await e.target.files[0].text());
    if (rows.length < 2) return toast("El archivo no tiene datos");
    const h = rows[0].map(x => x.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""));
    const idx = keys => h.findIndex(x => keys.some(k => x.includes(k)));
    const iN = idx(["nombre", "name", "clienta"]), iP = idx(["telefono", "celular", "fono", "phone", "movil", "whatsapp"]), iE = idx(["correo", "mail"]), iNo = idx(["nota", "observ", "coment"]), iF = idx(["fecha", "ingreso"]);
    if (iN < 0) return toast("No encontré la columna 'Nombre'");
    const data = rows.slice(1).map(r => ({ name: (r[iN] || "").trim(), phone: iP >= 0 ? (r[iP] || "").trim() : "", email: iE >= 0 ? (r[iE] || "").trim() : "", note: iNo >= 0 ? (r[iNo] || "").trim() : "", date: iF >= 0 ? (r[iF] || "").trim() : "" })).filter(r => r.name);
    $("#impPrev").innerHTML = `<p><strong>${data.length}</strong> clientas encontradas. Vista previa:</p>
      <table class="tbl"><tr><th>Nombre</th><th>Teléfono</th><th>Correo</th><th>Notas</th></tr>${data.slice(0, 5).map(d => `<tr><td>${esc(d.name)}</td><td>${esc(d.phone)}</td><td>${esc(d.email)}</td><td>${esc(d.note)}</td></tr>`).join("")}</table>
      <p class="tiny muted">Si una clienta ya existe (mismo correo o teléfono) se actualizan sus datos, sin duplicarla.</p>
      <button class="btn btn-primary btn-sm" id="impGo">Importar ${data.length} clientas</button>`;
    $("#impGo").onclick = () => {
      for (const d of data) {
        const c = SB.upsertClient(d);
        if (d.note) c.notes.push({ id: SB.uid("nt"), date: todayStr(), by: "Importación", text: d.note });
        const m = d.date.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
        if (m) c.createdAt = `${m[3]}-${pad(m[2])}-${pad(m[1])}`; else if (/^\d{4}-\d{2}-\d{2}$/.test(d.date)) c.createdAt = d.date;
      }
      SB.save(); closeModal(); renderTab(); toast(`${data.length} clientas importadas`);
    };
  };
}
function download(name, content, type = "text/csv") {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + content], { type })); a.download = name; a.click();
}
function exportClients() {
  const q = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [["Nombre", "Teléfono", "Correo", "Fecha ingreso", "Atenciones", "Total pagado", "Saldo"].join(";")];
  for (const c of SB.data.clients) {
    const b = SB.clientBookings(c.id).filter(b => !["cancelled", "expired"].includes(b.status));
    lines.push([c.name, c.phone, c.email, c.createdAt, b.length, b.reduce((a, x) => a + x.paid, 0), b.reduce((a, x) => a + Math.max(0, x.price - x.paid), 0)].map(q).join(";"));
  }
  download("clientas-skinbody.csv", lines.join("\n"));
}

/* =====================================================================
   SERVICIOS / PROMOCIONES / GALERÍA
   ===================================================================== */
function tServicios() {
  $("#main").innerHTML = pageTop("Servicios y precios", `<button class="btn btn-primary btn-sm" id="svNew">+ Nuevo servicio</button>`) +
    SB.data.categories.map(cat => `<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;gap:1rem"><h3>${esc(cat.name)}</h3><button class="icon-btn" data-cat="${cat.id}">Editar categoría y foto</button></div><div class="table-wrap"><table class="tbl"><thead><tr><th></th><th>Servicio</th><th>Tipo</th><th>Duración</th><th>Precio</th><th>Sucursales</th><th>Estado</th><th></th></tr></thead><tbody>
    ${SB.data.services.filter(s => s.category === cat.id).map(s => `<tr><td><div class="thumb">${imgTag(s.image, s.name)}</div></td><td><strong>${esc(s.name)}</strong></td><td>${esc(s.type)}${Number(s.sessions) > 1 ? ` · ${s.sessions} ses.` : ""}</td><td>${s.duration} min</td>
      <td>${s.promoPrice ? `<s class="muted">${money(s.price)}</s> ` : ""}${money(s.promoPrice || s.price)}</td><td>${s.branches.map(b => SB.branch(b)?.name).join(", ")}</td>
      <td>${s.active ? '<span class="chip confirmed">Visible</span>' : '<span class="chip cancelled">Oculto</span>'}</td><td><button class="icon-btn" data-sv="${s.id}">Editar</button></td></tr>`).join("")}
    </tbody></table></div></div>`).join("");
  $("#svNew").onclick = () => serviceForm();
  $$("[data-sv]").forEach(b => b.onclick = () => serviceForm(SB.service(b.dataset.sv)));
  $$("[data-cat]").forEach(b => b.onclick = () => {
    const c = SB.category(b.dataset.cat);
    formModal({ title: "Categoría", fields: [{ name: "name", label: "Nombre", full: true }, { name: "description", label: "Descripción", type: "textarea" }, { name: "image", label: "Foto (portada del inicio)", type: "image" }],
      values: c, onSave: v => { Object.assign(c, v); SB.save(); toast("Categoría guardada"); } });
  });
}
function serviceForm(s) {
  const isNew = !s;
  s = s || { category: "limpiezas", type: "Limpieza", duration: 60, sessions: 1, branches: SB.data.branches.map(b => b.id), active: true, includes: [], image: "" };
  formModal({
    title: isNew ? "Nuevo servicio" : "Editar servicio",
    fields: [
      { name: "name", label: "Nombre", required: true, full: true },
      { name: "category", label: "Categoría", type: "select", options: SB.data.categories.map(c => [c.id, c.name]) },
      { name: "type", label: "Tipo", type: "select", options: SERVICE_TYPES },
      { name: "price", label: "Precio ($)", type: "number", min: 0 }, { name: "promoPrice", label: "Precio promoción ($, opcional)", type: "number", min: 0 },
      { name: "duration", label: "Duración (minutos) — bloquea el box ese tiempo", type: "number", min: 5, step: 5 }, { name: "sessions", label: "N° de sesiones (packs)", type: "number", min: 1 },
      { name: "description", label: "Descripción", type: "textarea" },
      { name: "includes", label: "¿Qué incluye? (una línea por ítem)", type: "lines" },
      { name: "branches", label: "Disponible en", type: "checks", options: SB.data.branches.map(b => [b.id, b.name]) },
      { name: "active", label: "Visible en el sitio", type: "checkbox" },
      { name: "image", label: "Fotografía", type: "image" }
    ],
    values: s,
    onSave: v => {
      if (!v.name || !(v.duration > 0)) return toast("Completa nombre y duración"), false;
      if (isNew) SB.data.services.push(Object.assign({ id: SB.uid("svc") }, v)); else Object.assign(s, v);
      SB.save(); toast("Servicio guardado");
    },
    onDelete: isNew ? null : () => { SB.data.services = SB.data.services.filter(x => x.id !== s.id); }
  });
}
function simpleCrud({ title, key, cols, fields, defaults, newLabel }) {
  const list = SB.data[key];
  $("#main").innerHTML = pageTop(title, `<button class="btn btn-primary btn-sm" id="crNew">+ ${newLabel}</button>`) + `<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th></th>${cols.map(c => `<th>${c[0]}</th>`).join("")}<th></th></tr></thead><tbody>
    ${list.map(it => `<tr><td><div class="thumb">${imgTag(it.image, it.title)}</div></td>${cols.map(c => `<td>${c[1](it)}</td>`).join("")}<td><button class="icon-btn" data-it="${it.id}">Editar</button></td></tr>`).join("") || `<tr><td colspan="9" class="muted">Sin elementos.</td></tr>`}
  </tbody></table></div></div>`;
  const form = it => {
    const isNew = !it; it = it || { ...defaults };
    formModal({
      title: (isNew ? "Nuevo: " : "Editar: ") + newLabel.toLowerCase(), fields, values: it,
      onSave: v => { if (isNew) list.push(Object.assign({ id: SB.uid(key) }, v)); else Object.assign(it, v); SB.save(); toast("Guardado"); },
      onDelete: isNew ? null : () => { SB.data[key] = SB.data[key].filter(x => x.id !== it.id); }
    });
  };
  $("#crNew").onclick = () => form();
  $$("[data-it]").forEach(b => b.onclick = () => form(list.find(x => x.id === b.dataset.it)));
}
function tPromos() {
  simpleCrud({
    title: "Promociones", key: "promotions", newLabel: "Promoción",
    cols: [["Título", p => `<strong>${esc(p.title)}</strong><br><small class="muted">${esc(p.description)}</small>`], ["Sucursales", p => p.branches.map(b => SB.branch(b)?.name).join(", ")], ["Estado", p => p.active ? '<span class="chip confirmed">Visible</span>' : '<span class="chip cancelled">Oculta</span>']],
    fields: [{ name: "title", label: "Título", full: true, required: true }, { name: "description", label: "Descripción", type: "textarea" }, { name: "branches", label: "Sucursales", type: "checks", options: SB.data.branches.map(b => [b.id, b.name]) }, { name: "active", label: "Visible en el sitio", type: "checkbox" }, { name: "image", label: "Imagen", type: "image" }],
    defaults: { branches: SB.data.branches.map(b => b.id), active: true, image: "" }
  });
}
function tGaleria() {
  simpleCrud({
    title: "Galería de fotos", key: "gallery", newLabel: "Foto",
    cols: [["Título", g => esc(g.title)], ["Categoría", g => `<span class="chip">${esc(g.category)}</span>`]],
    fields: [{ name: "title", label: "Título", required: true }, { name: "category", label: "Categoría", type: "select", options: ["Instalaciones", "Tratamientos", "Trabajos", "Resultados"] }, { name: "image", label: "Fotografía", type: "image" }],
    defaults: { category: "Resultados", image: "" }
  });
}

/* =====================================================================
   PROFESIONALES
   ===================================================================== */
function tPros() {
  $("#main").innerHTML = pageTop("Profesionales", `<button class="btn btn-primary btn-sm" id="prNew">+ Nueva profesional</button>`) + `
    <div class="notice info">Cada profesional ingresa a <strong>admin.html</strong> con su PIN y ve sólo su propia agenda. La administradora ve y gestiona todo.</div>
    <div class="card"><table class="tbl"><thead><tr><th></th><th>Nombre</th><th>Cargo</th><th>Sucursales</th><th>Acceso</th><th>Estado</th><th></th></tr></thead><tbody>
    ${SB.data.professionals.map(p => `<tr><td><div class="thumb" style="border-radius:50%;width:46px;height:46px">${imgTag(p.photo, p.name)}</div></td><td><strong>${esc(p.name)}</strong></td><td>${esc(p.title)}</td>
      <td>${p.branches.map(b => SB.branch(b)?.name).join(", ")}</td><td>${p.role === "admin" ? "Administradora" : "Sólo su agenda"}</td>
      <td>${p.active ? '<span class="chip confirmed">Activa</span>' : '<span class="chip cancelled">Inactiva</span>'}</td><td><button class="icon-btn" data-pr="${p.id}">Editar</button></td></tr>`).join("")}
    </tbody></table></div>`;
  const form = p => {
    const isNew = !p; p = p || { branches: [view.branch], role: "pro", active: true, pin: "", photo: "" };
    formModal({
      title: isNew ? "Nueva profesional" : "Editar profesional",
      fields: [{ name: "name", label: "Nombre", required: true }, { name: "title", label: "Cargo / especialidad" }, { name: "bio", label: "Descripción breve (se muestra en el sitio)", type: "textarea" },
        { name: "branches", label: "Atiende en", type: "checks", options: SB.data.branches.map(b => [b.id, b.name]) },
        { name: "role", label: "Tipo de acceso", type: "select", options: [["pro", "Profesional (sólo su agenda)"], ["admin", "Administradora (todo)"]] },
        { name: "pin", label: "PIN de acceso", required: true }, { name: "active", label: "Activa (visible y agendable)", type: "checkbox" }, { name: "photo", label: "Foto", type: "image" }],
      values: p,
      onSave: v => {
        if (!v.branches.length) return toast("Selecciona al menos una sucursal"), false;
        if (!isNew && p.role === "admin" && v.role !== "admin" && SB.data.professionals.filter(x => x.role === "admin").length < 2) return toast("Debe existir al menos una administradora"), false;
        if (isNew) SB.data.professionals.push(Object.assign({ id: SB.uid("pro") }, v)); else Object.assign(p, v);
        SB.save(); toast("Guardado. Revisa su disponibilidad en la pestaña Disponibilidad.");
      },
      onDelete: isNew || p.id === USER.id ? null : () => {
        if (SB.data.bookings.some(b => b.proId === p.id && b.status === "confirmed" && b.date >= todayStr())) { alert("Tiene citas futuras. Reagéndalas o márcala como inactiva."); return false; }
        SB.data.professionals = SB.data.professionals.filter(x => x.id !== p.id);
      }
    });
  };
  $("#prNew").onclick = () => form();
  $$("[data-pr]").forEach(b => b.onclick = () => form(SB.pro(b.dataset.pr)));
}

/* =====================================================================
   RESEÑAS
   ===================================================================== */
function tResenas() {
  const list = SB.data.reviews.slice().sort((a, b) => a.approved - b.approved);
  $("#main").innerHTML = pageTop("Reseñas", `<label class="tiny muted" style="display:flex;gap:.4rem;align-items:center"><input type="checkbox" id="rvAuto" ${SB.s.reviewsAutoPublish ? "checked" : ""}> Publicar reseñas web sin revisión</label>
    <button class="btn btn-primary btn-sm" id="rvNew">+ Agregar testimonio</button>`) + `
    <div class="notice info">Puedes agregar manualmente testimonios reales de clientas anteriores (con su autorización). En el sitio se muestran sin fecha.</div>
    <div class="card"><table class="tbl"><thead><tr><th>Clienta</th><th>Reseña</th><th>⭐</th><th>Origen</th><th>Estado</th><th></th></tr></thead><tbody>
    ${list.map(r => `<tr><td><strong>${esc(r.name)}</strong><br><small class="muted">${esc(r.service || "")}</small></td><td style="max-width:420px">${esc(r.text)}</td><td>${r.rating}</td><td>${r.source === "web" ? "Sitio web" : "Manual"}</td>
      <td>${r.approved ? '<span class="chip confirmed">Publicada</span>' : '<span class="chip pending">Por revisar</span>'}</td>
      <td style="white-space:nowrap"><button class="icon-btn" data-rvt="${r.id}">${r.approved ? "Ocultar" : "Publicar"}</button> <button class="icon-btn" data-rv="${r.id}">Editar</button></td></tr>`).join("")}
    </tbody></table></div>`;
  $("#rvAuto").onchange = e => { SB.s.reviewsAutoPublish = e.target.checked; SB.save(); };
  $$("[data-rvt]").forEach(b => b.onclick = () => { const r = SB.data.reviews.find(x => x.id === b.dataset.rvt); r.approved = !r.approved; SB.save(); tResenas(); });
  const form = r => {
    const isNew = !r; r = r || { rating: 5, approved: true, source: "manual" };
    formModal({
      title: isNew ? "Agregar testimonio" : "Editar reseña",
      fields: [{ name: "name", label: "Nombre de la clienta", required: true }, { name: "service", label: "Tratamiento", type: "select", options: ["", ...SB.data.services.map(s => s.name)] },
        { name: "rating", label: "Estrellas", type: "select", options: [5, 4, 3, 2, 1] }, { name: "approved", label: "Publicada", type: "checkbox" }, { name: "text", label: "Testimonio", type: "textarea", rows: 4 }],
      values: r,
      onSave: v => { v.rating = Number(v.rating); if (isNew) SB.data.reviews.push(Object.assign({ id: SB.uid("rev"), source: "manual" }, v)); else Object.assign(r, v); SB.save(); },
      onDelete: isNew ? null : () => { SB.data.reviews = SB.data.reviews.filter(x => x.id !== r.id); }
    });
  };
  $("#rvNew").onclick = () => form();
  $$("[data-rv]").forEach(b => b.onclick = () => form(SB.data.reviews.find(x => x.id === b.dataset.rv)));
}

/* =====================================================================
   SUCURSALES Y HORARIOS
   ===================================================================== */
function tSucursales() {
  $("#main").innerHTML = pageTop("Sucursales y horarios") + SB.data.branches.map(b => `
    <div class="card"><div style="display:flex;justify-content:space-between;gap:1rem;flex-wrap:wrap"><div><h3>${esc(b.name)}</h3>
      <p class="muted">📍 ${esc(b.address)}<br>🕙 ${b.weekdays.map(d => DAYS_SHORT[d]).join(", ")} · ${b.open} a ${b.close} hrs<br>🛏️ ${b.boxes} box${Number(b.boxes) > 1 ? "es" : ""} de atención ${Number(b.boxes) === 1 ? "(no se permiten dos citas simultáneas)" : ""}
      ${(b.closedDates || []).length ? `<br>🚫 Cerrado: ${b.closedDates.map(fmtDateShort).join(", ")}` : ""}</p></div>
      <div><button class="btn btn-outline btn-sm" data-br="${b.id}">Editar</button></div></div></div>`).join("");
  $$("[data-br]").forEach(btn => btn.onclick = () => {
    const b = SB.branch(btn.dataset.br);
    formModal({
      title: "Sucursal " + esc(b.name),
      fields: [{ name: "name", label: "Nombre" }, { name: "address", label: "Dirección" }, { name: "mapUrl", label: "Enlace Google Maps", full: true },
        { name: "open", label: "Abre", type: "time", step: 300 }, { name: "close", label: "Cierra", type: "time", step: 300 },
        { name: "weekdays", label: "Días de atención", type: "checks", numeric: true, options: [1, 2, 3, 4, 5, 6, 0].map(d => [d, DAYS[d]]) },
        { name: "boxes", label: "N° de boxes (citas simultáneas posibles)", type: "number", min: 1 },
        { name: "closedDates", label: "Días cerrados (feriados), formato AAAA-MM-DD separados por coma", full: true },
        { name: "image", label: "Foto de la sucursal", type: "image" }],
      values: { ...b, closedDates: (b.closedDates || []).join(", ") },
      onSave: v => { v.closedDates = String(v.closedDates).split(",").map(s => s.trim()).filter(s => /^\d{4}-\d{2}-\d{2}$/.test(s)); v.boxes = Math.max(1, Number(v.boxes) || 1); Object.assign(b, v); SB.save(); toast("Sucursal guardada"); }
    });
  });
}

/* =====================================================================
   CORREOS (confirmaciones y recordatorios)
   ===================================================================== */
function tNotif() {
  const list = SB.data.notifications.slice().sort((a, b) => b.sendAt - a.sendAt);
  const TYPES = { confirmacion: "Confirmación", recordatorio: "Recordatorio (1 día antes)", cancelacion: "Cancelación", reagendamiento: "Reagendamiento" };
  $("#main").innerHTML = pageTop("Correos automáticos") + `
    <div class="notice info">Al confirmarse el pago se envía automáticamente un correo de confirmación, y se programa un recordatorio para el día anterior a la cita (10:00 hrs).
      ${SB.mode === "remote" ? "El servidor los envía automáticamente si está configurado el servicio de correo (RESEND_API_KEY en .env); si no, quedan registrados aquí como «simulado»." : "Sin servidor, los correos sólo quedan registrados aquí."}</div>
    <div class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>Tipo</th><th>Para</th><th>Asunto</th><th>Fecha envío</th><th>Estado</th><th></th></tr></thead><tbody>
    ${list.map(n => `<tr><td>${TYPES[n.type] || n.type}</td><td>${esc(n.to)}</td><td>${esc(n.subject)}</td><td>${new Date(n.sendAt).toLocaleString("es-CL")}</td>
      <td><span class="chip ${n.status === "enviado" ? "confirmed" : n.status === "anulado" ? "cancelled" : "pending"}">${n.status}</span>${n.delivery ? `<br><small class="muted">${esc(n.delivery)}</small>` : ""}</td><td><button class="icon-btn" data-nt="${n.id}">Ver</button></td></tr>`).join("") || `<tr><td colspan="6" class="muted">Aún no hay correos.</td></tr>`}
    </tbody></table></div></div>`;
  $$("[data-nt]").forEach(b => b.onclick = () => { const n = SB.data.notifications.find(x => x.id === b.dataset.nt); openModal(`${mHead(esc(n.subject), "Para: " + esc(n.to), "mail")}<div class="mail-preview">${esc(n.body)}</div>`, "wide"); });
}

/* =====================================================================
   CONFIGURACIÓN
   ===================================================================== */
function tConfig() {
  const s = SB.s;
  $("#main").innerHTML = pageTop("Configuración") + `
    <div class="card"><h3>Sitio, contacto y reservas</h3><div id="cfgForm"></div></div>
    <div class="card"><h3>Pasarelas de pago</h3>
      ${payStatus(false)}
      <p class="muted tiny" style="margin-top:.8rem">Las credenciales se configuran en el archivo <strong>.env</strong> del servidor (nunca dentro de la página), por seguridad. Los pasos están en LEEME.md.</p></div>
    <div class="card"><h3>Respaldo de datos</h3>
      <p class="muted">Descarga una copia de toda la información (servicios, agendas, clientas, reseñas) o restaura una copia anterior.</p>
      <div class="toolbar"><button class="btn btn-outline btn-sm" id="bkExp">⬇ Descargar respaldo</button>
      <label class="btn btn-outline btn-sm">⬆ Restaurar respaldo<input type="file" accept=".json" id="bkImp" hidden></label>
      <button class="btn btn-danger btn-sm" id="bkReset">Restablecer datos de ejemplo</button></div></div>`;
  const fields = [
    { name: "spaName", label: "Nombre del spa" }, { name: "email", label: "Correo de contacto" },
    { name: "heroTitle", label: "Título principal", full: true }, { name: "heroSubtitle", label: "Subtítulo", type: "textarea", rows: 2 },
    { name: "aboutText", label: "Texto 'Nosotras'", type: "textarea", rows: 3 },
    { name: "whatsapp", label: "WhatsApp (ej: 56912345678)" }, { name: "whatsappMessage", label: "Mensaje inicial de WhatsApp" },
    { name: "instagram", label: "Instagram (enlace)" }, { name: "facebook", label: "Facebook (enlace)" }, { name: "tiktok", label: "TikTok (enlace)" },
    { name: "depositAmount", label: "Abono obligatorio ($)", type: "number", min: 0 }, { name: "holdMinutes", label: "Minutos de bloqueo mientras paga", type: "number", min: 3 },
    { name: "slotStep", label: "Intervalo entre horarios (min)", type: "select", options: [15, 30, 60] }, { name: "minAdvanceMinutes", label: "Anticipación mínima para reservar (min)", type: "number", min: 0 },
    { name: "heroImage", label: "Foto principal (portada, arco grande)", type: "image" }, { name: "heroImage2", label: "Foto redonda pequeña de la portada", type: "image" },
    { name: "aboutImage", label: "Foto sección Nosotras", type: "image" }, { name: "whyImage1", label: "Foto 1 sección ¿Por qué SkinBody?", type: "image" },
    { name: "whyImage2", label: "Foto 2 sección ¿Por qué SkinBody?", type: "image" }, { name: "ctaImage", label: "Foto de fondo del banner final", type: "image" }
  ];
  // reutiliza formModal pero dentro de la tarjeta
  formModal({ title: "", fields, values: s, cls: "", onSave: v => { v.slotStep = Number(v.slotStep); Object.assign(s, v); SB.save(); toast("Configuración guardada"); } });
  const form = $("#gForm"); $("#cfgForm").appendChild(form); closeModal();
  $(".actions [data-close]", form)?.remove();
  $("#bkExp").onclick = () => download(`respaldo-skinbody-${todayStr()}.json`, SB.exportJSON(), "application/json");
  const replaceAll = async data => {
    if (SB.mode === "remote") { await SB.api("PUT", "api/db", { data }); }
    else { SB.importJSON(JSON.stringify(data)); }
  };
  $("#bkImp").onchange = async e => { try { const d = JSON.parse(await e.target.files[0].text()); if (!d.version) throw 0; await replaceAll(d); toast("Respaldo restaurado"); start(); } catch (er) { toast("Archivo inválido"); } };
  $("#bkReset").onclick = async () => { if (confirm("Se borrarán TODOS los datos y se cargarán los de ejemplo. ¿Continuar?")) { await replaceAll(JSON.parse(JSON.stringify(DEFAULT_DATA))); toast("Datos restablecidos"); start(); } };
}

window.onStoreChange = force => { if (!USER) return; if (force) closeModal(); if ($("#modal").hidden) renderTab(); };
setInterval(async () => {
  if (!USER || !$("#modal").hidden) return;
  if (SB.mode === "remote") { try { if (await SB.pollAdmin()) renderTab(); } catch (e) {} }
  else if (TAB === "agenda") { SB.housekeeping(); tAgenda(); }
}, 20000);
(async () => {
  await SB.init();
  if (SB.mode === "remote") { try { await SB.loadPublic(); } catch (e) { $("#app").innerHTML = `<p style="padding:2rem">No se pudo conectar con el servidor.</p>`; return; } }
  start();
})();
