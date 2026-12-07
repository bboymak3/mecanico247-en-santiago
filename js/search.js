/* search.js — Página de búsqueda de negocios */
const $ = (s) => document.querySelector(s);
function getQueryParam(name) { return new URLSearchParams(window.location.search).get(name); }
function escapeHtml(s) { if(!s) return ''; return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c])); }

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
  if (co) params.set('comuna', co);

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
      <article class="business-card">
        <div class="business-card-img" style="${b.logo ? `background-image:url('/api/serve?key=${encodeURIComponent(b.logo)}')` : ''}">
          ${b.featured ? '<span class="business-card-featured"><i class="fas fa-star"></i></span>' : ''}
        </div>
        <div class="business-card-body">
          <div class="business-card-category">${escapeHtml(b.categoria_nombre || b.categoria_slug || 'Taller')}</div>
          <a href="/business.html?slug=${encodeURIComponent(b.slug)}" class="business-card-title">${escapeHtml(b.name)}</a>
          <p class="business-card-desc">${escapeHtml(b.short_description || b.description || 'Taller mecánico en Santiago')}</p>
          <div class="business-card-meta">
            ${b.comuna ? `<span><i class="fas fa-map-marker-alt"></i> ${escapeHtml(b.comuna)}</span>` : ''}
            ${b.phone ? `<span><i class="fas fa-phone"></i> ${escapeHtml(b.phone)}</span>` : ''}
          </div>
          <div class="business-card-actions">
            ${b.whatsapp ? `<a href="https://wa.me/${b.whatsapp.replace(/[^0-9]/g, '')}" target="_blank" rel="noopener" class="btn-primary"><i class="fab fa-whatsapp"></i></a>` : ''}
            <a href="/business.html?slug=${encodeURIComponent(b.slug)}" class="btn-secondary"><i class="fas fa-eye"></i> Ver</a>
          </div>
        </div>
      </article>
    `).join('');
  } catch (e) {
    grid.innerHTML = `<div class="empty-state"><i class="fas fa-exclamation-triangle"></i><h3>Error</h3><p>${e.message}</p></div>`;
  }
}

document.addEventListener('DOMContentLoaded', initSearch);
