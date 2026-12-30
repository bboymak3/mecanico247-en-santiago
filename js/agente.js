/* Agente de IA del directorio Mecánico247.
   Chat en la página que consulta /api/agente (Pages Function con acceso a D1).
   Responde con información del directorio y botones de Orden Express / llamada / WhatsApp. */
(function () {
  'use strict';
  var API = '/api/agente';
  var EXPRESS = 'https://multimecanico247.activo.workers.dev/solicitud/';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function telHref(phone) {
    var d = String(phone || '').replace(/[^0-9+]/g, '');
    if (!d) return '';
    if (d[0] !== '+') d = '+' + (d.indexOf('56') === 0 ? d : '56' + d);
    return 'tel:' + d;
  }
  function waHref(phone, name) {
    var d = String(phone || '').replace(/[^0-9]/g, '');
    if (!d) return '';
    var num = d.indexOf('56') === 0 ? d : '56' + d;
    var text = encodeURIComponent('Hola, vi ' + (name || 'su negocio') + ' en Mecánico247 En Santiago y necesito información.');
    return 'https://wa.me/' + num + '?text=' + text;
  }

  function ensureCss() {
    if (document.getElementById('m247agCss')) return;
    var st = document.createElement('style');
    st.id = 'm247agCss';
    st.textContent = [
      '.m247ag{position:fixed;right:14px;bottom:calc(96px + env(safe-area-inset-bottom,0px));width:min(420px,calc(100vw - 20px));height:min(640px,calc(100vh - 150px));background:#fff;color:#111827;border-radius:22px;box-shadow:0 20px 60px rgba(0,0,0,.35);border:1px solid rgba(0,0,0,.08);z-index:2600;display:none;flex-direction:column;overflow:hidden;font-family:inherit}',
      'body.has-m247bn:has(.pwa-bar) .m247ag{bottom:calc(170px + env(safe-area-inset-bottom,0px))}',
      '.m247ag.open{display:flex}',
      '.m247ag-head{display:flex;align-items:center;gap:12px;padding:14px 16px;background:linear-gradient(135deg,#111827,#1f2937);color:#fff;flex:none}',
      '.m247ag-logo{width:38px;height:38px;border-radius:12px;background:#dc2626;display:flex;align-items:center;justify-content:center;font-size:1.1rem;flex:none}',
      '.m247ag-head h3{margin:0;font-size:1rem;line-height:1.2;font-weight:800}',
      '.m247ag-head p{margin:2px 0 0;font-size:.74rem;color:#d1d5db;line-height:1.25}',
      '.m247ag-x{margin-left:auto;background:transparent;border:0;color:#d1d5db;font-size:1.7rem;line-height:1;cursor:pointer;padding:4px 6px;min-width:40px;min-height:40px}',
      '.m247ag-x:hover{color:#fff}',
      '.m247ag-body{flex:1;overflow-y:auto;padding:14px;background:#f3f4f6;-webkit-overflow-scrolling:touch}',
      '.m247ag-msg{margin:0 0 12px;display:flex}',
      '.m247ag-msg.bot{justify-content:flex-start}',
      '.m247ag-msg.me{justify-content:flex-end}',
      '.m247ag-bubble{max-width:88%;padding:11px 13px;border-radius:16px;font-size:.92rem;line-height:1.45;word-wrap:break-word;overflow-wrap:break-word}',
      '.m247ag-msg.bot .m247ag-bubble{background:#fff;border:1px solid #e5e7eb;border-bottom-left-radius:5px;color:#1f2937}',
      '.m247ag-msg.me .m247ag-bubble{background:#dc2626;color:#fff;border-bottom-right-radius:5px}',
      '.m247ag-bubble p{margin:0 0 8px}.m247ag-bubble p:last-child{margin-bottom:0}',
      '.m247ag-bubble .ag-muted{color:#6b7280;font-size:.84rem}',
      '.m247ag-cards{display:grid;gap:10px;margin-top:10px}',
      '.m247ag-card{background:#f9fafb;border:1px solid #e5e7eb;border-radius:14px;padding:11px 12px}',
      '.m247ag-card h4{margin:0 0 3px;font-size:.92rem;color:#111827}',
      '.m247ag-card .ag-meta{font-size:.76rem;color:#6b7280;margin-bottom:8px}',
      '.m247ag-card .ag-desc{font-size:.8rem;color:#4b5563;margin:0 0 9px;line-height:1.35}',
      '.m247ag-actions{display:flex;flex-wrap:wrap;gap:6px}',
      '.m247ag-act{display:inline-flex;align-items:center;gap:6px;min-height:36px;padding:7px 11px;border-radius:10px;font-size:.76rem;font-weight:700;text-decoration:none;border:0;cursor:pointer;font-family:inherit}',
      '.m247ag-act.call{background:#111827;color:#fff}',
      '.m247ag-act.wa{background:#16a34a;color:#fff}',
      '.m247ag-act.express{background:#dc2626;color:#fff;border:2px solid rgba(255,255,255,.95)}',
      '.m247ag-act.ver{background:#fff;color:#111827;border:1px solid #d1d5db}',
      '.m247ag-act:hover{filter:brightness(.95);text-decoration:none;color:#fff}',
      '.m247ag-act.ver:hover{color:#111827}',
      '.m247ag-chips{display:flex;flex-wrap:wrap;gap:7px;padding:0 14px 12px;background:#f3f4f6}',
      '.m247ag-chip{border:1px solid #d1d5db;background:#fff;color:#374151;border-radius:999px;padding:8px 12px;font-size:.76rem;font-weight:600;cursor:pointer;font-family:inherit}',
      '.m247ag-chip:hover{border-color:#dc2626;color:#dc2626}',
      '.m247ag-foot{display:flex;gap:8px;padding:12px 14px;border-top:1px solid #e5e7eb;background:#fff;flex:none}',
      '.m247ag-input{flex:1;min-width:0;min-height:44px;padding:10px 14px;border:1px solid #d1d5db;border-radius:14px;font-size:.92rem;font-family:inherit;outline:none}',
      '.m247ag-input:focus{border-color:#dc2626;box-shadow:0 0 0 3px rgba(220,38,38,.08)}',
      '.m247ag-send{width:44px;height:44px;border:0;border-radius:14px;background:#dc2626;color:#fff;font-size:1rem;cursor:pointer;flex:none;display:inline-flex;align-items:center;justify-content:center}',
      '.m247ag-send:disabled{opacity:.6;cursor:wait}',
      '.m247ag-typing{display:inline-flex;gap:4px;align-items:center;padding:4px 2px}',
      '.m247ag-typing span{width:7px;height:7px;border-radius:50%;background:#9ca3af;animation:m247agdot 1s infinite ease-in-out}',
      '.m247ag-typing span:nth-child(2){animation-delay:.15s}.m247ag-typing span:nth-child(3){animation-delay:.3s}',
      '@keyframes m247agdot{0%,80%,100%{transform:scale(.6);opacity:.4}40%{transform:scale(1);opacity:1}}',
      '@media (max-width:520px){.m247ag{right:10px;left:10px;bottom:calc(92px + env(safe-area-inset-bottom,0px));width:auto;height:min(70vh,620px)}body.has-m247bn:has(.pwa-bar) .m247ag{bottom:calc(166px + env(safe-area-inset-bottom,0px))}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  var box, body, input, sendBtn, chipsEl, opened = false, busy = false;
  var history = [];

  function build() {
    if (box) return;
    ensureCss();
    box = document.createElement('div');
    box.className = 'm247ag';
    box.id = 'm247Agente';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Agente Mecánico247');
    box.innerHTML =
      '<div class="m247ag-head">' +
        '<div class="m247ag-logo"><i class="fas fa-robot" aria-hidden="true"></i></div>' +
        '<div><h3>Agente Mecánico247</h3><p>Te ayudo a encontrar talleres y servicios en Santiago</p></div>' +
        '<button type="button" class="m247ag-x" id="m247agClose" aria-label="Cerrar">&times;</button>' +
      '</div>' +
      '<div class="m247ag-body" id="m247agBody"></div>' +
      '<div class="m247ag-chips" id="m247agChips"></div>' +
      '<form class="m247ag-foot" id="m247agForm">' +
        '<input class="m247ag-input" id="m247agInput" type="text" placeholder="Escribe qué necesitas..." autocomplete="off" maxlength="500">' +
        '<button class="m247ag-send" id="m247agSend" type="submit" aria-label="Enviar"><i class="fas fa-paper-plane"></i></button>' +
      '</form>';
    document.body.appendChild(box);
    body = document.getElementById('m247agBody');
    input = document.getElementById('m247agInput');
    sendBtn = document.getElementById('m247agSend');
    chipsEl = document.getElementById('m247agChips');

    document.getElementById('m247agClose').addEventListener('click', close);
    document.getElementById('m247agForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var t = (input.value || '').trim();
      if (!t || busy) return;
      input.value = '';
      send(t);
    });

    addBot('Hola, soy el agente del directorio Mecánico247. Puedo ayudarte a encontrar talleres por comuna o servicio, darte datos de contacto y dejarte el botón para pedir una Orden Express.');
    setChips([
      'Necesito un mecánico a domicilio',
      'Busco grúa en Santiago',
      'Quiero pedir servicio Express',
      'Talleres en Maipú'
    ]);
  }

  function setChips(items) {
    chipsEl.innerHTML = '';
    (items || []).forEach(function (label) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'm247ag-chip';
      b.textContent = label;
      b.addEventListener('click', function () {
        if (busy) return;
        input.value = '';
        send(label);
      });
      chipsEl.appendChild(b);
    });
  }

  function scrollBottom() { body.scrollTop = body.scrollHeight; }

  function addMsg(role, html) {
    var wrap = document.createElement('div');
    wrap.className = 'm247ag-msg ' + (role === 'user' ? 'me' : 'bot');
    var bubble = document.createElement('div');
    bubble.className = 'm247ag-bubble';
    bubble.innerHTML = html;
    wrap.appendChild(bubble);
    body.appendChild(wrap);
    scrollBottom();
    return bubble;
  }

  function addBot(text) { return addMsg('bot', '<p>' + esc(text).replace(/\n/g, '<br>') + '</p>'); }
  function addMe(text) { return addMsg('user', '<p>' + esc(text) + '</p>'); }

  function renderBusinesses(items, intro) {
    var html = '';
    if (intro) html += '<p>' + esc(intro) + '</p>';
    html += '<div class="m247ag-cards">';
    (items || []).forEach(function (b) {
      var name = esc(b.name || 'Taller');
      var meta = [b.comuna, b.category].filter(Boolean).map(esc).join(' · ');
      var desc = esc(b.description || '');
      var cov = esc(b.coverage || '');
      html += '<div class="m247ag-card">';
      html += '<h4>' + name + '</h4>';
      if (meta) html += '<div class="ag-meta">' + meta + '</div>';
      if (cov) html += '<div class="ag-meta" style="color:#059669;font-weight:600">' + cov + '</div>';
      if (desc) html += '<p class="ag-desc">' + desc + '</p>';
      html += '<div class="m247ag-actions">';
      if (b.phone) html += '<a class="m247ag-act call" href="' + esc(telHref(b.phone)) + '"><i class="fas fa-phone"></i> Llamar</a>';
      var wa = waHref(b.whatsapp || b.phone, b.name || 'su negocio');
      if (wa) html += '<a class="m247ag-act wa" href="' + esc(wa) + '" target="_blank" rel="noopener"><i class="fab fa-whatsapp"></i> WhatsApp</a>';
      html += '<a class="m247ag-act express" href="' + esc(EXPRESS) + '" target="_blank" rel="noopener"><i class="fas fa-bolt"></i> Orden Express</a>';
      if (b.url) html += '<a class="m247ag-act ver" href="' + esc(b.url) + '"><i class="fas fa-store"></i> Ver ficha</a>';
      html += '</div></div>';
    });
    html += '</div>';
    return html;
  }

  function scheduleDeferred(items, ms) {
    var wait = Math.max(0, Number(ms) || 0);
    setTimeout(function () {
      if (!box) return;
      var intro = 'Aquí tienes 3 talleres disponibles que puedes contactar ahora:';
      addMsg('bot', renderBusinesses(items, intro));
      scrollBottom();
    }, wait);
  }

  function renderReply(data) {
    var html = '';
    if (data.reply) html += '<p>' + esc(data.reply).replace(/\n/g, '<br>') + '</p>';
    var items = Array.isArray(data.businesses) ? data.businesses : [];
    if (items.length) {
      html += renderBusinesses(items, '');
      // renderBusinesses already includes wrapper; avoid double wrap by using it directly
      html = '';
      if (data.reply) html += '<p>' + esc(data.reply).replace(/\n/g, '<br>') + '</p>';
      html += renderBusinesses(items, '');
    }
    if (data.showExpress && !items.length) {
      html += '<div class="m247ag-actions" style="margin-top:10px"><a class="m247ag-act express" href="' + esc(EXPRESS) + '" target="_blank" rel="noopener"><i class="fas fa-bolt"></i> Solicitar servicio Express</a></div>';
    }
    if (!html) html = '<p>Cuéntame qué servicio necesitas y en qué comuna estás para ayudarte.</p>';
    addMsg('bot', html);
    if (Array.isArray(data.suggestions) && data.suggestions.length) setChips(data.suggestions);

    if (Array.isArray(data.deferredBusinesses) && data.deferredBusinesses.length && data.deferMs > 0) {
      scheduleDeferred(data.deferredBusinesses, data.deferMs);
    }
  }

  function send(text) {
    addMe(text);
    history.push({ role: 'user', content: text });
    if (history.length > 10) history = history.slice(-10);
    busy = true;
    sendBtn.disabled = true;
    var typing = addMsg('bot', '<div class="m247ag-typing"><span></span><span></span><span></span></div>');
    fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text, history: history.slice(-6) })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; });
    }).then(function (res) {
      typing.parentNode.remove();
      if (!res.ok) {
        addBot((res.j && res.j.error) || 'No pude responder en este momento. Intenta de nuevo.');
        return;
      }
      var data = res.j || {};
      if (data.reply) history.push({ role: 'assistant', content: data.reply });
      if (history.length > 10) history = history.slice(-10);
      renderReply(data);
    }).catch(function () {
      typing.parentNode.remove();
      addBot('No pude conectarme al agente. Revisa tu conexión e intenta de nuevo.');
    }).finally(function () {
      busy = false;
      sendBtn.disabled = false;
      input.focus();
    });
  }

  function open() {
    build();
    box.classList.add('open');
    opened = true;
    setTimeout(function () { try { input.focus(); } catch (e) {} }, 120);
  }
  function close() {
    if (!box) return;
    box.classList.remove('open');
    opened = false;
  }

  window.M247Agente = {
    open: open,
    close: close,
    toggle: function () { if (opened) close(); else open(); },
    isOpen: function () { return !!opened; }
  };
  window.addEventListener('m247:open-agent', open);
})();
