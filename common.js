/* Funciones compartidas: datos locales, encabezado, pie, cookies, favoritos, tarjetas y cotizador bancario. */
window.L = (() => {
  const D = window.LOMELI_DATA;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const money = n => new Intl.NumberFormat('es-MX', {style: 'currency', currency: 'MXN', maximumFractionDigits: 0}).format(n);
  const num = n => Number(n || 0).toLocaleString('es-MX');
  const wa = m => 'https://wa.me/' + D.whatsapp + '?text=' + encodeURIComponent(m);
  /* Mismo mensaje por correo: abre el correo del cliente ya escrito para Lomelí (mailto, sin cuentas ni costo). */
  const mail = (asunto, m) => 'mailto:' + D.correo + '?subject=' + encodeURIComponent(asunto) + '&body=' + encodeURIComponent(m);
  const params = () => new URLSearchParams(location.search);
  const KEYS = {inv: 'lomeli-inventory-v3', fav: 'lomeli-favorites-v1', acc: 'lomeli-account-v1', citas: 'lomeli-citas-v1', pre: 'lomeli-ventas-v1', leads: 'lomeli-leads-v1', alerts: 'lomeli-alerts-v1', cookies: 'lomeli-cookies-v1'};
  function get(key, fallback) { try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback } catch { return fallback } }
  function put(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true } catch { alert('No se pudo guardar. El almacenamiento del navegador está lleno o no está disponible.'); return false } }
  /* Texto legal del cotizador: se edita en data.js (credito.legal). */
  const LEGAL = D.credito.legal;

  /* Servidor (lomeli-api, carpeta backend/). AQUÍ se cambia la dirección: '' = mismo sitio que las páginas
     (lo normal con `npm run dev` en backend/), o la dirección completa terminada en "/" (ej. 'https://api.lomeli.mx/').
     Si no hay servidor (doble clic en el archivo o GitHub Pages sin backend) todo sigue funcionando como antes, en el navegador. */
  const API_BASE = '';
  const API_ON = !!API_BASE || (/^https?:$/.test(location.protocol) && !/\.github\.io$/.test(location.hostname));
  const apiUrl = p => API_BASE + p;
  /* Llamada a la API. Devuelve {ok, status, data}; offline = true si no hay servidor (no responde o no es lomeli-api). */
  async function api(path, {method = 'GET', body, raw} = {}) {
    if (!API_ON) return {ok: false, offline: true, data: {}};
    try {
      const r = await fetch(apiUrl(path), {method, credentials: API_BASE ? 'include' : 'same-origin', headers: raw ? {'content-type': raw.type} : body ? {'content-type': 'application/json'} : {}, body: raw || (body ? JSON.stringify(body) : undefined)});
      if (!r.headers.get('x-lomeli-api')) return {ok: false, offline: true, status: r.status, data: {}};
      const data = await r.json().catch(() => ({}));
      return {ok: r.ok, status: r.status, data};
    } catch { return {ok: false, offline: true, data: {}} }
  }
  let online = false;

  /* Inventario: se muestra al instante lo último conocido (copia del servidor, cambios locales o data.js) y luego se actualiza con el servidor. */
  const valid = c => c && typeof c.id === 'string' && c.marca && c.modelo && Number.isFinite(c.price);
  const okList = s => Array.isArray(s) && s.length && s.every(valid);
  const API_CACHE = 'lomeli-inventory-api';
  let inventory = (() => { const a = API_ON && get(API_CACHE, null); if (okList(a)) return a; const s = get(KEYS.inv, null); return okList(s) ? s : structuredClone(D.vehicles) })();
  const cars = () => inventory;
  const publicCars = () => inventory.filter(c => c.state === 'Disponible');
  const find = id => inventory.find(c => c.id === id);
  const changed = () => document.dispatchEvent(new Event('lomeli:inventory'));
  function setCars(list, cache) { inventory = list; if (cache) { try { localStorage.setItem(API_CACHE, JSON.stringify(list)) } catch {} } changed() }
  /* L.ready: se cumple cuando ya se intentó leer el inventario del servidor (máximo 5 s). */
  const ready = !API_ON ? Promise.resolve(false) : Promise.race([
    api('api/vehicles').then(r => { if (r.ok && Array.isArray(r.data.vehicles)) { online = true; setCars(r.data.vehicles.filter(valid), true); return true } return false }),
    new Promise(res => setTimeout(() => res(false), 5000))
  ]);
  function saveCars(list) { if (!put(KEYS.inv, list)) return false; inventory = list; changed(); return true }
  function resetCars() { try { localStorage.removeItem(KEYS.inv) } catch {} inventory = structuredClone(D.vehicles); changed() }
  /* Cambios del panel: con servidor se guardan ahí; sin servidor, en este navegador como antes. Devuelven {ok, error}. */
  const fail = r => ({ok: false, error: r.data.error || 'No se pudo guardar en el servidor. Revisa tu conexión.'});
  async function saveCar(car) {
    if (!online) { const ok = saveCars(find(car.id) ? inventory.map(x => x.id === car.id ? car : x) : [car, ...inventory]); return {ok, error: ok ? '' : 'No cupo en el almacenamiento del navegador. Quita algunas fotos.'} }
    const r = await api('api/admin/vehicles/' + encodeURIComponent(car.id), {method: 'PUT', body: car}); if (!r.ok) return fail(r);
    const v = r.data.vehicle; setCars(find(v.id) ? inventory.map(x => x.id === v.id ? v : x) : [v, ...inventory]); return {ok: true};
  }
  async function deleteCar(id) {
    if (!online) return {ok: saveCars(inventory.filter(x => x.id !== id))};
    const r = await api('api/admin/vehicles/' + encodeURIComponent(id), {method: 'DELETE'}); if (!r.ok) return fail(r);
    setCars(inventory.filter(x => x.id !== id)); return {ok: true};
  }
  async function restoreCars() {
    if (!online) { resetCars(); return {ok: true} }
    const r = await api('api/admin/vehicles/restore', {method: 'POST', body: {vehicles: D.vehicles}}); if (!r.ok) return fail(r);
    setCars(r.data.vehicles); return {ok: true};
  }
  /* Panel: lista completa (incluye ocultos) */
  async function loadAdminCars() { const r = await api('api/admin/vehicles'); if (r.ok) { online = true; setCars(r.data.vehicles) } return r }
  /* Sube una foto ya reducida (data:image/jpeg) a R2 y devuelve su ruta fotos/... */
  async function uploadPhoto(dataUrl) {
    if (!online || !String(dataUrl).startsWith('data:')) return dataUrl;
    const blob = await (await fetch(dataUrl)).blob(), r = await api('api/admin/photos', {method: 'POST', raw: blob});
    if (!r.ok) throw new Error(r.data.error || 'No se pudo subir una foto.');
    return r.data.path;
  }
  const name = c => `${c.marca} ${c.modelo}`.trim();
  /* Nombre completo del auto: el título tal cual viene en el catálogo; si no hay, se arma con marca, modelo, versión y año. */
  const fullName = c => (c.title || `${c.marca} ${c.modelo} ${c.version || ''} ${c.year || ''}`).replace(/\s+/g, ' ').trim();
  const isDate = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '');

  /* Siluetas para los iconos de carrocería */
  const SIL = {
    'Sedán': {b: 'M70 272L70 238Q74 216 108 211L205 200Q245 150 300 146L405 146Q452 150 492 200L560 210Q588 216 588 244L588 272Z', x: [178, 478]},
    'SUV': {b: 'M68 274L68 216Q70 194 100 190L168 184L218 124Q228 114 250 114L470 114Q492 114 506 134L542 184L572 191Q592 197 592 226L592 274Z', x: [170, 480]},
    'Pick Up': {b: 'M58 274L58 194L330 194L346 130Q350 119 366 119L462 119Q478 119 488 134L518 184L578 191Q598 196 598 226L598 274Z', x: [152, 500]},
    'Hatchback': {b: 'M84 272L84 162Q86 134 114 132L380 132Q402 132 416 148L466 190L552 198Q580 203 580 233L580 272Z', x: [180, 470]}
  };
  /* Logos de marca: logotipos oficiales en assets/marcas/ (Simple Icons; Cupra de Wikimedia Commons), monocromos en negro.
     Sobre fondo oscuro se muestran en blanco con la clase .inv. Una marca sin archivo se muestra como monograma. */
  const BRANDS = ['Volkswagen', 'Suzuki', 'Cupra', 'Nissan', 'Toyota', 'RAM', 'Chevrolet', 'Kia', 'BMW', 'Mercedes-Benz', 'Honda', 'SEAT'];
  const brandFile = marca => { const key = BRANDS.find(k => k.toLowerCase() === String(marca || '').trim().toLowerCase()); return key ? 'assets/marcas/' + key.toLowerCase() + '.svg' : '' };
  function logo(marca, cls = '') {
    const src = brandFile(marca);
    const inner = src ? `<img src="${src}" alt="${esc(marca)}" loading="lazy">` : `<b aria-label="${esc(marca)}">${esc(String(marca || '?').replace(/[^A-Za-zÁÉÍÓÚÑ]/g, '').slice(0, 2).toUpperCase())}</b>`;
    return `<span class="brandLogo ${cls}">${inner}</span>`;
  }

  /* Imágenes: fotos reales de assets/ o subidas en el panel. Si un auto aún no tiene foto, se muestra el logo de su marca. */
  function placeholder(c) {
    const src = brandFile(c.marca);
    if (src) return src;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400"><rect width="640" height="400" fill="#eef0f3"/><text x="320" y="225" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="64" font-weight="900" fill="#9aa1ab">${esc(String(c.marca || '').toUpperCase())}</text></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  const okPhoto = p => /^(assets\/(catalogo\/)?[\w.-]+\.(webp|png|jpe?g)|fotos\/(catalogo|vehicles)\/[\w.-]+\.(webp|png|jpe?g|mp4|mov|webm)|data:image\/(jpeg|png|webp);base64,)/.test(p || '');
  const isVideo = p => /\.(mp4|mov|webm)$/i.test(p || '');
  /* Fotos guardadas en el servidor (fotos/... y api/admin/archivo/...) se piden a la API */
  const src = p => /^(fotos|api)\//.test(p || '') ? apiUrl(p) : p;
  function photos(c) {
    const real = (c.photos || []).filter(okPhoto).map(p => ({src: src(p), real: true, video: isVideo(p)}));
    return real.length ? real : [{src: placeholder(c), real: false}];
  }
  /* Portada: la primera FOTO (si el auto solo tiene videos, el logo de la marca). */
  const cover = c => photos(c).find(p => !p.video) || {src: placeholder(c), real: false};

  /* Formas de pago de cada auto (catálogo de WhatsApp): crédito bancario, Convenios Lomelí (autofinanciamiento) o remate de contado. */
  const CR = D.credito, CV = D.convenios;
  const AUTO_PCT = CV.enganche, AUTO_TERMS = CV.plazos, AUTO_MAX = AUTO_TERMS[AUTO_TERMS.length - 1], BANK_TERMS = [12, 24, 36, 48, 60], MAX_PCT = 80;
  function plan(c) {
    const fin = c.fin || 'bancario', remate = fin === 'remate', base = remate && c.listPrice > c.price ? c.listPrice : c.price;
    return {bank: fin === 'bancario', autofin: true, remate, cash: c.price, list: base, autoDown: base * AUTO_PCT / 100, autoRest: base * (100 - AUTO_PCT) / 100};
  }

  /* Mensualidad con la fórmula de finance.js (tasa del cotizador, data.js → credito.tasaAnual) */
  const quote = (c, pct = 0, months = 60) => lomeliPayment(c.price, pct, months, CR.tasaAnual);
  const monthly = (c, pct = 0, months = 60) => quote(c, pct, months).payment;

  /* Cotizador bancario: reglas de data.js → credito.bancos */
  const historial = id => CR.historiales.find(h => h.id === id) || null;
  function bankTerms(b, year) {
    let max = b.plazoMax || BANK_TERMS[BANK_TERMS.length - 1];
    if (b.plazoPorAnio) { const ks = Object.keys(b.plazoPorAnio).map(Number).filter(k => k <= year).sort((x, y) => y - x); max = ks.length ? b.plazoPorAnio[ks[0]] : 0 }
    return BANK_TERMS.filter(m => m <= max);
  }
  /* Bancos que aplican a un auto y a un historial ('bueno' | 'sin' | 'malo'; vacío = todos). comprueba = false si no puede comprobar ingresos.
     Revisa año mínimo, plazos por año y monto máximo a financiar (si el auto pasa del tope, el enganche mínimo sube para no pasarse). */
  function banksFor(c, hist, comprueba = true) {
    if (!c || !plan(c).bank || !(c.price > 0)) return [];
    return CR.bancos.filter(b => !hist || b.historial.includes(hist)).map(b => {
      if (b.anioMin && !(+c.year >= b.anioMin)) return null;
      const terms = bankTerms(b, +c.year); if (!terms.length) return null;
      const noProof = !comprueba && b.engancheSinComprobar !== undefined, basePct = noProof ? b.engancheSinComprobar : b.enganche;
      const pct = Math.ceil(Math.max(basePct, b.montoMax ? (1 - b.montoMax / c.price) * 100 : 0) * 10) / 10;
      if (pct > MAX_PCT) return null;
      return {bank: b.nombre, minPct: pct, minDown: c.price * pct / 100, terms, maxMonths: terms[terms.length - 1], montoMax: b.montoMax || 0, proof: b.engancheSinComprobar !== undefined, noProof, byMonto: pct > basePct};
    }).filter(Boolean);
  }
  /* Mensualidad con un banco: sube el enganche al mínimo del banco y ajusta el plazo al permitido. */
  function bankQuote(c, opt, pct = 0, months = 60) {
    const p = Math.max(Number(pct) || 0, opt.minPct), m = opt.terms.includes(+months) ? +months : (opt.terms.filter(x => x <= months).pop() || opt.terms[0]);
    return {...lomeliPayment(c.price, p, m, CR.tasaAnual), bank: opt.bank, opt, pctUp: p > (Number(pct) || 0), monthsAdj: m !== +months};
  }
  /* "Desde": el banco con el enganche mínimo más bajo para el auto (a su plazo máximo); si empatan, la mensualidad más baja. */
  function desde(c) { return banksFor(c).map(o => bankQuote(c, o, o.minPct, o.maxMonths)).sort((a, b) => a.opt.minDown - b.opt.minDown || a.payment - b.payment)[0] || null }
  /* Convenios Lomelí: 70% de enganche, amortización con 3% mensual (tasaMensual × 12 como tasa anual en finance.js). */
  function convenio(c, months = AUTO_MAX) { const pl = plan(c), m = AUTO_TERMS.includes(+months) ? +months : AUTO_MAX; return {...lomeliPayment(pl.list, AUTO_PCT, m, CV.tasaMensual * 12), remate: pl.remate} }

  /* Favoritos */
  const favs = () => { const f = get(KEYS.fav, []); return Array.isArray(f) ? f.filter(x => typeof x === 'string') : [] };
  const isFav = id => favs().includes(id);
  function toggleFav(id) { const f = favs(), next = f.includes(id) ? f.filter(x => x !== id) : [...f, id]; put(KEYS.fav, next); syncFavs(); return next.includes(id) }
  function syncFavs() {
    const f = favs();
    $$('[data-fav]').forEach(b => { const on = f.includes(b.dataset.fav); b.setAttribute('aria-pressed', on); b.classList.toggle('on', on); const t = b.querySelector('.favText'); if (t) t.textContent = on ? 'Guardado' : 'Guardar' });
    $$('.favCount').forEach(s => { s.textContent = f.length || ''; s.hidden = !f.length });
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-fav]'); if (!b) return; e.preventDefault(); const on = toggleFav(b.dataset.fav); toast(on ? 'Guardado en tus favoritos.' : 'Quitado de tus favoritos.') });

  /* Cuenta local */
  const account = () => get(KEYS.acc, {}) || {};
  const session = () => { const s = account().session; return s && s.email && s.phoneVerified ? s : null };
  function setSession(s) { const a = account(); a.session = s; return put(KEYS.acc, a) }

  /* Registros locales (preofertas, prospectos y alertas) */
  const list = key => { const v = get(KEYS[key], []); return Array.isArray(v) ? v : [] };
  function folio(prefix, items) { const n = items.reduce((m, x) => Math.max(m, Number(String(x.folio || '').split('-').pop()) || 0), 0) + 1; return prefix + '-' + String(n).padStart(4, '0') }
  /* Envío al servidor de venta de autos, prospectos y solicitudes. Devuelve el registro del servidor (folio, id, token),
     null si no hay servidor (entonces se guarda solo en el navegador, como antes) o lanza Error con el mensaje para el cliente. */
  const KIND = {pre: 'ventas', leads: 'prospectos', sol: 'solicitudes'};
  async function send(key, item, form) {
    const r = await api('api/' + KIND[key], {method: 'POST', body: {...item, website: form?.elements?.website?.value || ''}});
    if (r.offline) return null;
    if (!r.ok) throw new Error(r.data.error || 'No se pudo enviar. Intenta de nuevo.');
    return r.data.record;
  }
  function add(key, prefix, item) { const items = list(key), rec = {id: crypto.randomUUID(), folio: folio(prefix, items), createdAt: new Date().toISOString(), ...item}; return put(KEYS[key], [rec, ...items]) ? rec : null }
  function update(key, id, patch) { const items = list(key).map(x => x.id === id ? {...x, ...patch} : x); return put(KEYS[key], items) }
  function remove(key, id) { return put(KEYS[key], list(key).filter(x => x.id !== id)) }

  /* Avisos breves */
  let toastTimer;
  function toast(msg) {
    let t = $('#toast'); if (!t) { document.body.insertAdjacentHTML('beforeend', '<div id="toast" role="status" aria-live="polite"></div>'); t = $('#toast') }
    t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  /* Piezas de interfaz */
  const heart = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.1 4.4 2.5.9-1.4 2.4-2.5 4.4-2.5 3.7 0 5.9 3.9 4.3 7.3C19.5 16.4 12 21 12 21Z"/></svg>';
  const waIcon = '<svg class="waIcon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20.52 3.48A11.87 11.87 0 0 0 12.05 0C5.47 0 .11 5.35.1 11.93c0 2.1.55 4.16 1.6 5.98L0 24l6.25-1.64a11.9 11.9 0 0 0 5.8 1.48h.01c6.58 0 11.93-5.35 11.94-11.93a11.88 11.88 0 0 0-3.48-8.43ZM12.06 21.83a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.72.98.99-3.63-.23-.37a9.86 9.86 0 0 1-1.51-5.29c0-5.47 4.45-9.92 9.92-9.92 2.65 0 5.14 1.04 7.02 2.91a9.86 9.86 0 0 1 2.9 7.02c0 5.47-4.45 9.91-9.98 9.89Zm5.44-7.42c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.18.2-.35.22-.65.07-.3-.15-1.26-.46-2.39-1.46-.88-.78-1.48-1.74-1.65-2.04-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.26.3-1.03 1.02-1.03 2.48s1.06 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.3 1.26.48 1.69.62.7.22 1.34.19 1.85.11.56-.08 1.76-.72 2.01-1.42.25-.69.25-1.29.18-1.41-.08-.13-.28-.2-.58-.35Z"/></svg>';
  function tags(c) {
    const t = [];
    if (c.separado) t.push('<span class="vtag sep">Separado</span>');
    if ((c.tags || []).includes('nuevo')) t.push('<span class="vtag new">Recién llegado</span>');
    if ((c.tags || []).includes('demanda')) t.push('<span class="vtag hot">Alta demanda</span>');
    return t.join('');
  }
  function priceBlock(c, small) {
    const p = plan(c);
    if (p.remate) return `<div class="vprice"><s>${money(p.list)}</s><strong>${money(c.price)}</strong><span class="vterm remate">Precio de remate únicamente de contado</span></div>`;
    const d = p.bank ? desde(c) : null;
    if (p.bank) return `<div class="vprice"><strong>${money(c.price)}</strong>${d ? `<span>Desde <b>${money(d.payment)}</b>/mes con ${d.percent}% de enganche a ${d.months} meses*</span>` : ''}<span class="vterm">Crédito bancario o Convenios Lomelí</span></div>`;
    return `<div class="vprice"><strong>${money(c.price)}</strong><span class="vterm auto">Solo Convenios Lomelí: ${AUTO_PCT}% de enganche (${money(p.autoDown)}) y el resto hasta en ${AUTO_MAX} meses</span></div>`;
  }
  const specsLine = c => [c.year, c.tipo, c.trans, Number.isFinite(c.km) && c.km !== null ? num(c.km) + ' km' : '', c.fuel].filter(Boolean).map(x => `<span>${esc(x)}</span>`).join('');
  function card(c) {
    const p = cover(c), url = 'auto.html?id=' + encodeURIComponent(c.id), on = isFav(c.id), pl = plan(c);
    return `<article class="vcard"><a class="vcardImg${p.real ? ' real' : ''}" href="${url}" tabindex="-1" aria-hidden="true"><img src="${esc(p.src)}" alt="" loading="lazy"><span class="vtags">${pl.remate ? '<span class="vtag hot">Remate</span>' : ''}${tags(c)}</span></a><button class="favBtn${on ? ' on' : ''}" data-fav="${esc(c.id)}" aria-pressed="${on}" aria-label="Guardar ${esc(fullName(c))} en favoritos">${heart}</button><div class="vcardBody"><div class="vbrand">${logo(c.marca)}<span>${esc(c.marca)}</span></div><h3><a href="${url}">${esc(fullName(c))}</a></h3><p class="vspecs">${specsLine(c)}</p>${priceBlock(c)}</div></article>`;
  }
  const cardsLegal = () => `<p class="legal">* Mensualidad con el banco de enganche mínimo más bajo para cada auto, a su plazo máximo; el banco depende de tu historial de crédito. ${LEGAL} Kilometraje, color y demás datos de cada auto: pregúntalos por WhatsApp.</p>`;
  const stars = n => '<span class="stars" aria-label="' + n + ' de 5 estrellas">' + '★'.repeat(n) + '<i>' + '★'.repeat(5 - n) + '</i></span>';
  const reviewsHTML = (n = 6) => `<div class="reviewWall">${D.reviews.slice(0, n).map(([who, s, txt]) => `<figure class="review"><div class="reviewTop"><span class="avatar" aria-hidden="true">${esc(who[0])}</span><div><strong>${esc(who)}</strong>${stars(s)}</div></div><blockquote>${esc(txt)}</blockquote><figcaption>Reseña de ejemplo</figcaption></figure>`).join('')}</div><p class="subtle">Reseñas ilustrativas. Se sustituirán por las reseñas reales de Google de Automotriz Lomelí.</p>`;
  const faqHTML = items => `<div class="faq">${items.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>`;
  const branchesHTML = () => `<div class="branches">${D.branches.map(b => `<article><img src="${esc(b.img)}" alt="Fachada de referencia de la ${esc(b.name)}" loading="lazy"><div><h3>${esc(b.name)}</h3><p>${esc(b.address)}</p><p class="hours"><b>Horario:</b> ${esc(b.hours)} <span class="pend">Pendiente de confirmar</span></p><div class="actions">${b.map ? `<a class="textLink" target="_blank" rel="noopener" href="${esc(b.map)}">Cómo llegar</a>` : `<a class="textLink" target="_blank" rel="noopener" href="${esc(wa('¿Me comparten la ubicación de la ' + b.name + '?'))}">Solicitar ubicación</a>`}</div></div></article>`).join('')}</div>`;
  const kitHTML = () => { const total = D.kit.reduce((s, k) => s + k[2], 0); return `<div class="kit">${D.kit.map(([t, d, val], i) => `<article><b>${String(i + 1).padStart(2, '0')}</b><h3>${esc(t)}</h3><p>${esc(d)}</p><span class="kitValue">Valor de ejemplo ${money(val)}</span></article>`).join('')}<article class="kitTotal"><p class="eyebrow">VALOR TOTAL DE EJEMPLO</p><strong>${money(total)}</strong><p>Beneficios y montos ilustrativos, pendientes de confirmar con Automotriz Lomelí antes de publicarse.</p><a class="btn" href="inventario.html">Ver autos</a></article></div>` };
  const typeIcon = t => ({'SUV': SIL['SUV'], 'Sedán': SIL['Sedán'], 'Pick Up': SIL['Pick Up'], 'Hatchback': SIL['Hatchback']}[t]);
  /* Fotos de sección por carrocería (assets/secciones/) */
  const TYPE_PHOTO = {'Sedán': 'sedan', 'SUV': 'suv', 'Pick Up': 'pickup', 'Hatchback': 'hatchback'};
  const typePhoto = t => TYPE_PHOTO[t] ? 'assets/secciones/' + TYPE_PHOTO[t] + '.jpg' : '';
  const typeSVG = t => { const s = typeIcon(t); return `<svg viewBox="40 100 580 220" aria-hidden="true"><path d="${s.b}" fill="currentColor"/>${s.x.map(x => `<circle cx="${x}" cy="274" r="36" fill="#10141b"/><circle cx="${x}" cy="274" r="14" fill="#fff"/>`).join('')}</svg>` };

  /* Encabezado, pie, WhatsApp flotante y cookies */
  function chrome() {
    const page = location.pathname.split('/').pop() || 'index.html';
    const link = (href, label) => `<a href="${href}"${page === href ? ' aria-current="page"' : ''}>${label}</a>`;
    document.body.insertAdjacentHTML('afterbegin', `<a class="skip" href="#main">Saltar al contenido</a><header class="siteHeader"><a class="brand" href="index.html"><img src="assets/logo.svg?v=2" alt="Automotriz Lomelí"></a><a class="headFav" href="cuenta.html#favoritos" aria-label="Mis favoritos">${heart}<span class="favCount" hidden></span></a><button id="menu" aria-expanded="false" aria-controls="nav">Menú</button><nav id="nav">${link('inventario.html', 'Inventario')}${link('vender.html', 'Vender mi auto')}${link('credito.html', 'Crédito')}<a href="index.html#sucursales">Sucursales</a><a class="navAccount" href="cuenta.html"${page === 'cuenta.html' ? ' aria-current="page"' : ''}>Mi cuenta</a></nav></header>`);
    const types = D.types.map(t => `<a href="inventario.html?tipo=${encodeURIComponent(t)}">${t}</a>`).join('');
    const main = $('main'); if (main && !main.id) main.id = 'main';
    (main || document.body.lastElementChild).insertAdjacentHTML('afterend', `<footer class="siteFooter"><div class="footGrid wrap"><div class="footBrand"><img src="assets/logo.svg?v=2" alt="Automotriz Lomelí"><p>Autos seminuevos en Aguascalientes. Compra, venta, consignación y financiamiento.</p><div class="footSocial"><a href="https://www.tiktok.com/@automotriz.lomeli" target="_blank" rel="noopener">TikTok</a><a href="https://www.facebook.com/share/12E1Avqvkmo/" target="_blank" rel="noopener">Facebook</a><a href="https://www.instagram.com/automotriz.lomeli/" target="_blank" rel="noopener">Instagram</a></div></div><div><h3>Acceso rápido</h3><a href="inventario.html">Inventario</a><a href="vender.html">Vender mi auto</a><a href="cuenta.html">Mi cuenta</a><a href="index.html#blog">Blog</a></div><div><h3>Financiamiento</h3><a href="credito.html">Solicitar crédito</a><a href="index.html#financiamiento">Calcular mensualidad</a><a href="credito.html#preguntas">Preguntas de crédito</a><a href="index.html#garantias">Kit de beneficios</a></div><div><h3>Carrocerías</h3>${types}</div><div><h3>Contacto</h3><a href="${esc(wa('Hola, quiero información sobre sus vehículos.'))}" target="_blank" rel="noopener">WhatsApp ${D.phone}</a><a href="tel:+524499078817">Llamar al ${D.phone}</a><a href="index.html#sucursales">Sucursal Sur</a><a href="index.html#sucursales">Sucursal Norte</a></div></div><div class="footBottom wrap"><span>© 2026 Automotriz Lomelí · Aguascalientes</span><a href="privacidad.html">Aviso de privacidad</a><a href="terminos.html">Términos y condiciones</a><button type="button" id="cookiePrefs">Preferencias de cookies</button><a href="panel/" id="adminOpenFoot" rel="nofollow">Acceso administrativo</a></div></footer><a class="floating" href="${esc(wa('Hola, quiero información sobre sus vehículos.'))}" target="_blank" rel="noopener" aria-label="Contactar por WhatsApp">${waIcon}<span>WhatsApp</span></a>`);
    $('#menu').onclick = () => { const open = $('#nav').classList.toggle('open'); $('#menu').setAttribute('aria-expanded', open) };
    $('#nav').addEventListener('click', e => { if (e.target.closest('a')) { $('#nav').classList.remove('open'); $('#menu').setAttribute('aria-expanded', 'false') } });
    $$('.wa[data-message]').forEach(a => { a.href = wa(a.dataset.message); a.target = '_blank'; a.rel = 'noopener' });
    cookies(false); $('#cookiePrefs').onclick = () => cookies(true);
    syncFavs();
  }
  function cookies(force) {
    if (!force && get(KEYS.cookies, null)) return;
    $('#cookieBar')?.remove();
    document.body.insertAdjacentHTML('beforeend', `<div id="cookieBar" class="cookieBar" role="region" aria-label="Aviso de cookies"><p>Este sitio guarda en tu navegador tus favoritos y preferencias para que funcione. No usamos cookies de publicidad. <a href="privacidad.html">Aviso de privacidad</a></p><div><button type="button" data-cookie="necesarias">Solo necesarias</button><button type="button" class="btn" data-cookie="todas">Aceptar</button></div></div>`);
    $$('[data-cookie]').forEach(b => b.onclick = () => { put(KEYS.cookies, {choice: b.dataset.cookie, at: new Date().toISOString()}); $('#cookieBar').remove() });
  }

  /* Fechas */
  const fmtDay = (key, opts = {weekday: 'long', day: 'numeric', month: 'long'}) => { if (!isDate(key)) return 'Fecha por confirmar'; const [y, m, d] = key.split('-').map(Number); return new Intl.DateTimeFormat('es-MX', opts).format(new Date(y, m - 1, d, 12)) };

  /* Alertas */
  function addAlert(a) { const items = list('alerts'); if (a.carId && items.some(x => x.carId === a.carId)) return 'existe'; return put(KEYS.alerts, [{id: crypto.randomUUID(), createdAt: new Date().toISOString(), ...a}, ...items]) ? 'ok' : 'error' }

  /* Verificación de cuenta: código por correo y código por SMS. Ambos simulados: se muestran en pantalla
     hasta conectar un servicio real de correo y de SMS. */
  const PHONE_COS = ['Telcel', 'AT&T', 'Movistar', 'Bait', 'Otra'];
  /* Perfil del cliente (Completa tu perfil + perfilamiento bancario) guardado junto a su cuenta */
  const me = () => { const s = session(); return s ? profile(s.email) || {} : {} };
  const profileReady = () => { const m = me(); return !!(m.perfil?.done && m.banca?.hist) };
  const profile = email => (account().profiles || {})[String(email || '').toLowerCase()] || null;
  function saveProfile(email, data) { const a = account(); a.profiles = {...(a.profiles || {}), [email.toLowerCase()]: {...(a.profiles?.[email.toLowerCase()] || {}), ...data}}; return put(KEYS.acc, a) }
  const newCode = () => String(Math.floor(100000 + Math.random() * 900000));
  function verify(root, who, done) {
    const st = {email: newCode(), sms: newCode(), step: who.skipEmail ? 'sms' : 'email'};
    const tel = String(who.phone || '').replace(/(\d{3})(\d{3})(\d{4})/, '$1 $2 $3');
    function draw() {
      const isMail = st.step === 'email';
      root.innerHTML = `<div class="verifyBox"><ol class="verifySteps"><li class="${isMail ? 'active' : 'done'}">Correo</li><li class="${isMail ? '' : 'active'}">Teléfono (SMS)</li></ol><h3>${isMail ? 'Verifica tu correo' : 'Verifica tu teléfono'}</h3><p class="subtle">${isMail ? `Te enviamos un código de 6 dígitos a <strong>${esc(who.email)}</strong>.` : `Te enviamos un SMS con un código de 6 dígitos al <strong>${esc(tel)}</strong>.`}</p><div class="codeNote">Tu código es <b>${isMail ? st.email : st.sms}</b><small>${isMail ? 'Código simulado: pendiente de conectar el correo real.' : 'Código simulado: pendiente de conectar el envío de SMS.'}</small></div><form class="verifyForm" novalidate><label>Código de 6 dígitos<input name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required autocomplete="one-time-code"></label><p class="formError" role="alert"></p><button class="btn wide">${isMail ? 'Verificar correo' : 'Verificar teléfono'}</button><button type="button" class="textLink resend">Reenviar código</button></form></div>`;
      const f = $('.verifyForm', root); f.elements.code.focus({preventScroll: true});
      $('.resend', root).onclick = () => { st[st.step] = newCode(); draw(); toast('Te mandamos un código nuevo.') };
      f.onsubmit = e => {
        e.preventDefault();
        if (f.elements.code.value.trim() !== st[st.step]) return $('.formError', f).textContent = 'El código no coincide. Revisa e intenta de nuevo.';
        if (isMail) { st.step = 'sms'; return draw() }
        const now = new Date().toISOString(), em = who.email.toLowerCase();
        saveProfile(em, {name: who.name, phone: who.phone, emailVerified: profile(em)?.emailVerified || now, phoneVerified: now, privacyAt: who.privacyAt || now});
        setSession({email: em, name: who.name, phone: who.phone, method: 'correo', emailVerified: true, phoneVerified: true, since: now});
        done?.();
      };
    }
    draw();
  }

  chrome();
  return {me, profileReady, logo, plan, priceBlock, specsLine, AUTO_PCT, AUTO_MAX, AUTO_TERMS, BANK_TERMS, MAX_PCT, historial, banksFor, bankQuote, desde, convenio, verify, profile, saveProfile, newCode, PHONE_COS, D, $, $$, esc, money, num, wa, mail, params, KEYS, get, put, LEGAL, cars, publicCars, find, saveCars, resetCars, name, fullName, photos, cover, okPhoto, quote, monthly,
    typePhoto, favs, isFav, toggleFav, syncFavs, account, session, setSession, list, add, update, remove, folio, toast, heart, waIcon, tags, card, cardsLegal, reviewsHTML, faqHTML, branchesHTML, kitHTML, typeSVG,
    fmtDay, addAlert, isDate, api, apiUrl, src, ready, online: () => online, send, setCars, saveCar, deleteCar, restoreCars, loadAdminCars, uploadPhoto};
})();
