// functions/api/solicitudes/[id].js — El admin cambia el estado de una solicitud
// (nueva → invitada / descartada) o la borra.
import { cors, json, error, requireAdmin } from '../../_lib/shared.js';
import { ensureSolicitudes } from '../../_lib/solicitudes.js';

const ESTADOS = new Set(['nueva', 'invitada', 'descartada']);

export async function onRequestOptions() {
  return new Response(null, { headers: cors });
}

export async function onRequestPut(context) {
  const { request, env, params } = context;
  try {
    if (!(await requireAdmin(request, env))) return error('No autorizado', 401);
    const id = parseInt(params.id, 10);
    if (!Number.isInteger(id) || id < 1) return error('Solicitud no válida');
    let body;
    try { body = await request.json(); } catch { return error('Datos no válidos'); }
    const status = String(body.status || '');
    if (!ESTADOS.has(status)) return error('Estado no válido');
    await ensureSolicitudes(env);
    const r = await env.DB.prepare("UPDATE EnsanMeca_app_requests SET status = ?, updated_at = datetime('now') WHERE id = ?").bind(status, id).run();
    if (!r.meta.changes) return error('La solicitud no existe', 404);
    return json({ success: true });
  } catch (e) {
    return error('Error: ' + e.message, 500);
  }
}

export async function onRequestDelete(context) {
  const { request, env, params } = context;
  try {
    if (!(await requireAdmin(request, env))) return error('No autorizado', 401);
    const id = parseInt(params.id, 10);
    if (!Number.isInteger(id) || id < 1) return error('Solicitud no válida');
    await ensureSolicitudes(env);
    await env.DB.prepare('DELETE FROM EnsanMeca_app_requests WHERE id = ?').bind(id).run();
    return json({ success: true });
  } catch (e) {
    return error('Error: ' + e.message, 500);
  }
}
