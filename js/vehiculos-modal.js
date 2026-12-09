/* MECÁNICO247 — Modal de vehículos
   Abre/cierra con botón, X, fondo y Escape. Filtra por marca. */
(function () {
  var lastFocus = null;

  function modal() {
    return document.getElementById('modal-vehiculos');
  }

  function abrir() {
    var m = modal();
    if (!m) return;
    lastFocus = document.activeElement;
    m.classList.add('open');
    m.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    var first = m.querySelector('.veh-modal-x');
    if (first) first.focus();
  }

  function cerrar() {
    var m = modal();
    if (!m) return;
    m.classList.remove('open');
    m.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function filtrar(marca) {
    var m = modal();
    if (!m) return;
    m.querySelectorAll('.veh-filter button').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-marca') === marca);
    });
    m.querySelectorAll('.veh-grid .veh-card').forEach(function (card) {
      var ok = !marca || card.getAttribute('data-marca') === marca;
      card.style.display = ok ? '' : 'none';
    });
  }

  document.addEventListener('click', function (e) {
    var opener = e.target.closest('[data-abrir-vehiculos]');
    if (opener) {
      e.preventDefault();
      abrir();
      return;
    }
    var closer = e.target.closest('[data-cerrar-vehiculos]');
    if (closer) {
      e.preventDefault();
      cerrar();
      return;
    }
    if (e.target.classList && e.target.classList.contains('veh-modal')) {
      cerrar();
      return;
    }
    var filterBtn = e.target.closest('.veh-filter button');
    if (filterBtn && modal() && modal().contains(filterBtn)) {
      filtrar(filterBtn.getAttribute('data-marca') || '');
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && modal() && modal().classList.contains('open')) cerrar();
  });

  window.M247Vehiculos = { abrir: abrir, cerrar: cerrar };
})();
