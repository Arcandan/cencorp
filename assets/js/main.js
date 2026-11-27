/* ==========================================================================
   CEENCORP · Landing · assets/js/main.js
   --------------------------------------------------------------------------
   ÍNDICE
   00. CONFIG ......... valores que el desarrollador puede ajustar
   01. Utilidades
   02. Header (sombra al hacer scroll + menú móvil + scroll-spy)
   03. Reveal (aparición de elementos al entrar en pantalla)
   04. Programas (filtros por categoría)
   05. Enlaces a WhatsApp (.js-whatsapp)
   06. Formulario de captación (validación + envío)
   07. Inicio
   Sin dependencias externas. Compatible con navegadores modernos.
   ========================================================================== */

/* ---------- 00. CONFIG ---------- */
const CONFIG = {
  // Número de WhatsApp en formato internacional, sin "+" ni espacios (Colombia = 57).
  whatsapp: '573237634849',

  // DEV: URL de un servicio que reciba el formulario por POST (JSON), p. ej. Formspree
  //      "https://formspree.io/f/XXXXXXXX" o un backend propio.
  //      · Vacío ('')  → el formulario abre WhatsApp con los datos ya escritos.
  //      · Con URL     → se envía por fetch y se muestra confirmación en pantalla.
  endpoint: '',

  // Mensajes de estado del formulario
  msgOk: 'Gracias. Recibimos tu solicitud; un asesor te contactará pronto.',
  msgError: 'No pudimos enviar tu solicitud. Escríbenos por WhatsApp al 323 763 48 49.',
  msgWa: 'Abrimos WhatsApp con tus datos para que envíes la solicitud.'
};

/* ---------- 01. UTILIDADES ---------- */
const $  = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
const waUrl = (text) => `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(text)}`;

/* ---------- 02. HEADER ---------- */
function initHeader() {
  const header = $('#header');
  const nav = $('#nav');
  const toggle = $('#navToggle');

  // Sombra al hacer scroll
  const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 20);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Menú móvil
  const setMenu = (open) => {
    nav.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? '✕' : '☰';
  };
  toggle.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  $$('a', nav).forEach(a => a.addEventListener('click', () => setMenu(false)));

  // Scroll-spy: marca como .active el enlace de la sección visible
  const links = $$('a[href^="#"]', nav);
  const sections = links.map(a => $(a.getAttribute('href'))).filter(Boolean);
  if ('IntersectionObserver' in window) {
    const spy = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        links.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + entry.target.id));
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach(s => spy.observe(s));
  }
}

/* ---------- 03. REVEAL ---------- */
function initReveal() {
  const items = $$('.reveal');
  if (!('IntersectionObserver' in window)) { items.forEach(i => i.classList.add('visible')); return; }
  const io = new IntersectionObserver((entries, obs) => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); obs.unobserve(e.target); } });
  }, { threshold: 0.12 });
  items.forEach(i => io.observe(i));
}

/* ---------- 04. PROGRAMAS (filtros) ---------- */
function initPrograms() {
  const buttons = $$('.tab-btn');
  const cards = $$('.program-card');

  function applyFilter(filter) {
    buttons.forEach(b => {
      const on = b.dataset.filter === filter;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', String(on));
    });
    cards.forEach(c => { c.hidden = !(filter === 'all' || c.dataset.cat === filter); });
  }

  buttons.forEach(b => b.addEventListener('click', () => applyFilter(b.dataset.filter)));

  // Enlaces del footer que abren la sección con un filtro ya aplicado
  $$('[data-filter-link]').forEach(a => a.addEventListener('click', () => applyFilter(a.dataset.filterLink)));

  // "Solicitar información" en una tarjeta → preselecciona el programa en el formulario
  $$('[data-programa]').forEach(a => a.addEventListener('click', () => {
    const select = $('#interes');
    if (select) select.value = a.dataset.programa;
  }));
}

/* ---------- 05. ENLACES A WHATSAPP ---------- */
function initWhatsApp() {
  // DEV: el href se reconstruye desde CONFIG.whatsapp para tener un solo punto de cambio.
  $$('.js-whatsapp').forEach(a => {
    a.href = waUrl(a.dataset.msg || 'Hola, quiero información sobre CEENCORP');
  });
}

/* ---------- 06. FORMULARIO DE CAPTACIÓN ---------- */
function initForm() {
  const form = $('#leadForm');
  if (!form) return;
  const status = $('#formStatus');

  const setStatus = (text, type) => { status.textContent = text; status.className = 'form-status ' + (type || ''); };

  // Reglas por campo. Devuelven true si el campo es válido.
  const rules = {
    nombre:   (v) => v.trim().length >= 3,
    telefono: (v) => v.replace(/\D/g, '').length >= 10,
    correo:   (v) => v.trim() === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()),   // opcional
    interes:  (v) => v !== ''
  };

  function validate() {
    let ok = true;
    Object.entries(rules).forEach(([name, test]) => {
      const field = form.elements[name];
      const valid = test(field.value);
      field.closest('.form-group').classList.toggle('invalid', !valid);
      if (!valid) ok = false;
    });
    if (!form.elements.consent.checked) { ok = false; setStatus('Debes autorizar el tratamiento de datos para continuar.', 'error'); }
    return ok;
  }

  // Limpia el error del campo mientras el usuario corrige
  form.addEventListener('input', (e) => {
    const g = e.target.closest('.form-group');
    if (g) g.classList.remove('invalid');
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    setStatus('', '');
    if (form.elements.sitio.value) return;                 // honeypot lleno → bot, se ignora
    if (!validate()) return;

    const d = Object.fromEntries(new FormData(form).entries());
    delete d.sitio;

    if (CONFIG.endpoint) {
      // Vía A: envío a un servicio/backend
      try {
        setStatus('Enviando…', '');
        const res = await fetch(CONFIG.endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify(d)
        });
        if (!res.ok) throw new Error(res.status);
        form.reset();
        setStatus(CONFIG.msgOk, 'ok');
      } catch (err) {
        setStatus(CONFIG.msgError, 'error');
      }
    } else {
      // Vía B (por defecto): abre WhatsApp con los datos ya escritos
      const text = [
        'Hola, quiero información de CEENCORP.',
        `Nombre: ${d.nombre}`,
        d.empresa ? `Empresa: ${d.empresa}` : '',
        `Teléfono: ${d.telefono}`,
        d.correo ? `Correo: ${d.correo}` : '',
        `Interés: ${d.interes}`,
        d.mensaje ? `Mensaje: ${d.mensaje}` : ''
      ].filter(Boolean).join('\n');
      window.open(waUrl(text), '_blank', 'noopener');
      setStatus(CONFIG.msgWa, 'ok');
    }
  });
}

/* ---------- 07. INICIO ---------- */
document.addEventListener('DOMContentLoaded', () => {
  const y = $('#year'); if (y) y.textContent = new Date().getFullYear();
  initHeader();
  initReveal();
  initPrograms();
  initWhatsApp();
  initForm();
});
