// functions/_lib/shared.js — utilidades compartidas
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export const cors = corsHeaders;

export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

export function error(message, status = 400) {
  return json({ error: message }, status);
}

export async function sha256(message) {
  const msgBuffer = new TextEncoder().encode(message);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

// ─── PBKDF2 password hashing (100k iterations) ─────────────
const enc = () => new TextEncoder();

export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc().encode(password), { name: 'PBKDF2' }, false, ['deriveBits']);
  const hashBuf = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' }, key, 256);
  const saltHex = Array.from(salt).map((b) => b.toString(16).padStart(2, '0')).join('');
  const hashHex = Array.from(new Uint8Array(hashBuf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  return `pbkdf2$100000$${saltHex}$${hashHex}`;
}

export async function verifyPassword(password, storedHash) {
  if (String(storedHash || '').startsWith('pbkdf2$')) {
    const [, iterations, saltHex, expectedHash] = storedHash.split('$');
    const salt = new Uint8Array(saltHex.match(/.{2}/g).map((b) => parseInt(b, 16)));
    const key = await crypto.subtle.importKey('raw', enc().encode(password), { name: 'PBKDF2' }, false, ['deriveBits']);
    const hashBuf = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: parseInt(iterations, 10), hash: 'SHA-256' }, key, 256);
    const computedHash = Array.from(new Uint8Array(hashBuf)).map((b) => b.toString(16).padStart(2, '0')).join('');
    return computedHash === expectedHash;
  }
  // El formato antiguo dependía de la clave del sitio; ya no queda ninguna cuenta con él.
  return false;
}

// ─── Rate limiting ──────────────────────────────────────────
export async function checkRateLimit(env, ip, max = 5, windowMs = 900000) {
  try {
    const now = Date.now();
    const since = now - windowMs;
    const row = await env.DB.prepare(
      'SELECT COUNT(*) as c FROM EnsanMeca_login_attempts WHERE ip = ? AND ts > ?'
    ).bind(ip, since).first();
    if (row && row.c >= max) {
      return { allowed: false, remaining: 0, retryAfter: Math.ceil(windowMs / 1000) };
    }
    return { allowed: true, remaining: max - (row?.c || 0), retryAfter: 0 };
  } catch (e) {
    // If table doesn't exist yet, allow
    return { allowed: true, remaining: max, retryAfter: 0 };
  }
}

export async function recordFailedAttempt(env, ip) {
  try {
    await env.DB.prepare('INSERT INTO EnsanMeca_login_attempts (ip, ts) VALUES (?, ?)').bind(ip, Date.now()).run();
  } catch (e) { /* table might not exist */ }
}

export function getClientIP(request) {
  const cf = request.cf;
  if (cf && cf.ip) return cf.ip;
  const xff = request.headers.get('X-Forwarded-For');
  if (xff) return xff.split(',')[0].trim();
  return 'unknown';
}

// ─── JWT ────────────────────────────────────────────────────
function base64url(data) {
  const str = typeof data === 'string' ? data : JSON.stringify(data);
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64urlDecode(str) {
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  const pad = base64.length % 4;
  if (pad) base64 += '='.repeat(4 - pad);
  return JSON.parse(atob(base64));
}

export async function createJWT(payload, secret) {
  const header = { alg: 'HS256', typ: 'JWT' };
  const headerB64 = base64url(header);
  const payloadB64 = base64url(payload);
  const data = `${headerB64}.${payloadB64}`;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(data));
  const signatureB64 = base64url(String.fromCharCode(...new Uint8Array(signature)));
  return `${data}.${signatureB64}`;
}

export async function verifyJWT(token, secret) {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, signatureB64] = parts;
  const data = `${headerB64}.${payloadB64}`;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  let sigBase64 = signatureB64.replace(/-/g, '+').replace(/_/g, '/');
  const sigPad = sigBase64.length % 4;
  if (sigPad) sigBase64 += '='.repeat(4 - sigPad);
  const sigBytes = Uint8Array.from(atob(sigBase64), (c) => c.charCodeAt(0));
  const isValid = await crypto.subtle.verify('HMAC', key, sigBytes, encoder.encode(data));
  if (!isValid) return null;
  const payload = base64urlDecode(payloadB64);
  if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) return null;
  return payload;
}

export function getAuthFromRequest(request) {
  const auth = request.headers.get('Authorization') || '';
  const match = auth.match(/^Bearer\s+(.+)$/);
  return match ? match[1] : null;
}

