import { cors, json, error, ensureSchema } from '../_lib/shared.js';

export async function onRequestOptions() {
  return new Response(null, { headers: cors });
}

const ORIGIN = 'https://ensantiago.mecanico247.com';
const EXPRESS = 'https://multimecanico247.activo.workers.dev/solicitud/';

function norm(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STOP = new Set(['el','la','los','las','un','una','de','del','al','en','por','para','con','que','mi','me','se','su','sus','y','o','a','lo','le','les','yo','tu','te','es','ya','hay','un','una','necesito','busco','quiero','donde','dónde','como','cómo','tienen','tiene','puedo','podria','podría','favor','hola','buenas','gracias','algun','alguna','algunos','algunas']);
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
  { keys: ['grua','remolque','traslado'], label: 'grúa' },
  { keys: ['bateria','batería','no da partida','partida'], label: 'batería y partida' },
  { keys: ['neumatico','neumático','goma','rueda','pinch'], label: 'neumáticos' },
  { keys: ['freno','frenos'], label: 'frenos' },
  { keys: ['aceite','mantencion','mantención'], label: 'mantención y cambio de aceite' },
  { keys: ['scanner','diagnostico','diagnóstico','check engine'], label: 'diagnóstico scanner' },
  { keys: ['electrico','eléctrico','electromecan','alternador','arranque'], label: 'electromecánico' },
  { keys: ['aire acondicionado','a c','climatiz'], label: 'aire acondicionado' },
  { keys: ['desabolla','pintura','aboll'], label: 'desabolladura y pintura' },
  { keys: ['lavado','autolavado','encerado','detailing','pulido'], label: 'lavado y detailing' },
  { keys: ['parabrisa','vidrio','luneta'], label: 'vidrios y parabrisas' },
  { keys: ['motor'], label: 'reparación de motor' },
  { keys: ['domicilio','a domicilio'], label: 'mecánico a domicilio' },
];
function detectService(text) {
  const n = norm(text);
  for (const s of SERVICE_HINTS) {
    if (s.keys.some(k => n.includes(norm(k)))) return s.label;
  }
  return null;
}

function wantsExpress(text) {
  const n = norm(text);
  return /(orden|servicio)\s+express|express|pedir\s+(un\s+)?servicio|solicitar\s+(un\s+)?servicio|urgencia|urgente|ahora mismo/.test(n);
}
function wantsCall(text) {
  const n = norm(text);
  return /llamar|telefono|teléfono|numero|número|contacto|whatsapp|wasap/.test(n);
}
function isGreeting(text) {
  const n = norm(text);
  return /^(hola|buenas|hello|hi|hey|que tal|buen dia|buenos dias|buenas tardes|buenas noches)$/.test(n);
}

async function findBusinesses(env, { comuna, service, q, limit = 6 }) {
  await ensureSchema(env);
  const where = ["b.status = 'approved'"];
  const binds = [];
  if (comuna) { where.push("LOWER(b.comuna) LIKE ?"); binds.push('%' + comuna.toLowerCase() + '%'); }
  const terms = tokens([service, q].filter(Boolean).join(' ')).slice(0, 5);
  if (terms.length) {
    const cols = ['b.name','b.short_description','b.description','b.services','b.categoria_slug','b.comuna','b.address','c.name'];
    const termSql = cols.map(() => null).map((_, i) => cols[i] + " LIKE ?").join(' OR ');
    for (const t of terms) {
      where.push('(' + termSql + ')');
      for (let i = 0; i < cols.length; i++) binds.push('%' + t + '%');
    }
  }
  const sql = `
    SELECT b.id, b.name, b.slug, b.short_description, b.description, b.phone, b.whatsapp, b.comuna,
           b.address, b.categoria_slug, b.services, c.name as categoria_nombre
    FROM EnsanMeca_businesses b
    LEFT JOIN EnsanMeca_categories c ON b.categoria_slug = c.slug
    WHERE ${where.join(' AND ')}
    ORDER BY b.featured DESC, b.sort_order ASC, b.id ASC
    LIMIT ?
  `;
  binds.push(limit);
  const r = await env.DB.prepare(sql).bind(...binds).all();
  return (r.results || []).map(b => ({
    name: b.name,
    slug: b.slug,
    url: `${ORIGIN}/${b.slug}`,
    phone: b.phone || '',
    whatsapp: b.whatsapp || b.phone || '',
    comuna: b.comuna || '',
    category: b.categoria_nombre || b.categoria_slug || '',
    description: String(b.short_description || b.description || '').replace(/\s+/g, ' ').trim().slice(0, 140),
  }));
}

