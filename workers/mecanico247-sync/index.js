// workers/mecanico247-sync/index.js
// Worker "mecanico247-sync" (cron cada 3 h): copia imágenes de los repos de los negocios a R2 + D1.
// CAMBIOS RESPECTO A LA VERSIÓN DESPLEGADA (evitan fotos duplicadas):
//   1. Ignora variantes de tamaño (-320/-640/-960/-1280) de una imagen.
//   2. Antes de guardar, compara el CONTENIDO (etag/MD5 de R2) con las fotos que el taller ya tiene
//      (incluidas las importadas con otro nombre). Si ya existe, borra la copia y no inserta fila.
//   3. Los renombrados de git (status "renamed") ya no cuentan como imagen nueva si el contenido es igual.
//   4. Guarda etag/bytes en EnsanMeca_images.
// Para desplegar: pegar este archivo en Workers > mecanico247-sync > Editar código (o `wrangler deploy`).

const REPO_MAP = [
  { repo: "gruas-cortes", path: "public/images", biz: "gruas-en-santiago", type: "gallery" },
  { repo: "mono", path: "images", biz: "tapizado-de-volantes", type: "gallery" },
  { repo: "drautomotriz-web", path: "src/images", biz: "dr-mecanico-automotriz", type: "gallery" },
  { repo: "autolavado-en-santiago", path: "public/images", biz: "car-wash-hn-autolavado-en-santiago", type: "gallery" },
  { repo: "llanocar", path: "images", biz: "llanocar-cl-mecanico-a-domicilio", type: "gallery" },
  { repo: "electromecanico-en-santiago", path: "images", biz: "electro-mecanico-a-domicilio", type: "gallery" },
  { repo: "optimus-cars-spa", path: "optimus-cars/public/imagen", biz: "laminas-de-seguridad", type: "gallery" },
  { repo: "Globalpro", path: "images", biz: "mecanico-a-domicilio-247", type: "gallery" },
  { repo: "tiendaoptimus", path: "site/img", biz: "optimuscarscl-tienda", type: "products" }
];
const IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".webp", ".png", ".gif", ".avif"];
const GITHUB_API = "https://api.github.com";
const RAW_BASE = "https://raw.githubusercontent.com";
const INITIAL_SYNC_HOURS = 168;
const VARIANT_RE = /-(320|640|960|1280)\.(jpg|jpeg|webp|png|gif|avif)$/i;

function log(msg) { console.log(`[sync] ${msg}`); }

async function ghFetch(url, token) {
  const res = await fetch(url, { headers: { "Authorization": `token ${token}`, "Accept": "application/vnd.github.v3+json", "User-Agent": "mecanico247-sync" } });
  if (!res.ok) { const body = await res.text().catch(() => ""); throw new Error(`GitHub API ${res.status}: ${body.slice(0, 200)}`); }
  return res.json();
}
async function ghRaw(owner, repo, branch, path, token) {
  const url = `${RAW_BASE}/${owner}/${repo}/${branch}/${path}`;
  const res = await fetch(url, { headers: token ? { "Authorization": `token ${token}` } : {} });
  if (!res.ok) throw new Error(`raw fetch ${res.status}: ${url}`);
  return res.arrayBuffer();
}
const isImageFile = (f) => IMAGE_EXTENSIONS.some((ext) => f.toLowerCase().endsWith(ext));
const basename = (p) => p.split("/").pop();

