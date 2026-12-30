/* Barra inferior fija de Mecánico247:
   - Solicitar servicios Express -> formulario público de Orden Express.
   - Abrir agente -> reservado para el Worker de IA del directorio (sin enlace por ahora). */
(function () {
  'use strict';

  // Cuando exista el Worker de IA, coloca aquí su URL (ej.: https://...workers.dev/agente/).
  var AGENTE_URL = '';

  var EXPRESS_URL = 'https://multimecanico247.activo.workers.dev/solicitud/';
  var ruta = location.pathname || '/';
  if (/^\/(admin|cuenta|login|unirse)(\/|$)/.test(ruta)) return;
  if (document.getElementById('m247BottomNav')) return;

  document.body.classList.add('has-m247bn');

  var estilo = document.createElement('style');
  estilo.id = 'm247BottomNavCss';
  estilo.textContent = [
    'body.has-m247bn{padding-bottom:calc(92px + env(safe-area-inset-bottom,0px)) !important}',
    '.m247bn{position:fixed;left:0;right:0;bottom:0;z-index:2400;padding:8px 12px calc(10px + env(safe-area-inset-bottom,0px));pointer-events:none;background:linear-gradient(180deg,rgba(17,24,39,0) 0%,rgba(17,24,39,.18) 55%,rgba(17,24,39,.32) 100%)}',
    '.m247bn-inner{pointer-events:auto;max-width:720px;margin:0 auto;display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:8px;padding:7px;border-radius:22px;background:#111827;border:1px solid rgba(255,255,255,.12);box-shadow:0 12px 34px rgba(0,0,0,.38)}',
    '.m247bn-btn{display:inline-flex;align-items:center;justify-content:center;gap:9px;min-height:52px;padding:9px 14px;border:2px solid rgba(255,255,255,.95);border-radius:16px;font-family:inherit;font-size:.86rem;font-weight:800;letter-spacing:.02em;line-height:1.15;text-align:center;text-decoration:none;text-transform:uppercase;cursor:pointer;transition:transform .15s ease,background .15s ease,box-shadow .15s ease;-webkit-tap-highlight-color:transparent;box-shadow:0 0 0 1px rgba(0,0,0,.08)}',
    '.m247bn-btn i{font-size:1.05rem;flex:none}',
    '.m247bn-btn:active{transform:scale(.97)}',
    '.m247bn-express{background:linear-gradient(135deg,#ef4444,#b91c1c);color:#fff;box-shadow:0 4px 14px rgba(220,38,38,.38)}',
    '.m247bn-express:hover{background:linear-gradient(135deg,#dc2626,#991b1b);color:#fff;text-decoration:none}',
    '.m247bn-agent{background:#1f2937;color:#fff;border:2px solid rgba(255,255,255,.95)}',
    '.m247bn-agent:hover{background:#374151;color:#fff}',
    '.m247bn-agent[aria-disabled="true"]{opacity:.92}',
    '.m247bn-toast{position:fixed;left:50%;bottom:calc(104px + env(safe-area-inset-bottom,0px));transform:translate(-50%,10px);z-index:2500;max-width:min(92vw,430px);padding:12px 16px;border-radius:14px;background:#111827;color:#fff;border:1px solid rgba(255,255,255,.16);box-shadow:0 10px 30px rgba(0,0,0,.35);font-size:.9rem;font-weight:600;line-height:1.35;text-align:center;opacity:0;pointer-events:none;transition:opacity .2s ease,transform .2s ease}',
    '.m247bn-toast.visible{opacity:1;transform:translate(-50%,0)}',
    'body.has-m247bn:has(.pwa-bar) .m247bn{bottom:calc(74px + env(safe-area-inset-bottom,0px))}',
    'body.has-m247bn:has(.pwa-bar) .m247bn-toast{bottom:calc(178px + env(safe-area-inset-bottom,0px))}',
    '@media (max-width:420px){.m247bn{padding-left:8px;padding-right:8px}.m247bn-inner{gap:6px;padding:6px;border-radius:20px}.m247bn-btn{min-height:50px;padding:8px 10px;font-size:.76rem;gap:6px;border-radius:15px}.m247bn-btn i{font-size:.95rem}}'
  ].join('\n');
  document.head.appendChild(estilo);

  var nav = document.createElement('nav');
  nav.id = 'm247BottomNav';
  nav.className = 'm247bn';
  nav.setAttribute('aria-label', 'Acciones rápidas de Mecánico247');
  nav.innerHTML =
    '<div class="m247bn-inner">' +
      '<a class="m247bn-btn m247bn-express" href="' + EXPRESS_URL + '">' +
        '<i class="fas fa-bolt" aria-hidden="true"></i><span>Solicitar servicios Express</span>' +
      '</a>' +
      '<button type="button" class="m247bn-btn m247bn-agent" id="m247bnAgent" aria-disabled="true">' +
        '<i class="fas fa-robot" aria-hidden="true"></i><span>Abrir agente</span>' +
      '</button>' +
    '</div>';
  document.body.appendChild(nav);

  var toast = null;
  var toastTimer = null;
  function aviso(texto) {
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'm247bn-toast';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      document.body.appendChild(toast);
    }
    toast.textContent = texto;
    requestAnimationFrame(function () { toast.classList.add('visible'); });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove('visible'); }, 3200);
  }

  var botonAgente = document.getElementById('m247bnAgent');
  botonAgente.addEventListener('click', function () {
    if (AGENTE_URL) {
      window.open(AGENTE_URL, '_blank', 'noopener');
      return;
    }
    // Abre el agente integrado del directorio (si está cargado).
    if (window.M247Agente && typeof window.M247Agente.open === 'function') {
      window.M247Agente.open();
      return;
    }
    window.dispatchEvent(new CustomEvent('m247:open-agent'));
    // Fallback si el módulo del agente no cargó todavía.
    setTimeout(function () {
      if (!(window.M247Agente && window.M247Agente.isOpen && window.M247Agente.isOpen())) {
        aviso('El agente se está cargando. Intenta de nuevo en un momento.');
      }
    }, 350);
  });
})();
