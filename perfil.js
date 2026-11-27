/* Completa tu perfil (2 pasos) y perfilamiento bancario (historial → bancos, reglas en data.js). Se usa en Mi cuenta antes de la solicitud de crédito.
   Todo se guarda en el perfil de la cuenta en este navegador (L.saveProfile). */
window.LomeliPerfil = (() => {
  const {$, $$, esc} = L;
  const OPT = {
    op: ['Comprar un auto', 'Vender o cambiar mi auto'],
    pago: ['De contado', 'A crédito'],
    asesor: ['No', 'Sí'],
    ingresos: ['Nómina', 'Honorarios', 'Dividendos o acciones', 'Pensión', 'Actividad empresarial'],
    genero: ['Femenino', 'Masculino', 'Prefiero no decir'],
    civil: ['Soltero(a)', 'Casado(a)', 'Viudo(a)', 'Unión libre', 'Divorciado(a)'],
    nomina: [...L.D.banks.filter(b => b !== 'Caja Real del Potosí'), 'Otro banco', 'No recibo nómina'],
    historial: L.D.credito.historiales.map(h => h.label),
    comprueba: ['Sí', 'No']
  };
  const Q = [['historial', '¿Cómo es tu historial de crédito?'], ['comprueba', `¿Puedes comprobar tus ingresos con ${L.D.credito.comprobantes}?`], ['nomina', '¿En qué banco recibes tu nómina?']];
  const HELP = {historial: L.D.credito.historiales.map(h => `${h.label}: ${h.help}`).join(' · ')};

  /* Perfilamiento con las reglas de data.js → credito.bancos (26 nov 2026):
     bancos que aceptan su tipo de historial. Si recibe nómina en uno de ellos, ese va primero; luego el orden de data.js.
     El año y el monto del auto se revisan en el cotizador de cada auto y en la solicitud. */
  function score(a) {
    const h = L.D.credito.historiales.find(x => x.label === a.historial), hist = h ? h.id : '';
    const list = L.D.credito.bancos.filter(b => b.historial.includes(hist)).map(b => b.nombre).sort((x, y) => (y === a.nomina) - (x === a.nomina));
    return {hist, bancos: list, best: list[0] || '', second: list[1] || '', at: new Date().toISOString()};
  }
  const rule = n => { const b = L.D.credito.bancos.find(x => x.nombre === n); if (!b) return ''; return [`Enganche desde ${b.enganche}%${b.engancheSinComprobar !== undefined ? ` (${b.engancheSinComprobar}% sin comprobar ingresos)` : ''}`, b.anioMin ? `autos ${b.anioMin} en adelante` : '', b.montoMax ? `financia hasta ${L.money(b.montoMax)}` : ''].filter(Boolean).join(' · ') };

  const chips = (name, label, opts, val, help = '') => `<fieldset class="btnGroup" data-field="${name}"><legend>${label}</legend>${help ? `<p class="subtle">${help}</p>` : ''}<div class="chipRow">${opts.map(o => `<label class="chipChoice"><input type="radio" name="${name}" value="${esc(o)}" ${val === o ? 'checked' : ''}><span>${esc(o)}</span></label>`).join('')}</div><small class="fieldError" role="alert"></small></fieldset>`;
  const field = (name, label, html) => `<label data-field="${name}">${label}${html}<small class="fieldError" role="alert"></small></label>`;
  function errors(form, list) {
    $$('.fieldError', form).forEach(e => e.textContent = ''); $$('[aria-invalid]', form).forEach(e => e.removeAttribute('aria-invalid'));
    list.forEach(([n, t]) => { const box = $(`[data-field="${n}"]`, form); if (!box) return; $('.fieldError', box).textContent = t; $$('input,select', box).forEach(i => i.setAttribute('aria-invalid', 'true')) });
    $('.formError', form).textContent = list.length ? 'Completa los campos marcados para continuar.' : '';
    if (list.length) $(`[data-field="${list[0][0]}"]`, form)?.scrollIntoView({behavior: 'smooth', block: 'center'});
    return !list.length;
  }
  const age = d => d ? (Date.now() - new Date(d + 'T12:00').getTime()) / 31557600000 : 0;

  /* Completa tu perfil: 1 Contacto · 2 Personal. El avance se guarda al pasar de paso. */
  function wizard(root, done, start) {
    const s = L.session(), saved = L.me().perfil || {};
    let step = start ?? (saved.step || 0);
    const names = String(s.name || '').trim().split(/\s+/), guess = {nombre: names.slice(0, names.length > 2 ? -2 : 1).join(' '), paterno: names.length > 1 ? names[names.length > 2 ? names.length - 2 : 1] : '', materno: names.length > 2 ? names[names.length - 1] : ''};
    const v = {...guess, ...saved};
    function draw() {
      root.innerHTML = `<div class="formCard profileCard"><a class="textLink" href="cuenta.html" data-later>← Lo completo después</a><div class="demoNotice compact"><strong>Te damos la bienvenida.</strong> Completa tu perfil para seguir con tu solicitud de crédito. Son dos pasos.</div><ol class="verifySteps"><li class="${step === 0 ? 'active' : 'done'}">1 Contacto</li><li class="${step === 1 ? 'active' : ''}">2 Personal</li></ol>
      <form id="profileWizard" novalidate>${step === 0 ? `<h2>Contacto</h2><h3 class="subHead">Tu asesor</h3>${chips('op', '¿Qué quieres hacer con Lomelí?', OPT.op, v.op)}${chips('pago', '¿Piensas pagar de contado o a crédito?', OPT.pago, v.pago)}${chips('asesor', '¿Ya te atendió un asesor de Lomelí?', OPT.asesor, v.asesor, 'Si no, un asesor te dará seguimiento cuando termines tu perfil.')}
        <h3 class="subHead">Cómo te contactamos</h3><div class="formGrid"><label>Teléfono<input value="${esc(s.phone || '')}" disabled><span class="okPill">✓ Verificado</span></label>${field('compania', 'Compañía telefónica', `<select name="compania"><option value="">Selecciona…</option>${L.PHONE_COS.map(o => `<option ${v.compania === o ? 'selected' : ''}>${o}</option>`).join('')}</select>`)}</div><label>Correo<input value="${esc(s.email)}" disabled><small>Es el correo de tu cuenta; no se puede cambiar aquí.</small></label>
        <h3 class="subHead">Tus ingresos</h3>${chips('ingresos', '¿Cómo recibes tus ingresos?', OPT.ingresos, v.ingresos, 'Opcional. Si no estás seguro, déjalo en blanco.')}`
      : `<h2>Personal</h2><p class="subtle">Escribe tu nombre como aparece en tu identificación oficial.</p><div class="formGrid three">${field('nombre', 'Nombre(s)', `<input name="nombre" maxlength="60" autocomplete="given-name" value="${esc(v.nombre || '')}">`)}${field('paterno', 'Apellido paterno', `<input name="paterno" maxlength="60" autocomplete="family-name" value="${esc(v.paterno || '')}">`)}${field('materno', 'Apellido materno <small>(si aplica)</small>', `<input name="materno" maxlength="60" value="${esc(v.materno || '')}">`)}</div>${field('nacimiento', 'Fecha de nacimiento <small>(debes ser mayor de edad)</small>', `<input name="nacimiento" type="date" min="1930-01-01" value="${esc(v.nacimiento || '')}">`)}${chips('genero', 'Género', OPT.genero, v.genero)}${chips('civil', 'Estado civil', OPT.civil, v.civil)}`}
      <p class="subtle">Tu avance se guarda al pasar de paso.</p><p class="formError" role="alert"></p><div class="applicationActions"><span></span><div>${step ? '<button type="button" id="pwBack">Anterior</button>' : ''}<button class="btn">${step ? 'Guardar y continuar' : 'Siguiente'}</button></div></div></form></div>`;
      const f = $('#profileWizard');
      $('#pwBack')?.addEventListener('click', () => { step = 0; draw() });
      f.onsubmit = e => {
        e.preventDefault(); const d = Object.fromEntries(new FormData(f)); Object.keys(d).forEach(k => d[k] = String(d[k]).trim());
        const err = [];
        if (step === 0) {
          if (!d.op) err.push(['op', 'Elige una opción.']); if (!d.pago) err.push(['pago', 'Elige una opción.']); if (!d.asesor) err.push(['asesor', 'Elige una opción.']); if (!d.compania) err.push(['compania', 'Elige tu compañía telefónica.']);
        } else {
          if (d.nombre.length < 2) err.push(['nombre', 'Escribe tu nombre.']); if (d.paterno.length < 2) err.push(['paterno', 'Escribe tu apellido paterno (mínimo 2 letras).']); if (d.materno && d.materno.length < 2) err.push(['materno', 'Mínimo 2 letras, o déjalo vacío.']);
          if (!d.nacimiento) err.push(['nacimiento', 'Escribe tu fecha de nacimiento.']); else if (age(d.nacimiento) < 18) err.push(['nacimiento', 'Tienes que ser mayor de edad.']);
          if (!d.genero) err.push(['genero', 'Elige una opción.']); if (!d.civil) err.push(['civil', 'Elige tu estado civil.']);
        }
        if (!errors(f, err)) return;
        Object.assign(v, d, {ingresos: d.ingresos || (step === 0 ? '' : v.ingresos)});
        if (step === 0) { L.saveProfile(s.email, {perfil: {...v, step: 1}}); step = 1; draw(); root.scrollIntoView({block: 'start'}); return }
        const full = [v.nombre, v.paterno, v.materno].filter(Boolean).join(' ');
        L.saveProfile(s.email, {name: full, perfil: {...v, step: 1, done: true, at: new Date().toISOString()}}); L.setSession({...s, name: full});
        root.innerHTML = `<div class="formCard profileCard center"><span class="successMark">✓</span><h2>¡Listo! Tu perfil está completo</h2><p>Ahora unas preguntas rápidas para mostrarte qué bancos te pueden aprobar tu crédito.</p><button type="button" class="btn wide" id="goBanca">Continuar ahora</button></div>`;
        $('#goBanca').onclick = () => done?.();
      };
    }
    draw();
  }

  /* Perfilamiento bancario: 4 preguntas → banco sugerido (mejor y segunda opción) */
  function banca(root, done, edit) {
    const s = L.session(), prev = L.me().banca || {};
    if (prev.hist && !edit) return result(root, done);
    root.innerHTML = `<div class="formCard profileCard"><p class="eyebrow">PERFILAMIENTO BANCARIO</p><h2>¿Qué banco te conviene?</h2><div class="demoNotice compact"><strong>¿Para qué es esto?</strong> Cada banco acepta distintos historiales de crédito. Con tus respuestas te mostramos los que te pueden aprobar.</div><form id="bancaForm" novalidate>${Q.map(([k, t]) => chips(k, t, OPT[k], prev[k], HELP[k] || '')).join('')}<p class="subtle">Tus respuestas solo se usan para mostrarte bancos. No consultamos tu buró de crédito.</p><p class="formError" role="alert"></p><button class="btn wide">Ver mis bancos</button></form></div>`;
    const f = $('#bancaForm');
    f.onsubmit = e => { e.preventDefault(); const d = Object.fromEntries(new FormData(f)); if (!errors(f, Q.filter(([k]) => !d[k]).map(([k]) => [k, 'Elige una opción.']))) return; L.saveProfile(s.email, {banca: {...d, ...score(d)}}); result(root, done) };
  }
  function result(root, done) {
    const b = L.me().banca, list = b.bancos || [];
    root.innerHTML = `<div class="formCard profileCard"><p class="eyebrow">TUS BANCOS</p>${list.length ? `<p>Con ${esc(String(b.historial || '').toLowerCase())} te pueden aprobar:</p><div class="bankList">${list.map((n, i) => `<article class="bankOpt${i === 0 ? ' sel' : ''}"><div><strong>${esc(n)}</strong><small>${esc(rule(n))}</small></div>${i === 0 ? '<span class="badge">Sugerido</span>' : ''}</article>`).join('')}</div>` : '<div class="demoNotice compact">Con tus respuestas no encontramos un banco. Un asesor te orienta.</div>'}
      ${b.hist === 'malo' ? `<div class="demoNotice compact">Con historial con atrasos también puedes comprar con ${esc(L.D.convenios.nombre)} (${L.D.convenios.enganche}% de enganche, solo con domicilio en Aguascalientes).</div>` : ''}
      <h3 class="subHead">Lo que contestaste</h3><p class="subtle">Si algo cambió, corrígelo y volvemos a calcular.</p><dl class="reviewGrid">${Q.map(([k, t]) => `<div><dt>${esc(t)}</dt><dd>${esc(b[k])}</dd></div>`).join('')}</dl>
      <p class="legal">Esto no es una aprobación: son los bancos que aceptan tu tipo de historial. Cada auto puede tener otras condiciones (año y monto a financiar); el cotizador de cada auto te dice cuáles aplican. Sujeto a aprobación del banco.</p>
      <div class="ctaStack"><button type="button" class="btn" id="bancaGo">Continuar con mi solicitud</button><button type="button" id="bancaEdit">Corregir mis respuestas</button></div></div>`;
    $('#bancaEdit').onclick = () => banca(root, done, true);
    $('#bancaGo').onclick = () => done?.();
  }
  /* Resumen para la solicitud y el panel */
  function summary(perfil = {}, b = {}) {
    const rows = [['Próxima operación', perfil.op], ['Forma de pago', perfil.pago], ['¿Ya lo atendió un asesor?', perfil.asesor], ['Cómo recibe sus ingresos', perfil.ingresos || 'No lo indicó'], ...Q.map(([k, t]) => [t, b[k]]), ['Bancos que aceptan su historial', (b.bancos || []).join(', ')], ['Banco sugerido', b.best || '']];
    return `<dl class="reviewGrid">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v ? esc(v) : '<span class="pend">Pendiente</span>'}</dd></div>`).join('')}</dl>`;
  }
  return {wizard, banca, result, score, summary, OPT};
})();
