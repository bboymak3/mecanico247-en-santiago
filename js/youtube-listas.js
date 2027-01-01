/* Botón flotante de YouTube + ventana con los videos de la lista del negocio.
   La ventana muestra un carrusel deslizable de portadas en 4:3; al tocar una, el video se reproduce arriba.
   Archivo único, sin dependencias. Solo agrega elementos nuevos con prefijo "ytl-".
   Uso: <script src="/youtube-lista.js" data-lista="ID_DE_LA_LISTA" defer></script>
   Opcionales: data-abajo="96" (px desde abajo), data-lado="izquierda|derecha",
   data-encima="selector CSS" (se pone justo encima de ese botón flotante si está visible),
   data-api="https://..." (de dónde lee la lista de videos). */
/* Variante del directorio: la ventana muestra TODAS las listas del canal, una pestaña por negocio.
   Lee /api/listas y /api/lista/<id> del mismo sitio. Uso: <script src="/js/youtube-listas.js" defer></script> */
(function () {
  if (window.__ytlListo) return; window.__ytlListo = true;
  var yo = document.currentScript;
  var lista = '';
  var abajo = parseInt((yo.getAttribute('data-abajo') || '96'), 10) || 96;
  var lado = yo.getAttribute('data-lado') === 'derecha' ? 'right' : 'left';
  var encima = yo.getAttribute('data-encima') || '';
  var api = (yo.getAttribute('data-api') || '').replace(/\/+$/, '');
  var css =
    '.ytl-btn{position:fixed;' + lado + ':16px;bottom:' + abajo + 'px;z-index:9990;width:54px;height:54px;border-radius:50%;border:0;padding:0;background:#ff0000;color:#fff;box-shadow:0 6px 18px rgba(0,0,0,.28);display:flex;align-items:center;justify-content:center;cursor:pointer}' +
    '.ytl-btn svg{width:28px;height:28px}' +
    '.ytl-fondo{position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.55);display:none;align-items:flex-end;justify-content:center}' +
    '.ytl-fondo.ytl-abierto{display:flex}' +
    '.ytl-hoja{background:#fff;color:#111;width:100%;max-width:560px;max-height:94vh;overflow:auto;border-radius:20px 20px 0 0;padding:12px 16px 18px;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-align:center;box-sizing:border-box}' +
    '@media(min-width:700px){.ytl-fondo{align-items:center}.ytl-hoja{border-radius:20px}}' +
    '.ytl-raya{width:40px;height:5px;border-radius:3px;background:#ccc;margin:0 auto 10px}' +
    '.ytl-hoja h2{font-size:19px;line-height:1.3;margin:0 0 4px;color:#111;font-weight:700}' +
    '.ytl-hoja p{font-size:14px;color:#555;margin:0 0 10px}' +
    '.ytl-video{position:relative;width:100%;padding-top:56.25%;background:#000;border-radius:12px;overflow:hidden;margin:0 0 6px}' +
    '.ytl-video iframe,.ytl-video img{position:absolute;inset:0;width:100%;height:100%;border:0;object-fit:cover}' +
    '.ytl-jugar{position:absolute;inset:0;border:0;background:none;cursor:pointer;display:flex;align-items:center;justify-content:center}' +
    '.ytl-jugar span{width:68px;height:48px;border-radius:12px;background:#ff0000;display:flex;align-items:center;justify-content:center}' +
    '.ytl-jugar span:after{content:"";border-style:solid;border-width:10px 0 10px 18px;border-color:transparent transparent transparent #fff;margin-left:4px}' +
    '.ytl-titulo{font-size:14px;font-weight:600;color:#222;text-align:left;margin:0 2px 10px;min-height:18px}' +
    '.ytl-carrusel{position:relative;margin:0 -4px 12px}' +
    '.ytl-pista{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;-webkit-overflow-scrolling:touch;padding:2px 4px 8px;scrollbar-width:thin}' +
    '.ytl-item{flex:0 0 42%;max-width:180px;scroll-snap-align:start;border:0;padding:0;background:none;cursor:pointer;text-align:left;color:#222}' +
    '.ytl-item .ytl-portada{position:relative;width:100%;padding-top:75%;border-radius:10px;overflow:hidden;background:#ddd;outline:3px solid transparent;outline-offset:-3px}' +
    '.ytl-item .ytl-portada img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}' +
    '.ytl-item.ytl-activo .ytl-portada{outline-color:#ff0000}' +
    '.ytl-item small{display:block;font-size:12px;line-height:1.3;margin-top:5px;max-height:3.9em;overflow:hidden}' +
    '.ytl-flecha{position:absolute;top:30%;width:34px;height:34px;border-radius:50%;border:0;background:rgba(0,0,0,.6);color:#fff;font-size:20px;line-height:34px;cursor:pointer;display:none;z-index:1}' +
    '@media(hover:hover){.ytl-flecha{display:block}}' +
    '.ytl-izq{left:6px}.ytl-der{right:6px}' +
    '.ytl-ir{display:block;background:#ff0000;color:#fff!important;text-decoration:none;font-weight:700;padding:13px;border-radius:14px;font-size:16px}' +
    '.ytl-listas{display:flex;gap:8px;overflow-x:auto;-webkit-overflow-scrolling:touch;padding:2px 2px 10px;margin:0 -2px 4px;scrollbar-width:thin}' +
    '.ytl-chip{flex:0 0 auto;border:1px solid #ddd;background:#f4f4f4;color:#222;border-radius:999px;padding:7px 12px;font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap}' +
    '.ytl-chip.ytl-sel{background:#ff0000;border-color:#ff0000;color:#fff}' +
    '.ytl-cerrar{margin-top:8px;background:none;border:0;color:#555;font-size:15px;padding:8px 16px;cursor:pointer}';
  var icono = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z"/></svg>';
  function el(tag, cls) { var e = document.createElement(tag); if (cls) e.className = cls; return e; }
  function montar() {
    var s = el('style'); s.textContent = css; document.head.appendChild(s);
    var b = el('button', 'ytl-btn'); b.type = 'button';
    b.setAttribute('aria-label', 'Ver nuestros trabajos en video'); b.title = 'Nuestros videos'; b.innerHTML = icono;
    var f = el('div', 'ytl-fondo'); f.setAttribute('aria-hidden', 'true');
    f.innerHTML = '<div class="ytl-hoja" role="dialog" aria-modal="true" aria-label="Nuestros trabajos en video"><div class="ytl-raya"></div>' +
      '<h2>Trabajos en video de nuestros talleres</h2><p>Elige un negocio y desliza para ver sus videos.</p>' +
      '<div class="ytl-listas" role="tablist" aria-label="Listas de videos"></div>' +
      '<div class="ytl-video"></div><div class="ytl-titulo"></div>' +
      '<div class="ytl-carrusel"><button type="button" class="ytl-flecha ytl-izq" aria-label="Videos anteriores">&#8249;</button>' +
      '<div class="ytl-pista"></div><button type="button" class="ytl-flecha ytl-der" aria-label="Más videos">&#8250;</button></div>' +
      '<a class="ytl-ir" href="https://www.youtube.com/" target="_blank" rel="noopener">Ver esta lista en YouTube</a>' +
      '<button type="button" class="ytl-cerrar">Cerrar</button></div>';
    var caja = f.querySelector('.ytl-video'), titulo = f.querySelector('.ytl-titulo'),
      pista = f.querySelector('.ytl-pista'), carrusel = f.querySelector('.ytl-carrusel'), foco = null,
      videos = null, actual = -1, listas = null, cache = {}, fila = f.querySelector('.ytl-listas'), ir = f.querySelector('.ytl-ir'), pedido = 0;
    function portadaGrande(i) {
      var v = videos[i]; actual = i; caja.innerHTML = '';
      var im = el('img'); im.alt = ''; im.src = 'https://i.ytimg.com/vi/' + v.id + '/hqdefault.jpg'; caja.appendChild(im);
      var j = el('button', 'ytl-jugar'); j.type = 'button'; j.setAttribute('aria-label', 'Reproducir ' + v.titulo);
      j.innerHTML = '<span></span>'; j.addEventListener('click', function () { reproducir(i); }); caja.appendChild(j);
      titulo.textContent = v.titulo;
      marcar(i);
    }
    function reproducir(i) {
      var v = videos[i]; actual = i; caja.innerHTML = '';
      var fr = el('iframe'); fr.title = v.titulo || 'Video';
      fr.src = 'https://www.youtube-nocookie.com/embed/' + v.id + '?autoplay=1&rel=0&playsinline=1&list=' + lista;
      fr.allow = 'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture'; fr.allowFullscreen = true;
      caja.appendChild(fr); titulo.textContent = v.titulo; marcar(i);
    }
    function marcar(i) {
      var items = pista.children;
      for (var k = 0; k < items.length; k++) items[k].classList.toggle('ytl-activo', k === i);
    }
    function sinCarrusel() {
      if (!lista) return;
      carrusel.style.display = 'none'; titulo.style.display = 'none';
      caja.innerHTML = '';
      var fr = el('iframe'); fr.title = 'Lista de videos en YouTube';
      fr.src = 'https://www.youtube-nocookie.com/embed/videoseries?list=' + lista + '&rel=0&playsinline=1';
      fr.allow = 'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture'; fr.allowFullscreen = true;
      caja.appendChild(fr);
    }
    function armar() {
      carrusel.style.display = ''; titulo.style.display = '';
      pista.innerHTML = ''; pista.scrollLeft = 0;
      videos.forEach(function (v, i) {
        var it = el('button', 'ytl-item'); it.type = 'button';
        var po = el('span', 'ytl-portada'); po.style.display = 'block';
        var im = el('img'); im.loading = 'lazy'; im.alt = ''; im.src = 'https://i.ytimg.com/vi/' + v.id + '/hqdefault.jpg';
        po.appendChild(im); it.appendChild(po);
        var t = el('small'); t.textContent = v.titulo; it.appendChild(t);
        it.addEventListener('click', function () { reproducir(i); });
        pista.appendChild(it);
      });
      portadaGrande(0);
    }
    function elegir(k) {
      var l = listas[k]; lista = l.lista; videos = null; actual = -1;
      ir.href = 'https://www.youtube.com/playlist?list=' + lista;
      for (var n = 0; n < fila.children.length; n++) {
        fila.children[n].classList.toggle('ytl-sel', n === k);
        fila.children[n].setAttribute('aria-selected', n === k ? 'true' : 'false');
      }
      if (cache[lista]) { videos = cache[lista]; armar(); return; }
      var yoPido = ++pedido, esta = lista;
      caja.innerHTML = ''; pista.innerHTML = ''; titulo.textContent = '';
      fetch(api + '/api/lista/' + encodeURIComponent(esta)).then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (yoPido !== pedido) return;
          var vs = d && d.videos ? d.videos.filter(function (v) { return /^[\w-]{11}$/.test(v.id); }) : [];
          if (!vs.length) { sinCarrusel(); return; }
          videos = cache[esta] = vs.map(function (v) { return { id: v.id, titulo: String(v.titulo || '') }; }); armar();
        }).catch(function () { if (yoPido === pedido) sinCarrusel(); });
    }
    function cargar() {
      if (listas) { if (videos && actual < 0) portadaGrande(0); return; }
      listas = [];
      fetch(api + '/api/listas').then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          listas = (d && d.listas ? d.listas : []).filter(function (l) { return /^PL[\w-]{8,40}$/.test(l.lista); });
          if (!listas.length) { listas = null; fila.style.display = 'none'; f.querySelector('p').textContent = 'No pudimos cargar los videos ahora. Intenta de nuevo.'; return; }
          fila.innerHTML = '';
          listas.forEach(function (l, k) {
            var c = el('button', 'ytl-chip'); c.type = 'button'; c.setAttribute('role', 'tab');
            c.textContent = String(l.nombre || '').slice(0, 40);
            c.addEventListener('click', function () { elegir(k); });
            fila.appendChild(c);
          });
          elegir(0);
        }).catch(function () { listas = null; });
    }
    function abrir() {
      foco = document.activeElement;
      f.classList.add('ytl-abierto'); f.setAttribute('aria-hidden', 'false');
      cargar(); f.querySelector('.ytl-cerrar').focus();
    }
    function cerrar() {
      f.classList.remove('ytl-abierto'); f.setAttribute('aria-hidden', 'true');
      if (videos) portadaGrande(actual < 0 ? 0 : actual); else caja.innerHTML = '';
      if (foco && foco.focus) foco.focus();
    }
    f.querySelector('.ytl-izq').addEventListener('click', function () { pista.scrollBy({ left: -pista.clientWidth * 0.8, behavior: 'smooth' }); });
    f.querySelector('.ytl-der').addEventListener('click', function () { pista.scrollBy({ left: pista.clientWidth * 0.8, behavior: 'smooth' }); });
    b.addEventListener('click', abrir);
    f.addEventListener('click', function (e) { if (e.target === f || e.target.classList.contains('ytl-cerrar')) cerrar(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && f.classList.contains('ytl-abierto')) cerrar(); });
    document.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('[data-abrir-youtube]'); if (t) { e.preventDefault(); abrir(); } });
    document.body.appendChild(b); document.body.appendChild(f);
    function ubicar() {
      var y = abajo;
      if (encima) {
        var els = document.querySelectorAll(encima);
        for (var k = 0; k < els.length; k++) {
          var r = els[k].getBoundingClientRect();
          if (r.width && r.height && getComputedStyle(els[k]).visibility !== 'hidden') {
            y = Math.max(y, Math.round(window.innerHeight - r.top + 12));
          }
        }
      }
      b.style.bottom = y + 'px';
    }
    ubicar(); window.addEventListener('resize', ubicar); setTimeout(ubicar, 800); setTimeout(ubicar, 2500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar); else montar();
})();
