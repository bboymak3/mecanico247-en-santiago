(function() {
'use strict';
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);
/* admin.js — Panel de administración Mecánico247 */

function getToken() { return localStorage.getItem('mecanico247_token'); }
function authHeaders() {
  return { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + (getToken() || '') };
}
function showErr(msg) { const el = $('#adminError'); el.textContent = msg; el.classList.remove('hidden'); setTimeout(() => el.classList.add('hidden'), 5000); }
function showOk(msg) { const el = $('#adminSuccess'); el.textContent = msg; el.classList.remove('hidden'); setTimeout(() => el.classList.add('hidden'), 3000); }

// ─── Auth check ─────────────────────────────────────────────
async function checkAuth() {
  const token = getToken();
  if (!token) { window.location.href = '/login'; return false; }
  try {
    const res = await fetch('/api/auth/me', { headers: authHeaders() });
    const data = await res.json();
    if (!data.authenticated) { window.location.href = '/login'; return false; }
    if (!data.user || data.user.role !== 'admin') { window.location.href = '/cuenta'; return false; }
    return true;
  } catch (e) { window.location.href = '/login'; return false; }
}

// ─── Tabs ───────────────────────────────────────────────────
$$('.admin-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    $$('.admin-tab').forEach(t => t.classList.remove('active'));
    $$('.admin-panel').forEach(p => p.classList.remove('active'));
    tab.classList.add('active');
    $('#panel-' + tab.dataset.tab).classList.add('active');
  });
});

// ─── Logout ─────────────────────────────────────────────────
$('#navLogout').addEventListener('click', () => {
  localStorage.removeItem('mecanico247_token');
  window.location.href = '/login';
});

// ─── Cargar categorías ──────────────────────────────────────
let categoriesCache = [];
async function loadCategories() {
  try {
    const res = await fetch('/api/categories?all=1', { headers: authHeaders() });
    const data = await res.json();
    categoriesCache = data.categories || [];
    // Populate selects
    const bizCat = $('#bizCategoria');
    if (bizCat) {
      bizCat.innerHTML = '<option value="">Selecciona categoría</option>' +
        categoriesCache.map(c => `<option value="${c.slug}">${c.name}</option>`).join('');
    }
    // Render category table
    const tbody = $('#categoryTableBody');
    if (tbody) {
      tbody.innerHTML = categoriesCache.map(c => `
        <tr>
          <td><i class="fas ${c.icon}"></i> ${c.name}</td>
          <td><code>${c.slug}</code></td>
          <td><code>${c.icon}</code></td>
          <td>${c.sort_order}</td>
          <td>${c.business_count || 0}${c.is_active ? '' : ' <small>(oculta)</small>'}</td>
          <td>
            <button class="btn-secondary" onclick="editCategory(${c.id})" style="padding:6px 10px;font-size:0.8rem;"><i class="fas fa-edit"></i></button>
            <button class="btn-outline" onclick="deleteCategory(${c.id})" style="padding:6px 10px;font-size:0.8rem;border-color:var(--red);color:var(--red);"><i class="fas fa-trash"></i></button>
          </td>
        </tr>
      `).join('');
    }
  } catch (e) { showErr('Error cargando categorías: ' + e.message); }
}

