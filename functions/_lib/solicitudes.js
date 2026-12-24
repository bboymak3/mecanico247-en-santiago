// functions/_lib/solicitudes.js — tabla de solicitudes para unirse a la app multimecanico247
export async function ensureSolicitudes(env) {
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS EnsanMeca_app_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    business_name TEXT NOT NULL,
    contact_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT,
    comuna TEXT,
    message TEXT,
    status TEXT DEFAULT 'nueva',
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  )`).run();
}
