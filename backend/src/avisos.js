/* Avisos por correo (Resend) y WhatsApp (API de WhatsApp Cloud de Meta) cuando llega algo del sitio.
   Cada canal se prende solo si tiene sus llaves en las variables del Worker (ver README → Avisos).
   Sin llaves no hace nada y no rompe el guardado: el registro ya quedó en la base antes de avisar. */

const money = n => '$' + Math.round(Number(n) || 0).toLocaleString('es-MX');
const fullName = p => [p?.nombre, p?.paterno, p?.materno].filter(Boolean).join(' ');
const fecha = iso => new Date(iso).toLocaleString('es-MX', {timeZone: 'America/Mexico_City', dateStyle: 'long', timeStyle: 'short'});
const modeName = m => m === 'bancario' ? 'Crédito bancario' : 'Convenios Lomelí';
const list = v => String(v || '').split(',').map(x => x.trim()).filter(Boolean);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));

/* ---------- PDF sencillo (texto, Helvetica, varias hojas) sin librerías ---------- */
const WIN = {'—': 0x97, '–': 0x96, '•': 0x95, '“': 0x93, '”': 0x94, '‘': 0x91, '’': 0x92, '…': 0x85, '€': 0x80, '✓': 0x3f};
function latin(str) {
  const out = [];
  for (const ch of String(str)) { const c = ch.codePointAt(0); out.push(WIN[ch] ?? (c < 256 ? c : 0x3f)) }
  return out;
}
const pdfText = s => latin(s).map(c => c === 0x28 || c === 0x29 || c === 0x5c ? '\\' + String.fromCharCode(c) : c < 32 || c > 126 ? '\\' + c.toString(8).padStart(3, '0') : String.fromCharCode(c)).join('');
function wrap(s, max) {
  const words = String(s).split(' '), lines = []; let cur = '';
  for (const w of words) { if ((cur + ' ' + w).trim().length > max && cur) { lines.push(cur); cur = w } else cur = (cur + ' ' + w).trim() }
  lines.push(cur); return lines;
}
/* rows: [{t:'texto', b:true (negrita), s:tamaño, gap:espacio antes}] */
export function makePdf(rows) {
  const W = 612, H = 792, M = 54, pages = []; let ops = [], y = H - M;
  const flush = () => { pages.push(ops.join('\n')); ops = []; y = H - M };
  for (const r of rows) {
    const size = r.s || 10, lead = size * 1.35;
    for (const line of wrap(r.t ?? '', Math.floor((W - 2 * M) / (size * 0.5)))) {
      y -= (r.gap || 0); r.gap = 0;
      if (y - lead < M) flush();
      y -= lead;
      ops.push(`BT /${r.b ? 'F2' : 'F1'} ${size} Tf ${M} ${y.toFixed(1)} Td (${pdfText(line)}) Tj ET`);
    }
    if (r.rule) { y -= 6; ops.push(`0.75 w ${M} ${y.toFixed(1)} m ${W - M} ${y.toFixed(1)} l S`); y -= 4 }
  }
  flush();
  const objs = [];
  const add = s => { objs.push(s); return objs.length };
  const font1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const font2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const pagesId = objs.length + 1 + pages.length * 2; const kids = [];
  for (const [i, content] of pages.entries()) {
    const foot = `BT /F1 8 Tf ${M} 30 Td (${pdfText(`Automotriz Lomelí · hoja ${i + 1} de ${pages.length}`)}) Tj ET`;
    const body = content + '\n' + foot, len = latin(body).length;
    const c = add(`<< /Length ${len} >>\nstream\n${body}\nendstream`);
    kids.push(add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${font1} 0 R /F2 ${font2} 0 R >> >> /Contents ${c} 0 R >>`));
  }
  add(`<< /Type /Pages /Kids [${kids.map(k => k + ' 0 R').join(' ')}] /Count ${kids.length} >>`);
  const cat = add(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);
  let out = '%PDF-1.4\n'; const offs = [];
  for (const [i, o] of objs.entries()) { offs.push(latin(out).length); out += `${i + 1} 0 obj\n${o}\nendobj\n` }
  const xref = latin(out).length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  out += `trailer\n<< /Size ${objs.length + 1} /Root ${cat} 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Uint8Array(latin(out));
}

/* ---------- contenido de la cotización ---------- */
export function cotizacionRows(rec, completa) {
  const d = rec.data, q = d.quote || {}, p = d.p || {}, w = d.w || {}, h = d.h || {}, r = d.r || {};
  const H = t => ({t, b: true, s: 12, gap: 10, rule: true});
  const L = (k, v) => ({t: `${k}: ${v || v === 0 ? v : '—'}`});
  const rows = [
    {t: 'AUTOMOTRIZ LOMELÍ', b: true, s: 18},
    {t: completa ? 'Solicitud de crédito (copia para Lomelí)' : 'Tu cotización y solicitud de crédito', s: 12},
    {t: `Folio ${rec.folio} · ${fecha(rec.createdAt)}`, s: 10, gap: 4},
    H('Cotización'),
    L('Auto', q.carName), L('Tipo', modeName(q.mode)), L(q.remate ? 'Precio de lista' : 'Precio', money(q.price)),
    L('Enganche', `${money(q.down)} (${q.percent ?? 0}%)`), L('Monto a financiar', money(q.principal)),
    L('Plazo', `${q.months} meses`), {t: `Mensualidad estimada: ${money(q.payment)}`, b: true},
    L('Banco', d.bank || q.bank || (q.mode === 'bancario' ? 'Que Lomelí recomiende' : 'Convenios Lomelí (directo con Automotriz Lomelí)')),
    L('Tasa', q.rate || (q.mode === 'bancario' ? '15% anual' : '3% mensual sobre saldo')),
    {t: q.mode === 'bancario' ? 'Mensualidad estimada con tasa de 15% anual, sin seguro ni comisión por apertura. Sujeto a aprobación del banco.' : 'Convenios Lomelí: mensualidad estimada con interés de 3% mensual sobre saldo. En cada recibo el interés se calcula como saldo × 3% ÷ 30 × días transcurridos, por lo que el pago puede variar ligeramente. Solo para personas con domicilio en Aguascalientes.', s: 8, gap: 6},
    H('Datos del solicitante'),
    L('Nombre', fullName(p)), L('Teléfono', p.tel), L('Correo', p.correo)
  ];
  if (completa) {
    rows.push(L('RFC', p.rfc || 'Pendiente'), L('Nacimiento', p.nacimiento), L('Estado civil', p.civil),
      L('Domicilio', [p.calle, p.colonia, p.cp && 'C.P. ' + p.cp, p.ciudad, p.estado].filter(Boolean).join(', ')),
      H('Datos laborales'), L('Clasificación fiscal', w.fiscal), L('Empresa', w.empresa), L('Puesto', w.puesto), L('Antigüedad', w.antig),
      L('Teléfono del trabajo', w.tel), L('Ingreso mensual bruto', w.ingreso ? money(w.ingreso) : '—'),
      H('Historial'), L('Tiempo en domicilio', h.tiempo), L('Vivienda', h.vivienda), L('Dependientes', h.dependientes), L('Historial crediticio', d.banca?.historial || d.quote?.hist),
      L('Comprueba ingresos', d.banca?.comprueba),
      H('Referencias'), ...[['lab', 'Laboral'], ['ami', 'Amistad'], ['fam', 'Familiar']].map(([k, t]) => L(t, [r[k]?.nombre, r[k]?.tel, r[k]?.rel].filter(Boolean).join(' · '))),
      H('Declaraciones y firma'), L('Aceptó declaraciones y aviso de privacidad', d.decl?.terms ? 'Sí' : 'No'), L('Firma dibujada', d.firma ? 'Sí (se ve en el panel)' : 'No'));
  } else {
    rows.push({t: 'Recibimos tu solicitud. Un asesor de Automotriz Lomelí te contactará para seguir el trámite. Si tienes dudas, escríbenos por WhatsApp.', gap: 12});
  }
  return rows;
}

/* ---------- qué se avisa en cada caso ---------- */
function resumen(kind, rec) {
  const d = rec.data;
  if (kind === 'solicitudes') return {tipo: 'Solicitud de crédito', nombre: fullName(d.p), tel: d.p?.tel, correo: d.p?.correo, auto: d.quote?.carName,
    lineas: [`Auto: ${d.quote?.carName}`, `${modeName(d.quote?.mode)} · enganche ${money(d.quote?.down)} · ${d.quote?.months} meses · ${money(d.quote?.payment)}/mes`, `Tel: ${d.p?.tel} · ${d.p?.correo}`]};
  if (kind === 'prospectos') return {tipo: 'Prospecto de crédito', nombre: d.name, tel: d.phone, correo: d.email, auto: d.carName, lineas: [`Auto: ${d.carName || 'Sin elegir'}`, `Tel: ${d.phone} · ${d.email}`]};
  if (kind === 'citas') return {tipo: 'Cita', nombre: d.name, tel: d.phone, correo: d.email, auto: d.carName, lineas: [`${d.date} a las ${d.time} · sucursal ${d.branch}`, `Auto: ${d.carName || 'Sin elegir'} · pago: ${d.pay}`, `Tel: ${d.phone}${d.email ? ' · ' + d.email : ''}`]};
  return {tipo: 'Quieren vender su auto', nombre: d.name, tel: d.phone, auto: `${d.marca} ${d.modelo} ${d.year}`, lineas: [`${d.marca} ${d.modelo} ${d.version || ''} ${d.year} · ${Number(d.km).toLocaleString('es-MX')} km · ${d.estado}`, `Tel: ${d.phone}`]};
}

/* ---------- canales ---------- */
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s) };
async function correo(env, to, subject, html, pdf, filename) {
  if (!env.RESEND_API_KEY || !env.MAIL_FROM || !to.length) return 'correo apagado';
  const r = await fetch('https://api.resend.com/emails', {method: 'POST', headers: {authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json'},
    body: JSON.stringify({from: env.MAIL_FROM, to, subject, html, ...(pdf ? {attachments: [{filename, content: b64(pdf)}]} : {})})});
  return r.ok ? 'correo ok' : 'correo error ' + r.status + ' ' + (await r.text()).slice(0, 200);
}
const waNum = t => { const d = String(t || '').replace(/\D/g, ''); return d.length === 10 ? '52' + d : d };
async function waMedia(env, pdf, filename) {
  const f = new FormData();
  f.append('messaging_product', 'whatsapp'); f.append('type', 'application/pdf'); f.append('file', new Blob([pdf], {type: 'application/pdf'}), filename);
  const r = await fetch(`https://graph.facebook.com/v21.0/${env.WA_PHONE_ID}/media`, {method: 'POST', headers: {authorization: `Bearer ${env.WA_TOKEN}`}, body: f});
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.id) throw new Error('media ' + r.status + ' ' + JSON.stringify(j).slice(0, 200));
  return j.id;
}
/* Plantilla aprobada en Meta. Cuerpo con 3 variables: {{1}} nombre, {{2}} folio, {{3}} detalle. Encabezado de documento si se manda PDF. */
async function whatsapp(env, to, template, vars, mediaId, filename) {
  if (!env.WA_TOKEN || !env.WA_PHONE_ID || !template || !to) return 'whatsapp apagado';
  const components = [{type: 'body', parameters: vars.map(t => ({type: 'text', text: String(t || '—').slice(0, 200)}))}];
  if (mediaId) components.unshift({type: 'header', parameters: [{type: 'document', document: {id: mediaId, filename}}]});
  const r = await fetch(`https://graph.facebook.com/v21.0/${env.WA_PHONE_ID}/messages`, {method: 'POST', headers: {authorization: `Bearer ${env.WA_TOKEN}`, 'content-type': 'application/json'},
    body: JSON.stringify({messaging_product: 'whatsapp', to: waNum(to), type: 'template', template: {name: template, language: {code: env.WA_LANG || 'es_MX'}, components}})});
  return r.ok ? 'whatsapp ok ' + to : 'whatsapp error ' + r.status + ' ' + (await r.text()).slice(0, 200);
}

