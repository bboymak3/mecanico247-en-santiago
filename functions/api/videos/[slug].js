// GET /api/videos/<slug> -> { lista, videos: [{ id, titulo }] } los videos de YouTube de un negocio aprobado, del más nuevo al más viejo.
// Solo lee. La tabla EnsanMeca_videos la escribe el panel makeseo.app/rastreo (misma base de datos); desde este sitio nadie puede cambiarla.
// Sin lista, sin videos o sin tabla responde vacío y la ficha se ve como siempre.
import { cors, json } from '../../_lib/shared.js';

export async function onRequestOptions() {
  return new Response(null, { headers: cors });
}

export async function onRequestGet({ env, params }) {
  const vacio = { lista: '', videos: [] };
  try {
    const f = await env.DB.prepare(
      `SELECT v.lista, v.videos FROM EnsanMeca_videos v JOIN EnsanMeca_businesses b ON b.id = v.business_id WHERE b.slug = ? AND b.status = 'approved'`
    ).bind(String(params.slug || '')).first();
    if (!f || !/^[\w-]{10,64}$/.test(f.lista)) return json(vacio);
    const ya = Math.floor(Date.now() / 1000);
    // Un video programado aparece solo cuando llega su hora.
    const videos = JSON.parse(f.videos).filter((x) => /^[\w-]{11}$/.test(x.y) && x.d > 0 && x.d <= ya).slice(0, 6).map((x) => ({ id: x.y, titulo: String(x.t || '') }));
    return json(videos.length ? { lista: f.lista, videos } : vacio);
  } catch (e) {
    return json(vacio);
  }
}
