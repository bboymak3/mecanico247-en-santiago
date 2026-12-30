// clientes.js — "Regístrate gratis y recibe las promociones" + 5% de descuento
//  - Franja arriba (debajo del menú) que abre la ventana de registro.
//  - Al tocar WhatsApp en un taller sin estar registrado: ventana con "Enviar mensaje normal"
//    o el 5%: la persona escribe su patente y el sistema revisa si ya está registrada.
//      · Registrada en este teléfono: el mensaje sale armado con sus datos.
//      · Registrada pero no en este teléfono: confirma su celular y sale el mensaje.
//      · No registrada: nombre, apellido, celular, marca y modelo, y sale el mensaje.
//  - Nunca se muestran los datos de otra persona: solo la patente no basta para verlos.
(function () {
  'use strict';
  var KEY = 'm247_cliente', HIDE = 'm247_cliente_oculto';
  var MARCAS = ['Chevrolet', 'Fiat', 'Ford', 'Honda', 'Hyundai', 'Kia', 'MG', 'Mazda', 'Nissan', 'Peugeot', 'Renault', 'Subaru', 'Suzuki', 'Toyota', 'Volkswagen', 'Chery', 'JAC', 'BYD', 'Haval', 'Changan', 'Great Wall', 'Mitsubishi', 'Citroën', 'Jeep', 'Ram', 'BMW', 'Mercedes-Benz', 'Audi'];
  var css = '' +
    '.m247c-bar{position:fixed;left:0;right:0;top:var(--nav-height,64px);z-index:999;background:#111827;color:#fff;display:flex;align-items:center;gap:8px;padding:0 calc(10px + env(safe-area-inset-right,0px)) 0 calc(12px + env(safe-area-inset-left,0px));height:50px;font-size:.88rem;line-height:1.2;box-shadow:0 2px 6px rgba(0,0,0,.25)}' +
    '.m247c-bar .m247c-t{flex:1;min-width:0;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}' +
    '.m247c-bar b{color:#34d399}' +
    '.m247c-bar button{border:0;border-radius:999px;font-weight:700;font-size:.85rem;padding:8px 14px;min-height:36px}' +
    '.m247c-go{background:#dc2626;color:#fff;white-space:nowrap}' +
    '.m247c-x{background:transparent;color:#9ca3af;font-size:1.1rem!important;padding:6px 8px!important}' +
    'body.m247c-on{padding-top:50px}' +
    '#clienteModal{position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:3100;display:none;align-items:flex-start;justify-content:center;padding:calc(20px + env(safe-area-inset-top,0px)) 14px 20px;overflow-y:auto}' +
    '#clienteModal .m247c-box{background:#fff;border-radius:22px;padding:22px 20px;max-width:420px;width:100%;color:#111827;position:relative;box-shadow:0 20px 50px rgba(0,0,0,.35)}' +
    '#clienteModal h2{font-size:1.3rem;margin:0 40px 6px 0;line-height:1.25}' +
    '#clienteModal p{color:#4b5563;font-size:.95rem;margin:0 0 12px;line-height:1.45}' +
    '#clienteModal .m247c-paso{display:inline-block;background:#fef2f2;color:#b91c1c;font-weight:800;font-size:.78rem;border-radius:999px;padding:4px 12px;margin-bottom:10px;letter-spacing:.3px}' +
    '#clienteModal label{display:block;font-weight:700;font-size:.9rem;margin:12px 0 5px}' +
    '#clienteModal input[type=text],#clienteModal input[type=tel]{width:100%;box-sizing:border-box;font-size:16px;padding:13px 16px;border:2px solid #e5e7eb;border-radius:14px;background:#f9fafb}' +
    '#clienteModal input:focus{outline:none;border-color:#dc2626;background:#fff}' +
    '#clienteModal .m247c-pat{text-transform:uppercase;font-size:1.25rem!important;font-weight:800;letter-spacing:2px;text-align:center}' +
    '#clienteModal .m247c-row{display:flex;gap:10px}#clienteModal .m247c-row>div{flex:1;min-width:0}' +
    '#clienteModal .m247c-btn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;margin-top:14px;border:0;border-radius:999px;padding:15px 18px;font-size:1.02rem;font-weight:800;cursor:pointer;box-shadow:0 6px 16px rgba(0,0,0,.12)}' +
    '#clienteModal .m247c-send{background:#dc2626;color:#fff}' +
    '#clienteModal .m247c-wa{background:#16a34a;color:#fff}' +
    '#clienteModal .m247c-btn[disabled]{opacity:.6}' +
    '#clienteModal .m247c-normal{background:#fff;color:#111827;border:2px solid #d1d5db;box-shadow:none}' +
    '#clienteModal .m247c-link{display:block;width:100%;margin-top:12px;border:0;background:none;color:#6b7280;font-size:.9rem;text-decoration:underline;cursor:pointer}' +
    '#clienteModal .m247c-o{display:flex;align-items:center;gap:10px;color:#9ca3af;font-size:.85rem;margin:16px 0 2px}#clienteModal .m247c-o:before,#clienteModal .m247c-o:after{content:"";flex:1;height:1px;background:#e5e7eb}' +
    '#clienteModal .m247c-close{position:absolute;top:12px;right:12px;border:0;background:#f3f4f6;border-radius:50%;width:38px;height:38px;font-size:1.15rem}' +
    '#clienteModal .m247c-err{background:#fef2f2;color:#991b1b;border-radius:14px;padding:10px 14px;font-size:.9rem;margin-top:12px}' +
    '#clienteModal .m247c-priv{font-size:.78rem;color:#6b7280;margin:12px 0 0;text-align:center}' +
    '#clienteModal .m247c-code{font-size:1.6rem;font-weight:800;letter-spacing:1px;text-align:center;background:#ecfdf5;color:#065f46;border:2px dashed #10b981;border-radius:16px;padding:14px;margin:12px 0}' +
    '.m247c-hp{position:absolute!important;left:-9999px!important;width:1px;height:1px;opacity:0}';

  function leer() { try { var c = JSON.parse(localStorage.getItem(KEY) || 'null'); return c && /^M247-[A-Z0-9]{6}$/.test(c.codigo) ? c : null; } catch (e) { return null; } }
  function guardar(c) { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {} }
  function oculto() { try { return Number(localStorage.getItem(HIDE) || 0) > Date.now(); } catch (e) { return false; } }
  function el(tag, attrs, html) { var e = document.createElement(tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[c]; }); }
  function limpiaPat(v) { return String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  var PAT = /^[A-Z]{2,4}[0-9]{2,4}$/;
  var PRIV = '<p class="m247c-priv">Tus datos no se publican: solo los ve Mecánico247 para darte tu descuento y enviarte promociones.</p>';

  var bar, modal;

  function pintarBarra() {
    var c = leer();
    if (!bar) {
      bar = el('div', { 'class': 'm247c-bar', role: 'region', 'aria-label': 'Registro gratis' });
      var nav = document.querySelector('.navbar');
      (nav && nav.parentNode ? nav.parentNode : document.body).insertBefore(bar, nav ? nav.nextSibling : document.body.firstChild);
    }
    if (c) {
      bar.innerHTML = '<span class="m247c-t">Tu código de 5%: <b>' + esc(c.codigo) + '</b></span>' +
        '<button type="button" class="m247c-go" data-m247c="abrir">Ver</button><button type="button" class="m247c-x" data-m247c="ocultar" aria-label="Ocultar">&times;</button>';
    } else {
      bar.innerHTML = '<span class="m247c-t">🎁 <b>Regístrate gratis</b> y recibe las promociones</span>' +
        '<button type="button" class="m247c-go" data-m247c="abrir">Registrarme</button><button type="button" class="m247c-x" data-m247c="ocultar" aria-label="Ocultar">&times;</button>';
    }
    document.body.classList.add('m247c-on');
  }

  function cerrarBarra() {
    try { localStorage.setItem(HIDE, String(Date.now() + 3 * 864e5)); } catch (e) {}
    if (bar) bar.remove(); bar = null;
    document.body.classList.remove('m247c-on');
  }

  function crearModal() {
    if (modal) return modal;
    modal = el('div', { id: 'clienteModal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'm247cTitulo' });
    modal.innerHTML = '<div class="m247c-box"><button type="button" class="m247c-close" data-m247c="cerrar" aria-label="Cerrar">&times;</button><div class="m247c-body"></div></div>';
    modal.addEventListener('click', function (e) { if (e.target === modal) cerrarModal(); });
    document.body.appendChild(modal);
    return modal;
  }
  function cuerpo(html) { crearModal().querySelector('.m247c-body').innerHTML = html; modal.style.display = 'flex'; return modal.querySelector('.m247c-body'); }
  function cerrarModal() { if (modal) modal.style.display = 'none'; }
  function foco(sel) { setTimeout(function () { var i = modal.querySelector(sel); if (i) i.focus(); }, 50); }
  function errorEn(b, t) { var e = b.querySelector('.m247c-err'); if (e) { e.textContent = t; e.classList.remove('hidden'); } }

  function api(ruta, datos) {
    return fetch('/api/clientes' + ruta, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) throw new Error(d.error || 'No se pudo. Inténtalo otra vez.'); return d; }); }, function () { throw new Error('Sin conexión. Inténtalo otra vez.'); });
  }
  function ocupado(btn, si, texto) { btn.disabled = si; btn.textContent = si ? 'Un momento…' : texto; }
  function deRespuesta(d) { return { codigo: d.codigo, nombre: d.nombre || '', apellido: d.apellido || '', marca: d.marca || '', modelo: d.modelo || '', patente: d.patente || '' }; }

  // Mensaje de WhatsApp armado con los datos del cliente y su código.
  function conCodigo(href, c) {
    var m = /^(https:\/\/wa\.me\/[0-9]*)(?:\?text=([^&#]*))?/.exec(href);
    if (!m) return href;
    var txt = m[2] ? decodeURIComponent(m[2].replace(/\+/g, ' ')) : '';
    if (txt.indexOf(c.codigo) !== -1) return href;
    var quien = [c.nombre, c.apellido].filter(Boolean).join(' ');
    var auto = [c.marca, c.modelo].filter(Boolean).join(' ');
    var saludo = 'Hola' + (quien ? ', mi nombre es ' + quien : '') + (auto ? (quien ? ' y mi vehículo es un ' : ', mi vehículo es un ') + auto : '') + '.';
    var resto = txt.replace(/^hola[,!.\s]*/i, '');
    if (resto) resto = resto.charAt(0).toUpperCase() + resto.slice(1);
    else resto = 'Estoy interesado en sus servicios.';
    return m[1] + '?text=' + encodeURIComponent(saludo + '\n' + resto + '\n\nTe escribo desde la aplicación Mecánico247.com, no olvides mi 5% de descuento. Mi código: ' + c.codigo);
  }

  // ─── La ventana, paso a paso ────────────────────────────────
  // href: el WhatsApp del taller (o null si se abrió desde la franja de arriba)
  function paso1(href) {
    var b = cuerpo(
      '<span class="m247c-paso">' + (href ? 'PASO 1 DE 2' : 'REGISTRO GRATIS') + '</span>' +
      '<h2 id="m247cTitulo">' + (href ? '¿Quieres 5% de descuento en este trabajo?' : 'Regístrate gratis') + '</h2>' +
      '<p>' + (href ? 'Escribe la patente de tu auto. Si ya estás registrado, armamos tu mensaje con tus datos; si no, te registras en un minuto.' : 'Recibe las promociones y un <strong>5% de descuento</strong> en los trabajos que pidas a los talleres desde Mecánico247.') + '</p>' +
      '<form novalidate><label for="m247cPat">Patente de tu auto</label>' +
      '<input type="text" id="m247cPat" class="m247c-pat" name="patente" maxlength="8" autocomplete="off" autocapitalize="characters" placeholder="ABCD12">' +
      '<div class="m247c-err hidden" role="alert"></div>' +
      '<button type="submit" class="m247c-btn m247c-send">Continuar</button></form>' +
      (href ? '<div class="m247c-o">o si prefieres</div><button type="button" class="m247c-btn m247c-normal">Enviar mensaje normal, sin descuento</button>' : '') +
      PRIV);
    var f = b.querySelector('form'), btn = f.querySelector('.m247c-send');
    if (href) b.querySelector('.m247c-normal').addEventListener('click', function () {
      try { sessionStorage.setItem('m247_normal', '1'); } catch (e) {}
      cerrarModal();
      var w = window.open(href, '_blank', 'noopener'); if (!w) location.href = href;
    });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var pat = limpiaPat(f.patente.value);
      if (!PAT.test(pat)) { errorEn(b, 'Escribe la patente de tu auto, por ejemplo ABCD12.'); return; }
      var c = leer();
      if (c && c.patente === pat) { listo(href, c, true); return; }
      ocupado(btn, true);
      api('/consultar', { patente: pat }).then(function (d) {
        if (d.registrado) paso2Confirmar(href, pat); else paso2Registro(href, pat);
      }).catch(function (e2) { ocupado(btn, false, 'Continuar'); errorEn(b, e2.message); });
    });
    foco('#m247cPat');
  }

  // La patente ya está registrada, pero no en este teléfono: confirma con su celular.
  function paso2Confirmar(href, pat) {
    var b = cuerpo(
      '<span class="m247c-paso">' + (href ? 'PASO 2 DE 2' : 'YA ESTÁS REGISTRADO') + '</span>' +
      '<h2 id="m247cTitulo">¡Tu patente ' + esc(pat) + ' ya está registrada!</h2>' +
      '<p>Para confirmar que eres tú, escribe el celular con el que te registraste.</p>' +
      '<form novalidate><label for="m247cTel">Tu celular</label>' +
      '<input type="tel" id="m247cTel" name="telefono" maxlength="16" autocomplete="tel" inputmode="tel" placeholder="9 1234 5678">' +
      '<div class="m247c-err hidden" role="alert"></div>' +
      '<button type="submit" class="m247c-btn ' + (href ? 'm247c-wa">Enviar mensaje con mi 5%' : 'm247c-send">Ver mi código') + '</button></form>' +
      '<button type="button" class="m247c-link">Cambiar la patente</button>');
    var f = b.querySelector('form'), btn = f.querySelector('.m247c-btn'), txt = btn.textContent;
    b.querySelector('.m247c-link').addEventListener('click', function () { paso1(href); });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      ocupado(btn, true);
      api('/verificar', { patente: pat, telefono: f.telefono.value }).then(function (d) {
        var c = deRespuesta(d); guardar(c); if (bar || !oculto()) pintarBarra();
        listo(href, c, true);
      }).catch(function (e2) { ocupado(btn, false, txt); errorEn(b, e2.message); });
    });
    foco('#m247cTel');
  }

  // Patente nueva: se registra.
  function paso2Registro(href, pat) {
    var b = cuerpo(
      '<span class="m247c-paso">' + (href ? 'PASO 2 DE 2' : 'REGISTRO GRATIS') + '</span>' +
      '<h2 id="m247cTitulo">Regístrate gratis</h2>' +
      '<p>Patente <strong>' + esc(pat) + '</strong>. Completa tus datos una sola vez' + (href ? ' y enviamos tu mensaje al taller.' : '.') + '</p>' +
      '<form novalidate>' +
      '<div class="m247c-row"><div><label for="m247cNom">Nombre</label><input type="text" id="m247cNom" name="nombre" maxlength="60" autocomplete="given-name"></div>' +
      '<div><label for="m247cApe">Apellido</label><input type="text" id="m247cApe" name="apellido" maxlength="60" autocomplete="family-name"></div></div>' +
      '<label for="m247cTel">Celular</label><input type="tel" id="m247cTel" name="telefono" maxlength="16" autocomplete="tel" inputmode="tel" placeholder="9 1234 5678">' +
      '<div class="m247c-row"><div><label for="m247cMar">Marca</label><input type="text" id="m247cMar" name="marca" maxlength="40" list="m247cMarcas" placeholder="Toyota" autocomplete="off"></div>' +
      '<div><label for="m247cMod">Modelo</label><input type="text" id="m247cMod" name="modelo" maxlength="40" placeholder="Corolla" autocomplete="off"></div></div>' +
      '<datalist id="m247cMarcas">' + MARCAS.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist>' +
      '<input type="text" class="m247c-hp" name="sitio_web" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<div class="m247c-err hidden" role="alert"></div>' +
      '<button type="submit" class="m247c-btn ' + (href ? 'm247c-wa">Registrarme y enviar mensaje' : 'm247c-send">Registrarme gratis') + '</button></form>' +
      '<button type="button" class="m247c-link">Cambiar la patente</button>' + PRIV);
    var f = b.querySelector('form'), btn = f.querySelector('.m247c-btn'), txt = btn.textContent;
    b.querySelector('.m247c-link').addEventListener('click', function () { paso1(href); });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!f.marca.value.trim() || !f.modelo.value.trim()) { errorEn(b, 'Escribe la marca y el modelo de tu vehículo.'); return; }
      ocupado(btn, true);
      api('', {
        patente: pat, nombre: f.nombre.value, apellido: f.apellido.value, telefono: f.telefono.value,
        marca: f.marca.value, modelo: f.modelo.value, pide_vehiculo: true, acepta_promos: true, sitio_web: f.sitio_web.value,
      }).then(function (d) {
        if (!d.codigo) throw new Error('No se pudo registrar. Inténtalo otra vez.');
        var c = deRespuesta(d); guardar(c); if (bar || !oculto()) pintarBarra();
        listo(href, c, !!d.ya_registrado);
      }).catch(function (e2) { ocupado(btn, false, txt); errorEn(b, e2.message); });
    });
    foco('#m247cNom');
  }

  // Final: con taller, abre WhatsApp con el mensaje armado; sin taller, muestra el código.
  function listo(href, c, ya) {
    if (href) {
      anotar('whatsapp');
      cerrarModal();
      location.href = conCodigo(href, c);
      return;
    }
    vistaCodigo(c, ya);
  }

  function vistaCodigo(c, ya) {
    cuerpo(
      '<h2 id="m247cTitulo">' + (ya ? '¡Hola de nuevo' : '¡Listo') + (c.nombre ? ', ' + esc(c.nombre) : '') + '!</h2>' +
      '<p>Este es tu código de <strong>5% de descuento</strong> en los trabajos que pidas a los talleres de Mecánico247:</p>' +
      '<div class="m247c-code">' + esc(c.codigo) + '</div>' +
      '<p>Cuando escribas a un taller por WhatsApp desde aquí, tu mensaje sale armado con tus datos y tu código. Si llamas, díselo al taller.</p>' +
      '<button type="button" class="m247c-btn m247c-send" data-m247c="cerrar">Entendido</button>');
  }

  function abrirModal() { var c = leer(); if (c) vistaCodigo(c, false); else paso1(null); }

  // Slug del taller en la página actual (fichas viven en /slug)
  function slugActual() { var p = location.pathname.replace(/^\/+|\/+$/g, ''); return /^[a-z0-9-]+$/.test(p) ? p : ''; }
  function anotar(via) {
    var c = leer(); if (!c) return;
    var datos = JSON.stringify({ codigo: c.codigo, slug: slugActual(), via: via });
    try { if (navigator.sendBeacon && navigator.sendBeacon('/api/clientes/contacto', new Blob([datos], { type: 'text/plain' }))) return; } catch (e) {}
    try { fetch('/api/clientes/contacto', { method: 'POST', body: datos, keepalive: true }); } catch (e) {}
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-m247c]');
    if (b) {
      var a = b.getAttribute('data-m247c');
      if (a === 'abrir') abrirModal(); else if (a === 'cerrar') cerrarModal(); else if (a === 'ocultar') cerrarBarra();
      return;
    }
    var link = e.target.closest && e.target.closest('a[href]');
    if (!link) return;
    var href = link.getAttribute('href'), c = leer();
    if (/^https:\/\/wa\.me\//.test(href)) {
      if (c) {
        try { link.setAttribute('href', conCodigo(href, c)); } catch (e2) {}
        anotar('whatsapp');
        return;
      }
      var normal = false; try { normal = sessionStorage.getItem('m247_normal') === '1'; } catch (e3) {}
      if (normal) return;
      e.preventDefault(); e.stopPropagation();
      paso1(href);
    } else if (c && /^tel:/.test(href)) {
      anotar('llamada');
    }
  }, true);

  function iniciar() {
    var s = el('style', {}); s.textContent = css; document.head.appendChild(s);
    if (!oculto()) pintarBarra();
    if (/[?&]registro=1\b/.test(location.search)) abrirModal();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
