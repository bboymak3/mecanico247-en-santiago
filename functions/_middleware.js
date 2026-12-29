// functions/_middleware.js — migración de dominio
// El dominio anterior (mecanico247.en-santiago.com) redirige con 301 permanente
// al nuevo (ensantiago.mecanico247.com), conservando ruta y query.
const OLD_HOSTS = new Set(['mecanico247.en-santiago.com', 'www.mecanico247.en-santiago.com']);
const NEW_ORIGIN = 'https://ensantiago.mecanico247.com';
const GA4_HEAD = `<script async src="https://www.googletagmanager.com/gtag/js?id=G-KQ0NXM64TQ"></script>
<script>
window.dataLayer=window.dataLayer||[];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', 'G-KQ0NXM64TQ');
</script>`;
const GTM_HEAD = `<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','GTM-PLWG4FFC');</script>`;
const GTM_BODY = `<iframe src="https://www.googletagmanager.com/ns.html?id=GTM-PLWG4FFC"
height="0" width="0" style="display:none;visibility:hidden"></iframe>`;

export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (OLD_HOSTS.has(url.hostname)) {
    return Response.redirect(NEW_ORIGIN + url.pathname + url.search, 301);
  }
  const response = await context.next();
  if (!response.headers.get('Content-Type')?.toLowerCase().includes('text/html')) {
    return response;
  }
  return new HTMLRewriter()
    .on('head', { element: (element) => element.prepend(GA4_HEAD + GTM_HEAD, { html: true }) })
    .on('body', { element: (element) => element.prepend(GTM_BODY, { html: true }) })
    .transform(response);
}
