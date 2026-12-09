// functions/api/categories/[id].js — Editar / eliminar categoría (admin)
import { cors, json, error, requireAdmin, ensureSchema } from '../../_lib/shared.js';

export async function onRequestOptions() {
  return new Response(null, { headers: cors });
}

export async function onRequestPut(context) {
  const { request, env, params } = context;
  try {
    await ensureSchema(env);
    if (!(await requireAdmin(request, env))) return error('No autorizado', 401);
    const id = parseInt(params.id, 10);
    const body = await request.json();
    const sets = [], vals = [];
    if (body.name !== undefined) { if (!String(body.name).trim()) return error('Nombre es requerido'); sets.push('name = ?'); vals.push(String(body.name).trim()); }
    if (body.icon !== undefined) { sets.push('icon = ?'); vals.push(body.icon || 'fa-wrench'); }
    if (body.description !== undefined) { sets.push('description = ?'); vals.push(body.description || null); }
    if (body.sort_order !== undefined) { sets.push('sort_order = ?'); vals.push(parseInt(body.sort_order, 10) || 0); }
    if (body.is_active !== undefined) { sets.push('is_active = ?'); vals.push(body.is_active ? 1 : 0); }
    if (!sets.length) return error('Nada que actualizar');
    vals.push(id);
    const r = await env.DB.prepare(`UPDATE EnsanMeca_categories SET ${sets.join(', ')} WHERE id = ?`).bind(...vals).run();
    if (!r.meta.changes) return error('Categoría no encontrada', 404);
    return json({ success: true });
  } catch (e) { return error('Error: ' + e.message, 500); }
}

export async function onRequestDelete(context) {
  const { request, env, params } = context;
  try {
    await ensureSchema(env);
    if (!(await requireAdmin(request, env))) return error('No autorizado', 401);
    const id = parseInt(params.id, 10);
    const cat = await env.DB.prepare('SELECT slug FROM EnsanMeca_categories WHERE id = ?').bind(id).first();
    if (!cat) return error('Categoría no encontrada', 404);
    const n = await env.DB.prepare('SELECT COUNT(*) c FROM EnsanMeca_businesses WHERE categoria_slug = ?').bind(cat.slug).first();
    if (n && n.c > 0) return error('La categoría tiene ' + n.c + ' negocio(s); muévelos antes de eliminarla');
    await env.DB.prepare('DELETE FROM EnsanMeca_categories WHERE id = ?').bind(id).run();
    return json({ success: true });
  } catch (e) { return error('Error: ' + e.message, 500); }
}
