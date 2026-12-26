(function() {
'use strict';
/* search.js — Página de búsqueda de negocios */
const $ = (sel) => document.querySelector(sel);
function getQueryParam(name) { return new URLSearchParams(window.location.search).get(name); }
function escapeHtml(s) { if(!s) return ''; return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c])); }

function waLink(b) {
  const digits = String(b.whatsapp || b.phone || '').replace(/[^0-9]/g, '');
  if (!digits) return '';
  const num = digits.startsWith('56') ? digits : '56' + digits;
  const text = encodeURIComponent('Hola, vi ' + (b.name || 'su negocio') + ' en Mecánico247 En Santiago y necesito información.');
  return `https://wa.me/${num}?text=${text}`;
}
function featuredBadge(b) {
  return b.featured ? '<span class="business-card-featured"><i class="fas fa-star"></i> Destacado</span>' : '';
}
function waButton(b) {
  const link = b.featured ? waLink(b) : '';
  return link ? `<a href="${link}" target="_blank" rel="noopener" class="btn-whatsapp"><i class="fab fa-whatsapp"></i> WhatsApp</a>` : '';
}

async function initSearch() {
  // Load categories
  try {
    const res = await fetch('/api/categories');
    const data = await res.json();
    const sel = $('#filterCategoria');
    (data.categories || []).forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.slug; opt.textContent = c.name;
      sel.appendChild(opt);
    });
  } catch (e) {}

  // Populate comunas
  const comunas = ['Alhué','Buín','Calera de Tango','Cerrillos','Cerro Navia','Colina','Conchalí','Curacaví','El Bosque','El Monte','Estación Central','Independencia','Isla de Maipo','La Cisterna','La Florida','La Granja','La Pintana','Lampa','Lo Espejo','Lo Prado','Macul','María Pinto','Melipilla','Ñuñoa','Padre Hurtado','Paine','Pedro Aguirre Cerda','Peñaflor','Peñalolén','Pirque','Providencia','Pudahuel','Puente Alto','Quilicura','Quinta Normal','Recoleta','Renca','San Bernardo','San Joaquín','San José de Maipo','San Miguel','San Pedro','San Ramón','Santiago','Talagante','Tiltil','Vitacura','Las Condes','Lo Barnechea','Huechuraba'];
  const selCom = $('#filterComuna');
  comunas.sort().forEach(c => {
    const opt = document.createElement('option');
    opt.value = c.toLowerCase().replace(/\s+/g, '-'); opt.textContent = c;
    selCom.appendChild(opt);
  });

  // Apply URL params
  const initialSearch = getQueryParam('q') || '';
  const initialCat = getQueryParam('categoria') || '';
  const initialCom = getQueryParam('comuna') || '';
  const initialFeatured = getQueryParam('featured') || '';

  $('#filterSearch').value = initialSearch;
  $('#filterCategoria').value = initialCat;
  $('#filterComuna').value = initialCom;

  await doSearch();

  $('#btnFilter').addEventListener('click', doSearch);
  $('#filterSearch').addEventListener('keypress', (e) => { if (e.key === 'Enter') doSearch(); });
}

async function doSearch() {
  const grid = $('#resultsGrid');
  const info = $('#resultsInfo');
  grid.innerHTML = '<div class="loading">Buscando...</div>';
  const params = new URLSearchParams();
  const s = $('#filterSearch').value.trim();
  const c = $('#filterCategoria').value;
  const co = $('#filterComuna').value;
  if (s) params.set('search', s);
  if (c) params.set('categoria', c);
  // La API compara con el nombre real de la comuna, no con el valor de la lista
  if (co) params.set('comuna', $('#filterComuna').selectedOptions[0].textContent);

  try {
    const res = await fetch('/api/businesses?' + params.toString() + '&limit=100');
    const data = await res.json();
    const biz = data.businesses || [];
    info.textContent = `${data.total || biz.length} taller${(data.total || biz.length) !== 1 ? 'es' : ''} encontrado${(data.total || biz.length) !== 1 ? 's' : ''}`;
    if (!biz.length) {
      grid.innerHTML = '<div class="empty-state"><i class="fas fa-store-slash"></i><h3>No se encontraron talleres</h3><p>Prueba con otros filtros.</p></div>';
      return;
    }
    grid.innerHTML = biz.map(b => `
      <article class="business-card${b.featured ? ' is-featured' : ''}">
        <div class="business-card-img" style="${b.logo ? `background-image:url('/api/serve?key=${encodeURIComponent(b.logo)}')` : ''}">${featuredBadge(b)}</div>
        <div class="business-card-body">
          <div class="business-card-category">${escapeHtml(b.categoria_nombre || b.categoria_slug || 'Taller')}</div>
          <a href="/${encodeURIComponent(b.slug)}" class="business-card-title">${escapeHtml(b.name)}</a>
          <p class="business-card-desc">${escapeHtml(b.short_description || b.description || 'Taller mecánico en Santiago')}</p>
          <div class="business-card-meta">
            ${b.comuna ? `<span><i class="fas fa-map-marker-alt"></i> ${escapeHtml(b.comuna)}</span>` : ''}
          </div>
          <div class="business-card-actions">
            <a href="/${encodeURIComponent(b.slug)}" class="btn-secondary"><i class="fas fa-eye"></i> Ver ficha</a>
            ${waButton(b)}
          </div>
        </div>
      </article>
    `).join('');
  } catch (e) {
    grid.innerHTML = `<div class="empty-state"><i class="fas fa-exclamation-triangle"></i><h3>Error</h3><p>${e.message}</p></div>`;
  }
}

document.addEventListener('DOMContentLoaded', initSearch);

})();