// ─── Cargar negocios ────────────────────────────────────────
async function loadBusinesses() {
  const tbody = $('#businessTableBody');
  if (!tbody) return;
  try {
    const res = await fetch('/api/businesses?status=approved,pending,rejected&limit=100', { headers: authHeaders() });
    const data = await res.json();
    const biz = (data.businesses || []).slice().sort((a, b) => (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1)); // pendientes primero
    const pend = biz.filter(b => b.status === 'pending').length;
    const tab = document.querySelector('.admin-tab[data-tab="businesses"]');
    if (tab) tab.innerHTML = '<i class="fas fa-store"></i> Talleres' + (pend ? ' <span class="status-badge status-pending">' + pend + ' por aprobar</span>' : '');
    if (!biz.length) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:30px;color:var(--gray-500);">Aún no hay negocios. Crea el primero.</td></tr>';
      return;
    }
    tbody.innerHTML = biz.map(b => `
      <tr>
        <td><strong>${b.name}</strong><br><small style="color:var(--gray-500);">/${b.slug}</small>${b.owner_email ? '<br><small style="color:var(--gray-500);"><i class="fas fa-user"></i> ' + b.owner_email + '</small>' : ''}</td>
        <td>${b.categoria_nombre || b.categoria_slug || '—'}</td>
        <td>${b.comuna || '—'}</td>
        <td>${b.phone || '—'}</td>
        <td><span class="status-badge status-${b.status}">${b.status}</span></td>
        <td>${b.featured ? '<span class="status-badge status-featured">Sí</span>' : '—'}</td>
        <td>
          ${b.status !== 'approved' ? `<button class="btn-primary" onclick="setBizStatus('${b.slug}','approved')" style="padding:6px 10px;font-size:0.8rem;"><i class="fas fa-check"></i> Aprobar</button>` : ''}
          ${b.status === 'pending' ? `<button class="btn-outline" onclick="setBizStatus('${b.slug}','rejected')" style="padding:6px 10px;font-size:0.8rem;"><i class="fas fa-ban"></i> Rechazar</button>` : ''}
          <button class="btn-secondary" onclick="editBusiness('${b.slug}')" style="padding:6px 10px;font-size:0.8rem;"><i class="fas fa-edit"></i></button>
          <button class="btn-outline" onclick="deleteBusiness('${b.slug}')" style="padding:6px 10px;font-size:0.8rem;border-color:var(--red);color:var(--red);"><i class="fas fa-trash"></i></button>
        </td>
      </tr>
    `).join('');

    // Populate product business select
    const prodBiz = $('#prodBusiness');
    if (prodBiz) {
      prodBiz.innerHTML = '<option value="">Selecciona taller</option>' +
        biz.map(b => `<option value="${b.id}">${b.name}</option>`).join('');
    }
  } catch (e) { showErr('Error cargando negocios: ' + e.message); }
}

// ─── Cargar productos ───────────────────────────────────────
async function loadProducts() {
  const tbody = $('#productTableBody');
  if (!tbody) return;
  try {
    // Trae todas las páginas (la API limita a 100 por llamada)
    let prods = [];
    for (let page = 1; page <= 20; page++) {
      const res = await fetch('/api/products?limit=100&page=' + page);
      const data = await res.json();
      const batch = data.products || [];
      prods = prods.concat(batch);
      if (!batch.length || prods.length >= (data.total || 0)) break;
    }
    if (!prods.length) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:30px;color:var(--gray-500);">Aún no hay productos. Crea el primero.</td></tr>';
      return;
    }
    const dl = $('#prodCatList');
    if (dl) dl.innerHTML = [...new Set(prods.map(p => p.category).filter(Boolean))].map(c => `<option value="${c}">`).join('');
    tbody.innerHTML = prods.map(p => `
      <tr>
        <td><strong>${p.name}</strong></td>
        <td>${p.business_name || '—'}</td>
        <td>${p.category || '—'}</td>
        <td>${p.price ? '$' + Number(p.price).toLocaleString('es-CL') : '—'}</td>
        <td>${p.featured ? '<span class="status-badge status-featured">Sí</span>' : '—'}</td>
        <td>
          <button class="btn-secondary" onclick="editProduct(${p.id})" style="padding:6px 10px;font-size:0.8rem;"><i class="fas fa-edit"></i></button>
          <button class="btn-outline" onclick="deleteProduct(${p.id})" style="padding:6px 10px;font-size:0.8rem;border-color:var(--red);color:var(--red);"><i class="fas fa-trash"></i></button>
        </td>
      </tr>
    `).join('');
  } catch (e) { showErr('Error cargando productos: ' + e.message); }
}

// ─── Business modal ─────────────────────────────────────────
function openBizModal() {
  $('#businessModalTitle').textContent = 'Nuevo taller';
  $('#businessForm').reset();
  $('#bizId').value = '';
  $('#bizCurrentSlug').value = '';
  $('#businessModal').style.display = 'flex';
}
function closeBizModal() { $('#businessModal').style.display = 'none'; }
window.closeBizModal = closeBizModal;
window.openBizModal = openBizModal;

