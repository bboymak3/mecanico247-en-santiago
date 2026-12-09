// functions/api/categories/index.js — Listar categorías
import { cors, json, error, ensureSchema, requireAdmin, slugify } from '../../_lib/shared.js';

export async function onRequestOptions() {
  return new Response(null, { headers: cors });
}

export async function onRequestGet(context) {
  const { env, request } = context;
  const all = new URL(request.url).searchParams.get('all') && (await requireAdmin(request, env)) ? 1 : 0;
  try {
    await ensureSchema(env);

    const rows = await env.DB.prepare(`
      SELECT c.id, c.name, c.slug, c.icon, c.description, c.sort_order,
             (SELECT COUNT(*) FROM EnsanMeca_businesses b WHERE b.categoria_slug = c.slug AND b.status = 'approved') as business_count
      FROM EnsanMeca_categories c
      WHERE (c.is_active = 1 OR ? = 1)
      ORDER BY c.sort_order ASC, c.name ASC
    `).bind(all).all();

    return json({ categories: rows.results || [] });
  } catch (e) {
    return error('Error: ' + e.message, 500);
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    await ensureSchema(env);
    if (!(await requireAdmin(request, env))) return error('No autorizado', 401);
    const b = await request.json();
    const name = String(b.name || '').trim();
    if (!name) return error('Nombre es requerido');
    const slug = slugify(b.slug || name);
    const ex = await env.DB.prepare('SELECT id FROM EnsanMeca_categories WHERE slug = ?').bind(slug).first();
    if (ex) return error('Ya existe una categoría con ese slug');
    const r = await env.DB.prepare('INSERT INTO EnsanMeca_categories (name, slug, icon, description, sort_order) VALUES (?, ?, ?, ?, ?)')
      .bind(name, slug, b.icon || 'fa-wrench', b.description || null, parseInt(b.sort_order, 10) || 0).run();
    return json({ success: true, id: r.meta.last_row_id, slug });
  } catch (e) { return error('Error: ' + e.message, 500); }
}