async function countApproved(env) {
  try {
    await ensureSchema(env);
    const r = await env.DB.prepare("SELECT COUNT(*) as n FROM EnsanMeca_businesses WHERE status='approved'").first();
    return (r && r.n) || 0;
  } catch { return 0; }
}

function buildReply({ message, comuna, service, businesses, total }) {
  const lines = [];
  const askingExpress = wantsExpress(message);
  if (isGreeting(message)) {
    lines.push('Hola. Soy el agente del directorio Mecánico247 en Santiago. Puedo ayudarte a encontrar talleres por comuna o servicio, y darte botones para llamar o pedir un servicio Express.');
  }

  if (askingExpress && businesses.length === 0 && !service && !comuna) {
    return {
      reply: 'Puedes pedir un servicio Express ahora mismo. Completa el formulario y un técnico o taller podrá tomar tu solicitud.',
      businesses: [],
      showExpress: true,
      suggestions: ['Mecánico a domicilio', 'Grúa en Santiago', 'Talleres en Maipú', 'Electromecánico en Puente Alto'],
    };
  }

  if (businesses.length > 0) {
    const parts = [];
    if (service) parts.push(service);
    if (comuna) parts.push('en ' + comuna.replace(/\b\w/g, m => m.toUpperCase()));
    const ctx = parts.length ? (' para ' + parts.join(' ')) : '';
    lines.push(`Encontré ${businesses.length} negocio${businesses.length === 1 ? '' : 's'}${ctx}. Puedes llamar, escribir por WhatsApp o abrir su ficha.`);
    if (askingExpress) lines.push('Si prefieres, también puedes enviar una Orden Express para que te contacten.');
  } else {
    if (service || comuna) {
      const parts = [];
      if (service) parts.push(service);
      if (comuna) parts.push('en ' + comuna.replace(/\b\w/g, m => m.toUpperCase()));
      lines.push(`No encontré negocios aprobados${parts.length ? ' para ' + parts.join(' ') : ''} en este momento.`);
      lines.push('Puedes probar con otra comuna o pedir un servicio Express para recibir ayuda.');
    } else if (!isGreeting(message)) {
      lines.push('Puedo ayudarte con el directorio. Dime qué servicio necesitas y en qué comuna estás (por ejemplo: "mecánico a domicilio en Maipú" o "grúa en Santiago").');
    }
  }

  const suggestions = [];
  if (!comuna) suggestions.push('Talleres en Santiago', 'Mecánico en Maipú', 'Grúa en Puente Alto');
  else suggestions.push(`Mecánico a domicilio en ${comuna.replace(/\b\w/g,m=>m.toUpperCase())}`, `Grúa en ${comuna.replace(/\b\w/g,m=>m.toUpperCase())}`, 'Pedir servicio Express');
  if (!service) suggestions.push('Cambio de aceite', 'Diagnóstico scanner');
  suggestions.push('Pedir servicio Express');

  return {
    reply: lines.join('\n'),
    businesses,
    showExpress: askingExpress || businesses.length === 0,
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

    const businesses = await findBusinesses(env, { comuna, service, q, limit: 5 });
    const total = businesses.length ? undefined : await countApproved(env);
    const payload = buildReply({ message, comuna, service, businesses, total });

    // Si existe un binding de Workers AI, se puede mejorar la redacción.
    // No es obligatorio: la respuesta basada en el directorio ya funciona.
    if (env.AI && typeof env.AI.run === 'function' && businesses.length === 0 && !wantsExpress(message) && !service && !comuna && !isGreeting(message)) {
      try {
        const ai = await env.AI.run('@cf/meta/llama-3.1-8b-instruct', {
          messages: [
            { role: 'system', content: 'Eres el agente del directorio Mecánico247 En Santiago (Chile). Responde breve, en español chileno neutro. Ayuda a encontrar talleres por servicio y comuna. Si no sabes un dato específico, pide comuna y tipo de servicio. No inventes teléfonos ni negocios. Puedes sugerir pedir una Orden Express en https://multimecanico247.activo.workers.dev/solicitud/.' },
            { role: 'user', content: message }
          ],
          max_tokens: 220,
        });
        const text = (ai && (ai.response || ai.result || ai.text)) ? String(ai.response || ai.result || ai.text).trim() : '';
        if (text) {
          payload.reply = text;
          payload.showExpress = /express|orden/i.test(text) || payload.showExpress;
        }
      } catch (_) { /* fallback silencioso a respuesta del directorio */ }
    }

    return json(payload);
  } catch (e) {
    return error('No pude responder en este momento: ' + e.message, 500);
  }
}
