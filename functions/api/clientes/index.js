// functions/api/clientes/index.js — Registro gratis de clientes con 5% de descuento
//  POST (público): la persona se registra con su patente, nombre, apellido y teléfono.
//        Recibe su código de 5%. Nunca devuelve datos de otras personas.
//  GET  (solo admin): lista de clientes registrados y cuántas veces contactaron a cada taller.
import { cors, json, error, requireAdmin, checkRateLimit, recordFailedAttempt, getClientIP } from '../../_lib/shared.js';
import { ensureClientes, limpiarPatente, limpiarTelefono, nuevoCodigo, limpiarVehiculo } from '../../_lib/clientes.js';

const clean = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const nombreOk = (v) => v.length >= 2 && /^[\p{L} '.-]+$/u.test(v);

export async function onRequestOptions() {
  return new Response(null, { headers: cors });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    let body;
    try { body = await request.json(); } catch { return error('Datos no válidos'); }
    // Campo trampa para bots: si viene lleno, se responde como si nada y no se guarda
    if (clean(body.sitio_web, 200)) return json({ success: true, codigo: null });

    const patente = limpiarPatente(body.patente);
    const nombre = clean(body.nombre, 60);
    const apellido = clean(body.apellido, 60);
    const telefono = limpiarTelefono(body.telefono);
    const acepta = body.acepta_promos === true ? 1 : 0;
    const marca = limpiarVehiculo(body.marca);
    const modelo = limpiarVehiculo(body.modelo);

    if (!patente) return error('Escribe la patente de tu auto (ej. ABCD12)');
    if (!nombreOk(nombre)) return error('Escribe tu nombre');
    if (!nombreOk(apellido)) return error('Escribe tu apellido');
    if (!telefono) return error('Escribe un celular válido (ej. 9 1234 5678)');
    if (body.pide_vehiculo && (!marca || !modelo)) return error('Escribe la marca y el modelo de tu vehículo');

    // Anti-spam: máx. 5 intentos por conexión cada hora
    const ip = 'cli:' + getClientIP(request);
    const rl = await checkRateLimit(env, ip, 5, 3600000);
    if (!rl.allowed) return json({ error: 'Ya recibimos varios registros desde esta conexión. Inténtalo más tarde.' }, 429);
    await recordFailedAttempt(env, ip);

    await ensureClientes(env);
    const ya = await env.DB.prepare('SELECT codigo, telefono, nombre, apellido, marca, modelo FROM EnsanMeca_clientes WHERE patente = ?').bind(patente).first();
    if (ya) {
      // Misma patente y mismo teléfono: es la misma persona que vuelve; recupera su código.
      if (ya.telefono === telefono) {
        await env.DB.prepare('UPDATE EnsanMeca_clientes SET acepta_promos = MAX(acepta_promos, ?), marca = COALESCE(NULLIF(?, \'\'), marca), modelo = COALESCE(NULLIF(?, \'\'), modelo) WHERE patente = ?')
          .bind(acepta, marca, modelo, patente).run();
        return json({ success: true, codigo: ya.codigo, nombre: ya.nombre, apellido: ya.apellido, marca: marca || ya.marca || '', modelo: modelo || ya.modelo || '', patente, ya_registrado: true });
      }
      return error('Esa patente ya está registrada con otro teléfono. Si es tuya, escríbenos por WhatsApp.', 409);
    }

    for (let i = 0; i < 5; i++) {
      const codigo = nuevoCodigo();
      try {
        await env.DB.prepare('INSERT INTO EnsanMeca_clientes (patente, nombre, apellido, telefono, acepta_promos, codigo, marca, modelo) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
          .bind(patente, nombre, apellido, telefono, acepta, codigo, marca || null, modelo || null).run();
        return json({ success: true, codigo, nombre, apellido, marca, modelo, patente });
      } catch (e) {
        if (!/UNIQUE/i.test(String(e.message))) throw e;
        const otra = await env.DB.prepare('SELECT codigo FROM EnsanMeca_clientes WHERE patente = ?').bind(patente).first();
        if (otra) return error('Esa patente ya está registrada.', 409);
      }
    }
    return error('No se pudo crear tu código. Inténtalo otra vez.', 500);
  } catch (e) {
    console.error('registro cliente', e && e.message);
    return error('No se pudo guardar tu registro. Inténtalo más tarde.', 500);
  }
}

export async function onRequestGet(context) {
  const { request, env } = context;
  try {
    const admin = await requireAdmin(request, env);
    if (!admin) return error('No autorizado', 401);
    await ensureClientes(env);
    const { results } = await env.DB.prepare(`
      SELECT c.id, c.patente, c.nombre, c.apellido, c.telefono, c.acepta_promos, c.codigo, c.marca, c.modelo, c.created_at,
        (SELECT COUNT(*) FROM EnsanMeca_clientes_contactos k WHERE k.cliente_id = c.id) AS contactos,
        (SELECT GROUP_CONCAT(DISTINCT k.business_slug) FROM EnsanMeca_clientes_contactos k WHERE k.cliente_id = c.id) AS talleres
      FROM EnsanMeca_clientes c ORDER BY c.id DESC LIMIT 1000`).all();
    return json({ clientes: results || [] });
  } catch (e) {
    return error('Error: ' + e.message, 500);
  }
}
