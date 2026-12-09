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
    $('#fLogo').value = b && b.logo || ''; $('#fBanner').value = b && b.banner || '';
    $('#fLogoInfo').textContent = b && b.logo ? 'Ya hay un logo cargado (sube otro para reemplazarlo).' : '';
    $('#fBannerInfo').textContent = b && b.banner ? 'Ya hay un banner cargado (sube otro para reemplazarlo).' : '';
    if (b) {
      $('#fName').value = b.name || ''; $('#fCat').value = b.categoria_slug || ''; $('#fShort').value = b.short_description || '';
      $('#fDesc').value = b.description || ''; $('#fPhone').value = b.phone || ''; $('#fWa').value = b.whatsapp || '';
      $('#fEmail').value = b.email || ''; $('#fWeb').value = b.website || ''; $('#fAddr').value = b.address || '';
      $('#fComuna').value = b.comuna || ''; $('#fHours').value = b.hours || '';
    }
    $('#bizModal').style.display = 'flex';
  }
  function closeModal() { $('#bizModal').style.display = 'none'; }

  async function upload(fileInput, hidden, info) {
    var f = fileInput.files[0];
    if (!f) return;
    info.textContent = 'Subiendo...';
    var fd = new FormData(); fd.append('file', f);
    var r = await fetch('/api/upload', { method: 'POST', headers: hdr(false), body: fd });
    var d = await r.json();
    if (!r.ok) { info.textContent = ''; throw new Error(d.error || 'No se pudo subir la imagen'); }
    hidden.value = d.key; info.textContent = 'Imagen cargada ✓';
  }

  async function init() {
    var user = await checkAuth(); if (!user) return;
    $('#hello').textContent = 'Hola, ' + (user.name || user.email) + '.';
    await loadCats(); await load();

    $('#btnNew').addEventListener('click', function () { openModal(null); });
    $('#btnCancel').addEventListener('click', closeModal);
    $('#navLogout').addEventListener('click', function (e) { e.preventDefault(); localStorage.removeItem('mecanico247_token'); location.href = '/login'; });
    $('#fLogoFile').addEventListener('change', function () { upload($('#fLogoFile'), $('#fLogo'), $('#fLogoInfo')).catch(function (e) { msg('#adminError', e.message); }); });
    $('#fBannerFile').addEventListener('change', function () { upload($('#fBannerFile'), $('#fBanner'), $('#fBannerInfo')).catch(function (e) { msg('#adminError', e.message); }); });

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
        website: $('#fWeb').value, address: $('#fAddr').value, comuna: $('#fComuna').value, hours: $('#fHours').value,
        logo: $('#fLogo').value || null, banner: $('#fBanner').value || null,
      };
      try {
        var res = await fetch(slug ? '/api/businesses/' + encodeURIComponent(slug) : '/api/businesses',
          { method: slug ? 'PUT' : 'POST', headers: hdr(true), body: JSON.stringify(body) });
        var d = await res.json(); if (!res.ok) throw new Error(d.error || 'Error');
        closeModal(); msg('#adminSuccess', 'Guardado. Tu taller está pendiente de aprobación.'); load();
      } catch (e) { msg('#adminError', e.message); }
    });
  }
  init();
})();
