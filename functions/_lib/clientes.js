// functions/_lib/clientes.js — clientes (dueños de autos) que se registran gratis en el directorio.
// Sus datos (patente, nombre, teléfono) son privados: solo el administrador los ve.
export async function ensureClientes(env) {
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS EnsanMeca_clientes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    patente TEXT UNIQUE NOT NULL,
    nombre TEXT NOT NULL,
    apellido TEXT NOT NULL,
    telefono TEXT NOT NULL,
    acepta_promos INTEGER DEFAULT 0,
    codigo TEXT UNIQUE NOT NULL,
    created_at TEXT DEFAULT (datetime('now'))
  )`).run();
  // Columnas que se sumaron después (marca y modelo del vehículo). Si ya existen, no pasa nada.
  for (const col of ['marca', 'modelo']) {
    try { await env.DB.prepare(`ALTER TABLE EnsanMeca_clientes ADD COLUMN ${col} TEXT`).run(); } catch (e) { /* ya existe */ }
  }
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS EnsanMeca_clientes_contactos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cliente_id INTEGER NOT NULL,
    business_slug TEXT,
    via TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  )`).run();
}

// Patente chilena: letras y números, sin espacios ni guiones (ej. ABCD12, AB1234, motos ABC12)
export function limpiarPatente(v) {
  const p = String(v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return /^[A-Z]{2,4}[0-9]{2,4}$/.test(p) && p.length >= 5 && p.length <= 6 ? p : null;
}

// Teléfono: se guarda como +56XXXXXXXXX
export function limpiarTelefono(v) {
  let d = String(v ?? '').replace(/\D/g, '');
  if (d.startsWith('56')) d = d.slice(2);
  if (d.length === 8) d = '9' + d;
  return /^[2-9][0-9]{8}$/.test(d) ? '+56' + d : null;
}

const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function nuevoCodigo() {
  const b = crypto.getRandomValues(new Uint8Array(6));
  return 'M247-' + [...b].map((x) => LETRAS[x % LETRAS.length]).join('');
}
// Marca o modelo: letras, números y signos simples
export function limpiarVehiculo(v, n = 40) {
  const t = String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
  return /^[\p{L}0-9 .\-\/+]{1,40}$/u.test(t) ? t : '';
}

export const codigoValido = (c) => /^M247-[A-Z0-9]{6}$/.test(String(c || ''));
