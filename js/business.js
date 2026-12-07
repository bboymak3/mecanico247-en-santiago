/* business.js — Detalle de negocio */
const $ = (s) => document.querySelector(s);
function getQueryParam(name) { return new URLSearchParams(window.location.search).get(name); }
function escapeHtml(s) { if(!s) return ''; return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c])); }
function formatPrice(p) { if (!p) return ''; const n = typeof p === 'number' ? p : parseInt(p, 10); return isNaN(n) ? p : '$' + n.toLocaleString('es-CL'); }

async function initBusiness() {
  const slug = getQueryParam('slug');
  if (!slug) { window.location.href = '/search.html'; return; }

  try {
    const res = await fetch('/api/businesses/' + encodeURIComponent(slug));
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'No encontrado');
    }
    const b = await res.json();
    document.title = b.name + ' — Mecánico247 En Santiago';

    const services = Array.isArray(b.services) ? b.services : [];
    const products = b.products || [];

    $('#detailWrap').innerHTML = `
      <div class="detail-header">
        <div class="detail-banner" style="${b.banner ? `background-image:url('/api/serve?key=${encodeURIComponent(b.banner)}')` : `background:linear-gradient(135deg,var(--gray-900),var(--black));`}">
          ${b.featured ? '<div style="position:absolute;top:10px;right:10px;background:var(--red);color:white;padding:6px 12px;border-radius:4px;font-weight:700;font-size:0.8rem;"><i class="fas fa-star"></i> DESTACADO</div>' : ''}
        </div>
        <div class="detail-info">
          <div class="detail-category">${escapeHtml(b.categoria_nombre || b.categoria_slug || 'Taller Mecánico')}</div>
          <h1>${escapeHtml(b.name)}</h1>
          ${b.short_description ? `<p style="color:var(--gray-600);margin-bottom:16px;">${escapeHtml(b.short_description)}</p>` : ''}
          <div class="detail-meta">
            ${b.comuna ? `<span><i class="fas fa-map-marker-alt"></i> ${escapeHtml(b.comuna)}, ${escapeHtml(b.ciudad || 'Santiago')}</span>` : ''}
            ${b.phone ? `<span><i class="fas fa-phone"></i> <a href="tel:${b.phone}">${escapeHtml(b.phone)}</a></span>` : ''}
            ${b.email ? `<span><i class="fas fa-envelope"></i> <a href="mailto:${b.email}">${escapeHtml(b.email)}</a></span>` : ''}
            ${b.website ? `<span><i class="fas fa-globe"></i> <a href="${escapeHtml(b.website)}" target="_blank" rel="noopener">Sitio web</a></span>` : ''}
            ${b.hours ? `<span><i class="fas fa-clock"></i> ${escapeHtml(b.hours)}</span>` : ''}
          </div>
          <div class="detail-actions">
            ${b.whatsapp ? `<a href="https://wa.me/${b.whatsapp.replace(/[^0-9]/g,'')}" target="_blank" rel="noopener" class="btn-primary btn-large"><i class="fab fa-whatsapp"></i> WhatsApp</a>` : ''}
            ${b.phone ? `<a href="tel:${b.phone}" class="btn-secondary btn-large"><i class="fas fa-phone"></i> Llamar</a>` : ''}
          </div>
        </div>
      </div>

      ${b.description ? `
        <div class="detail-section">
          <h2><i class="fas fa-info-circle"></i> Sobre el taller</h2>
          <p style="line-height:1.7;color:var(--gray-700);">${escapeHtml(b.description)}</p>
        </div>
      ` : ''}

      ${services.length ? `
        <div class="detail-section">
          <h2><i class="fas fa-list-check"></i> Servicios</h2>
          <ul>
            ${services.map(s => `<li>${escapeHtml(s)}</li>`).join('')}
          </ul>
        </div>
      ` : ''}

      ${products.length ? `
        <div class="detail-section">
          <h2><i class="fas fa-tag"></i> Productos</h2>
          <div class="grid grid-products">
            ${products.map(p => `
              <article class="product-card">
                <div class="product-card-img" style="${p.image ? `background-image:url('/api/serve?key=${encodeURIComponent(p.image)}')` : ''}"></div>
                <div class="product-card-body">
                  <div class="product-card-title">${escapeHtml(p.name)}</div>
                  ${p.description ? `<div style="font-size:0.8rem;color:var(--gray-500);margin-bottom:6px;">${escapeHtml(p.description)}</div>` : ''}
                  ${p.price ? `<div class="product-card-price">${formatPrice(p.price)}</div>` : ''}
                </div>
              </article>
            `).join('')}
          </div>
        </div>
      ` : ''}
    `;
  } catch (e) {
    $('#detailWrap').innerHTML = `<div class="empty-state"><i class="fas fa-exclamation-triangle"></i><h3>Taller no encontrado</h3><p>${e.message}</p><a href="/search.html" class="btn-primary mt-16">Ver todos los talleres</a></div>`;
  }
}

document.addEventListener('DOMContentLoaded', initBusiness);
