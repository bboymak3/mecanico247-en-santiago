// functions/api/products/index.js — Listar y crear productos
import { cors, json, error, requireAuth, ensureSchema, slugify, canManageBusiness } from '../../_lib/shared.js';

export async function onRequestOptions() {
  return new Response(null, { headers: cors });
}

// ─── GET ─────────────────────────────────────────────────────
export async function onRequestGet(context) {
  const { request, env } = context;
  try {
    await ensureSchema(env);
    const url = new URL(request.url);
    const p = url.searchParams;

    // Público: solo productos activos de negocios aprobados.
    // mine=1 (dueño) → todos los productos de sus talleres; admin=1 (admin) → todos.
    const auth = (p.get('mine') || p.get('admin')) ? await requireAuth(request, env) : null;
    let conditions = ['p.status = ?', "b.status = 'approved'"];
    let bindings = ['active'];
    if (auth && p.get('admin') && auth.role === 'admin') { conditions = ['1 = 1']; bindings = []; }
    else if (auth && p.get('mine')) { conditions = ['b.user_id = ?']; bindings = [auth.sub]; }

    if (p.get('featured')) { conditions.push('p.featured = 1'); }
    if (p.get('business_id')) { conditions.push('p.business_id = ?'); bindings.push(parseInt(p.get('business_id'), 10)); }
    if (p.get('category')) { conditions.push('p.category = ?'); bindings.push(p.get('category')); }
    if (p.get('search')) {
      conditions.push('(p.name LIKE ? OR p.description LIKE ?)');
      const q = '%' + p.get('search') + '%';
      bindings.push(q, q);
    }

    // Categorías con conteo (para los filtros del marketplace)
    if (p.get('facets')) {
      const f = await env.DB.prepare(`SELECT p.category, COUNT(*) AS total FROM EnsanMeca_products p JOIN EnsanMeca_businesses b ON p.business_id = b.id WHERE p.status = 'active' AND b.status = 'approved' AND p.category IS NOT NULL GROUP BY p.category ORDER BY MIN(p.id)`).all();
      return json({ categories: f.results || [] });
    }

    const page = parseInt(p.get('page') || '1', 10);
    const limit = Math.min(parseInt(p.get('limit') || '12', 10), 100);
    const offset = (page - 1) * limit;

    const where = conditions.join(' AND ');
    const rows = await env.DB.prepare(`
      SELECT p.id, p.name, p.slug, p.description, p.price, p.image, p.category, p.featured, p.status, p.business_id,
             b.status as business_status, b.name as business_name, b.slug as business_slug, b.whatsapp as business_whatsapp, b.website as business_website
      FROM EnsanMeca_products p
      JOIN EnsanMeca_businesses b ON p.business_id = b.id
      WHERE ${where}
      ORDER BY p.featured DESC, p.created_at DESC, p.id ASC
      LIMIT ? OFFSET ?
    `).bind(...bindings, limit, offset).all();

    const countRow = await env.DB.prepare(`SELECT COUNT(*) as total FROM EnsanMeca_products p JOIN EnsanMeca_businesses b ON p.business_id = b.id WHERE ${where}`).bind(...bindings).first();

    return json({
      products: rows.results || [],
      total: (countRow && countRow.total) || 0,
      page, limit,
    });
  } catch (e) {
    return error('Error: ' + e.message, 500);
  }
}

// ─── POST ────────────────────────────────────────────────────
export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    await ensureSchema(env);
    const payload = await requireAuth(request, env);
    if (!payload) return error('No autorizado', 401);

    const body = await request.json();
    if (!body.name) return error('Nombre es requerido');
    if (!body.business_id) return error('business_id es requerido');
    if (!(await canManageBusiness(env, payload, parseInt(body.business_id, 10)))) return error('No autorizado para este taller', 403);
    const isAdmin = payload.role === 'admin';
    if (!isAdmin && body.image && !String(body.image).startsWith('mecanico247/')) return error('Imagen no válida');
    if (!isAdmin) {
      const n = await env.DB.prepare('SELECT COUNT(*) c FROM EnsanMeca_products WHERE business_id = ?').bind(parseInt(body.business_id, 10)).first();
      if (n && n.c >= 300) return error('Máximo 300 productos por taller');
    }

    const slug = slugify(body.name) + '-' + Math.random().toString(36).slice(2, 6);
    const result = await env.DB.prepare(`
      INSERT INTO EnsanMeca_products (business_id, name, slug, description, price, category, image, stock, status, featured)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      parseInt(body.business_id, 10),
      body.name,
      slug,
      body.description || null,
      body.price ? parseInt(body.price, 10) : null,
      body.category || null,
      body.image || null,
      body.stock ? parseInt(body.stock, 10) : 1,
      isAdmin ? (body.status || 'active') : 'active',
      isAdmin && body.featured ? 1 : 0
    ).run();

    return json({ success: true, id: result.meta.last_row_id, slug });
  } catch (e) {
    return error('Error: ' + e.message, 500);
  }
}
