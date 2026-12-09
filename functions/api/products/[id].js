// functions/api/products/[id].js — Obtener / editar / eliminar producto (admin)
import { cors, json, error, requireAuth, ensureSchema } from '../../_lib/shared.js';

export async function onRequestOptions() {
  return new Response(null, { headers: cors });
}

export async function onRequestGet(context) {
  const { env, params } = context;
  try {
    await ensureSchema(env);
    const row = await env.DB.prepare('SELECT * FROM EnsanMeca_products WHERE id = ?').bind(parseInt(params.id, 10)).first();
    if (!row || row.status !== 'active') {
      const payload = await requireAuth(context.request, env);
      if (!payload) return error('No autorizado', 401);
    }
    if (!row) return error('Producto no encontrado', 404);
    return json(row);
  } catch (e) { return error('Error: ' + e.message, 500); }
}

export async function onRequestPut(context) {
  const { request, env, params } = context;
  try {
    await ensureSchema(env);
    if (!(await requireAuth(request, env))) return error('No autorizado', 401);
    const id = parseInt(params.id, 10);
    const body = await request.json();
    const sets = [], vals = [];
    const put = (col, v) => { sets.push(col + ' = ?'); vals.push(v); };
    if (body.name !== undefined) { if (!String(body.name).trim()) return error('Nombre es requerido'); put('name', String(body.name).trim()); }
    if (body.description !== undefined) put('description', body.description || null);
    if (body.price !== undefined) put('price', body.price === '' || body.price === null ? null : parseInt(body.price, 10));
    if (body.category !== undefined) put('category', body.category || null);
    if (body.image !== undefined) put('image', body.image || null);
    if (body.business_id !== undefined && body.business_id !== '') put('business_id', parseInt(body.business_id, 10));
    if (body.stock !== undefined) put('stock', parseInt(body.stock, 10) || 0);
    if (body.status !== undefined && ['active', 'inactive'].includes(body.status)) put('status', body.status);
    if (body.featured !== undefined) put('featured', body.featured ? 1 : 0);
    if (!sets.length) return error('Nada que actualizar');
    vals.push(id);
    const r = await env.DB.prepare(`UPDATE EnsanMeca_products SET ${sets.join(', ')} WHERE id = ?`).bind(...vals).run();
    if (!r.meta.changes) return error('Producto no encontrado', 404);
    return json({ success: true });
  } catch (e) { return error('Error: ' + e.message, 500); }
}

export async function onRequestDelete(context) {
  const { request, env, params } = context;
  try {
    await ensureSchema(env);
    if (!(await requireAuth(request, env))) return error('No autorizado', 401);
    await env.DB.prepare('DELETE FROM EnsanMeca_products WHERE id = ?').bind(parseInt(params.id, 10)).run();
    return json({ success: true });
  } catch (e) { return error('Error: ' + e.message, 500); }
}