async function editBusiness(slug) {
  try {
    const res = await fetch('/api/businesses/' + slug, { headers: authHeaders() });
    const b = await res.json();
    $('#businessModalTitle').textContent = 'Editar: ' + b.name;
    $('#bizId').value = b.id;
  $('#bizCurrentSlug').value = b.slug;
    $('#bizName').value = b.name || '';
    $('#bizCategoria').value = b.categoria_slug || '';
    $('#bizShortDesc').value = b.short_description || '';
    $('#bizDesc').value = b.description || '';
    $('#bizPhone').value = b.phone || '';
    $('#bizWhatsapp').value = b.whatsapp || '';
    $('#bizEmail').value = b.email || '';
    $('#bizWebsite').value = b.website || '';
    $('#bizAddress').value = b.address || '';
    $('#bizComuna').value = b.comuna || '';
    $('#bizLogo').value = b.logo || '';
    $('#bizStatus').value = b.status || 'pending';
    $('#bizFeatured').checked = !!b.featured;
    $('#bizSortOrder').value = b.sort_order || 999;
    $('#businessModal').style.display = 'flex';
  } catch (e) { showErr('Error: ' + e.message); }
}
window.editBusiness = editBusiness;

async function deleteBusiness(slug) {
  if (!confirm('¿Eliminar este taller? Esta acción no se puede deshacer.')) return;
  try {
    const res = await fetch('/api/businesses/' + slug, { method: 'DELETE', headers: authHeaders() });
    if (!res.ok) throw new Error('Error al eliminar');
    showOk('Taller eliminado');
    loadBusinesses();
  } catch (e) { showErr(e.message); }
}
window.deleteBusiness = deleteBusiness;

async function setBizStatus(slug, status) {
  try {
    const res = await fetch('/api/businesses/' + slug, { method: 'PUT', headers: authHeaders(), body: JSON.stringify({ status }) });
    if (!res.ok) { const d = await res.json(); throw new Error(d.error); }
    showOk(status === 'approved' ? 'Taller aprobado y publicado' : 'Taller rechazado');
    loadBusinesses();
  } catch (e) { showErr(e.message); }
}
window.setBizStatus = setBizStatus;

$('#btnNewBusiness').addEventListener('click', openBizModal);

$('#businessForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = $('#bizId').value;
  const body = {
    name: $('#bizName').value,
    categoria_slug: $('#bizCategoria').value,
    short_description: $('#bizShortDesc').value,
    description: $('#bizDesc').value,
    phone: $('#bizPhone').value,
    whatsapp: $('#bizWhatsapp').value,
    email: $('#bizEmail').value,
    website: $('#bizWebsite').value,
    address: $('#bizAddress').value,
    comuna: $('#bizComuna').value,
    logo: $('#bizLogo').value,
    status: $('#bizStatus').value,
    featured: $('#bizFeatured').checked,
    sort_order: parseInt($('#bizSortOrder').value, 10) || 999,
  };
  try {
    if (id) {
      // Update
      const currentSlug = document.getElementById('bizCurrentSlug').value || body.slug;
      const res = await fetch('/api/businesses/' + currentSlug, {
        method: 'PUT', headers: authHeaders(), body: JSON.stringify(body),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error); }
      showOk('Taller actualizado');
    } else {
      // Create — POST requires slug in URL or use index endpoint
      const res = await fetch('/api/businesses', {
        method: 'POST', headers: authHeaders(), body: JSON.stringify(body),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error); }
      showOk('Taller creado');
    }
    closeBizModal();
    loadBusinesses();
  } catch (e) { showErr(e.message); }
});

// ─── Product modal ──────────────────────────────────────────
function openProdModal() {
  $('#productForm').reset(); $('#prodId').value = '';
  $('#productModalTitle').textContent = 'Nuevo producto';
  $('#productModal').style.display = 'flex';
}
function closeProdModal() { $('#productModal').style.display = 'none'; }
window.closeProdModal = closeProdModal;
window.openProdModal = openProdModal;
$('#btnNewProduct').addEventListener('click', openProdModal);

