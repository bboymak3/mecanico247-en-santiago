// functions/api/auth/me.js — Verificar sesión actual
import { cors, json, error, requireAuth, ensureSchema } from '../../_lib/shared.js';

export async function onRequestOptions() {
  return new Response(null, { headers: cors });
}

export async function onRequestGet(context) {
  const { request, env } = context;
  try {
    await ensureSchema(env);
    const payload = await requireAuth(request, env);
    if (!payload) {
      return json({ authenticated: false });
    }
    return json({ authenticated: true, user: payload });
  } catch (e) {
    return error('Error: ' + e.message, 500);
  }
}
