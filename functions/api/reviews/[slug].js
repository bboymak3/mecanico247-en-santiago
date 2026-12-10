// functions/api/reviews/[slug].js — Reseñas de Google de un taller (Places API New)
// Requiere el secreto GOOGLE_PLACES_API_KEY (Cloudflare Pages → Settings → Variables and Secrets)
// y que el negocio tenga google_place_id. Se cachea 24 h en D1 (la política de Google permite
// cachear temporalmente). No se publica marcado schema.org de reseñas: Google no lo admite
// como rich result para reseñas "propias" de un negocio.
import { cors, json, error, ensureSchema } from '../../_lib/shared.js';

const TTL_MS = 24 * 3600 * 1000;

export async function onRequestOptions() {
  return new Response(null, { headers: cors });
}

export async function onRequestGet(context) {
  const { env, params } = context;
  try {
    await ensureSchema(env);
    const biz = await env.DB.prepare("SELECT id, google_place_id, google_review_url, google_profile_url, google_rating, google_review_count, google_rating_date FROM EnsanMeca_businesses WHERE slug = ? AND status = 'approved'").bind(params.slug).first();
    if (!biz || (!biz.google_place_id && !biz.google_review_url && !biz.google_profile_url)) return json({ available: false });
    const placeId = biz.google_place_id || '';
    const manual = biz.google_rating ? { rating: biz.google_rating, total: biz.google_review_count || 0, asOf: biz.google_rating_date || null } : {};
    if (!placeId) return json({ available: false, linksOnly: true, ...manual, mapsUrl: biz.google_profile_url || null, writeUrl: biz.google_review_url || biz.google_profile_url || null });
    const writeUrl = biz.google_review_url || 'https://search.google.com/local/writereview?placeid=' + encodeURIComponent(placeId);
    // Modo gratuito (sin API key): solo enlaces al perfil de Google y a "escribir reseña"
    // Si el valor es solo números, es un CID de Google Maps (no un Place ID "ChIJ..."): se abre la ficha de Maps
    if (/^\d+$/.test(placeId)) {
      const maps = 'https://www.google.com/maps?cid=' + placeId;
      return json({ available: false, linksOnly: true, ...manual, mapsUrl: biz.google_profile_url || maps, writeUrl: biz.google_review_url || biz.google_profile_url || maps });
    }
    const linksOnly = { available: false, linksOnly: true, ...manual, writeUrl, mapsUrl: biz.google_profile_url || 'https://www.google.com/maps/place/?q=place_id:' + encodeURIComponent(placeId) };

    const cached = await env.DB.prepare('SELECT data, fetched_at FROM EnsanMeca_google_reviews WHERE business_id = ?').bind(biz.id).first();
    if (cached && Date.now() - cached.fetched_at < TTL_MS) {
      return reply({ ...JSON.parse(cached.data), writeUrl });
    }
    if (!env.GOOGLE_PLACES_API_KEY) {
      return cached ? reply({ ...JSON.parse(cached.data), writeUrl }) : json(linksOnly);
    }

    const r = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?languageCode=es`, {
      headers: {
        'X-Goog-Api-Key': env.GOOGLE_PLACES_API_KEY,
        'X-Goog-FieldMask': 'displayName,rating,userRatingCount,googleMapsUri,reviews',
      },
    });
    if (!r.ok) {
      return cached ? reply({ ...JSON.parse(cached.data), writeUrl }) : json(linksOnly);
    }
    const g = await r.json();
    const data = {
      available: !!(g.rating || (g.reviews && g.reviews.length)),
      rating: g.rating || null,
      total: g.userRatingCount || 0,
      mapsUrl: g.googleMapsUri || null,
      reviews: (g.reviews || []).slice(0, 5).map((v) => ({
        author: v.authorAttribution?.displayName || 'Usuario de Google',
        authorUrl: v.authorAttribution?.uri || null,
        photo: v.authorAttribution?.photoUri || null,
        rating: v.rating || 0,
        when: v.relativePublishTimeDescription || '',
        text: v.text?.text || v.originalText?.text || '',
      })),
    };
    await env.DB.prepare('INSERT INTO EnsanMeca_google_reviews (business_id, data, fetched_at) VALUES (?, ?, ?) ON CONFLICT(business_id) DO UPDATE SET data = excluded.data, fetched_at = excluded.fetched_at')
      .bind(biz.id, JSON.stringify(data), Date.now()).run();
    return reply({ ...data, writeUrl });
  } catch (e) {
    return error('Error: ' + e.message, 500);
  }
}

function reply(obj) {
  return new Response(JSON.stringify(obj), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=1800', 'Access-Control-Allow-Origin': '*' },
  });
}
