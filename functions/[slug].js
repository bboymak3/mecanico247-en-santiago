// functions/[slug].js
// Sirve la ficha de negocio para URLs limpias tipo /gruas-en-santiago
//
// Cloudflare Pages sirve estáticos ANTES que las Functions, así que:
// - /search, /login, /marketplace → HTML estático (no llegan aquí)
// - /gruas-en-santiago → no existe estático → llega aquí
//
// SEO: se consulta D1 y se inyectan en el <head> title, meta description,
// canonical, Open Graph y JSON-LD (LocalBusiness) para que Google los vea sin
// ejecutar JS. Si el slug no existe o no está aprobado se responde 404 real
// (evita "soft 404" en Search Console).

import { ensureSchema } from './_lib/shared.js';

const ORIGIN = 'https://ensantiago.mecanico247.com';
const SITE = 'Mecánico247 En Santiago';
const RESERVED = new Set(['search', 'marketplace', 'login', 'admin', 'business', 'api', 'css', 'js', 'images', 'home', 'blog', 'comunas', 'vehiculos', 'servicios', 'data', 'content', 'scripts', 'cuenta', 'img', 'unirse']);

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[c]));
// Imagen pública sin pasar por /api/ (Google las ve): fotos del repo en /images, el resto en /img/<clave R2>
const imgPublic = (key) => {
  key = String(key || '');
  if (/^https?:\/\//.test(key)) return key;
  if (key.startsWith('static/')) return `${ORIGIN}/images/${key.slice(7).split('/').map(encodeURIComponent).join('/')}`;
  return `${ORIGIN}/img/${key.split('/').map(encodeURIComponent).join('/')}`;
};
const clip = (s, n) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };

