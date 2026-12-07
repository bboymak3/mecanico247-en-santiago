// functions/api/auth/setup.js — Crear usuario admin inicial (solo si no existe)
import { cors, json, error, sha256, createJWT, ensureSchema } from '../../_lib/shared.js';

export async function onRequestOptions() {
  return new Response(null, { headers: cors });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    await ensureSchema(env);

    // Verificar si ya existe algún usuario
    const existing = await env.DB.prepare('SELECT COUNT(*) as count FROM EnsanMeca_users').first();
    if (existing && existing.count > 0) {
      return error('Ya existe un usuario admin. Usa /api/auth/login.', 403);
    }

    const body = await request.json();
    const email = (body.email || '').trim().toLowerCase();
    const password = body.password || '';
    const name = body.name || 'Administrador';

    if (!email || !password) {
      return error('Email y password son requeridos');
    }
    if (password.length < 6) {
      return error('La contraseña debe tener al menos 6 caracteres');
    }

    const passwordHash = await sha256(password + (env.JWT_SECRET || 'mecanico247_salt_2026'));
    const result = await env.DB.prepare(
      'INSERT INTO EnsanMeca_users (email, password_hash, name, role) VALUES (?, ?, ?, ?)'
    ).bind(email, passwordHash, name, 'admin').run();

    const userId = result.meta.last_row_id;
    const secret = env.JWT_SECRET || 'mecanico247_default_secret_2026';
    const token = await createJWT({
      sub: userId,
      email,
      role: 'admin',
      exp: Math.floor(Date.now() / 1000) + (60 * 60 * 24 * 7), // 7 días
    }, secret);

    return json({ success: true, token, user: { id: userId, email, name, role: 'admin' } });
  } catch (e) {
    return error('Error: ' + e.message, 500);
  }
}
