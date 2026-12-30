// functions/api/clientes/verificar.js — la persona ya registrada confirma que es ella con su celular.
// Solo si patente y celular coinciden devuelve sus datos para armar el mensaje (y su código).
import { cors, json, error, checkRateLimit, recordFailedAttempt, getClientIP } from '../../_lib/shared.js';
import { ensureClientes, limpiarPatente, limpiarTelefono } from '../../_lib/clientes.js';

export async function onRequestOptions() {
  return new Response(null, { headers: cors });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    let body; try { body = await request.json(); } catch { return error('Datos no válidos'); }
    const patente = limpiarPatente(body.patente);
    const telefono = limpiarTelefono(body.telefono);
    if (!patente) return error('Escribe la patente de tu auto (ej. ABCD12)');
    if (!telefono) return error('Escribe tu celular (ej. 9 1234 5678)');
    // Pocos intentos: así nadie adivina el celular de otra persona
    const ip = 'clv:' + getClientIP(request);
    const rl = await checkRateLimit(env, ip, 6, 3600000);
    if (!rl.allowed) return json({ error: 'Demasiados intentos desde esta conexión. Inténtalo más tarde.' }, 429);
    await recordFailedAttempt(env, ip);
    await ensureClientes(env);
    const c = await env.DB.prepare('SELECT codigo, nombre, apellido, marca, modelo, telefono FROM EnsanMeca_clientes WHERE patente = ?').bind(patente).first();
    if (!c || c.telefono !== telefono) return error('Esa patente no está registrada con ese celular.', 404);
    return json({ success: true, codigo: c.codigo, nombre: c.nombre, apellido: c.apellido, marca: c.marca || '', modelo: c.modelo || '', patente });
  } catch (e) {
    return error('No se pudo revisar tus datos. Inténtalo otra vez.', 500);
  }
}
