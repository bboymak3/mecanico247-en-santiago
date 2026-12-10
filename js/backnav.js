// Botón "atrás" del teléfono/navegador:
//  - Dentro de una ficha o panel: cerrar foto ampliada o ventana abierta = un paso atrás (no salir de la página).
//  - En el inicio (/): pide confirmación antes de salir de la aplicación.
(function () {
  var layers = [];            // ventanas abiertas que empujaron una entrada al historial
  var ignorePop = 0;

  function isOpen(el) { return el.isConnected && getComputedStyle(el).display !== 'none' && !el.hidden; }
  function isLayer(el) {
    return el && el.nodeType === 1 && (el.classList.contains('lightbox') || /Modal$/.test(el.id || ''));
  }
  function closeLayer(el) {
    if (el.classList.contains('lightbox')) el.remove(); else el.style.display = 'none';
  }
  function open(el) {
    if (layers.indexOf(el) !== -1) return;
    layers.push(el);
    history.pushState({ m247: 'layer' }, '');
  }
  function closed(el) {
    var i = layers.indexOf(el);
    if (i === -1) return;
    layers.splice(i, 1);
    ignorePop++;               // cerrada con su propio botón: se retira la entrada que empujó
    history.back();
  }
  function scan() {
    document.querySelectorAll('.lightbox, [id$="Modal"]').forEach(function (el) { if (isOpen(el)) open(el); });
    layers.slice().forEach(function (el) { if (!isOpen(el)) closed(el); });
  }
  new MutationObserver(scan).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'class', 'hidden'] });

  // ─── Confirmación de salida (solo inicio) ───
  var isHome = location.pathname === '/' || location.pathname === '/index.html';
  var guard = false, dlg = null;
  function showExit() {
    if (dlg) return;
    dlg = document.createElement('div');
    dlg.className = 'exit-dialog';
    dlg.setAttribute('role', 'alertdialog');
    dlg.innerHTML = '<div class="exit-box"><h3>¿Seguro que deseas salir de la aplicación?</h3>' +
      '<div class="exit-actions"><button type="button" class="exit-stay">No salir</button><button type="button" class="exit-go">Salir</button></div></div>';
    document.body.appendChild(dlg);
    dlg.querySelector('.exit-stay').addEventListener('click', function () { dlg.remove(); dlg = null; });
    dlg.querySelector('.exit-go').addEventListener('click', function () {
      guard = false; dlg.remove(); dlg = null;
      history.back();
      setTimeout(function () { try { window.close(); } catch (e) {} }, 300);
    });
  }
  if (isHome) {
    history.replaceState({ m247: 'home' }, '');
    history.pushState({ m247: 'guard' }, '');
    guard = true;
  }

  window.addEventListener('popstate', function () {
    if (ignorePop > 0) { ignorePop--; return; }
    if (layers.length) {                       // atrás con una ventana/foto abierta: cerrarla
      var el = layers.pop();
      closeLayer(el);
      return;
    }
    if (dlg) { dlg.remove(); dlg = null; }
    if (isHome && guard) {                     // atrás en el inicio: confirmar
      history.pushState({ m247: 'guard' }, '');
      showExit();
    }
  });
})();
