// functions/[slug].js
// Sirve la ficha de negocio para URLs limpias tipo /gruas-en-santiago
// SIN _redirects — la función intercepta el path directamente.
//
// Cloudflare Pages sirve estáticos ANTES que las Functions, así que:
// - /search → sirve /search/index.html (estático, no llega aquí)
// - /login → sirve /login/index.html (estático, no llega aquí)
// - /gruas-en-santiago → NO existe estático → llega aquí → sirve /business/index.html
//
// El JS del cliente (business.js) extrae el slug del pathname y carga los datos vía API.

export async function onRequestGet(context) {
  const { request, env } = context;

  // Obtener el HTML estático de /business/index.html vía el binding ASSETS
  const businessPageUrl = new URL('/business/index.html', request.url);
  const assetResponse = await env.ASSETS.fetch(new Request(businessPageUrl));

  if (!assetResponse.ok) {
    return new Response('Business page template not found', { status: 500 });
  }

  const html = await assetResponse.text();

  // Retornar el HTML con content-type correcto
  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=0, must-revalidate',
    },
  });
}

export async function onRequestHead(context) {
  return new Response(null, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}
