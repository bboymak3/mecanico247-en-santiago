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
    const pb = $('#pendingBox');
    if (pb) {
      const pl = biz.filter(b => b.status === 'pending');
      pb.style.display = pl.length ? '' : 'none';
      pb.innerHTML = pl.length ? `<h2 style="font-size:1.05rem;margin-bottom:10px;"><i class="fas fa-hourglass-half"></i> Talleres por aprobar (${pl.length})</h2>` +
        pl.map(b => `<div style="background:#fff;border-radius:10px;padding:12px;margin-bottom:8px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;">
          <div style="min-width:200px;flex:1;"><strong>${b.name}</strong><br><small style="color:var(--gray-500);">${b.categoria_nombre || 'Sin categoría'} · ${b.comuna || 'Sin comuna'}${b.owner_email ? ' · ' + b.owner_email : ''}</small></div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="btn-secondary" onclick="editBusiness('${b.slug}')" style="padding:8px 12px;min-height:40px;"><i class="fas fa-eye"></i> Revisar</button>
            <button class="btn-primary" onclick="setBizStatus('${b.slug}','approved')" style="padding:8px 12px;min-height:40px;"><i class="fas fa-check"></i> Aprobar</button>
            <button class="btn-outline" onclick="setBizStatus('${b.slug}','rejected')" style="padding:8px 12px;min-height:40px;border-color:var(--red);color:var(--red);"><i class="fas fa-ban"></i> Rechazar</button>
          </div></div>`).join('') : '';
    }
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
      const res = await fetch('/api/products?admin=1&limit=100&page=' + page, { headers: authHeaders() });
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
        <td><strong>${p.name}</strong>${p.status !== 'active' ? ' <small style="color:var(--gray-500)">(oculto)</small>' : ''}${p.business_status && p.business_status !== 'approved' ? ' <small style="color:#92400e">(taller sin aprobar)</small>' : ''}</td>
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

// ─── Subida de fotos (WebP + R2) ────────────────────────────
let bizEditId = null;
function bizKeywords() {
  const cat = $('#bizCategoria');
  return [$('#bizName').value, cat && cat.value ? cat.selectedOptions[0].textContent : '', $('#bizComuna').value, 'santiago'].join(' ');
}
function renderBizGallery(images) {
  const box = $('#bizGalleryBox'); if (!box) return;
  box.style.display = images === null ? 'none' : '';
  if (images === null) { $('#bizGalGrid').innerHTML = ''; return; }
  $('#bizGalCount').textContent = '(' + images.length + ')';
  $('#bizGalGrid').innerHTML = images.map(im => `<div style="position:relative"><img src="/img/${im.r2_key}" alt="${(im.alt || '').replace(/"/g, '&quot;')}" loading="lazy" style="width:100%;aspect-ratio:1;object-fit:cover;border-radius:8px"><button type="button" data-delimg="${im.id}" aria-label="Eliminar foto" style="position:absolute;top:2px;right:2px;background:#dc2626;color:#fff;border:0;border-radius:50%;width:26px;height:26px;cursor:pointer"><i class="fas fa-times"></i></button></div>`).join('');
}
async function refreshBizGallery() {
  const slug = $('#bizCurrentSlug').value; if (!slug) return;
  const r = await fetch('/api/businesses/' + slug, { headers: authHeaders() });
  const b = await r.json(); if (r.ok) renderBizGallery(b.images || []);
}
function wireSingleUpload(fileSel, textSel, infoSel, kind) {
  $(fileSel).addEventListener('change', async () => {
    const f = $(fileSel).files[0]; if (!f) return;
    $(infoSel).textContent = 'Convirtiendo a WebP y subiendo...';
    try {
      const d = await window.M247Img.send(f, kind, kind === 'producto' ? ($('#prodBusiness').value || '') : (bizEditId || ''), kind === 'producto' ? ($('#prodName').value || bizKeywords()) : bizKeywords(), getToken());
      $(textSel).value = d.key; $(infoSel).textContent = 'Imagen cargada ✓ ' + d.key.split('/').pop();
    } catch (e) { $(infoSel).textContent = ''; showErr(e.message); }
  });
}
wireSingleUpload('#bizLogoFile', '#bizLogo', '#bizLogoInfo', 'logo');
wireSingleUpload('#bizBannerFile', '#bizBanner', '#bizBannerInfo', 'banner');
wireSingleUpload('#prodImageFile', '#prodImage', '#prodImageInfo', 'producto');
async function uploadBizGallery(files) {
  if (!bizEditId) return;
  const info = $('#bizGalInfo'); let n = 0;
  for (let i = 0; i < files.length; i++) {
    info.textContent = 'Subiendo foto ' + (i + 1) + ' de ' + files.length + '...';
    try { await window.M247Img.send(files[i], 'galeria', bizEditId, bizKeywords(), getToken()); n++; } catch (e) { showErr(e.message); break; }
  }
  info.textContent = n + ' foto(s) agregada(s).';
  $('#bizGalFiles').value = ''; $('#bizGalCam').value = '';
  refreshBizGallery();
}
$('#bizGalFiles').addEventListener('change', (e) => uploadBizGallery([...e.target.files]));
$('#bizGalCam').addEventListener('change', (e) => uploadBizGallery([...e.target.files]));
$('#bizGalGrid').addEventListener('click', async (ev) => {
  const btn = ev.target.closest('[data-delimg]'); if (!btn || !confirm('¿Eliminar esta foto?')) return;
  const r = await fetch('/api/images/' + btn.dataset.delimg, { method: 'DELETE', headers: authHeaders() });
  if (!r.ok) return showErr('No se pudo eliminar la foto');
  refreshBizGallery();
});

