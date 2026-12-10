/* =====================================================================
   SkinBody Spa — SITIO PÚBLICO
   ===================================================================== */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

let BRANCH = sessionStorage.getItem("sb_branch");
let CAT = "limpiezas";
let bk = null;            // estado del asistente de reservas
let holdTimer = null;
let reviewRating = 5;

function toast(msg, ms = 3500) {
  const t = $("#toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), ms);
}
function openModal(html, cls = "") { $("#modalBox").className = "modal-box " + cls; $("#modalBox").innerHTML = html; $("#modal").hidden = false; document.body.classList.add("no-scroll"); }
function closeModal() { $("#modal").hidden = true; document.body.classList.remove("no-scroll"); }
$("#modal").addEventListener("click", e => { if (e.target.id === "modal" || e.target.closest("[data-close]")) closeModal(); });

const waLink = (msg) => `https://wa.me/${SB.s.whatsapp}?text=${encodeURIComponent(msg || SB.s.whatsappMessage)}`;

/* íconos de línea (en lugar de emojis) */
const ICONS = {
  pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  calendar: '<rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
  user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.7-3.8 3.4-6 7-6s6.3 2.2 7 6"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14.5c2.4.2 4 1.7 4.5 4.5"/>',
  lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  alert: '<path d="M12 8v5M12 16.5h.01"/><circle cx="12" cy="12" r="9"/>'
};
const icon = (k, size = 18) => `<svg class="i" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k] || ""}</svg>`;

/* ============ SUCURSAL ============ */
function renderGate() {
  $("#gateBranches").innerHTML = SB.data.branches.map(b => `
    <button class="gate-card" data-branch="${b.id}">
      <div class="gate-img">${imgTag(b.image, "Sucursal " + b.name)}</div>
      <div class="gate-info">
        <h3>${esc(b.name)}</h3>
        <p>${icon("pin", 16)} ${esc(b.address)}</p>
        <p>${icon("clock", 16)} ${hoursText(b)}</p>
      </div>
    </button>`).join("");
  $$(".gate-card").forEach(c => c.onclick = () => selectBranch(c.dataset.branch));
}
function hoursText(b) {
  const wd = [...b.weekdays].sort();
  const names = wd.map(d => DAYS_SHORT[d]);
  const consecutive = wd.every((d, i) => i === 0 || d === wd[i - 1] + 1);
  const days = consecutive && wd.length > 2 ? `${DAYS[wd[0]]} a ${DAYS[wd[wd.length - 1]]}` : names.join(", ");
  return `${days}, ${b.open} a ${b.close} hrs`;
}
function selectBranch(id) {
  BRANCH = id; sessionStorage.setItem("sb_branch", id);
  $("#gate").hidden = true; document.body.classList.remove("no-scroll");
  resetBooking();
  renderAll();
  window.scrollTo({ top: 0 });
}
function showGate() { renderGate(); $("#gate").hidden = false; document.body.classList.add("no-scroll"); }
$("#branchPill").onclick = showGate;

/* ============ RENDER GENERAL ============ */
function renderAll() {
  const br = SB.branch(BRANCH); if (!br) return showGate();
  const s = SB.s;
  $("#branchPillName").textContent = br.name;
  $("#heroBranch").textContent = "Sucursal " + br.name;
  $("#heroTitle").textContent = s.heroTitle;
  $("#heroSubtitle").textContent = s.heroSubtitle;
  $("#heroMedia").innerHTML = imgTag(s.heroImage, "SkinBody Spa");
  $("#heroInfo").innerHTML = `
    <li>${icon("pin")}<span>${esc(br.address)} · <a href="${esc(br.mapUrl)}" target="_blank" rel="noopener">Cómo llegar</a></span></li>
    <li>${icon("clock")}<span>${hoursText(br)}</span></li>`;
  $("#depositNote").textContent = money(s.depositAmount);
  renderPromos(); renderCatTabs(); renderServices(); renderAbout(); renderGallery(); renderReviews(); renderContact(); renderBooking();
  $("#footerYear").textContent = `© ${new Date().getFullYear()} ${s.spaName}`;
  const wl = waLink(); $("#waFloat").href = wl; $("#waBig").href = wl;
}
function renderNextSlot() {} // (la portada ya no muestra la próxima hora)

function renderPromos() {
  const list = SB.data.promotions.filter(p => p.active && p.branches.includes(BRANCH));
  $("#promociones").hidden = !list.length;
  $("#promoGrid").innerHTML = list.map(p => `
    <article class="promo">
      <div class="promo-img">${imgTag(p.image, p.title)}</div>
      <div class="promo-body"><span class="promo-tag">Promoción</span><h3>${esc(p.title)}</h3><p>${esc(p.description)}</p>
      <a href="#agendar" class="link">Reservar</a></div>
    </article>`).join("");
}

/* ============ SERVICIOS ============ */
function renderCatTabs() {
  const cats = SB.data.categories.filter(c => SB.servicesForBranch(BRANCH, c.id).length);
  if (!cats.some(c => c.id === CAT) && cats[0]) CAT = cats[0].id;
  $("#catTabs").innerHTML = cats.map(c => `<button class="tab ${c.id === CAT ? "active" : ""}" data-cat="${c.id}">${esc(c.name)}</button>`).join("");
  $$("#catTabs .tab").forEach(t => t.onclick = () => { CAT = t.dataset.cat; renderCatTabs(); renderServices(); });
  $("#catDesc").textContent = SB.category(CAT)?.description || "";
}
const durText = s => `${s.duration} min${Number(s.sessions) > 1 ? ` · ${s.sessions} sesiones` : ""}`;
const priceHtml = s => `${s.promoPrice ? `<s>${money(s.price)}</s> ` : ""}${money(s.promoPrice || s.price)}`;
function renderServices() {
  const list = SB.servicesForBranch(BRANCH, CAT);
  $("#serviceGrid").innerHTML = list.length ? list.map(s => `
    <article class="service-card">
      <button class="service-img" data-detail="${s.id}" aria-label="Ver detalle de ${esc(s.name)}">${imgTag(s.image, s.name)}</button>
      <div class="service-body">
        <h3>${esc(s.name)}</h3>
        <p class="muted">${esc(s.description)}</p>
        <div class="service-meta"><span>${durText(s)}</span><span class="price">${priceHtml(s)}</span></div>
        <div class="service-actions">
          <button class="link-btn" data-detail="${s.id}">Ver detalle</button>
          <button class="btn btn-primary btn-sm" data-book="${s.id}">Reservar</button>
        </div>
      </div>
    </article>`).join("") : `<p class="muted center">No hay servicios de esta categoría en ${esc(SB.branch(BRANCH).name)}.</p>`;
  $$("[data-book]").forEach(b => b.onclick = () => startBookingWith(b.dataset.book));
  $$("[data-detail]").forEach(b => b.onclick = () => serviceDetail(b.dataset.detail));
}
function serviceDetail(id) {
  const s = SB.service(id);
  openModal(`
    <button class="modal-close" data-close aria-label="Cerrar">${icon("x", 20)}</button>
    <div class="detail-img">${imgTag(s.image, s.name)}</div>
    <div class="detail-body">
      <p class="eyebrow">${esc(SB.category(s.category)?.name || "")}</p>
      <h2>${esc(s.name)}</h2>
      <p class="muted">${esc(s.description)}</p>
      ${s.includes?.length ? `<h4>Incluye</h4><ul class="includes">${s.includes.map(i => `<li>${esc(i)}</li>`).join("")}</ul>` : ""}
      <div class="detail-meta"><span>${durText(s)}</span><span class="price">${priceHtml(s)}</span></div>
      <button class="btn btn-primary btn-block" id="detailBook">Reservar este servicio</button>
    </div>`, "wide");
  $("#detailBook").onclick = () => { closeModal(); startBookingWith(id); };
}

/* ============ NOSOTRAS / EQUIPO ============ */
function renderAbout() {
  $("#aboutMedia").innerHTML = imgTag(SB.s.aboutImage, "Nuestras instalaciones");
  $("#aboutText").textContent = SB.s.aboutText;
  $("#team").innerHTML = SB.prosForBranch(BRANCH).map(p => `
    <div class="team-card">
      <div class="avatar">${imgTag(p.photo, p.name)}</div>
      <div><strong>${esc(p.name)}</strong><small>${esc(p.title)}</small></div>
    </div>`).join("");
}

/* ============ GALERÍA ============ */
function renderGallery() {
  const list = SB.data.gallery.slice(0, 6);
  $("#galeria").hidden = !list.length;
  $("#gallery").innerHTML = list.map(g => `<figure class="gal-item" data-img="${g.id}">${imgTag(g.image, g.title)}</figure>`).join("");
  $$(".gal-item").forEach(f => f.onclick = () => {
    const g = SB.data.gallery.find(x => x.id === f.dataset.img);
    openModal(`<button class="modal-close" data-close aria-label="Cerrar">${icon("x", 20)}</button>${imgTag(g.image, g.title, "full")}${g.title ? `<p class="center">${esc(g.title)}</p>` : ""}`, "image");
  });
}

/* ============ RESEÑAS ============ */
const starsHtml = n => `<span class="stars" aria-label="${n} de 5">${"★".repeat(n)}<span class="off">${"★".repeat(5 - n)}</span></span>`;
function renderReviews() {
  const list = SB.data.reviews.filter(r => r.approved);
  const avg = list.length ? list.reduce((a, r) => a + Number(r.rating), 0) / list.length : 0;
  $("#reviewsAvg").innerHTML = list.length ? `${starsHtml(Math.round(avg))} ${avg.toFixed(1).replace(".", ",")} de 5 · ${list.length} reseña${list.length === 1 ? "" : "s"}` : "";
  $("#reviews").innerHTML = list.slice(-3).reverse().map(r => `
    <blockquote class="review">
      ${starsHtml(Number(r.rating))}
      <p>${esc(r.text)}</p>
      <footer><strong>${esc(r.name)}</strong>${r.service ? `<span>${esc(r.service)}</span>` : ""}</footer>
    </blockquote>`).join("") || `<p class="muted center">Aún no hay reseñas.</p>`;
}
function renderStars() {
  $("#starsInput").innerHTML = [1, 2, 3, 4, 5].map(n => `<button type="button" data-n="${n}" class="${n <= reviewRating ? "on" : ""}" aria-label="${n} estrellas">★</button>`).join("");
  $$("#starsInput button").forEach(b => b.onclick = () => { reviewRating = +b.dataset.n; renderStars(); });
}
$("#writeReview").onclick = () => {
  reviewRating = 5;
  openModal(`
    <button class="modal-close" data-close aria-label="Cerrar">${icon("x", 20)}</button>
    <div class="detail-body">
      <h2>Escribir una reseña</h2>
      <form id="reviewForm" class="form">
        <label>Tu nombre<input name="name" required maxlength="40"></label>
        <label>Tratamiento<select name="service"><option value="">Selecciona</option>${SB.data.services.filter(s => s.active).map(s => `<option>${esc(s.name)}</option>`).join("")}</select></label>
        <label>Calificación<div class="stars-input" id="starsInput"></div></label>
        <label>Comentario<textarea name="text" required maxlength="500" rows="3"></textarea></label>
        <button class="btn btn-primary btn-block" type="submit">Enviar reseña</button>
      </form>
    </div>`, "narrow");
  renderStars();
  $("#reviewForm").onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const rv = { name: f.get("name").trim(), service: f.get("service"), rating: reviewRating, text: f.get("text").trim() };
    if (REMOTE()) {
      try { await SB.api("POST", "api/reviews", rv); } catch (err) { return toast(err.message); }
    } else {
      SB.data.reviews.push(Object.assign({ id: SB.uid("rev"), approved: !!SB.s.reviewsAutoPublish, source: "web" }, rv));
      SB.save();
    }
    closeModal(); renderReviews();
    toast(SB.s.reviewsAutoPublish ? "Gracias por tu reseña." : "Gracias. Publicaremos tu reseña después de revisarla.");
  };
};

