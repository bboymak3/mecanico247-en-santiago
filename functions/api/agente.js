import { cors, json, error, ensureSchema } from '../_lib/shared.js';

export async function onRequestOptions() {
  return new Response(null, { headers: cors });
}

const ORIGIN = 'https://ensantiago.mecanico247.com';
const EXPRESS = 'https://multimecanico247.activo.workers.dev/solicitud/';

// Negocios prioritarios: atienden a domicilio / cobertura amplia. Siempre se recomiendan.
const PRIORITY_SLUGS = [
  'mecanico-a-domicilio-247',
  'dr-mecanico-automotriz',
  'llanocar-cl-mecanico-a-domicilio',
];
const GRUA_SLUGS = ['gruas-en-santiago'];

function norm(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STOP = new Set(['el','la','los','las','un','una','de','del','al','en','por','para','con','que','mi','me','se','su','sus','y','o','a','lo','le','les','yo','tu','te','es','ya','hay','un','una','necesito','busco','quiero','donde','como','tienen','tiene','puedo','podria','favor','hola','buenas','gracias','algun','alguna','algunos','algunas','servicio','taller','mecanico','mecanica']);
function tokens(s) {
  return norm(s).split(' ').filter(t => t.length > 2 && !STOP.has(t));
}

const COMUNAS = [
  'alhue','buin','calera de tango','cerrillos','cerro navia','colina','conchali','curacavi',
  'el bosque','el monte','estacion central','huechuraba','independencia','isla de maipo','la cisterna',
  'la florida','la granja','la pintana','la reina','lampa','las condes','lo barnechea','lo espejo',
  'lo prado','macul','maipu','maria pinto','melipilla','nunoa','padre hurtado','paine',
  'pedro aguirre cerda','penaflor','penalolen','pirque','providencia','pudahuel','puente alto',
  'quilicura','quinta normal','recoleta','renca','san bernardo','san joaquin','san jose de maipo',
  'san miguel','san pedro','san ramon','santiago','talagante','tiltil','vitacura'
];
const COMUNA_NORM = COMUNAS.map(c => ({ raw: c, n: norm(c) }));

function detectComuna(text) {
  const n = norm(text);
  let found = null;
  for (const c of COMUNA_NORM) {
    if (n.includes(c.n) && (!found || c.n.length > found.n.length)) found = c;
  }
  return found ? found.raw : null;
}

const SERVICE_HINTS = [
  { keys: ['grua','remolque','traslado','camion grua'], label: 'grúa', mobile: true, grua: true },
  { keys: ['bateria','no da partida','partida','arranque'], label: 'batería y partida', mobile: true },
  { keys: ['neumatico','goma','rueda','pinch','llanta'], label: 'neumáticos', mobile: true },
  { keys: ['freno','frenos'], label: 'frenos', mobile: false },
  { keys: ['aceite','mantencion','mantención'], label: 'mantención y cambio de aceite', mobile: false },
  { keys: ['scanner','diagnostico','diagnóstico','check engine'], label: 'diagnóstico scanner', mobile: true },
  { keys: ['electrico','eléctrico','electromecan','alternador'], label: 'electromecánico', mobile: true },
  { keys: ['aire acondicionado','a c','climatiz'], label: 'aire acondicionado', mobile: false },
  { keys: ['desabolla','pintura','aboll'], label: 'desabolladura y pintura', mobile: false },
  { keys: ['lavado','autolavado','encerado','detailing','pulido'], label: 'lavado y detailing', mobile: false },
  { keys: ['parabrisa','vidrio','luneta'], label: 'vidrios y parabrisas', mobile: false },
  { keys: ['motor'], label: 'reparación de motor', mobile: false },
  { keys: ['domicilio','a domicilio'], label: 'mecánico a domicilio', mobile: true },
];
function detectService(text) {
  const n = norm(text);
  for (const s of SERVICE_HINTS) {
    if (s.keys.some(k => n.includes(norm(k)))) return s;
  }
  return null;
}

function wantsExpress(text) {
  const n = norm(text);
  return /(orden|servicios?)\s+express|\bexpress\b|pedir\s+(un\s+)?servicio|solicitar\s+(un\s+)?servicio|urgencia|urgente|ahora mismo/.test(n);
}
function isGreeting(text) {
  const n = norm(text);
  return /^(hola|buenas|hello|hi|hey|que tal|buen dia|buenos dias|buenas tardes|buenas noches)$/.test(n);
}
function cap(s) {
  return String(s || '').replace(/\b\w/g, m => m.toUpperCase()).replace(/\bDe\b/g, 'de').replace(/\bDel\b/g, 'del').replace(/\bLa\b/g, 'la').replace(/\bY\b/g, 'y').replace(/\bEn\b/g, 'en');
}
function titleComuna(s) {
  const small = new Set(['de','del','la','las','el','los','y','en']);
  return String(s||'').split(' ').map((w,i) => (i>0 && small.has(w.toLowerCase())) ? w.toLowerCase() : (w.charAt(0).toUpperCase()+w.slice(1).toLowerCase())).join(' ');
}

function mapBiz(b, extra = {}) {
  return {
    name: b.name,
    slug: b.slug,
    url: `${ORIGIN}/${b.slug}`,
    phone: b.phone || '',
    whatsapp: b.whatsapp || b.phone || '',
    comuna: b.comuna || '',
    category: b.categoria_nombre || b.categoria_slug || '',
    description: String(b.short_description || b.description || '').replace(/\s+/g, ' ').trim().slice(0, 140),
    coverage: extra.coverage || '',
  };
}

async function getBySlugs(env, slugs) {
  if (!slugs.length) return [];
  const ph = slugs.map(() => '?').join(',');
  const r = await env.DB.prepare(`
    SELECT b.id,b.name,b.slug,b.short_description,b.description,b.phone,b.whatsapp,b.comuna,b.address,b.categoria_slug,b.services,c.name as categoria_nombre
    FROM EnsanMeca_businesses b
    LEFT JOIN EnsanMeca_categories c ON b.categoria_slug = c.slug
    WHERE b.status='approved' AND b.slug IN (${ph})
  `).bind(...slugs).all();
  const rows = r.results || [];
  // preserve requested order
  return slugs.map(s => rows.find(x => x.slug === s)).filter(Boolean);
}

async function findBusinesses(env, { comuna, serviceLabel, q, grua, limit = 8 }) {
  await ensureSchema(env);
  const where = ["b.status = 'approved'"];
  const binds = [];

  if (comuna) {
    // No excluir por comuna: preferimos mostrar opciones y marcar cobertura.
    // Pero traemos matches de comuna o móviles/domicilio.
    where.push("(LOWER(b.comuna) LIKE ? OR b.categoria_slug IN ('mecanico-domicilio','gruas') OR LOWER(COALESCE(b.name,'')) LIKE '%domicilio%' OR LOWER(COALESCE(b.short_description,'')) LIKE '%domicilio%' OR LOWER(COALESCE(b.description,'')) LIKE '%domicilio%')");
    binds.push('%' + comuna.toLowerCase() + '%');
  }

  const terms = tokens([serviceLabel, q].filter(Boolean).join(' ')).slice(0, 5);
  if (terms.length) {
    const cols = ['b.name','b.short_description','b.description','b.services','b.categoria_slug','b.comuna','b.address','c.name'];
    for (const t of terms) {
      const ors = cols.map(c => c + " LIKE ?").join(' OR ');
      where.push('(' + ors + ')');
      for (let i = 0; i < cols.length; i++) binds.push('%' + t + '%');
    }
  }

  const sql = `
    SELECT b.id,b.name,b.slug,b.short_description,b.description,b.phone,b.whatsapp,b.comuna,b.address,b.categoria_slug,b.services,c.name as categoria_nombre
    FROM EnsanMeca_businesses b
    LEFT JOIN EnsanMeca_categories c ON b.categoria_slug = c.slug
    WHERE ${where.join(' AND ')}
    ORDER BY b.featured DESC, b.sort_order ASC, b.id ASC
    LIMIT ?
  `;
  binds.push(limit);
  const r = await env.DB.prepare(sql).bind(...binds).all();
  return r.results || [];
}

function isMobileBiz(b) {
  const txt = norm([b.categoria_slug, b.name, b.short_description, b.description, b.services].join(' '));
  return b.categoria_slug === 'mecanico-domicilio' || b.categoria_slug === 'gruas' || txt.includes('domicilio') || txt.includes('a domicilio') || txt.includes('24 7') || txt.includes('24/7');
}

function uniqBySlug(items) {
  const seen = new Set();
  const out = [];
  for (const it of items) {
    if (!it || !it.slug || seen.has(it.slug)) continue;
    seen.add(it.slug);
    out.push(it);
  }
  return out;
}

function detectServiceLabelFallback(message) {
  const n = norm(message);
  const m = n
    .replace(/\b(en|por|para|de|del|la|el|los|las|un|una|que|necesito|busco|quiero|hola|buenas|tengo|mi|auto|vehiculo|camioneta|moto|favor|ayuda|urgente|ahora)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  // si el mensaje parece pedir un servicio (tiene palabras útiles), úsalo como contexto
  const words = m.split(' ').filter(w => w.length > 2 && !COMUNAS.some(c => norm(c) === w));
  if (words.length === 0) return '';
  // evita devolver solo el nombre de comuna
  const raw = words.join(' ').trim();
  if (raw.length < 4) return '';
  return raw.slice(0, 60);
}

function buildReply({ message, comuna, service, businesses, priority, gruas }) {
  const askingExpress = wantsExpress(message);
  const comunaLabel = comuna ? titleComuna(comuna) : '';
  const serviceLabel = service ? service.label : detectServiceLabelFallback(message);
  const lines = [];

  if (isGreeting(message)) {
    lines.push('Hola. Soy el agente de Mecánico247 en Santiago. Puedo ayudarte a encontrar mecánicos y talleres, darte contacto y dejarte el botón para pedir una Orden Express.');
  }

  const mobilePriority = priority.filter(isMobileBiz);
  const local = businesses.filter(b => {
    if (PRIORITY_SLUGS.includes(b.slug)) return false;
    if (!comuna) return true;
    const same = norm(b.comuna).includes(norm(comuna));
    // Para comunas: mostrar locales de la comuna; los no-locales solo si son móviles.
    return same || isMobileBiz(b);
  });

  // Orden: prioridad (móvil/247) + grúas si corresponde + locales de comuna/resto.
  let ordered = [];
  if (service && service.grua) {
    // Para grúa: mostrar solo opciones de grúa.
    ordered = [...gruas];
  } else {
    ordered = [...mobilePriority, ...local, ...gruas.filter(g => !ordered.find(x=>x.slug===g.slug))];
  }
  ordered = uniqBySlug(ordered).slice(0, 6);

  // Asegurar que los 3 prioritarios aparezcan cuando hay intención de servicio/comuna o cuando no hay resultados.
  // (No aplica para grúa: ahí se muestran solo grúas.)
  const mustShowPriority = !(service && service.grua) && (comuna || service || businesses.length === 0 || askingExpress || !!serviceLabel || !isGreeting(message));
  if (mustShowPriority) {
    const ensured = [...mobilePriority];
    for (const b of ordered) if (!ensured.find(x=>x.slug===b.slug)) ensured.push(b);
    ordered = uniqBySlug(ensured).slice(0, 6);
  }

  const mapped = ordered.map(b => {
    const base = mapBiz(b);
    if (PRIORITY_SLUGS.includes(b.slug) || isMobileBiz(b)) {
      base.coverage = comuna ? `Atiende a domicilio. Consulta cobertura en ${comunaLabel}.` : 'Atiende a domicilio / coordinación según zona.';
      // no mostrar comuna fija como si fuera la única cobertura
      if (PRIORITY_SLUGS.includes(b.slug)) base.description = (base.description || 'Servicio mecánico a domicilio.').slice(0, 140);
    } else if (comuna && norm(b.comuna).includes(norm(comuna))) {
      base.coverage = `Atiende en ${titleComuna(b.comuna)}.`;
    }
    return base;
  });

  // Flujo "Servicios Express": primero el botón de solicitud, luego 3 talleres tras 4 min.
  if (askingExpress) {
    const deferredSource = (service && service.grua) ? gruas : (mobilePriority.length ? mobilePriority : ordered.filter(isMobileBiz));
    const deferred = deferredSource.slice(0, 3).map(b => {
      const base = mapBiz(b);
      base.coverage = (service && service.grua) ? 'Servicio de grúa / traslado.' : 'Atiende a domicilio / coordinación según zona.';
      base.description = (base.description || ((service && service.grua) ? 'Servicio de grúa.' : 'Servicio mecánico a domicilio.')).slice(0, 140);
      return base;
    });
    return {
      reply: `Perfecto. Puedes solicitar tu Servicio Express ahora con el botón de abajo.${comunaLabel ? ' Indica que estás en ' + comunaLabel + '.' : ''}${serviceLabel ? ' Servicio: ' + serviceLabel + '.' : ''} En unos minutos también te mostraré ${(service && service.grua) ? 'opciones de grúa' : 'talleres'} disponibles para contactar.`,
      businesses: [],
      showExpress: true,
      deferredBusinesses: deferred,
      deferMs: 240000,
      suggestions: (service && service.grua) ? ['Grúa en Santiago', 'Grúa en Maipú', 'Pedir servicio Express'] : ['Mecánico a domicilio', 'Grúa', 'Batería y partida', 'Diagnóstico scanner'],
    };
  }

  if (service && service.grua) {
    lines.push(comunaLabel
      ? `Sí, tenemos opciones de grúa para ${comunaLabel}. Puedes pedir una Orden Express o contactar directamente a estas opciones disponibles.`
      : 'Sí, tenemos opciones de grúa y traslado disponibles. Puedes pedir una Orden Express o contactar directamente.');
  } else if (comunaLabel) {
    lines.push(`Sí, podemos ayudarte${serviceLabel ? ' con ' + serviceLabel : ''} en ${comunaLabel}. Te recomiendo pedir una Orden Express para que un técnico disponible tome tu solicitud, y también puedes contactar a estos talleres.`);
    lines.push('No todos los talleres se trasladan a todas las comunas, por eso te muestro primero opciones que atienden a domicilio o coordinan cobertura.');
  } else if (serviceLabel) {
    lines.push(`Sí, podemos ayudarte con ${serviceLabel}. Te recomiendo pedir una Orden Express para que un técnico disponible tome tu solicitud. También puedes contactar directamente a estos talleres.`);
  } else if (!isGreeting(message)) {
    lines.push('Sí, podemos ayudarte. Cuéntame la comuna y qué servicio necesitas (ej.: "cambio de aceite en Maipú"). Igual puedes pedir una Orden Express ahora y te muestro opciones disponibles.');
  }

  const suggestions = [];
  if (comunaLabel) {
    suggestions.push(`Mecánico a domicilio en ${comunaLabel}`, `Grúa en ${comunaLabel}`, 'Pedir servicio Express');
  } else {
    suggestions.push('Mecánico a domicilio en Maipú', 'Grúa en Santiago', 'Cambio de aceite a domicilio');
  }
  suggestions.push('Pedir servicio Express');

  return {
    reply: lines.join('\n'),
    businesses: mapped,
    showExpress: true,
    suggestions: [...new Set(suggestions)].slice(0, 4),
  };
}

export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    const body = await request.json().catch(() => ({}));
    const message = String(body.message || '').trim().slice(0, 500);
    if (!message) return error('Escribe un mensaje.', 400);

    const comuna = detectComuna(message);
    const service = detectService(message);
    const q = wantsExpress(message) && !service && !comuna ? '' : message;

    const [businesses, priority, gruas] = await Promise.all([
      findBusinesses(env, { comuna, serviceLabel: service ? service.label : '', q, grua: service && service.grua, limit: 10 }),
      getBySlugs(env, PRIORITY_SLUGS),
      (service && service.grua) ? getBySlugs(env, GRUA_SLUGS) : Promise.resolve([]),
    ]);

    const payload = buildReply({ message, comuna, service, businesses, priority, gruas });

    // Mejora opcional de redacción con Workers AI (si existe binding AI). No inventa negocios.
    if (env.AI && typeof env.AI.run === 'function' && !service && !comuna && !isGreeting(message) && !wantsExpress(message)) {
      try {
        const ai = await env.AI.run('@cf/meta/llama-3.1-8b-instruct', {
          messages: [
            { role: 'system', content: 'Eres el agente del directorio Mecánico247 En Santiago (Chile). Responde breve y útil en español. No inventes negocios, teléfonos ni coberturas. Si falta información, pide servicio y comuna. Recomienda opciones a domicilio (Mecánico 24/7, Dr Mecánico, Llanocar) cuando no haya certeza de cobertura. Puedes sugerir Orden Express: https://multimecanico247.activo.workers.dev/solicitud/.' },
            { role: 'user', content: message }
          ],
          max_tokens: 180,
        });
        const text = (ai && (ai.response || ai.result || ai.text)) ? String(ai.response || ai.result || ai.text).trim() : '';
        if (text) payload.reply = text;
      } catch (_) { /* fallback a respuesta del directorio */ }
    }

    return json(payload);
  } catch (e) {
    return error('No pude responder en este momento: ' + e.message, 500);
  }
}
