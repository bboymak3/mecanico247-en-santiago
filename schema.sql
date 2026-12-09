-- ============================================================
-- MECÁNICO247 EN SANTIAGO — Esquema D1
-- Database: EnsanMeca_generico_db
-- Prefijo tablas: EnsanMeca_
-- ============================================================

-- ─── Tabla: usuarios (1 solo admin por ahora) ───────────────
CREATE TABLE IF NOT EXISTS EnsanMeca_users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT,
  role TEXT DEFAULT 'admin',
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

-- ─── Tabla: categorías mecánicas ────────────────────────────
CREATE TABLE IF NOT EXISTS EnsanMeca_categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  icon TEXT DEFAULT 'fa-wrench',
  description TEXT,
  sort_order INTEGER DEFAULT 0,
  is_active INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now'))
);

-- ─── Tabla: negocios (talleres) ─────────────────────────────
CREATE TABLE IF NOT EXISTS EnsanMeca_businesses (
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
  services TEXT,            -- JSON array of services
  hours TEXT,               -- horario de atención
  status TEXT DEFAULT 'pending',  -- pending | approved | rejected
  featured INTEGER DEFAULT 0,
  sort_order INTEGER DEFAULT 999,   -- orden manual en listados (1 = primero)
  views INTEGER DEFAULT 0,
  expires_at TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES EnsanMeca_users(id),
  FOREIGN KEY (categoria_id) REFERENCES EnsanMeca_categories(id)
);
CREATE INDEX IF NOT EXISTS idx_mecanico247_biz_status ON EnsanMeca_businesses(status);
CREATE INDEX IF NOT EXISTS idx_mecanico247_biz_categoria ON EnsanMeca_businesses(categoria_slug);
CREATE INDEX IF NOT EXISTS idx_mecanico247_biz_comuna ON EnsanMeca_businesses(comuna);
CREATE INDEX IF NOT EXISTS idx_mecanico247_biz_featured ON EnsanMeca_businesses(featured);
CREATE INDEX IF NOT EXISTS idx_mecanico247_biz_slug ON EnsanMeca_businesses(slug);

-- ─── Tabla: productos ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS EnsanMeca_products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  business_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  slug TEXT,
  description TEXT,
  price INTEGER,
  currency TEXT DEFAULT 'CLP',
  category TEXT,            -- repuestos, accesorios, herramientas, etc.
  image TEXT,
  stock INTEGER DEFAULT 1,
  status TEXT DEFAULT 'active',
  featured INTEGER DEFAULT 0,
  views INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (business_id) REFERENCES EnsanMeca_businesses(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_mecanico247_prod_biz ON EnsanMeca_products(business_id);
CREATE INDEX IF NOT EXISTS idx_mecanico247_prod_featured ON EnsanMeca_products(featured);
CREATE INDEX IF NOT EXISTS idx_mecanico247_prod_status ON EnsanMeca_products(status);

-- ─── Tabla: imágenes ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS EnsanMeca_images (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  business_id INTEGER,
  product_id INTEGER,
  r2_key TEXT NOT NULL,
  alt TEXT,
  sort_order INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (business_id) REFERENCES EnsanMeca_businesses(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES EnsanMeca_products(id) ON DELETE CASCADE
);

-- ─── Tabla: contactos/leads ─────────────────────────────────
CREATE TABLE IF NOT EXISTS EnsanMeca_contacts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  business_id INTEGER,
  name TEXT,
  phone TEXT,
  email TEXT,
  message TEXT,
  source TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (business_id) REFERENCES EnsanMeca_businesses(id) ON DELETE CASCADE
);

-- ─── Tabla: configuración global ────────────────────────────
CREATE TABLE IF NOT EXISTS EnsanMeca_settings (
  key TEXT PRIMARY KEY,
  value TEXT,
  updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================================
-- INSERTS INICIALES — Categorías mecánicas
-- ============================================================
INSERT OR IGNORE INTO EnsanMeca_categories (name, slug, icon, description, sort_order) VALUES
  ('Mecánico a Domicilio', 'mecanico-domicilio', 'fa-house-user', 'Mecánicos que van a tu casa u oficina en toda la RM', 1),
  ('Electromecánico', 'electromecanico', 'fa-bolt', 'Sistema eléctrico automotriz, baterías, alternadores, motor arranque', 2),
  ('Taller Mecánico', 'taller-mecanico', 'fa-tools', 'Talleres establecidos con atención en local', 3),
  ('Grúas 24/7', 'gruas', 'fa-truck-pickup', 'Servicio de grúa y traslado de vehículos en Santiago', 4),
  ('Autolavado', 'autolavado', 'fa-car-side', 'Lavado, pulido, cerámico, tapices', 5),
  ('Tapizado de Volantes', 'tapizado-volantes', 'fa-hands', 'Recuperación y tapizado de volantes en cuero genuino', 6),
  ('Scanner y Diagnóstico', 'scanner-diagnostico', 'fa-laptop-medical', 'Diagnóstico computarizado multimarca', 7),
  ('Frenos y Suspensión', 'frenos-suspension', 'fa-disc-drive', 'Pastillas, discos, amortiguadores, tren delantero', 8),
  ('Cambio de Aceite', 'cambio-aceite', 'fa-oil-can', 'Cambio de aceite, filtros y mantención por kilometraje', 9),
  ('Distribución y Embrague', 'distribucion-embrague', 'fa-cogs', 'Correa distribución, kit embrague, volante motor', 10),
  ('Aire Acondicionado', 'aire-acondicionado', 'fa-snowflake', 'Recarga, reparación y mantención de A/A', 11),
  ('Car Audio y Alarmas', 'car-audio-alarmas', 'fa-volume-up', 'Audio, alarmas, GPS, cámaras de retroceso', 12),
  ('Neumáticos y Alineación', 'neumaticos-alineacion', 'fa-circle-notch', 'Venta, montaje, alineación y balanceo', 13),
  ('Mecánico Chino', 'mecanico-chino', 'fa-car', 'Especialistas en Chery, MG, JAC, BYD, Haval, Changan', 14),
  ('Camionetas y 4x4', 'camionetas-4x4', 'fa-truck-monster', 'Especialistas en camionetas, SUVs, diésel, doble cabina', 15),
  ('Repuestos y Accesorios', 'repuestos-accesorios', 'fa-shopping-bag', 'Venta de repuestos y accesorios automotrices', 16);

-- ============================================================
-- Settings iniciales
-- ============================================================
INSERT OR IGNORE INTO EnsanMeca_settings (key, value) VALUES
  ('site_name', 'Mecánico247 En Santiago'),
  ('site_tagline', 'Directorio automotriz'),
  ('site_description', 'Directorio comercial de talleres mecánicos y servicios automotrices en Santiago de Chile.'),
  ('primary_color', '#dc2626'),
  ('secondary_color', '#111827'),
  ('accent_color', '#10b981');

-- ============================================================
-- Usuario admin por defecto (password: mecanico247admin)
-- Hash bcrypt NO se puede generar en SQL puro — se hace desde
-- el primer login o vía API /api/auth/setup
-- ============================================================
-- El hash se inserta automáticamente al primer POST /api/auth/setup
