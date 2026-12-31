// GET /api/lista/<id_de_lista> -> { lista, videos: [{ id, titulo }] }
// Los videos públicos de una lista de YouTube del canal conectado en el panel (tabla rastreo_vid_canal), del más nuevo al más viejo.
// Solo lee. Lo usa el botón de YouTube de las webs de cada negocio (youtube-lista.js). Sin datos responde vacío.
import { cors } from '../../_lib/shared.js';

function respuesta(data) {
  return new Response(JSON.stringify(data), {
    headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=600' },
  });
}

export async function onRequestOptions() {
  return new Response(null, { headers: cors });
}

export async function onRequestGet({ env, params }) {
  const id = String(params.id || '');
  const vacio = { lista: id, videos: [] };
  if (!/^PL[\w-]{8,40}$/.test(id)) return respuesta(vacio);
  try {
    const { results } = await env.DB.prepare(
      `SELECT youtube_id, titulo FROM rastreo_vid_canal
       WHERE visibilidad = 'public' AND publicado <> '' AND instr(listas, ?) > 0
       ORDER BY publicado DESC LIMIT 30`
    ).bind('"' + id + '"').all();
    const videos = (results || [])
      .filter((x) => /^[\w-]{11}$/.test(x.youtube_id))
      .map((x) => ({ id: x.youtube_id, titulo: String(x.titulo || '').slice(0, 140) }));
    return respuesta({ lista: id, videos });
  } catch (e) {
    return respuesta(vacio);
  }
}
