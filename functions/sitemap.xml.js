// functions/sitemap.xml.js — GET /sitemap.xml
// Ruta exacta: tiene prioridad sobre el catch-all functions/[slug].js, así que
// el sitemap nunca cae en la plantilla de ficha ("Taller no encontrado").
// Se genera desde D1: cada negocio aprobado aparece solo, con su lastmod real.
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
const day = (d) => (d && /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(0, 10) : new Date().toISOString().slice(0, 10));

export async function onRequestGet({ env }) {
  let rows = [];
  try {
    const r = await env.DB.prepare(
      "SELECT slug, updated_at, created_at FROM EnsanMeca_businesses WHERE status = 'approved' AND slug IS NOT NULL AND slug != '' ORDER BY sort_order ASC, id ASC"
    ).all();
    rows = r.results || [];
  } catch (e) {
    // Si D1 falla, igual se responde un sitemap válido con las páginas fijas
  }

  const today = new Date().toISOString().slice(0, 10);
  const urls = [
    ...ALL_STATIC.map((p) => ({ loc: ORIGIN + p.path, lastmod: p.lastmod || today, changefreq: p.changefreq, priority: p.priority })),
    ...rows.map((b) => ({ loc: `${ORIGIN}/${encodeURIComponent(b.slug)}`, lastmod: day(b.updated_at || b.created_at), changefreq: 'weekly', priority: '0.8' })),
  ];

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url>
    <loc>${xmlEsc(u.loc)}</loc>
    <lastmod>${u.lastmod}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`).join('\n')}
</urlset>
`;
  return new Response(body, {
    status: 200,
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
}

export async function onRequestHead(context) {
  const res = await onRequestGet(context);
  return new Response(null, { status: res.status, headers: res.headers });
}