/* ============ CONTACTO ============ */
function socialLinks() {
  const s = SB.s, out = [];
  if (s.instagram) out.push(`<a href="${esc(s.instagram)}" target="_blank" rel="noopener" aria-label="Instagram"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg></a>`);
  if (s.facebook) out.push(`<a href="${esc(s.facebook)}" target="_blank" rel="noopener" aria-label="Facebook"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M14 8h3V4h-3c-2.8 0-4 1.8-4 4.2V10H7v4h3v8h4v-8h3l1-4h-4V8.6c0-.4.3-.6.6-.6z"/></svg></a>`);
  if (s.tiktok) out.push(`<a href="${esc(s.tiktok)}" target="_blank" rel="noopener" aria-label="TikTok"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M16.6 3c.4 2.2 1.8 3.7 4 3.9v3.4c-1.5 0-2.9-.4-4-1.1v6.3c0 3.3-2.6 5.5-5.6 5.5S5.4 18.7 5.4 15.6c0-3.4 3-5.9 6.5-5.3v3.5c-1.5-.4-3 .5-3 1.9 0 1.1.9 2 2.1 2 1.3 0 2.2-.8 2.2-2.5V3h3.4z"/></svg></a>`);
  if (s.email) out.push(`<a href="mailto:${esc(s.email)}" aria-label="Correo"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg></a>`);
  return out.join("");
}
function renderContact() {
  $("#contactGrid").innerHTML = SB.data.branches.map(b => `
    <div class="contact-card ${b.id === BRANCH ? "current" : ""}">
      <h3>${esc(b.name)}</h3>
      <p>${icon("pin", 16)} ${esc(b.address)}</p>
      <p>${icon("clock", 16)} ${hoursText(b)}</p>
      <a href="${esc(b.mapUrl)}" target="_blank" rel="noopener" class="link light">Ver en el mapa</a>
    </div>`).join("");
  $("#socials").innerHTML = socialLinks();
}

