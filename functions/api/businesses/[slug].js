// functions/api/businesses/[slug].js — Detalle / actualizar / eliminar negocio
import { cors, json, error, requireAuth, ensureSchema, slugify } from '../../_lib/shared.js';

export async function onRequestOptions() {
  return new Response(null, { headers: cors });
}

// ─── GET by slug ─────────────────────────────────────────────
export async function onRequestGet(context) {
  const { request, env, params } = context;
  try {
    await ensureSchema(env);
    const slug = params.slug;
    if (!slug) return error('Slug requerido');

    const row = await env.DB.prepare(`
      SELECT b.*, c.name as categoria_nombre, c.icon as categoria_icon
      FROM EnsanMeca_businesses b
      LEFT JOIN EnsanMeca_categories c ON b.categoria_slug = c.slug
      WHERE b.slug = ?
    `).bind(slug).first();

    if (!row) return error('Negocio no encontrado', 404);

    // Solo admin puede ver pendientes
    if (row.status !== 'approved') {
      const payload = await requireAuth(request, env);
      if (!payload) return error('No autorizado', 401);
    }

    // Increment views (async, no await)
    env.DB.prepare('UPDATE EnsanMeca_businesses SET views = views + 1 WHERE id = ?').bind(row.id).run();

    // Get images
    const imgs = await env.DB.prepare('SELECT id, r2_key, alt, sort_order FROM EnsanMeca_images WHERE business_id = ? ORDER BY sort_order').bind(row.id).all();

    // Get products
    const prods = await env.DB.prepare('SELECT id, name, slug, description, price, image, featured FROM EnsanMeca_products WHERE business_id = ? AND status = ? ORDER BY featured DESC, created_at DESC').bind(row.id, 'active').all();

    return json({
      ...row,
      services: row.services ? JSON.parse(row.services) : [],
      images: imgs.results || [],
      products: prods.results || [],
    });
  } catch (e) {
    return error('Error: ' + e.message, 500);
  }
}

// ─── PUT (update) ────────────────────────────────────────────
export async function onRequestPut(context) {
  const { request, env, params } = context;
  try {
    await ensureSchema(env);
    const payload = await requireAuth(request, env);
    if (!payload) return error('No autorizado', 401);

    const slug = params.slug;
    const body = await request.json();

    // Get business
    const biz = await env.DB.prepare('SELECT id, user_id FROM EnsanMeca_businesses WHERE slug = ?').bind(slug).first();
    if (!biz) return error('Negocio no encontrado', 404);

    // Update
    const fields = ['name', 'description', 'short_description', 'categoria_slug', 'categoria_id',
                    'phone', 'whatsapp', 'email', 'website', 'address', 'comuna', 'ciudad', 'region',
                    'logo', 'banner', 'services', 'hours', 'status', 'featured', 'sort_order'];
    const setParts = [];
    const values = [];
    for (const f of fields) {
      if (body[f] !== undefined) {
        if (f === 'services' && typeof body[f] !== 'string') {
          setParts.push(`${f} = ?`);
          values.push(JSON.stringify(body[f]));
        } else if (f === 'featured') {
          setParts.push(`${f} = ?`);
          values.push(body[f] ? 1 : 0);
        } else {
          setParts.push(`${f} = ?`);
          values.push(body[f]);
        }
      }
    }
    if (body.slug && body.slug !== slug) {
      const newSlug = slugify(body.slug);
      // Check uniqueness
      const ex = await env.DB.prepare('SELECT id FROM EnsanMeca_businesses WHERE slug = ? AND id != ?').bind(newSlug, biz.id).first();
      if (!ex) {
        setParts.push('slug = ?');
        values.push(newSlug);
      }
    }
    if (!setParts.length) return error('Nada que actualizar');

    setParts.push("updated_at = datetime('now')");
    values.push(biz.id);

    await env.DB.prepare(`UPDATE EnsanMeca_businesses SET ${setParts.join(', ')} WHERE id = ?`).bind(...values).run();
    return json({ success: true });
  } catch (e) {
    return error('Error: ' + e.message, 500);
  }
}

// ─── DELETE ──────────────────────────────────────────────────
export async function onRequestDelete(context) {
  const { request, env, params } = context;
  try {
    await ensureSchema(env);
    const payload = await requireAuth(request, env);
    if (!payload) return error('No autorizado', 401);

    const slug = params.slug;
    const biz = await env.DB.prepare('SELECT id FROM EnsanMeca_businesses WHERE slug = ?').bind(slug).first();
    if (!biz) return error('Negocio no encontrado', 404);

    await env.DB.prepare('DELETE FROM EnsanMeca_businesses WHERE id = ?').bind(biz.id).run();
    return json({ success: true });
  } catch (e) {
    return error('Error: ' + e.message, 500);
  }
}