// ─── Business modal ─────────────────────────────────────────
function openBizModal() {
  $('#businessModalTitle').textContent = 'Nuevo taller';
  $('#businessForm').reset();
  $('#bizId').value = '';
  $('#bizCurrentSlug').value = '';
  bizEditId = null; renderBizGallery(null);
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
    $('#bizBanner').value = b.banner || '';
    $('#bizPlaceId').value = b.google_place_id || '';
    $('#bizReviewUrl').value = b.google_review_url || '';
    $('#bizProfileUrl').value = b.google_profile_url || '';
    $('#bizRating').value = b.google_rating || '';
    $('#bizReviewCount').value = b.google_review_count || '';
    $('#bizRatingDate').value = b.google_rating_date || '';
    bizEditId = b.id; renderBizGallery(b.images || []);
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
    banner: $('#bizBanner').value,
    google_place_id: $('#bizPlaceId').value,
    google_review_url: $('#bizReviewUrl').value,
    google_profile_url: $('#bizProfileUrl').value,
    google_rating: $('#bizRating').value,
    google_review_count: $('#bizReviewCount').value,
    google_rating_date: $('#bizRatingDate').value,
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

// ─── Solicitudes para unirse a multimecanico247 ─────────────
// Llegan desde el formulario público /unirse/. El admin crea la invitación en
// multimecanico247, la envía por WhatsApp y marca la solicitud como invitada.
const escR = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[c]));
const REQ_LABEL = { nueva: 'Nueva', invitada: 'Invitada', descartada: 'Descartada' };
const REQ_CLASS = { nueva: 'pending', invitada: 'approved', descartada: 'rejected' };
function waLink(phone) {
  let d = String(phone || '').replace(/\D/g, '');
  if (d.length === 9 && d.startsWith('9')) d = '56' + d; // celular chileno sin código de país
  return d.length >= 8 ? 'https://wa.me/' + d : '';
}
async function loadRequests() {
  const tbody = $('#requestTableBody');
  if (!tbody) return;
  try {
    const res = await fetch('/api/solicitudes', { headers: authHeaders() });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'No se pudieron cargar');
    const list = data.requests || [];
    const nuevas = list.filter(r => r.status === 'nueva').length;
    const badge = $('#requestsBadge');
    if (badge) badge.innerHTML = nuevas ? '<span class="status-badge status-pending">' + nuevas + ' nuevas</span>' : '';
    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:30px;color:var(--gray-500);">Aún no hay solicitudes.</td></tr>';
      return;
    }
    tbody.innerHTML = list.map(r => {
      const wa = waLink(r.phone);
      return `<tr>
        <td><small>${escR(String(r.created_at || '').slice(0, 16))}</small></td>
        <td><strong>${escR(r.business_name)}</strong></td>
        <td>${escR(r.contact_name)}<br><small>${escR(r.phone)}</small>${r.email ? '<br><small>' + escR(r.email) + '</small>' : ''}</td>
        <td>${escR(r.comuna || '—')}</td>
        <td style="max-width:260px;white-space:pre-wrap;"><small>${escR(r.message || '—')}</small></td>
        <td><span class="status-badge status-${REQ_CLASS[r.status] || 'pending'}">${REQ_LABEL[r.status] || escR(r.status)}</span></td>
        <td>
          ${wa ? `<a class="btn-secondary" href="${wa}" target="_blank" rel="noopener" style="padding:6px 10px;font-size:0.8rem;display:inline-block;"><i class="fab fa-whatsapp"></i> WhatsApp</a>` : ''}
          ${r.status !== 'invitada' ? `<button class="btn-primary" onclick="setRequestStatus(${Number(r.id)},'invitada')" style="padding:6px 10px;font-size:0.8rem;"><i class="fas fa-check"></i> Invitada</button>` : ''}
          ${r.status === 'nueva' ? `<button class="btn-outline" onclick="setRequestStatus(${Number(r.id)},'descartada')" style="padding:6px 10px;font-size:0.8rem;"><i class="fas fa-ban"></i> Descartar</button>` : ''}
          <button class="btn-outline" onclick="deleteRequest(${Number(r.id)})" style="padding:6px 10px;font-size:0.8rem;border-color:var(--red);color:var(--red);"><i class="fas fa-trash"></i></button>
        </td>
      </tr>`;
    }).join('');
  } catch (e) { showErr('Error cargando solicitudes: ' + e.message); }
}
async function setRequestStatus(id, status) {
  try {
    const res = await fetch('/api/solicitudes/' + id, { method: 'PUT', headers: authHeaders(), body: JSON.stringify({ status }) });
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'No se pudo actualizar');
    showOk('Solicitud actualizada');
    loadRequests();
  } catch (e) { showErr(e.message); }
}
window.setRequestStatus = setRequestStatus;
async function deleteRequest(id) {
  if (!confirm('¿Borrar esta solicitud?')) return;
  try {
    const res = await fetch('/api/solicitudes/' + id, { method: 'DELETE', headers: authHeaders() });
    if (!res.ok) throw new Error('No se pudo borrar');
    showOk('Solicitud borrada');
    loadRequests();
  } catch (e) { showErr(e.message); }
}
window.deleteRequest = deleteRequest;

