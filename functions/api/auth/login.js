// functions/api/auth/login.js — Login admin
import { cors, json, error, sha256, createJWT, ensureSchema } from '../../_lib/shared.js';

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

    const passwordHash = await sha256(password + (env.JWT_SECRET || 'mecanico247_salt_2026'));
    const user = await env.DB.prepare(
      'SELECT id, email, name, role FROM EnsanMeca_users WHERE email = ? AND password_hash = ?'
    ).bind(email, passwordHash).first();

    if (!user) {
      return error('Credenciales inválidas', 401);
    }

    const secret = env.JWT_SECRET || 'mecanico247_default_secret_2026';
    const token = await createJWT({
      sub: user.id,
      email: user.email,
      role: user.role,
      exp: Math.floor(Date.now() / 1000) + (60 * 60 * 24 * 7),
    }, secret);

    return json({ success: true, token, user });
  } catch (e) {
    return error('Error: ' + e.message, 500);
  }
}
