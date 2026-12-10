// functions/sitemap.xml.js — GET /sitemap.xml
// Ruta exacta: tiene prioridad sobre el catch-all functions/[slug].js, así que
// el sitemap nunca cae en la plantilla de ficha ("Taller no encontrado").
// Se genera desde D1: cada negocio aprobado aparece solo, con su lastmod real.
// También incluye el sitemap de imágenes (<image:image>): logo, banner, galería y productos
// de cada ficha, más las imágenes de las páginas fijas. Todo se lee de D1 en cada petición,
// así que un negocio o foto nuevos aparecen solos al aprobarse.
// Las páginas estáticas (blog, comunas, vehículos) vienen de _lib/static-pages.js,
// que escribe scripts/generate_content.py en cada regeneración.

import { STATIC_PAGES } from './_lib/static-pages.js';

const ORIGIN = 'https://ensantiago.mecanico247.com';
const BASE_PAGES = [
  { path: '/', changefreq: 'daily', priority: '1.0' },
  { path: '/search', changefreq: 'daily', priority: '0.9' },
  { path: '/marketplace', changefreq: 'weekly', priority: '0.7' },
];
// STATIC_PAGES ya trae las páginas fijas; se deduplica por ruta para no
// repetir /, /search ni /marketplace en el XML.
const baseByPath = new Map();
for (const page of [...BASE_PAGES, ...(Array.isArray(STATIC_PAGES) ? STATIC_PAGES : [])]) {
  const prev = baseByPath.get(page.path);
  baseByPath.set(page.path, { ...prev, ...page });
}
const ALL_STATIC = [...baseByPath.values()];
const xmlEsc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
// Clave R2 → URL pública con palabras clave en el nombre (/img/...). Las fotos del repo van por /images.
const imgUrl = (key) => {
  key = String(key || '');
  if (!key) return null;
  if (/^https?:\/\//.test(key)) return key;
  if (key.startsWith('/')) return ORIGIN + key;
  if (key.startsWith('static/')) return `${ORIGIN}/images/${key.slice(7).split('/').map(encodeURIComponent).join('/')}`;
  return `${ORIGIN}/img/${key.split('/').map(encodeURIComponent).join('/')}`;
};
const day = (d) => (d && /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(0, 10) : new Date().toISOString().slice(0, 10));

export async function onRequestGet({ env }) {
  let rows = [];
  const imgsBySlug = new Map();
  const addImg = (slug, key, title) => {
    const loc = imgUrl(key);
    if (!loc) return;
    const list = imgsBySlug.get(slug) || [];
    if (list.length < 1000 && !list.some((x) => x.loc === loc)) list.push({ loc, title });
    imgsBySlug.set(slug, list);
  };
  try {
    const r = await env.DB.prepare(
      "SELECT slug, updated_at, created_at FROM EnsanMeca_businesses WHERE status = 'approved' AND slug IS NOT NULL AND slug != '' ORDER BY sort_order ASC, id ASC"
    ).all();
    rows = r.results || [];
    const bz = await env.DB.prepare("SELECT slug, name, comuna, logo, banner FROM EnsanMeca_businesses WHERE status = 'approved'").all();
    for (const b of bz.results || []) {
      const t = `${b.name}${b.comuna ? ' en ' + b.comuna : ' en Santiago'}`;
      addImg(b.slug, b.banner, `${t} (banner)`);
      addImg(b.slug, b.logo, `${t} (logo)`);
    }
    const gi = await env.DB.prepare("SELECT i.r2_key, i.alt, b.slug, b.name FROM EnsanMeca_images i JOIN EnsanMeca_businesses b ON i.business_id = b.id WHERE b.status = 'approved' ORDER BY i.sort_order, i.id").all();
    for (const i of gi.results || []) addImg(i.slug, i.r2_key, i.alt || i.name);
    const pr = await env.DB.prepare("SELECT p.image, p.name, b.slug FROM EnsanMeca_products p JOIN EnsanMeca_businesses b ON p.business_id = b.id WHERE p.status = 'active' AND b.status = 'approved' AND p.image IS NOT NULL AND p.image != '' ORDER BY p.id").all();
    for (const p of pr.results || []) { addImg(p.slug, p.image, p.name); addImg('__marketplace', p.image, p.name); }
  } catch (e) {
    // Si D1 falla, igual se responde un sitemap válido con las páginas fijas
  }

  const today = new Date().toISOString().slice(0, 10);
  const urls = [
    ...ALL_STATIC.map((p) => ({ loc: ORIGIN + p.path, lastmod: p.lastmod || today, changefreq: p.changefreq, priority: p.priority,
      images: [...(p.images || []).map((i) => ({ loc: imgUrl(i.loc), title: i.title })), ...(p.path === '/marketplace' ? (imgsBySlug.get('__marketplace') || []) : [])] })),
    ...rows.map((b) => ({ loc: `${ORIGIN}/${encodeURIComponent(b.slug)}`, lastmod: day(b.updated_at || b.created_at), changefreq: 'weekly', priority: '0.8', images: imgsBySlug.get(b.slug) || [] })),
  ];
  const imgXml = (u) => (u.images || []).map((i) => `
    <image:image>
      <image:loc>${xmlEsc(i.loc)}</image:loc>${i.title ? `
      <image:title>${xmlEsc(i.title)}</image:title>` : ''}
    </image:image>`).join('');

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.map((u) => `  <url>
    <loc>${xmlEsc(u.loc)}</loc>
    <lastmod>${u.lastmod}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>${imgXml(u)}
  </url>`).join('\n')}
</urlset>
`;
  return new Response(body, {
    status: 200,
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=600' },
  });
}

export async function onRequestHead(context) {
  const res = await onRequestGet(context);
  return new Response(null, { status: res.status, headers: res.headers });
}
