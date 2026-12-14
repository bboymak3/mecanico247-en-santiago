// functions/marketplace/index.js — /marketplace con datos estructurados (JSON-LD) de producto
// Inyecta en el HTML estático un ItemList de Product + Offer leído de D1, para que Google
// vea los productos sin ejecutar JavaScript. Solo productos con precio (Google exige price).

import { ensureSchema } from '../_lib/shared.js';

const ORIGIN = 'https://ensantiago.mecanico247.com';
// Imagen pública sin pasar por /api/ (Google las ve): fotos del repo en /images, el resto en /img/<clave R2>
const imgPublic = (key) => {
  key = String(key || '');
  if (/^https?:\/\//.test(key)) return key;
  if (key.startsWith('static/')) return `${ORIGIN}/images/${key.slice(7).split('/').map(encodeURIComponent).join('/')}`;
  return `${ORIGIN}/img/${key.split('/').map(encodeURIComponent).join('/')}`;
};
const clip = (s, n) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };

export async function onRequestGet(context) {
  const { request, env } = context;
  const res = await env.ASSETS.fetch(new Request(new URL('/marketplace/index.html', request.url)));
  if (!res.ok) return context.next();
  let html = await res.text();

  try {
    await ensureSchema(env);
    const r = await env.DB.prepare(`
      SELECT p.name, p.slug, p.description, p.price, p.category, p.image, b.name AS business_name, b.slug AS business_slug
      FROM EnsanMeca_products p
      LEFT JOIN EnsanMeca_businesses b ON p.business_id = b.id
      WHERE p.status = 'active' AND p.price > 0 AND (b.status = 'approved' OR b.status IS NULL)
      ORDER BY p.featured DESC, p.created_at DESC, p.id ASC
      LIMIT 100
    `).all();
    const rows = r.results || [];
    if (rows.length) {
      const until = new Date(Date.now() + 365 * 864e5).toISOString().slice(0, 10);
      const ld = {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: 'Productos automotrices en Santiago',
        url: `${ORIGIN}/marketplace`,
        numberOfItems: rows.length,
        itemListElement: rows.map((p, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          item: {
            '@type': 'Product',
            name: p.name,
            sku: p.slug,
            description: clip(p.description || p.name, 300),
            ...(p.image ? { image: [imgPublic(p.image)] } : {}),
            ...(p.category ? { category: p.category } : {}),
            ...(p.business_name ? { brand: { '@type': 'Brand', name: p.business_name } } : {}),
            offers: {
              '@type': 'Offer',
              url: p.business_slug ? `${ORIGIN}/${p.business_slug}` : `${ORIGIN}/marketplace`,
              priceCurrency: 'CLP',
              price: String(Math.round(Number(p.price))),
              priceValidUntil: until,
              availability: 'https://schema.org/InStock',
              itemCondition: 'https://schema.org/NewCondition',
              ...(p.business_name ? { seller: { '@type': 'AutomotiveBusiness', name: p.business_name, url: `${ORIGIN}/${p.business_slug}` } } : {}),
            },
          },
        })),
      };
      const tag = `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>\n`;
      html = html.replace('</head>', tag + '</head>');
      // Lista visible sin JavaScript (el JS la reemplaza al cargar): evita que Google vea la página vacía
      const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[c]));
      const list = rows.slice(0, 48).map((p) => `<article class="product-card"><div class="product-card-body"><h3>${esc(p.name)}</h3><p>$${Math.round(Number(p.price)).toLocaleString('es-CL')}${p.business_name ? ' · ' + esc(p.business_name) : ''}</p></div></article>`).join('');
      html = html.replace('<div class="loading">Cargando productos...</div>', () => list);
    }
  } catch (e) { /* si D1 falla, se sirve la página sin los datos extra */ }

  return new Response(html, {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
  });
}
