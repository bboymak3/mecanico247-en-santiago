/* MECÁNICO247 — Filtro del índice de vehículos
   Filtra por marca (chips) y por texto, sin recargar la página. */
(function () {
  function norm(s) {
    return String(s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  function init() {
    var grid = document.querySelector('[data-veh-grid]');
    if (!grid) return;
    var cards = Array.prototype.slice.call(grid.querySelectorAll('.veh-card'));
    var filter = document.querySelector('[data-veh-filter]');
    var input = document.querySelector('[data-veh-search]');
    var empty = document.querySelector('[data-veh-empty]');
    var marca = '';
    var q = '';

    // Permite /vehiculos/?marca=Toyota
    var param = new URLSearchParams(window.location.search).get('marca') || '';
    if (param) {
      marca = param;
      if (filter) {
        filter.querySelectorAll('button').forEach(function (b) {
          b.classList.toggle('on', (b.getAttribute('data-marca') || '').toLowerCase() === param.toLowerCase());
        });
      }
    }

    function apply() {
      var visible = 0;
      var rt = document.querySelector('[data-rec-titulo]');
      if (rt) rt.textContent = marca ? 'Talleres recomendados para tu ' + marca : 'Talleres recomendados para tu vehículo';
      cards.forEach(function (card) {
        var okMarca = !marca || (card.getAttribute('data-marca') || '').toLowerCase() === marca.toLowerCase();
        var okQ = !q || norm(card.textContent).indexOf(q) !== -1;
        var show = okMarca && okQ;
        card.style.display = show ? '' : 'none';
        if (show) visible++;
      });
      if (empty) empty.style.display = visible ? 'none' : '';
    }

    if (filter) {
      filter.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-marca]');
        if (!b) return;
        filter.querySelectorAll('button').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        marca = b.getAttribute('data-marca') || '';
        apply();
      });
    }

    if (input) {
      input.addEventListener('input', function () {
        q = norm(input.value);
        apply();
      });
    }

    apply();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
