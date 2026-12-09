/* MECÁNICO247 — Mapa interactivo de las 52 comunas
   Requiere Leaflet y /js/comunas-data.js (window.M247_COMUNAS). */
(function () {
  var COLORS = { on: '#16a34a', off: '#9ca3af', you: '#dc2626' };

  function norm(s) {
    return String(s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  function initMap(el) {
    var actual = el.getAttribute('data-actual') || '';
    var comunas = window.M247_COMUNAS || [];
    if (!comunas.length || typeof L === 'undefined') {
      el.innerHTML = '<div style="padding:24px;color:#6b7280">No se pudo cargar el mapa. Revisa tu conexión.</div>';
      return;
    }

    var center = [-33.45, -70.66];
    var zoom = 10;
    var current = comunas.filter(function (c) { return c.slug === actual; })[0];
    if (current) { center = [current.lat, current.lon]; zoom = 12; }

    var map = L.map(el, { scrollWheelZoom: false, zoomControl: true }).setView(center, zoom);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
    }).addTo(map);

    var counts = {};
    var layer = L.layerGroup().addTo(map);

    function draw() {
      layer.clearLayers();
      comunas.forEach(function (c) {
        var n = counts[norm(c.name)];
        var isYou = c.slug === actual;
        var color = isYou ? COLORS.you : (n > 0 ? COLORS.on : COLORS.off);
        var marker = L.circleMarker([c.lat, c.lon], {
          radius: isYou ? 9 : 6,
          color: '#ffffff',
          weight: 2,
          fillColor: color,
          fillOpacity: 0.95
        });
        var countTxt = (typeof n === 'number')
          ? (n === 0 ? 'Sin talleres registrados todavía' : n + (n === 1 ? ' taller registrado' : ' talleres registrados'))
          : 'Consulta los talleres disponibles';
        marker.bindPopup(
          '<strong>' + c.name + '</strong>' + countTxt + '<br>' +
          '<a href="/comunas/' + c.slug + '">Ver talleres en ' + c.name + '</a>'
        );
        marker.addTo(layer);
      });
      if (current) {
        L.marker([current.lat, current.lon], { title: current.name }).addTo(map)
          .bindTooltip(current.name, { permanent: false });
      }
    }

    draw();

    fetch('/api/comunas')
      .then(function (r) { return r.json(); })
      .then(function (d) {
        (d.comunas || []).forEach(function (c) {
          counts[norm(c.comuna)] = Number(c.count) || 0;
        });
        draw();
        var legend = el.parentNode.querySelector('.map-legend');
        if (legend) legend.setAttribute('data-live', '1');
      })
      .catch(function () { /* el mapa queda con marcadores neutros */ });

    setTimeout(function () { map.invalidateSize(); }, 300);
  }

  function init() {
    document.querySelectorAll('[data-mapa-comunas]').forEach(initMap);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
