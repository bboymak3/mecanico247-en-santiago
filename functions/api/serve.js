// functions/api/serve.js — Servir imágenes desde R2
import { cors } from '../_lib/shared.js';

export async function onRequestOptions() {
  return new Response(null, { headers: cors });
}

export async function onRequestGet(context) {
  const { request, env } = context;
  try {
    // Imágenes de productos guardadas en el repo: key = static/productos/<slug>.jpg
    const reqKey = new URL(request.url).searchParams.get('key') || '';
    if (/^static\/productos\/[a-z0-9-]+\.jpg$/.test(reqKey)) {
      const asset = await env.ASSETS.fetch(new Request(new URL('/images/' + reqKey.slice(7), request.url)));
      if (!asset.ok) return new Response('Imagen no encontrada', { status: 404 });
      const h = new Headers(asset.headers);
      h.set('Content-Type', 'image/jpeg');
      h.set('Cache-Control', 'public, max-age=31536000, immutable');
      h.set('Access-Control-Allow-Origin', '*');
      return new Response(asset.body, { headers: h });
    }

    if (!env.IMAGES_BUCKET) {
      return new Response('Bucket R2 no configurado', { status: 500 });
    }

    const url = new URL(request.url);
    const key = url.searchParams.get('key');
    if (!key) return new Response('Key requerido', { status: 400 });

    const object = await env.IMAGES_BUCKET.get(key);
    if (!object) return new Response('Imagen no encontrada', { status: 404 });

    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set('Cache-Control', 'public, max-age=31536000, immutable');
    headers.set('Access-Control-Allow-Origin', '*');
    return new Response(object.body, { headers });
  } catch (e) {
    return new Response('Error: ' + e.message, { status: 500 });
  }
}
