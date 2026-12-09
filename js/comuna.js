/* MECÁNICO247 — Listado de talleres por comuna */
(function () {
  function setCount(n, ok) {
    var el = document.querySelector('[data-comuna-count]');
    if (!el) return;
    if (!ok) { el.textContent = 'Talleres registrados en el directorio'; return; }
    if (n === 0) el.innerHTML = '<strong>Sin talleres registrados todavía</strong> en esta comuna';
    else if (n === 1) el.innerHTML = '<strong>1 taller registrado</strong> en esta comuna';
    else el.innerHTML = '<strong>' + n + ' talleres registrados</strong> en esta comuna';
  }

  async function init() {
    var grid = document.querySelector('[data-comuna-negocios]');
    if (!grid) return;
    var comuna = grid.getAttribute('data-comuna');
    if (!comuna) return;

    try {
      var data = await apiFetch('/api/businesses?comuna=' + encodeURIComponent(comuna) + '&limit=100');
      var list = data.businesses || [];
      setCount(list.length, true);
      window.renderBusinessCards(
        grid,
        list,
        'Aún no hay talleres registrados en ' + comuna,
        'Puedes revisar las comunas cercanas o registrar tu taller sin costo para que aparezca aquí.'
      );
      var empty = grid.querySelector('.empty-state');
      if (empty && list.length === 0) {
        var extra = document.createElement('div');
        extra.className = 'page-actions';
        extra.style.justifyContent = 'center';
        extra.innerHTML = '<a class="btn-primary" href="/login"><i class="fas fa-plus"></i> Registrar mi taller</a>' +
          '<a class="btn-outline" href="/comunas"><i class="fas fa-map"></i> Ver otras comunas</a>';
        empty.appendChild(extra);
      }
    } catch (e) {
      setCount(0, false);
      grid.innerHTML = '<div class="empty-state"><i class="fas fa-exclamation-triangle"></i>' +
        '<h3>No pudimos cargar los talleres</h3><p>Revisa tu conexión e inténtalo de nuevo.</p></div>';
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
