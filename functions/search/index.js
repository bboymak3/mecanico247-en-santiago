// functions/search/index.js — GET /search
// Cloudflare Pages redirige /search -> /search/ cuando es una carpeta estática (Search Console lo marcaba como
// "Página con redirección"). Esta Function sirve el HTML directamente con 200, igual que /marketplace.
export async function onRequestGet(context) {
  const { request, env } = context;
  const res = await env.ASSETS.fetch(new Request(new URL('/search/index.html', request.url)));
  if (!res.ok) return context.next();
  return new Response(res.body, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
  });
}
