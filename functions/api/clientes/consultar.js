// functions/api/clientes/consultar.js — ¿esta patente ya tiene registro?
// Paso 1 de la ventana: solo responde sí o no. Nunca devuelve el nombre, el teléfono ni el código:
// para eso la persona debe confirmar su celular (POST /api/clientes con los mismos datos, o /verificar).
import { cors, json, error, checkRateLimit, recordFailedAttempt, getClientIP } from '../../_lib/shared.js';
import { ensureClientes, limpiarPatente } from '../../_lib/clientes.js';

export async function onRequestOptions() {
  return new Response(null, { headers: cors });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    let body; try { body = await request.json(); } catch { return error('Datos no válidos'); }
    const patente = limpiarPatente(body.patente);
    if (!patente) return error('Escribe la patente de tu auto (ej. ABCD12)');
    const ip = 'clq:' + getClientIP(request);
    const rl = await checkRateLimit(env, ip, 20, 3600000);
    if (!rl.allowed) return json({ error: 'Demasiadas consultas desde esta conexión. Inténtalo más tarde.' }, 429);
    await recordFailedAttempt(env, ip);
    await ensureClientes(env);
    const r = await env.DB.prepare('SELECT 1 AS x FROM EnsanMeca_clientes WHERE patente = ?').bind(patente).first();
    return json({ patente, registrado: !!r });
  } catch (e) {
    return error('No se pudo revisar la patente. Inténtalo otra vez.', 500);
  }
}