/* =====================================================================
   3. AGENDA ONLINE — asistente paso a paso
   ===================================================================== */
function resetBooking() {
  clearInterval(holdTimer);
  const t = new Date();
  bk = { step: 1, cat: CAT, serviceId: null, proId: null, date: null, time: null, month: new Date(t.getFullYear(), t.getMonth(), 1), name: "", phone: "", email: "", bookingId: null };
}
function startBookingWith(serviceId) {
  if (bk.step === 5 && bk.bookingId) return toast("Termina o cancela la reserva en curso primero");
  resetBooking();
  bk.serviceId = serviceId; bk.cat = SB.service(serviceId).category; bk.step = 2;
  renderBooking();
  document.getElementById("agendar").scrollIntoView({ behavior: "smooth" });
}
function goStep(n) { bk.step = n; renderBooking(); $("#booking").scrollIntoView({ behavior: "smooth", block: "start" }); }

function renderBooking() {
  if (!bk) resetBooking();
  $$("#bkSteps li").forEach(li => {
    const n = +li.dataset.step;
    li.className = n === bk.step ? "active" : n < bk.step ? "done" : "";
    li.onclick = () => { if (n < bk.step && bk.step < 5) goStep(n); };
  });
  const fn = { 1: stepService, 2: stepPro, 3: stepDate, 4: stepData, 5: stepPay, 6: stepDone }[bk.step];
  fn();
  renderSummary();
}

