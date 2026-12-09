// functions/api/images/[id].js — Eliminar una foto de galería (dueño o admin)
import { cors, json, error, requireAuth, ensureSchema, canManageBusiness } from '../../_lib/shared.js';

export async function onRequestOptions() {
  return new Response(null, { headers: cors });
}

export async function onRequestDelete(context) {
  const { request, env, params } = context;
  try {
    await ensureSchema(env);
    const payload = await requireAuth(request, env);
    if (!payload) return error('No autorizado', 401);
    const id = parseInt(params.id, 10);
    const img = await env.DB.prepare('SELECT id, business_id, r2_key FROM EnsanMeca_images WHERE id = ?').bind(id).first();
    if (!img) return error('Imagen no encontrada', 404);
    if (!img.business_id || !(await canManageBusiness(env, payload, img.business_id))) return error('No autorizado', 403);
    if (env.IMAGES_BUCKET) { try { await env.IMAGES_BUCKET.delete(img.r2_key); } catch (e) { /* ya no existe */ } }
    await env.DB.prepare('DELETE FROM EnsanMeca_images WHERE id = ?').bind(id).run();
    return json({ success: true });
  } catch (e) {
    return error('Error: ' + e.message, 500);
  }
}
