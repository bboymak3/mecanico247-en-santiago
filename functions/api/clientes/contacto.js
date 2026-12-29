// functions/api/clientes/contacto.js — anota que un cliente registrado contactó a un taller
// desde el directorio (WhatsApp o llamada). Así el dueño sabe qué taller recibió a quién.
// Público, pero solo anota si el código existe; no devuelve ningún dato.
import { cors, json, checkRateLimit, recordFailedAttempt, getClientIP, slugify } from '../../_lib/shared.js';
import { ensureClientes, codigoValido } from '../../_lib/clientes.js';

export async function onRequestOptions() {
  return new Response(null, { headers: cors });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    let body = {};
    try { body = JSON.parse(await request.text()); } catch { return json({ ok: true }); }
    const codigo = String(body.codigo || '').toUpperCase();
    const slug = slugify(body.slug || '').slice(0, 80) || null;
    const via = body.via === 'llamada' ? 'llamada' : 'whatsapp';
    if (!codigoValido(codigo)) return json({ ok: true });

    const ip = 'ctc:' + getClientIP(request);
    const rl = await checkRateLimit(env, ip, 30, 3600000);
    if (!rl.allowed) return json({ ok: true });
    await recordFailedAttempt(env, ip);

    await ensureClientes(env);
    const c = await env.DB.prepare('SELECT id FROM EnsanMeca_clientes WHERE codigo = ?').bind(codigo).first();
    if (c) await env.DB.prepare('INSERT INTO EnsanMeca_clientes_contactos (cliente_id, business_slug, via) VALUES (?, ?, ?)').bind(c.id, slug, via).run();
    return json({ ok: true });
  } catch (e) {
    return json({ ok: true });
  }
}