function renderSummary() {
  const br = SB.branch(BRANCH), sv = bk.serviceId && SB.service(bk.serviceId);
  const pro = bk.proId && bk.proId !== "any" ? SB.pro(bk.proId)?.name : bk.proId === "any" ? "Cualquier profesional" : "—";
  const price = sv ? Number(sv.promoPrice || sv.price) : 0;
  $("#bkSummary").innerHTML = `
    <h4>Tu reserva</h4>
    <dl>
      <dt>Sucursal</dt><dd>${esc(br.name)} <button class="link-btn" onclick="showGate()">cambiar</button></dd>
      <dt>Servicio</dt><dd>${sv ? esc(sv.name) : "—"}</dd>
      <dt>Profesional</dt><dd>${esc(pro)}</dd>
      <dt>Fecha</dt><dd>${bk.date ? fmtDate(bk.date) : "—"}</dd>
      <dt>Hora</dt><dd>${bk.time ? bk.time + " hrs" : "—"}</dd>
    </dl>
    ${sv ? `<div class="sum-total">
      <div><span>Valor tratamiento</span><strong>${money(price)}</strong></div>
      <div><span>Abono para reservar</span><strong>${money(SB.s.depositAmount)}</strong></div>
      <div class="saldo"><span>Saldo a pagar en el spa</span><strong>${money(Math.max(0, price - SB.s.depositAmount))}</strong></div>
    </div>` : ""}
    <p class="tiny muted">${esc(br.address)}</p>`;
}

/* Paso 1: servicio */
function stepService() {
  $("#bkMain").innerHTML = `
    <h3>¿Qué servicio deseas?</h3>
    <div class="tabs small">${SB.data.categories.map(c => `<button class="tab ${c.id === bk.cat ? "active" : ""}" data-c="${c.id}">${esc(c.name)}</button>`).join("")}</div>
    <div class="pick-list">${SB.servicesForBranch(BRANCH, bk.cat).map(s => `
      <button class="pick ${s.id === bk.serviceId ? "selected" : ""}" data-s="${s.id}">
        <div class="pick-thumb">${imgTag(s.image, s.name)}</div>
        <div class="pick-info"><strong>${esc(s.name)}</strong><small>${esc(s.type || "")} · ${s.duration} min${Number(s.sessions) > 1 ? ` · ${s.sessions} sesiones` : ""}</small></div>
        <span class="price">${money(s.promoPrice || s.price)}</span>
      </button>`).join("")}</div>`;
  $$("#bkMain [data-c]").forEach(b => b.onclick = () => { bk.cat = b.dataset.c; stepService(); });
  $$("#bkMain [data-s]").forEach(b => b.onclick = () => { bk.serviceId = b.dataset.s; bk.date = bk.time = null; goStep(2); });
}

/* Paso 2: profesional */
function stepPro() {
  const pros = SB.prosForBranch(BRANCH);
  $("#bkMain").innerHTML = `
    <h3>Elige tu profesional</h3>
    <div class="pick-list">
      <button class="pick ${bk.proId === "any" ? "selected" : ""}" data-p="any">
        <div class="pick-thumb icon">${icon("users", 26)}</div>
        <div class="pick-info"><strong>Cualquier profesional</strong><small>Más horarios disponibles</small></div>
      </button>
      ${pros.map(p => `
      <button class="pick ${p.id === bk.proId ? "selected" : ""}" data-p="${p.id}">
        <div class="pick-thumb round">${imgTag(p.photo, p.name)}</div>
        <div class="pick-info"><strong>${esc(p.name)}</strong><small>${esc(p.title)}</small></div>
      </button>`).join("")}
    </div>
    <div class="step-nav"><button class="btn btn-outline btn-sm" id="back">Volver</button></div>`;
  $$("#bkMain [data-p]").forEach(b => b.onclick = () => { bk.proId = b.dataset.p; bk.date = bk.time = null; goStep(3); });
  $("#back").onclick = () => goStep(1);
}

/* Paso 3: fecha y hora */
function stepDate() {
  const m = bk.month, y = m.getFullYear(), mo = m.getMonth();
  const first = new Date(y, mo, 1), days = new Date(y, mo + 1, 0).getDate();
  const offset = (first.getDay() + 6) % 7; // semana parte en lunes
  const today = todayStr(), maxDate = addDays(today, 90);
  let cells = "";
  for (let i = 0; i < offset; i++) cells += `<span></span>`;
  for (let d = 1; d <= days; d++) {
    const ds = toDateStr(new Date(y, mo, d));
    const ok = ds >= today && ds <= maxDate && SB.slots(BRANCH, bk.serviceId, bk.proId, ds).length > 0;
    cells += `<button class="day ${ok ? "ok" : ""} ${ds === bk.date ? "selected" : ""} ${ds === today ? "today" : ""}" ${ok ? "" : "disabled"} data-d="${ds}">${d}</button>`;
  }
  const slots = bk.date ? SB.slots(BRANCH, bk.serviceId, bk.proId, bk.date) : [];
  const now = new Date(), canPrev = y > now.getFullYear() || mo > now.getMonth();
  $("#bkMain").innerHTML = `
    <h3>Elige fecha y hora</h3>
    <div class="date-time">
      <div class="calendar">
        <div class="cal-head">
          <button class="cal-nav" id="prevM" ${canPrev ? "" : "disabled"}>‹</button>
          <strong>${MONTHS[mo]} ${y}</strong>
          <button class="cal-nav" id="nextM">›</button>
        </div>
        <div class="cal-grid cal-dow">${["L", "M", "M", "J", "V", "S", "D"].map(d => `<span>${d}</span>`).join("")}</div>
        <div class="cal-grid">${cells}</div>
        <p class="tiny muted"><span class="dot ok"></span> Días con horas disponibles</p>
      </div>
      <div class="slots">
        ${bk.date ? `<p class="slot-title">${fmtDate(bk.date)}</p>
          ${slots.length ? `<div class="slot-grid">${slots.map(s => `<button class="slot ${s.time === bk.time ? "selected" : ""}" data-t="${s.time}">${s.time}</button>`).join("")}</div>`
          : `<p class="muted">No quedan horas disponibles este día.</p>`}`
        : `<p class="muted">Selecciona un día en el calendario para ver los horarios disponibles.</p>`}
      </div>
    </div>
    <div class="step-nav">
      <button class="btn btn-outline btn-sm" id="back">Volver</button>
      <button class="btn btn-primary btn-sm" id="next" ${bk.time ? "" : "disabled"}>Continuar</button>
    </div>`;
  $("#prevM").onclick = () => { bk.month = new Date(y, mo - 1, 1); stepDate(); };
  $("#nextM").onclick = () => { bk.month = new Date(y, mo + 1, 1); stepDate(); };
  $$("#bkMain .day.ok").forEach(b => b.onclick = () => { bk.date = b.dataset.d; bk.time = null; stepDate(); renderSummary(); });
  $$("#bkMain .slot").forEach(b => b.onclick = () => { bk.time = b.dataset.t; stepDate(); renderSummary(); });
  $("#back").onclick = () => goStep(2);
  $("#next").onclick = () => goStep(4);
}

