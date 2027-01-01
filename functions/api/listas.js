// GET /api/listas -> { listas: [{ lista, nombre }] }
// Las listas de YouTube de cada negocio (tabla rastreo_vid_negocios del panel), en el orden del panel.
// Solo lee. Lo usa el botón de YouTube del directorio (js/youtube-listas.js). Sin datos responde vacío.
import { cors } from '../_lib/shared.js';

function respuesta(data) {
  return new Response(JSON.stringify(data), {
    headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=600' },
  });
}

export async function onRequestOptions() {
  return new Response(null, { headers: cors });
}

export async function onRequestGet({ env }) {
  try {
    const { results } = await env.DB.prepare(
      `SELECT nombre, lista FROM rastreo_vid_negocios WHERE lista <> '' ORDER BY orden LIMIT 50`
    ).all();
    const listas = (results || [])
      .filter((x) => /^PL[\w-]{8,40}$/.test(x.lista))
      .map((x) => ({ lista: x.lista, nombre: String(x.nombre || '').slice(0, 60) }));
    return respuesta({ listas });
  } catch (e) {
    return respuesta({ listas: [] });
  }
}
