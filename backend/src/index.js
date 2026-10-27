/* lomeli-api · Worker de Cloudflare para Automotriz Lomelí.
   - Sirve el sitio estático (carpeta raíz del repo, ver .assetsignore) y la API en el mismo dominio.
   - D1 (SQLite): usuarios del panel, sesiones, inventario, citas, venta de autos, prospectos y solicitudes.
   - R2: fotos de autos (públicas en /fotos/...) y fotos de "Vender mi auto" (solo panel). */

const SESSION_HOURS = 12;
const PBKDF2_ITER = 100000; // máximo que permite WebCrypto en Workers
const COOKIE = 'lomeli_admin';

const KINDS = {
  citas: {prefix: 'CITA', status: ['Pendiente', 'Confirmada', 'Atendida', 'Cancelada'], limit: 5},
  ventas: {prefix: 'VTA', status: ['Nueva', 'Contactado', 'Oferta enviada', 'Revisión agendada', 'Comprado', 'Descartado'], limit: 5},
  prospectos: {prefix: 'CRE', status: ['Nuevo', 'Contactado', 'Solicitud iniciada', 'Cerrado'], limit: 5},
  solicitudes: {prefix: 'SOL', status: ['Recibida', 'En revisión', 'Enviada al banco', 'Aprobada', 'Rechazada'], limit: 5}
};
const BRANCHES = ['Sur', 'Norte'];
const PAY = ['Contado', 'Crédito', 'Mi auto a cuenta', 'Aún no lo sé'];
const TYPES = ['SUV', 'Sedán', 'Pick Up', 'Hatchback'];
const CAR_STATES = ['Disponible', 'Vendido', 'Oculto'];