/* Paso 4: datos de la clienta */
const REMOTE = () => SB.mode === "remote";
const curBooking = () => bk.booking || SB.data.bookings.find(x => x.id === bk.bookingId);
const saveBk = () => sessionStorage.setItem("sb_bk", JSON.stringify(bk));

function stepData() {
  $("#bkMain").innerHTML = `
    <h3>Tus datos</h3>
    <form class="form" id="dataForm">
      <label>Nombre y apellido<input name="name" required minlength="2" maxlength="80" value="${esc(bk.name)}" autocomplete="name"></label>
      <label>Teléfono<input name="phone" required type="tel" value="${esc(bk.phone)}" placeholder="+56 9 1234 5678" autocomplete="tel" pattern="[0-9+ ]{8,16}"></label>
      <label>Correo electrónico<input name="email" required type="email" value="${esc(bk.email)}" autocomplete="email"></label>
      <label class="check"><input type="checkbox" required> Acepto pagar un abono de ${money(SB.s.depositAmount)} para confirmar. Se descuenta del total.</label>
      <div class="step-nav">
        <button type="button" class="btn btn-outline btn-sm" id="back">Volver</button>
        <button class="btn btn-primary btn-sm" id="toPay">Continuar al pago</button>
      </div>
    </form>`;
  $("#back").onclick = () => goStep(3);
  $("#dataForm").onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    bk.name = f.get("name"); bk.phone = f.get("phone"); bk.email = f.get("email");
    const payload = { branchId: BRANCH, serviceId: bk.serviceId, proId: bk.proId, date: bk.date, start: bk.time, name: bk.name, phone: bk.phone, email: bk.email };
    let r;
    const btn = $("#toPay"); btn.disabled = true; btn.textContent = "Reservando horario…";
    if (REMOTE()) { try { r = await SB.api("POST", "api/hold", payload); } catch (err) { r = { error: err.message, conflict: err.status === 409 }; } }
    else r = SB.createHold(payload);
    if (r.error) {
      toast(r.error, 6000); btn.disabled = false; btn.textContent = "Continuar al pago";
      if (!REMOTE() || r.conflict) { if (REMOTE()) await refreshPublic(true); bk.time = null; return goStep(3); }
      return;
    }
    bk.bookingId = r.booking.id; bk.booking = r.booking; bk.methods = REMOTE() ? (r.methods || {}) : {};
    saveBk();
    goStep(5);
  };
}

