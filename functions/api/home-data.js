// functions/api/home-data.js — Datos agregados para index
import { cors, json, error, ensureSchema } from '../_lib/shared.js';

export async function onRequestOptions() {
  return new Response(null, { headers: cors });
}

export async function onRequestGet(context) {
  const { env } = context;
  try {
    await ensureSchema(env);

    const [featuredBiz, featuredProd, cats, stats] = await Promise.all([
      env.DB.prepare(`
        SELECT b.id, b.name, b.slug, b.short_description, b.categoria_slug,
               b.phone, b.whatsapp, b.comuna, b.logo, b.featured,
               c.name as categoria_nombre, c.icon as categoria_icon
        FROM EnsanMeca_businesses b
        LEFT JOIN EnsanMeca_categories c ON b.categoria_slug = c.slug
        WHERE b.status = 'approved' AND b.featured = 1
        ORDER BY b.sort_order ASC, b.id ASC LIMIT 8
      `).all(),
      env.DB.prepare(`
        SELECT p.id, p.name, p.slug, p.description, p.price, p.image, p.featured,
               b.name as business_name
        FROM EnsanMeca_products p
        LEFT JOIN EnsanMeca_businesses b ON p.business_id = b.id
        WHERE p.status = 'active' AND p.featured = 1
        ORDER BY p.created_at DESC LIMIT 8
      `).all(),
      env.DB.prepare(`
        SELECT c.slug, c.name, c.icon,
               (SELECT COUNT(*) FROM EnsanMeca_businesses b WHERE b.categoria_slug = c.slug AND b.status = 'approved') as business_count
        FROM EnsanMeca_categories c
        WHERE c.is_active = 1
        ORDER BY c.sort_order
      `).all(),
      env.DB.prepare(`
        SELECT
          (SELECT COUNT(*) FROM EnsanMeca_businesses WHERE status = 'approved') as total_businesses,
          (SELECT COUNT(*) FROM EnsanMeca_categories WHERE is_active = 1) as total_categories,
          (SELECT COUNT(DISTINCT comuna) FROM EnsanMeca_businesses WHERE status = 'approved' AND comuna IS NOT NULL) as total_comunas
      `).first(),
    ]);

    return json({
      featured_businesses: featuredBiz.results || [],
      featured_products: featuredProd.results || [],
      categories: cats.results || [],
      stats: stats || {},
    });
  } catch (e) {
    return error('Error: ' + e.message, 500);
  }
}
