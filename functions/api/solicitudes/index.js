// functions/api/solicitudes/index.js — Solicitudes para unirse a la app multimecanico247
//  POST (público): un taller pide unirse desde /unirse/. Queda "nueva" en el panel admin.
//  GET  (solo admin): lista de solicitudes para el panel. El admin crea la invitación en
//       multimecanico247 y se la reenvía al taller por WhatsApp.
import { cors, json, error, requireAdmin, checkRateLimit, recordFailedAttempt, getClientIP } from '../../_lib/shared.js';
import { ensureSolicitudes } from '../../_lib/solicitudes.js';

const clean = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

export async function onRequestOptions() {
  return new Response(null, { headers: cors });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    let body;
    try { body = await request.json(); } catch { return error('Datos no válidos'); }
    // Campo trampa para bots: si viene lleno, se responde OK sin guardar
    if (clean(body.sitio_web, 200)) return json({ success: true });

    const business_name = clean(body.business_name, 100);
    const contact_name = clean(body.contact_name, 80);
    const phone = clean(body.phone, 30);
    const email = clean(body.email, 120).toLowerCase();
    const comuna = clean(body.comuna, 60);
    const message = String(body.message ?? '').trim().slice(0, 1000);

    if (!business_name) return error('Escribe el nombre de tu taller');
    if (!contact_name) return error('Escribe tu nombre');
    if (phone.replace(/\D/g, '').length < 8) return error('Escribe un celular o WhatsApp válido');
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return error('El email no es válido');
    if (!comuna) return error('Elige tu comuna');

    // Anti-spam: máx. 5 solicitudes por conexión cada hora
    const ip = 'sol:' + getClientIP(request);
    const rl = await checkRateLimit(env, ip, 5, 3600000);
    if (!rl.allowed) return json({ error: 'Ya recibimos varias solicitudes desde esta conexión. Inténtalo más tarde.' }, 429);

    await ensureSolicitudes(env);
    await env.DB.prepare('INSERT INTO EnsanMeca_app_requests (business_name, contact_name, phone, email, comuna, message) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(business_name, contact_name, phone, email || null, comuna, message || null).run();
    await recordFailedAttempt(env, ip); // cuenta la solicitud dentro del límite
    return json({ success: true });
  } catch (e) {
    return error('Error: ' + e.message, 500);
  }
}

export async function onRequestGet(context) {
  const { request, env } = context;
  try {
    const admin = await requireAdmin(request, env);
    if (!admin) return error('No autorizado', 401);
    await ensureSolicitudes(env);
    const { results } = await env.DB.prepare(
      "SELECT * FROM EnsanMeca_app_requests ORDER BY CASE status WHEN 'nueva' THEN 0 ELSE 1 END, id DESC LIMIT 500"
    ).all();
    return json({ requests: results || [] });
  } catch (e) {
    return error('Error: ' + e.message, 500);
  }
}