/* Paso 5: abono (la hora queda bloqueada temporalmente mientras paga) */
function stepPay() {
  const b = curBooking();
  if (bk.payResult) return stepPayResult(b);
  const sv = SB.service(b.serviceId), pro = SB.pro(b.proId);
  const opts = payOptions();
  $("#bkMain").innerHTML = `
    <h3>Paga tu abono para confirmar</h3>
    <div class="hold-box">
      ${icon("clock")}<p>Te guardamos este horario por <strong id="countdown">--:--</strong>. Si no pagas, se libera.</p>
    </div>
    <div class="pay-card">
      <p><strong>${esc(sv.name)}</strong><br>${fmtDate(b.date)} · ${b.start} hrs · con ${esc(pro.name)}</p>
      <div class="pay-row"><span>Valor del tratamiento</span><span>${money(b.price)}</span></div>
      <div class="pay-row"><span>Abono a pagar ahora</span><strong>${money(b.deposit)}</strong></div>
      <div class="pay-row"><span>Saldo a pagar en el spa</span><span>${money(Math.max(0, b.price - b.deposit))}</span></div>
    </div>
    <div class="pay-choose">
      <p class="pay-choose-t">Medio de pago</p>
      ${opts.map((o, i) => `
      <label class="pay-opt">
        <input type="radio" name="payWith" value="${o.id}" ${i === 0 ? "checked" : ""}>
        <span class="pay-opt-box">
          <span class="pay-logo ${o.id}">${o.logo}</span>
          <span class="pay-opt-txt"><strong>${o.name}</strong><small>${o.desc}</small></span>
          <span class="pay-radio"></span>
        </span>
      </label>`).join("")}
      ${opts.length ? `<button class="btn btn-primary btn-block btn-pay" id="payBtn">Pagar ${money(b.deposit)}</button>` : ""}
      <p class="tiny muted center">${!REMOTE() ? "Para pagar, abre el sitio con INICIAR-SITIO.bat."
        : !opts.length ? "El pago online no está disponible en este momento. Escríbenos por WhatsApp para agendar."
        : "Pagarás en el sitio seguro del medio de pago. Tu reserva se confirma al aprobarse."}</p>
    </div>
    <div class="step-nav"><button class="btn btn-outline btn-sm" id="cancelHold">Cancelar y elegir otro horario</button></div>`;
  if ($("#payBtn")) $("#payBtn").onclick = async () => {
    if (!REMOTE()) return needServer();
    const via = ($("input[name=payWith]:checked") || {}).value || "webpay";
    const btn = $("#payBtn"); btn.disabled = true; btn.textContent = `Conectando con ${via === "webpay" ? "Webpay" : "Mercado Pago"}…`;
    try {
      const r = await SB.api("POST", `api/pay/${b.id}/${via}`);
      bk.via = via; saveBk();
      if (via === "webpay") {
        // Webpay Plus exige enviar el token por POST al formulario de Transbank
        const f = document.createElement("form");
        f.method = "POST"; f.action = r.url;
        f.innerHTML = `<input type="hidden" name="token_ws" value="${esc(r.token)}">`;
        document.body.appendChild(f); f.submit();
      } else location.href = r.url;
    } catch (e) {
      toast(e.message || "No pudimos conectar con el medio de pago.", 7000);
      btn.disabled = false; btn.textContent = `Pagar ${money(b.deposit)}`;
      if (e.status === 409) { clearInterval(holdTimer); clearBookingRef(); await refreshPublic(true); goStep(3); }
    }
  };
  $("#cancelHold").onclick = async () => {
    clearInterval(holdTimer);
    if (REMOTE()) { try { await SB.api("POST", `api/hold/${b.id}/cancel`); } catch (e) {} await refreshPublic(true); }
    else SB.cancelHold(b.id);
    clearBookingRef(); goStep(3);
  };
  clearInterval(holdTimer);
  const tick = async () => {
    const left = b.holdUntil - Date.now();
    if (left <= 0) {
      clearInterval(holdTimer); SB.housekeeping(); closeModal();
      clearBookingRef();
      toast("El tiempo para pagar expiró y el horario fue liberado. Elige un nuevo horario.", 6000);
      if (REMOTE()) await refreshPublic(true);
      return goStep(3);
    }
    const el = $("#countdown"); if (el) el.textContent = `${pad(Math.floor(left / 60000))}:${pad(Math.floor(left / 1000) % 60)}`;
  };
  tick(); holdTimer = setInterval(tick, 1000);
}
function clearBookingRef() { bk.bookingId = null; bk.booking = null; bk.methods = null; bk.time = null; sessionStorage.removeItem("sb_bk"); }

/* medios de pago disponibles (Webpay primero: el más usado en Chile) */
const LOGO_WEBPAY = `<svg viewBox="0 0 92 28" aria-label="Webpay"><text x="0" y="20" font-family="Arial, sans-serif" font-size="19" font-weight="700" fill="#d5006d">web</text><text x="38" y="20" font-family="Arial, sans-serif" font-size="19" font-weight="700" fill="#1f1f1f">pay</text></svg>`;
const LOGO_MP = `<svg viewBox="0 0 92 28" aria-label="Mercado Pago"><ellipse cx="14" cy="14" rx="13" ry="9" fill="#00b1ea"/><path d="M6 14c3-3 5-3 8 0s5 3 8 0" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/><text x="31" y="12" font-family="Arial, sans-serif" font-size="9.5" font-weight="700" fill="#2d3277">mercado</text><text x="31" y="23" font-family="Arial, sans-serif" font-size="9.5" font-weight="700" fill="#2d3277">pago</text></svg>`;
function payOptions() {
  // sin servidor se muestran las opciones, pero al pagar se explica cómo iniciar el servidor
  const m = REMOTE() ? (bk.methods || {}) : { webpay: true, mp: true }, out = [];
  if (m.webpay) out.push({ id: "webpay", logo: LOGO_WEBPAY, name: "Webpay", desc: "Débito (Redcompra), crédito y prepago" });
  if (m.mp) out.push({ id: "mp", logo: LOGO_MP, name: "Mercado Pago", desc: "Tarjetas o saldo en tu cuenta Mercado Pago" });
  return out;
}

