// functions/api/upload.js — Subir imagen a R2
import { cors, json, error, requireAuth, ensureSchema, canManageBusiness } from '../_lib/shared.js';

const ALLOWED_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif'];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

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

    // Validar extensión
    const ext = (file.name || '').split('.').pop().toLowerCase() || '';
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return error(`Formato no permitido. Solo: ${ALLOWED_EXTENSIONS.join(', ')}`);
    }

    // Validar tamaño (leer el stream una vez para verificar)
    const arrayBuffer = await file.arrayBuffer();
    if (arrayBuffer.byteLength > MAX_FILE_SIZE) {
      return error('El archivo excede el tamaño máximo de 10 MB');
    }

    const businessId = formData.get('business_id') || 'general';
    const productId = formData.get('product_id');
    if (payload.role !== 'admin') {
      if (productId) return error('No autorizado', 403);
      if (businessId !== 'general' && !(await canManageBusiness(env, payload, parseInt(businessId, 10)))) return error('No autorizado', 403);
    }
    const subfolder = productId ? `products/${productId}` : `businesses/${businessId}`;
    const filename = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const r2Key = `mecanico247/${subfolder}/${filename}`;

    await env.IMAGES_BUCKET.put(r2Key, arrayBuffer, {
      httpMetadata: { contentType: file.type || `image/${ext === 'jpg' ? 'jpeg' : ext}` },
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
