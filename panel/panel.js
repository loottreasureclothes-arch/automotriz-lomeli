/* Panel Lomelí (/panel/). Usa la API del servidor (backend/src/index.js): la sesión es una cookie HttpOnly que pone el servidor.
   Secciones: Inicio, Autos, Citas, Venta de autos, Prospectos de crédito y Solicitudes de crédito. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const money = n => new Intl.NumberFormat('es-MX', {style: 'currency', currency: 'MXN', maximumFractionDigits: 0}).format(Number(n) || 0);
  const num = n => Number(n || 0).toLocaleString('es-MX');
  const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` };
  const dia = (d, o = {weekday: 'short', day: 'numeric', month: 'short'}) => /^\d{4}-\d{2}-\d{2}$/.test(d || '') ? new Date(d + 'T12:00:00').toLocaleDateString('es-MX', o) : '';
  const cuando = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('es-MX', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}) };
  const src = p => /^(fotos|api|assets)\//.test(p || '') ? '/' + p : p;

  /* Íconos (trazos estilo Lucide) */
  const P = {
    inicio: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
    autos: '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9L18 10l-2.7-3.6A2 2 0 0 0 13.7 6H7.3a2 2 0 0 0-1.7 1L3 11.2V16c0 .6.4 1 1 1h2"/><circle cx="7.5" cy="17" r="2"/><circle cx="16.5" cy="17" r="2"/><path d="M9.5 17h5"/>',
    citas: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01"/>',
    ventas: '<path d="M12 2H2v10l9.3 9.3a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4Z"/><circle cx="7" cy="7" r="1.5"/>',
    prospectos: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    solicitudes: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4M10 9H8M16 13H8M16 17H8"/>',
    salir: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    web: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    recargar: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5"/>',
    mas: '<path d="M12 5v14M5 12h14"/>',
    wa: '<path d="M3 21l1.7-5A8.5 8.5 0 1 1 8 19.4Z"/><path d="M9 10c0 3 2 5 5 5l1.2-1.2-2-1-1 .8a4 4 0 0 1-2-2l.8-1-1-2Z"/>',
    basura: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6"/>',
    foto: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3Z"/><circle cx="12" cy="13" r="3"/>',
    atras: '<path d="m15 18-6-6 6-6"/>'
  };
  const ico = n => `<span class="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${P[n] || ''}</svg></span>`;
  const pintaIconos = (r = document) => r.querySelectorAll('[data-ico]').forEach(e => { e.outerHTML = ico(e.dataset.ico) });

  /* Lo mismo que el servidor (KINDS en backend/src/index.js) */
  const TIPOS = {
    citas: {titulo: 'Citas', sub: 'Visitas agendadas desde el sitio.', estados: ['Pendiente', 'Confirmada', 'Atendida', 'Cancelada']},
    ventas: {titulo: 'Venta de autos', sub: 'Clientes que quieren vender su auto o darlo a cuenta.', estados: ['Nueva', 'Contactado', 'Oferta enviada', 'Revisión agendada', 'Comprado', 'Descartado']},
    prospectos: {titulo: 'Prospectos de crédito', sub: 'Personas que dejaron sus datos en la página de Crédito.', estados: ['Nuevo', 'Contactado', 'Solicitud iniciada', 'Cerrado']},
    solicitudes: {titulo: 'Solicitudes de crédito', sub: 'Solicitudes completas enviadas desde el sitio.', estados: ['Recibida', 'En revisión', 'Enviada al banco', 'Aprobada', 'Rechazada']}
  };
  const NUEVO = {citas: 'Pendiente', ventas: 'Nueva', prospectos: 'Nuevo', solicitudes: 'Recibida'};
  const claseEstado = s => ({Pendiente: 'nuevo', Nueva: 'nuevo', Nuevo: 'nuevo', Recibida: 'nuevo', Atendida: 'bien', Comprado: 'bien', Aprobada: 'bien', Cerrado: 'bien', Cancelada: '', Descartado: '', Rechazada: '', 'Revisión agendada': 'espera', 'Enviada al banco': 'espera'}[s] ?? 'proceso');
  const pill = s => `<span class="estado ${claseEstado(s)}">${esc(s)}</span>`;
  const SECCIONES = [
    {titulo: 'Resumen', items: [['inicio', 'Inicio']]},
    {titulo: 'Inventario', items: [['autos', 'Autos']]},
    {titulo: 'Clientes', items: [['citas', 'Citas'], ['ventas', 'Venta de autos']]},
    {titulo: 'Crédito', items: [['prospectos', 'Prospectos de crédito'], ['solicitudes', 'Solicitudes de crédito']]}
  ];
  const NOMBRE = Object.fromEntries(SECCIONES.flatMap(s => s.items));
  const TIPOS_AUTO = ['SUV', 'Sedán', 'Pick Up', 'Hatchback'];
  const FIN = {bancario: 'Crédito bancario', autofin: 'Autofinanciamiento', remate: 'Remate de contado'};
  const MARCAS = ['volkswagen', 'suzuki', 'cupra', 'nissan', 'toyota', 'ram', 'chevrolet', 'kia', 'bmw', 'mercedes-benz', 'honda', 'seat'];

  let usuario = '', autos = [], reg = {citas: [], ventas: [], prospectos: [], solicitudes: []}, cargado = false;
  const filtro = {autos: 'todos', citas: '', ventas: '', prospectos: '', solicitudes: ''};
  let buscaAuto = '', editando = null, fotosBorrador = [];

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
  function verEntrar(msg) {
    $('#app').hidden = true; $('#entrar').hidden = false; $('#loginError').textContent = msg || '';
    document.title = 'Entrar · Panel Lomelí';
    setTimeout(() => $('#loginForm [name=usuario]').focus(), 0);
  }
  function sesionTerminada() { usuario = ''; cargado = false; verEntrar('Tu sesión terminó. Vuelve a entrar.') }
  async function verApp() {
    $('#entrar').hidden = true; $('#app').hidden = false; $('#quien').textContent = 'Sesión: ' + usuario;
    if (!location.hash) history.replaceState(null, '', '#inicio');
    await cargar(); pinta();
  }
  $('#loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    const f = new FormData(e.target), b = $('#loginForm button[type=submit]');
    b.disabled = true; $('#loginError').textContent = '';
    const r = await api('admin/login', {method: 'POST', body: {usuario: f.get('usuario'), password: f.get('password')}});
    b.disabled = false;
    if (r.ok) { usuario = r.data.user; e.target.reset(); verApp() }
    else $('#loginError').textContent = r.data.error || 'Usuario o contraseña incorrectos.';
  });
  $('#salir').addEventListener('click', async () => {
    await api('admin/logout', {method: 'POST'});
    usuario = ''; autos = []; reg = {citas: [], ventas: [], prospectos: [], solicitudes: []}; cargado = false; editando = null;
    cerrarMenu(); verEntrar('Cerraste sesión.');
  });

  /* ---------- datos ---------- */
  async function cargar() {
    const [a, ...rs] = await Promise.all([api('admin/vehicles'), ...Object.keys(reg).map(k => api('admin/registros/' + k))]);
    if (a.status === 401) return;
    if (a.ok) autos = a.data.vehicles || [];
    Object.keys(reg).forEach((k, i) => { if (rs[i].ok) reg[k] = rs[i].data.records || [] });
    if (!a.ok || rs.some(r => !r.ok)) aviso('No se pudo leer todo del servidor. Toca Actualizar.');
    cargado = true;
  }

  /* ---------- menú lateral ---------- */
  function pintaMenu(ruta) {
    const cuenta = k => NUEVO[k] ? reg[k].filter(r => r.status === NUEVO[k]).length : 0;
    $('#nav').innerHTML = SECCIONES.map(s => `<div class="navGrupo"><h2>${esc(s.titulo)}</h2>${s.items.map(([k, t]) => `<a class="navLiga" href="#${k}" ${ruta === k ? 'aria-current="page"' : ''}>${ico(k)}${esc(t)}${cuenta(k) ? `<span class="cuenta" title="Nuevos">${cuenta(k)}</span>` : ''}</a>`).join('')}</div>`).join('');
  }
  const abrirMenu = () => { $('#menuLateral').classList.add('abierto'); $('#velo').hidden = false; $('#abrirMenu').setAttribute('aria-expanded', 'true') };
  function cerrarMenu() { $('#menuLateral').classList.remove('abierto'); $('#velo').hidden = true; $('#abrirMenu').setAttribute('aria-expanded', 'false') }
  $('#abrirMenu').addEventListener('click', abrirMenu);
  $('#velo').addEventListener('click', cerrarMenu);
  $('#nav').addEventListener('click', e => { if (e.target.closest('a')) cerrarMenu() });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') cerrarMenu() });
  $('#recargar').addEventListener('click', async () => { const b = $('#recargar'); b.disabled = true; await cargar(); b.disabled = false; refrescar(); aviso('Datos actualizados.') });

  /* ---------- rutas ---------- */
  function ruta() { const [r, id] = location.hash.slice(1).split('/'); return {r: NOMBRE[r] ? r : 'inicio', id: id ? decodeURIComponent(id) : ''} }
  window.addEventListener('hashchange', async () => { if (!usuario) return; editando = null; pinta(); window.scrollTo(0, 0); await cargar(); if (usuario) refrescar() });
  function pinta(silencioso) {
    if (!usuario) return;
    const {r, id} = ruta(), v = $('#vista');
    pintaMenu(r);
    $('#migas').innerHTML = `<span class="pastilla">${esc(SECCIONES.find(s => s.items.some(([k]) => k === r)).titulo)}</span><span>›</span><b>${esc(NOMBRE[r])}</b>${id ? `<span>›</span><span>Detalle</span>` : ''}`;
    document.title = NOMBRE[r] + ' · Panel Lomelí';
    if (!cargado) { v.innerHTML = '<p class="cargando">Cargando…</p>'; return }
    const y = window.scrollY;
    v.innerHTML = r === 'inicio' ? vInicio() : r === 'autos' ? vAutos() : r === 'solicitudes' && id ? vSolicitud(id) : vRegistros(r);
    if (r === 'autos' && editando !== null) prepararForm();
    if (silencioso) window.scrollTo(0, y);
  }
  /* Vuelve a pintar sin perder lo que se está escribiendo en el formulario de auto. */
  function refrescar() {
    if (ruta().r === 'autos' && $('#formAuto') && $('#listaAutos')) { pintaMenu('autos'); $('#listaAutos').innerHTML = listaAutos() }
    else pinta(true);
  }
  const titulo = (t, sub, extra = '') => `<div class="titulo"><div><h1>${esc(t)}</h1><p>${esc(sub)}</p></div>${extra}</div>`;
  const wa = (tel, msg) => /^\d{10}$/.test(tel || '') ? `<a class="btn btnWa btnChico" target="_blank" rel="noopener" href="https://wa.me/52${tel}?text=${encodeURIComponent(msg)}">${ico('wa')}WhatsApp</a>` : '';
  const nombreAuto = c => (c.title || `${c.marca} ${c.modelo} ${c.version || ''} ${c.year || ''}`).replace(/\s+/g, ' ').trim();
  const portada = c => { const p = (c.photos || [])[0]; if (p) return src(p); const m = String(c.marca || '').toLowerCase(); return MARCAS.includes(m) ? `/assets/marcas/${m}.svg` : '/assets/logo.svg' };
  const nombreSol = r => { const p = r.p || {}; return [p.nombre, p.paterno, p.materno].filter(Boolean).join(' ') || 'Sin nombre' };
  const clienteDe = (k, r) => k === 'solicitudes' ? nombreSol(r) : r.name;
  const telDe = (k, r) => k === 'solicitudes' ? r.p?.tel : r.phone;

  /* ---------- Inicio ---------- */
  function vInicio() {
    const h = new Date().getHours(), saludo = h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
    const fecha = new Date().toLocaleDateString('es-MX', {weekday: 'long', day: 'numeric', month: 'long'});
    const t = hoy(), activas = reg.citas.filter(c => c.status !== 'Cancelada');
    const citasHoy = activas.filter(c => c.date === t), pend = reg.citas.filter(c => c.status === 'Pendiente').length;
    const nSol = reg.solicitudes.filter(r => r.status === 'Recibida').length, nVta = reg.ventas.filter(r => r.status === 'Nueva').length, nPro = reg.prospectos.filter(r => r.status === 'Nuevo').length;
    const disp = autos.filter(c => c.state === 'Disponible' && !c.separado).length, sep = autos.filter(c => c.state === 'Disponible' && c.separado).length;
    const vend = autos.filter(c => c.state === 'Vendido').length, ocu = autos.filter(c => c.state === 'Oculto').length;
    const cont = (href, icon, n, label, small, alerta) => `<a class="contador ${alerta && n ? 'alerta' : ''}" href="${href}"><span class="icoCaja">${ico(icon)}</span><b class="cifra" data-n="${label}">${n}</b><span>${esc(label)}</span><small>${esc(small)}</small></a>`;
    const ultimos = Object.keys(reg).flatMap(k => reg[k].map(r => ({k, r}))).sort((a, b) => String(b.r.createdAt).localeCompare(String(a.r.createdAt))).slice(0, 8);
    const proximas = activas.filter(c => c.date >= t && c.status !== 'Atendida').sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).slice(0, 6);
    const ligaDe = ({k, r}) => k === 'solicitudes' ? `#solicitudes/${encodeURIComponent(r.id)}` : '#' + k;
    return titulo(saludo, fecha.charAt(0).toUpperCase() + fecha.slice(1) + ' · así va Lomelí.')
      + `<div class="contadores">
        ${cont('#citas', 'citas', citasHoy.length, 'Citas de hoy', `${pend} pendiente${pend === 1 ? '' : 's'} en total`)}
        ${cont('#solicitudes', 'solicitudes', nSol, 'Solicitudes nuevas', `${reg.solicitudes.length} en total`, true)}
        ${cont('#ventas', 'ventas', nVta, 'Venta de autos nuevas', `${reg.ventas.length} en total`, true)}
        ${cont('#prospectos', 'prospectos', nPro, 'Prospectos nuevos', `${reg.prospectos.length} en total`, true)}
      </div>
      <section class="tarjeta"><div class="tarjetaCab"><span class="icoCaja">${ico('autos')}</span><div><h2>Autos</h2><p>${autos.length} en el inventario</p></div><a class="accion ligaTexto" href="#autos">Ver autos</a></div>
        <div class="autosResumen">
          <a href="#autos" data-ir-filtro="disponibles"><b class="cifra" data-n="Disponibles">${disp}</b><span>Disponibles</span></a>
          <a href="#autos" data-ir-filtro="separados"><b class="cifra" data-n="Separados">${sep}</b><span>Separados</span></a>
          <a href="#autos" data-ir-filtro="vendidos"><b class="cifra" data-n="Vendidos">${vend}</b><span>Vendidos</span></a>
          <a href="#autos" data-ir-filtro="ocultos"><b class="cifra" data-n="Ocultos">${ocu}</b><span>Ocultos</span></a>
        </div></section>
      <div class="dosCol" style="margin-top:18px">
        <section class="tarjeta"><div class="tarjetaCab"><span class="icoCaja">${ico('inicio')}</span><div><h2>Lo último que llegó</h2><p>Citas, ventas, prospectos y solicitudes</p></div></div>
          ${ultimos.length ? `<ul class="lista">${ultimos.map(x => `<li><a class="que" href="${ligaDe(x)}"><b>${esc(clienteDe(x.k, x.r))}</b><small>${esc(TIPOS[x.k].titulo)} · ${esc(x.r.folio)} · ${esc(cuando(x.r.createdAt))}</small></a>${pill(x.r.status)}</li>`).join('')}</ul>` : '<p class="vacio">Todavía no llega nada.</p>'}</section>
        <section class="tarjeta"><div class="tarjetaCab"><span class="icoCaja">${ico('citas')}</span><div><h2>Próximas citas</h2><p>De hoy en adelante</p></div></div>
          ${proximas.length ? `<ul class="lista">${proximas.map(c => `<li><a class="que" href="#citas"><b>${esc(c.name)}</b><small>${esc(dia(c.date))} · ${esc(c.time)} · Sucursal ${esc(c.branch)}</small></a>${pill(c.status)}</li>`).join('')}</ul>` : '<p class="vacio">No hay citas próximas.</p>'}</section>
      </div>`;
  }

  /* ---------- Autos ---------- */
  const FILTROS_AUTO = [['todos', 'Todos', () => true], ['disponibles', 'Disponibles', c => c.state === 'Disponible' && !c.separado], ['separados', 'Separados', c => c.state === 'Disponible' && c.separado], ['vendidos', 'Vendidos', c => c.state === 'Vendido'], ['ocultos', 'Ocultos', c => c.state === 'Oculto']];
  function estadoAuto(c) { return c.state === 'Disponible' && c.separado ? '<span class="estado espera">Separado</span>' : c.state === 'Disponible' ? '<span class="estado bien">Disponible</span>' : c.state === 'Vendido' ? '<span class="estado">Vendido</span>' : '<span class="estado proceso">Oculto</span>' }
  function vAutos() {
    return titulo('Autos', 'Lo que se ve en el inventario del sitio.', `<button type="button" class="btn" data-nuevo-auto>${ico('mas')}Agregar auto</button>`)
      + (editando !== null ? formAuto() : '') + `<div id="listaAutos">${listaAutos()}</div>`;
  }
  function listaAutos() {
    const f = FILTROS_AUTO.find(x => x[0] === filtro.autos) || FILTROS_AUTO[0], q = buscaAuto.toLowerCase();
    const lista = autos.filter(f[2]).filter(c => !q || (nombreAuto(c) + ' ' + (c.folio || '')).toLowerCase().includes(q));
    return `<div class="filtros" role="group" aria-label="Filtrar por estado">${FILTROS_AUTO.map(([k, t, fn]) => `<button type="button" data-filtro-auto="${k}" aria-pressed="${k === f[0]}">${t} (${autos.filter(fn).length})</button>`).join('')}</div>
      <label class="buscar">Buscar<input type="search" id="buscaAuto" value="${esc(buscaAuto)}" placeholder="Marca, modelo, año o folio"></label>
      ${lista.length ? `<div class="tablaCaja"><table><thead><tr><th>Foto</th><th>Auto</th><th>Precio</th><th>Estado</th><th style="text-align:right">Acciones</th></tr></thead><tbody>${lista.map(c => `<tr>
        <td class="sinEt"><img class="foto" src="${esc(portada(c))}" alt="" loading="lazy"></td>
        <td data-et="Auto"><div><b>${esc(nombreAuto(c))}</b><small>${esc([c.year, c.km !== null && c.km !== undefined ? num(c.km) + ' km' : '', c.tipo, c.sucursal ? 'Suc. ' + c.sucursal : ''].filter(Boolean).join(' · '))}</small><div class="marcas">${(c.tags || []).map(t => `<span class="etq ${t === 'demanda' ? 'rojo' : ''}">${t === 'nuevo' ? 'Recién llegado' : 'Alta demanda'}</span>`).join('')}<span class="etq">${(c.photos || []).length} foto${(c.photos || []).length === 1 ? '' : 's'}</span></div></div></td>
        <td data-et="Precio"><div><b class="cifra">${money(c.price)}</b><small>${esc(FIN[c.fin] || FIN.bancario)}${c.fin === 'remate' && c.listPrice ? ' · lista ' + money(c.listPrice) : ''}</small></div></td>
        <td data-et="Estado">${estadoAuto(c)}</td>
        <td class="celAcc" data-et="Acciones"><div class="acciones acciones3">
          <button type="button" class="btn btnSuave btnChico" data-editar="${esc(c.id)}">Editar</button>
          ${c.state !== 'Vendido' ? `<button type="button" class="btn btnSuave btnChico" data-separar="${esc(c.id)}">${c.separado ? 'Liberar' : 'Separar'}</button>` : ''}
          <button type="button" class="btn btnSuave btnChico" data-vendido="${esc(c.id)}">${c.state === 'Vendido' ? 'Disponible' : 'Vendido'}</button>
          <button type="button" class="btn btnSuave btnChico" data-ocultar="${esc(c.id)}">${c.state === 'Oculto' ? 'Mostrar' : 'Ocultar'}</button>
          <a class="btn btnSuave btnChico" href="/auto.html?id=${encodeURIComponent(c.id)}" target="_blank" rel="noopener">Ver</a>
          <button type="button" class="btn btnPeligro btnChico" data-borrar-auto="${esc(c.id)}" aria-label="Eliminar ${esc(nombreAuto(c))}">${ico('basura')}</button>
        </div></td></tr>`).join('')}</tbody></table></div>` : `<p class="vacio">${autos.length ? 'No hay autos con ese filtro.' : 'Todavía no hay autos.'}</p>`}`;
  }
  function formAuto() {
    const c = editando ? autos.find(x => x.id === editando) : null;
    const v = c || {title: '', marca: '', modelo: '', version: '', year: new Date().getFullYear(), km: null, price: '', listPrice: 0, fin: 'bancario', tipo: 'SUV', trans: '', fuel: '', sucursal: '', folio: '', state: 'Disponible', separado: false, tags: ['nuevo'], description: ''};
    const op = (n, list, val) => `<select name="${n}">${list.map(([k, t]) => `<option value="${esc(k)}" ${String(k) === String(val ?? '') ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
    return `<form class="tarjeta formAuto" id="formAuto" novalidate><div class="tarjetaCab"><span class="icoCaja">${ico('autos')}</span><div><h2>${c ? 'Editar auto' : 'Agregar auto'}</h2><p>${c ? esc(nombreAuto(c)) : 'Se publica en el inventario al guardar (si queda Disponible).'}</p></div></div>
      <div class="rejilla">
        <label class="ancho">Título <small class="muted">(como en el catálogo, opcional)</small><input name="title" maxlength="90" value="${esc(v.title || '')}" placeholder="Ej. NISSAN KICKS 2023 PLATINUM"></label>
        <label>Marca<input name="marca" required maxlength="40" value="${esc(v.marca)}"></label>
        <label>Modelo<input name="modelo" required maxlength="60" value="${esc(v.modelo)}"></label>
        <label>Versión<input name="version" maxlength="60" value="${esc(v.version || '')}"></label>
        <label>Año<input name="year" type="number" inputmode="numeric" min="1950" max="2100" required value="${esc(v.year)}"></label>
        <label>Precio (MXN)<input name="price" type="number" inputmode="numeric" min="1" required value="${esc(v.price || '')}"></label>
        <label>Kilometraje <small class="muted">(vacío = sin dato)</small><input name="km" type="number" inputmode="numeric" min="0" value="${v.km ?? ''}"></label>
        <label>Forma de pago${op('fin', [['bancario', 'Crédito bancario + autofinanciamiento'], ['autofin', 'Solo autofinanciamiento'], ['remate', 'Remate de contado']], v.fin)}</label>
        <label>Precio de lista <small class="muted">(solo remate)</small><input name="listPrice" type="number" inputmode="numeric" min="0" value="${v.listPrice || ''}"></label>
        <label>Carrocería${op('tipo', TIPOS_AUTO.map(t => [t, t]), v.tipo)}</label>
        <label>Transmisión${op('trans', [['', 'Sin dato'], ['Automática', 'Automática'], ['Estándar', 'Estándar']], v.trans)}</label>
        <label>Combustible <small class="muted">(opcional)</small><input name="fuel" maxlength="30" value="${esc(v.fuel || '')}"></label>
        <label>Sucursal${op('sucursal', [['', 'Sin dato'], ['Sur', 'Sucursal Sur'], ['Norte', 'Sucursal Norte']], v.sucursal)}</label>
        <label>Folio <small class="muted">(opcional)</small><input name="folio" maxlength="20" value="${esc(v.folio || '')}"></label>
        <label>Estado${op('state', [['Disponible', 'Disponible'], ['Vendido', 'Vendido'], ['Oculto', 'Oculto (no se ve en el sitio)']], v.state)}</label>
      </div>
      <div><label class="check"><input type="checkbox" name="nuevo" ${(v.tags || []).includes('nuevo') ? 'checked' : ''}>Recién llegado</label><label class="check"><input type="checkbox" name="demanda" ${(v.tags || []).includes('demanda') ? 'checked' : ''}>Alta demanda</label><label class="check"><input type="checkbox" name="separado" ${v.separado ? 'checked' : ''}>Separado</label></div>
      <p style="font-weight:650;margin:8px 0">Fotos <small class="muted">(hasta 8; la primera es la principal; se reducen solas antes de subir)</small></p>
      <div class="fotosEdit" id="fotosEdit"></div>
      <label class="subir" id="subirFotos">${ico('foto')}<span>Elegir fotos (JPG, PNG o WebP)</span><input name="files" type="file" accept="image/jpeg,image/png,image/webp" multiple></label>
      <label style="margin-top:14px">Descripción <small class="muted">(opcional)</small><textarea name="description" maxlength="1500">${esc(v.description || '')}</textarea></label>
      <p class="error" id="errorAuto" role="alert"></p>
      <div class="botonera"><button class="btn" type="submit">Guardar auto</button><button class="btn btnSuave" type="button" data-cancelar-auto>Cancelar</button></div></form>`;
  }
  function prepararForm() {
    const f = $('#formAuto'); if (!f) return;
    f.elements.files.addEventListener('change', async e => {
      const files = [...e.target.files]; e.target.value = ''; $('#errorAuto').textContent = '';
      for (const file of files) {
        if (fotosBorrador.length >= 8) { $('#errorAuto').textContent = 'Máximo 8 fotos por auto.'; break }
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 15 * 1024 * 1024) { $('#errorAuto').textContent = 'Usa imágenes JPG, PNG o WebP de hasta 15 MB.'; continue }
        try { fotosBorrador.push(await reducir(file)) } catch { $('#errorAuto').textContent = 'No se pudo leer una imagen.' }
      }
      pintaFotos();
    });
    $('#fotosEdit').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const i = Number(b.dataset.i); if (b.dataset.act === 'quitar') fotosBorrador.splice(i, 1); else fotosBorrador.unshift(...fotosBorrador.splice(i, 1)); pintaFotos() });
    f.addEventListener('submit', guardarAuto);
    pintaFotos();
  }
  function pintaFotos() {
    const box = $('#fotosEdit'); if (!box) return;
    box.innerHTML = fotosBorrador.length ? fotosBorrador.map((p, i) => `<figure><img src="${esc(src(p))}" alt="Foto ${i + 1}"><figcaption>${i ? `<button type="button" data-act="principal" data-i="${i}">Principal</button>` : '<b>Principal</b>'}<button type="button" data-act="quitar" data-i="${i}">Quitar</button></figcaption></figure>`).join('') : '<p class="muted chico" style="grid-column:1/-1;margin:0">Sin fotos: en el sitio se verá el logo de la marca.</p>';
    $('#subirFotos').hidden = fotosBorrador.length >= 8;
  }
  /* Igual que el panel anterior (admin.js): máximo 1280 px de ancho, JPEG al 78 %. */
  function reducir(file) {
    return new Promise((res, rej) => { const img = new Image(), url = URL.createObjectURL(file); img.onload = () => { const s = Math.min(1, 1280 / img.width), cv = document.createElement('canvas'); cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url); res(cv.toDataURL('image/jpeg', 0.78)) }; img.onerror = () => { URL.revokeObjectURL(url); rej() }; img.src = url });
  }
  async function subirFoto(p) {
    if (!String(p).startsWith('data:')) return p;
    const blob = await (await fetch(p)).blob(), r = await api('admin/photos', {method: 'POST', raw: blob});
    if (!r.ok) throw new Error(r.data.error || 'No se pudo subir una foto.');
    return r.data.path;
  }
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
    try { car.photos = []; for (const p of fotosBorrador) car.photos.push(await subirFoto(p)); fotosBorrador = [...car.photos] }
    catch (x) { b.disabled = false; b.textContent = 'Guardar auto'; return err.textContent = x.message }
    const r = await api('admin/vehicles/' + encodeURIComponent(id), {method: 'PUT', body: car});
    b.disabled = false; b.textContent = 'Guardar auto';
    if (!r.ok) return err.textContent = r.data.error || 'No se pudo guardar.';
    const v = r.data.vehicle; autos = old ? autos.map(x => x.id === v.id ? v : x) : [v, ...autos];
    editando = null; pinta(); aviso('Auto guardado.'); window.scrollTo(0, 0);
  }
  async function cambiaAuto(id, cambio, msg) {
    const c = autos.find(x => x.id === id); if (!c) return;
    const r = await api('admin/vehicles/' + encodeURIComponent(id), {method: 'PUT', body: {...c, ...cambio}});
    if (!r.ok) return aviso(r.data.error || 'No se pudo guardar.');
    autos = autos.map(x => x.id === id ? r.data.vehicle : x); refrescar(); aviso(msg);
  }

  /* ---------- Citas, venta de autos, prospectos y solicitudes ---------- */
  function columnas(k) {
    const sel = r => `<select class="selEstado" data-estado="${k}" data-id="${esc(r.id)}" aria-label="Estado de ${esc(r.folio)}">${TIPOS[k].estados.map(s => `<option ${s === r.status ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>`;
    const folio = r => `<div><b>${esc(r.folio)}</b><small>${esc(cuando(r.createdAt))}</small></div>`;
    const cliente = r => `<div><b>${esc(clienteDe(k, r))}</b><small>${esc(telDe(k, r) || '')}${k === 'prospectos' && r.email ? ' · ' + esc(r.email) : ''}${k === 'citas' && r.email ? ' · ' + esc(r.email) : ''}</small></div>`;
    const acc = (r, msg, extra = '') => `<div class="acciones">${extra}${wa(telDe(k, r), msg)}<button type="button" class="btn btnPeligro btnChico" data-borrar="${k}" data-id="${esc(r.id)}" aria-label="Eliminar ${esc(r.folio)}">${ico('basura')}</button></div>`;
    if (k === 'citas') return [['Folio', folio], ['Cliente', cliente], ['Visita', r => `<div><b>${esc(dia(r.date))} · ${esc(r.time)}</b><small>Sucursal ${esc(r.branch)}${r.date === hoy() ? ' · <b style="color:var(--rojo)">HOY</b>' : ''}</small></div>`], ['Auto y pago', r => `<div><b>${esc(r.carName || 'Sin auto elegido')}</b><small>${esc(r.pay)}</small></div>`], ['Estado', sel], ['Acciones', r => acc(r, `Hola ${r.name}, te escribimos de Automotriz Lomelí sobre tu cita ${r.folio} del ${dia(r.date, {day: 'numeric', month: 'long'})} a las ${r.time}.`)]];
    if (k === 'ventas') return [['Folio', folio], ['Cliente', cliente], ['Su auto', r => `<div><b>${esc([r.marca, r.modelo, r.version, r.year].filter(Boolean).join(' '))}</b><small>${num(r.km)} km · Estado ${esc(String(r.estado || 'sin dato').toLowerCase())}${r.paraName ? ' · A cuenta de ' + esc(r.paraName) : ''}</small></div>`], ['Fotos', r => (r.photos || []).length ? `<div class="fotos">${r.photos.map((p, i) => `<a href="${esc(src(p))}" target="_blank" rel="noopener"><img src="${esc(src(p))}" alt="Foto ${i + 1}" loading="lazy"></a>`).join('')}</div>` : '<small>Sin fotos</small>'], ['Estado', sel], ['Acciones', r => acc(r, `Hola ${r.name}, te escribimos de Automotriz Lomelí sobre tu ${r.marca} ${r.modelo} ${r.year} (folio ${r.folio}).`)]];
    if (k === 'prospectos') return [['Folio', folio], ['Cliente', cliente], ['Auto de interés', r => `<div><b>${esc(r.carName || 'Sin auto elegido')}</b></div>`], ['Estado', sel], ['Acciones', r => acc(r, `Hola ${r.name}, te escribimos de Automotriz Lomelí sobre tu interés en crédito (${r.folio}).`)]];
    return [['Folio', folio], ['Cliente', cliente], ['Auto y plan', r => { const v = r.quote || {}; return `<div><b>${esc(v.carName || '')}</b><small>${v.mode === 'bancario' ? 'Crédito bancario' : 'Autofinanciamiento'}${v.payment ? ' · ' + money(v.payment) + '/mes' : ''}${v.months ? ' · ' + v.months + ' meses' : ''}</small></div>` }], ['Estado', sel], ['Acciones', r => acc(r, `Hola ${r.p?.nombre || ''}, te escribimos de Automotriz Lomelí sobre tu solicitud ${r.folio}.`, `<a class="btn btnSuave btnChico" href="#solicitudes/${encodeURIComponent(r.id)}">Ver</a>`)]];
  }
  function vRegistros(k) {
    const T = TIPOS[k], todos = reg[k], f = filtro[k], lista = f ? todos.filter(r => r.status === f) : todos, cols = columnas(k);
    return titulo(T.titulo, T.sub)
      + `<div class="filtros" role="group" aria-label="Filtrar por estado">${['', ...T.estados].map(s => `<button type="button" data-filtro="${k}" data-v="${esc(s)}" aria-pressed="${s === f}">${s || 'Todos'} (${s ? todos.filter(r => r.status === s).length : todos.length})</button>`).join('')}</div>`
      + (lista.length ? `<div class="tablaCaja"><table><thead><tr>${cols.map(([t]) => `<th${t === 'Acciones' ? ' style="text-align:right"' : ''}>${t}</th>`).join('')}</tr></thead><tbody>${lista.map(r => `<tr>${cols.map(([t, fn]) => `<td data-et="${t}"${t === 'Acciones' ? ' class="celAcc"' : ''}>${fn(r)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
        : `<p class="vacio">${todos.length ? 'No hay registros con ese estado.' : 'Todavía no hay registros aquí.'}</p>`);
  }
  function vSolicitud(id) {
    const r = reg.solicitudes.find(x => x.id === id);
    if (!r) return `<a class="volverA" href="#solicitudes">${ico('atras')}Solicitudes</a><p class="vacio">No encontramos esa solicitud (quizá se eliminó).</p>`;
    const v = r.quote || {}, p = r.p || {}, w = r.w || {}, h = r.h || {}, rf = r.r || {}, pf = r.perfil || {}, bn = r.banca || {};
    const dl = rows => `<dl class="datos">${rows.filter(x => x && x[1] !== undefined && x[1] !== null && x[1] !== '').map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('') || '<div><dd class="muted">Sin datos</dd></div>'}</dl>`;
    const blk = (t, body) => `<section class="tarjeta"><div class="tarjetaCab"><h2>${esc(t)}</h2></div>${body}</section>`;
    const domicilio = [p.calle, p.colonia, p.cp && 'C.P. ' + p.cp, p.ciudad, p.estado].filter(Boolean).join(', ');
    return `<a class="volverA" href="#solicitudes">${ico('atras')}Solicitudes</a>`
      + titulo(nombreSol(r), `Solicitud ${r.folio} · llegó el ${cuando(r.createdAt)}`)
      + `<section class="tarjeta"><div class="barraEstado"><label style="margin:0">Estado<select class="selEstado" data-estado="solicitudes" data-id="${esc(r.id)}">${TIPOS.solicitudes.estados.map(s => `<option ${s === r.status ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label>${wa(p.tel, `Hola ${p.nombre || ''}, te escribimos de Automotriz Lomelí sobre tu solicitud ${r.folio}.`)}<button type="button" class="btn btnPeligro btnChico" data-borrar="solicitudes" data-id="${esc(r.id)}">${ico('basura')}Eliminar</button></div>
        ${(r.history || []).length ? `<p style="font-weight:650;margin:16px 0 4px">Historial</p><ul class="historial">${r.history.map(x => `<li><span>${pill(x.status)}</span><small class="muted">${esc(cuando(x.at))}</small></li>`).join('')}</ul>` : ''}</section>`
      + blk('Auto y financiamiento', dl([['Auto', v.carName], ['Tipo', v.mode === 'bancario' ? 'Crédito bancario' : v.mode ? 'Autofinanciamiento Lomelí' : ''], ['Precio', v.price ? money(v.price) : ''], ['Enganche', v.down !== undefined ? `${money(v.down)}${v.percent !== undefined ? ` (${v.percent}%)` : ''}` : ''], ['Plazo', v.months ? v.months + ' meses' : ''], ['Mensualidad estimada', v.payment ? money(v.payment) : ''], ['Monto a financiar', v.principal !== undefined ? money(v.principal) : ''], ['Banco elegido', r.bank || (v.mode === 'bancario' ? 'Que Lomelí recomiende' : '')]]))
      + blk('Datos personales', dl([['Nombre', nombreSol(r)], ['Teléfono', p.tel ? p.tel + (p.compania ? ' · ' + p.compania : '') : ''], ['Correo', p.correo], ['RFC', p.rfc], ['Fecha de nacimiento', dia(p.nacimiento, {day: 'numeric', month: 'long', year: 'numeric'})], ['Estado civil', p.civil], ['Género', p.genero], ['Domicilio', domicilio]]))
      + blk('Datos laborales', dl([['Clasificación fiscal', w.fiscal], ['Empresa', w.empresa], ['Puesto', w.puesto], ['Antigüedad', w.antig], ['Sector', w.sector], ['Sitio web', w.web], ['Dirección', w.dir], ['Teléfono', w.tel], ['Jefe inmediato', w.jefe], ['Ingreso mensual bruto', +w.ingreso ? money(+w.ingreso) : '']]))
      + blk('Historial complementario', dl([['Tiempo en el domicilio', h.tiempo], ['Vivienda', h.vivienda], ['Dependientes', h.dependientes], ['Estudios', h.estudios]]))
      + blk('Referencias', dl([['lab', 'Laboral'], ['ami', 'Amistad'], ['fam', 'Familiar']].map(([key, t]) => { const x = rf[key] || {}; return [t, x.nombre ? [x.nombre, x.tel, x.rel].filter(Boolean).join(' · ') : ''] })))
      + (Object.keys(pf).length || Object.keys(bn).length ? blk('Perfil y perfilamiento bancario', dl([['Próxima operación', pf.op], ['Forma de pago', pf.pago], ['Atendido por asesor', pf.asesor], ['Ingresos', pf.ingresos], ['Banco de nómina', bn.nomina], ['Historial crediticio', bn.historial], ['Atrasos en 12 meses', bn.atrasos], ['Enganche planeado', bn.enganche], ['Banco sugerido', bn.best ? `${bn.best}${bn.bestScore ? ' (' + bn.bestScore + ')' : ''}` : ''], ['Segunda opción', bn.second ? `${bn.second}${bn.secondScore ? ' (' + bn.secondScore + ')' : ''}` : '']])) : '')
      + blk('Declaraciones y firma', `<p>${r.decl?.terms ? 'Aceptó las declaraciones y el aviso de privacidad.' : 'Declaraciones sin aceptar.'} Encuestas: ${r.decl?.encuestas ? 'sí' : 'no'}.</p>${/^data:image\/png;base64,/.test(r.firma || '') ? `<img class="firma" src="${esc(r.firma)}" alt="Firma del solicitante">` : '<p class="muted">Sin firma dibujada.</p>'}`);
  }

  /* ---------- acciones ---------- */
  $('#vista').addEventListener('click', async e => {
    const a = e.target.closest('[data-ir-filtro]'); if (a) { filtro.autos = a.dataset.irFiltro; return }
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if ('nuevoAuto' in d) { editando = ''; fotosBorrador = []; pinta(); window.scrollTo(0, 0); return }
    if (d.editar) { editando = d.editar; fotosBorrador = [...(autos.find(x => x.id === d.editar)?.photos || [])]; pinta(); window.scrollTo(0, 0); return }
    if ('cancelarAuto' in d) { editando = null; pinta(); return }
    if (d.filtroAuto) { filtro.autos = d.filtroAuto; refrescar(); return }
    if (d.filtro) { filtro[d.filtro] = d.v; pinta(true); return }
    if (d.separar) { const c = autos.find(x => x.id === d.separar); return cambiaAuto(d.separar, {separado: !c.separado}, c.separado ? 'Auto liberado.' : 'Auto separado.') }
    if (d.vendido) { const c = autos.find(x => x.id === d.vendido); return cambiaAuto(d.vendido, c.state === 'Vendido' ? {state: 'Disponible'} : {state: 'Vendido', separado: false}, c.state === 'Vendido' ? 'Auto disponible otra vez.' : 'Auto marcado como vendido.') }
    if (d.ocultar) { const c = autos.find(x => x.id === d.ocultar); return cambiaAuto(d.ocultar, {state: c.state === 'Oculto' ? 'Disponible' : 'Oculto'}, c.state === 'Oculto' ? 'El auto ya se ve en el sitio.' : 'Auto oculto del sitio.') }
    if (d.borrarAuto) {
      const c = autos.find(x => x.id === d.borrarAuto); if (!c || !confirm(`¿Eliminar ${nombreAuto(c)}? Se borran también sus fotos. No se puede deshacer.`)) return;
      const r = await api('admin/vehicles/' + encodeURIComponent(c.id), {method: 'DELETE'});
      if (r.ok || r.status === 404) { autos = autos.filter(x => x.id !== c.id); if (editando === c.id) { editando = null; pinta(true) } else refrescar(); aviso('Auto eliminado.') } else aviso(r.data.error || 'No se pudo eliminar.');
      return;
    }
    if (d.borrar) {
      const k = d.borrar, r0 = reg[k].find(x => x.id === d.id); if (!r0 || !confirm(`¿Eliminar ${r0.folio} de ${clienteDe(k, r0)}? No se puede deshacer.`)) return;
      const r = await api(`admin/registros/${k}/${encodeURIComponent(r0.id)}`, {method: 'DELETE'});
      if (r.ok || r.status === 404) { reg[k] = reg[k].filter(x => x.id !== r0.id); aviso('Registro eliminado.'); if (ruta().id) location.hash = k; else pinta(true) } else aviso(r.data.error || 'No se pudo eliminar.');
    }
  });
  $('#vista').addEventListener('change', async e => {
    const s = e.target.closest('[data-estado]'); if (!s) return;
    const k = s.dataset.estado, id = s.dataset.id, antes = reg[k].find(x => x.id === id)?.status;
    s.disabled = true;
    const r = await api(`admin/registros/${k}/${encodeURIComponent(id)}`, {method: 'PATCH', body: {status: s.value}});
    s.disabled = false;
    if (!r.ok) { s.value = antes; return aviso(r.data.error || 'No se pudo cambiar el estado.') }
    reg[k] = reg[k].map(x => x.id === id ? r.data.record : x); pinta(true); aviso('Estado: ' + r.data.record.status);
  });
  $('#vista').addEventListener('input', e => {
    if (e.target.id !== 'buscaAuto') return;
    buscaAuto = e.target.value; const pos = e.target.selectionStart; refrescar();
    const i = $('#buscaAuto'); i.focus(); try { i.setSelectionRange(pos, pos) } catch {}
  });

  /* ---------- arranque ---------- */
  pintaIconos();
  (async () => { const r = await api('admin/me'); if (r.ok) { usuario = r.data.user; verApp() } else verEntrar(r.status === 0 ? 'No hay conexión con el servidor.' : '') })();
})();