/* ---------- entrada ---------- */
export async function avisar(env, kind, rec) {
  const R = resumen(kind, rec), out = [];
  const conPdf = kind === 'solicitudes', file = `Cotizacion-${rec.folio}.pdf`;
  const pdfCliente = conPdf ? makePdf(cotizacionRows(rec, false)) : null, pdfEquipo = conPdf ? makePdf(cotizacionRows(rec, true)) : null;
  const html = (titulo, lineas, pie) => `<div style="font-family:Arial,sans-serif;font-size:15px;color:#111"><h2 style="margin:0 0 8px">${esc(titulo)}</h2>${lineas.map(l => `<p style="margin:4px 0">${esc(l)}</p>`).join('')}${pie ? `<p style="margin-top:16px;color:#555">${esc(pie)}</p>` : ''}</div>`;
  const tasks = [];
  /* Equipo de Lomelí: todo lo que llega. */
  tasks.push(correo(env, list(env.MAIL_TEAM), `${R.tipo} ${rec.folio} · ${R.nombre}`, html(`${R.tipo} · ${rec.folio}`, [`Nombre: ${R.nombre}`, ...R.lineas], 'Ábrela en el panel: /panel'), pdfEquipo, file));
  /* Cliente: cotización en PDF (solicitudes) o confirmación de su cita. */
  if (kind === 'solicitudes' || kind === 'citas') {
    const asunto = kind === 'solicitudes' ? `Tu cotización ${rec.folio} · Automotriz Lomelí` : `Tu cita ${rec.folio} · Automotriz Lomelí`;
    const lineas = kind === 'solicitudes' ? [`Hola ${R.nombre}, recibimos tu solicitud de crédito.`, ...R.lineas.slice(0, 2), 'Te mandamos tu cotización en PDF.'] : [`Hola ${R.nombre}, tu cita quedó registrada.`, R.lineas[0], R.lineas[1]];
    if (R.correo) tasks.push(correo(env, [R.correo], asunto, html(asunto, lineas, 'Un asesor te contactará. Gracias por elegir Automotriz Lomelí.'), pdfCliente, file));
  }
  /* WhatsApp: el PDF se sube una vez por versión y se manda con la plantilla. */
  const waOn = env.WA_TOKEN && env.WA_PHONE_ID;
  let mediaEquipo = null, mediaCliente = null;
  if (waOn && conPdf) { try { [mediaEquipo, mediaCliente] = await Promise.all([waMedia(env, pdfEquipo, file), waMedia(env, pdfCliente, file)]) } catch (e) { out.push('whatsapp ' + e.message) } }
  for (const n of list(env.WA_TEAM)) tasks.push(whatsapp(env, n, conPdf ? env.WA_TPL_EQUIPO_PDF : env.WA_TPL_EQUIPO, [R.nombre, rec.folio, `${R.tipo}: ${R.lineas[0]}`], conPdf ? mediaEquipo : null, file));
  if (R.tel && (kind === 'solicitudes' || kind === 'citas')) tasks.push(whatsapp(env, R.tel, kind === 'solicitudes' ? env.WA_TPL_CLIENTE_PDF : env.WA_TPL_CLIENTE_CITA, [R.nombre, rec.folio, R.lineas[0]], kind === 'solicitudes' ? mediaCliente : null, file));
  for (const r of await Promise.allSettled(tasks)) out.push(r.status === 'fulfilled' ? r.value : 'error ' + r.reason?.message);
  console.log(`avisos ${rec.folio}: ${out.join(' | ')}`);
  return out;
}