// La clave que firma los inicios de sesión la crea el propio sitio, al azar, la primera vez
// que hace falta, y vive solo en su base de datos privada. Ninguna ruta lee esa tabla.
// Si existe un secreto CLAVE_SESIONES en Cloudflare, manda ese. No hay clave de repuesto:
// sin base de datos nadie entra, y las páginas públicas siguen funcionando.
let claveGuardada = null;
export async function claveSesiones(env) {
  if (claveValida(env.CLAVE_SESIONES)) return env.CLAVE_SESIONES;
  if (claveGuardada) return claveGuardada;
  const leer = () => env.DB.prepare("SELECT valor FROM EnsanMeca_privado WHERE nombre = 'clave_sesiones'").first('valor');
  try {
    let c = await leer().catch(() => null);
    if (!c) {
      await env.DB.prepare("CREATE TABLE IF NOT EXISTS EnsanMeca_privado (nombre TEXT PRIMARY KEY, valor TEXT NOT NULL, creado_at DATETIME DEFAULT CURRENT_TIMESTAMP)").run();
      const nueva = [...crypto.getRandomValues(new Uint8Array(48))].map(b => b.toString(16).padStart(2, '0')).join('');
      // Si dos visitas llegan a la vez, solo una guarda la suya y las dos leen la misma.
      await env.DB.prepare("INSERT OR IGNORE INTO EnsanMeca_privado (nombre, valor) VALUES ('clave_sesiones', ?)").bind(nueva).run();
      c = await leer();
    }
    if (claveValida(c)) return (claveGuardada = c);
  } catch { /* sin detalles en el registro, a propósito */ }
  console.error('No se pudo leer la clave de sesiones');
  return null;
}
const claveValida = (c) => typeof c === 'string' && c.length >= 32;
export const sinClave = () => error('El inicio de sesión está en mantenimiento. Intenta más tarde.', 503);

export async function requireAuth(request, env) {
  const token = getAuthFromRequest(request);
  if (!token) return null;
  const secret = await claveSesiones(env);
  if (!secret) return null;
  return await verifyJWT(token, secret);
}

export async function requireAdmin(request, env) {
  const p = await requireAuth(request, env);
  return p && p.role === 'admin' ? p : null;
}

// ¿El usuario autenticado es dueño del negocio (o admin)?
export async function canManageBusiness(env, payload, businessId) {
  if (!payload) return false;
  if (payload.role === 'admin') return true;
  const b = await env.DB.prepare('SELECT user_id FROM EnsanMeca_businesses WHERE id = ?').bind(businessId).first();
  return !!b && b.user_id === payload.sub;
}

// Place ID de Google: solo letras, números, guion y guion bajo
export function cleanPlaceId(v) {
  v = String(v || '').trim();
  return /^[A-Za-z0-9_-]{10,200}$/.test(v) ? v : null;
}

// Enlace de reseñas de Google (g.page/r/.../review, search.google.com, google.com/maps, maps.app.goo.gl)
export function cleanReviewUrl(v) {
  v = String(v || '').trim();
  return /^https:\/\/(g\.page|g\.co|share\.google|goo\.gl|maps\.app\.goo\.gl|search\.google\.com|www\.google\.com|google\.com)\/[^\s<>"']*$/i.test(v) ? v : null;
}

export function safeUrl(u) {
  u = String(u || '').trim();
  return /^https?:\/\//i.test(u) ? u : null;
}

export function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .substring(0, 80);
}

// ─── ensureSchema con cache ─────────────────────────────────
let _schemaReady = false;

