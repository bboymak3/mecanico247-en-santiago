// functions/api/upload.js — Subir imagen a R2
// - Acepta jpg/png/webp/gif/avif (el navegador ya la convierte a WebP; ver js/cuenta.js).
// - Verifica el contenido real del archivo (firma), no solo la extensión.
// - Renombra con palabras clave separadas por guiones: <nombre-taller>-<categoria>-<comuna>-<tipo>-<xxxx>.<ext>
// - kind: logo | banner | galeria | producto
import { cors, json, error, requireAuth, ensureSchema, canManageBusiness, slugify } from '../_lib/shared.js';

const ALLOWED_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif'];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
const MAX_GALLERY = 30;                 // fotos de galería por taller (dueños)
const KINDS = ['logo', 'banner', 'galeria', 'producto'];

function sniff(buf) {
  const b = new Uint8Array(buf.slice(0, 16));
  const s = (a, o = 0) => a.every((v, i) => b[o + i] === v);
  if (s([0xff, 0xd8, 0xff])) return 'jpg';
  if (s([0x89, 0x50, 0x4e, 0x47])) return 'png';
  if (s([0x47, 0x49, 0x46, 0x38])) return 'gif';
  if (s([0x52, 0x49, 0x46, 0x46]) && s([0x57, 0x45, 0x42, 0x50], 8)) return 'webp';
  if (s([0x66, 0x74, 0x79, 0x70], 4) && (String.fromCharCode(...b.slice(8, 12)) === 'avif')) return 'avif';
  return null;
}
const MIME = { jpg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif' };

export async function onRequestOptions() {
  return new Response(null, { headers: cors });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    await ensureSchema(env);
    const payload = await requireAuth(request, env);
    if (!payload) return error('No autorizado', 401);
    if (!env.IMAGES_BUCKET) return error('Bucket R2 no configurado', 500);

    const formData = await request.formData();
    const file = formData.get('file');
    if (!file || typeof file === 'string') return error('Archivo requerido');

    const declared = (file.name || '').split('.').pop().toLowerCase();
    if (declared && !ALLOWED_EXTENSIONS.includes(declared)) {
      return error(`Formato no permitido. Solo: ${ALLOWED_EXTENSIONS.join(', ')}`);
    }
    const arrayBuffer = await file.arrayBuffer();
    if (arrayBuffer.byteLength > MAX_FILE_SIZE) return error('El archivo excede el tamaño máximo de 10 MB');
    const ext = sniff(arrayBuffer);
    if (!ext) return error('El archivo no es una imagen válida');

    const isAdmin = payload.role === 'admin';
    const businessIdRaw = formData.get('business_id') || 'general';
    const productId = formData.get('product_id');
    let kind = String(formData.get('kind') || (productId ? 'producto' : 'galeria')).toLowerCase();
    if (!KINDS.includes(kind)) kind = 'galeria';

    let biz = null;
    if (businessIdRaw !== 'general') {
      const bid = parseInt(businessIdRaw, 10);
      if (!(await canManageBusiness(env, payload, bid))) return error('No autorizado', 403);
      biz = await env.DB.prepare('SELECT id, name, comuna, categoria_slug, status FROM EnsanMeca_businesses WHERE id = ?').bind(bid).first();
      if (!biz) return error('Taller no encontrado', 404);
    } else if (productId && !isAdmin) {
      return error('No autorizado', 403);
    }

    // Palabras clave: del taller si existe; si no, las que envía el formulario
    const rawWords = biz
      ? [kind === 'producto' ? formData.get('keywords') : '', biz.name, biz.categoria_slug, biz.comuna, 'santiago'].filter(Boolean).join(' ')
      : String(formData.get('keywords') || 'taller mecanico santiago');
    const words = slugify(rawWords).split('-').filter(Boolean);
    const dedup = [...new Set(words)].join('-').slice(0, 70).replace(/-+$/, '') || 'taller-mecanico-santiago';
    const rand = Math.random().toString(36).slice(2, 6);
    const filename = `${dedup}-${kind}-${rand}.${ext}`;
    const folder = biz ? `businesses/${biz.id}` : (productId ? `products/${parseInt(productId, 10)}` : `businesses/u${payload.sub}`);
    const r2Key = `mecanico247/${folder}/${filename}`;

    if (kind === 'galeria' && biz && !isAdmin) {
      const n = await env.DB.prepare('SELECT COUNT(*) c FROM EnsanMeca_images WHERE business_id = ?').bind(biz.id).first();
      if (n && n.c >= MAX_GALLERY) return error(`Máximo ${MAX_GALLERY} fotos de galería por taller`);
    }

    await env.IMAGES_BUCKET.put(r2Key, arrayBuffer, { httpMetadata: { contentType: MIME[ext] } });

    let imageId = null;
    const alt = biz ? `${biz.name}${biz.comuna ? ' en ' + biz.comuna : ''}${kind === 'galeria' ? '' : ' (' + kind + ')'}` : null;
    if (productId) {
      await env.DB.prepare('INSERT INTO EnsanMeca_images (product_id, r2_key) VALUES (?, ?)').bind(parseInt(productId, 10), r2Key).run();
    } else if (biz && kind === 'galeria') {
      const r = await env.DB.prepare('INSERT INTO EnsanMeca_images (business_id, r2_key, alt) VALUES (?, ?, ?)').bind(biz.id, r2Key, alt).run();
      imageId = r.meta.last_row_id;
      // Cambios de un dueño sobre un taller aprobado vuelven a revisión
      if (!isAdmin && biz.status === 'approved') {
        await env.DB.prepare("UPDATE EnsanMeca_businesses SET status = 'pending', updated_at = datetime('now') WHERE id = ?").bind(biz.id).run();
      }
    }

    return json({ success: true, key: r2Key, id: imageId, kind, url: `/img/${r2Key}` });
  } catch (e) {
    return error('Error: ' + e.message, 500);
  }
}
