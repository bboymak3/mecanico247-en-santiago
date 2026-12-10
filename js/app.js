/* ============================================================
   MECÁNICO247 — App.js principal
   Maneja index, búsqueda, renderizado de cards
   ============================================================ */

const API_BASE = '';
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

// ─── Utilidades ──────────────────────────────────────────────
function formatPrice(price) {
  if (!price) return '';
  const num = typeof price === 'number' ? price : parseInt(price, 10);
  if (isNaN(num)) return price;
  return '$' + num.toLocaleString('es-CL');
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function getQueryParam(name) {
  const params = new URLSearchParams(window.location.search);
  return params.get(name);
}

async function apiFetch(path, options = {}) {
  try {
    const res = await fetch(API_BASE + path, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Error ${res.status}`);
    }
    return data;
  } catch (err) {
    console.error('API error:', err);
    throw err;
  }
}

function getToken() {
  return localStorage.getItem('mecanico247_token');
}

function setToken(token) {
  if (token) localStorage.setItem('mecanico247_token', token);
  else localStorage.removeItem('mecanico247_token');
}

// ─── Navbar ──────────────────────────────────────────────────
function initNavbar() {
  const navToggle = $('#navToggle');
  const navMenu = $('#navMenu');
  if (navToggle && navMenu && !navToggle.dataset.bound) {
    navToggle.dataset.bound = '1'; // evita doble listener (abre y cierra al instante)
    navToggle.addEventListener('click', () => navMenu.classList.toggle('active'));
  }

  // Auth state
  const token = getToken();
  const navLoginItem = $('#navLoginItem');
  const navUserItem = $('#navUserItem');
  if (token) {
    if (navLoginItem) navLoginItem.classList.add('hidden');
    if (navUserItem) navUserItem.classList.remove('hidden');
  } else {
    if (navLoginItem) navLoginItem.classList.remove('hidden');
    if (navUserItem) navUserItem.classList.add('hidden');
  }

  const navLogout = $('#navLogout');
  if (navLogout) {
    navLogout.addEventListener('click', () => {
      setToken(null);
      window.location.href = '/';
    });
  }

  const yearEl = $('#currentYear');
  if (yearEl) yearEl.textContent = new Date().getFullYear();
}

// ─── Home page ───────────────────────────────────────────────
async function initHome() {
  if (!$('#allBusinessesGrid')) return;

  // Populate comunas dropdown (estático)
  const selectComuna = $('#searchComuna');
  if (selectComuna) {
    const comunas = [
      'Alhué','Buín','Calera de Tango','Cerrillos','Cerro Navia','Colina','Conchalí','Curacaví',
      'El Bosque','El Monte','Estación Central','Independencia','Isla de Maipo','La Cisterna',
      'La Florida','La Granja','La Pintana','Lampa','Lo Espejo','Lo Prado','Macul','María Pinto',
      'Melipilla','Ñuñoa','Padre Hurtado','Paine','Pedro Aguirre Cerda','Peñaflor','Peñalolén',
      'Pirque','Providencia','Pudahuel','Puente Alto','Quilicura','Quinta Normal','Recoleta',
      'Renca','San Bernardo','San Joaquín','San José de Maipo','San Miguel','San Pedro','San Ramón',
      'Santiago','Talagante','Tiltil','Vitacura','Las Condes','Lo Barnechea','Huechuraba'
    ];
    comunas.sort().forEach((c) => {
      const opt = document.createElement('option');
      opt.value = c.toLowerCase().replace(/\s+/g, '-');
      opt.textContent = c;
      selectComuna.appendChild(opt);
    });
  }

  // Cargar todos los datos agregados en una sola llamada
  try {
    const data = await apiFetch('/api/home-data');

    // Categorías: dropdown + grid + stat
    const cats = data.categories || [];
    const selectCat = $('#searchCategoria');
    if (selectCat) {
      cats.forEach((c) => {
        const opt = document.createElement('option');
        opt.value = c.slug;
        opt.textContent = c.name + (c.business_count ? ` (${c.business_count})` : '');
        selectCat.appendChild(opt);
      });
    }
    renderCategories('#categoriesGrid', cats);

    // Negocios: el listado único se carga más abajo con /api/businesses

    // Productos destacados
    renderProductCards('#featuredProductsGrid', data.featured_products || []);

    // Stats
    const stats = data.stats || {};
    const statBiz = $('#statBusinesses');
    if (statBiz) statBiz.textContent = stats.total_businesses || '—';
    const statCat = $('#statCategories');
    if (statCat) statCat.textContent = stats.total_categories || cats.length;
    const statCom = $('#statComunas');
    if (statCom) statCom.textContent = '52';
  } catch (e) {
    console.error('home-data error:', e);
    $('#categoriesGrid').innerHTML = '<div class="empty-state"><i class="fas fa-th-large"></i><h3>Sin categorías</h3><p>Intenta más tarde.</p></div>';
    const fp = $('#featuredProductsGrid');
    if (fp) fp.innerHTML = '<div class="empty-state"><i class="fas fa-box-open"></i><h3>Pronto tendrá productos</h3></div>';
  }

  // Cargar TODOS los negocios aprobados (listado único)
  try {
    const allData = await apiFetch('/api/businesses?limit=100');
    renderBusinessCards('#allBusinessesGrid', allData.businesses || []);
  } catch (e) {
    console.error('all businesses error:', e);
    const grid = $('#allBusinessesGrid');
    if (grid) grid.innerHTML = '<div class="empty-state"><i class="fas fa-exclamation-triangle"></i><h3>No se pudieron cargar los talleres</h3><p>Revisa tu conexión e inténtalo de nuevo.</p></div>';
  }
}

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

function renderBusinessCards(selector, businesses, emptyTitle, emptyText) {
  const grid = typeof selector === 'string' ? $(selector) : selector;
  if (!grid) return;
  if (!businesses.length) {
    grid.innerHTML = `<div class="empty-state"><i class="fas fa-store-slash"></i><h3>${escapeHtml(emptyTitle || 'Aún no hay talleres registrados')}</h3><p>${escapeHtml(emptyText || 'Puedes registrar tu taller gratis para que aparezca en el directorio.')}</p></div>`;
    return;
  }
  grid.innerHTML = businesses.map((b) => `
    <article class="business-card${b.featured ? ' is-featured' : ''}">
      <div class="business-card-img" style="${b.logo ? `background-image:url('/api/serve?key=${encodeURIComponent(b.logo)}')` : ''}">${featuredBadge(b)}</div>
      <div class="business-card-body">
        <div class="business-card-category">${escapeHtml(b.categoria_nombre || b.categoria || 'Taller')}</div>
        <a href="/${encodeURIComponent(b.slug)}" class="business-card-title">${escapeHtml(b.name)}</a>
        <p class="business-card-desc">${escapeHtml(b.description || 'Taller mecánico en Santiago')}</p>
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
}

function renderCategories(selector, categories) {
  const grid = $(selector);
  if (!grid) return;
  if (!categories.length) {
    grid.innerHTML = '<div class="empty-state"><i class="fas fa-th-large"></i><h3>Sin categorías</h3></div>';
    return;
  }
  grid.innerHTML = categories.map((c) => `
    <a href="/search?categoria=${encodeURIComponent(c.slug)}" class="category-card">
      <div class="category-card-icon"><i class="fas ${escapeHtml(c.icon || 'fa-wrench')}"></i></div>
      <div class="category-card-name">${escapeHtml(c.name)}</div>
      ${typeof c.business_count === 'number' ? `<div class="category-card-count">${c.business_count} negocios</div>` : ''}
    </a>
  `).join('');
}

function renderProductCards(selector, products) {
  const grid = $(selector);
  if (!grid) return;
  if (!products.length) {
    grid.innerHTML = '<div class="empty-state"><i class="fas fa-box-open"></i><h3>Sin productos destacados</h3></div>';
    return;
  }
  grid.innerHTML = products.map((p) => `
    <article class="product-card">
      <div class="product-card-img" style="${p.image ? `background-image:url('/api/serve?key=${encodeURIComponent(p.image)}')` : ''}"></div>
      <div class="product-card-body">
        <a href="#" class="product-card-title">${escapeHtml(p.name)}</a>
        ${p.business_name ? `<div class="product-card-business">${escapeHtml(p.business_name)}</div>` : ''}
        ${p.price ? `<div class="product-card-price">${formatPrice(p.price)}</div>` : ''}
      </div>
    </article>
  `).join('');
}

// ─── Init ────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  initNavbar();
  initHome();
});

// ─── PWA: service worker + botón "Instalar app" ─────────────
(function () {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
  }
  const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (standalone) return;
  const KEY = 'm247_pwa_dismissed';
  const dismissed = () => Date.now() - (parseInt(localStorage.getItem(KEY), 10) || 0) < 14 * 864e5;
  function bar(html, onInstall) {
    if (document.getElementById('pwaBar') || dismissed()) return;
    const el = document.createElement('div');
    el.id = 'pwaBar'; el.className = 'pwa-bar'; el.setAttribute('role', 'dialog');
    el.innerHTML = `<img src="/images/llave-192.png" alt="" width="40" height="40"><span>${html}</span>` +
      (onInstall ? '<button type="button" class="pwa-install">Instalar</button>' : '') +
      '<button type="button" class="pwa-close" aria-label="Cerrar">&times;</button>';
    document.body.appendChild(el);
    el.querySelector('.pwa-close').addEventListener('click', () => { localStorage.setItem(KEY, String(Date.now())); el.remove(); });
    if (onInstall) el.querySelector('.pwa-install').addEventListener('click', () => { el.remove(); onInstall(); });
  }
  let deferred = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); deferred = e;
    setTimeout(() => bar('Instala <strong>Mecánico247</strong> en tu teléfono', () => {
      deferred.prompt();
      deferred.userChoice.finally(() => { deferred = null; });
    }), 4000);
  });
  window.addEventListener('appinstalled', () => { const b = document.getElementById('pwaBar'); if (b) b.remove(); });
  // iOS Safari no dispara beforeinstallprompt: se muestra una guía
  const ua = navigator.userAgent;
  const isIOS = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
  if (isIOS && isSafari) {
    setTimeout(() => bar('Instala la app: toca <strong>Compartir</strong> y luego <strong>Agregar a inicio</strong>', null), 5000);
  }
})();