async function getBusinessId(env, slug) {
  const row = await env.DB.prepare("SELECT id FROM EnsanMeca_businesses WHERE slug = ?").bind(slug).first();
  return row?.id || null;
}
async function getSyncState(env, repo) {
  return await env.DB.prepare("SELECT * FROM EnsanMeca_sync_state WHERE repo = ?").bind(repo).first();
}
async function updateSyncState(env, repo, bizSlug, lastSha, imagesSynced) {
  await env.DB.prepare(`INSERT INTO EnsanMeca_sync_state (repo, business_slug, last_commit_sha, last_sync_ts, images_synced)
    VALUES (?, ?, ?, ?, ?) ON CONFLICT(repo) DO UPDATE SET last_commit_sha = excluded.last_commit_sha,
    last_sync_ts = excluded.last_sync_ts, images_synced = excluded.images_synced`).bind(repo, bizSlug, lastSha, Date.now(), imagesSynced).run();
}
async function imageExists(env, businessId, filename) {
  const row = await env.DB.prepare("SELECT COUNT(*) as c FROM EnsanMeca_images WHERE business_id = ? AND INSTR(r2_key, ?) > 0").bind(businessId, "/" + filename).first();
  return (row?.c || 0) > 0;
}
async function contentExists(env, businessId, etag) {
  const row = await env.DB.prepare("SELECT COUNT(*) as c FROM EnsanMeca_images WHERE business_id = ? AND etag = ?").bind(businessId, etag).first();
  return (row?.c || 0) > 0;
}
async function insertImage(env, businessId, r2Key, alt, etag, bytes) {
  await env.DB.prepare("INSERT INTO EnsanMeca_images (business_id, r2_key, alt, sort_order, etag, bytes) VALUES (?, ?, ?, 0, ?, ?)").bind(businessId, r2Key, alt, etag, bytes).run();
}
async function productExists(env, businessId, slug) {
  return !!(await env.DB.prepare("SELECT id FROM EnsanMeca_products WHERE business_id = ? AND slug = ?").bind(businessId, slug).first());
}
async function insertProduct(env, businessId, product) {
  const slug = (product.id || product.name || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").substring(0, 80);
  await env.DB.prepare("INSERT INTO EnsanMeca_products (business_id, name, slug, description, price, currency, category, image, stock, status, featured) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)")
    .bind(businessId, product.name || "Producto", slug, product.shortDesc || product.longDesc || null,
      product.price ? parseInt(product.price, 10) : null, "CLP", product.categories && product.categories[0] || "productos",
      product._r2_key || null, "active", 0).run();
  return slug;
}
async function logSync(env, repo, imagesAdded, errors, status) {
  await env.DB.prepare("INSERT INTO EnsanMeca_sync_log (repo, ts, images_added, errors, status) VALUES (?, ?, ?, ?, ?)").bind(repo, Date.now(), imagesAdded, errors, status).run();
}
async function ensureSyncTables(env) {
  const stmts = [
    `CREATE TABLE IF NOT EXISTS EnsanMeca_sync_state (repo TEXT PRIMARY KEY, business_slug TEXT NOT NULL, last_commit_sha TEXT, last_sync_ts INTEGER, images_synced INTEGER DEFAULT 0)`,
    `CREATE TABLE IF NOT EXISTS EnsanMeca_sync_log (id INTEGER PRIMARY KEY AUTOINCREMENT, repo TEXT, ts INTEGER, images_added INTEGER, errors TEXT, status TEXT)`,
    `ALTER TABLE EnsanMeca_images ADD COLUMN etag TEXT`,
    `ALTER TABLE EnsanMeca_images ADD COLUMN bytes INTEGER`
  ];
  for (const sql of stmts) { try { await env.DB.prepare(sql).run(); } catch (e) { /* ya existe */ } }
}

async function syncRepo(env, owner, token, config) {
  const { repo, path: imgPath, biz } = config;
  log(`Syncing ${repo} → ${biz} (path: ${imgPath})`);
  const businessId = await getBusinessId(env, biz);
  if (!businessId) { await logSync(env, repo, 0, `Business ${biz} not found`, "error"); return { repo, added: 0, errors: ["Business not found"] }; }
  const state = await getSyncState(env, repo);
  const sinceTs = state?.last_sync_ts ? new Date(state.last_sync_ts).toISOString() : new Date(Date.now() - INITIAL_SYNC_HOURS * 3600 * 1e3).toISOString();
  let commits;
  try { commits = await ghFetch(`${GITHUB_API}/repos/${owner}/${repo}/commits?path=${encodeURIComponent(imgPath)}&since=${sinceTs}&per_page=10`, token); }
  catch (e) { await logSync(env, repo, 0, e.message, "error"); return { repo, added: 0, errors: [e.message] }; }
  if (!commits || commits.length === 0) { await logSync(env, repo, 0, null, "no_changes"); return { repo, added: 0, errors: [] }; }

  let imagesAdded = 0, skippedDup = 0;
  const errors = [];
  const processedFiles = new Set();
  for (const commit of commits.reverse()) {
    let commitDetail;
    try { commitDetail = await ghFetch(`${GITHUB_API}/repos/${owner}/${repo}/commits/${commit.sha}`, token); }
    catch (e) { errors.push(`commit ${commit.sha.slice(0, 8)}: ${e.message}`); continue; }
    for (const file of commitDetail.files || []) {
      if (!file.filename.startsWith(imgPath) && !file.filename.includes(imgPath)) continue;
      if (!isImageFile(file.filename) || file.status === "removed") continue;
      const filename = basename(file.filename);
      if (VARIANT_RE.test(filename)) { skippedDup++; continue; }            // (1) variantes de tamaño
      if (processedFiles.has(filename)) continue;
      processedFiles.add(filename);
      if (await imageExists(env, businessId, filename)) continue;
      try {
        let imageData;
        try { imageData = await ghRaw(owner, repo, "main", file.filename, token); }
        catch (e1) { imageData = await ghRaw(owner, repo, "master", file.filename, token); }
        const r2Key = `mecanico247/sync/${biz}/${filename}`;
        const lower = file.filename.toLowerCase();
        const contentType = lower.endsWith(".webp") ? "image/webp" : lower.endsWith(".png") ? "image/png" : lower.endsWith(".gif") ? "image/gif" : lower.endsWith(".avif") ? "image/avif" : "image/jpeg";
        const put = await env.IMAGES_BUCKET.put(r2Key, imageData, { httpMetadata: { contentType } });
        const etag = put?.etag || null;
        if (etag && await contentExists(env, businessId, etag)) {            // (2)(3) mismo contenido ya publicado
          await env.IMAGES_BUCKET.delete(r2Key);
          skippedDup++;
          continue;
        }
        const alt = filename.replace(/\.(jpg|jpeg|webp|png|gif|avif)$/i, "").replace(/[-_]/g, " ");
        await insertImage(env, businessId, r2Key, alt, etag, imageData.byteLength);
        imagesAdded++;
      } catch (e) { errors.push(`${filename}: ${e.message}`); }
    }
  }
  const latestSha = commits[commits.length - 1]?.sha || state?.last_commit_sha;
  await updateSyncState(env, repo, biz, latestSha, (state?.images_synced || 0) + imagesAdded);
  await logSync(env, repo, imagesAdded, errors.length ? errors.join("; ").slice(0, 500) : (skippedDup ? `duplicadas omitidas: ${skippedDup}` : null), imagesAdded > 0 ? "synced" : "no_new_images");
  return { repo, added: imagesAdded, errors };
}

async function syncProducts(env, owner, token, config) {
  const { repo, biz } = config;
  const businessId = await getBusinessId(env, biz);
  if (!businessId) { await logSync(env, repo, 0, `Business ${biz} not found`, "error"); return { repo, added: 0, errors: ["Business not found"] }; }
  let productsData;
  try {
    const res = await fetch(`${RAW_BASE}/${owner}/${repo}/main/site/products.json`, { headers: token ? { "Authorization": `token ${token}` } : {} });
    if (!res.ok) throw new Error(`HTTP ${res.status} fetching products.json`);
    productsData = await res.json();
  } catch (e) { await logSync(env, repo, 0, e.message, "error"); return { repo, added: 0, errors: [e.message] }; }
  let added = 0, imagesDownloaded = 0; const errors = [];
  for (const product of productsData.products || []) {
    const slug = (product.id || product.name || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").substring(0, 80);
    if (!slug || await productExists(env, businessId, slug)) continue;
    let r2Key = null;
    const imgUrl = (product.images || [])[0];
    if (imgUrl && imgUrl.startsWith("http")) {
      try {
        const imgRes = await fetch(imgUrl);
        if (imgRes.ok) {
          const ext = imgUrl.toLowerCase().endsWith(".webp") ? "webp" : imgUrl.toLowerCase().endsWith(".png") ? "png" : "jpg";
          r2Key = `mecanico247/sync/${biz}/products/${slug}.${ext}`;
          await env.IMAGES_BUCKET.put(r2Key, await imgRes.arrayBuffer(), { httpMetadata: { contentType: ext === "webp" ? "image/webp" : ext === "png" ? "image/png" : "image/jpeg" } });
          imagesDownloaded++;
        }
      } catch (e) { errors.push(`${slug} image: ${e.message.slice(0, 50)}`); }
    }
    product._r2_key = r2Key;
    try { await insertProduct(env, businessId, product); added++; } catch (e) { errors.push(`${slug}: ${e.message.slice(0, 50)}`); }
    if (imagesDownloaded % 10 === 0 && imagesDownloaded > 0) await new Promise((r) => setTimeout(r, 200));
  }
  await updateSyncState(env, repo, biz, "products-sync", added);
  await logSync(env, repo, added + imagesDownloaded, errors.length ? errors.join("; ").slice(0, 500) : null, added > 0 ? "synced" : "no_new_products");
  return { repo, added: added + imagesDownloaded, errors };
}

async function runSync(env) {
  const token = env.GITHUB_TOKEN;
  if (!token) return { error: "No GITHUB_TOKEN" };
  const owner = env.GITHUB_OWNER || "bboymak3";
  await ensureSyncTables(env);
  const results = [];
  for (const config of REPO_MAP) {
    try { results.push(config.type === "products" ? await syncProducts(env, owner, token, config) : await syncRepo(env, owner, token, config)); }
    catch (e) { results.push({ repo: config.repo, added: 0, errors: [e.message] }); }
    await new Promise((r) => setTimeout(r, 500));
  }
  return { totalAdded: results.reduce((s, r) => s + r.added, 0), totalErrors: results.filter((r) => r.errors.length > 0).length, results };
}

export default {
  async scheduled(event, env, ctx) { ctx.waitUntil(runSync(env)); },
  async fetch(request, env) {
    if (request.method === "GET") return new Response(JSON.stringify({ service: "mecanico247-sync", status: "running", repos: REPO_MAP.length, cron: "every 3 hours" }), { headers: { "Content-Type": "application/json" } });
    if (request.method === "POST") {
      const token = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
      const expected = env.SYNC_AUTH_TOKEN || env.JWT_SECRET || "";
      if (expected && token !== expected) return new Response(JSON.stringify({ error: "Unauthorized", hint: "Use Bearer <SYNC_AUTH_TOKEN>" }), { status: 401, headers: { "Content-Type": "application/json" } });
      return new Response(JSON.stringify(await runSync(env)), { headers: { "Content-Type": "application/json" } });
    }
    return new Response("Method not allowed", { status: 405 });
  }
};
