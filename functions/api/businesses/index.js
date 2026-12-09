// functions/api/businesses/index.js — Listar y crear negocios
import { cors, json, error, requireAuth, ensureSchema, slugify } from '../../_lib/shared.js';

export async function onRequestOptions() {
  return new Response(null, { headers: cors });
}

// ─── GET: Listar negocios ────────────────────────────────────
export async function onRequestGet(context) {
  const { request, env } = context;
  try {
    await ensureSchema(env);

    const url = new URL(request.url);
    const p = url.searchParams;

    const conditions = ['b.status = ?'];
    const bindings = ['approved'];

    if (p.get('featured')) { conditions.push('b.featured = 1'); }
    if (p.get('categoria')) { conditions.push('b.categoria_slug = ?'); bindings.push(p.get('categoria')); }
    if (p.get('comuna')) {
      conditions.push("(LOWER(b.comuna) = LOWER(?) OR (LOWER(?) = 'santiago' AND LOWER(b.comuna) IN ('rm santiago','region metropolitana de santiago','región metropolitana de santiago')))");
      bindings.push(p.get('comuna'), p.get('comuna'));
    }
    if (p.get('search')) {
      conditions.push('(b.name LIKE ? OR b.description LIKE ? OR b.short_description LIKE ?)');
      const q = '%' + p.get('search') + '%';
      bindings.push(q, q, q);
    }
    if (p.get('user_id')) { conditions.push('b.user_id = ?'); bindings.push(parseInt(p.get('user_id'), 10)); }

    // Admin puede ver pendientes
    const authPayload = await requireAuth(request, env);
    if (authPayload && p.get('status')) {
      // Override the 'approved' filter
      // Admite lista separada por comas: status=approved,pending,rejected
      const sts = p.get('status').split(',').map((x) => x.trim()).filter((x) => ['approved', 'pending', 'rejected'].includes(x));
      if (sts.length) {
        conditions[0] = 'b.status IN (' + sts.map(() => '?').join(',') + ')';
        bindings.splice(0, 1, ...sts);
      }
    }

    const page = parseInt(p.get('page') || '1', 10);
    const limit = Math.min(parseInt(p.get('limit') || '12', 10), 100);
    const offset = (page - 1) * limit;
    const sort = p.get('sort') || 'order';

    // Por defecto: orden manual del directorio (sort_order), luego id
    let orderBy = 'b.sort_order ASC, b.id ASC';
    if (sort === 'newest') orderBy = 'b.created_at DESC';
    else if (sort === 'oldest') orderBy = 'b.created_at ASC';
    else if (sort === 'name') orderBy = 'b.name ASC';
    else if (sort === 'featured') orderBy = 'b.featured DESC, b.sort_order ASC, b.id ASC';

    const where = conditions.join(' AND ');
    const sql = `
      SELECT b.id, b.name, b.slug, b.short_description, b.description,
             b.categoria_slug, b.phone, b.whatsapp, b.email, b.website,
             b.comuna, b.ciudad, b.logo, b.banner, b.featured, b.sort_order, b.status,
             b.views, b.created_at,
             c.name as categoria_nombre, c.icon as categoria_icon
      FROM EnsanMeca_businesses b
      LEFT JOIN EnsanMeca_categories c ON b.categoria_slug = c.slug
      WHERE ${where}
      ORDER BY ${orderBy}
      LIMIT ? OFFSET ?
    `;
    bindings.push(limit, offset);

    const rows = await env.DB.prepare(sql).bind(...bindings).all();

    // Count total
    const countSql = `SELECT COUNT(*) as total FROM EnsanMeca_businesses b WHERE ${where}`;
    const countBindings = bindings.slice(0, -2); // remove limit/offset
    const totalRow = await env.DB.prepare(countSql).bind(...countBindings).first();

    return json({
      businesses: rows.results || [],
      total: (totalRow && totalRow.total) || 0,
      page,
      limit,
    });
  } catch (e) {
    return error('Error: ' + e.message, 500);
  }
}

// ─── POST: Crear negocio (requiere auth) ─────────────────────
export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    await ensureSchema(env);
    const payload = await requireAuth(request, env);
    if (!payload) return error('No autorizado', 401);

    const body = await request.json();
    const name = (body.name || '').trim();
    if (!name) return error('Nombre es requerido');

    let slug = body.slug ? slugify(body.slug) : slugify(name);
    // Ensure slug uniqueness
    let suffix = 0;
    while (true) {
      const exists = await env.DB.prepare('SELECT id FROM EnsanMeca_businesses WHERE slug = ?').bind(slug).first();
      if (!exists) break;
      suffix++;
      slug = slugify(name) + '-' + suffix;
    }

    const result = await env.DB.prepare(`
      INSERT INTO EnsanMeca_businesses (
        user_id, name, slug, description, short_description,
        categoria_slug, categoria_id, phone, whatsapp, email, website,
        address, comuna, ciudad, region, logo, banner, services, hours,
        status, featured
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      payload.sub,
      name,
      slug,
      body.description || null,
      body.short_description || null,
      body.categoria_slug || null,
      body.categoria_id || null,
      body.phone || null,
      body.whatsapp || null,
      body.email || null,
      body.website || null,
      body.address || null,
      body.comuna || null,
      body.ciudad || 'Santiago',
      body.region || 'Región Metropolitana',
      body.logo || null,
      body.banner || null,
      body.services || null,
      body.hours || null,
      body.status || 'pending',
      body.featured ? 1 : 0
    ).run();

    const newId = result.meta.last_row_id;
    return json({ success: true, id: newId, slug });
  } catch (e) {
    return error('Error: ' + e.message, 500);
  }
}
