/* =====================================================================
   SkinBody Spa — MOTOR DE DATOS Y AGENDA
   ---------------------------------------------------------------------
   Contiene toda la lógica de reservas:
   - Disponibilidad independiente por profesional Y por sucursal.
   - Bloqueo por box (si la sucursal tiene 1 box, no hay reservas simultáneas).
   - Una misma profesional nunca puede tener dos citas a la misma hora,
     aunque sean en ciudades distintas.
   - Bloqueo temporal de la hora mientras la clienta paga el abono y
     liberación automática si no paga.
   - Bloqueos manuales, cancelaciones y reagendamientos.
   - Fichas de clientas, packs, notificaciones (confirmación y recordatorio).

   NOTA: en esta versión los datos se guardan en el navegador
   (localStorage) para que el sitio funcione completo sin servidor.
   Para producción, estas mismas funciones se conectan a una base de
   datos en línea (ver LEEME.md).
   ===================================================================== */

const SB_KEY = "skinbody_db_v1";

/* ---------- utilidades ---------- */
const pad = n => String(n).padStart(2, "0");
const toDateStr = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseDate = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const t2m = t => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const m2t = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
const todayStr = () => toDateStr(new Date());
const addDays = (s, n) => { const d = parseDate(s); d.setDate(d.getDate() + n); return toDateStr(d); };
const money = n => "$" + Math.round(Number(n) || 0).toLocaleString("es-CL");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const DAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const DAYS_SHORT = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const MONTHS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const fmtDate = s => { const d = parseDate(s); return `${DAYS[d.getDay()]} ${d.getDate()} de ${MONTHS[d.getMonth()].toLowerCase()} ${d.getFullYear()}`; };
const fmtDateShort = s => { const d = parseDate(s); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; };
const normPhone = p => String(p || "").replace(/\D/g, "").slice(-9);

/* ---------- imágenes con recuadro de reemplazo ---------- */
function placeholderSVG(label, file) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#efe5d8"/><stop offset="1" stop-color="#d9c4a9"/></linearGradient></defs>
  <rect width="800" height="600" fill="url(#g)"/>
  <g fill="none" stroke="#8b6b4f" stroke-width="3" opacity=".55" transform="translate(400 250)">
    <rect x="-60" y="-45" width="120" height="90" rx="10"/><circle cx="-22" cy="-12" r="12"/><path d="M-55 38 L-12 0 L15 22 L32 8 L58 34"/>
  </g>
  <text x="400" y="350" text-anchor="middle" font-family="Georgia, serif" font-size="34" fill="#5a4332">${esc(label || "Tu fotografía")}</text>
  <text x="400" y="392" text-anchor="middle" font-family="Arial, sans-serif" font-size="17" fill="#8b6b4f">Reemplazar: ${esc(file || "sube una imagen desde el panel")}</text>
</svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}
function SBph(el) { el.onerror = null; el.src = placeholderSVG(el.dataset.label, el.dataset.file); }
function imgTag(src, label, cls = "") {
  const file = (src || "").startsWith("data:") ? "imagen subida" : (src || "");
  const real = src || placeholderSVG(label, "");
  return `<img class="${cls}" src="${esc(real)}" alt="${esc(label)}" loading="lazy" data-label="${esc(label)}" data-file="${esc(file)}" onerror="SBph(this)">`;
}

/* ---------- Store ---------- */
const SB_ARR = ["branches", "professionals", "categories", "services", "promotions", "gallery", "reviews", "bookings", "blocks", "clients", "notifications"];
const SB_OBJ = ["settings", "availability"];
const clone = o => JSON.parse(JSON.stringify(o));