/* ---------- utilidades ---------- */
class HttpError extends Error { constructor(status, message) { super(message); this.status = status } }
const bad = m => { throw new HttpError(400, m) };
const s = (v, n) => String(v ?? '').trim().slice(0, n);
const now = () => Date.now();
const iso = () => new Date().toISOString();
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = str => Uint8Array.from(atob(str), c => c.charCodeAt(0));
async function sha256(text) { return b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))) }
const randomToken = () => b64(crypto.getRandomValues(new Uint8Array(32))).replace(/[+/=]/g, c => ({'+': '-', '/': '_', '=': ''}[c]));
const ipOf = req => req.headers.get('CF-Connecting-IP') || 'local';

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {status, headers: {'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers}});
}
async function body(req, max = 200_000) {
  const len = Number(req.headers.get('content-length') || 0);
  if (len > max) throw new HttpError(413, 'El envío es demasiado grande.');
  const text = await req.text();
  if (text.length > max) throw new HttpError(413, 'El envío es demasiado grande.');
  try { const v = JSON.parse(text || '{}'); if (v && typeof v === 'object' && !Array.isArray(v)) return v } catch {}
  bad('Datos inválidos.');
}

/* ---------- contraseñas (PBKDF2-SHA256) ---------- */
async function pbkdf2(password, salt, iter) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter}, key, 256));
}
export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${PBKDF2_ITER}$${b64(salt)}$${b64(await pbkdf2(password, salt, PBKDF2_ITER))}`;
}
async function checkPassword(password, stored) {
  const [alg, iter, salt, hash] = String(stored || '').split('$');
  if (alg !== 'pbkdf2') return false;
  const got = await pbkdf2(password, unb64(salt), Number(iter)), want = unb64(hash);
  if (got.length !== want.length) return false;
  let diff = 0; for (let i = 0; i < got.length; i++) diff |= got[i] ^ want[i];
  return diff === 0;
}

/* ---------- límite de envíos ---------- */
async function tooMany(env, ip, bucket, limit, windowMs) {
  const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM hits WHERE ip = ? AND bucket = ? AND at > ?').bind(ip, bucket, now() - windowMs).first();
  return row.n >= limit;
}
const hit = (env, ip, bucket) => env.DB.prepare('INSERT INTO hits (ip, bucket, at) VALUES (?, ?, ?)').bind(ip, bucket, now()).run();

/* ---------- sesión del panel ---------- */
function cookieValue(req) { const m = (req.headers.get('cookie') || '').match(new RegExp('(?:^|;\\s*)' + COOKIE + '=([^;]+)')); return m ? m[1] : '' }
function sessionCookie(req, token, maxAge) {
  const secure = new URL(req.url).protocol === 'https:' ? '; Secure' : '';
  return `${COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${secure}`;
}
async function currentUser(req, env) {
  const token = cookieValue(req); if (!token) return null;
  return env.DB.prepare('SELECT u.id, u.username FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?').bind(await sha256(token), now()).first();
}
async function requireAdmin(req, env) {
  const user = await currentUser(req, env);
  if (!user) throw new HttpError(401, 'Tu sesión terminó. Vuelve a entrar.');
  /* Protección contra peticiones desde otros sitios: además de SameSite=Strict, el origen debe ser el mismo. */
  if (req.method !== 'GET') {
    const origin = req.headers.get('origin');
    if (origin && origin !== new URL(req.url).origin && origin !== env.ALLOWED_ORIGIN) throw new HttpError(403, 'Origen no permitido.');
  }
  return user;
}

async function login(req, env) {
  const ip = ipOf(req);
  if (await tooMany(env, ip, 'login-fail', 5, 15 * 60_000)) throw new HttpError(429, 'Demasiados intentos. Espera 15 minutos e intenta de nuevo.');
  const b = await body(req, 2000), username = s(b.usuario, 60).toLowerCase(), password = String(b.password || '').slice(0, 200);
  const user = username && password ? await env.DB.prepare('SELECT id, username, pass_hash FROM users WHERE username = ?').bind(username).first() : null;
  if (!user || !(await checkPassword(password, user.pass_hash))) { await hit(env, ip, 'login-fail'); throw new HttpError(401, 'Usuario o contraseña incorrectos.') }
  const token = randomToken();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now()),
    env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').bind(await sha256(token), user.id, now() + SESSION_HOURS * 3600_000)
  ]);
  return json({ok: true, user: user.username}, 200, {'set-cookie': sessionCookie(req, token, SESSION_HOURS * 3600)});
}
async function logout(req, env) {
  const token = cookieValue(req);
  if (token) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run();
  return json({ok: true}, 200, {'set-cookie': sessionCookie(req, '', 0)});
}

/* ---------- inventario ---------- */
const PHOTO_RE = /^(fotos\/(catalogo|vehicles)\/[\w.-]+\.(jpe?g|png|webp)|assets\/(catalogo\/)?[\w.-]+\.(jpe?g|png|webp))$/;
function cleanCar(b, id) {
  if (!/^[a-z0-9-]{1,80}$/.test(id)) bad('Clave de vehículo inválida.');
  const int = v => (v === '' || v === null || v === undefined ? null : Math.round(Number(v)));
  const car = {
    id, title: s(b.title, 90), marca: s(b.marca, 40), modelo: s(b.modelo, 60), version: s(b.version, 60),
    year: int(b.year), km: int(b.km), price: int(b.price), listPrice: int(b.listPrice) || 0,
    fin: ['bancario', 'autofin', 'remate'].includes(b.fin) ? b.fin : 'bancario',
    tipo: TYPES.includes(b.tipo) ? b.tipo : bad('Elige una carrocería válida.'),
    trans: ['', 'Automática', 'Estándar'].includes(b.trans || '') ? b.trans || '' : '',
    fuel: s(b.fuel, 30), sucursal: BRANCHES.includes(b.sucursal) ? b.sucursal : '', folio: s(b.folio, 20),
    state: CAR_STATES.includes(b.state) ? b.state : 'Disponible', separado: !!b.separado,
    tags: (Array.isArray(b.tags) ? b.tags : []).filter(t => ['nuevo', 'demanda'].includes(t)),
    photos: (Array.isArray(b.photos) ? b.photos : []).map(String).filter(p => PHOTO_RE.test(p)).slice(0, 8),
    description: s(b.description, 1500), added: /^\d{4}-\d{2}-\d{2}$/.test(b.added || '') ? b.added : iso().slice(0, 10)
  };
  if (Number.isFinite(Number(b.order))) car.order = Number(b.order);
  if (!car.marca || !car.modelo) bad('Escribe marca y modelo.');
  if (!(car.year >= 1950 && car.year <= 2100)) bad('Escribe un año válido.');
  if (!(car.price > 0)) bad('Escribe un precio válido.');
  if (car.km !== null && !(car.km >= 0)) bad('Kilometraje inválido.');
  if (car.fin === 'remate' && !(car.listPrice > car.price)) bad('Para remate, escribe el precio de lista (mayor al precio de remate).');
  return car;
}
async function listVehicles(env, admin) {
  const {results} = await env.DB.prepare(`SELECT data FROM vehicles ${admin ? '' : "WHERE state != 'Oculto'"} ORDER BY sort, rowid`).all();
  return results.map(r => JSON.parse(r.data));
}
const ownPhotos = car => (car?.photos || []).filter(p => p.startsWith('fotos/vehicles/')).map(p => p.slice('fotos/'.length));
async function saveVehicle(req, env, id) {
  const car = cleanCar(await body(req, 50_000), id);
  const old = await env.DB.prepare('SELECT data FROM vehicles WHERE id = ?').bind(id).first();
  if (old) {
    await env.DB.prepare("UPDATE vehicles SET data = ?, state = ?, updated_at = datetime('now') WHERE id = ?").bind(JSON.stringify(car), car.state, id).run();
    const gone = ownPhotos(JSON.parse(old.data)).filter(k => !car.photos.includes('fotos/' + k));
    if (gone.length) await env.FOTOS.delete(gone);
  } else {
    const min = await env.DB.prepare('SELECT MIN(sort) AS m FROM vehicles').first();
    await env.DB.prepare('INSERT INTO vehicles (id, state, sort, data) VALUES (?, ?, ?, ?)').bind(id, car.state, (min.m ?? 0) - 1, JSON.stringify(car)).run();
  }
  return json({vehicle: car});
}
async function deleteVehicle(env, id) {
  const old = await env.DB.prepare('SELECT data FROM vehicles WHERE id = ?').bind(id).first();
  if (!old) throw new HttpError(404, 'Ese vehículo ya no existe.');
  await env.DB.prepare('DELETE FROM vehicles WHERE id = ?').bind(id).run();
  const keys = ownPhotos(JSON.parse(old.data)); if (keys.length) await env.FOTOS.delete(keys);
  return json({ok: true});
}
/* "Restaurar catálogo": el panel manda los 24 autos de data.js; las fotos assets/catalogo/* se cambian por su copia en R2 si existe. */
async function restoreVehicles(req, env) {
  const b = await body(req, 300_000);
  if (!Array.isArray(b.vehicles) || !b.vehicles.length || b.vehicles.length > 200) bad('Catálogo inválido.');
  const cars = [];
  for (const [i, raw] of b.vehicles.entries()) {
    const photos = [];
    for (const p of raw.photos || []) {
      const m = String(p).match(/^assets\/catalogo\/([\w.-]+)$/);
      photos.push(m && await env.FOTOS.head('catalogo/' + m[1]) ? 'fotos/catalogo/' + m[1] : p);
    }
    cars.push(cleanCar({...raw, photos, order: raw.order ?? i}, s(raw.id, 80)));
  }
  const {results} = await env.DB.prepare('SELECT data FROM vehicles').all();
  const orphan = results.flatMap(r => ownPhotos(JSON.parse(r.data)));
  await env.DB.batch([env.DB.prepare('DELETE FROM vehicles'), ...cars.map((c, i) => env.DB.prepare('INSERT INTO vehicles (id, state, sort, data) VALUES (?, ?, ?, ?)').bind(c.id, c.state, c.order ?? i, JSON.stringify(c)))]);
  if (orphan.length) await env.FOTOS.delete(orphan);
  return json({vehicles: cars});
}
const IMG = {'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp'};
async function uploadPhoto(req, env) {
  const type = (req.headers.get('content-type') || '').split(';')[0];
  if (!IMG[type]) bad('Usa imágenes JPG, PNG o WebP.');
  const buf = await req.arrayBuffer();
  if (!buf.byteLength || buf.byteLength > 5 * 1024 * 1024) bad('La foto debe pesar menos de 5 MB.');
  const key = `vehicles/${crypto.randomUUID()}.${IMG[type]}`;
  await env.FOTOS.put(key, buf, {httpMetadata: {contentType: type}});
  return json({path: 'fotos/' + key});
}
async function serveObject(env, key, cache) {
  const obj = await env.FOTOS.get(key);
  if (!obj) return new Response('No encontrado', {status: 404});
  const h = new Headers(); obj.writeHttpMetadata(h); h.set('etag', obj.httpEtag); h.set('cache-control', cache);
  return new Response(obj.body, {headers: h});
}

/* ---------- citas, venta de autos, prospectos y solicitudes ---------- */
const phone = v => /^\d{10}$/.test(String(v || '')) ? String(v) : bad('El teléfono debe tener 10 dígitos.');
const email = (v, required) => { const e = s(v, 120).toLowerCase(); if (!e && !required) return ''; return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : bad('Revisa el correo.') };
const name = v => s(v, 80) || bad('Escribe tu nombre.');
const VALIDATE = {
  citas(b) {
    const d = {branch: BRANCHES.includes(b.branch) ? b.branch : bad('Elige una sucursal.'), pay: PAY.includes(b.pay) ? b.pay : bad('Indica cómo piensas pagar.'),
      date: /^\d{4}-\d{2}-\d{2}$/.test(b.date || '') ? b.date : bad('Elige un día para tu visita.'), time: /^\d{2}:\d{2}$/.test(b.time || '') ? b.time : bad('Elige una hora disponible.'),
      carId: s(b.carId, 80), carName: s(b.carName, 120), name: name(b.name), phone: phone(b.phone), email: email(b.email, false)};
    const today = new Date(Date.now() - 6 * 3600_000).toISOString().slice(0, 10), max = new Date(Date.now() + 45 * 86400_000).toISOString().slice(0, 10);
    if (d.date < today || d.date > max) bad('Elige un día de los próximos días disponibles.');
    return d;
  },
  ventas(b) {
    const year = Math.round(Number(b.year)), km = Math.round(Number(b.km));
    if (!(year >= 1980 && year <= 2100)) bad('Elige el año.');
    if (!(km >= 0 && km < 2_000_000)) bad('Escribe el kilometraje.');
    const photos = (Array.isArray(b.photos) ? b.photos : []).slice(0, 6);
    if (photos.some(p => !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p) || p.length > 400_000)) bad('Alguna foto no es válida.');
    return {marca: s(b.marca, 40) || bad('Elige la marca.'), modelo: s(b.modelo, 60) || bad('Escribe el modelo.'), version: s(b.version, 60), year, km, estado: s(b.estado, 30) || bad('Elige el estado general de tu auto.'),
      name: name(b.name), phone: phone(b.phone), paraId: s(b.paraId, 80), paraName: s(b.paraName, 120), photos};
  },
  prospectos(b) { return {name: name(b.name), email: email(b.email, true), phone: phone(b.phone), carId: s(b.carId, 80), carName: s(b.carName, 120)} },
  solicitudes(b) {
    const p = b.p && typeof b.p === 'object' ? b.p : bad('Faltan tus datos personales.');
    if (!s(p.nombre, 80)) bad('Falta tu nombre.');
    phone(p.tel); email(p.correo, true);
    if (!b.quote || typeof b.quote !== 'object' || !s(b.quote.carName, 120)) bad('Falta el auto de la solicitud.');
    if (b.firma && !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(b.firma)) bad('La firma no es válida.');
    const d = {...b}; for (const k of ['id', 'folio', 'status', 'history', 'createdAt', 'token', 'website']) delete d[k];
    return d;
  }
};
async function nextFolio(env, kind) {
  const row = await env.DB.prepare('UPDATE counters SET n = n + 1 WHERE kind = ? RETURNING n').bind(kind).first();
  return KINDS[kind].prefix + '-' + String(row.n).padStart(4, '0');
}
async function takenTimes(env, date, branch) {
  const {results} = await env.DB.prepare("SELECT json_extract(data, '$.time') AS t FROM records WHERE kind = 'citas' AND status != 'Cancelada' AND json_extract(data, '$.date') = ? AND json_extract(data, '$.branch') = ?").bind(date, branch).all();
  return results.map(r => r.t);
}
async function createRecord(req, env, kind) {
  const ip = ipOf(req), b = await body(req, kind === 'solicitudes' ? 600_000 : kind === 'ventas' ? 2_600_000 : 20_000);
  const id = crypto.randomUUID(), createdAt = iso(), token = randomToken();
  /* Trampa para robots: el campo "website" está oculto para las personas. Se responde como si todo saliera bien, sin guardar. */
  if (b.website) return json({record: {id, folio: KINDS[kind].prefix + '-0000', status: KINDS[kind].status[0], createdAt}});
  if (await tooMany(env, ip, 'post-' + kind, KINDS[kind].limit, 10 * 60_000)) throw new HttpError(429, 'Recibimos varios envíos seguidos desde tu conexión. Espera unos minutos o escríbenos por WhatsApp.');
  const data = VALIDATE[kind](b);
  if (kind === 'citas' && (await takenTimes(env, data.date, data.branch)).includes(data.time)) throw new HttpError(409, 'Ese horario se acaba de ocupar. Elige otra hora.');
  if (kind === 'ventas' && data.photos.length) {
    const paths = [];
    for (const [i, p] of data.photos.entries()) {
      const [, type, b64data] = p.match(/^data:(image\/\w+);base64,(.+)$/), key = `ventas/${id}/${i + 1}.${IMG[type]}`;
      await env.FOTOS.put(key, unb64(b64data), {httpMetadata: {contentType: type}});
      paths.push('api/admin/archivo/' + key);
    }
    data.photos = paths;
  }
  const folio = await nextFolio(env, kind), status = KINDS[kind].status[0];
  if (kind === 'solicitudes') data.history = [{status, at: createdAt}];
  await hit(env, ip, 'post-' + kind);
  await env.DB.prepare('INSERT INTO records (id, kind, folio, status, data, token_hash, ip, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(id, kind, folio, status, JSON.stringify(data), await sha256(token), ip, createdAt, createdAt).run();
  return json({record: {id, folio, status, createdAt, token, ...(kind === 'ventas' ? {photos: data.photos.length} : {})}}, 201);
}
const recordOut = r => ({...JSON.parse(r.data), id: r.id, folio: r.folio, status: r.status, createdAt: r.created_at});
async function listRecords(env, kind) {
  const {results} = await env.DB.prepare('SELECT * FROM records WHERE kind = ? ORDER BY created_at DESC').bind(kind).all();
  return json({records: results.map(recordOut)});
}
async function setStatus(req, env, kind, id) {
  const {status} = await body(req, 2000);
  if (!KINDS[kind].status.includes(status)) bad('Estado inválido.');
  const r = await env.DB.prepare('SELECT * FROM records WHERE kind = ? AND id = ?').bind(kind, id).first();
  if (!r) throw new HttpError(404, 'Ese registro ya no existe.');
  const data = JSON.parse(r.data);
  if (kind === 'solicitudes' && r.status !== status) data.history = [...(data.history || []), {status, at: iso()}];
  await env.DB.prepare("UPDATE records SET status = ?, data = ?, updated_at = ? WHERE id = ?").bind(status, JSON.stringify(data), iso(), id).run();
  return json({record: recordOut({...r, status, data: JSON.stringify(data)})});
}
async function deleteRecord(env, kind, id) {
  const r = await env.DB.prepare('SELECT data FROM records WHERE kind = ? AND id = ?').bind(kind, id).first();
  if (!r) throw new HttpError(404, 'Ese registro ya no existe.');
  await env.DB.prepare('DELETE FROM records WHERE id = ?').bind(id).run();
  const keys = (JSON.parse(r.data).photos || []).filter(p => String(p).startsWith('api/admin/archivo/')).map(p => p.slice('api/admin/archivo/'.length));
  if (keys.length) await env.FOTOS.delete(keys);
  return json({ok: true});
}
/* El cliente cancela su propia cita con el token que recibió al agendarla. */
async function cancelCita(req, env, id) {
  const {token} = await body(req, 2000);
  const r = await env.DB.prepare("SELECT token_hash FROM records WHERE kind = 'citas' AND id = ?").bind(id).first();
  if (!r || !token || r.token_hash !== await sha256(String(token))) throw new HttpError(404, 'No encontramos esa cita.');
  await env.DB.prepare("UPDATE records SET status = 'Cancelada', updated_at = ? WHERE id = ?").bind(iso(), id).run();
  return json({ok: true});
}

/* ---------- rutas ---------- */
async function route(req, env) {
  const url = new URL(req.url), path = url.pathname, m = req.method;
  let x;
  if (path.startsWith('/fotos/')) {
    const key = decodeURIComponent(path.slice('/fotos/'.length));
    if (m !== 'GET' && m !== 'HEAD' || !/^(catalogo|vehicles)\/[\w.-]+$/.test(key)) return new Response('No encontrado', {status: 404});
    return serveObject(env, key, 'public, max-age=86400');
  }
  if (path === '/api/health') return json({ok: true});
  if (path === '/api/vehicles' && m === 'GET') return json({vehicles: await listVehicles(env, false)}, 200, {'cache-control': 'no-cache'});
  if (path === '/api/citas/ocupados' && m === 'GET') {
    const date = url.searchParams.get('date') || '', branch = url.searchParams.get('branch') || '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !BRANCHES.includes(branch)) bad('Fecha o sucursal inválida.');
    return json({times: await takenTimes(env, date, branch)});
  }
  if ((x = path.match(/^\/api\/citas\/([\w-]+)\/cancelar$/)) && m === 'POST') return cancelCita(req, env, x[1]);
  if ((x = path.match(/^\/api\/(citas|ventas|prospectos|solicitudes)$/)) && m === 'POST') return createRecord(req, env, x[1]);

  if (path === '/api/admin/login' && m === 'POST') return login(req, env);
  if (path === '/api/admin/logout' && m === 'POST') return logout(req, env);
  /* ¿Hay sesión? Sin sesión responde 200 con user null (así la pantalla de entrar no deja un error 401 en la consola). */
  if (path === '/api/admin/me' && m === 'GET') { const u = await currentUser(req, env); return json({user: u ? u.username : null}) }
  if (path.startsWith('/api/admin/')) {
    const user = await requireAdmin(req, env);
    if (path === '/api/admin/me') return json({user: user.username});
    if (path === '/api/admin/vehicles' && m === 'GET') return json({vehicles: await listVehicles(env, true)});
    if (path === '/api/admin/vehicles/restore' && m === 'POST') return restoreVehicles(req, env);
    if ((x = path.match(/^\/api\/admin\/vehicles\/([^/]+)$/))) {
      if (m === 'PUT') return saveVehicle(req, env, decodeURIComponent(x[1]));
      if (m === 'DELETE') return deleteVehicle(env, decodeURIComponent(x[1]));
    }
    if (path === '/api/admin/photos' && m === 'POST') return uploadPhoto(req, env);
    if ((x = path.match(/^\/api\/admin\/archivo\/(ventas\/[\w-]+\/\d\.(?:jpg|png|webp))$/)) && m === 'GET') return serveObject(env, x[1], 'private, max-age=3600');
    if ((x = path.match(/^\/api\/admin\/registros\/(citas|ventas|prospectos|solicitudes)(?:\/([\w-]+))?$/))) {
      if (!x[2] && m === 'GET') return listRecords(env, x[1]);
      if (x[2] && m === 'PATCH') return setStatus(req, env, x[1], x[2]);
      if (x[2] && m === 'DELETE') return deleteRecord(env, x[1], x[2]);
    }
  }
  return json({error: 'Ruta no encontrada.'}, 404);
}

function cors(req, env, res) {
  const origin = req.headers.get('origin');
  if (!env.ALLOWED_ORIGIN || origin !== env.ALLOWED_ORIGIN) return res;
  const h = new Headers(res.headers);
  h.set('access-control-allow-origin', origin); h.set('access-control-allow-credentials', 'true'); h.set('vary', 'Origin');
  h.set('access-control-allow-methods', 'GET, POST, PUT, PATCH, DELETE'); h.set('access-control-allow-headers', 'content-type'); h.set('access-control-expose-headers', 'x-lomeli-api');
  return new Response(res.body, {status: res.status, headers: h});
}

export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname;
    if (!path.startsWith('/api/') && !path.startsWith('/fotos/')) {
      /* Panel administrativo: vive en /panel/ (carpeta panel/). */
      if (path === '/panel') return Response.redirect(new URL('/panel/', req.url).toString(), 302);
      /* Sitio estático: las ligas usan "pagina.html" tal cual (como en GitHub Pages); "/" es index.html. */
      if (path.endsWith('/')) { const u = new URL(req.url); u.pathname += 'index.html'; return env.ASSETS.fetch(new Request(u, req)) }
      return env.ASSETS.fetch(req);
    }
    if (req.method === 'OPTIONS') return cors(req, env, new Response(null, {status: 204}));
    let res;
    try { res = await route(req, env) }
    catch (e) {
      if (e instanceof HttpError) res = json({error: e.message}, e.status);
      else { console.error(e); res = json({error: 'Error del servidor. Intenta de nuevo.'}, 500) }
    }
    /* Marca para que el sitio sepa que habla con esta API (y no con un 404 de GitHub Pages). */
    if (path.startsWith('/api/')) { res = new Response(res.body, res); res.headers.set('x-lomeli-api', '1') }
    return cors(req, env, res);
  }
};