// ─── Clientes registrados (registro gratis con 5%) ──────────
async function loadClientes() {
  const tbody = $('#clientesTableBody');
  if (!tbody) return;
  try {
    const res = await fetch('/api/clientes', { headers: authHeaders() });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'No se pudieron cargar');
    const list = data.clientes || [];
    const badge = $('#clientesBadge');
    if (badge) badge.innerHTML = list.length ? '<span class="status-badge status-approved">' + list.length + '</span>' : '';
    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:30px;color:var(--gray-500);">Aún no hay clientes registrados.</td></tr>';
      return;
    }
    tbody.innerHTML = list.map(c => {
      const wa = waLink(c.telefono);
      const talleres = String(c.talleres || '').split(',').filter(Boolean);
      return `<tr>
        <td><small>${escR(String(c.created_at || '').slice(0, 16))}</small></td>
        <td><strong>${escR(c.patente)}</strong></td>
        <td>${escR(c.nombre)} ${escR(c.apellido)}${c.marca || c.modelo ? '<br><small>' + escR([c.marca, c.modelo].filter(Boolean).join(' ')) + '</small>' : ''}</td>
        <td><small>${escR(c.telefono)}</small></td>
        <td><code>${escR(c.codigo)}</code></td>
        <td>${c.acepta_promos ? '<span class="status-badge status-approved">Sí</span>' : '<span class="status-badge status-rejected">No</span>'}</td>
        <td><small>${Number(c.contactos) ? Number(c.contactos) + (Number(c.contactos) === 1 ? ' vez' : ' veces') + (talleres.length ? '<br>' + talleres.map(escR).join('<br>') : '') : '—'}</small></td>
        <td>
          ${wa && c.acepta_promos ? `<a class="btn-secondary" href="${wa}" target="_blank" rel="noopener" style="padding:6px 10px;font-size:0.8rem;display:inline-block;"><i class="fab fa-whatsapp"></i> WhatsApp</a>` : ''}
          <button class="btn-outline" onclick="deleteCliente(${Number(c.id)})" style="padding:6px 10px;font-size:0.8rem;border-color:var(--red);color:var(--red);"><i class="fas fa-trash"></i></button>
        </td>
      </tr>`;
    }).join('');
  } catch (e) { showErr('Error cargando clientes: ' + e.message); }
}
async function deleteCliente(id) {
  if (!confirm('¿Borrar este cliente y su código?')) return;
  try {
    const res = await fetch('/api/clientes/' + id, { method: 'DELETE', headers: authHeaders() });
    if (!res.ok) throw new Error('No se pudo borrar');
    showOk('Cliente borrado');
    loadClientes();
  } catch (e) { showErr(e.message); }
}
window.deleteCliente = deleteCliente;

// ─── Init ───────────────────────────────────────────────────
(async () => {
  const ok = await checkAuth();
  if (!ok) return;
  await loadCategories();
  await loadBusinesses();
  await loadProducts();
  await loadRequests();
  await loadClientes();
})();


// ─── Fotos duplicadas (compara el contenido real de los archivos) ───
async function dedupeCall(apply) {
  for (;;) {
    const r = await fetch('/api/admin/images-dedupe', { method: 'POST', headers: authHeaders(), body: JSON.stringify({ apply }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error('No se pudo analizar (' + r.status + '): ' + (d.error || r.statusText || 'sin respuesta'));
    if (d.done) return d;
    showOk('Analizando fotos… faltan ' + d.remaining);
  }
}
$('#btnDedupe').addEventListener('click', async () => {
  const btn = $('#btnDedupe'); btn.disabled = true;
  try {
    const d = await dedupeCall(false);
    if (!d.duplicates) { showOk('No hay fotos duplicadas.'); return; }
    if (!confirm('Se encontraron ' + d.duplicates + ' fotos duplicadas (mismo contenido en el mismo taller).\n¿Eliminar las copias y dejar una por foto?')) return;
    const a = await dedupeCall(true);
    showOk('Listo: ' + a.deleted + ' fotos duplicadas eliminadas.');
  } catch (e) { showErr(e.message); const el = $('#adminError'); setTimeout(() => el.classList.remove('hidden'), 0); setTimeout(() => el.classList.add('hidden'), 20000); } finally { btn.disabled = false; }
});

})();
