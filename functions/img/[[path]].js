// functions/img/[[path]].js — GET /img/<clave R2>  (URL limpia con palabras clave para imágenes)
// Ej.: /img/mecanico247/businesses/12/mecanico-domicilio-maipu-logo-ab12.webp
// Se usa en el sitemap de imágenes. Las fotos del repo (static/...) se sirven desde /images.
export async function onRequestGet(context) {
  const { env, params, request } = context;
  const parts = Array.isArray(params.path) ? params.path : [params.path];
  const key = parts.map((p) => decodeURIComponent(p)).join('/');
  if (!key || key.includes('..')) return new Response('Not found', { status: 404 });
  if (key.startsWith('static/')) {
    return env.ASSETS.fetch(new Request(new URL('/images/' + key.slice(7), request.url)));
  }
  if (!env.IMAGES_BUCKET) return new Response('Bucket R2 no configurado', { status: 500 });
  const obj = await env.IMAGES_BUCKET.get(key);
  if (!obj) return new Response('Imagen no encontrada', { status: 404 });
  const h = new Headers();
  obj.writeHttpMetadata(h);
  h.set('Cache-Control', 'public, max-age=31536000, immutable');
  h.set('Access-Control-Allow-Origin', '*');
  return new Response(obj.body, { headers: h });
}
