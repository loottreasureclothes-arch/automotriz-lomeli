/* Panel Lomelí (/panel/). Mismo diseño que PCC System (Shell, Inicio, tablas, detalle) con el rojo de Lomelí.
   Usa la API del servidor (backend/src/index.js): la sesión es una cookie HttpOnly que pone el servidor.
   Secciones: Inicio, Autos, Citas, Venta de autos, Prospectos de crédito, Solicitudes de crédito y (solo administradores) Usuarios. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const money = n => new Intl.NumberFormat('es-MX', {style: 'currency', currency: 'MXN', maximumFractionDigits: 0}).format(Number(n) || 0);
  const num = n => Number(n || 0).toLocaleString('es-MX');
  const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` };
  const dia = (d, o = {weekday: 'short', day: 'numeric', month: 'short'}) => /^\d{4}-\d{2}-\d{2}$/.test(d || '') ? new Date(d + 'T12:00:00').toLocaleDateString('es-MX', o) : '';
  const cuando = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('es-MX', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}) };
  const src = p => /^(fotos|api|assets)\//.test(p || '') ? '/' + p : p;
  const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
  /* Medios de un auto: fotos y videos. En el borrador, un video nuevo es {file, url} hasta que se sube. */
  const esVideo = p => typeof p === 'object' ? true : /\.(mp4|mov|webm)$/i.test(p || '');
  const verMedio = p => typeof p === 'object' ? p.url : src(p);

  /* Íconos: los mismos de lucide-react que usa PCC System, en SVG en línea */
  const P = {
    inicio: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
    autos: '<path d="m21 8-2 2-1.5-3.7A2 2 0 0 0 15.646 5H8.4a2 2 0 0 0-1.903 1.257L5 10 3 8"/><path d="M7 14h.01"/><path d="M17 14h.01"/><rect width="18" height="8" x="3" y="10" rx="2"/><path d="M5 18v2"/><path d="M19 18v2"/>',
    citas: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="M8 14h.01"/><path d="M12 14h.01"/><path d="M16 14h.01"/><path d="M8 18h.01"/><path d="M12 18h.01"/><path d="M16 18h.01"/>',
    ventas: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
    prospectos: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    solicitudes: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
    salir: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
    web: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
    recargar: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    mas: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    wa: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
    basura: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>',
    foto: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
    atras: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    flecha: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    chev: '<path d="m9 18 6-6-6-6"/>',
    buscar: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    sube: '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
    listo: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    separado: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
    vendido: '<path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"/><path d="m9 12 2 2 4-4"/>',
    monedas: '<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="m16.71 13.88.7.71-2.82 2.82"/>',
    candado: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    usuario: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    reloj: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    externa: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3"/>',
    lapiz: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/>',
    billete: '<rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>',
    historial: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
    maletin: '<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/>',
    banco: '<line x1="3" x2="21" y1="22" y2="22"/><line x1="6" x2="6" y1="18" y2="11"/><line x1="10" x2="10" y1="18" y2="11"/><line x1="14" x2="14" y1="18" y2="11"/><line x1="18" x2="18" y1="18" y2="11"/><polygon points="12 2 20 7 4 7"/>',
    casa: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    firma: '<path d="M12 20h9"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"/>',
    pin: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
    rejilla: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
    usuarios: '<circle cx="18" cy="15" r="3"/><circle cx="9" cy="7" r="4"/><path d="M10 15H6a4 4 0 0 0-4 4v2"/><path d="m21.7 16.4-.9-.3"/><path d="m15.2 13.9-.9-.3"/><path d="m16.6 18.7.3-.9"/><path d="m19.1 12.2.3-.9"/><path d="m19.6 18.7-.4-1"/><path d="m16.8 12.3-.4-1"/><path d="m14.3 16.6 1-.4"/><path d="m20.7 13.8 1-.4"/>',
    llave: '<path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"/><circle cx="16.5" cy="7.5" r=".5" fill="currentColor"/>',
    escudo: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
    abierto: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>',
    palomita: '<path d="M20 6 9 17l-5-5"/>',
    tache: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    agregaUsuario: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" x2="19" y1="8" y2="14"/><line x1="22" x2="16" y1="11" y2="11"/>',
    arroba: '<circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"/>',
    tel: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    alerta: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>'
  };
  const ico = (n, c = '') => `<span class="ico ${c}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${P[n] || ''}</svg></span>`;
  const pintaIconos = (r = document) => r.querySelectorAll('[data-ico]').forEach(e => { e.outerHTML = ico(e.dataset.ico) });

  /* Lo mismo que el servidor (KINDS en backend/src/index.js) */
  const TIPOS = {
    citas: {titulo: 'Citas', sub: 'Visitas agendadas desde el sitio.', estados: ['Pendiente', 'Confirmada', 'Atendida', 'Cancelada'], buscar: 'Folio, cliente, teléfono o auto'},
    ventas: {titulo: 'Venta de autos', sub: 'Clientes que quieren vender su auto o darlo a cuenta.', estados: ['Nueva', 'Contactado', 'Oferta enviada', 'Revisión agendada', 'Comprado', 'Descartado'], buscar: 'Folio, cliente o su auto'},
    prospectos: {titulo: 'Prospectos de crédito', sub: 'Personas que dejaron sus datos en la página de Crédito.', estados: ['Nuevo', 'Contactado', 'Solicitud iniciada', 'Cerrado'], buscar: 'Folio, cliente, teléfono o correo'},
    solicitudes: {titulo: 'Solicitudes de crédito', sub: 'Solicitudes completas enviadas desde el sitio.', estados: ['Recibida', 'En revisión', 'Enviada al banco', 'Aprobada', 'Rechazada'], buscar: 'Folio, cliente o auto'}
  };
  const NUEVO = {citas: 'Pendiente', ventas: 'Nueva', prospectos: 'Nuevo', solicitudes: 'Recibida'};
  const TONO = {Pendiente: 'zona', Nueva: 'zona', Nuevo: 'zona', Recibida: 'zona', Confirmada: 'proceso', Contactado: 'proceso', 'En revisión': 'proceso', 'Oferta enviada': 'proceso', 'Solicitud iniciada': 'proceso', 'Revisión agendada': 'aviso', 'Enviada al banco': 'aviso', Atendida: 'bien', Comprado: 'bien', Aprobada: 'bien', Cerrado: 'bien', Cancelada: 'neutro', Descartado: 'neutro', Rechazada: 'mal'};
  const pill = (s, t = TONO[s] || 'neutro') => `<span class="pill t-${t}"><i></i>${esc(s)}</span>`;
  /* Secciones del menú: puntito + título, como PCC. «Administración» solo la ven los administradores. */
  const TODAS = [
    {titulo: 'Resumen', items: [['inicio', 'Inicio', 'Inicio']]},
    {titulo: 'Inventario', items: [['autos', 'Autos', 'Autos']]},
    {titulo: 'Clientes', items: [['citas', 'Citas', 'Citas'], ['ventas', 'Venta de autos', 'Venden']]},
    {titulo: 'Crédito', items: [['prospectos', 'Prospectos de crédito', 'Prospectos', 'Prospectos'], ['solicitudes', 'Solicitudes de crédito', 'Crédito', 'Solicitudes']]},
    {titulo: 'Administración', soloAdmin: true, items: [['usuarios', 'Usuarios', 'Usuarios']]}
  ];
  const esAdmin = () => yo.role === 'admin';
  const secciones = () => TODAS.filter(s => !s.soloAdmin || esAdmin());
  const NOMBRE = Object.fromEntries(TODAS.flatMap(s => s.items.map(([k, t]) => [k, t])));
  const CORTO = Object.fromEntries(TODAS.flatMap(s => s.items.map(([k, , c]) => [k, c])));
  const CELULAR = ['inicio', 'autos', 'citas', 'ventas', 'solicitudes'];
  const TIPOS_AUTO = ['SUV', 'Sedán', 'Pick Up', 'Hatchback'];
  const FIN = {bancario: 'Crédito bancario', autofin: 'Autofinanciamiento', remate: 'Remate de contado'};
  const MARCAS = ['volkswagen', 'suzuki', 'cupra', 'nissan', 'toyota', 'ram', 'chevrolet', 'kia', 'bmw', 'mercedes-benz', 'honda', 'seat'];

  let usuario = '', yo = {}, usuarios = [], filtroUsr = '', claveDe = null, autos = [], reg = {citas: [], ventas: [], prospectos: [], solicitudes: []}, cargado = false;
  const filtro = {autos: 'todos', citas: '', ventas: '', prospectos: '', solicitudes: ''};
  const busca = {autos: '', citas: '', ventas: '', prospectos: '', solicitudes: ''};
  let editando = null, fotosBorrador = [], rango = '30', metrica = 'contactos';

  /* ---------- API ---------- */
  async function api(path, {method = 'GET', body, raw} = {}) {
    try {
      const r = await fetch('/api/' + path, {method, credentials: 'same-origin', headers: raw ? {'content-type': raw.type} : body ? {'content-type': 'application/json'} : {}, body: raw || (body ? JSON.stringify(body) : undefined)});
      const data = await r.json().catch(() => ({}));
      if (r.status === 401 && path !== 'admin/login' && path !== 'admin/me') sesionTerminada();
      return {ok: r.ok, status: r.status, data};
    } catch { return {ok: false, status: 0, data: {error: 'No hay conexión con el servidor.'}} }
  }
  let avisoT;
  function aviso(t) { const a = $('#aviso'); a.textContent = t; a.hidden = false; clearTimeout(avisoT); avisoT = setTimeout(() => a.hidden = true, 3200) }

  /* ---------- sesión ---------- */
  function errorEntrar(msg) { const e = $('#loginError'); e.textContent = msg || ''; e.hidden = !msg }
  /* Entrar ⇄ Pide acceso ⇄ Listo (misma caja de la pantalla de entrar) */
  function pantallaEntrar(cual) {
    $('#loginForm').hidden = cual !== 'entrar'; $('#pedirForm').hidden = cual !== 'pedir'; $('#pedirListo').hidden = cual !== 'listo';
    document.title = (cual === 'entrar' ? 'Entrar' : 'Pide acceso') + ' · Panel Lomelí';
    const foco = cual === 'entrar' ? '#loginForm [name=usuario]' : cual === 'pedir' ? '#pedirForm [name=nombre]' : '#pedirListo button';
    setTimeout(() => $(foco)?.focus(), 0);
  }
  function errorPedir(msg) { const e = $('#pedirError'); e.textContent = msg || ''; e.hidden = !msg }
  document.addEventListener('click', e => {
    if (e.target.closest('[data-pedir]')) { errorPedir(''); pantallaEntrar('pedir') }
    if (e.target.closest('[data-entrar]')) { errorEntrar(''); pantallaEntrar('entrar') }
  });
  $('#pedirForm').addEventListener('submit', async e => {
    e.preventDefault();
    const f = new FormData(e.target), b = $('#pedirForm button[type=submit]'), v = k => String(f.get(k) || '').trim();
    const tel = v('telefono').replace(/\D/g, '');
    if (v('nombre').length < 2) return errorPedir('Escribe tu nombre.');
    if (!/^[a-zA-Z0-9._-]{3,30}$/.test(v('usuario'))) return errorPedir('El usuario debe tener de 3 a 30 letras o números, sin espacios ni acentos.');
    if (String(f.get('password')).length < 8) return errorPedir('La contraseña debe tener al menos 8 caracteres.');
    if (f.get('password') !== f.get('password2')) return errorPedir('Las contraseñas no coinciden.');
    if (tel && tel.length !== 10) return errorPedir('El teléfono debe tener 10 dígitos (o déjalo vacío).');
    b.disabled = true; b.textContent = 'Enviando…'; errorPedir('');
    const r = await api('admin/pedir-acceso', {method: 'POST', body: {nombre: v('nombre'), usuario: v('usuario'), password: f.get('password'), telefono: tel, website: f.get('website')}});
    b.disabled = false; b.textContent = 'Pedir acceso';
    if (!r.ok) return errorPedir(r.data.error || 'No se pudo enviar. Intenta de nuevo.');
    e.target.reset(); pantallaEntrar('listo');
  });
  function verEntrar(msg) {
    $('#app').hidden = true; $('#entrar').hidden = false; errorEntrar(msg); pantallaEntrar('entrar');
    document.title = 'Entrar · Panel Lomelí';
    setTimeout(() => $('#loginForm [name=usuario]').focus(), 0);
  }
  function sesionTerminada() { usuario = ''; yo = {}; cargado = false; verEntrar('Tu sesión terminó. Vuelve a entrar.') }
  const iniciales = n => String(n || '').trim().split(/\s+/).slice(0, 2).map(p => p[0] || '').join('').toUpperCase() || '?';
  const ROL = {admin: 'Administrador', empleado: 'Empleado'};
  function pintaQuien() { $('#quien').textContent = yo.name || usuario; $('#quienRol').textContent = ROL[yo.role] || ''; $('#avatar').textContent = iniciales(yo.name || usuario) }
  function ponYo(d) { usuario = d.user; yo = {user: d.user, name: d.name || d.user, role: d.role} }
  async function verApp() {
    $('#entrar').hidden = true; $('#app').hidden = false;
    pintaQuien();
    if (!location.hash) history.replaceState(null, '', '#inicio');
    leerRuta(); pinta(); await cargar(); pinta();
  }
  $('#loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    const f = new FormData(e.target), b = $('#loginForm button[type=submit]');
    if (!f.get('usuario') || !f.get('password')) return errorEntrar('Escribe tu usuario y tu contraseña.');
    b.disabled = true; b.textContent = 'Revisando…'; errorEntrar('');
    const r = await api('admin/login', {method: 'POST', body: {usuario: f.get('usuario'), password: f.get('password')}});
    b.disabled = false; b.textContent = 'Entrar';
    if (r.ok) { ponYo(r.data); e.target.reset(); verApp() }
    else errorEntrar(r.data.error || 'Usuario o contraseña incorrectos.');
  });
  $('#verClave').addEventListener('click', () => { const i = $('#loginForm [name=password]'), v = i.type === 'password'; i.type = v ? 'text' : 'password'; $('#verClave').textContent = v ? 'Ocultar' : 'Ver'; $('#verClave').setAttribute('aria-label', v ? 'Ocultar contraseña' : 'Mostrar contraseña') });
  async function salir() {
    await api('admin/logout', {method: 'POST'});
    usuario = ''; yo = {}; usuarios = []; claveDe = null; autos = []; reg = {citas: [], ventas: [], prospectos: [], solicitudes: []}; cargado = false; editando = null;
    verEntrar('Cerraste sesión.');
  }
  document.addEventListener('click', e => { if (e.target.closest('[data-salir]')) salir() });
  /* Cambiar mi contraseña (cualquier usuario): ventana con la actual, la nueva y repetirla. */
  document.addEventListener('click', e => { if (e.target.closest('[data-mi-clave]')) abrirMiClave() });
  function abrirMiClave() {
    let d = $('#miClave');
    if (!d) {
      document.body.insertAdjacentHTML('beforeend', `<dialog id="miClave" class="miClave"><form method="dialog" novalidate><h2>Cambiar mi contraseña</h2>
        <label class="campo">Contraseña actual<input name="actual" type="password" autocomplete="current-password" required></label>
        <label class="campo">Contraseña nueva <small>(mínimo 8)</small><input name="nueva" type="password" autocomplete="new-password" required></label>
        <label class="campo">Repite la nueva<input name="nueva2" type="password" autocomplete="new-password" required></label>
        <label class="check"><input type="checkbox" name="ver">Mostrar contraseñas</label>
        <p class="error" role="alert"></p>
        <div class="botonera"><button class="btn" value="guardar">Guardar</button><button class="btn btnGhost" type="button" data-cerrar>Cancelar</button></div></form></dialog>`);
      d = $('#miClave'); const f = d.querySelector('form'), err = d.querySelector('.error');
      d.querySelector('[data-cerrar]').onclick = () => d.close();
      f.elements.ver.onchange = e => ['actual', 'nueva', 'nueva2'].forEach(n => f.elements[n].type = e.target.checked ? 'text' : 'password');
      f.addEventListener('submit', async e => {
        e.preventDefault(); err.textContent = '';
        const actual = f.elements.actual.value, nueva = f.elements.nueva.value;
        if (!actual) return err.textContent = 'Escribe tu contraseña actual.';
        if (nueva.length < 8) return err.textContent = 'La contraseña nueva debe tener al menos 8 caracteres.';
        if (nueva !== f.elements.nueva2.value) return err.textContent = 'Las contraseñas nuevas no coinciden.';
        const b = f.querySelector('[value=guardar]'); b.disabled = true; b.textContent = 'Guardando…';
        const r = await api('admin/mi-clave', {method: 'POST', body: {actual, nueva}});
        b.disabled = false; b.textContent = 'Guardar';
        if (!r.ok) return err.textContent = r.data.error || 'No se pudo cambiar.';
        d.close(); aviso('Contraseña cambiada. Úsala la próxima vez que entres.');
      });
    }
    const f = d.querySelector('form'); f.reset(); d.querySelector('.error').textContent = ''; ['actual', 'nueva', 'nueva2'].forEach(n => f.elements[n].type = 'password');
    d.showModal(); f.elements.actual.focus();
  }

  /* ---------- datos ---------- */
  async function cargar() {
    /* Primero «quién soy» (si un administrador te cambió el rol, el menú se ajusta). */
    const me = await api('admin/me'); if (!me.ok || !me.data.user) { if (me.ok) sesionTerminada(); return }
    ponYo(me.data); pintaQuien();
    const [a, u, ...rs] = await Promise.all([api('admin/vehicles'), esAdmin() ? api('admin/usuarios') : null, ...Object.keys(reg).map(k => api('admin/registros/' + k))]);
    if (a.status === 401) return;
    if (a.ok) autos = a.data.vehicles || [];
    usuarios = u && u.ok ? u.data.users || [] : [];
    Object.keys(reg).forEach((k, i) => { if (rs[i].ok) reg[k] = rs[i].data.records || [] });
    if (!a.ok || (u && !u.ok) || rs.some(r => !r.ok)) aviso('No se pudo leer todo del servidor. Toca Actualizar.');
    cargado = true;
  }
  const pendientes = () => usuarios.filter(x => x.status === 'pendiente').length;
  const nuevos = k => k === 'usuarios' ? (esAdmin() ? pendientes() : 0) : NUEVO[k] ? reg[k].filter(r => r.status === NUEVO[k]).length : 0;

  /* ---------- menú lateral, migas y barra del celular ---------- */
  function pintaMenu(r) {
    $('#nav').innerHTML = secciones().map(s => `<div><div class="navCab"><i></i><span>${esc(s.titulo)}</span></div><div class="navItems">${s.items.map(([k, t, , n]) => `<a class="navLiga" href="#${k}" ${r === k ? 'aria-current="page"' : ''}>${ico(k)}<span>${esc(n || t)}</span>${nuevos(k) ? `<span class="cuenta" title="${k === 'usuarios' ? 'Solicitudes de acceso' : 'Nuevos'}">${nuevos(k)}</span>` : ''}</a>`).join('')}</div></div>`).join('');
    $('#barraCel').innerHTML = CELULAR.map(k => `<a href="#${k}" ${r === k ? 'aria-current="page"' : ''}>${ico(k)}${nuevos(k) ? `<span class="punto">${nuevos(k)}</span>` : ''}<span>${esc(CORTO[k])}</span></a>`).join('');
  }
  const atrasDe = (r, id) => id ? '#' + r : '#inicio';
  function pintaMigas(r, id) {
    const sec = TODAS.find(s => s.items.some(([k]) => k === r));
    const atras = r !== 'inicio' || id ? `<a class="btnAtras" href="${atrasDe(r, id)}">${ico('atras', 'i17')}Atrás</a>` : '';
    $('#migas').innerHTML = `${atras}<a class="migaSeccion" href="#${sec.items[0][0]}"><span><i></i>${esc(sec.titulo)}</span></a>${ico('chev', 'i14 chev')}<a class="migaPantalla" href="#${r}">${ico(r, 'i15')}<span>${esc(NOMBRE[r])}</span></a>${id ? `${ico('chev', 'i14 chev siempre')}<span class="migaDetalle">${id === 'nuevo' ? 'Nuevo' : 'Detalle'}</span>` : ''}`;
    $('#atrasCel').innerHTML = atras;
  }

  /* ---------- rutas ---------- */
  function ruta() { const [r, id] = location.hash.slice(1).split('/'); return {r: NOMBRE[r] && (r !== 'usuarios' || esAdmin()) ? r : 'inicio', id: id ? decodeURIComponent(id) : ''} }
  function leerRuta() {
    const {r, id} = ruta(); editando = null;
    if (r === 'autos' && id === 'nuevo') { editando = ''; fotosBorrador = [] }
    else if (r === 'autos' && id) { const c = autos.find(x => x.id === id); if (c || !cargado) { editando = id; fotosBorrador = [...(c?.photos || [])] } }
  }
  window.addEventListener('hashchange', async () => { if (!usuario) return; leerRuta(); pinta(); window.scrollTo(0, 0); await cargar(); if (!usuario) return; if (ruta().r === 'autos' && editando && !$('#formAuto')) leerRuta(); refrescar() });
  function pinta(silencioso) {
    if (!usuario) return;
    const {r, id} = ruta(), v = $('#vista');
    pintaMenu(r); pintaMigas(r, id);
    document.title = NOMBRE[r] + ' · Panel Lomelí';
    if (!cargado) { v.innerHTML = '<p class="cargando">Cargando…</p>'; return }
    if (r === 'autos' && editando && !autos.some(x => x.id === editando)) editando = null;
    const y = window.scrollY;
    v.innerHTML = r === 'inicio' ? vInicio() : r === 'usuarios' ? vUsuarios() : r === 'autos' ? vAutos() : r === 'solicitudes' && id ? vSolicitud(id) : vRegistros(r);
    if (r === 'autos' && editando !== null) prepararForm();
    if (r === 'inicio') prepararGrafica();
    if (silencioso) window.scrollTo(0, y);
  }
  /* Vuelve a pintar sin perder lo que se está escribiendo (formulario de auto o buscador). */
  function refrescar() {
    const r = ruta().r;
    if (r === 'autos' && $('#formAuto') && $('#listaAutos')) { pintaMenu('autos'); $('#listaAutos').innerHTML = listaAutos() }
    else pinta(true);
  }
  $('#recargar').addEventListener('click', async () => { const b = $('#recargar'); b.disabled = true; await cargar(); b.disabled = false; refrescar(); aviso('Datos actualizados.') });

  /* ---------- piezas (como components/ui.tsx de PCC) ---------- */
  const titulo = (t, sub, extra = '') => `<div class="titulo"><div class="tituloTxt"><div><h1>${esc(t)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}</div></div>${extra ? `<div class="tituloAcc">${extra}</div>` : ''}</div>`;
  const seccionCab = (icon, t, sub, extra = '') => `<div class="seccionCab"><div><span class="chip chip40">${ico(icon, 'i20')}</span><div><h2>${esc(t)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}</div></div>${extra}</div>`;
  const tabs = (items, val, attr) => `<div class="tabs" role="group">${items.map(([k, t, n]) => `<button type="button" ${attr}="${esc(k)}" aria-pressed="${k === val}">${esc(t)}${n !== undefined ? `<small class="cifra">${n}</small>` : ''}</button>`).join('')}</div>`;
  const kpi = (label, value, icon, hint) => `<div class="card kpi"><div class="kpiCab"><span>${esc(label)}</span><span class="chip">${ico(icon)}</span></div><div class="kpiNum">${value}</div>${hint ? `<div class="kpiNota">${esc(hint)}</div>` : ''}</div>`;
  const vacio = (icon, t, sub) => `<div class="vacio"><span class="chip">${ico(icon, 'i22')}</span><b>${esc(t)}</b>${sub ? `<p>${esc(sub)}</p>` : ''}</div>`;
  const buscador = (k, ph) => `<label class="buscar"><span class="sr">Buscar</span>${ico('buscar')}<input class="input" type="search" data-busca="${k}" value="${esc(busca[k])}" placeholder="${esc(ph)}"></label>`;
  const wa = (tel, msg) => /^\d{10}$/.test(tel || '') ? `<a class="btn btnWa btnChico" target="_blank" rel="noopener" href="https://wa.me/52${tel}?text=${encodeURIComponent(msg)}">${ico('wa', 'i16')}WhatsApp</a>` : '';
  const nombreAuto = c => (c.title || `${c.marca} ${c.modelo} ${c.version || ''} ${c.year || ''}`).replace(/\s+/g, ' ').trim();
  const portada = c => { const p = (c.photos || []).find(x => !esVideo(x)); if (p) return src(p); const m = String(c.marca || '').toLowerCase(); return MARCAS.includes(m) ? `/assets/marcas/${m}.svg` : '/assets/logo.svg' };
  const nombreSol = r => { const p = r.p || {}; return [p.nombre, p.paterno, p.materno].filter(Boolean).join(' ') || 'Sin nombre' };
  const clienteDe = (k, r) => k === 'solicitudes' ? nombreSol(r) : r.name;
  const telDe = (k, r) => k === 'solicitudes' ? r.p?.tel : r.phone;

  /* ---------- Inicio (app/page.tsx + components/Charts.tsx) ---------- */
  const DAY = 86400000;
  const RANGOS = [['7', '7 días', 'los 7 días anteriores'], ['30', '30 días', 'los 30 días anteriores'], ['90', '3 meses', 'los 3 meses anteriores'], ['180', '6 meses', 'los 6 meses anteriores']];
  const inicioDia = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime() };
  const cambio = (a, b) => b > 0 ? (a - b) / b : null;
  const fechaC = t => new Date(t).toLocaleDateString('es-MX', {day: 'numeric', month: 'short'});
  /* Cuántos llegaron por día (o por semana) en el periodo y en el periodo anterior, por tipo. */
  function serie(dias) {
    const n0 = Date.now(), from = inicioDia(n0) - (dias - 1) * DAY, prevFrom = from - dias * DAY, paso = dias <= 30 ? 1 : 7, n = Math.ceil(dias / paso);
    const out = {from, prevFrom, to: inicioDia(n0), paso, n, t: Array.from({length: n}, (_, i) => from + i * paso * DAY)};
    for (const k of Object.keys(reg)) {
      const cur = Array(n).fill(0), prev = Array(n).fill(0);
      for (const r of reg[k]) {
        const t = new Date(r.createdAt).getTime(); if (isNaN(t)) continue;
        if (t >= from) cur[Math.min(n - 1, Math.floor((inicioDia(t) - from) / (paso * DAY)))]++;
        else if (t >= prevFrom) { const i = Math.floor((inicioDia(t) - prevFrom) / (paso * DAY)); if (i >= 0) prev[Math.min(n - 1, i)]++ }
      }
      out[k] = {cur, prev, total: cur.reduce((a, b) => a + b, 0), antes: prev.reduce((a, b) => a + b, 0)};
    }
    const suma = key => out.t.map((_, i) => Object.keys(reg).reduce((s, k) => s + out[k][key][i], 0));
    out.contactos = {cur: suma('cur'), prev: suma('prev')}; out.contactos.total = out.contactos.cur.reduce((a, b) => a + b, 0); out.contactos.antes = out.contactos.prev.reduce((a, b) => a + b, 0);
    return out;
  }
  function delta(v, largo) {
    if (v === null) return `<span class="delta"><span>Sin datos del periodo anterior</span></span>`;
    const p = Math.round(Math.abs(v) * 100);
    return `<span class="delta"><b class="${v > 0 ? 'sube' : v < 0 ? 'baja' : 'igual'}">${v >= 0 ? '↑' : '↓'} ${p}%</b>${largo ? `<span>${esc(largo)}</span>` : ''}</span>`;
  }
  const topeBonito = v => { if (v <= 0) return 1; const m = 10 ** Math.floor(Math.log10(v)), f = v / m; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * m };
  /* Curva suave que no se pasa de los puntos (monótona), igual que Charts.tsx */
  function curva(pts) {
    const n = pts.length; if (!n) return '';
    if (n < 3) return pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
    const d = pts.slice(1).map(([x, y], i) => (y - pts[i][1]) / (x - pts[i][0]));
    const m = pts.map((_, i) => i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
    let s = `M${pts[0][0].toFixed(2)},${pts[0][1].toFixed(2)}`;
    for (let i = 0; i < n - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], h = (x1 - x0) / 3; s += ` C${(x0 + h).toFixed(2)},${(y0 + m[i] * h).toFixed(2)} ${(x1 - h).toFixed(2)},${(y1 - m[i + 1] * h).toFixed(2)} ${x1.toFixed(2)},${y1.toFixed(2)}` }
    return s;
  }
  let grafica = null;
  function chart(S, cur, prev, alto, leyenda) {
    const n = cur.length, tope = topeBonito(Math.max(...cur, ...prev, 0) * 1.08);
    const x = i => n <= 1 ? 50 : (i / (n - 1)) * 100, y = v => 100 - (v / tope) * 100;
    const linea = curva(cur.map((v, i) => [x(i), y(v)])), lineaPrev = curva(prev.map((v, i) => [x(i), y(v)]));
    const marcas = [...new Set([0, Math.round((n - 1) / 3), Math.round(((n - 1) * 2) / 3), n - 1])], ancho = 100 / Math.max(1, n - 1);
    grafica = {S, cur, prev, x, y};
    return `<div class="chart"><div class="chartArea" id="chartArea" style="height:${alto}px">
      <span class="chartTope">${num(tope)}</span><div class="chartRaya"></div>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="gArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ef1234" stop-opacity=".2"/><stop offset="100%" stop-color="#ef1234" stop-opacity="0"/></linearGradient></defs>
        <path d="${linea} L100,100 L0,100 Z" fill="url(#gArea)"/>
        <path d="${lineaPrev}" fill="none" stroke="color-mix(in srgb, var(--zona) 45%, white)" stroke-width="1.75" stroke-dasharray="5 5" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
        <path d="${linea}" fill="none" stroke="var(--zona)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
        <line x1="0" y1="100" x2="100" y2="100" stroke="var(--line)" stroke-width="1" vector-effect="non-scaling-stroke"/></svg>
      <div id="chartHover"></div>
      <div class="chartZonas">${cur.map((_, i) => { const l = Math.max(0, x(i) - ancho / 2), r = Math.min(100, x(i) + ancho / 2); return `<div data-pt="${i}" style="left:${l}%;width:${r - l}%"></div>` }).join('')}</div>
    </div>
    <div class="chartEje">${marcas.map(i => `<span style="left:${x(i)}%;transform:translateX(${i === 0 ? '0' : i === n - 1 ? '-100%' : '-50%'})">${fechaC(S.t[i])}</span>`).join('')}</div>
    <div class="leyenda"><span><span class="lActual"></span>${esc(leyenda[0])}</span><span><span class="lAntes"></span>${esc(leyenda[1])}</span></div></div>`;
  }
  function prepararGrafica() {
    const a = $('#chartArea'); if (!a || !grafica) return;
    const pon = i => {
      const {S, cur, prev, x, y} = grafica, h = $('#chartHover'); if (i === null) { h.innerHTML = ''; return }
      const xi = x(i), etq = metrica === 'citas' ? 'citas' : 'contactos';
      h.innerHTML = `<div class="chartGuia" style="left:${xi}%"></div><div class="chartPunto" style="left:${xi}%;top:${y(cur[i])}%"></div>
        <div class="chartTip" style="left:${xi}%;top:${Math.max(18, y(cur[i]))}%;transform:translateX(${xi < 15 ? '0' : xi > 85 ? '-100%' : '-50%'}) translateY(calc(-100% - 12px))"><span>${S.paso > 1 ? 'Semana del ' + fechaC(S.t[i]) : fechaC(S.t[i])}</span><b>${plural(cur[i], etq.slice(0, -1), etq)}</b><span>Antes: ${num(prev[i])}</span></div>`;
    };
    a.addEventListener('mouseover', e => { const z = e.target.closest('[data-pt]'); if (z) pon(Number(z.dataset.pt)) });
    a.addEventListener('click', e => { const z = e.target.closest('[data-pt]'); if (z) pon(Number(z.dataset.pt)) });
    a.addEventListener('mouseleave', () => pon(null));
  }
  function spark(data, w = 96, h = 36) {
    const mx = Math.max(...data, 1), pts = data.map((v, i) => [(i / Math.max(1, data.length - 1)) * w, h - 2 - (v / mx) * (h - 6)]), d = curva(pts);
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" height="${h}" preserveAspectRatio="none" aria-hidden="true" style="overflow:visible"><path d="${d} L${w},${h} L0,${h} Z" fill="url(#gSpark)"/><path d="${d}" fill="none" stroke="var(--zona)" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`;
  }
  const principal = (label, icon, s, antes, href) => `<a class="card principalK" href="${href}"><div class="lbl"><span class="chip chip28">${ico(icon)}</span>${esc(label)}</div><div class="abajo"><div><div class="num">${num(s.total)}</div>${delta(cambio(s.total, s.antes), antes)}</div>${spark(s.cur)}</div></a>`;
  const chico = (label, icon, value, nota, attrs) => `<a class="chico" ${attrs}><div class="lbl">${ico(icon)}<span>${esc(label)}</span></div><div class="val"><b>${value}</b>${nota ? `<span>${esc(nota)}</span>` : ''}</div></a>`;
  const aviso1 = (href, icon, tone, t, sub) => `<li><a class="aviso1" href="${href}"><span class="chipT tono-${tone}">${ico(icon)}</span><div><b>${esc(t)}</b><small>${esc(sub)}</small></div>${ico('chev')}</a></li>`;
  const acceso = (href, icon, t, sub, main, ext) => `<a class="acceso ${main ? 'main' : ''}" href="${href}" ${ext ? 'target="_blank" rel="noopener"' : ''}><span class="chip">${ico(icon)}</span><div><b>${esc(t)}</b><small>${esc(sub)}</small></div>${ico(ext ? 'externa' : 'flecha')}</a>`;

  function vInicio() {
    const ahora = new Date(), h = ahora.getHours(), saludo = h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
    const fecha = ahora.toLocaleDateString('es-MX', {weekday: 'long', day: 'numeric', month: 'long'});
    const R = RANGOS.find(x => x[0] === rango), S = serie(Number(rango)), M = metrica === 'citas' ? S.citas : S.contactos, corto = `vs. ${R[1]} antes`;
    const rangoTxt = (a, b) => `${fechaC(a)} – ${fechaC(b)}`;
    const t = hoy(), citasHoy = reg.citas.filter(c => c.date === t && c.status === 'Pendiente').length;
    const nSol = nuevos('solicitudes'), nVta = nuevos('ventas'), nPro = nuevos('prospectos'), nCitas = nuevos('citas');
    const disp = autos.filter(c => c.state === 'Disponible' && !c.separado), sep = autos.filter(c => c.state === 'Disponible' && c.separado).length, vend = autos.filter(c => c.state === 'Vendido').length;
    const valor = autos.filter(c => c.state === 'Disponible').reduce((s, c) => s + (Number(c.price) || 0), 0);
    const avisos = [
      citasHoy && aviso1('#citas', 'citas', 'bad', `${plural(citasHoy, 'cita pendiente', 'citas pendientes')} hoy`, 'Confírmalas o llama al cliente'),
      !citasHoy && nCitas && aviso1('#citas', 'citas', 'warn', `${plural(nCitas, 'cita sin confirmar', 'citas sin confirmar')}`, 'Pendientes de confirmar'),
      nSol && aviso1('#solicitudes', 'solicitudes', 'bad', `${plural(nSol, 'solicitud nueva', 'solicitudes nuevas')}`, 'Revisar y mandar al banco'),
      nVta && aviso1('#ventas', 'ventas', 'warn', `${plural(nVta, 'preoferta nueva', 'preofertas nuevas')}`, 'Clientes que quieren vender su auto'),
      nPro && aviso1('#prospectos', 'prospectos', 'warn', `${plural(nPro, 'prospecto nuevo', 'prospectos nuevos')}`, 'Dejaron sus datos para crédito'),
      nuevos('usuarios') && aviso1('#usuarios', 'usuarios', 'warn', `${plural(nuevos('usuarios'), 'persona pide', 'personas piden')} acceso al panel`, 'Acéptalas o recházalas en Usuarios')
    ].filter(Boolean);
    return `<div class="inicio">
      ${titulo(saludo, `${fecha.charAt(0).toUpperCase() + fecha.slice(1)} · así va Lomelí.`, tabs(RANGOS.map(([k, l]) => [k, l]), rango, 'data-rango'))}
      <section class="card grafica"><div class="graficaCab"><div>
          <div class="xs">${metrica === 'citas' ? 'Citas' : 'Contactos'} · últimos ${R[1]}${S.paso > 1 ? ' (por semana)' : ''}</div>
          <div class="graficaTotal"><b>${num(M.total)}</b>${delta(cambio(M.total, M.antes), 'contra ' + R[2])}</div></div>
          <div class="metrica" role="group" aria-label="Qué se grafica">${[['contactos', 'Contactos'], ['citas', 'Citas']].map(([k, l]) => `<button type="button" data-metrica="${k}" aria-pressed="${metrica === k}">${l}</button>`).join('')}</div>
        </div>${chart(S, M.cur, M.prev, 168, [rangoTxt(S.from, S.to), rangoTxt(S.prevFrom, S.from - DAY)])}
        <svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="gSpark" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ef1234" stop-opacity=".18"/><stop offset="100%" stop-color="#ef1234" stop-opacity="0"/></linearGradient></defs></svg>
      </section>
      <div class="kpiFila">
        ${principal('Citas', 'citas', S.citas, corto, '#citas')}
        ${principal('Solicitudes de crédito', 'solicitudes', S.solicitudes, corto, '#solicitudes')}
        ${principal('Venta de autos', 'ventas', S.ventas, corto, '#ventas')}
        ${principal('Prospectos', 'prospectos', S.prospectos, corto, '#prospectos')}
        <div class="chicos">
          ${chico('Autos disponibles', 'autos', num(disp.length), 'en el sitio', 'href="#autos" data-ir-filtro="disponibles"')}
          ${chico('Separados', 'separado', num(sep), 'con apartado', 'href="#autos" data-ir-filtro="separados"')}
          ${chico('Vendidos', 'vendido', num(vend), 'en el inventario', 'href="#autos" data-ir-filtro="vendidos"')}
          ${chico('Valor del inventario', 'monedas', money(valor), '', 'href="#autos" data-ir-filtro="todos"')}
        </div>
      </div>
      <div class="abajoInicio">
        <section class="card atender"><div class="atenderCab"><h2>Para atender hoy${avisos.length ? `<span class="contador">${avisos.length}</span>` : ''}</h2><a class="ligaZona" href="#citas">Ver citas ${ico('flecha', 'i12')}</a></div>
          ${avisos.length ? `<ul>${avisos.join('')}</ul>` : `<div class="enOrden"><div><span class="chip">${ico('listo', 'i20')}</span><b>Todo en orden</b><small>Nada urgente por hoy.</small></div></div>`}
        </section>
        <section class="accesos"><h2>Accesos rápidos</h2><div class="accesosRejilla">
          ${acceso('#autos/nuevo', 'mas', 'Agregar auto', 'Se publica en el inventario', true)}
          ${acceso('#citas', 'citas', 'Ver citas', 'Visitas agendadas')}
          ${acceso('#solicitudes', 'solicitudes', 'Solicitudes de crédito', 'Revisar y mandar al banco')}
          ${acceso('../index.html', 'web', 'Ver el sitio', 'Como lo ve el cliente', false, true)}
        </div></section>
      </div>
      <section class="menuCel" aria-label="Todas las pantallas"><h2>Todas las pantallas</h2>
        ${secciones().map(s => `<div><div class="navCab"><i></i><span>${esc(s.titulo)}</span></div><div class="menuCelRejilla">${s.items.map(([k, l]) => `<a href="#${k}">${ico(k)}<span>${esc(l)}</span></a>`).join('')}</div></div>`).join('')}
        <div><div class="navCab"><i></i><span>Cuenta</span></div><div class="menuCelRejilla"><a href="../index.html" target="_blank" rel="noopener">${ico('web')}<span>Ver el sitio</span></a><button type="button" data-mi-clave>${ico('llave')}<span>Cambiar mi contraseña</span></button><button type="button" data-salir>${ico('salir')}<span>Cerrar sesión (${esc(yo.name || usuario)})</span></button></div></div>
      </section>
    </div>`;
  }

  /* ---------- Autos (como Productos de PCC) ---------- */
  const FILTROS_AUTO = [['todos', 'Todos', () => true], ['disponibles', 'Disponibles', c => c.state === 'Disponible' && !c.separado], ['separados', 'Separados', c => c.state === 'Disponible' && c.separado], ['vendidos', 'Vendidos', c => c.state === 'Vendido'], ['ocultos', 'Ocultos', c => c.state === 'Oculto']];
  const edoAuto = c => c.state === 'Disponible' ? (c.separado ? 'Separado' : 'Disponible') : c.state;
  const TONO_AUTO = {Disponible: 'bien', Separado: 'aviso', Vendido: 'zona', Oculto: 'neutro'};
  const selAuto = c => `<select class="selEstado t-${TONO_AUTO[edoAuto(c)]}" data-estado-auto="${esc(c.id)}" aria-label="Estado de ${esc(nombreAuto(c))}">${Object.keys(TONO_AUTO).map(s => `<option ${s === edoAuto(c) ? 'selected' : ''}>${s}</option>`).join('')}</select>`;
  const autosFiltrados = () => { const f = FILTROS_AUTO.find(x => x[0] === filtro.autos) || FILTROS_AUTO[0], q = busca.autos.toLowerCase(); return autos.filter(f[2]).filter(c => !q || (nombreAuto(c) + ' ' + (c.folio || '') + ' ' + (c.year || '')).toLowerCase().includes(q)) };
  function vAutos() {
    return titulo('Autos', 'Lo que se ve en el inventario del sitio. Busca por marca, modelo, año o folio.', `<span class="contador" id="cuentaAutos">${autosFiltrados().length} de ${autos.length}</span><a class="btn" href="#autos/nuevo">${ico('mas')}Agregar auto</a>`)
      + (editando !== null ? formAuto() : '')
      + `<section class="card" style="margin-bottom:24px">${buscador('autos', 'Ej. jetta 2023, kicks o folio')}
        <div class="filtroFila"><span>Estado</span><div class="fichas" role="group" aria-label="Filtrar por estado">${FILTROS_AUTO.map(([k, t, fn]) => `<button type="button" data-filtro-auto="${k}" aria-pressed="${k === filtro.autos}">${t}<small class="cifra">${autos.filter(fn).length}</small></button>`).join('')}</div></div></section>
      <div id="listaAutos">${listaAutos()}</div>`;
  }
  function listaAutos() {
    const lista = autosFiltrados(), cta = $('#cuentaAutos'); if (cta) cta.textContent = `${lista.length} de ${autos.length}`;
    if (!lista.length) return vacio('autos', autos.length ? 'No hay autos con ese filtro' : 'Todavía no hay autos', autos.length ? 'Prueba con otro estado o búsqueda.' : 'Toca «Agregar auto» para publicar el primero.');
    return `<div class="tablaCaja autosTabla"><table><thead><tr><th>Auto</th><th></th><th class="der">Precio</th><th>Estado</th><th class="der">Acciones</th></tr></thead><tbody>${lista.map(c => { const fotos = (c.photos || []).filter(x => !esVideo(x)).length, videos = (c.photos || []).length - fotos; return `<tr>
      <td class="sinEt"><img class="miniFoto ${fotos ? '' : 'logoMarca'}" src="${esc(portada(c))}" alt="" loading="lazy"></td>
      <td class="celPrincipal"><b>${esc(nombreAuto(c))}</b><small>${esc([c.folio, c.km !== null && c.km !== undefined ? num(c.km) + ' km' : '', c.tipo, c.sucursal ? 'Suc. ' + c.sucursal : ''].filter(Boolean).join(' · '))}</small><div class="etqs">${(c.tags || []).map(t => `<span class="etq ${t === 'demanda' ? 'rojo' : ''}">${t === 'nuevo' ? 'Recién llegado' : 'Alta demanda'}</span>`).join('')}<span class="etq">${plural(fotos, 'foto', 'fotos')}${videos ? ' · ' + plural(videos, 'video', 'videos') : ''}</span></div></td>
      <td class="celLado der"><b class="cifra">${money(c.price)}</b><small>${esc(FIN[c.fin] || FIN.bancario)}${c.fin === 'remate' && c.listPrice ? ' · lista ' + money(c.listPrice) : ''}</small></td>
      <td class="celEstado" data-et="Estado">${selAuto(c)}</td>
      <td class="celAcc"><div class="acciones">
        <a class="btn btnGhost btnChico" href="#autos/${encodeURIComponent(c.id)}">${ico('lapiz', 'i14')}Editar</a>
        <a class="btn btnGhost btnChico btnIco" href="/auto.html?id=${encodeURIComponent(c.id)}" target="_blank" rel="noopener" aria-label="Ver ${esc(nombreAuto(c))} en el sitio" title="Ver en el sitio">${ico('externa', 'i16')}</a>
        <button type="button" class="btn btnPeligro btnChico btnIco" data-borrar-auto="${esc(c.id)}" aria-label="Eliminar ${esc(nombreAuto(c))}" title="Eliminar">${ico('basura', 'i16')}</button>
      </div></td></tr>` }).join('')}</tbody></table></div>`;
  }
  function formAuto() {
    const c = editando ? autos.find(x => x.id === editando) : null;
    const v = c || {title: '', marca: '', modelo: '', version: '', year: new Date().getFullYear(), km: null, price: '', listPrice: 0, fin: 'bancario', tipo: 'SUV', trans: '', fuel: '', sucursal: '', folio: '', state: 'Disponible', separado: false, tags: ['nuevo'], description: ''};
    const op = (n, list, val) => `<select name="${n}">${list.map(([k, t]) => `<option value="${esc(k)}" ${String(k) === String(val ?? '') ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
    return `<form class="card formAuto" id="formAuto" novalidate>${seccionCab(c ? 'lapiz' : 'autos', c ? 'Editar auto' : 'Agregar auto', c ? nombreAuto(c) : 'Se publica en el inventario al guardar (si queda Disponible).')}
      <div class="rejilla">
        <label class="campo ancho">Título <small>(como en el catálogo, opcional)</small><input name="title" maxlength="90" value="${esc(v.title || '')}" placeholder="Ej. NISSAN KICKS 2023 PLATINUM"></label>
        <label class="campo">Marca<input name="marca" required maxlength="40" value="${esc(v.marca)}"></label>
        <label class="campo">Modelo<input name="modelo" required maxlength="60" value="${esc(v.modelo)}"></label>
        <label class="campo">Versión<input name="version" maxlength="60" value="${esc(v.version || '')}"></label>
        <label class="campo">Año<input name="year" type="number" inputmode="numeric" min="1950" max="2100" required value="${esc(v.year)}"></label>
        <label class="campo">Precio (MXN)<input name="price" type="number" inputmode="numeric" min="1" required value="${esc(v.price || '')}"></label>
        <label class="campo">Kilometraje <small>(vacío = sin dato)</small><input name="km" type="number" inputmode="numeric" min="0" value="${v.km ?? ''}"></label>
        <label class="campo">Forma de pago${op('fin', [['bancario', 'Crédito bancario + autofinanciamiento'], ['autofin', 'Solo autofinanciamiento'], ['remate', 'Remate de contado']], v.fin)}</label>
        <label class="campo">Precio de lista <small>(solo remate)</small><input name="listPrice" type="number" inputmode="numeric" min="0" value="${v.listPrice || ''}"></label>
        <label class="campo">Carrocería${op('tipo', TIPOS_AUTO.map(t => [t, t]), v.tipo)}</label>
        <label class="campo">Transmisión${op('trans', [['', 'Sin dato'], ['Automática', 'Automática'], ['Estándar', 'Estándar']], v.trans)}</label>
        <label class="campo">Combustible <small>(opcional)</small><input name="fuel" maxlength="30" value="${esc(v.fuel || '')}"></label>
        <label class="campo">Sucursal${op('sucursal', [['', 'Sin dato'], ['Sur', 'Sucursal Sur'], ['Norte', 'Sucursal Norte']], v.sucursal)}</label>
        <label class="campo">Folio <small>(opcional)</small><input name="folio" maxlength="20" value="${esc(v.folio || '')}"></label>
        <label class="campo">Estado${op('state', [['Disponible', 'Disponible'], ['Vendido', 'Vendido'], ['Oculto', 'Oculto (no se ve en el sitio)']], v.state)}</label>
      </div>
      <div style="margin-top:16px"><label class="check"><input type="checkbox" name="nuevo" ${(v.tags || []).includes('nuevo') ? 'checked' : ''}>Recién llegado</label><label class="check"><input type="checkbox" name="demanda" ${(v.tags || []).includes('demanda') ? 'checked' : ''}>Alta demanda</label><label class="check"><input type="checkbox" name="separado" ${v.separado ? 'checked' : ''}>Separado</label></div>
      <p class="subtitulo">Fotos y videos <small>(sube todos los que quieras; arrástralos para acomodarlos; la primera foto es la portada)</small></p>
      <div class="fotosEdit" id="fotosEdit"></div>
      <label class="subir" id="subirFotos">${ico('foto')}<span class="txtSubir">Agregar fotos o videos</span><input name="files" type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm" multiple></label>
      <p class="muted xs" id="progresoMedios" aria-live="polite"></p>
      <label class="campo" style="margin-top:16px">Descripción <small>(opcional)</small><textarea name="description" maxlength="1500">${esc(v.description || '')}</textarea></label>
      <p class="error" id="errorAuto" role="alert"></p>
      <div class="botonera"><button class="btn" type="submit">Guardar auto</button><button class="btn btnGhost" type="button" data-cancelar-auto>Cancelar</button></div></form>`;
  }
  function prepararForm() {
    const f = $('#formAuto'); if (!f) return;
    f.elements.files.addEventListener('change', async e => {
      const files = [...e.target.files]; e.target.value = ''; $('#errorAuto').textContent = '';
      $('#progresoMedios').textContent = files.length > 3 ? 'Preparando…' : '';
      for (const file of files) {
        if (['video/mp4', 'video/quicktime', 'video/webm'].includes(file.type)) {
          if (file.size > VIDEO_MAX) { $('#errorAuto').textContent = `"${file.name}" pesa más de 1 GB; recórtalo o mándalo más ligero.`; continue }
          fotosBorrador.push({file, url: URL.createObjectURL(file)}); continue;
        }
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 25 * 1024 * 1024) { $('#errorAuto').textContent = 'Usa fotos JPG, PNG o WebP (hasta 25 MB) o videos MP4/MOV.'; continue }
        try { fotosBorrador.push(await reducir(file)) } catch { $('#errorAuto').textContent = 'No se pudo leer una imagen.' }
      }
      $('#progresoMedios').textContent = '';
      pintaFotos();
    });
    $('#fotosEdit').addEventListener('click', e => {
      const b = e.target.closest('button[data-act]'); if (!b) return; const i = Number(b.dataset.i), a = b.dataset.act;
      if (a === 'quitar') { const [q] = fotosBorrador.splice(i, 1); if (typeof q === 'object') URL.revokeObjectURL(q.url) }
      else if (a === 'principal') fotosBorrador.unshift(...fotosBorrador.splice(i, 1));
      else if (a === 'izq' && i > 0) fotosBorrador.splice(i - 1, 0, ...fotosBorrador.splice(i, 1));
      else if (a === 'der' && i < fotosBorrador.length - 1) fotosBorrador.splice(i + 1, 0, ...fotosBorrador.splice(i, 1));
      pintaFotos();
    });
    arrastrable($('#fotosEdit'));
    f.addEventListener('submit', guardarAuto);
    pintaFotos();
  }
  function pintaFotos() {
    const box = $('#fotosEdit'); if (!box) return;
    const n = fotosBorrador.length, iPortada = fotosBorrador.findIndex(p => !esVideo(p));
    box.innerHTML = n ? fotosBorrador.map((p, i) => `<figure data-i="${i}" class="${esVideo(p) ? 'esVideo' : ''}"><span class="numMedio">${i + 1}</span><span class="asa" title="Arrastra para mover" aria-hidden="true">⠿</span>${esVideo(p) ? `<video src="${esc(verMedio(p))}#t=0.5" muted playsinline preload="metadata"></video><span class="marcaVideo">▶ Video</span>` : `<img src="${esc(verMedio(p))}" alt="Foto ${i + 1}" draggable="false">`}<figcaption><button type="button" data-act="izq" data-i="${i}" aria-label="Mover a la izquierda" ${i ? '' : 'disabled'}>‹</button>${i === iPortada ? '<b>Portada</b>' : esVideo(p) ? '' : `<button type="button" data-act="principal" data-i="${i}">Portada</button>`}<button type="button" data-act="quitar" data-i="${i}">Quitar</button><button type="button" data-act="der" data-i="${i}" aria-label="Mover a la derecha" ${i < n - 1 ? '' : 'disabled'}>›</button></figcaption></figure>`).join('') : '<p class="muted xs" style="grid-column:1/-1;margin:0">Sin fotos: en el sitio se verá el logo de la marca.</p>';
    const fotos = fotosBorrador.filter(p => !esVideo(p)).length;
    $('#subirFotos .txtSubir').textContent = n ? `Agregar más fotos o videos (llevas ${plural(fotos, 'foto', 'fotos')}${n - fotos ? ' y ' + plural(n - fotos, 'video', 'videos') : ''})` : 'Agregar fotos o videos';
  }
  /* Arrastrar para ordenar: funciona con mouse y con el dedo (se agarra cualquier parte de la foto). */
  function arrastrable(box) {
    let desde = null, fig = null, sombra = null, dx = 0, dy = 0, timer = null, x0 = 0, y0 = 0;
    const soltar = () => { clearTimeout(timer); if (sombra) sombra.remove(); fig?.classList.remove('moviendo'); box.classList.remove('ordenando'); desde = fig = sombra = null };
    const empezar = e => {
      const r = fig.getBoundingClientRect(); dx = e.clientX - r.left; dy = e.clientY - r.top;
      sombra = fig.cloneNode(true); sombra.classList.add('sombraArrastre'); Object.assign(sombra.style, {width: r.width + 'px', height: r.height + 'px', left: r.left + 'px', top: r.top + 'px'});
      document.body.appendChild(sombra); fig.classList.add('moviendo'); box.classList.add('ordenando');
    };
    box.addEventListener('pointerdown', e => {
      const f = e.target.closest('figure[data-i]'); if (!f || e.target.closest('button') || e.button > 0) return;
      fig = f; desde = Number(f.dataset.i); x0 = e.clientX; y0 = e.clientY;
      if (e.pointerType === 'mouse' || e.target.closest('.asa')) { e.preventDefault(); empezar(e) }
      else timer = setTimeout(() => { if (fig) { empezar({clientX: x0, clientY: y0}); navigator.vibrate?.(20) } }, 250);
      box.setPointerCapture?.(e.pointerId);
    });
    box.addEventListener('pointermove', e => {
      if (fig && !sombra) { if (Math.hypot(e.clientX - x0, e.clientY - y0) > 8) { clearTimeout(timer); fig = null } return }
      if (!sombra) return; e.preventDefault();
      sombra.style.left = e.clientX - dx + 'px'; sombra.style.top = e.clientY - dy + 'px';
      sombra.hidden = true; const bajo = document.elementFromPoint(e.clientX, e.clientY)?.closest('#fotosEdit figure[data-i]'); sombra.hidden = false;
      if (bajo && bajo !== fig) { const a = Number(bajo.dataset.i); fotosBorrador.splice(a, 0, ...fotosBorrador.splice(desde, 1)); desde = a; pintaFotos(); fig = box.querySelector(`figure[data-i="${a}"]`); fig.classList.add('moviendo') }
    });
    box.addEventListener('touchmove', e => { if (sombra) e.preventDefault() }, {passive: false});
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => box.addEventListener(t, soltar));
  }
  const VIDEO_MAX = 1024 * 1024 * 1024, PARTE = 20 * 1024 * 1024;
  /* Sube un video por partes de 20 MB, con avance en pantalla. */
  async function subirVideo(v, etiqueta) {
    const msg = t => { const el = $('#progresoMedios'); if (el) el.textContent = t };
    const ini = await api('admin/videos/inicio?type=' + encodeURIComponent(v.file.type), {method: 'POST'});
    if (!ini.ok) throw new Error(ini.data.error || 'No se pudo empezar a subir el video.');
    const {key, uploadId} = ini.data, q = `key=${encodeURIComponent(key)}&uploadId=${encodeURIComponent(uploadId)}`, parts = [], total = Math.ceil(v.file.size / PARTE);
    try {
      for (let n = 1; n <= total; n++) {
        msg(`${etiqueta}: ${Math.round((n - 1) / total * 100)} %`);
        let r; for (let intento = 0; intento < 3; intento++) { r = await api(`admin/videos/parte?${q}&n=${n}`, {method: 'POST', raw: v.file.slice((n - 1) * PARTE, n * PARTE)}); if (r.ok) break }
        if (!r.ok) throw new Error(r.data.error || 'Se cortó la subida del video. Revisa tu internet e inténtalo otra vez.');
        parts.push(r.data);
      }
      const fin = await api('admin/videos/fin?' + q, {method: 'POST', body: {parts}});
      if (!fin.ok) throw new Error(fin.data.error || 'No se pudo terminar de subir el video.');
      msg(`${etiqueta}: listo`); URL.revokeObjectURL(v.url); return fin.data.path;
    } catch (x) { api('admin/videos/cancelar?' + q, {method: 'POST'}); throw x }
  }
  /* Igual que el panel anterior (admin.js): máximo 1280 px de ancho, JPEG al 78 %. */
  function reducir(file) {
    return new Promise((res, rej) => { const img = new Image(), url = URL.createObjectURL(file); img.onload = () => { const s = Math.min(1, 1280 / img.width), cv = document.createElement('canvas'); cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url); res(cv.toDataURL('image/jpeg', 0.78)) }; img.onerror = () => { URL.revokeObjectURL(url); rej() }; img.src = url });
  }
  async function subirFoto(p) {
    if (typeof p === 'object') return subirVideo(p, 'Subiendo video');
    if (!String(p).startsWith('data:')) return p;
    const blob = await (await fetch(p)).blob(), r = await api('admin/photos', {method: 'POST', raw: blob});
    if (!r.ok) throw new Error(r.data.error || 'No se pudo subir una foto.');
    return r.data.path;
  }
  function cerrarForm() { editando = null; history.replaceState(null, '', '#autos'); pinta(); window.scrollTo(0, 0) }
  async function guardarAuto(e) {
    e.preventDefault();
    const f = e.target, d = new FormData(f), err = $('#errorAuto'), n = k => Number(d.get(k)), old = editando ? autos.find(x => x.id === editando) : null;
    const id = old?.id || (String(d.get('marca') + '-' + d.get('modelo') + '-' + d.get('year')).toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) + '-' + Math.random().toString(36).slice(2, 6));
    const car = {...(old || {}), id, title: d.get('title').trim(), marca: d.get('marca').trim(), modelo: d.get('modelo').trim(), version: d.get('version').trim(), year: n('year'), km: d.get('km') === '' ? null : n('km'), price: n('price'), listPrice: n('listPrice') || 0, fin: d.get('fin'), folio: d.get('folio').trim(), tipo: d.get('tipo'), trans: d.get('trans'), fuel: d.get('fuel').trim(), sucursal: d.get('sucursal'), state: d.get('state'), separado: d.get('separado') === 'on', tags: ['nuevo', 'demanda'].filter(t => d.get(t) === 'on'), description: d.get('description').trim(), added: old?.added || hoy()};
    if (!car.marca || !car.modelo) return err.textContent = 'Escribe marca y modelo.';
    if (!(car.year >= 1950 && car.year <= 2100)) return err.textContent = 'Escribe un año válido.';
    if (!(car.price > 0)) return err.textContent = 'Escribe un precio válido.';
    if (car.fin === 'remate' && !(car.listPrice > car.price)) return err.textContent = 'Para remate, escribe el precio de lista (mayor al precio de remate).';
    const b = f.querySelector('button[type=submit]'); b.disabled = true; b.textContent = 'Guardando…'; err.textContent = '';
    const pend = fotosBorrador.filter(p => typeof p === 'object' || String(p).startsWith('data:')).length; let k = 0;
    try { for (const [i, p] of fotosBorrador.entries()) { if (typeof p === 'object' || String(p).startsWith('data:')) { k++; b.textContent = `Subiendo ${k} de ${pend}…`; fotosBorrador[i] = typeof p === 'object' ? await subirVideo(p, `Video ${k} de ${pend}`) : await subirFoto(p) } } car.photos = [...fotosBorrador]; pintaFotos() }
    catch (x) { b.disabled = false; b.textContent = 'Guardar auto'; pintaFotos(); return err.textContent = x.message + ' Lo que ya se subió se queda; dale Guardar otra vez para seguir.' }
    $('#progresoMedios').textContent = '';
    const r = await api('admin/vehicles/' + encodeURIComponent(id), {method: 'PUT', body: car});
    b.disabled = false; b.textContent = 'Guardar auto';
    if (!r.ok) return err.textContent = r.data.error || 'No se pudo guardar.';
    const v = r.data.vehicle; autos = old ? autos.map(x => x.id === v.id ? v : x) : [v, ...autos];
    cerrarForm(); aviso('Auto guardado.');
  }
  async function cambiaAuto(id, cambio, msg) {
    const c = autos.find(x => x.id === id); if (!c) return;
    const r = await api('admin/vehicles/' + encodeURIComponent(id), {method: 'PUT', body: {...c, ...cambio}});
    if (!r.ok) { refrescar(); return aviso(r.data.error || 'No se pudo guardar.') }
    autos = autos.map(x => x.id === id ? r.data.vehicle : x); refrescar(); aviso(msg);
  }

  /* ---------- Citas, venta de autos, prospectos y solicitudes ---------- */
  const selEstado = (k, r) => `<select class="selEstado t-${TONO[r.status] || 'neutro'}" data-estado="${k}" data-id="${esc(r.id)}" aria-label="Estado de ${esc(r.folio)}">${TIPOS[k].estados.map(s => `<option ${s === r.status ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>`;
  function columnas(k) {
    const cliente = r => `<span class="folio">${esc(r.folio)}</span> <b>${esc(clienteDe(k, r))}</b><small>${esc(telDe(k, r) || 'Sin teléfono')}${(k === 'prospectos' || k === 'citas') && r.email ? ' · ' + esc(r.email) : ''}</small><small>Llegó ${esc(cuando(r.createdAt))}</small>`;
    const acc = (r, msg, extra = '') => `<div class="acciones">${extra}${wa(telDe(k, r), msg)}<button type="button" class="btn btnPeligro btnChico btnIco" data-borrar="${k}" data-id="${esc(r.id)}" aria-label="Eliminar ${esc(r.folio)}" title="Eliminar">${ico('basura', 'i16')}</button></div>`;
    const C = [['Cliente', cliente, 'celPrincipal']];
    if (k === 'citas') C.push(['Visita', r => `<b>${esc(dia(r.date))} · ${esc(r.time)}${r.date === hoy() ? '<span class="hoyMarca">HOY</span>' : ''}</b><small>Sucursal ${esc(r.branch)}</small>`], ['Auto y pago', r => `<b>${esc(r.carName || 'Sin auto elegido')}</b><small>${esc(r.pay)}</small>`]);
    if (k === 'ventas') C.push(['Su auto', r => `<b>${esc([r.marca, r.modelo, r.version, r.year].filter(Boolean).join(' '))}</b><small>${num(r.km)} km · Estado ${esc(String(r.estado || 'sin dato').toLowerCase())}${r.paraName ? ' · A cuenta de ' + esc(r.paraName) : ''}</small>`], ['Fotos', r => (r.photos || []).length ? `<div class="fotos">${r.photos.map((p, i) => `<a href="${esc(src(p))}" target="_blank" rel="noopener"><img src="${esc(src(p))}" alt="Foto ${i + 1}" loading="lazy"></a>`).join('')}</div>` : '<small>Sin fotos</small>']);
    if (k === 'prospectos') C.push(['Auto de interés', r => `<b>${esc(r.carName || 'Sin auto elegido')}</b>`]);
    if (k === 'solicitudes') C.push(['Auto y plan', r => { const v = r.quote || {}; return `<b>${esc(v.carName || '')}</b><small>${v.mode === 'bancario' ? 'Crédito bancario' : 'Autofinanciamiento'}${v.payment ? ' · ' + money(v.payment) + '/mes' : ''}${v.months ? ' · ' + v.months + ' meses' : ''}</small>` }]);
    C.push(['Estado', r => selEstado(k, r)]);
    const msg = {citas: r => `Hola ${r.name}, te escribimos de Automotriz Lomelí sobre tu cita ${r.folio} del ${dia(r.date, {day: 'numeric', month: 'long'})} a las ${r.time}.`, ventas: r => `Hola ${r.name}, te escribimos de Automotriz Lomelí sobre tu ${r.marca} ${r.modelo} ${r.year} (folio ${r.folio}).`, prospectos: r => `Hola ${r.name}, te escribimos de Automotriz Lomelí sobre tu interés en crédito (${r.folio}).`, solicitudes: r => `Hola ${r.p?.nombre || ''}, te escribimos de Automotriz Lomelí sobre tu solicitud ${r.folio}.`}[k];
    C.push(['Acciones', r => acc(r, msg(r), k === 'solicitudes' ? `<a class="btn btnGhost btnChico" href="#solicitudes/${encodeURIComponent(r.id)}">Ver ${ico('chev', 'i14')}</a>` : ''), 'celAcc']);
    return C;
  }
  const textoDe = (k, r) => [r.folio, clienteDe(k, r), telDe(k, r), r.email, r.carName, r.marca, r.modelo, r.year, r.quote?.carName].filter(Boolean).join(' ').toLowerCase();
  const KPI_ICO = ['reloj', 'sube', 'listo', 'separado'];
  function vRegistros(k) {
    const T = TIPOS[k], todos = reg[k], f = filtro[k], q = busca[k].toLowerCase();
    const lista = todos.filter(r => !f || r.status === f).filter(r => !q || textoDe(k, r).includes(q)), cols = columnas(k);
    return titulo(T.titulo, T.sub, `<span class="contador">${lista.length} de ${todos.length}</span>`)
      + `<div class="kpis">${T.estados.slice(0, 4).map((s, i) => kpi(s, num(todos.filter(r => r.status === s).length), KPI_ICO[i], i === 0 ? 'Por atender' : '')).join('')}</div>`
      + `<div class="barraFiltros">${tabs([['', 'Todos', todos.length], ...T.estados.map(s => [s, s, todos.filter(r => r.status === s).length])], f, `data-filtro="${k}" data-v`)}${buscador(k, T.buscar)}</div>`
      + `<div id="listaReg">${lista.length ? `<div class="tablaCaja"><table><thead><tr>${cols.map(([t]) => `<th${t === 'Acciones' ? ' class="der"' : ''}>${t}</th>`).join('')}</tr></thead><tbody>${lista.map(r => `<tr>${cols.map(([t, fn, cl]) => `<td ${cl ? `class="${cl}"` : `data-et="${t}"`}>${fn(r)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
        : vacio(k, todos.length ? 'No hay registros con ese filtro' : 'Todavía no llega nada aquí', todos.length ? 'Prueba con otro estado o búsqueda.' : 'Lo que manden desde el sitio aparece aquí.')}</div>`;
  }

  /* Detalle de una solicitud (como el detalle de producto de PCC) */
  function vSolicitud(id) {
    const r = reg.solicitudes.find(x => x.id === id);
    if (!r) return `<a class="volverA" href="#solicitudes">${ico('atras')}Volver a solicitudes</a>` + vacio('solicitudes', 'No encontramos esa solicitud', 'Quizá se eliminó.');
    const v = r.quote || {}, p = r.p || {}, w = r.w || {}, h = r.h || {}, rf = r.r || {}, pf = r.perfil || {}, bn = r.banca || {};
    const filas = rows => { const x = rows.filter(z => z && z[1] !== undefined && z[1] !== null && z[1] !== ''); return x.length ? `<dl class="filas">${x.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>` : '<p class="muted sm">Sin datos.</p>' };
    const blk = (icon, t, body, sub) => `<section class="card">${seccionCab(icon, t, sub)}${body}</section>`;
    const domicilio = [p.calle, p.colonia, p.cp && 'C.P. ' + p.cp, p.ciudad, p.estado].filter(Boolean).join(', ');
    const tile = (l, val, nota) => `<div class="tile"><span>${esc(l)}</span><b>${val || '—'}</b>${nota ? `<small>${esc(nota)}</small>` : ''}</div>`;
    return `<a class="volverA" href="#solicitudes">${ico('atras')}Volver a solicitudes</a>
      <div class="detalleCab">${titulo(nombreSol(r), `Solicitud ${r.folio} · llegó el ${cuando(r.createdAt)}`)}${pill(r.status)}</div>
      <div class="detalle">
        <section class="card">${seccionCab('autos', v.carName || 'Sin auto elegido', v.mode === 'bancario' ? 'Crédito bancario' : v.mode ? 'Autofinanciamiento Lomelí' : 'Sin plan')}
          <div class="datosTiles">${tile('Precio', v.price ? money(v.price) : '')}${tile('Enganche', v.down !== undefined ? money(v.down) : '', v.percent !== undefined ? v.percent + '% del precio' : '')}${tile('Plazo', v.months ? v.months + ' meses' : '')}${tile('Mensualidad', v.payment ? money(v.payment) : '', 'estimada')}</div>
          <div class="autoQuiere"><span class="chip chip40">${ico('banco', 'i20')}</span><div><span>Banco elegido</span><b>${esc(r.bank || (v.mode === 'bancario' ? 'Que Lomelí recomiende' : 'Autofinanciamiento'))}</b></div></div>
          ${v.principal !== undefined ? `<p class="muted sm" style="margin-top:12px">Monto a financiar: <b class="cifra" style="color:var(--foreground)">${money(v.principal)}</b></p>` : ''}
        </section>
        <section class="card lado">${seccionCab('historial', 'Estado', 'Cámbialo cuando avance')}
          <label class="campo">Estado actual${selEstado('solicitudes', r).replace('class="selEstado', 'style="width:100%;margin-top:6px;min-height:48px;font-size:16px" class="selEstado')}</label>
          <div class="botonesCol">${wa(p.tel, `Hola ${p.nombre || ''}, te escribimos de Automotriz Lomelí sobre tu solicitud ${r.folio}.`).replace('btnChico', '')}<button type="button" class="btn btnPeligro" data-borrar="solicitudes" data-id="${esc(r.id)}">${ico('basura', 'i16')}Eliminar solicitud</button></div>
          ${(r.history || []).length ? `<p class="subtitulo" style="margin-bottom:0">Historial</p><ul class="historial">${r.history.map(x => `<li>${pill(x.status)}<small class="muted">${esc(cuando(x.at))}</small></li>`).join('')}</ul>` : ''}
        </section>
      </div>
      <div class="tres">
        ${blk('usuario', 'Datos personales', filas([['Nombre', nombreSol(r)], ['Teléfono', p.tel ? p.tel + (p.compania ? ' · ' + p.compania : '') : ''], ['Correo', p.correo], ['RFC', p.rfc], ['Nacimiento', dia(p.nacimiento, {day: 'numeric', month: 'long', year: 'numeric'})], ['Estado civil', p.civil], ['Género', p.genero], ['Domicilio', domicilio]]))}
        ${blk('maletin', 'Datos laborales', filas([['Clasificación fiscal', w.fiscal], ['Empresa', w.empresa], ['Puesto', w.puesto], ['Antigüedad', w.antig], ['Sector', w.sector], ['Sitio web', w.web], ['Dirección', w.dir], ['Teléfono', w.tel], ['Jefe inmediato', w.jefe], ['Ingreso mensual bruto', +w.ingreso ? money(+w.ingreso) : '']]))}
        ${blk('casa', 'Historial complementario', filas([['Tiempo en el domicilio', h.tiempo], ['Vivienda', h.vivienda], ['Dependientes', h.dependientes], ['Estudios', h.estudios]]))}
      </div>
      <div class="tres">
        ${blk('prospectos', 'Referencias', filas([['lab', 'Laboral'], ['ami', 'Amistad'], ['fam', 'Familiar']].map(([key, t]) => { const x = rf[key] || {}; return [t, x.nombre ? [x.nombre, x.tel, x.rel].filter(Boolean).join(' · ') : ''] })))}
        ${blk('banco', 'Perfil bancario', filas([['Próxima operación', pf.op], ['Forma de pago', pf.pago], ['Atendido por asesor', pf.asesor], ['Ingresos', pf.ingresos], ['Banco de nómina', bn.nomina], ['Historial crediticio', bn.historial], ['Atrasos en 12 meses', bn.atrasos], ['Enganche planeado', bn.enganche], ['Banco sugerido', bn.best ? `${bn.best}${bn.bestScore ? ' (' + bn.bestScore + ')' : ''}` : ''], ['Segunda opción', bn.second ? `${bn.second}${bn.secondScore ? ' (' + bn.secondScore + ')' : ''}` : '']]))}
        ${blk('firma', 'Declaraciones y firma', `<p class="sm">${r.decl?.terms ? 'Aceptó las declaraciones y el aviso de privacidad.' : 'Declaraciones sin aceptar.'} Encuestas: ${r.decl?.encuestas ? 'sí' : 'no'}.</p>${/^data:image\/png;base64,/.test(r.firma || '') ? `<img class="firma" src="${esc(r.firma)}" alt="Firma del solicitante">` : '<p class="muted sm" style="margin-top:8px">Sin firma dibujada.</p>'}`)}
      </div>`;
  }

  /* ---------- Usuarios (como «Usuarios y permisos» de PCC; solo administradores) ---------- */
  const ESTADOS_USR = [['pendiente', 'Pendientes'], ['activo', 'Activos'], ['bloqueado', 'Bloqueados']];
  const SUB_USR = {pendiente: 'Pidieron acceso desde la pantalla de entrar. Acéptalos para que puedan entrar.', activo: 'Pueden entrar al panel.', bloqueado: 'No pueden entrar hasta que los actives.'};
  function vUsuarios() {
    const cuenta = k => usuarios.filter(u => u.status === k).length;
    if (!filtroUsr) filtroUsr = cuenta('pendiente') ? 'pendiente' : 'activo';
    const lista = usuarios.filter(u => u.status === filtroUsr).sort((a, b) => (a.role === 'admin' ? 0 : 1) - (b.role === 'admin' ? 0 : 1) || String(a.name || a.username).localeCompare(String(b.name || b.username), 'es'));
    const admins = usuarios.filter(u => u.role === 'admin' && u.status === 'activo').length;
    const vacios = {pendiente: ['No hay solicitudes de acceso', 'Cuando alguien toque «Pide acceso» en la pantalla de entrar, aparece aquí.'], activo: ['No hay usuarios activos', ''], bloqueado: ['No hay usuarios bloqueados', 'Los que bloquees aparecen aquí.']}[filtroUsr];
    return titulo('Usuarios', 'Quién entra al panel. Los administradores aceptan a los nuevos y cambian permisos.')
      + `<div class="barraFiltros">${tabs(ESTADOS_USR.map(([k, t]) => [k, t, cuenta(k)]), filtroUsr, 'data-filtro-usr')}</div>`
      + `<div class="usrRejilla"><section class="card usrLista">${seccionCab('usuarios', ESTADOS_USR.find(x => x[0] === filtroUsr)[1], SUB_USR[filtroUsr], `<span class="contador">${plural(lista.length, 'usuario', 'usuarios')}</span>`)}
          ${lista.length ? `<ul>${lista.map(u => filaUsuario(u, admins)).join('')}</ul>` : `<div class="usrVacio">${vacio('usuarios', vacios[0], vacios[1])}</div>`}
        </section>
        <div class="usrLado">
          <form class="card" id="formUsuario" novalidate>${seccionCab('agregaUsuario', 'Agregar usuario', 'Entra de inmediato, sin esperar.')}
            <div class="usrCampos">
              <label class="campo"><span class="sr">Nombre</span><input name="nombre" maxlength="80" placeholder="Nombre" autocomplete="off"></label>
              <label class="campo"><span class="sr">Usuario</span><input name="usuario" maxlength="30" placeholder="Usuario (para entrar)" autocapitalize="none" spellcheck="false" autocomplete="off"></label>
              <label class="campo"><span class="sr">Contraseña</span><input name="password" type="password" placeholder="Contraseña (mínimo 8)" autocomplete="new-password"></label>
              <label class="campo"><span class="sr">Teléfono</span><input name="telefono" type="tel" inputmode="numeric" maxlength="10" placeholder="Teléfono (opcional)" autocomplete="off"></label>
              <label class="campo"><span class="sr">Tipo</span><select name="role"><option value="empleado">Empleado</option><option value="admin">Administrador</option></select></label>
            </div>
            <p class="error" id="errorUsuario" role="alert"></p>
            <button class="btn usrAgregar" type="submit">${ico('mas', 'i16')}Agregar</button>
          </form>
          <section class="card">${seccionCab('llave', 'Cómo entran')}
            <p class="sm muted">Cada quien entra con su usuario y su contraseña. Las contraseñas se guardan cifradas: nadie las puede ver, solo cambiarlas.</p>
            <p class="sm muted" style="margin-top:8px"><b>Administrador:</b> ve todo y maneja Usuarios. <b>Empleado:</b> usa el panel, pero no ve Usuarios.</p>
            <p class="xs faint" style="margin-top:8px">Un usuario bloqueado o eliminado sale del panel al momento.</p>
          </section>
        </div></div>`;
  }
  function filaUsuario(u, admins) {
    const mio = u.username === yo.user, ultimoAdmin = u.role === 'admin' && u.status === 'activo' && admins <= 1;
    const tapa = mio ? 'No puedes hacerlo con tu propia cuenta' : ultimoAdmin ? 'Tiene que quedar al menos un administrador' : '';
    const b = (accion, icon, txt, cls = 'btnGhost', bloqueo = '') => `<button type="button" class="btn ${cls} btnChico" data-usr="${accion}" data-id="${u.id}" ${bloqueo ? `disabled title="${esc(bloqueo)}"` : ''}>${ico(icon, 'i14')}${txt}</button>`;
    const acc = u.status === 'pendiente' ? b('aceptar', 'palomita', 'Aceptar', '') + b('rechazar', 'tache', 'Rechazar', 'btnPeligro')
      : u.status === 'activo' ? b('password', 'llave', 'Contraseña') + (u.role === 'admin' ? b('quitar-admin', 'escudo', 'Quitar admin', 'btnGhost', tapa) : b('hacer-admin', 'escudo', 'Hacer admin')) + b('bloquear', 'candado', 'Bloquear', 'btnGhost', tapa) + b('eliminar', 'basura', 'Eliminar', 'btnPeligro', tapa)
      : b('activar', 'abierto', 'Activar', '') + b('password', 'llave', 'Contraseña') + b('eliminar', 'basura', 'Eliminar', 'btnPeligro');
    const datos = ['@' + u.username, u.phone, u.status === 'pendiente' ? 'pidió acceso ' + cuando(String(u.created_at).replace(' ', 'T') + 'Z') : '', u.status === 'activo' && u.sessions ? 'en línea' : ''].filter(Boolean);
    return `<li class="usr ${u.status !== 'activo' ? 'apagado' : ''}"><div class="usrFila">
        <span class="usrAvatar">${esc(iniciales(u.name || u.username))}</span>
        <div class="usrTxt"><b>${esc(u.name || u.username)}${mio ? ' <small>(tú)</small>' : ''}</b><span class="usrDatos">${u.status === 'activo' ? `<span class="etq ${u.role === 'admin' ? 'rojo' : ''}">${ROL[u.role]}</span>` : ''}${esc(datos.join(' · '))}</span></div>
        <div class="usrAcc">${acc}</div></div>
      ${claveDe === u.id ? `<form class="usrClave" data-clave="${u.id}" novalidate><label class="campo"><span class="sr">Contraseña nueva para ${esc(u.name || u.username)}</span><input name="password" type="password" placeholder="Contraseña nueva (mínimo 8)" autocomplete="new-password"></label><button class="btn btnChico" type="submit">Guardar</button><button class="btn btnGhost btnChico" type="button" data-usr="cancelar-clave" data-id="${u.id}">Cancelar</button></form>` : ''}
    </li>`;
  }
  const MSG_USR = {aceptar: 'Usuario aceptado. Ya puede entrar.', activar: 'Usuario activado.', bloquear: 'Usuario bloqueado. Ya no puede entrar.', 'hacer-admin': 'Ahora es administrador.', 'quitar-admin': 'Ahora es empleado.', password: 'Contraseña cambiada.'};
  async function accionUsuario(accion, id, extra = {}) {
    const u = usuarios.find(x => x.id === id); if (!u) return;
    const nombre = u.name || u.username;
    if (accion === 'rechazar' || accion === 'eliminar') {
      if (!confirm(accion === 'rechazar' ? `¿Rechazar la solicitud de ${nombre}? Se borra y no podrá entrar.` : `¿Eliminar a ${nombre}? Ya no podrá entrar. No se puede deshacer.`)) return;
      const r = await api('admin/usuarios/' + id, {method: 'DELETE'});
      if (!r.ok && r.status !== 404) return aviso(r.data.error || 'No se pudo eliminar.');
      usuarios = usuarios.filter(x => x.id !== id); pinta(true); return aviso(accion === 'rechazar' ? 'Solicitud rechazada.' : 'Usuario eliminado.');
    }
    if (accion === 'bloquear' && !confirm(`¿Bloquear a ${nombre}? Sale del panel al momento y no podrá entrar hasta que lo actives.`)) return;
    if (accion === 'quitar-admin' && !confirm(`¿Quitarle lo de administrador a ${nombre}? Seguirá entrando como empleado.`)) return;
    const r = await api('admin/usuarios/' + id, {method: 'PATCH', body: {accion, ...extra}});
    if (!r.ok) { aviso(r.data.error || 'No se pudo guardar.'); if (r.status === 404) { usuarios = usuarios.filter(x => x.id !== id); pinta(true) } return false }
    usuarios = usuarios.map(x => x.id === id ? r.data.user : x);
    if (accion === 'aceptar' && !usuarios.some(x => x.status === 'pendiente')) filtroUsr = 'activo';
    pinta(true); aviso(MSG_USR[accion]); return true;
  }

  /* ---------- acciones ---------- */
  $('#vista').addEventListener('submit', async e => {
    const f = e.target;
    if (f.id === 'formUsuario') {
      e.preventDefault();
      const d = new FormData(f), v = k => String(d.get(k) || '').trim(), err = $('#errorUsuario'), tel = v('telefono').replace(/\D/g, '');
      if (v('nombre').length < 2) return err.textContent = 'Escribe el nombre.';
      if (!/^[a-zA-Z0-9._-]{3,30}$/.test(v('usuario'))) return err.textContent = 'El usuario debe tener de 3 a 30 letras o números, sin espacios ni acentos.';
      if (String(d.get('password')).length < 8) return err.textContent = 'La contraseña debe tener al menos 8 caracteres.';
      if (tel && tel.length !== 10) return err.textContent = 'El teléfono debe tener 10 dígitos (o déjalo vacío).';
      const b = f.querySelector('button[type=submit]'); b.disabled = true; err.textContent = '';
      const r = await api('admin/usuarios', {method: 'POST', body: {nombre: v('nombre'), usuario: v('usuario'), password: d.get('password'), telefono: tel, role: d.get('role')}});
      b.disabled = false;
      if (!r.ok) return err.textContent = r.data.error || 'No se pudo agregar.';
      usuarios = [...usuarios, r.data.user]; filtroUsr = 'activo'; pinta(true); aviso('Usuario agregado. Ya puede entrar.');
    }
    if (f.dataset.clave) {
      e.preventDefault();
      const id = Number(f.dataset.clave), p = String(new FormData(f).get('password') || '');
      if (p.length < 8) { aviso('La contraseña debe tener al menos 8 caracteres.'); return f.elements.password.focus() }
      const b = f.querySelector('button[type=submit]'); b.disabled = true;
      claveDe = null; if (await accionUsuario('password', id, {password: p}) === false) { claveDe = id; b.disabled = false }
    }
  });
  $('#vista').addEventListener('click', async e => {
    const a = e.target.closest('[data-ir-filtro]'); if (a) { filtro.autos = a.dataset.irFiltro; return }
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (d.rango) { rango = d.rango; pinta(true); return }
    if (d.metrica) { metrica = d.metrica; pinta(true); return }
    if ('cancelarAuto' in d) { cerrarForm(); return }
    if (d.filtroAuto) { filtro.autos = d.filtroAuto; b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); $('#listaAutos').innerHTML = listaAutos(); return }
    if (d.filtro) { filtro[d.filtro] = d.v; pinta(true); return }
    if (d.filtroUsr) { filtroUsr = d.filtroUsr; claveDe = null; pinta(true); return }
    if (d.usr) {
      const id = Number(d.id);
      if (d.usr === 'password') { claveDe = id; pinta(true); $(`[data-clave="${id}"] input`)?.focus(); return }
      if (d.usr === 'cancelar-clave') { claveDe = null; pinta(true); return }
      b.disabled = true; await accionUsuario(d.usr, id); b.disabled = false; return;
    }
    if (d.borrarAuto) {
      const c = autos.find(x => x.id === d.borrarAuto); if (!c || !confirm(`¿Eliminar ${nombreAuto(c)}? Se borran también sus fotos. No se puede deshacer.`)) return;
      const r = await api('admin/vehicles/' + encodeURIComponent(c.id), {method: 'DELETE'});
      if (r.ok || r.status === 404) { autos = autos.filter(x => x.id !== c.id); if (editando === c.id) cerrarForm(); else refrescar(); aviso('Auto eliminado.') } else aviso(r.data.error || 'No se pudo eliminar.');
      return;
    }
    if (d.borrar) {
      const k = d.borrar, r0 = reg[k].find(x => x.id === d.id); if (!r0 || !confirm(`¿Eliminar ${r0.folio} de ${clienteDe(k, r0)}? No se puede deshacer.`)) return;
      const r = await api(`admin/registros/${k}/${encodeURIComponent(r0.id)}`, {method: 'DELETE'});
      if (r.ok || r.status === 404) { reg[k] = reg[k].filter(x => x.id !== r0.id); aviso('Registro eliminado.'); if (ruta().id) location.hash = k; else pinta(true) } else aviso(r.data.error || 'No se pudo eliminar.');
    }
  });
  $('#vista').addEventListener('change', async e => {
    const sa = e.target.closest('[data-estado-auto]');
    if (sa) { const v = sa.value; sa.disabled = true; return cambiaAuto(sa.dataset.estadoAuto, v === 'Separado' ? {state: 'Disponible', separado: true} : {state: v, separado: false}, v === 'Oculto' ? 'Auto oculto del sitio.' : 'Auto: ' + v + '.') }
    const s = e.target.closest('[data-estado]'); if (!s) return;
    const k = s.dataset.estado, id = s.dataset.id, antes = reg[k].find(x => x.id === id)?.status;
    s.disabled = true;
    const r = await api(`admin/registros/${k}/${encodeURIComponent(id)}`, {method: 'PATCH', body: {status: s.value}});
    s.disabled = false;
    if (!r.ok) { s.value = antes; return aviso(r.data.error || 'No se pudo cambiar el estado.') }
    reg[k] = reg[k].map(x => x.id === id ? r.data.record : x); pinta(true); aviso('Estado: ' + r.data.record.status);
  });
  $('#vista').addEventListener('input', e => {
    const k = e.target.dataset.busca; if (!k) return;
    busca[k] = e.target.value;
    if (k === 'autos') { $('#listaAutos').innerHTML = listaAutos(); return }
    const pos = e.target.selectionStart; pinta(true);
    const i = $(`[data-busca="${k}"]`); if (i) { i.focus(); try { i.setSelectionRange(pos, pos) } catch {} }
  });

  /* ---------- arranque ---------- */
  pintaIconos();
  (async () => { const r = await api('admin/me'); if (r.ok && r.data.user) { ponYo(r.data); verApp() } else verEntrar(r.status === 0 ? 'No hay conexión con el servidor.' : '') })();
})();
