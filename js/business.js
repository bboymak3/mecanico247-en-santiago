(function() {
'use strict';
/* business.js — Ficha de negocio estilo en-santiago.com con CSS mecanico247
   Estructura: header (banner+logo+meta) → acciones → galería → descripción
   → servicios → info contacto → productos → similares */

function getQueryParam(name) { return new URLSearchParams(window.location.search).get(name); }
function getSlug() {
  // 1) Query param ?slug=X (formato antiguo /X)
  const fromQuery = getQueryParam('slug');
  if (fromQuery) return fromQuery;
  // 2) Extraer del path (formato limpio /gruas-en-santiago)
  const path = window.location.pathname;
  const segments = path.split('/').filter(Boolean);
  // Si el path tiene 1 segmento y no es una ruta conocida, es un slug
  if (segments.length === 1) {
    const slug = segments[0];
    const reserved = ['search','marketplace','login','admin','business','api','css','js','images','servicios','blog','comunas','vehiculos','cuenta','img','manifest.json','favicon.svg','favicon.png'];
    if (!reserved.includes(slug)) return slug;
  }
  return null;
}
function escapeHtml(s) { if (s === null || s === undefined) return ''; return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c])); }
function formatPrice(p) { if (!p) return ''; const n = typeof p === 'number' ? p : parseInt(p, 10); return isNaN(n) ? p : '$' + n.toLocaleString('es-CL'); }
function normalizeWa(wa) {
  if (!wa) return '';
  const digits = String(wa).replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('56')) return digits;
  if (digits.startsWith('9') && digits.length === 9) return '56' + digits;
  return '56' + digits;
}