/* Abierto con doble clic (sin servidor): no hay forma segura de cobrar */
async function needServer() {
  let up = false;
  try { up = (await fetch("http://localhost:3000/api/ping", { cache: "no-store" })).ok; } catch (e) {}
  openModal(`
    <div class="need-server">
      <div class="ns-ico">${icon("lock", 30)}</div>
      <h3>Para pagar, abre el sitio con el servidor</h3>
      <p>Abriste la página con doble clic sobre <b>index.html</b>. Así el navegador no puede conectarse con Webpay ni Mercado Pago (las claves de pago deben estar protegidas en el servidor).</p>
      ${up ? `<a class="btn btn-primary btn-block" href="http://localhost:3000/#agendar">Abrir el sitio con pagos reales →</a>`
           : `<ol><li>En la carpeta del sitio, haz doble clic en <b>INICIAR-SITIO.bat</b>.</li><li>Se abrirá el navegador en <b>http://localhost:3000</b>.</li><li>Reserva de nuevo y al pagar serás redirigida a Webpay o Mercado Pago.</li></ol>`}
      <button class="btn btn-outline btn-block" data-close>Entendido</button>
    </div>`, "narrow");
}

/* Resultado del pago con Webpay (rechazado, anulado o con error).
   El pago aprobado se muestra en el paso 6 (confirmación). */
const WP_MSG = {
  rechazado: ["Pago rechazado", "Webpay no autorizó el pago. No se realizó ningún cobro."],
  anulado: ["Pago anulado", "Anulaste el pago en Webpay. No se realizó ningún cobro."],
  tiempo: ["Pago no completado", "Se acabó el tiempo para pagar en Webpay. No se realizó ningún cobro."],
  error: ["No pudimos confirmar el pago", "Hubo un problema al comunicarnos con Webpay. Si se descontó dinero de tu cuenta, escríbenos por WhatsApp."]
};
function stepPayResult(b) {
  const [title, text] = WP_MSG[bk.payResult] || WP_MSG.rechazado;
  const wp = b.webpay || {};
  const canRetry = b.status === "pending" && b.holdUntil > Date.now();
  $("#bkMain").innerHTML = `
    <div class="done">
      <div class="done-icon fail">${icon("x", 30)}</div>
      <h3>${title}</h3>
      <p>${text}</p>
      <div class="pay-card">
        <div class="pay-row"><span>Orden de compra</span><strong>${esc(wp.buyOrder || "—")}</strong></div>
        <div class="pay-row"><span>Monto</span><strong>${money(wp.amount ?? b.deposit)}</strong></div>
        <div class="pay-row"><span>Estado</span><span>${esc(title)}</span></div>
      </div>
      ${canRetry ? `<p class="muted">Tu horario sigue reservado unos minutos: puedes intentarlo de nuevo.</p>` : `<p class="muted">El horario fue liberado. Por favor elige uno nuevo.</p>`}
      <div class="step-nav" style="justify-content:center;gap:.6rem">
        ${canRetry ? `<button class="btn btn-primary btn-sm" id="retryPay">Intentar nuevamente</button>` : ""}
        <button class="btn btn-outline btn-sm" id="otherSlot">Elegir otro horario</button>
      </div>
    </div>`;
  if ($("#retryPay")) $("#retryPay").onclick = () => { bk.payResult = null; saveBk(); renderBooking(); };
  $("#otherSlot").onclick = async () => {
    clearInterval(holdTimer); bk.payResult = null;
    if (canRetry) { try { await SB.api("POST", `api/hold/${b.id}/cancel`); } catch (e) {} }
    await refreshPublic(true); clearBookingRef(); goStep(3);
  };
}

/* Paso 6: confirmación */
function stepDone() {
  const b = curBooking();
  const sv = SB.service(b.serviceId), pro = SB.pro(b.proId), br = SB.branch(b.branchId);
  const conflict = b.status === "paid_conflict";
  $$("#bkSteps li").forEach(li => li.className = "done");
  $("#bkMain").innerHTML = `
    <div class="done">
      <div class="done-icon ${conflict ? "warn" : ""}">${conflict ? icon("alert", 30) : icon("check", 30)}</div>
      <h3>${conflict ? "Recibimos tu pago" : "¡Tu reserva está confirmada!"}</h3>
      ${conflict ? `<p>Tu pago llegó después del tiempo límite y el horario fue tomado por otra persona. <strong>Te contactaremos para reagendar tu hora o devolver tu abono.</strong></p>` : ""}
      <p>Código de reserva: <strong>${b.code}</strong></p>
      <div class="pay-card">
        <p><strong>${esc(sv.name)}</strong></p>
        <p>${fmtDate(b.date)}, ${b.start} hrs</p>
        <p>Con ${esc(pro.name)}</p>
        <p class="muted">${esc(br.name)}, ${esc(br.address)}</p>
        ${b.webpay && b.webpay.approved ? `
        <div class="pay-row"><span>Pago</span><strong>Aprobado · Webpay</strong></div>
        <div class="pay-row"><span>Orden de compra</span><strong>${esc(b.webpay.buyOrder)}</strong></div>
        <div class="pay-row"><span>Monto pagado</span><strong>${money(b.webpay.amount)}</strong></div>
        ${b.webpay.authorizationCode ? `<div class="pay-row"><span>Código de autorización</span><span>${esc(b.webpay.authorizationCode)}</span></div>` : ""}
        ${b.webpay.paymentType ? `<div class="pay-row"><span>Medio</span><span>${esc(b.webpay.paymentType)}${b.webpay.card ? " ****" + esc(b.webpay.card) : ""}</span></div>` : ""}` : ""}
        <div class="pay-row"><span>Abono pagado</span><strong>${money(b.paid)}</strong></div>
        <div class="pay-row"><span>Saldo a pagar en el spa</span><strong>${money(Math.max(0, b.price - b.paid))}</strong></div>
      </div>
      ${conflict ? "" : `<p class="muted">Te enviamos la confirmación a <strong>${esc(b.email)}</strong> y te recordaremos tu cita un día antes.</p>`}
      <p class="muted tiny">¿Necesitas cambiar tu hora? Escríbenos por <a href="${waLink("Hola, necesito ayuda con mi reserva " + b.code)}" target="_blank" rel="noopener">WhatsApp</a>.</p>
      <button class="btn btn-primary" id="newBk">Agendar otra hora</button>
    </div>`;
  $("#newBk").onclick = () => { resetBooking(); renderBooking(); };
}

/* ---------------------------------------------------------------------
   Regreso desde el medio de pago:
   - Webpay:       index.html?bk=ID&medio=webpay&estado=aprobado|rechazado|anulado|tiempo|error
                   (el servidor ya hizo Transaction.commit antes de redirigir)
   - Mercado Pago: index.html?bk=ID&payment_id=...&status=...
--------------------------------------------------------------------- */
async function handlePaymentReturn() {
  const q = new URLSearchParams(location.search), id = q.get("bk");
  if (!id && q.get("medio") === "webpay" && q.get("estado") === "error") {
    history.replaceState(null, "", location.pathname + "#agendar");
    toast("No pudimos identificar tu pago con Webpay. Si se descontó dinero, escríbenos por WhatsApp.", 9000);
    return false;
  }
  if (!id || !REMOTE()) return false;
  history.replaceState(null, "", location.pathname + "#agendar");
  let saved = null;
  try { saved = JSON.parse(sessionStorage.getItem("sb_bk") || "null"); } catch (e) {}
  const params = new URLSearchParams();
  ["payment_id", "collection_id", "status", "collection_status"].forEach(k => { if (q.get(k)) params.set(k, q.get(k)); });
  let r;
  try { r = await SB.api("GET", `api/booking/${encodeURIComponent(id)}?${params}`); }
  catch (e) { toast("No pudimos verificar tu pago. Si se descontó el dinero, escríbenos por WhatsApp.", 8000); return false; }
  const b = r.booking;
  BRANCH = b.branchId; sessionStorage.setItem("sb_branch", BRANCH);
  $("#gate").hidden = true; document.body.classList.remove("no-scroll");
  await refreshPublic(true);
  resetBooking();
  if (saved) Object.assign(bk, saved, { month: new Date(saved.month) });
  Object.assign(bk, { serviceId: b.serviceId, proId: bk.proId || b.proId, date: b.date, time: b.start, bookingId: b.id, booking: b, payResult: null });
  renderAll();
  const viaWebpay = q.get("medio") === "webpay", est = q.get("estado");
  if (b.status === "confirmed" || b.status === "completed" || b.status === "paid_conflict") {
    sessionStorage.removeItem("sb_bk"); goStep(6);
  } else if (viaWebpay) {
    // pago no aprobado: página de resultado con orden y monto
    if (!bk.methods) { try { const pg = await SB.api("GET", "api/ping"); bk.methods = { webpay: pg.webpay, mp: pg.mp }; } catch (e) {} }
    bk.payResult = est === "aprobado" ? "error" : (est || "rechazado");
    saveBk(); goStep(5);
  } else if (b.status === "pending" && b.holdUntil > Date.now()) {
    if (!bk.methods) { try { const pg = await SB.api("GET", "api/ping"); bk.methods = { webpay: pg.webpay, mp: pg.mp }; } catch (e) {} }
    toast("El pago no se completó o fue rechazado. Puedes intentarlo nuevamente mientras tu horario siga reservado.", 9000);
    goStep(5);
  } else {
    clearBookingRef();
    toast("El pago no se completó y el horario fue liberado. Por favor elige un nuevo horario.", 8000);
    goStep(3);
  }
  return true;
}

/* actualiza disponibilidad desde el servidor */
async function refreshPublic(force) {
  if (!REMOTE()) return;
  if (!force && (!bk || bk.step > 3 || !$("#modal").hidden)) return;
  try { await SB.loadPublic(); } catch (e) { return; }
  if (!force && BRANCH && SB.branch(BRANCH)) { renderBooking(); renderNextSlot(); }
}


/* ============ menú móvil ============ */
$("#menuToggle").onclick = () => $("#mainNav").classList.toggle("open");
$$("#mainNav a").forEach(a => a.onclick = () => $("#mainNav").classList.remove("open"));
window.addEventListener("scroll", () => $(".site-header").classList.toggle("scrolled", scrollY > 40));

/* actualizar si el panel de administración cambia datos en otra pestaña */
window.onStoreChange = () => { if (BRANCH && bk && bk.step < 5) renderAll(); };


/* ============ inicio ============ */
(async () => {
  await SB.init();
  if (REMOTE()) {
    try { await SB.loadPublic(); } catch (e) { toast("No se pudo conectar con el servidor. Intenta recargar la página.", 8000); }
    setInterval(() => refreshPublic(false), 30000);
  }
  resetBooking();
  if (await handlePaymentReturn()) return;
  if (BRANCH && SB.branch(BRANCH)) renderAll(); else showGate();
})();
