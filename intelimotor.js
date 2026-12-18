// Valuador de Intelimotor en "Vender mi auto".
// Pegar UNO de los dos datos que da Intelimotor (cuenta de Lomelí → Componentes web / Valuador):
//   config        = clave de configuración del componente
//   businessUnits = ID de la agencia (unidad de negocio)
// Con los dos vacíos la sección no se muestra.
window.LOMELI_INTELIMOTOR = { config: "", businessUnits: "" };
(function () {
  var c = window.LOMELI_INTELIMOTOR || {}, sec = document.getElementById('valuador'), box = document.getElementById('valuadorBox');
  if (!sec || !box || (!c.config && !c.businessUnits)) return;
  var el = document.createElement('intelimotor-valuation');
  if (c.config) el.setAttribute('config', c.config);
  if (c.businessUnits) el.setAttribute('business-units', c.businessUnits);
  // Colores de Lomelí (rojo del logo)
  el.setAttribute('style', '--primary: 237, 23, 56; --primary-light: 244, 80, 104; --primary-dark: 190, 14, 42; --primary-contrast: 255, 255, 255; --pricing: 17, 20, 25; --disabled: 156, 163, 175; --error: 225, 28, 28;');
  box.appendChild(el);
  var s = document.createElement('script');
  s.defer = true;
  s.src = 'https://intelimotor.sfo2.digitaloceanspaces.com/intelimotor-components/latest/build/script.js';
  document.head.appendChild(s);
  sec.hidden = false;
})();