async function initBusiness() {
  const slug = getSlug();
  if (!slug) { window.location.href = '/search'; return; }

  try {
    const res = await fetch('/api/businesses/' + encodeURIComponent(slug));
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'No encontrado');
    }
    const b = await res.json();
    document.title = b.name + ' — Mecánico247 En Santiago';
    const metaDesc = document.getElementById('metaDescription');
    if (metaDesc && b.short_description) metaDesc.setAttribute('content', b.short_description.slice(0, 160));

    const services = Array.isArray(b.services) ? b.services : (b.services ? JSON.parse(b.services) : []);
    const products = b.products || [];
    // Oculta variantes -640/-960 si existe la versión base (evita fotos repetidas)
    const images = (b.images || []).filter((im, _i, all) => {
      const m = /^(.*)-(640|960)\.webp$/.exec(im.r2_key || '');
      return !(m && all.some(o => o.r2_key === m[1] + '.webp'));
    });
    // Fotos y productos: se ven los primeros 24 y el botón muestra los demás
    const VER = 24;
    const verMas = (n) => n > VER ? `<button type="button" class="btn-outline ver-mas">Ver más (${n - VER})</button>` : '';
    // Landings de servicio que ofrece este negocio (js/servicios-data.js)
    const landings = (window.M247_SERVICIOS || []).filter(x => (x.negocios || []).indexOf(b.slug) !== -1);

    const waNum = (() => { const d = String(b.whatsapp || b.phone || '').replace(/[^0-9]/g, ''); return d ? (d.indexOf('56') === 0 ? d : '56' + d) : ''; })();
    const telNum = String(b.phone || b.whatsapp || '').replace(/[^0-9+]/g, '');
    const waUrl = (txt) => waNum ? 'https://wa.me/' + waNum + '?text=' + encodeURIComponent(txt) : '';
    // Construir HTML completo
    $('#detailWrap').innerHTML = `
      <!-- HEADER: banner + logo + meta -->
      <div class="detail-header">
        <div class="detail-banner" style="${b.banner ? `background-image:url('/api/serve?key=${encodeURIComponent(b.banner)}')` : `background:linear-gradient(135deg,var(--gray-900),var(--black));`}">
        </div>
        <div class="detail-info">
          <div class="detail-info-grid">
            <div class="detail-logo-wrap">
              ${b.logo ? `<img src="/api/serve?key=${encodeURIComponent(b.logo)}" alt="${escapeHtml(b.name)}" class="detail-logo">` : `<div class="detail-logo detail-logo-placeholder"><i class="fas fa-wrench"></i></div>`}
            </div>
            <div class="detail-info-main">
              <div class="detail-category">${escapeHtml(b.categoria_nombre || b.categoria_slug || 'Taller Mecánico')}</div>
              <h1 class="detail-title">${escapeHtml(b.name)}</h1>
              ${b.short_description ? `<p class="detail-short-desc">${escapeHtml(b.short_description)}</p>` : ''}
              <div class="detail-meta">
                ${b.comuna ? `<span><i class="fas fa-map-marker-alt"></i> ${escapeHtml(b.comuna)}, ${escapeHtml(b.ciudad || 'Santiago')}</span>` : ''}
                ${b.phone ? `<span><i class="fas fa-phone"></i> ${escapeHtml(b.phone)}</span>` : ''}
                ${b.email ? `<span><i class="fas fa-envelope"></i> <a href="mailto:${escapeHtml(b.email)}">${escapeHtml(b.email)}</a></span>` : ''}
                ${b.hours ? `<span><i class="fas fa-clock"></i> ${escapeHtml(b.hours)}</span>` : ''}
                ${b.views ? `<span><i class="fas fa-eye"></i> ${b.views} visitas</span>` : ''}
              </div>
            </div>
          </div>
          <div class="detail-actions">
            ${telNum ? `<a href="tel:${telNum.charAt(0) === '+' ? telNum : '+' + (telNum.indexOf('56') === 0 ? telNum : '56' + telNum)}" class="btn-call btn-large"><i class="fas fa-phone"></i> Llamar</a>` : ''}
            ${waNum ? `<a href="${waUrl('Hola, vi ' + b.name + ' en Mecánico247 y quiero hacer una consulta.')}" target="_blank" rel="noopener" class="btn-whatsapp btn-large"><i class="fab fa-whatsapp"></i> WhatsApp</a>` : ''}
            ${b.website ? `<a href="${escapeHtml(b.website)}" target="_blank" rel="noopener" class="btn-outline btn-large"><i class="fas fa-globe"></i> Sitio web</a>` : ''}
          </div>
        </div>
      </div>

      ${b.description ? `
        <div class="detail-section">
          <h2><i class="fas fa-info-circle"></i> Sobre el taller</h2>
          <p class="detail-description">${escapeHtml(b.description)}</p>
        </div>
      ` : ''}

      ${landings.length ? `
        <div class="detail-section">
          <h2><i class="fas fa-list-check"></i> Servicios <span class="detail-count-badge">${landings.length}</span></h2>
          <div class="services-grid">
            ${landings.map(x => `
              <a class="service-item" href="/servicios/${encodeURIComponent(x.slug)}">
                <i class="fas fa-circle-check service-check"></i>
                <span>${escapeHtml(x.name)}</span>
              </a>
            `).join('')}
          </div>
        </div>
      ` : services.length ? `
        <div class="detail-section">
          <h2><i class="fas fa-list-check"></i> Servicios</h2>
          <div class="services-grid">
            ${services.map(s => `
              <div class="service-item">
                <i class="fas fa-circle-check service-check"></i>
                <span>${escapeHtml(s)}</span>
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}

      <div class="detail-section" id="gReviews" hidden></div>

      <!-- Galería: si el negocio tiene videos, js/videos.js agrega las solapas Fotos y Videos -->
      <div class="detail-section" id="bGaleria"${images.length ? '' : ' hidden'}>
        <h2><i class="fas fa-images"></i> Galería <span class="detail-count-badge">${images.length}</span></h2>
        <div id="bFotos">
          <div class="gallery-grid">
            ${images.map((im, idx) => `
              <div class="gallery-item"${idx >= VER ? ' hidden' : ''} data-full="/api/serve?key=${encodeURIComponent(im.r2_key)}">
                <img src="/api/serve?key=${encodeURIComponent(im.r2_key)}" alt="${escapeHtml(b.name)} - foto ${idx + 1}" loading="lazy">
              </div>
            `).join('')}
          </div>
          ${verMas(images.length)}
        </div>
        <div id="bVideos" hidden></div>
      </div>

      <div class="detail-section detail-contact-section">
        <h2><i class="fas fa-address-card"></i> Contacto y ubicación</h2>
        <div class="contact-grid">
          <div class="contact-item">
            <div class="contact-icon"><i class="fas fa-phone"></i></div>
            <div>
              <div class="contact-label">Teléfono</div>
              <div class="contact-value">${b.phone ? escapeHtml(b.phone) : '<span class="muted">No disponible</span>'}</div>
            </div>
          </div>
          <div class="contact-item">
            <div class="contact-icon"><i class="fas fa-envelope"></i></div>
            <div>
              <div class="contact-label">Email</div>
              <div class="contact-value">${b.email ? `<a href="mailto:${escapeHtml(b.email)}">${escapeHtml(b.email)}</a>` : '<span class="muted">No disponible</span>'}</div>
            </div>
          </div>
          <div class="contact-item">
            <div class="contact-icon"><i class="fas fa-map-marker-alt"></i></div>
            <div>
              <div class="contact-label">Dirección</div>
              <div class="contact-value">${b.address ? escapeHtml(b.address) : '<span class="muted">No disponible</span>'}<br><small>${escapeHtml(b.comuna || '')}${b.comuna && b.ciudad ? ', ' : ''}${escapeHtml(b.ciudad || '')}</small></div>
            </div>
          </div>
          <div class="contact-item">
            <div class="contact-icon"><i class="fas fa-clock"></i></div>
            <div>
              <div class="contact-label">Horario</div>
              <div class="contact-value">${b.hours ? escapeHtml(b.hours) : '<span class="muted">Consultar</span>'}</div>
            </div>
          </div>
          <div class="contact-item">
            <div class="contact-icon"><i class="fas fa-globe"></i></div>
            <div>
              <div class="contact-label">Sitio web</div>
              <div class="contact-value">${b.website ? `<a href="${escapeHtml(b.website)}" target="_blank" rel="noopener">${escapeHtml(b.website.replace(/^https?:\/\//, ''))}</a>` : '<span class="muted">No disponible</span>'}</div>
            </div>
          </div>
        </div>
      </div>

      ${products.length ? `
        <div class="detail-section">
          <h2><i class="fas fa-tag"></i> Productos <span class="detail-count-badge">${products.length}</span></h2>
          <div class="grid grid-products">
            ${products.map((p, idx) => `
              <article class="product-card"${idx >= VER ? ' hidden' : ''}>
                <div class="product-card-img" style="${p.image ? `background-image:url('/api/serve?key=${encodeURIComponent(p.image)}')` : ''}"></div>
                <div class="product-card-body">
                  <div class="product-card-title">${escapeHtml(p.name)}</div>
                  ${p.description ? `<div style="font-size:0.8rem;color:var(--gray-500);margin-bottom:6px;">${escapeHtml(p.description)}</div>` : ''}
                  ${p.price ? `<div class="product-card-price">${formatPrice(p.price)}</div>` : '<div class="product-card-price" style="font-size:0.95rem;color:var(--gray-600)">Precio a consultar</div>'}
                  ${waNum ? `<a class="btn-whatsapp" style="margin-top:10px" href="${waUrl('Hola, vi el producto "' + p.name + '" en Mecánico247 y quiero consultar disponibilidad y precio.')}" target="_blank" rel="noopener"><i class="fab fa-whatsapp"></i> Contactar por WhatsApp</a>` : ''}
                </div>
              </article>
            `).join('')}
          </div>
          ${verMas(products.length)}
        </div>
      ` : ''}

      <div class="detail-back">
        <a href="https://ensantiago.mecanico247.com/search/" class="btn-secondary"><i class="fas fa-arrow-left"></i> Volver al directorio</a>
        <a href="/" class="btn-outline"><i class="fas fa-home"></i> Inicio</a>
      </div>
    `;

    // "Ver más" muestra las fotos o los productos que faltan
    $$('.ver-mas').forEach(btn => btn.addEventListener('click', () => {
      Array.from(btn.previousElementSibling.children).forEach(x => { x.hidden = false; });
      btn.remove();
    }));

    // Videos de YouTube del negocio (js/videos.js). Si no tiene, la galería queda solo con fotos.
    if (window.M247Videos) window.M247Videos(b.slug);

    // Cargar negocios similares (misma categoría)
    if (b.categoria_slug) {
      try {
        const simRes = await fetch('/api/businesses?categoria=' + encodeURIComponent(b.categoria_slug) + '&limit=4');
        const simData = await simRes.json();
        const simBiz = (simData.businesses || []).filter(x => x.slug !== slug).slice(0, 4);
        if (simBiz.length) {
          const simSection = document.createElement('div');
          simSection.className = 'detail-section detail-similar-section';
          simSection.innerHTML = `
            <h2><i class="fas fa-store"></i> Negocios similares</h2>
            <div class="grid grid-cards">
              ${simBiz.map(s => `
                <article class="business-card">
                  <div class="business-card-img" style="${s.logo ? `background-image:url('/api/serve?key=${encodeURIComponent(s.logo)}')` : ''}"></div>
                  <div class="business-card-body">
                    <div class="business-card-category">${escapeHtml(s.categoria_nombre || s.categoria_slug || '')}</div>
                    <a href="/${encodeURIComponent(s.slug)}" class="business-card-title">${escapeHtml(s.name)}</a>
                    <p class="business-card-desc">${escapeHtml(s.short_description || s.description || '')}</p>
                    <div class="business-card-meta">
                      ${s.comuna ? `<span><i class="fas fa-map-marker-alt"></i> ${escapeHtml(s.comuna)}</span>` : ''}
                    </div>
                    <a href="/${encodeURIComponent(s.slug)}" class="btn-secondary" style="margin-top:8px;"><i class="fas fa-eye"></i> Ver ficha</a>
                  </div>
                </article>
              `).join('')}
            </div>
          `;
          $('#detailWrap').appendChild(simSection);
        }
      } catch (e) { /* silent */ }
    }

    // Reseñas de Google (si el taller tiene Place ID y la API está configurada)
    if (b.google_place_id || b.google_review_url || b.google_profile_url || b.google_rating) {
      fetch('/api/reviews/' + encodeURIComponent(b.slug)).then(r => r.json()).then(g => {
        const box = document.getElementById('gReviews');
        if (!box || !g) return;
        if (!g.available && g.linksOnly) {
          box.innerHTML = `<h2><i class="fab fa-google"></i> Reseñas en Google</h2>
            ${g.rating ? `<p class="g-manual" style="font-size:1.1rem;margin-bottom:8px;"><strong>${Number(g.rating).toFixed(1)}</strong> <span style="color:#f5b301">★</span> · ${Number(g.total || 0)} opiniones en Google${g.asOf ? ` <small style="color:var(--gray-600)">(consultado el ${(() => { const [y, m, d] = g.asOf.split('-'); return d + '/' + m + '/' + y; })()})</small>` : ''}</p>` : ''}
            <p style="color:var(--gray-600);margin-bottom:12px;">Mira lo que opinan los clientes de este taller o deja tu reseña.</p>
            <div class="g-actions" style="margin-left:0">
              ${g.mapsUrl ? `<a class="btn-outline" href="${escapeHtml(g.mapsUrl)}" target="_blank" rel="noopener"><i class="fas fa-star"></i> Ver reseñas en Google</a>` : ''}
              ${g.writeUrl ? `<a class="btn-secondary" href="${escapeHtml(g.writeUrl)}" target="_blank" rel="noopener"><i class="fas fa-pen"></i> Escribir reseña</a>` : ''}
            </div>`;
          box.hidden = false; return;
        }
        if (!g.available) return;
        const stars = (n) => '<span class="g-stars" aria-label="' + n + ' de 5">' + '★'.repeat(Math.round(n)) + '<span class="g-stars-off">' + '★'.repeat(5 - Math.round(n)) + '</span></span>';
        box.innerHTML = `
          <h2><i class="fab fa-google"></i> Reseñas en Google</h2>
          <div class="g-summary">
            <span class="g-score">${g.rating ? Number(g.rating).toFixed(1) : '—'}</span>
            <div>${g.rating ? stars(g.rating) : ''}<div class="g-count">${g.total || 0} reseñas</div></div>
            <div class="g-actions">
              ${g.mapsUrl ? `<a class="btn-outline" href="${escapeHtml(g.mapsUrl)}" target="_blank" rel="noopener">Ver todas en Google</a>` : ''}
              ${g.writeUrl ? `<a class="btn-secondary" href="${escapeHtml(g.writeUrl)}" target="_blank" rel="noopener"><i class="fas fa-pen"></i> Escribir reseña</a>` : ''}
            </div>
          </div>
          <div class="g-list">
            ${(g.reviews || []).map(v => `
              <article class="g-review">
                <div class="g-head">
                  ${v.photo ? `<img src="${escapeHtml(v.photo)}" alt="" width="36" height="36" loading="lazy" referrerpolicy="no-referrer">` : '<span class="g-avatar"><i class="fas fa-user"></i></span>'}
                  <div><strong>${v.authorUrl ? `<a href="${escapeHtml(v.authorUrl)}" target="_blank" rel="noopener nofollow">${escapeHtml(v.author)}</a>` : escapeHtml(v.author)}</strong><div class="g-when">${stars(v.rating)} ${escapeHtml(v.when)}</div></div>
                </div>
                ${v.text ? `<p>${escapeHtml(v.text)}</p>` : ''}
              </article>`).join('')}
          </div>
          <p class="g-attr">Reseñas de Google. Se actualizan cada 24 horas.</p>`;
        box.hidden = false;
      }).catch(() => {});
    }

    // Lightbox básico para galería
    $$('.gallery-item').forEach(item => {
      item.addEventListener('click', () => {
        const full = item.getAttribute('data-full');
        if (full) {
          const lb = document.createElement('div');
          lb.className = 'lightbox';
          lb.innerHTML = `<img src="${full}" alt=""><button class="lightbox-close">&times;</button>`;
          document.body.appendChild(lb);
          lb.addEventListener('click', () => lb.remove());
        }
      });
    });
  } catch (e) {
    $('#detailWrap').innerHTML = `
      <div class="empty-state">
        <i class="fas fa-exclamation-triangle"></i>
        <h3>Taller no encontrado</h3>
        <p>${escapeHtml(e.message)}</p>
        <a href="/search" class="btn-primary mt-16">Ver todos los talleres</a>
      </div>`;
  }
}

// Init — manejar caso donde DOMContentLoaded ya fired
function initBusinessPage() {
  if (typeof initNavbar === 'function') initNavbar();
  initBusiness();
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initBusinessPage);
} else {
  initBusinessPage();
}

})();
