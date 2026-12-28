/* videos.js — Solapas Fotos y Videos en la galería de la ficha de un negocio.
   Muestra las portadas de los más nuevos; YouTube se carga recién al tocar uno. Sin videos, la galería queda solo con fotos. */
(function () {
  'use strict';
  const crea = (tag, at, texto) => {
    const e = document.createElement(tag);
    Object.keys(at || {}).forEach((k) => e.setAttribute(k, at[k]));
    if (texto) e.textContent = texto;
    return e;
  };
  window.M247Videos = function (slug) {
    const galeria = document.getElementById('bGaleria'), fotos = document.getElementById('bFotos'), caja = document.getElementById('bVideos');
    if (!galeria || !fotos || !caja) return;
    fetch('/api/videos/' + encodeURIComponent(slug)).then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (!d || !d.videos || !d.videos.length) return;
      const visor = crea('div', { class: 'video-visor' });
      visor.hidden = true;
      const cerrar = () => { visor.replaceChildren(); visor.hidden = true; };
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
      const ir = crea('a', { class: 'btn-outline', target: '_blank', rel: 'noopener', href: d.canal ? 'https://www.youtube.com/channel/' + d.canal : 'https://www.youtube.com/playlist?list=' + encodeURIComponent(d.lista) });
      ir.append(crea('i', { class: 'fab fa-youtube', 'aria-hidden': 'true' }), d.canal ? ' Ir al canal de YouTube' : ' Ver todos en YouTube');
      caja.append(visor, lista, ir);

      const h = galeria.querySelector('h2'), nFotos = fotos.querySelectorAll('.gallery-item').length;
      if (!nFotos) { // Solo videos: sin solapas
        h.replaceChildren(crea('i', { class: 'fab fa-youtube' }), ' Videos');
        fotos.hidden = true; caja.hidden = false; galeria.hidden = false;
        return;
      }
      const barra = crea('div', { class: 'solapas', role: 'tablist', 'aria-label': 'Galería' });
      const partes = [[fotos, 'fas fa-camera', 'Fotos', nFotos], [caja, 'fab fa-youtube', 'Videos', d.videos.length]].map(([panel, icono, texto, n]) => {
        const s = crea('button', { type: 'button', class: 'solapa', role: 'tab', id: panel.id + 'Solapa', 'aria-controls': panel.id });
        s.append(crea('i', { class: icono, 'aria-hidden': 'true' }), ' ' + texto + ' ', crea('span', { class: 'solapa-n' }, String(n)));
        panel.setAttribute('role', 'tabpanel'); panel.setAttribute('aria-labelledby', s.id);
        barra.append(s);
        return { s, panel };
      });
      const abrir = (cual) => {
        partes.forEach((p, i) => { p.panel.hidden = i !== cual; p.s.setAttribute('aria-selected', String(i === cual)); p.s.tabIndex = i === cual ? 0 : -1; });
        if (cual !== 1) cerrar(); // Al volver a las fotos, el video se detiene
      };
      partes.forEach((p, i) => {
        p.s.addEventListener('click', () => abrir(i));
        p.s.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { abrir(1 - i); partes[1 - i].s.focus(); } });
      });
      const n = h.querySelector('.detail-count-badge');
      if (n) n.remove(); // El número pasa a cada solapa
      h.after(barra);
      abrir(0);
    }).catch(() => { /* sin videos, la ficha sigue igual */ });
  };
})();
