// functions/api/admin/images-dedupe.js — Detecta y elimina fotos duplicadas de galería (solo admin).
// Compara el CONTENIDO real de cada archivo (etag/MD5 de R2), no el nombre. Por llamada procesa
// hasta 40 fotos sin huella (límite de subrequests); el panel repite hasta terminar.
import { cors, json, error, requireAdmin, ensureSchema } from '../../_lib/shared.js';

export async function onRequestOptions() {
  return new Response(null, { headers: cors });
}

const BATCH = 40;

export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    await ensureSchema(env);
    if (!(await requireAdmin(request, env))) return error('No autorizado', 401);
    if (!env.IMAGES_BUCKET) return error('R2 no configurado', 500);
    const body = await request.json().catch(() => ({}));
    const apply = body.apply === true;
    const bid = Number.isInteger(body.business_id) ? body.business_id : null;
    const where = bid ? 'AND business_id = ?' : '';
    const bind = bid ? [bid] : [];

    // 1) Huella (etag) de las fotos que aún no la tienen
    const pend = await env.DB.prepare(`SELECT id, r2_key FROM EnsanMeca_images WHERE business_id IS NOT NULL AND etag IS NULL ${where} LIMIT ${BATCH}`).bind(...bind).all();
    for (const r of pend.results || []) {
      let tag = 'missing:' + r.id, size = null;
      try {
        const h = await env.IMAGES_BUCKET.head(r.r2_key);
        if (h && h.etag) { tag = h.etag; size = h.size; }
      } catch (e) { /* queda como missing */ }
      await env.DB.prepare('UPDATE EnsanMeca_images SET etag = ?, bytes = ? WHERE id = ?').bind(tag, size, r.id).run();
    }
    const left = await env.DB.prepare(`SELECT COUNT(*) c FROM EnsanMeca_images WHERE business_id IS NOT NULL AND etag IS NULL ${where}`).bind(...bind).first();
    if (left && left.c > 0) return json({ done: false, remaining: left.c });

    // 2) Grupos con el mismo contenido dentro de un mismo negocio
    const groups = await env.DB.prepare(`SELECT business_id, etag FROM EnsanMeca_images WHERE business_id IS NOT NULL AND etag NOT LIKE 'missing:%' ${where} GROUP BY business_id, etag HAVING COUNT(*) > 1`).bind(...bind).all();
    const remove = [];
    for (const g of groups.results || []) {
      const rows = (await env.DB.prepare('SELECT id, r2_key, alt FROM EnsanMeca_images WHERE business_id = ? AND etag = ? ORDER BY id').bind(g.business_id, g.etag).all()).results || [];
      // Se conserva la copia del sync (tiene nombre descriptivo y evita que se vuelva a insertar); si no, la más antigua.
      const keep = rows.find((r) => r.r2_key.startsWith('mecanico247/sync/')) || rows[0];
      for (const r of rows) if (r.id !== keep.id) remove.push({ id: r.id, key: r.r2_key, business_id: g.business_id, keep_id: keep.id });
    }
    if (!apply) return json({ done: true, applied: false, duplicates: remove.length, sample: remove.slice(0, 10) });

    // 3) Eliminar filas duplicadas (y el archivo de R2 solo si nadie más lo usa)
    let deleted = 0, files = 0;
    for (const r of remove) {
      await env.DB.prepare('DELETE FROM EnsanMeca_images WHERE id = ?').bind(r.id).run();
      deleted++;
      const used = await env.DB.prepare(
        `SELECT (SELECT COUNT(*) FROM EnsanMeca_images WHERE r2_key = ?1)
              + (SELECT COUNT(*) FROM EnsanMeca_businesses WHERE logo = ?1 OR banner = ?1)
              + (SELECT COUNT(*) FROM EnsanMeca_products WHERE image = ?1) AS n`).bind(r.key).first();
      if (used && used.n === 0) { try { await env.IMAGES_BUCKET.delete(r.key); files++; } catch (e) { /* ya no existe */ } }
    }
    return json({ done: true, applied: true, deleted, files_deleted: files });
  } catch (e) {
    return error('Error: ' + e.message, 500);
  }
}
