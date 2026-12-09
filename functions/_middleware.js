// functions/_middleware.js — migración de dominio
// El dominio anterior (mecanico247.en-santiago.com) redirige con 301 permanente
// al nuevo (ensantiago.mecanico247.com), conservando ruta y query.
const OLD_HOSTS = new Set(['mecanico247.en-santiago.com', 'www.mecanico247.en-santiago.com']);
const NEW_ORIGIN = 'https://ensantiago.mecanico247.com';

export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (OLD_HOSTS.has(url.hostname)) {
    return Response.redirect(NEW_ORIGIN + url.pathname + url.search, 301);
  }
  return context.next();
}