function seoBlock(b, slug, products = []) {
  const url = `${ORIGIN}/${slug}`;
  const title = clip(`${b.name} — ${SITE}`, 70);
  const fallback = `${b.name}${b.comuna ? ' en ' + b.comuna : ' en Santiago'}. Contacta directo al taller, sin intermediarios.`;
  const desc = clip(b.short_description || fallback, 160);
  const image = b.banner || b.logo ? imgPublic(b.banner || b.logo) : `${ORIGIN}/images/og-image.jpg`;
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'AutomotiveBusiness',
    name: b.name,
    url,
    description: desc,
    image,
    ...(b.phone ? { telephone: b.phone } : {}),
    ...(b.email ? { email: b.email } : {}),
    ...(b.website ? { sameAs: [b.website] } : {}),
    areaServed: [
      ...(b.comuna ? [{ '@type': 'City', name: b.comuna, containedInPlace: { '@type': 'AdministrativeArea', name: 'Región Metropolitana de Santiago' } }] : []),
      { '@type': 'AdministrativeArea', name: 'Región Metropolitana de Santiago', containedInPlace: { '@type': 'Country', name: 'Chile' } },
    ],
    isPartOf: { '@type': 'WebSite', name: SITE, url: `${ORIGIN}/` },
    address: {
      '@type': 'PostalAddress',
      ...(b.address ? { streetAddress: b.address } : {}),
      addressLocality: b.comuna || b.ciudad || 'Santiago',
      addressRegion: 'Región Metropolitana de Santiago',
      addressCountry: 'CL',
    },
  };
  const crumbs = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Inicio', item: `${ORIGIN}/` },
      { '@type': 'ListItem', position: 2, name: 'Talleres', item: `${ORIGIN}/search` },
      { '@type': 'ListItem', position: 3, name: b.name, item: url },
    ],
  };
  const until = new Date(Date.now() + 365 * 864e5).toISOString().slice(0, 10);
  const seller = { '@type': 'AutomotiveBusiness', name: b.name, url };
  // Solo productos con precio: Google exige offers con price para el rich result de producto.
  const prodLd = products.filter((p) => Number(p.price) > 0).slice(0, 200).map((p) => ({
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: p.name,
    sku: p.slug,
    description: clip(p.description || p.name, 300),
    ...(p.image ? { image: [imgPublic(p.image)] } : {}),
    ...(p.category ? { category: p.category } : {}),
    brand: { '@type': 'Brand', name: b.name },
    offers: {
      '@type': 'Offer',
      url,
      priceCurrency: 'CLP',
      price: String(Math.round(Number(p.price))),
      priceValidUntil: until,
      availability: 'https://schema.org/InStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller,
    },
  }));
  const ldAll = [ld, crumbs, ...prodLd].map((o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`).join('\n');
  return {
    title,
    head: `<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${SITE}">
<meta property="og:locale" content="es_CL">
<meta name="geo.region" content="CL-RM">
<meta name="geo.placename" content="Santiago, Región Metropolitana, Chile">
<meta name="geo.position" content="-33.4489;-70.6693">
<meta name="ICBM" content="-33.4489, -70.6693">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${esc(image)}">
<meta name="twitter:card" content="summary_large_image">
${ldAll}`,
    desc,
  };
}

async function template(env, request) {
  const res = await env.ASSETS.fetch(new Request(new URL('/business/index.html', request.url)));
  return res.ok ? res.text() : null;
}

export async function onRequestGet(context) {
  const { request, env, params } = context;
  const slug = String(params.slug || '').toLowerCase();

  // Archivos estáticos (sitemap.xml, robots.txt, manifest.json, google*.html, etc.)
  // y rutas reservadas: NO son fichas → dejar que Pages sirva el asset.
  if (slug.includes('.') || RESERVED.has(slug)) return context.next();

  let html = await template(env, request);
  if (!html) return new Response('Business page template not found', { status: 500 });

  let biz = null;
  let prods = [];
  try {
    await ensureSchema(env);
    biz = await env.DB.prepare(
      "SELECT name, short_description, description, services, comuna, ciudad, region, address, phone, email, website, logo, banner FROM EnsanMeca_businesses WHERE slug = ? AND status = 'approved'"
    ).bind(slug).first();
    if (biz) {
      const r = await env.DB.prepare("SELECT name, slug, description, price, category, image FROM EnsanMeca_products WHERE business_id = (SELECT id FROM EnsanMeca_businesses WHERE slug = ?) AND status = 'active' AND price > 0 ORDER BY featured DESC, id ASC LIMIT 200").bind(slug).all();
      prods = r.results || [];
    }
  } catch (e) {
    // Si D1 falla, servir la plantilla (el JS cliente mostrará el error) sin cachear
    return new Response(html, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Retry-After': '60' } });
  }

  if (!biz) {
    return new Response(html, {
      status: 404,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=60', 'X-Robots-Tag': 'noindex' },
    });
  }

  const seo = seoBlock(biz, slug, prods);
  // Contenido visible sin JavaScript (el JS lo reemplaza al cargar): evita que Google vea una página vacía
  let svcs = [];
  try {
    const v = typeof biz.services === 'string' ? JSON.parse(biz.services) : biz.services;
    if (Array.isArray(v)) svcs = v.map((x) => (typeof x === 'string' ? x : x && x.name)).filter(Boolean).slice(0, 20);
  } catch (e) { /* servicios en texto libre */ }
  const ssr = `<div class="container" style="padding:24px 0"><h1>${esc(biz.name)}</h1>
<p>${esc(clip(biz.description || biz.short_description || `${biz.name}${biz.comuna ? ' en ' + biz.comuna : ' en Santiago'}.`, 600))}</p>
<ul>${biz.comuna ? `<li>Comuna: ${esc(biz.comuna)}</li>` : ''}${biz.address ? `<li>Dirección: ${esc(biz.address)}</li>` : ''}${biz.phone ? `<li>Teléfono: ${esc(biz.phone)}</li>` : ''}${svcs.length ? `<li>Servicios: ${esc(svcs.join(', '))}</li>` : ''}</ul>
${prods.length ? `<h2>Productos</h2><ul>${prods.slice(0, 30).map((q) => `<li>${esc(q.name)}${Number(q.price) > 0 ? ' — $' + Math.round(Number(q.price)).toLocaleString('es-CL') : ''}</li>`).join('')}</ul>` : ''}</div>`;
  html = html.replace('<div class="loading">Cargando taller...</div>', () => ssr);
  html = html
    .replace(/<title id="pageTitle">.*?<\/title>/, `<title id="pageTitle">${esc(seo.title)}</title>`)
    .replace(/<meta id="metaDescription"[^>]*>/, `<meta id="metaDescription" name="description" content="${esc(seo.desc)}">`)
    .replace(/<!--SEO_HEAD--><meta name="robots" content="noindex">/, seo.head);

  return new Response(html, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=0, must-revalidate' },
  });
}

export async function onRequestHead(context) {
  const res = await onRequestGet(context);
  if (res.status === 200 && !res.headers.get('Content-Type')?.startsWith('text/html')) return res;
  return new Response(null, { status: res.status, headers: res.headers });
}
