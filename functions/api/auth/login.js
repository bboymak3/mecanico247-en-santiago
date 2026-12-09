// functions/api/auth/login.js — Login admin
import { cors, json, error, createJWT, ensureSchema, verifyPassword, checkRateLimit, recordFailedAttempt, getClientIP } from '../../_lib/shared.js';

export async function onRequestOptions() {
  return new Response(null, { headers: cors });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    await ensureSchema(env);

    const body = await request.json();
    const email = (body.email || '').trim().toLowerCase();
    const password = body.password || '';

    if (!email || !password) {
      return error('Email y password son requeridos');
    }

    // Rate limiting: 5 intentos por IP cada 15 minutos
    const ip = getClientIP(request);
    const rl = await checkRateLimit(env, ip, 5, 900000);
    if (!rl.allowed) {
      return json({ error: `Demasiados intentos. Espera ${Math.ceil(rl.retryAfter / 60)} minutos.` }, 429);
    }

    // Buscar usuario por email
    const user = await env.DB.prepare(
      'SELECT id, email, name, role, password_hash FROM EnsanMeca_users WHERE email = ?'
    ).bind(email).first();

    if (!user) {
      await recordFailedAttempt(env, ip);
      return error('Credenciales inválidas', 401);
    }

    // Verificar password (soporta PBKDF2 nuevo + SHA-256 legacy)
    const secret = env.JWT_SECRET || 'mecanico247_default_secret_2026';
    const valid = await verifyPassword(password, user.password_hash, secret);

    if (!valid) {
      await recordFailedAttempt(env, ip);
      return error('Credenciales inválidas', 401);
    }

    const token = await createJWT({
      sub: user.id,
      email: user.email,
      role: user.role,
      exp: Math.floor(Date.now() / 1000) + (60 * 60 * 24 * 7),
    }, secret);

    return json({ success: true, token, user: { id: user.id, email: user.email, name: user.name, role: user.role } });
  } catch (e) {
    return error('Error: ' + e.message, 500);
  }
}
