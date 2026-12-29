// clientes.js — "Regístrate gratis y recibe las promociones"
//  - Franja arriba (debajo del menú) que abre la ventana de registro.
//  - Registro con patente, nombre, apellido y celular. Devuelve un código de 5%.
//  - Con el código guardado en este teléfono, los botones de WhatsApp de los talleres
//    llevan el código en el mensaje, y se anota qué taller fue contactado.
(function () {
  'use strict';
  var KEY = 'm247_cliente', HIDE = 'm247_cliente_oculto';
  var css = '' +
    '.m247c-bar{position:fixed;left:0;right:0;top:var(--nav-height,64px);z-index:999;background:#111827;color:#fff;display:flex;align-items:center;gap:8px;padding:0 calc(10px + env(safe-area-inset-right,0px)) 0 calc(12px + env(safe-area-inset-left,0px));height:50px;font-size:.88rem;line-height:1.2;box-shadow:0 2px 6px rgba(0,0,0,.25)}' +
    '.m247c-bar .m247c-t{flex:1;min-width:0;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}' +
    '.m247c-bar b{color:#34d399}' +
    '.m247c-bar button{border:0;border-radius:8px;font-weight:700;font-size:.85rem;padding:8px 12px;min-height:36px}' +
    '.m247c-go{background:#dc2626;color:#fff;white-space:nowrap}' +
    '.m247c-x{background:transparent;color:#9ca3af;font-size:1.1rem!important;padding:6px 8px!important}' +
    'body.m247c-on{padding-top:50px}' +
    '#clienteModal{position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:2100;display:none;align-items:flex-start;justify-content:center;padding:calc(20px + env(safe-area-inset-top,0px)) 14px 20px;overflow-y:auto}' +
    '#clienteModal .m247c-box{background:#fff;border-radius:14px;padding:20px;max-width:420px;width:100%;color:#111827;position:relative}' +
    '#clienteModal h2{font-size:1.25rem;margin:0 30px 6px 0}' +
    '#clienteModal p{color:#4b5563;font-size:.92rem;margin:0 0 12px}' +
    '#clienteModal label{display:block;font-weight:600;font-size:.88rem;margin:10px 0 4px}' +
    '#clienteModal input[type=text],#clienteModal input[type=tel]{width:100%;box-sizing:border-box;font-size:16px;padding:11px 12px;border:1px solid #d1d5db;border-radius:9px}' +
    '#clienteModal .m247c-row{display:flex;gap:10px}#clienteModal .m247c-row>div{flex:1;min-width:0}' +
    '#clienteModal .m247c-chk{display:flex;gap:10px;align-items:flex-start;font-weight:400;margin-top:14px}' +
    '#clienteModal .m247c-chk input{width:20px;height:20px;margin-top:1px;flex:none}' +
    '#clienteModal .m247c-send{width:100%;margin-top:16px;background:#dc2626;color:#fff;border:0;border-radius:10px;padding:13px;font-size:1rem;font-weight:700}' +
    '#clienteModal .m247c-send[disabled]{opacity:.6}' +
    '#clienteModal .m247c-normal{width:100%;margin:4px 0 14px;background:#fff;color:#111827;border:2px solid #d1d5db;border-radius:10px;padding:12px;font-size:1rem;font-weight:700}' +
    '#clienteModal .m247c-close{position:absolute;top:10px;right:10px;border:0;background:#f3f4f6;border-radius:50%;width:36px;height:36px;font-size:1.1rem}' +
    '#clienteModal .m247c-err{background:#fef2f2;color:#991b1b;border-radius:8px;padding:9px 11px;font-size:.88rem;margin-top:12px}' +
    '#clienteModal .m247c-priv{font-size:.78rem;color:#6b7280;margin:12px 0 0}' +
    '#clienteModal .m247c-code{font-size:1.6rem;font-weight:800;letter-spacing:1px;text-align:center;background:#ecfdf5;color:#065f46;border:2px dashed #10b981;border-radius:12px;padding:14px;margin:12px 0}' +
    '.m247c-hp{position:absolute!important;left:-9999px!important;width:1px;height:1px;opacity:0}';

  function leer() { try { var c = JSON.parse(localStorage.getItem(KEY) || 'null'); return c && /^M247-[A-Z0-9]{6}$/.test(c.codigo) ? c : null; } catch (e) { return null; } }
  function guardar(c) { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {} }
  function oculto() { try { return Number(localStorage.getItem(HIDE) || 0) > Date.now(); } catch (e) { return false; } }
  function el(tag, attrs, html) { var e = document.createElement(tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[c]; }); }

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

  function vistaCodigo(c, ya) {
    modal.querySelector('.m247c-body').innerHTML =
      '<h2 id="m247cTitulo">' + (ya ? '¡Hola de nuevo' : '¡Listo') + (c.nombre ? ', ' + esc(c.nombre) : '') + '!</h2>' +
      '<p>Este es tu código de <strong>5% de descuento</strong> en los trabajos que pidas a los talleres de Mecánico247:</p>' +
      '<div class="m247c-code">' + esc(c.codigo) + '</div>' +
      '<p>Cuando escribas a un taller por WhatsApp desde aquí, el código va solo en el mensaje. Si llamas, díselo al taller.</p>' +
      '<button type="button" class="m247c-send" data-m247c="cerrar">Entendido</button>';
  }

  function vistaFormulario() {
    modal.querySelector('.m247c-body').innerHTML =
      '<h2 id="m247cTitulo">Regístrate gratis</h2>' +
      '<p>Recibe las promociones y un <strong>5% de descuento</strong> en los trabajos que pidas a los talleres desde Mecánico247.</p>' +
      '<form novalidate>' +
      '<label for="m247cPat">Patente de tu auto</label><input type="text" id="m247cPat" name="patente" maxlength="8" autocomplete="off" autocapitalize="characters" placeholder="ABCD12" required>' +
      '<div class="m247c-row"><div><label for="m247cNom">Nombre</label><input type="text" id="m247cNom" name="nombre" maxlength="60" autocomplete="given-name" required></div>' +
      '<div><label for="m247cApe">Apellido</label><input type="text" id="m247cApe" name="apellido" maxlength="60" autocomplete="family-name" required></div></div>' +
      '<label for="m247cTel">Celular</label><input type="tel" id="m247cTel" name="telefono" maxlength="16" autocomplete="tel" inputmode="tel" placeholder="9 1234 5678" required>' +
      '<input type="text" class="m247c-hp" name="sitio_web" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<div class="m247c-err hidden" role="alert"></div>' +
      '<button type="submit" class="m247c-send">Registrarme gratis</button>' +
      '<p class="m247c-priv">Tus datos no se publican: solo los ve Mecánico247 para darte tu descuento y enviarte promociones.</p>' +
      '</form>';
    var f = modal.querySelector('form');
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      registrar(f, 'Registrarme gratis', function (c, ya) { vistaCodigo(c, ya); });
    });
  }

  // Envía el formulario de registro. Al terminar guarda el código en este teléfono y llama a listo(c, ya).
  function registrar(f, textoBoton, listo) {
    var btn = f.querySelector('.m247c-send'), err = f.querySelector('.m247c-err');
    err.classList.add('hidden');
    btn.disabled = true; btn.textContent = 'Enviando…';
    fetch('/api/clientes', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        patente: f.patente.value, nombre: f.nombre.value, apellido: f.apellido.value,
        telefono: f.telefono.value, acepta_promos: true, sitio_web: f.sitio_web.value,
      }),
    }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (x) {
        if (!x.ok || !x.d.codigo) throw new Error((x.d && x.d.error) || 'No se pudo registrar. Inténtalo otra vez.');
        var c = { codigo: x.d.codigo, nombre: x.d.nombre || '' };
        guardar(c); if (bar || !oculto()) pintarBarra();
        listo(c, x.d.ya_registrado);
      })
      .catch(function (e2) { err.textContent = e2.message || 'Sin conexión. Inténtalo otra vez.'; err.classList.remove('hidden'); btn.disabled = false; btn.textContent = textoBoton; });
  }

  // Mensaje de WhatsApp con la línea del descuento y el código (si no la tiene ya)
  function conCodigo(href, codigo) {
    var m = /^(https:\/\/wa\.me\/[0-9]*)(?:\?text=([^&#]*))?/.exec(href);
    if (!m) return href;
    var txt = m[2] ? decodeURIComponent(m[2].replace(/\+/g, ' ')) : '';
    if (txt.indexOf(codigo) !== -1) return href;
    return m[1] + '?text=' + encodeURIComponent((txt ? txt + '\n\n' : '') + 'Vengo desde la aplicación Mecánico247.com y vengo a reclamar mi 5% de descuento. Mi código: ' + codigo);
  }

  // Ventana que sale al tocar WhatsApp sin estar registrado: mensaje normal o registrarse para el 5%.
  var PAT = /^[A-Z]{2,4}[0-9]{2,4}$/;
  function vistaContacto(href) {
    crearModal();
    modal.querySelector('.m247c-body').innerHTML =
      '<h2 id="m247cTitulo">¿Quieres 5% de descuento?</h2>' +
      '<p>Puedes enviar tu mensaje normal, o registrarte gratis y tener <strong>5% de descuento</strong> en el trabajo que pidas.</p>' +
      '<button type="button" class="m247c-normal">Enviar mensaje normal</button>' +
      '<form novalidate>' +
      '<label for="m247cPat">Para el 5%, escribe la patente de tu auto</label><input type="text" id="m247cPat" name="patente" maxlength="8" autocomplete="off" autocapitalize="characters" placeholder="ABCD12" required>' +
      '<div class="m247c-mas hidden">' +
      '<div class="m247c-row"><div><label for="m247cNom">Nombre</label><input type="text" id="m247cNom" name="nombre" maxlength="60" autocomplete="given-name" required></div>' +
      '<div><label for="m247cApe">Apellido</label><input type="text" id="m247cApe" name="apellido" maxlength="60" autocomplete="family-name" required></div></div>' +
      '<label for="m247cTel">Celular</label><input type="tel" id="m247cTel" name="telefono" maxlength="16" autocomplete="tel" inputmode="tel" placeholder="9 1234 5678" required>' +
      '<input type="text" class="m247c-hp" name="sitio_web" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<div class="m247c-err hidden" role="alert"></div>' +
      '<button type="submit" class="m247c-send">Enviar mensaje</button>' +
      '<p class="m247c-priv">Tus datos no se publican: solo los ve Mecánico247 para darte tu descuento y enviarte promociones.</p>' +
      '</div></form>';
    var f = modal.querySelector('form'), mas = f.querySelector('.m247c-mas');
    f.patente.addEventListener('input', function () {
      var ok = PAT.test(f.patente.value.toUpperCase().replace(/[^A-Z0-9]/g, ''));
      if (ok && mas.classList.contains('hidden')) { mas.classList.remove('hidden'); }
    });
    modal.querySelector('.m247c-normal').addEventListener('click', function () {
      try { sessionStorage.setItem('m247_normal', '1'); } catch (e) {}
      cerrarModal();
      var w = window.open(href, '_blank', 'noopener'); if (!w) location.href = href;
    });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (mas.classList.contains('hidden')) { mas.classList.remove('hidden'); return; }
      registrar(f, 'Enviar mensaje', function (c) {
        anotar('whatsapp');
        cerrarModal();
        location.href = conCodigo(href, c.codigo);
      });
    });
    modal.style.display = 'flex';
    setTimeout(function () { f.patente.focus(); }, 50);
  }

  function abrirModal() {
    crearModal();
    var c = leer();
    if (c) vistaCodigo(c, false); else vistaFormulario();
    modal.style.display = 'flex';
    var p = modal.querySelector('#m247cPat'); if (p) setTimeout(function () { p.focus(); }, 50);
  }
  function cerrarModal() { if (modal) modal.style.display = 'none'; }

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
        try { link.setAttribute('href', conCodigo(href, c.codigo)); } catch (e2) {}
        anotar('whatsapp');
        return;
      }
      var normal = false; try { normal = sessionStorage.getItem('m247_normal') === '1'; } catch (e3) {}
      if (normal) return;
      e.preventDefault(); e.stopPropagation();
      vistaContacto(href);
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