export async function ensureSchema(env) {
  if (_schemaReady) return;
  const stmts = [
    `CREATE TABLE IF NOT EXISTS EnsanMeca_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT,
      role TEXT DEFAULT 'admin',
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS EnsanMeca_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      icon TEXT DEFAULT 'fa-wrench',
      description TEXT,
      sort_order INTEGER DEFAULT 0,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS EnsanMeca_businesses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      name TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      description TEXT,
      short_description TEXT,
      categoria_slug TEXT,
      categoria_id INTEGER,
      phone TEXT,
      whatsapp TEXT,
      email TEXT,
      website TEXT,
      address TEXT,
      comuna TEXT,
      ciudad TEXT DEFAULT 'Santiago',
      region TEXT DEFAULT 'Región Metropolitana',
      logo TEXT,
      banner TEXT,
      services TEXT,
      hours TEXT,
      status TEXT DEFAULT 'pending',
      featured INTEGER DEFAULT 0,
      sort_order INTEGER DEFAULT 999,
      views INTEGER DEFAULT 0,
      expires_at TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS EnsanMeca_products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      business_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      slug TEXT,
      description TEXT,
      price INTEGER,
      currency TEXT DEFAULT 'CLP',
      category TEXT,
      image TEXT,
      stock INTEGER DEFAULT 1,
      status TEXT DEFAULT 'active',
      featured INTEGER DEFAULT 0,
      views INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS EnsanMeca_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      business_id INTEGER,
      product_id INTEGER,
      r2_key TEXT NOT NULL,
      alt TEXT,
      sort_order INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS EnsanMeca_settings (
      key TEXT PRIMARY KEY,
      value TEXT,
      updated_at TEXT DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS EnsanMeca_login_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ip TEXT NOT NULL,
      ts INTEGER NOT NULL
    )`,
    // Migración para bases existentes
    `CREATE TABLE IF NOT EXISTS EnsanMeca_google_reviews (
      business_id INTEGER PRIMARY KEY,
      data TEXT NOT NULL,
      fetched_at INTEGER NOT NULL
    )`,
    `ALTER TABLE EnsanMeca_businesses ADD COLUMN sort_order INTEGER DEFAULT 999`,
    `ALTER TABLE EnsanMeca_businesses ADD COLUMN google_place_id TEXT`,
    `ALTER TABLE EnsanMeca_businesses ADD COLUMN google_review_url TEXT`,
    `ALTER TABLE EnsanMeca_businesses ADD COLUMN google_profile_url TEXT`,
    `ALTER TABLE EnsanMeca_businesses ADD COLUMN google_rating REAL`,
    `ALTER TABLE EnsanMeca_businesses ADD COLUMN google_review_count INTEGER`,
    `ALTER TABLE EnsanMeca_businesses ADD COLUMN google_rating_date TEXT`,
    `ALTER TABLE EnsanMeca_images ADD COLUMN etag TEXT`,
    `ALTER TABLE EnsanMeca_images ADD COLUMN bytes INTEGER`,
  ];
  for (const sql of stmts) {
    try { await env.DB.prepare(sql).run(); } catch (e) { /* already exists */ }
  }

  // Seed categories if empty
  const row = await env.DB.prepare('SELECT COUNT(*) as count FROM EnsanMeca_categories').first();
  if (!row || !row.count) {
    const cats = [
      ['Mecánico a Domicilio', 'mecanico-domicilio', 'fa-house-user', 1],
      ['Electromecánico', 'electromecanico', 'fa-bolt', 2],
      ['Taller Mecánico', 'taller-mecanico', 'fa-tools', 3],
      ['Grúas 24/7', 'gruas', 'fa-truck-pickup', 4],
      ['Autolavado', 'autolavado', 'fa-car-side', 5],
      ['Tapizado de Volantes', 'tapizado-volantes', 'fa-hands', 6],
      ['Scanner y Diagnóstico', 'scanner-diagnostico', 'fa-laptop-medical', 7],
      ['Frenos y Suspensión', 'frenos-suspension', 'fa-disc-drive', 8],
      ['Cambio de Aceite', 'cambio-aceite', 'fa-oil-can', 9],
      ['Distribución y Embrague', 'distribucion-embrague', 'fa-cogs', 10],
      ['Aire Acondicionado', 'aire-acondicionado', 'fa-snowflake', 11],
      ['Car Audio y Alarmas', 'car-audio-alarmas', 'fa-volume-up', 12],
      ['Neumáticos y Alineación', 'neumaticos-alineacion', 'fa-circle-notch', 13],
      ['Mecánico Chino', 'mecanico-chino', 'fa-car', 14],
      ['Camionetas y 4x4', 'camionetas-4x4', 'fa-truck-monster', 15],
      ['Repuestos y Accesorios', 'repuestos-accesorios', 'fa-shopping-bag', 16],
    ];
    for (const [name, slug, icon, sort] of cats) {
      await env.DB.prepare('INSERT OR IGNORE INTO EnsanMeca_categories (name, slug, icon, sort_order) VALUES (?, ?, ?, ?)').bind(name, slug, icon, sort).run();
    }
  }

  _schemaReady = true;
}
