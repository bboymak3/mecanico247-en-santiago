// functions/api/upload.js — Subir imagen a R2
import { cors, json, error, requireAuth, ensureSchema } from '../_lib/shared.js';

export async function onRequestOptions() {
  return new Response(null, { headers: cors });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    await ensureSchema(env);
    const payload = await requireAuth(request, env);
    if (!payload) return error('No autorizado', 401);

    if (!env.IMAGES_BUCKET) {
      return error('Bucket R2 no configurado', 500);
    }

    const formData = await request.formData();
    const file = formData.get('file');
    if (!file) return error('Archivo requerido');

    const businessId = formData.get('business_id') || 'general';
    const productId = formData.get('product_id');
    const subfolder = productId ? `products/${productId}` : `businesses/${businessId}`;
    const ext = (file.name || '').split('.').pop().toLowerCase() || 'jpg';
    const filename = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const r2Key = `mecanico247/${subfolder}/${filename}`;

    await env.IMAGES_BUCKET.put(r2Key, file.stream(), {
      httpMetadata: { contentType: file.type || 'image/jpeg' },
    });

    // Save metadata in DB
    if (productId) {
      await env.DB.prepare('INSERT INTO EnsanMeca_images (product_id, r2_key) VALUES (?, ?)').bind(parseInt(productId, 10), r2Key).run();
    } else if (businessId !== 'general') {
      await env.DB.prepare('INSERT INTO EnsanMeca_images (business_id, r2_key) VALUES (?, ?)').bind(parseInt(businessId, 10), r2Key).run();
    }

    return json({ success: true, key: r2Key, url: `/api/serve?key=${encodeURIComponent(r2Key)}` });
  } catch (e) {
    return error('Error: ' + e.message, 500);
  }
}
