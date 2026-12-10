/* cuenta.js — Panel del dueño de taller: crear/editar sus talleres (quedan pendientes de aprobación) */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  function token() { return localStorage.getItem('mecanico247_token') || ''; }
  function hdr(json) { var h = { 'Authorization': 'Bearer ' + token() }; if (json) h['Content-Type'] = 'application/json'; return h; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[c]; }); }
  function msg(id, t) { var el = $(id); el.textContent = t; el.classList.remove('hidden'); setTimeout(function () { el.classList.add('hidden'); }, 5000); }
  var ESTADO = { pending: 'Pendiente de aprobación', approved: 'Aprobado', rejected: 'Rechazado' };

  async function checkAuth() {
    if (!token()) { location.href = '/login'; return null; }
    try {
      var d = await (await fetch('/api/auth/me', { headers: hdr() })).json();
      if (!d.authenticated) { location.href = '/login'; return null; }
      if (d.user.role === 'admin') { location.href = '/admin'; return null; }
      return d.user;
    } catch (e) { location.href = '/login'; return null; }
  }

  async function loadCats() {
    var d = await (await fetch('/api/categories')).json();
    $('#fCat').innerHTML = '<option value="">Selecciona categoría</option>' +
      (d.categories || []).map(function (c) { return '<option value="' + esc(c.slug) + '">' + esc(c.name) + '</option>'; }).join('');
  }

  async function load() {
    var tb = $('#myBizBody');
    try {
      var d = await (await fetch('/api/businesses?mine=1&limit=100', { headers: hdr() })).json();
      var list = d.businesses || [];
      myBiz = list;
      if (!list.length) { tb.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:30px;color:var(--gray-500);">Aún no tienes talleres. Pulsa «Publicar un taller».</td></tr>'; return; }
      tb.innerHTML = list.map(function (b) {
        return '<tr><td><strong>' + esc(b.name) + '</strong>' + (b.status === 'approved' ? '<br><small><a href="/' + esc(b.slug) + '" target="_blank" rel="noopener">/' + esc(b.slug) + '</a></small>' : '') + '</td>' +
          '<td>' + esc(b.categoria_nombre || '—') + '</td><td>' + esc(b.comuna || '—') + '</td>' +
          '<td><span class="status-badge status-' + esc(b.status) + '">' + esc(ESTADO[b.status] || b.status) + '</span></td>' +
          '<td><button class="btn-secondary" data-edit="' + esc(b.slug) + '" style="padding:6px 10px;font-size:0.8rem;"><i class="fas fa-edit"></i></button> ' +
          '<button class="btn-outline" data-del="' + esc(b.slug) + '" style="padding:6px 10px;font-size:0.8rem;border-color:var(--red);color:var(--red);"><i class="fas fa-trash"></i></button></td></tr>';
      }).join('');
    } catch (e) { msg('#adminError', 'Error cargando tus talleres: ' + e.message); }
  }

  function openModal(b) {
    $('#bizForm').reset();
    $('#bizSlug').value = b ? b.slug : '';
    $('#bizTitle').textContent = b ? 'Editar: ' + b.name : 'Publicar un taller';
    currentBizId = b ? b.id : null;
    $('#fLogo').value = b && b.logo || ''; $('#fBanner').value = b && b.banner || '';
    $('#fLogoPrev').hidden = !(b && b.logo); if (b && b.logo) $('#fLogoPrev').src = '/img/' + b.logo;
    $('#fBannerPrev').hidden = !(b && b.banner); if (b && b.banner) $('#fBannerPrev').src = '/img/' + b.banner;
    $('#galleryBox').hidden = !b; $('#galHint').hidden = !!b; if (b) renderGallery(b.images || []); else $('#galGrid').innerHTML = '';
    $('#fLogoInfo').textContent = b && b.logo ? 'Ya hay un logo cargado (sube otro para reemplazarlo).' : '';
    $('#fBannerInfo').textContent = b && b.banner ? 'Ya hay un banner cargado (sube otro para reemplazarlo).' : '';
    if (b) {
      $('#fName').value = b.name || ''; $('#fCat').value = b.categoria_slug || ''; $('#fShort').value = b.short_description || '';
      $('#fDesc').value = b.description || ''; $('#fPhone').value = b.phone || ''; $('#fWa').value = b.whatsapp || '';
      $('#fEmail').value = b.email || ''; $('#fWeb').value = b.website || ''; $('#fAddr').value = b.address || '';
      $('#fComuna').value = b.comuna || ''; $('#fHours').value = b.hours || ''; $('#fPlace').value = b.google_place_id || ''; $('#fReviewUrl').value = b.google_review_url || ''; $('#fProfileUrl').value = b.google_profile_url || '';
    }
    $('#bizModal').style.display = 'flex';
  }
  function closeModal() { $('#bizModal').style.display = 'none'; }

  // ---- Imágenes: se convierten a WebP en el teléfono/navegador antes de subir ----
  async function toWebp(file, maxDim, quality) {
    try {
      var bmp;
      if (window.createImageBitmap) { try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { bmp = await createImageBitmap(file); } }
      else { bmp = await new Promise(function (ok, no) { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = no; im.src = URL.createObjectURL(file); }); }
      var w = bmp.width, h = bmp.height, k = Math.min(1, maxDim / Math.max(w, h));
      var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      var blob = await new Promise(function (ok) { c.toBlob(ok, 'image/webp', quality); });
      if (blob && blob.type === 'image/webp') return new File([blob], 'foto.webp', { type: 'image/webp' });
    } catch (e) { /* si falla, se sube el original */ }
    return file;
  }
  var SIZES = { logo: [800, 0.85], banner: [1920, 0.82], galeria: [1600, 0.8] };
  function keywords() {
    return [$('#fName').value, $('#fCat').selectedOptions[0] && $('#fCat').value ? $('#fCat').selectedOptions[0].textContent : '', $('#fComuna').value, 'santiago'].join(' ');
  }
  async function sendImage(file, kind, bizId) {
    var sz = SIZES[kind] || SIZES.galeria;
    var f = await toWebp(file, sz[0], sz[1]);
    var fd = new FormData();
    fd.append('file', f, f.name); fd.append('kind', kind); fd.append('keywords', keywords());
    if (bizId) fd.append('business_id', bizId);
    var r = await fetch('/api/upload', { method: 'POST', headers: hdr(false), body: fd });
    var d = await r.json();
    if (!r.ok) throw new Error(d.error || 'No se pudo subir la imagen');
    return d;
  }
  var currentBizId = null;
  async function uploadSingle(fileInput, hidden, info, prev, kind) {
    var f = fileInput.files[0]; if (!f) return;
    info.textContent = 'Convirtiendo a WebP y subiendo...';
    var d = await sendImage(f, kind, currentBizId);
    hidden.value = d.key; info.textContent = 'Imagen cargada ✓ (' + d.key.split('/').pop() + ')';
    prev.src = d.url; prev.hidden = false;
  }
  function renderGallery(images) {
    $('#galCount').textContent = '(' + images.length + ')';
    $('#galGrid').innerHTML = images.map(function (im) {
      return '<div class="gal-item"><img src="/img/' + esc(im.r2_key) + '" alt="' + esc(im.alt || '') + '" loading="lazy"><button type="button" data-delimg="' + im.id + '" aria-label="Eliminar foto"><i class="fas fa-times"></i></button></div>';
    }).join('');
  }
  async function refreshGallery(slug) {
    var r = await fetch('/api/businesses/' + encodeURIComponent(slug), { headers: hdr() });
    var b = await r.json(); if (r.ok) renderGallery(b.images || []);
  }
  async function uploadGallery(files) {
    var slug = $('#bizSlug').value; if (!slug || !currentBizId) return;
    var info = $('#galInfo'), n = 0;
    for (var i = 0; i < files.length; i++) {
      info.textContent = 'Subiendo foto ' + (i + 1) + ' de ' + files.length + '...';
      try { await sendImage(files[i], 'galeria', currentBizId); n++; } catch (e) { msg('#adminError', e.message); break; }
    }
    info.textContent = n + ' foto(s) agregada(s). El taller quedó pendiente de aprobación.';
    $('#fGalFiles').value = ''; $('#fGalCam').value = '';
    refreshGallery(slug); load();
  }

  // ---- Productos ----
  var myBiz = [], myProds = [];
  function money(n) { return n ? '$' + Number(n).toLocaleString('es-CL') : 'A consultar'; }
  async function loadProds() {
    var tb = $('#myProdBody');
    try {
      var d = await (await fetch('/api/products?mine=1&limit=100', { headers: hdr() })).json();
      myProds = d.products || [];
      var cats = Array.from(new Set(myProds.map(function (p) { return p.category; }).filter(Boolean)));
      $('#pCatList').innerHTML = cats.map(function (c) { return '<option value="' + esc(c) + '">'; }).join('');
      if (!myProds.length) { tb.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:30px;color:var(--gray-500);">Aún no tienes productos. Pulsa «Agregar producto».</td></tr>'; return; }
      tb.innerHTML = myProds.map(function (p) {
        var vis = p.status === 'active' ? (p.business_status === 'approved' ? 'Visible' : 'Pendiente (taller sin aprobar)') : 'Oculto';
        return '<tr><td><strong>' + esc(p.name) + '</strong></td><td>' + esc(p.business_name || '—') + '</td><td>' + esc(p.category || '—') + '</td>' +
          '<td>' + money(p.price) + '</td><td>' + esc(vis) + '</td>' +
          '<td><button class="btn-secondary" data-pedit="' + p.id + '" style="padding:6px 10px;font-size:0.8rem;"><i class="fas fa-edit"></i></button> ' +
          '<button class="btn-outline" data-pdel="' + p.id + '" style="padding:6px 10px;font-size:0.8rem;border-color:var(--red);color:var(--red);"><i class="fas fa-trash"></i></button></td></tr>';
      }).join('');
    } catch (e) { msg('#adminError', 'Error cargando productos: ' + e.message); }
  }
  function openProd(p) {
    if (!myBiz.length) return msg('#adminError', 'Primero publica un taller para poder agregarle productos.');
    $('#prodForm').reset();
    $('#pBiz').innerHTML = myBiz.map(function (b) { return '<option value="' + b.id + '">' + esc(b.name) + '</option>'; }).join('');
    $('#pId').value = p ? p.id : '';
    $('#prodTitle').textContent = p ? 'Editar: ' + p.name : 'Agregar producto';
    $('#pImg').value = p && p.image || ''; $('#pImgInfo').textContent = '';
    $('#pImgPrev').hidden = !(p && p.image); if (p && p.image) $('#pImgPrev').src = p.image.indexOf('static/') === 0 ? '/api/serve?key=' + encodeURIComponent(p.image) : '/img/' + p.image;
    if (p) {
      $('#pBiz').value = p.business_id; $('#pName').value = p.name || ''; $('#pDesc').value = p.description || '';
      $('#pPrice').value = p.price || ''; $('#pCat').value = p.category || ''; $('#pStatus').value = p.status || 'active';
    }
    $('#prodModal').style.display = 'flex';
  }

  async function init() {
    var user = await checkAuth(); if (!user) return;
    $('#hello').textContent = 'Hola, ' + (user.name || user.email) + '.';
    await loadCats(); await load(); await loadProds();

    $('#btnNew').addEventListener('click', function () { openModal(null); });
    $('#btnNewProd').addEventListener('click', function () { openProd(null); });
    $('#btnProdCancel').addEventListener('click', function () { $('#prodModal').style.display = 'none'; });
    $('#pImgFile').addEventListener('change', async function () {
      var f = $('#pImgFile').files[0]; if (!f) return;
      $('#pImgInfo').textContent = 'Convirtiendo a WebP y subiendo...';
      try {
        var fd = new FormData(); var w = await toWebp(f, 1200, 0.82);
        fd.append('file', w, w.name); fd.append('kind', 'producto'); fd.append('business_id', $('#pBiz').value); fd.append('keywords', $('#pName').value);
        var r = await fetch('/api/upload', { method: 'POST', headers: hdr(false), body: fd }); var d = await r.json();
        if (!r.ok) throw new Error(d.error || 'No se pudo subir');
        $('#pImg').value = d.key; $('#pImgInfo').textContent = 'Imagen cargada ✓'; $('#pImgPrev').src = d.url; $('#pImgPrev').hidden = false;
      } catch (e) { $('#pImgInfo').textContent = ''; msg('#adminError', e.message); }
    });
    $('#myProdBody').addEventListener('click', async function (ev) {
      var b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.pedit) { openProd(myProds.find(function (x) { return String(x.id) === b.dataset.pedit; })); }
      else if (b.dataset.pdel) {
        if (!confirm('¿Eliminar este producto?')) return;
        var r = await fetch('/api/products/' + b.dataset.pdel, { method: 'DELETE', headers: hdr() });
        if (!r.ok) return msg('#adminError', 'No se pudo eliminar'); msg('#adminSuccess', 'Producto eliminado'); loadProds();
      }
    });
    $('#prodForm').addEventListener('submit', async function (ev) {
      ev.preventDefault();
      var id = $('#pId').value;
      var body = { business_id: $('#pBiz').value, name: $('#pName').value, description: $('#pDesc').value, price: $('#pPrice').value,
        category: $('#pCat').value, image: $('#pImg').value, status: $('#pStatus').value };
      try {
        var res = await fetch(id ? '/api/products/' + id : '/api/products', { method: id ? 'PUT' : 'POST', headers: hdr(true), body: JSON.stringify(body) });
        var d = await res.json(); if (!res.ok) throw new Error(d.error || 'Error');
        $('#prodModal').style.display = 'none'; msg('#adminSuccess', id ? 'Producto actualizado' : 'Producto agregado'); loadProds();
      } catch (e) { msg('#adminError', e.message); }
    });
    $('#btnCancel').addEventListener('click', closeModal);
    $('#navLogout').addEventListener('click', function (e) { e.preventDefault(); localStorage.removeItem('mecanico247_token'); location.href = '/login'; });
    $('#fLogoFile').addEventListener('change', function () { uploadSingle($('#fLogoFile'), $('#fLogo'), $('#fLogoInfo'), $('#fLogoPrev'), 'logo').catch(function (e) { $('#fLogoInfo').textContent = ''; msg('#adminError', e.message); }); });
    $('#fBannerFile').addEventListener('change', function () { uploadSingle($('#fBannerFile'), $('#fBanner'), $('#fBannerInfo'), $('#fBannerPrev'), 'banner').catch(function (e) { $('#fBannerInfo').textContent = ''; msg('#adminError', e.message); }); });
    $('#fGalFiles').addEventListener('change', function (e) { uploadGallery([].slice.call(e.target.files)); });
    $('#fGalCam').addEventListener('change', function (e) { uploadGallery([].slice.call(e.target.files)); });
    $('#galGrid').addEventListener('click', async function (ev) {
      var btn = ev.target.closest('[data-delimg]'); if (!btn || !confirm('¿Eliminar esta foto?')) return;
      var r = await fetch('/api/images/' + btn.dataset.delimg, { method: 'DELETE', headers: hdr() });
      if (!r.ok) return msg('#adminError', 'No se pudo eliminar la foto');
      refreshGallery($('#bizSlug').value);
    });

    $('#myBizBody').addEventListener('click', async function (ev) {
      var e = ev.target.closest('button'); if (!e) return;
      if (e.dataset.edit) {
        var r = await fetch('/api/businesses/' + encodeURIComponent(e.dataset.edit), { headers: hdr() });
        var b = await r.json(); if (!r.ok) return msg('#adminError', b.error || 'Error'); openModal(b);
      } else if (e.dataset.del) {
        if (!confirm('¿Eliminar este taller? No se puede deshacer.')) return;
        var r2 = await fetch('/api/businesses/' + encodeURIComponent(e.dataset.del), { method: 'DELETE', headers: hdr() });
        if (!r2.ok) return msg('#adminError', 'No se pudo eliminar');
        msg('#adminSuccess', 'Taller eliminado'); load();
      }
    });

    $('#bizForm').addEventListener('submit', async function (ev) {
      ev.preventDefault();
      var slug = $('#bizSlug').value;
      var body = {
        name: $('#fName').value, categoria_slug: $('#fCat').value, short_description: $('#fShort').value,
        description: $('#fDesc').value, phone: $('#fPhone').value, whatsapp: $('#fWa').value, email: $('#fEmail').value,
        website: $('#fWeb').value, address: $('#fAddr').value, comuna: $('#fComuna').value, hours: $('#fHours').value, google_place_id: $('#fPlace').value, google_review_url: $('#fReviewUrl').value, google_profile_url: $('#fProfileUrl').value,
        logo: $('#fLogo').value || null, banner: $('#fBanner').value || null,
      };
      try {
        var res = await fetch(slug ? '/api/businesses/' + encodeURIComponent(slug) : '/api/businesses',
          { method: slug ? 'PUT' : 'POST', headers: hdr(true), body: JSON.stringify(body) });
        var d = await res.json(); if (!res.ok) throw new Error(d.error || 'Error');
        msg('#adminSuccess', 'Guardado. Tu taller está pendiente de aprobación.'); load();
        if (!slug && d.slug) { var nb = await (await fetch('/api/businesses/' + encodeURIComponent(d.slug), { headers: hdr() })).json(); openModal(nb); msg('#adminSuccess', 'Taller creado. Ahora puedes agregar la galería de fotos.'); }
        else closeModal();
      } catch (e) { msg('#adminError', e.message); }
    });
  }
  init();
})();
