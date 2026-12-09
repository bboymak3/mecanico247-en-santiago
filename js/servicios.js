/* MECÁNICO247 — Servicios
   1) Índice /servicios/: filtro por categoría y búsqueda.
   2) Landing de servicio: carrusel de fichas pequeñas de los negocios que lo ofrecen. */
(function () {
  'use strict';
  function norm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[c]; }); }

  // ---------- Índice ----------
  function initIndex() {
    var groups = [].slice.call(document.querySelectorAll('[data-srv-group]'));
    if (!groups.length) return;
    var filter = document.querySelector('[data-srv-filter]');
    var input = document.querySelector('[data-srv-search]');
    var empty = document.querySelector('[data-srv-empty]');
    var grupo = '', q = '';
    function apply() {
      var total = 0;
      groups.forEach(function (g) {
        var okG = !grupo || g.getAttribute('data-srv-group') === grupo;
        var visible = 0;
        [].forEach.call(g.querySelectorAll('.srv-card'), function (c) {
          var show = okG && (!q || norm(c.textContent).indexOf(q) !== -1);
          c.style.display = show ? '' : 'none';
          if (show) visible++;
        });
        g.style.display = visible ? '' : 'none';
        total += visible;
      });
      if (empty) empty.style.display = total ? 'none' : '';
    }
    if (filter) filter.addEventListener('click', function (ev) {
      var b = ev.target.closest('button'); if (!b) return;
      grupo = b.getAttribute('data-grupo') || '';
      [].forEach.call(filter.querySelectorAll('button'), function (x) { x.classList.toggle('on', x === b); });
      apply();
    });
    if (input) input.addEventListener('input', function () { q = norm(input.value); apply(); });
  }

  // ---------- Carrusel de negocios ----------
  function waLink(b) {
    var d = String(b.whatsapp || b.phone || '').replace(/[^0-9]/g, '');
    if (!d) return '';
    if (d.indexOf('56') !== 0) d = '56' + d;
    return 'https://wa.me/' + d + '?text=' + encodeURIComponent('Hola, vi ' + (b.name || 'su negocio') + ' en Mecánico247 En Santiago y necesito información.');
  }
  function miniCard(b) {
    var url = '/' + encodeURIComponent(b.slug);
    var logo = b.logo
      ? '<img src="/api/serve?key=' + encodeURIComponent(b.logo) + '" alt="' + esc(b.name) + '" loading="lazy" width="64" height="64">'
      : '<i class="fas fa-wrench"></i>';
    var wa = b.featured ? waLink(b) : '';
    return '<article class="mini-card' + (b.featured ? ' is-featured' : '') + '">' +
      (b.featured ? '<span class="mini-badge"><i class="fas fa-star"></i> Destacado</span>' : '') +
      '<a class="mini-logo" href="' + url + '" aria-label="' + esc(b.name) + '">' + logo + '</a>' +
      '<div class="mini-body">' +
        '<span class="mini-cat">' + esc(b.categoria_nombre || 'Taller') + '</span>' +
        '<a class="mini-title" href="' + url + '">' + esc(b.name) + '</a>' +
        (b.comuna ? '<span class="mini-meta"><i class="fas fa-map-marker-alt"></i> ' + esc(b.comuna) + '</span>' : '') +
        '<div class="mini-actions">' +
          '<a class="btn-secondary mini-btn" href="' + url + '"><i class="fas fa-eye"></i> Ver ficha</a>' +
          (wa ? '<a class="btn-whatsapp mini-wa" href="' + wa + '" target="_blank" rel="noopener" aria-label="WhatsApp ' + esc(b.name) + '"><i class="fab fa-whatsapp"></i></a>' : '') +
        '</div>' +
      '</div></article>';
  }
  function addArrows(box) {
    var wrap = box.parentNode;
    if (wrap.querySelector('.mini-arrow')) return;
    ['left', 'right'].forEach(function (dir) {
      var btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'mini-arrow mini-arrow-' + dir;
      btn.setAttribute('aria-label', dir === 'left' ? 'Anterior' : 'Siguiente');
      btn.innerHTML = '<i class="fas fa-chevron-' + dir + '"></i>';
      btn.addEventListener('click', function () { box.scrollBy({ left: (dir === 'left' ? -1 : 1) * 260, behavior: 'smooth' }); });
      wrap.appendChild(btn);
    });
  }
  function initCarousels() {
    var boxes = [].slice.call(document.querySelectorAll('[data-negocios]'));
    if (!boxes.length) return;
    fetch('/api/businesses?limit=100').then(function (r) { return r.json(); }).then(function (data) {
      var all = data.businesses || [];
      boxes.forEach(function (box) {
        var slugs = (box.getAttribute('data-negocios') || '').split(',').filter(Boolean);
        var list = all.filter(function (b) { return slugs.indexOf(b.slug) !== -1; });   // orden = sort_order del directorio
        if (!list.length) return;                                                       // se mantiene el fallback estático
        box.innerHTML = list.map(miniCard).join('');
        box.parentNode.classList.add('mini-wrap');
        if (list.length > 1) addArrows(box);
      });
    }).catch(function () { /* fallback estático */ });
  }

  function init() { initIndex(); initCarousels(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
