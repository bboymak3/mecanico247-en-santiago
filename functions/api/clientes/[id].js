// functions/api/clientes/[id].js — borrar un cliente registrado (solo admin)
import { cors, json, error, requireAdmin } from '../../_lib/shared.js';
import { ensureClientes } from '../../_lib/clientes.js';

export async function onRequestOptions() {
  return new Response(null, { headers: cors });
}

export async function onRequestDelete(context) {
  const { request, env, params } = context;
  const admin = await requireAdmin(request, env);
  if (!admin) return error('No autorizado', 401);
  const id = parseInt(params.id, 10);
  if (!id) return error('Id no válido');
  await ensureClientes(env);
  await env.DB.prepare('DELETE FROM EnsanMeca_clientes_contactos WHERE cliente_id = ?').bind(id).run();
  await env.DB.prepare('DELETE FROM EnsanMeca_clientes WHERE id = ?').bind(id).run();
  return json({ success: true });
}
