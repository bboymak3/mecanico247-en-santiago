/* videos.js — Videos de YouTube en la ficha de un negocio.
   Muestra las portadas de los más nuevos; YouTube se carga recién al tocar uno. Sin videos, la sección no aparece. */
(function () {
  'use strict';
  const crea = (tag, at, texto) => {
    const e = document.createElement(tag);
    Object.keys(at || {}).forEach((k) => e.setAttribute(k, at[k]));
    if (texto) e.textContent = texto;
    return e;
  };
  window.M247Videos = function (slug) {
    const caja = document.getElementById('bVideos');
    if (!caja) return;
    fetch('/api/videos/' + encodeURIComponent(slug)).then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (!d || !d.videos || !d.videos.length) return;
      const h = crea('h2');
      h.append(crea('i', { class: 'fab fa-youtube' }), ' Videos');
      const visor = crea('div', { class: 'video-visor' });
      visor.hidden = true;
      const lista = crea('div', { class: 'video-grid' });
      d.videos.forEach((v) => {
        const b = crea('button', { type: 'button', class: 'video-item' });
        const foto = crea('span', { class: 'video-foto' });
        foto.append(crea('img', { src: 'https://i.ytimg.com/vi/' + v.id + '/hqdefault.jpg', alt: '', loading: 'lazy' }), crea('i', { class: 'fas fa-play', 'aria-hidden': 'true' }));
        b.append(foto, crea('span', { class: 'video-titulo' }, v.titulo));
        b.addEventListener('click', () => {
          visor.replaceChildren(crea('iframe', {
            src: 'https://www.youtube-nocookie.com/embed/' + v.id + '?list=' + encodeURIComponent(d.lista) + '&autoplay=1&rel=0&playsinline=1',
            title: v.titulo, allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowfullscreen: '', referrerpolicy: 'strict-origin-when-cross-origin',
          }));
          visor.hidden = false;
          visor.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
        lista.append(b);
      });
      const todos = crea('a', { class: 'btn-outline', href: 'https://www.youtube.com/playlist?list=' + encodeURIComponent(d.lista), target: '_blank', rel: 'noopener' }, 'Ver todos en YouTube');
      caja.append(h, visor, lista, todos);
      caja.hidden = false;
    }).catch(() => { /* sin videos, la ficha sigue igual */ });
  };
})();