async function editProduct(id) {
  try {
    const res = await fetch('/api/products/' + id, { headers: authHeaders() });
    const p = await res.json();
    if (!res.ok) throw new Error(p.error || 'Error');
    $('#productModalTitle').textContent = 'Editar: ' + p.name;
    $('#prodId').value = p.id;
    $('#prodBusiness').value = p.business_id;
    $('#prodName').value = p.name || '';
    $('#prodDesc').value = p.description || '';
    $('#prodPrice').value = p.price || '';
    $('#prodCategory').value = p.category || '';
    $('#prodImage').value = p.image || '';
    $('#prodStatus').value = p.status || 'active';
    $('#prodFeatured').checked = !!p.featured;
    $('#productModal').style.display = 'flex';
  } catch (e) { showErr('Error: ' + e.message); }
}
window.editProduct = editProduct;

$('#productForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = $('#prodId').value;
  const body = {
    business_id: $('#prodBusiness').value,
    name: $('#prodName').value,
    description: $('#prodDesc').value,
    price: $('#prodPrice').value,
    category: $('#prodCategory').value,
    image: $('#prodImage').value,
    status: $('#prodStatus').value,
    featured: $('#prodFeatured').checked,
  };
  try {
    const res = await fetch(id ? '/api/products/' + id : '/api/products', { method: id ? 'PUT' : 'POST', headers: authHeaders(), body: JSON.stringify(body) });
    if (!res.ok) { const d = await res.json(); throw new Error(d.error); }
    showOk(id ? 'Producto actualizado' : 'Producto creado');
    closeProdModal();
    loadProducts();
  } catch (e) { showErr(e.message); }
});

// ─── Category modal ─────────────────────────────────────────
function closeCatModal() { $('#categoryModal').style.display = 'none'; }
window.closeCatModal = closeCatModal;
function openCatModal(c) {
  $('#categoryForm').reset();
  $('#catId').value = c ? c.id : '';
  $('#categoryModalTitle').textContent = c ? 'Editar: ' + c.name : 'Nueva categoría';
  if (c) {
    $('#catName').value = c.name || ''; $('#catIcon').value = c.icon || ''; $('#catDesc').value = c.description || '';
    $('#catOrder').value = c.sort_order || 0; $('#catActive').checked = !!c.is_active;
  }
  $('#categoryModal').style.display = 'flex';
}
window.editCategory = (id) => openCatModal(categoriesCache.find(c => c.id === id));
$('#btnNewCategory').addEventListener('click', () => openCatModal(null));
$('#categoryForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = $('#catId').value;
  const body = { name: $('#catName').value, icon: $('#catIcon').value, description: $('#catDesc').value,
    sort_order: parseInt($('#catOrder').value, 10) || 0, is_active: $('#catActive').checked };
  try {
    const res = await fetch(id ? '/api/categories/' + id : '/api/categories', { method: id ? 'PUT' : 'POST', headers: authHeaders(), body: JSON.stringify(body) });
    if (!res.ok) { const d = await res.json(); throw new Error(d.error); }
    showOk(id ? 'Categoría actualizada' : 'Categoría creada');
    closeCatModal();
    loadCategories();
  } catch (e) { showErr(e.message); }
});
window.deleteCategory = async (id) => {
  if (!confirm('¿Eliminar esta categoría?')) return;
  try {
    const res = await fetch('/api/categories/' + id, { method: 'DELETE', headers: authHeaders() });
    const d = await res.json();
    if (!res.ok) throw new Error(d.error || 'Error al eliminar');
    showOk('Categoría eliminada'); loadCategories();
  } catch (e) { showErr(e.message); }
};

async function deleteProduct(id) {
  if (!confirm('¿Eliminar este producto?')) return;
  try {
    const res = await fetch('/api/products/' + id, { method: 'DELETE', headers: authHeaders() });
    if (!res.ok) throw new Error('Error al eliminar');
    showOk('Producto eliminado');
    loadProducts();
  } catch (e) { showErr(e.message); }
}
window.deleteProduct = deleteProduct;

// ─── Init ───────────────────────────────────────────────────
(async () => {
  const ok = await checkAuth();
  if (!ok) return;
  await loadCategories();
  await loadBusinesses();
  await loadProducts();
})();

})();
