// functions/api/auth/register.js — Registro público de dueños de taller (rol "owner")
import { cors, json, error, createJWT, claveSesiones, sinClave, ensureSchema, hashPassword, checkRateLimit, recordFailedAttempt, getClientIP } from '../../_lib/shared.js';

export async function onRequestOptions() {
  return new Response(null, { headers: cors });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    const secret = await claveSesiones(env);
    if (!secret) return sinClave();
    await ensureSchema(env);
    const body = await request.json();
    const name = String(body.name || '').trim().slice(0, 80);
    const email = String(body.email || '').trim().toLowerCase().slice(0, 120);
    const password = String(body.password || '');

    if (!name) return error('Nombre es requerido');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return error('Email no válido');
    if (password.length < 8) return error('La contraseña debe tener al menos 8 caracteres');

    // Anti-spam: máx. 5 registros por IP cada hora (clave distinta a la del login)
    const ip = 'reg:' + getClientIP(request);
    const rl = await checkRateLimit(env, ip, 5, 3600000);
    if (!rl.allowed) return json({ error: 'Demasiados registros desde esta conexión. Inténtalo más tarde.' }, 429);

    const exists = await env.DB.prepare('SELECT id FROM EnsanMeca_users WHERE email = ?').bind(email).first();
    if (exists) return error('Ya existe una cuenta con ese email. Ingresa con tu contraseña.', 409);

    const hash = await hashPassword(password);
    const r = await env.DB.prepare('INSERT INTO EnsanMeca_users (email, password_hash, name, role) VALUES (?, ?, ?, ?)')
      .bind(email, hash, name, 'owner').run();
    await recordFailedAttempt(env, ip); // cuenta el registro dentro del límite

    const token = await createJWT({
      sub: r.meta.last_row_id, email, role: 'owner',
      exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7,
    }, secret);
    return json({ success: true, token, user: { id: r.meta.last_row_id, email, name, role: 'owner' } });
  } catch (e) {
    return error('Error: ' + e.message, 500);
  }
}