const SB = {
  data: null,
  mode: "local",      // "local" = sin servidor (localStorage) · "remote" = navegador conectado al servidor · "server" = dentro de server.js
  token: null,
  rev: 0,
  mpEnabled: false,
  _snap: null,

  load() {
    try { this.data = JSON.parse(localStorage.getItem(SB_KEY)); } catch (e) { this.data = null; }
    if (!this.data || !this.data.version) {
      this.data = JSON.parse(JSON.stringify(DEFAULT_DATA));
      this.save();
    }
    // asegurar campos nuevos
    for (const k of Object.keys(DEFAULT_DATA)) if (this.data[k] === undefined) this.data[k] = JSON.parse(JSON.stringify(DEFAULT_DATA[k]));
    this.data.settings = Object.assign({}, DEFAULT_DATA.settings, this.data.settings);
    this.housekeeping();
    return this.data;
  },
  save() {
    if (this.mode === "remote") { this.scheduleFlush(); return true; }
    if (this.mode === "server") { if (this.onSave) this.onSave(); return true; }
    try { localStorage.setItem(SB_KEY, JSON.stringify(this.data)); return true; }
    catch (e) { alert("No hay espacio suficiente para guardar. Usa imágenes más livianas o guarda las fotos en la carpeta /img."); return false; }
  },
  reload() { if (this.mode === "local") this.load(); },
  reset() { localStorage.removeItem(SB_KEY); this.load(); },
  uid(p = "id") { return p + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); },

  get s() { return this.data.settings; },
  branch(id) { return this.data.branches.find(b => b.id === id); },
  service(id) { return this.data.services.find(s => s.id === id); },
  pro(id) { return this.data.professionals.find(p => p.id === id); },
  client(id) { return this.data.clients.find(c => c.id === id); },
  category(id) { return this.data.categories.find(c => c.id === id); },

  prosForBranch(branchId) { return this.data.professionals.filter(p => p.active && p.branches.includes(branchId)); },
  servicesForBranch(branchId, cat) {
    return this.data.services.filter(s => s.active && s.branches.includes(branchId) && (!cat || s.category === cat));
  },
  avail(proId, branchId) {
    const k = proId + "|" + branchId;
    if (!this.data.availability[k]) this.data.availability[k] = { mode: "always", fromDay: 1, toDay: 31, weekdays: [1, 2, 3, 4, 5, 6], start: "10:00", end: "19:00", exceptions: [] };
    return this.data.availability[k];
  },

  /* ----- tareas automáticas: liberar horas no pagadas, enviar recordatorios ----- */
  housekeeping() {
    if (this.mode === "remote") return; // el servidor se encarga
    const now = Date.now();
    let changed = false;
    for (const b of this.data.bookings) {
      if (b.status === "pending" && b.holdUntil < now) { b.status = "expired"; b.log = (b.log || []).concat({ at: now, text: "Pago no completado: horario liberado automáticamente" }); changed = true; }
    }
    for (const n of this.data.notifications) {
      if (n.status === "programado" && n.sendAt <= now) { n.status = "enviado"; n.sentAt = now; changed = true; if (this.onNotify) this.onNotify(n); }
    }
    if (changed) this.save();
  },

  /* ----- disponibilidad de una profesional en una sucursal y fecha ----- */
  proWorkingHours(proId, branchId, date) {
    const pro = this.pro(proId), br = this.branch(branchId);
    if (!pro || !pro.active || !br || !pro.branches.includes(branchId)) return null;
    const d = parseDate(date), wd = d.getDay(), day = d.getDate();
    if (!br.weekdays.includes(wd) || (br.closedDates || []).includes(date)) return null;
    const av = this.avail(proId, branchId);
    let open = av.mode === "always" ? true : av.mode === "never" ? false : (day >= Number(av.fromDay) && day <= Number(av.toDay));
    for (const ex of av.exceptions || []) if (date >= ex.from && date <= ex.to) open = ex.type === "open";
    if (!open || !av.weekdays.includes(wd)) return null;
    const start = Math.max(t2m(av.start), t2m(br.open)), end = Math.min(t2m(av.end), t2m(br.close));
    return end > start ? { start, end } : null;
  },

  activeBookings() {
    const now = Date.now();
    return this.data.bookings.filter(b => b.status === "confirmed" || b.status === "completed" || (b.status === "pending" && b.holdUntil > now));
  },

  /* Motivo por el que un horario NO está disponible (null = disponible) */
  conflict(branchId, proId, date, startMin, endMin, opts = {}) {
    const wh = this.proWorkingHours(proId, branchId, date);
    if (!wh) return "La profesional no atiende ese día en esta sucursal";
    if (startMin < wh.start || endMin > wh.end) return "Fuera del horario de atención";
    if (!opts.admin) {
      const now = new Date(), today = todayStr();
      if (date < today) return "Fecha pasada";
      if (date === today && startMin < now.getHours() * 60 + now.getMinutes() + Number(this.s.minAdvanceMinutes || 0)) return "Horario ya pasado";
    }
    const ov = b => t2m(b.start) < endMin && t2m(b.end) > startMin;
    const act = this.activeBookings().filter(b => b.date === date && b.id !== opts.ignoreId);
    // 1) la profesional no puede tener dos citas simultáneas (en NINGUNA sucursal)
    const proClash = act.find(b => b.proId === proId && ov(b));
    if (proClash) return proClash.branchId === branchId ? "La profesional ya tiene una cita" : "La profesional tiene una cita en otra sucursal";
    // 2) disponibilidad del box de la sucursal
    const br = this.branch(branchId);
    const inBox = act.filter(b => b.branchId === branchId && ov(b)).length;
    if (inBox >= Number(br.boxes || 1)) return "El box está ocupado";
    // 3) bloqueos manuales (de la profesional o de todo el box/sucursal)
    const blk = this.data.blocks.find(k => k.date === date && k.branchId === branchId && (!k.proId || k.proId === proId) && t2m(k.start) < endMin && t2m(k.end) > startMin);
    if (blk) return "Horario bloqueado" + (blk.reason ? ": " + blk.reason : "");
    return null;
  },

  /* Horarios disponibles para un servicio. proId puede ser "any". */
  slots(branchId, serviceId, proId, date, opts = {}) {
    const sv = this.service(serviceId), br = this.branch(branchId);
    if (!sv || !br) return [];
    const pros = proId && proId !== "any" ? [this.pro(proId)].filter(Boolean) : this.prosForBranch(branchId);
    const step = Number(this.s.slotStep || 30), dur = Number(sv.duration);
    const out = [];
    for (let t = t2m(br.open); t + dur <= t2m(br.close); t += step) {
      const free = pros.filter(p => !this.conflict(branchId, p.id, date, t, t + dur, opts));
      if (free.length) out.push({ time: m2t(t), pros: free.map(p => p.id) });
    }
    return out;
  },

  /* ----- clientas ----- */
  upsertClient({ name, phone, email }) {
    const e = String(email || "").trim().toLowerCase(), p = normPhone(phone);
    let c = this.data.clients.find(c => (e && c.email && c.email.toLowerCase() === e) || (p && normPhone(c.phone) === p));
    if (!c) {
      c = { id: this.uid("cli"), name: name.trim(), phone: phone || "", email: e, createdAt: todayStr(), notes: [], packs: [], extra: "" };
      this.data.clients.push(c);
    } else {
      if (name) c.name = name.trim();
      if (phone) c.phone = phone;
      if (e) c.email = e;
    }
    return c;
  },
  clientBookings(clientId) { return this.data.bookings.filter(b => b.clientId === clientId).sort((a, b) => (b.date + b.start).localeCompare(a.date + a.start)); },

  /* ----- notificaciones (correo) ----- */
  notify(type, booking, sendAt = Date.now()) {
    const sv = this.service(booking.serviceId), br = this.branch(booking.branchId), pro = this.pro(booking.proId);
    const det = `${sv?.name} · ${fmtDate(booking.date)} a las ${booking.start} hrs · Sucursal ${br?.name} (${br?.address}) · Profesional: ${pro?.name}`;
    const subjects = {
      confirmacion: "✅ Tu reserva en SkinBody Spa está confirmada",
      recordatorio: "⏰ Recordatorio: mañana tienes tu cita en SkinBody Spa",
      cancelacion: "Tu reserva en SkinBody Spa fue cancelada",
      reagendamiento: "📅 Tu reserva en SkinBody Spa fue reagendada"
    };
    const bodies = {
      confirmacion: `Hola ${booking.clientName}, recibimos tu abono de ${money(booking.paid)}. ${det}. Saldo a pagar en el spa: ${money(booking.price - booking.paid)}. Código: ${booking.code}`,
      recordatorio: `Hola ${booking.clientName}, te recordamos tu cita de mañana: ${det}. ¡Te esperamos!`,
      cancelacion: `Hola ${booking.clientName}, tu reserva (${det}) fue cancelada. Si tienes dudas escríbenos por WhatsApp.`,
      reagendamiento: `Hola ${booking.clientName}, tu reserva fue reagendada: ${det}. Código: ${booking.code}`
    };
    const n = { id: this.uid("ntf"), type, bookingId: booking.id, to: booking.email, subject: subjects[type], body: bodies[type], sendAt, status: sendAt <= Date.now() ? "enviado" : "programado", sentAt: sendAt <= Date.now() ? Date.now() : null };
    this.data.notifications.push(n);
    if (n.status === "enviado" && this.onNotify) this.onNotify(n);
    /* PRODUCCIÓN: aquí se llama al servicio de correo (ej. Brevo, Resend, SendGrid) */
    return n;
  },
  scheduleReminder(b) {
    this.data.notifications.filter(n => n.bookingId === b.id && n.type === "recordatorio" && n.status === "programado").forEach(n => n.status = "anulado");
    const d = parseDate(addDays(b.date, -1)); d.setHours(10, 0, 0, 0);
    const at = Math.max(d.getTime(), Date.now() + 1000);
    this.notify("recordatorio", b, at);
  },

  /* ----- reservas ----- */
  newCode() { return "SB" + Math.random().toString(36).slice(2, 7).toUpperCase(); },

  /* Paso 1 web: bloquea temporalmente la hora mientras la clienta paga */
  createHold({ branchId, serviceId, proId, date, start, name, phone, email }) {
    this.reload(); // leer lo último (otras pestañas / otras clientas)
    const sv = this.service(serviceId);
    const s = t2m(start), e = s + Number(sv.duration);
    let pid = proId;
    if (!pid || pid === "any") {
      const p = this.prosForBranch(branchId).find(p => !this.conflict(branchId, p.id, date, s, e));
      if (!p) return { error: "Ese horario acaba de ser tomado. Por favor elige otro." };
      pid = p.id;
    }
    const c = this.conflict(branchId, pid, date, s, e);
    if (c) return { error: "Ese horario ya no está disponible (" + c + "). Por favor elige otro." };
    const b = {
      id: this.uid("bk"), code: this.newCode(), status: "pending", holdUntil: Date.now() + Number(this.s.holdMinutes) * 60000,
      branchId, serviceId, proId: pid, date, start, end: m2t(e), price: Number(sv.price), deposit: Number(this.s.depositAmount), paid: 0,
      payments: [], clientName: name.trim(), phone, email: String(email).trim().toLowerCase(), clientId: null, source: "web",
      createdAt: Date.now(), log: [{ at: Date.now(), text: "Hora bloqueada temporalmente a la espera del pago del abono" }]
    };
    this.data.bookings.push(b);
    this.save();
    return { booking: b };
  },

  /* Paso 2 web: el pago fue aprobado -> confirmación automática */
  confirmPayment(bookingId, method = "Mercado Pago", ref = "") {
    this.reload();
    const b = this.data.bookings.find(x => x.id === bookingId);
    if (!b) return { error: "Reserva no encontrada" };
    if (b.status !== "pending" || b.holdUntil < Date.now()) {
      if (b.status === "pending") { b.status = "expired"; this.save(); }
      return { error: "El tiempo para pagar expiró y el horario fue liberado. Por favor vuelve a agendar." };
    }
    b.status = "confirmed";
    b.payments.push({ id: this.uid("pay"), amount: b.deposit, method, ref, type: "Abono", at: Date.now() });
    b.paid = b.deposit;
    b.log.push({ at: Date.now(), text: `Abono de ${money(b.deposit)} aprobado (${method}). Reserva confirmada automáticamente.` });
    this.attachClient(b);
    this.notify("confirmacion", b);
    this.scheduleReminder(b);
    this.save();
    return { booking: b };
  },
  cancelHold(bookingId) {
    const b = this.data.bookings.find(x => x.id === bookingId);
    if (b && b.status === "pending") { b.status = "expired"; b.log.push({ at: Date.now(), text: "Pago no completado: horario liberado" }); this.save(); }
  },
  attachClient(b) {
    const c = this.upsertClient({ name: b.clientName, phone: b.phone, email: b.email });
    b.clientId = c.id;
    const sv = this.service(b.serviceId);
    if (sv && Number(sv.sessions) > 1 && !c.packs.some(p => p.bookingId === b.id)) {
      c.packs.push({ id: this.uid("pack"), bookingId: b.id, serviceId: sv.id, name: sv.name, total: Number(sv.sessions), done: 0, price: Number(sv.price), branchId: b.branchId, createdAt: todayStr() });
    }
    return c;
  },

  /* Administración: crear reserva manual */
  adminCreate({ branchId, serviceId, proId, date, start, name, phone, email, depositPaid, force }) {
    const sv = this.service(serviceId), s = t2m(start), e = s + Number(sv.duration);
    const c = this.conflict(branchId, proId, date, s, e, { admin: true });
    if (c && !force) return { error: c };
    const b = {
      id: this.uid("bk"), code: this.newCode(), status: "confirmed", holdUntil: 0, branchId, serviceId, proId, date, start, end: m2t(e),
      price: Number(sv.price), deposit: Number(this.s.depositAmount), paid: 0, payments: [], clientName: name.trim(), phone, email: String(email || "").trim().toLowerCase(),
      clientId: null, source: "admin", createdAt: Date.now(), log: [{ at: Date.now(), text: "Reserva creada manualmente desde la administración" }]
    };
    if (depositPaid) { b.payments.push({ id: this.uid("pay"), amount: b.deposit, method: depositPaid, type: "Abono", at: Date.now() }); b.paid = b.deposit; }
    this.data.bookings.push(b);
    this.attachClient(b);
    if (b.email) { this.notify("confirmacion", b); this.scheduleReminder(b); }
    this.save();
    return { booking: b };
  },
  cancel(bookingId, reason = "") {
    const b = this.data.bookings.find(x => x.id === bookingId);
    if (!b) return;
    b.status = "cancelled";
    b.log.push({ at: Date.now(), text: "Cancelada" + (reason ? ": " + reason : "") });
    this.data.notifications.filter(n => n.bookingId === b.id && n.status === "programado").forEach(n => n.status = "anulado");
    if (b.email) this.notify("cancelacion", b);
    this.save();
  },
  reschedule(bookingId, { date, start, proId, force }) {
    const b = this.data.bookings.find(x => x.id === bookingId);
    const sv = this.service(b.serviceId), s = t2m(start), e = s + Number(sv.duration);
    const c = this.conflict(b.branchId, proId, date, s, e, { admin: true, ignoreId: b.id });
    if (c && !force) return { error: c };
    const old = `${fmtDateShort(b.date)} ${b.start}`;
    Object.assign(b, { date, start, end: m2t(e), proId });
    if (b.status === "paid_conflict" || b.status === "expired") b.status = "confirmed";
    b.log.push({ at: Date.now(), text: `Reagendada desde ${old} a ${fmtDateShort(date)} ${start}` });
    if (b.email) { this.notify("reagendamiento", b); this.scheduleReminder(b); }
    this.save();
    return { booking: b };
  },
  addPayment(bookingId, amount, method) {
    const b = this.data.bookings.find(x => x.id === bookingId);
    b.payments.push({ id: this.uid("pay"), amount: Number(amount), method, type: "Pago", at: Date.now() });
    b.paid = b.payments.reduce((a, p) => a + Number(p.amount), 0);
    b.log.push({ at: Date.now(), text: `Pago registrado ${money(amount)} (${method})` });
    this.save();
  },
  complete(bookingId) {
    const b = this.data.bookings.find(x => x.id === bookingId);
    b.status = "completed";
    b.log.push({ at: Date.now(), text: "Atención realizada" });
    this.save();
  },

  /* ----- respaldo ----- */
  exportJSON() { return JSON.stringify(this.data, null, 2); },
  importJSON(txt) { const d = JSON.parse(txt); if (!d.version) throw new Error("Archivo inválido"); this.data = d; this.save(); this.load(); }
};

