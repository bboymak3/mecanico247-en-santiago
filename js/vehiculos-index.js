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

    var car = document.querySelector('[data-veh-carousel]');
    var carCards = car ? Array.prototype.slice.call(car.querySelectorAll('.veh-card')) : [];
    if (car) {
      var wrap = car.parentNode;
      [['left', -1], ['right', 1]].forEach(function (d) {
        var btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'mini-arrow mini-arrow-' + d[0];
        btn.setAttribute('aria-label', d[1] < 0 ? 'Anterior' : 'Siguiente');
        btn.innerHTML = '<i class="fas fa-chevron-' + d[0] + '"></i>';
        btn.addEventListener('click', function () { car.scrollBy({ left: d[1] * 260, behavior: 'smooth' }); });
        wrap.appendChild(btn);
      });
    }
    function apply() {
      var visible = 0;
      var ct = document.querySelector('[data-car-titulo]');
      if (ct) ct.textContent = marca ? 'Fichas de modelos ' + marca : 'Fichas de modelos';
      carCards.forEach(function (c) {
        var ok = !marca || (c.getAttribute('data-marca') || '').toLowerCase() === marca.toLowerCase();
        c.style.display = ok ? '' : 'none';
      });
      if (car) car.scrollLeft = 0;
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
