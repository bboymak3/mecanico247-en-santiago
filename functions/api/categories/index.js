// functions/api/categories/index.js — Listar categorías
import { cors, json, error, ensureSchema } from '../../_lib/shared.js';

export async function onRequestOptions() {
  return new Response(null, { headers: cors });
}

export async function onRequestGet(context) {
  const { env } = context;
  try {
    await ensureSchema(env);

    const rows = await env.DB.prepare(`
      SELECT c.id, c.name, c.slug, c.icon, c.description, c.sort_order,
             (SELECT COUNT(*) FROM EnsanMeca_businesses b WHERE b.categoria_slug = c.slug AND b.status = 'approved') as business_count
      FROM EnsanMeca_categories c
      WHERE c.is_active = 1
      ORDER BY c.sort_order ASC, c.name ASC
    `).all();

    return json({ categories: rows.results || [] });
  } catch (e) {
    return error('Error: ' + e.message, 500);
  }
}