/* comprimir imágenes subidas desde el panel */
function fileToDataURL(file, max = 1200, quality = 0.8) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        res(c.toDataURL("image/jpeg", quality));
      };
      img.onerror = rej;
      img.src = r.result;
    };
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}

/* =====================================================================
   MODO SERVIDOR: comunicación con server.js
   ===================================================================== */
Object.assign(SB, {
  async api(method, url, body) {
    const r = await fetch(url, {
      method, cache: "no-store",
      headers: Object.assign({ "Content-Type": "application/json" }, this.token ? { Authorization: "Bearer " + this.token } : {}),
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    let j = {};
    try { j = await r.json(); } catch (e) {}
    if (!r.ok) throw Object.assign(new Error(j.error || "Error de conexión (" + r.status + ")"), { status: r.status, data: j });
    return j;
  },
  /* detecta si el sitio está siendo servido por server.js */
  async init() {
    if (typeof location !== "undefined" && /^https?:$/.test(location.protocol)) {
      try {
        const r = await fetch("api/ping", { cache: "no-store" });
        if (r.ok) { const j = await r.json(); if (j.ok) { this.mode = "remote"; this.mpEnabled = !!j.mp; this.wpEnabled = !!j.webpay; this.wpEnv = j.webpayEnv; this.live = !!j.live; this.mpLive = !!j.mpLive; } }
      } catch (e) {}
    }
    return this.mode;
  },
  async loadPublic() { const j = await this.api("GET", "api/public"); this.data = j.data; this.rev = j.rev; },
  async loadAdmin() { const j = await this.api("GET", "api/db"); this.data = j.data; this.rev = j.rev; this._snap = clone(j.data); },
  async pollAdmin() {
    if (this._flushing || this.dirty()) return false;
    const j = await this.api("GET", "api/db?rev=" + this.rev);
    if (j.changed === false) return false;
    this.syncFrom(j.data); this.rev = j.rev; return true;
  },
  /* cambios locales respecto de la última versión recibida del servidor */
  diff() {
    const ch = {}, snap = this._snap || {};
    for (const k of SB_ARR) {
      const old = new Map((snap[k] || []).map(x => [x.id, JSON.stringify(x)]));
      const cur = this.data[k] || [];
      const up = cur.filter(x => old.get(x.id) !== JSON.stringify(x));
      const del = [...old.keys()].filter(id => !cur.some(x => x.id === id));
      if (up.length || del.length) ch[k] = { up, del };
    }
    for (const k of SB_OBJ) {
      const o = snap[k] || {}, c = this.data[k] || {}, up = {}, del = [];
      for (const key of Object.keys(c)) if (JSON.stringify(c[key]) !== JSON.stringify(o[key])) up[key] = c[key];
      for (const key of Object.keys(o)) if (!(key in c)) del.push(key);
      if (Object.keys(up).length || del.length) ch[k] = { up, del };
    }
    return ch;
  },
  dirty() { return this._snap && Object.keys(this.diff()).length > 0; },
  scheduleFlush() { if (!this.token) return; clearTimeout(this._ft); this._ft = setTimeout(() => this.flush(), 250); },
  async flush() {
    if (this._flushing) { this._again = true; return; }
    const ch = this.diff();
    if (!Object.keys(ch).length) return;
    this._flushing = true;
    try {
      const j = await this.api("PATCH", "api/db", { changes: ch });
      this.rev = j.rev; this.syncFrom(j.data);
    } catch (e) {
      if (e.status === 409 || e.status === 403 || e.status === 400) {
        alert("No se pudo guardar el cambio: " + e.message + "\n\nSe cargará la información actual.");
        const j = await this.api("GET", "api/db"); this.forceReplace(j.data); this.rev = j.rev;
        if (window.onStoreChange) window.onStoreChange(true);
      } else if (e.status === 401) {
        alert("Tu sesión expiró. Vuelve a ingresar."); sessionStorage.removeItem("sb_token"); location.reload();
      } else { setTimeout(() => this.flush(), 4000); }
    } finally {
      this._flushing = false;
      if (this._again) { this._again = false; this.flush(); }
    }
  },
  /* aplica datos del servidor conservando los objetos en memoria y los cambios locales sin guardar */
  syncFrom(server) {
    const snap = this._snap || {};
    for (const k of SB_ARR) {
      const loc = this.data[k] = this.data[k] || [], srv = server[k] || [];
      const sm = new Map((snap[k] || []).map(x => [x.id, JSON.stringify(x)]));
      const dirty = x => sm.get(x.id) !== JSON.stringify(x);
      const ids = new Set(srv.map(x => x.id));
      for (const s of srv) {
        const l = loc.find(x => x.id === s.id);
        if (!l) loc.push(s);
        else if (!dirty(l)) { for (const key of Object.keys(l)) delete l[key]; Object.assign(l, s); }
      }
      for (let i = loc.length - 1; i >= 0; i--) if (!ids.has(loc[i].id) && !dirty(loc[i])) loc.splice(i, 1);
    }
    for (const k of SB_OBJ) {
      const loc = this.data[k] = this.data[k] || {}, srv = server[k] || {}, o = snap[k] || {};
      for (const key of Object.keys(srv)) {
        if (JSON.stringify(loc[key]) !== JSON.stringify(o[key])) continue; // cambio local pendiente
        if (loc[key] && typeof loc[key] === "object" && !Array.isArray(loc[key]) && typeof srv[key] === "object") { for (const kk of Object.keys(loc[key])) delete loc[key][kk]; Object.assign(loc[key], srv[key]); }
        else loc[key] = srv[key];
      }
      for (const key of Object.keys(loc)) if (!(key in srv) && JSON.stringify(loc[key]) === JSON.stringify(o[key])) delete loc[key];
    }
    this._snap = clone(server);
  },
  forceReplace(server) {
    for (const k of SB_ARR) { const a = this.data[k] = this.data[k] || []; a.length = 0; a.push(...(server[k] || [])); }
    for (const k of SB_OBJ) { const o = this.data[k] = this.data[k] || {}; for (const kk of Object.keys(o)) delete o[kk]; Object.assign(o, server[k] || {}); }
    this._snap = clone(server);
  }
});

if (typeof SB_NODE === "undefined") {
  SB.load();
  window.addEventListener("storage", e => { if (SB.mode === "local" && e.key === SB_KEY) { SB.load(); if (window.onStoreChange) window.onStoreChange(); } });
  setInterval(() => { SB.housekeeping(); }, 15000);
}
