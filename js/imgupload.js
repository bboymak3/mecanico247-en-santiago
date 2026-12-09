/* imgupload.js — Convierte a WebP en el navegador y sube a R2 (/api/upload). Usado por el panel admin. */
(function () {
  'use strict';
  var SIZES = { logo: [800, 0.85], banner: [1920, 0.82], galeria: [1600, 0.8], producto: [1200, 0.82] };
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
    } catch (e) { /* se sube el original */ }
    return file;
  }
  async function send(file, kind, bizId, keywords, token) {
    var sz = SIZES[kind] || SIZES.galeria;
    var f = await toWebp(file, sz[0], sz[1]);
    var fd = new FormData();
    fd.append('file', f, f.name); fd.append('kind', kind); fd.append('keywords', keywords || 'taller mecanico santiago');
    if (bizId) fd.append('business_id', bizId);
    var r = await fetch('/api/upload', { method: 'POST', headers: { 'Authorization': 'Bearer ' + token }, body: fd });
    var d = await r.json();
    if (!r.ok) throw new Error(d.error || 'No se pudo subir la imagen');
    return d;
  }
  window.M247Img = { toWebp: toWebp, send: send };
})();
