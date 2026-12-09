// functions/api/comunas.js — Conteo de talleres aprobados por comuna
// GET /api/comunas → { comunas: [{ comuna, count }], total }
import { cors, json, error, ensureSchema } from '../_lib/shared.js';

export async function onRequestOptions() {
  return new Response(null, { headers: cors });
}

export async function onRequestGet(context) {
  const { env } = context;
  try {
    await ensureSchema(env);
    const r = await env.DB.prepare(`
      SELECT
        CASE
          WHEN LOWER(TRIM(comuna)) IN ('rm santiago','region metropolitana de santiago','región metropolitana de santiago') THEN 'Santiago'
          ELSE comuna
        END as comuna,
        COUNT(*) as count
      FROM EnsanMeca_businesses
      WHERE status = 'approved' AND comuna IS NOT NULL AND TRIM(comuna) != ''
      GROUP BY 1
      ORDER BY count DESC
    `).all();
    const comunas = r.results || [];
    const total = comunas.reduce((acc, c) => acc + (Number(c.count) || 0), 0);
    return json({ comunas, total });
  } catch (e) {
    return error('Error: ' + e.message, 500);
  }
}
