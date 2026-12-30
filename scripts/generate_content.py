#!/usr/bin/env python3
"""
Genera las páginas estáticas de Mecánico247:
  - /comunas/ (índice + 52 landings)
  - /vehiculos/ (índice + 32 modelos)
  - /servicios/ (índice + una landing por servicio, desde data/servicios.json)
  - /blog/ (índice + artículos desde content/blog/*.html)
  - bloques de la home entre marcadores
  - /js/comunas-data.js
  - functions/_lib/static-pages.js para el sitemap

Uso: python3 scripts/generate_content.py
"""
import glob
import html
import json
import math
import os
import re
import unicodedata
from datetime import date

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ORIGIN = "https://ensantiago.mecanico247.com"
SITE = "Mecánico247 En Santiago"
TODAY = date.today().isoformat()

COMUNAS = json.load(open(os.path.join(ROOT, "data/comunas.json"), encoding="utf-8"))

# Cobertura geográfica para datos estructurados: Región Metropolitana de Santiago (Chile)
REGION_WIKI = "https://es.wikipedia.org/wiki/Regi%C3%B3n_Metropolitana_de_Santiago"
AREA_REGION = {
    "@type": "AdministrativeArea",
    "name": "Región Metropolitana de Santiago",
    "alternateName": "Santiago, Chile",
    "sameAs": REGION_WIKI,
    "containedInPlace": {"@type": "Country", "name": "Chile", "sameAs": "https://es.wikipedia.org/wiki/Chile"},
}
GEO_META = (
    '<meta name="geo.region" content="CL-RM">\n'
    '<meta name="geo.placename" content="Santiago, Región Metropolitana, Chile">\n'
    '<meta name="geo.position" content="-33.4489;-70.6693">\n'
    '<meta name="ICBM" content="-33.4489, -70.6693">\n'
)
VEHICULOS = json.load(open(os.path.join(ROOT, "data/vehiculos.json"), encoding="utf-8"))
VEH_BY_SLUG = {v["slug"]: v for v in VEHICULOS}
MARCAS = sorted({v["make"] for v in VEHICULOS})

POPULARES = [
    "toyota-yaris", "chevrolet-sail", "kia-rio", "hyundai-accent",
    "nissan-versa", "suzuki-swift", "mazda-3", "peugeot-208",
]

SERVICIOS = [
    ("Mecánica general", "fa-wrench", "Revisión de motor, ruidos, fugas y mantención básica.", "mecanica"),
    ("Electromecánica", "fa-bolt", "Batería, alternador, partida, luces y fallas eléctricas.", "electromecanico"),
    ("Frenos y embrague", "fa-circle-stop", "Pastillas, discos, líquido de frenos y kit de embrague.", "frenos"),
    ("Scanner y diagnóstico", "fa-laptop-medical", "Lectura de códigos y revisión de testigos del tablero.", "scanner"),
    ("Aire acondicionado", "fa-snowflake", "Carga de gas, limpieza y revisión del sistema de clima.", "aire acondicionado"),
    ("Mantención preventiva", "fa-oil-can", "Aceite, filtros, correas y revisión por kilometraje.", "mantencion"),
]

# Servicios "más solicitados" presentados por tipo de comuna. Sirven para que
# cada comuna tenga un bloque propio que varía según su perfil (urbano,
# residencial, periférico, industrial) y no quede como doorway page.
SERVICIOS_POR_TIPO = {
    "urbano": [
        ("Mecánico a domicilio", "fa-house-chimney-medical", "Atención en casa u oficina sin desplazar el vehículo.", "mecanico a domicilio"),
        ("Scanner y diagnóstico", "fa-laptop-medical", "Lectura de códigos OBD-II y diagnóstico electrónico.", "scanner"),
        ("Electromecánica", "fa-bolt", "Baterías, alternadores, sistemas de partida y luces.", "electromecanico"),
        ("Inyección electrónica", "fa-microchip", "Mantención de inyección y diagnóstico de sensores.", "inyeccion electronica"),
        ("Aire acondicionado", "fa-snowflake", "Carga de gas, limpieza y revisión del sistema de clima.", "aire acondicionado"),
        ("Mantención preventiva", "fa-oil-can", "Aceite, filtros y revisión por kilometraje.", "mantencion"),
    ],
    "residencial": [
        ("Cambio de aceite", "fa-oil-can", "Aceite motor, filtro y revisión básica.", "cambio de aceite"),
        ("Frenos y embrague", "fa-circle-stop", "Pastillas, discos, líquido y kit de embrague.", "frenos"),
        ("Mantención preventiva", "fa-oil-can", "Plan de mantención por kilometraje para autos familiares.", "mantencion"),
        ("Aire acondicionado", "fa-snowflake", "Carga de gas y revisión antes del verano.", "aire acondicionado"),
        ("Scanner y diagnóstico", "fa-laptop-medical", "Lectura de testigos del tablero.", "scanner"),
        ("Mecánica general", "fa-wrench", "Revisión de motor, ruidos y fugas.", "mecanica"),
    ],
    "periferico": [
        ("Grúas para autos", "fa-truck-pickup", "Traslado de vehículos averiados o chocados.", "gruas"),
        ("Asistencia en ruta", "fa-life-ring", "Auxilio mecánico en carretera y caminos rurales.", "asistencia en ruta"),
        ("Revisión técnica", "fa-clipboard-check", "Preparación para planta revisora y revisión técnica.", "revision tecnica"),
        ("Mecánica diésel", "fa-gas-pump", "Mantención de motores diésel de camionetas y comerciales.", "mecanica diesel"),
        ("Frenos y embrague", "fa-circle-stop", "Pastillas, discos y embragues para uso intensivo.", "frenos"),
        ("Mantención preventiva", "fa-oil-can", "Aceite, filtros y revisión por kilometraje.", "mantencion"),
    ],
    "industrial": [
        ("Mecánica diésel", "fa-gas-pump", "Diagnóstico y reparación de motores diésel de flotas.", "mecanica diesel"),
        ("Mantención de flotas", "fa-truck", "Planes de mantención para vehículos comerciales.", "flotas"),
        ("Camionetas y SUV", "fa-truck-pickup", "Servicio especializado en camionetas y vehículos de carga.", "camionetas"),
        ("Frenos pesados", "fa-circle-stop", "Sistemas de frenos para uso intensivo y comercial.", "frenos"),
        ("Electromecánica", "fa-bolt", "Alternadores, baterías y sistemas eléctricos de uso intensivo.", "electromecanico"),
        ("Scanner y diagnóstico", "fa-laptop-medical", "Diagnóstico electrónico para flotas y vehículos comerciales.", "scanner"),
    ],
    "mixto": [
        ("Mecánica general", "fa-wrench", "Revisión de motor, ruidos y fugas.", "mecanica"),
        ("Frenos y embrague", "fa-circle-stop", "Pastillas, discos y líquido de frenos.", "frenos"),
        ("Scanner y diagnóstico", "fa-laptop-medical", "Lectura de códigos y testigos del tablero.", "scanner"),
        ("Aire acondicionado", "fa-snowflake", "Carga de gas y revisión del sistema.", "aire acondicionado"),
        ("Mantención preventiva", "fa-oil-can", "Aceite, filtros y revisión por kilometraje.", "mantencion"),
        ("Electromecánica", "fa-bolt", "Baterías, alternadores y fallas eléctricas.", "electromecanico"),
    ],
}

INTRO_POR_TIPO = {
    "urbano": "comuna urbana de alta densidad comercial y de oficinas",
    "residencial": "comuna residencial con fuerte presencia de familias y vehículos particulares",
    "periferico": "comuna periférica de la Región Metropolitana, con mezcla de zonas rurales y urbanas",
    "industrial": "comuna con alta concentración industrial, flotas y vehículos comerciales",
    "mixto": "comuna de carácter mixto de la Región Metropolitana",
}

MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio",
         "agosto", "septiembre", "octubre", "noviembre", "diciembre"]


# ---------------------------------------------------------------------------
# Utilidades
# ---------------------------------------------------------------------------
def e(s):
    return html.escape(str(s or ""), quote=True)


def norm(s):
    s = unicodedata.normalize("NFD", str(s or ""))
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return re.sub(r"\s+", " ", s).strip().lower()


def fecha(iso):
    try:
        y, m, d = [int(x) for x in iso.split("-")]
        return f"{d} de {MESES[m - 1]} de {y}"
    except Exception:
        return iso


def haversine(a, b):
    lat1, lon1 = math.radians(a["lat"]), math.radians(a["lon"])
    lat2, lon2 = math.radians(b["lat"]), math.radians(b["lon"])
    dlat, dlon = lat2 - lat1, lon2 - lon1
    h = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
    return round(6371 * 2 * math.asin(math.sqrt(h)))


def cercanas(c, n=6):
    others = [x for x in COMUNAS if x["slug"] != c["slug"]]
    return sorted(others, key=lambda x: haversine(c, x))[:n]


def rumbo(a, b):
    """Dirección cardinal aproximada de a hacia b."""
    dy = b["lat"] - a["lat"]
    dx = (b["lon"] - a["lon"]) * math.cos(math.radians(a["lat"]))
    ang = (math.degrees(math.atan2(dx, dy)) + 360) % 360
    return ["norte", "noreste", "este", "sureste", "sur", "suroeste", "oeste", "noroeste"][int((ang + 22.5) // 45) % 8]


def seed(txt):
    return sum(ord(ch) * (i + 1) for i, ch in enumerate(txt))


VEH_INFO = json.load(open(os.path.join(ROOT, "data/vehiculos_info.json"), encoding="utf-8"))
_POSTS = None


def indexables():
    """Artículos que sí se publican para buscadores (los noindex quedan fuera de enlaces destacados y sitemap)."""
    global _POSTS
    if _POSTS is None:
        _POSTS = [x for x in load_posts() if x.get("index", "yes") != "no"]
    return _POSTS


def related_posts(keys, n=3, sd=0):
    """Artículos indexables afines a las palabras clave; completa con otros según la semilla."""
    ps = indexables()
    keys = [norm(k) for k in keys]
    scored = sorted(ps, key=lambda x: -sum(norm(x["title"] + " " + x["category"] + " " + x.get("excerpt", "")).count(k) for k in keys))
    top = [x for x in scored if any(k in norm(x["title"] + " " + x["category"] + " " + x.get("excerpt", "")) for k in keys)]
    pick = top[:n]
    rest = [x for x in ps if x not in pick]
    i = sd % max(1, len(rest))
    while len(pick) < n and rest:
        pick.append(rest[i % len(rest)]); i += 7
    return pick[:n]


def related_posts_html(titulo, posts_):
    items = "".join(f'<li><a href="/blog/{x["slug"]}">{e(x["title"])}</a> <span class="read">· {e(x["category"])}</span></li>' for x in posts_)
    return f"""
<section class="page-section">
  <div class="container">
    <h2><i class="fas fa-book-open"></i> {titulo}</h2>
    <div class="prose"><ul>{items}</ul></div>
  </div>
</section>"""


# ---------------------------------------------------------------------------
# Cabecera, navegación y pie comunes
# ---------------------------------------------------------------------------
def head(title, description, canonical, og_type="website", schema=None, extra_head="", robots="index, follow, max-image-preview:large, max-snippet:-1"):
    schemas = "".join(
        '<script type="application/ld+json">' + json.dumps(s, ensure_ascii=False) + "</script>\n"
        for s in (schema or [])
    )
    return f"""<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{e(title)}</title>
<meta name="description" content="{e(description)}">
<meta name="robots" content="{robots}">
<link rel="canonical" href="{ORIGIN}{canonical}">
<meta name="theme-color" content="#dc2626">
<link rel="icon" type="image/svg+xml" href="/images/llave-favicon.svg">
<link rel="apple-touch-icon" href="/images/llave-apple-touch-icon.png">
<link rel="manifest" href="/manifest.json">
<meta property="og:type" content="{og_type}">
<meta property="og:site_name" content="{SITE}">
<meta property="og:locale" content="es_CL">
{GEO_META}<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(description)}">
<meta property="og:url" content="{ORIGIN}{canonical}">
<meta property="og:image" content="{ORIGIN}/images/og-image.jpg">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{e(title)}">
<meta name="twitter:description" content="{e(description)}">
<meta name="twitter:image" content="{ORIGIN}/images/og-image.jpg">
<link rel="preconnect" href="https://cdnjs.cloudflare.com" crossorigin>
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css">
<link rel="stylesheet" href="/css/styles.css?v=14">
<link rel="stylesheet" href="/css/contenido.css?v=4">
{extra_head}{schemas}</head>
<body>
"""


def navbar(active=""):
    def a(href, label, key):
        cls = "nav-link" + (" active" if key == active else "")
        return f'<li><a href="{href}" class="{cls}">{label}</a></li>'
    return f"""
<nav class="navbar" id="navbar">
  <div class="nav-container">
    <a href="/" class="nav-logo">
      <i class="fas fa-wrench"></i>
      <span>Mecánico<span class="logo-accent">247</span></span>
      <small>En Santiago</small>
    </a>
    <ul class="nav-menu" id="navMenu">
      {a('/', 'Inicio', 'inicio')}
      {a('/search', 'Talleres', 'talleres')}
      {a('/servicios/', 'Servicios', 'servicios')}
      {a('/vehiculos/', 'Vehículos', 'vehiculos')}
      {a('/comunas/', 'Comunas', 'comunas')}
      {a('/blog/', 'Blog', 'blog')}
      {a('/marketplace', 'Productos', 'productos')}
      <li><a href="/login" class="nav-link nav-btn" id="navLoginItem">Acceso</a></li>
      <li class="hidden" id="navUserItem">
        <a href="/admin" class="nav-link" id="navUserName">Panel</a>
        <button class="nav-link btn-logout" id="navLogout" aria-label="Salir"><i class="fas fa-sign-out-alt"></i></button>
      </li>
    </ul>
    <button class="nav-toggle" id="navToggle" aria-label="Menú"><i class="fas fa-bars"></i></button>
  </div>
</nav>
"""


def footer():
    top = [c for c in COMUNAS if c["slug"] in ("santiago", "la-florida", "maipu", "providencia", "puente-alto", "las-condes", "nunoa", "san-bernardo")]
    comuna_links = "".join(f'<li><a href="/comunas/{c["slug"]}">{e(c["name"])}</a></li>' for c in top)
    return f"""
<footer class="footer">
  <div class="container">
    <div class="footer-grid">
      <div>
        <h3><i class="fas fa-wrench"></i> Mecánico247</h3>
        <p>Aplicación independiente que te conecta con talleres mecánicos, electromecánicos y mecánicos a domicilio en la Región Metropolitana. También contamos con grúa y autolavado. Todo en un solo lugar.</p>
        <p>No cobramos por mostrar talleres ni por derivar contactos.</p>
      </div>
      <div>
        <h4>Directorio</h4>
        <ul>
          <li><a href="/search">Buscar talleres</a></li>
          <li><a href="/servicios/">Servicios</a></li>
          <li><a href="/vehiculos/">Vehículos</a></li>
          <li><a href="/comunas/">Las 52 comunas</a></li>
          <li><a href="/blog/">Blog automotriz</a></li>
          <li><a href="/marketplace">Productos</a></li>
          <li><a href="/login">Registrar mi taller</a></li>
        </ul>
      </div>
      <div>
        <h4>Comunas</h4>
        <ul>{comuna_links}<li><a href="/comunas/">Ver todas <i class="fas fa-arrow-right"></i></a></li></ul>
      </div>
    </div>
    <div class="footer-bottom">
      <p>&copy; <span id="currentYear"></span> Mecánico247 En Santiago · Directorio automotriz independiente</p>
    </div>
  </div>
</footer>
"""


def page(title, description, canonical, body, og_type="website", schema=None, extra_head="", scripts="", active="", robots="index, follow, max-image-preview:large, max-snippet:-1"):
    return (
        head(title, description, canonical, og_type, schema, extra_head, robots)
        + navbar(active)
        + body
        + footer()
        + f"""
<script src="/js/app.js?v=8"></script>
{scripts}
<script src="/js/agente.js?v=4" defer></script>
<script src="/js/bottom-nav.js?v=3" defer></script>
</body>
</html>
"""
    )


def crumbs(items):
    parts = []
    for i, (label, href) in enumerate(items):
        if i:
            parts.append('<i class="fas fa-chevron-right"></i>')
        parts.append(f'<a href="{href}">{e(label)}</a>' if href else f'<span>{e(label)}</span>')
    return '<nav class="breadcrumbs" aria-label="Miga de pan">' + "".join(parts) + "</nav>"


def breadcrumb_schema(items):
    return {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": i + 1, "name": label, "item": ORIGIN + href}
            for i, (label, href) in enumerate(items)
        ],
    }


def veh_card(v, note="Talleres en Santiago"):
    return f"""<a class="veh-card" href="/vehiculos/{v['slug']}" data-marca="{e(v['make'])}">
  <div class="photo"><img src="{v['img']}" alt="{e(v['make'])} {e(v['model'])}" loading="lazy" width="{v['w']}" height="{v['h']}"></div>
  <div class="body"><span class="make">{e(v['make'])}</span><span class="model">{e(v['model'])}</span><span class="note">{e(note)}</span></div>
</a>"""


def veh_grid(items):
    return '<div class="veh-grid">' + "".join(veh_card(v) for v in items) + "</div>"


def modal_vehiculos():
    filtros = '<button type="button" class="on" data-marca="">Todas</button>' + "".join(
        f'<button type="button" data-marca="{e(m)}">{e(m)}</button>' for m in MARCAS)
    cards = "".join(veh_card(v, "Ver talleres") for v in VEHICULOS)
    return f"""
<div class="veh-modal" id="modal-vehiculos" role="dialog" aria-modal="true" aria-labelledby="modal-vehiculos-t" aria-hidden="true">
  <div class="veh-modal-box">
    <button type="button" class="veh-modal-x" data-cerrar-vehiculos aria-label="Cerrar">&times;</button>
    <div class="veh-modal-head">
      <span class="ico"><i class="fas fa-car"></i></span>
      <h2 id="modal-vehiculos-t">Vehículos que atienden los talleres</h2>
      <p>Más de 30 modelos de 15 marcas. Filtra por marca o abre la ficha del modelo.</p>
    </div>
    <div class="veh-filter" role="group" aria-label="Filtrar por marca">{filtros}</div>
    <div class="veh-grid">{cards}</div>
    <div class="veh-modal-foot">
      <a class="btn-outline" href="/vehiculos/"><i class="fas fa-list"></i> Ver todos los vehículos</a>
      <a class="btn-primary" href="/search"><i class="fas fa-search"></i> Buscar talleres</a>
    </div>
  </div>
</div>
"""


def cta_registro(comuna=None):
    donde = f" en {comuna}" if comuna else " en Santiago"
    return f"""
<section class="page-section alt">
  <div class="container">
    <div class="cta-box">
      <div>
        <h3>¿Tienes un taller mecánico{donde}?</h3>
        <p>Registra tu negocio gratis en el directorio. Publica tus servicios y datos de contacto para que los conductores te encuentren.</p>
      </div>
      <a class="btn-primary" href="/login"><i class="fas fa-plus"></i> Registrar mi taller</a>
    </div>
  </div>
</section>"""


# ---------------------------------------------------------------------------
# Blog: lectura de artículos
# ---------------------------------------------------------------------------
def load_posts():
    posts = []
    for path in glob.glob(os.path.join(ROOT, "content/blog/*.html")):
        raw = open(path, encoding="utf-8").read()
        m = re.match(r"^---\s*\n(.*?)\n---\s*\n(.*)$", raw, re.S)
        if not m:
            print("  ! sin frontmatter:", os.path.basename(path))
            continue
        meta = {}
        for line in m.group(1).splitlines():
            if ":" in line:
                k, v = line.split(":", 1)
                meta[k.strip()] = v.strip().strip('"').strip("'")
        meta["body"] = m.group(2).strip()
        meta.setdefault("slug", os.path.basename(path)[:-5])
        meta.setdefault("date", TODAY)
        meta.setdefault("category", "Mantención")
        meta.setdefault("reading", "6")
        meta.setdefault("excerpt", meta.get("description", ""))
        posts.append(meta)
    posts.sort(key=lambda p: p["date"], reverse=True)
    return posts


def article_card(p):
    texto = norm(p.get("title", "") + " " + p.get("excerpt", "") + " " + p.get("category", ""))
    return f"""<article class="article-card" data-article data-categoria="{e(p['category'])}" data-texto="{e(texto)}">
  <div class="article-card-top"><span class="tag">{e(p['category'])}</span><span class="read">{e(p['reading'])} min de lectura</span></div>
  <div class="article-card-body">
    <a class="article-card-title" href="/blog/{p['slug']}">{e(p['title'])}</a>
    <p class="article-card-excerpt">{e(p['excerpt'])}</p>
    <div class="article-card-meta"><span><i class="fas fa-calendar"></i> {fecha(p['date'])}</span></div>
  </div>
</article>"""


def make_toc(body):
    seen = []

    def repl(m):
        text = re.sub(r"<[^>]+>", "", m.group(1)).strip()
        sid = "sec-" + str(len(seen) + 1)
        seen.append((sid, text))
        return f'<h2 id="{sid}">{m.group(1)}</h2>'

    body2 = re.sub(r"<h2>(.*?)</h2>", repl, body, flags=re.S)
    return body2, seen


# ---------------------------------------------------------------------------
# Generación: comunas
# ---------------------------------------------------------------------------
def comunas_index():
    cards = "".join(
        f'<a class="brand-card" href="/comunas/{c["slug"]}"><strong>{e(c["name"])}</strong>'
        f'<span>{e(c["province"])} · ~{c["km"]} km</span></a>' for c in COMUNAS)
    body = f"""
<section class="page-hero">
  <div class="container">
    {crumbs([('Inicio', '/'), ('Comunas', '')])}
    <span class="kicker"><i class="fas fa-map-marked-alt"></i> Región Metropolitana</span>
    <h1>Talleres mecánicos y electromecánicos en las 52 comunas de Santiago</h1>
    <p class="lead">Explora el directorio por comuna. Cada página reúne los talleres registrados, los servicios disponibles y las comunas cercanas para que encuentres ayuda sin dar vueltas.</p>
    <div class="page-actions">
      <a class="btn-primary" href="/search"><i class="fas fa-search"></i> Buscar talleres</a>
      <a class="btn-outline" href="#mapa"><i class="fas fa-map"></i> Ver mapa de cobertura</a>
    </div>
  </div>
</section>
<section class="page-section">
  <div class="container">
    <h2><i class="fas fa-location-dot"></i> Las 52 comunas</h2>
    <p class="section-sub">Ordenadas alfabéticamente. El número de talleres se actualiza con las fichas aprobadas en el directorio.</p>
    <div class="brand-grid">{cards}</div>
  </div>
</section>
<section class="page-section alt" id="mapa">
  <div class="container">
    <h2><i class="fas fa-map"></i> Mapa de cobertura</h2>
    <p class="section-sub">Verde: comunas con talleres registrados. Gris: comunas donde todavía no hay talleres aprobados. Haz clic en un punto para abrir su página.</p>
    <div class="map-wrap">
      <div class="map-canvas" data-mapa-comunas></div>
    </div>
    <div class="map-legend">
      <span><i class="pin on"></i> Con talleres registrados</span>
      <span><i class="pin off"></i> Sin talleres todavía</span>
      <span><i class="pin you"></i> Comuna seleccionada</span>
    </div>
  </div>
</section>
{cta_registro()}
"""
    schema = [
        breadcrumb_schema([("Inicio", "/"), ("Comunas", "/comunas/")]),
        {"@context": "https://schema.org", "@type": "CollectionPage", "name": "Comunas de Santiago",
         "url": ORIGIN + "/comunas/", "isPartOf": {"@type": "WebSite", "url": ORIGIN + "/"}},
        {"@context": "https://schema.org", "@type": "ItemList",
         "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": c["name"],
                              "url": f"{ORIGIN}/comunas/{c['slug']}"} for i, c in enumerate(COMUNAS)]},
    ]
    extras = """<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
"""
    scripts = """<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" defer></script>
<script src="/js/comunas-data.js" defer></script>
<script src="/js/mapa-comunas.js" defer></script>"""
    return page("Talleres mecánicos en las 52 comunas de Santiago | Mecánico247",
                "Directorio de talleres mecánicos y electromecánicos en las 52 comunas de la Región Metropolitana. Busca por comuna, servicio y vehículo.",
                "/comunas/", body, schema=schema, extra_head=extras, scripts=scripts, active="comunas")


# ---------------------------------------------------------------------------
# Helpers para enriquecer cada landing de comuna y evitar thin content /
# doorway pages: cada comuna recibe un párrafo de apertura, una lista de
# servicios más solicitados y un set de FAQs que varían según su perfil.
# ---------------------------------------------------------------------------
def _intro_servicios(tipo, name):
    """Intro para 'Servicios más solicitados', varía por tipo de comuna."""
    if tipo == "urbano":
        return (f"En {name}, la densidad de oficinas y edificios hace que los conductores valoren "
                f"el mecánico a domicilio, el scanner y la electromecánica. Estos son los trabajos "
                f"que con más frecuencia solicitan quienes buscan talleres en la comuna.")
    if tipo == "residencial":
        return (f"En {name}, la mayoría de los vehículos son autos familiares que se usan a diario "
                f"para el trabajo y el colegio. Por eso, cambio de aceite, frenos y mantención "
                f"preventiva encabezan las solicitudes a los talleres del sector.")
    if tipo == "periferico":
        return (f"Por su distancia del centro y la mezcla de caminos urbanos y rurales, en {name} "
                f"abundan las solicitudes de grúas, asistencia en ruta y preparación para revisión "
                f"técnica, además de mecánica diésel para camionetas y vehículos comerciales.")
    if tipo == "industrial":
        return (f"{name} concentra zonas industriales y flotas comerciales. Los talleres del sector "
                f"reciben principalmente solicitudes de mecánica diésel, mantención de flotas y "
                f"atención de camionetas y vehículos de carga.")
    return (f"Estos son los trabajos que con más frecuencia solicitan los conductores de {name} "
            f"cuando buscan talleres en el directorio.")


def _intro_vehiculos(c, tipo):
    """Intro para 'Vehículos más comunes', varía por tipo de comuna."""
    name = c['name']
    if tipo == "urbano":
        return (f"En {name} circulan muchos sedanes y SUV de gamas media y alta, con fuerte "
                f"presencia de marcas como Toyota, Hyundai, Mazda y Honda. Estos son los modelos "
                f"que los talleres del sector ven con más frecuencia.")
    if tipo == "residencial":
        return (f"En {name} predominan los autos particulares de gama media y de entrada, con "
                f"marcas como Chevrolet, MG, Suzuki, Kia y Hyundai. Estos son los modelos que más "
                f"llegan a los talleres del sector.")
    if tipo == "periferico":
        return (f"En {name}, los caminos rurales y la distancia al centro hacen que las "
                f"camionetas y los SUV sean especialmente comunes. Estos son los modelos que con "
                f"más frecuencia llegan a los talleres de la zona.")
    if tipo == "industrial":
        return (f"{name} mezcla vehículos comerciales, camionetas y autos particulares. Los "
                f"talleres del sector suelen atender estos modelos que se ven a diario en las "
                f"zonas industriales.")
    return f"Estos son los modelos que con más frecuencia buscan talleres en {name}."


def _intro_paragraph(c, tipo):
    """Párrafo de apertura variado para 'Cómo buscar un taller'."""
    name = c['name']
    province = c['province']
    km = c['km']
    tipo_desc = INTRO_POR_TIPO.get(tipo, INTRO_POR_TIPO['mixto'])
    if km == 0:
        loc = "en pleno centro histórico y financiero de Santiago"
    elif km <= 10:
        loc = f"a unos {km} km del centro de Santiago, dentro del anillo pericentral"
    elif km <= 30:
        loc = f"a unos {km} km del centro de Santiago, en la periferia de la ciudad"
    else:
        loc = (f"a unos {km} km del centro de Santiago, en el extremo de la Región "
               f"Metropolitana")
    return (f"{name} es una {tipo_desc}, {loc}. Pertenece a la provincia de {province}. "
            f"{c['resumen']}")


def _build_faqs(c, near):
    """7 FAQs: 3 comuna-specific (km, provincia, comunas cercanas) + 4 comunes
    con respuestas adaptadas al tipo de comuna."""
    name = c['name']
    province = c['province']
    km = c['km']
    tipo = c.get('tipo', 'mixto')
    near_names = [x['name'] for x in near]

    # --- 3 preguntas únicas por comuna ---
    # Q1: distancia desde el centro (varía por km)
    if km == 0:
        q1a = (f"{name} coincide con el centro de Santiago, así que la mayoría de los talleres "
               f"están a pocos minutos a pie desde estaciones como Plaza de Armas o Universidad "
               f"de Chile (líneas 3 y 5 del Metro). Considera que el aparcamiento en el casco "
               f"histórico es escaso y muchas calles son peatonales o con restricción vehicular.")
    elif km <= 10:
        q1a = (f"{name} está a unos {km} km del centro de Santiago. En auto, calcula entre 15 y "
               f"30 minutos según el horario; en transporte público (Metro combinado con buses) "
               f"suele tomar entre 25 y 45 minutos. Evita las horas punta (07:30-09:30 y "
               f"17:30-19:30) si vas a un taller.")
    elif km <= 30:
        q1a = (f"Son aproximadamente {km} km desde el centro de Santiago. En auto son entre 35 y "
               f"60 minutos según el tráfico; en transporte público puede tomar más de una hora "
               f"si la comuna no tiene conexión directa al Metro. Planifica la visita al taller "
               f"con margen.")
    else:
        q1a = (f"{name} está a unos {km} km del centro de Santiago, en la periferia de la Región "
               f"Metropolitana. El viaje en auto puede superar la hora fuera de hora punta y más "
               f"aún en taco. Si vas a dejar el vehículo en un taller, coordina horario y "
               f"considera alternativas como grúa o servicio de traslado.")
    q1 = (f"¿Cuánto se demora llegar desde el centro de Santiago a {name}?", q1a)

    # Q2: provincia (comunas en la misma provincia)
    same_prov = [x['name'] for x in COMUNAS
                 if x['province'] == province and x['slug'] != c['slug']]
    if same_prov:
        if len(same_prov) <= 3:
            others = ", ".join(same_prov)
            tail = ""
        else:
            others = ", ".join(same_prov[:3])
            restantes = len(same_prov) - 3
            if restantes == 1:
                tail = " y otra 1 comuna más"
            else:
                tail = f" y otras {restantes} comunas más"
        q2a = (f"Sí, {name} pertenece a la provincia de {province}, junto con {others}{tail}. "
               f"Comparten circuitos comerciales y de servicios con la zona.")
    else:
        q2a = (f"Sí, {name} es la única comuna del directorio en la provincia de {province}, lo "
               f"que la convierte en un punto de referencia para los conductores de la zona.")
    q2 = (f"¿{name} pertenece a la provincia de {province}?", q2a)

    # Q3: comunas vecinas con talleres
    near_pairs = [f"{x['name']} (~{haversine(c, x)} km)" for x in near[:3]]
    q3a = (f"Las comunas más cercanas a {name} en el directorio son {', '.join(near_pairs)}. "
           f"Si no encuentras el servicio que necesitas en {name}, revisa estas alternativas y "
           f"compara fichas antes de viajar.")
    q3 = (f"¿Qué comunas vecinas a {name} tienen talleres?", q3a)

    # --- 4 preguntas comunes con respuestas comuna-specific ---
    cq1a = (f"En esta página aparecen los talleres registrados en {name}. Si todavía no hay "
            f"ninguno, puedes revisar las comunas cercanas ({', '.join(near_names[:2])}) o usar "
            f"el buscador para filtrar por servicio y marca.")
    cq1 = (f"¿Cómo encuentro un taller mecánico en {name}?", cq1a)

    if tipo == "urbano":
        cq2a = (f"Varios talleres que cubren {name} ofrecen mecánico a domicilio, útil si "
                f"trabajas en el sector y no tienes dónde dejar el auto. Revisa el campo 'a "
                f"domicilio' en la ficha del negocio antes de agendar.")
    elif tipo == "residencial":
        cq2a = (f"En {name}, los talleres suelen recibir el vehículo en su local, pero algunos "
                f"ofrecen atención a domicilio para servicios básicos como cambio de aceite, "
                f"scanner y revisión de batería. Para frenos o reparaciones mayores, normalmente "
                f"hay que llevar el auto al taller.")
    elif tipo == "periferico":
        cq2a = (f"Por la distancia desde el centro y la dispersión de {name}, muchos servicios "
                f"aquí funcionan con grúa o asistencia en ruta en lugar de mecánico a domicilio "
                f"tradicional. Confirma costos de traslado antes de aceptar el servicio.")
    elif tipo == "industrial":
        cq2a = (f"En {name}, donde abundan flotas y vehículos comerciales, los servicios a "
                f"domicilio suelen estar orientados a camionetas y vehículos de empresa. Algunos "
                f"talleres ofrecen mantención programada en sitio para flotas.")
    else:
        cq2a = ("Depende de cada taller. Algunos ofrecen atención a domicilio y otros solo reciben "
                "el vehículo en su local. Revisa la ficha del negocio o consulta directamente antes "
                "de trasladarte.")
    cq2 = (f"¿Los talleres de {name} atienden a domicilio?", cq2a)

    cq3a = (f"Sí. El registro es gratuito. Crea tu cuenta en la sección de acceso, completa la "
            f"ficha con tus servicios, comuna ({name}, provincia de {province}) y datos de "
            f"contacto, y el taller aparecerá cuando sea aprobado.")
    cq3 = (f"¿Puedo registrar mi taller de {name} en el directorio?", cq3a)

    if tipo == "urbano":
        cq4a = (f"En {name} los servicios más solicitados son mecánico a domicilio, scanner y "
                f"diagnóstico, electromecánica y mantención preventiva para autos de uso diario. "
                f"También hay talleres especializados en aire acondicionado e inyección "
                f"electrónica para modelos modernos.")
    elif tipo == "residencial":
        cq4a = (f"En comunas residenciales como {name}, los servicios más pedidos son cambio de "
                f"aceite, frenos, mantención preventiva y revisión de batería. Muchos talleres "
                f"también atienden aire acondicionado y electromecánica básica.")
    elif tipo == "periferico":
        cq4a = (f"En {name} abundan las solicitudes de grúas, asistencia en ruta y preparación "
                f"para revisión técnica. También hay demanda de mecánica diésel para camionetas y "
                f"vehículos comerciales que circulan por las rutas de la zona.")
    elif tipo == "industrial":
        cq4a = (f"En {name}, donde hay alta concentración de flotas y vehículos comerciales, los "
                f"servicios más solicitados son mecánica diésel, mantención de flotas, frenos "
                f"pesados y electromecánica para uso intensivo.")
    else:
        cq4a = ("Mecánica general, electromecánica, frenos, scanner y diagnóstico, aire "
                "acondicionado y mantención preventiva. La oferta depende de los talleres "
                "registrados en la comuna.")
    cq4 = ("¿Qué servicios se pueden encontrar en el directorio?", cq4a)

    return [q1, q2, q3, cq1, cq2, cq3, cq4]


def comuna_page(c):
    near = cercanas(c, 6)
    near_chips = "".join(
        f'<a class="chip" href="/comunas/{x["slug"]}"><i class="fas fa-location-dot"></i> {e(x["name"])} · ~{haversine(c, x)} km</a>'
        for x in near)
    veh_cards = "".join(veh_card(VEH_BY_SLUG[s]) for s in POPULARES)
    # Contenido propio de cada comuna (calculado con distancias y rumbos reales entre comunas)
    sd = seed(c["slug"])
    vecinas = cercanas(c, 4)
    vec_txt = ", ".join(f"{x['name']} (~{haversine(c, x)} km al {rumbo(c, x)})" for x in vecinas)
    if c["km"] <= 6:
        perfil = f"Está en la zona central de la ciudad, así que la oferta de talleres y repuestos es amplia y los traslados cortos; el desafío suele ser el tráfico y el estacionamiento. En {c['name']} conviene pedir hora con anticipación y confirmar dónde dejar el vehículo."
    elif c["km"] <= 14:
        perfil = f"Forma parte del anillo urbano consolidado de Santiago, con tráfico denso en horas punta y buena conectividad con el centro (~{c['km']} km). Es habitual combinar el taller de {c['name']} con los de las comunas vecinas según horario y disponibilidad."
    elif c["km"] <= 28:
        perfil = f"Está a unos {c['km']} km del centro, en la periferia urbana, donde conviene calcular el tiempo de viaje y evitar las horas punta. Si no hay talleres en {c['name']} que trabajen tu servicio, la comuna vecina más próxima es {vecinas[0]['name']}."
    else:
        perfil = f"Está a unos {c['km']} km del centro, ya en el borde de la Región Metropolitana, por lo que muchos conductores combinan trabajo, traslado y retorno. Antes de salir conviene confirmar horarios y, si la falla impide conducir, preguntar por servicio a domicilio o grúa."
    acceso = f"""<p><strong>Dónde queda {e(c['name'])}:</strong> {e(c['name'])} pertenece a la provincia de {e(c['province'])}, a ~{c['km']} km del centro de Santiago. Las comunas más próximas son {e(vec_txt)}.</p>
      <p>{e(perfil)}</p>"""
    serv_order = sorted(SERVICIOS, key=lambda x: (seed(x[0]) + sd) % 11)
    serv_cards = "".join(
        f'<a class="category-card" href="/search?q={e(q)}"><div class="category-card-icon"><i class="fas {icon}"></i></div>'
        f'<div class="category-card-name">{e(name)}</div></a>' for name, icon, desc, q in SERVICIOS)
    nuevos_cards = "".join(
        f'<a class="category-card" href="/servicios/{SERV_BY_SLUG[s]["slug"]}"><div class="category-card-icon"><i class="fas {SERV_BY_SLUG[s]["icon"]}"></i></div>'
        f'<div class="category-card-name">{e(SERV_BY_SLUG[s]["nombre"])}</div></a>' for s in SERVICIOS_NUEVOS_COMUNAS if s in SERV_BY_SLUG)
    veh_cards = "".join(veh_card(VEH_BY_SLUG[s]) for s in POPULARES)

    tipo = c.get('tipo', 'mixto')
    pop_slugs = [s for s in c.get('vehiculos_populares', []) if s in VEH_BY_SLUG] or POPULARES[:4]
    pop_veh_html = veh_grid([VEH_BY_SLUG[s] for s in pop_slugs])

    top_serv = SERVICIOS_POR_TIPO.get(tipo, SERVICIOS_POR_TIPO['mixto'])
    top_serv_html = "".join(
        f'<a class="category-card" href="/search?q={e(q)}"><div class="category-card-icon"><i class="fas {icon}"></i></div>'
        f'<div class="category-card-name">{e(name)}</div></a>' for name, icon, desc, q in top_serv)
    top_serv_intro = _intro_servicios(tipo, c['name'])
    pop_veh_intro = _intro_vehiculos(c, tipo)

    consejos = c.get('consejos', [])
    consejos_html = "".join(
        f'<li><i class="fas fa-circle-check" style="color:var(--green);margin-right:8px"></i><span>{e(t)}</span></li>'
        for t in consejos)

    intro_p = _intro_paragraph(c, tipo)
    faqs = _build_faqs(c, near)
    rel_html = related_posts_html(f"Guías útiles para conductores de {e(c['name'])}", related_posts(["frenos", "mantencion", "motor", "invierno", "revision tecnica"], 3, sd))
    faq_html = "".join(
        f'<details class="faq-item"><summary>{e(q)}</summary><div class="faq-body">{e(a)}</div></details>'
        for q, a in faqs)
    faq_schema = {"@context": "https://schema.org", "@type": "FAQPage",
                  "mainEntity": [{"@type": "Question", "name": q,
                                  "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faqs]}
    body = f"""
<section class="page-hero">
  <div class="container">
    {crumbs([('Inicio', '/'), ('Comunas', '/comunas/'), (c['name'], '')])}
    <span class="kicker"><i class="fas fa-map-marker-alt"></i> Comuna de {e(c['province'])} · Región Metropolitana</span>
    <h1>Talleres mecánicos y electromecánicos en {e(c['name'])}</h1>
    <p class="lead">{e(c['resumen'])} Consulta los talleres registrados, sus servicios y datos de contacto.</p>
    <div class="chips">
      <span class="chip"><i class="fas fa-route"></i> ~{c['km']} km del centro de Santiago</span>
      <span class="chip"><i class="fas fa-map"></i> {e(c['province'])}</span>
      <span class="chip"><i class="fas fa-tag"></i> Perfil: {e(tipo)}</span>
      <span class="chip" data-comuna-count>Talleres registrados en el directorio</span>
    </div>
    <div class="page-actions">
      <a class="btn-primary" href="#talleres"><i class="fas fa-store"></i> Ver talleres</a>
      <a class="btn-outline" href="/login"><i class="fas fa-plus"></i> Registrar mi taller</a>
    </div>
  </div>
</section>

<section class="page-section" id="talleres">
  <div class="container">
    <h2><i class="fas fa-store"></i> Talleres en {e(c['name'])}</h2>
    <p class="section-sub">Negocios aprobados en el directorio para esta comuna. Cada ficha muestra servicios, ubicación y formas de contacto.</p>
    <div class="grid grid-cards" data-comuna-negocios data-comuna="{e(c['name'])}">
      <div class="loading">Cargando talleres de {e(c['name'])}...</div>
    </div>
  </div>
</section>

{recomendados(f"Talleres recomendados para {e(c['name'])}", "Atienden a domicilio en toda la Región Metropolitana. Desliza para ver todos y toca una ficha para contactar.")}

<section class="page-section alt">
  <div class="container">
    <div class="prose">
      <h2>Cómo buscar un taller en {e(c['name'])}</h2>
      <p>{e(intro_p)}</p>
      <p>{e(c['detalle'])} Por eso, antes de trasladar el vehículo conviene confirmar la dirección, el horario y si el taller trabaja el sistema o la marca que necesitas.</p>
      {acceso}
      <p>En este directorio puedes comparar talleres de {e(c['name'])} por tipo de servicio, revisar su ficha y contactarlos directamente. La información de cada negocio es responsabilidad del taller; si detectas un dato desactualizado, avísanos para corregirlo.</p>
      <p>Si tienes un taller en {e(c['name'])} y aún no aparece, puedes <a href="/login">registrarlo gratis</a> y completar sus servicios y datos de contacto.</p>
    </div>
  </div>
</section>

<section class="page-section">
  <div class="container">
    <div class="prose">
      <h2><i class="fas fa-lightbulb"></i> Consejos para conductores en {e(c['name'])}</h2>
      <p class="section-sub">Recomendaciones prácticas basadas en las calles y rincones de la comuna, para que tu visita al taller sea más rápida y sin contratiempos.</p>
      <ul>{consejos_html}</ul>
    </div>
  </div>
</section>

<section class="page-section alt">
  <div class="container">
    <h2><i class="fas fa-fire"></i> Servicios más solicitados en {e(c['name'])}</h2>
    <p class="section-sub">{e(top_serv_intro)}</p>
    <div class="grid grid-categories">{top_serv_html}</div>
  </div>
</section>

<section class="page-section">
  <div class="container">
    <h2><i class="fas fa-screwdriver-wrench"></i> Servicios que puedes encontrar</h2>
    <p class="section-sub">Elige el tipo de trabajo que necesitas. La disponibilidad varía según los talleres de la comuna.</p>
    <div class="grid grid-categories">{serv_cards}{nuevos_cards}</div>
  </div>
</section>

<section class="page-section alt">
  <div class="container">
    <h2><i class="fas fa-car"></i> Vehículos que atienden los talleres</h2>
    <p class="section-sub">Modelos habituales en Santiago. Abre la ficha del modelo para ver qué revisar y cómo buscar talleres.</p>
    {pop_veh_html}
    <div class="page-actions" style="margin-top:20px">
      <a class="btn-outline" href="/vehiculos/"><i class="fas fa-list"></i> Ver los 32 modelos</a>
      <button class="btn-primary" type="button" data-abrir-vehiculos><i class="fas fa-car"></i> Buscar por vehículo</button>
    </div>
  </div>
</section>

{rel_html}

<section class="page-section">
  <div class="container">
    <h2><i class="fas fa-car-side"></i> Vehículos más comunes en {e(c['name'])}</h2>
    <p class="section-sub">{e(pop_veh_intro)}</p>
    {pop_veh_html}
  </div>
</section>

<section class="page-section alt">
  <div class="container">
    <h2><i class="fas fa-location-dot"></i> Comunas cercanas a {e(c['name'])}</h2>
    <p class="section-sub">Si no encuentras el servicio que buscas, revisa estas comunas. La distancia es aproximada y en línea recta.</p>
    <div class="chips">{near_chips}</div>
  </div>
</section>

<section class="page-section alt" id="mapa">
  <div class="container">
    <h2><i class="fas fa-map"></i> {e(c['name'])} en el mapa de cobertura</h2>
    <p class="section-sub">El punto rojo marca {e(c['name'])}. Los puntos verdes son comunas con talleres registrados; los grises, comunas donde todavía no hay talleres aprobados.</p>
    <div class="map-wrap">
      <div class="map-canvas" data-mapa-comunas data-actual="{c['slug']}"></div>
    </div>
    <div class="map-legend">
      <span><i class="pin on"></i> Con talleres registrados</span>
      <span><i class="pin off"></i> Sin talleres todavía</span>
      <span><i class="pin you"></i> {e(c['name'])}</span>
    </div>
  </div>
</section>

<section class="page-section">
  <div class="container">
    <h2><i class="fas fa-circle-question"></i> Preguntas frecuentes sobre talleres en {e(c['name'])}</h2>
    <div class="faq-list">{faq_html}</div>
  </div>
</section>

{cta_registro(c['name'])}
{modal_vehiculos()}
"""
    title = f"Talleres mecánicos en {c['name']} | Mecánico247"
    desc = (f"Busca talleres mecánicos y electromecánicos en {c['name']}, Santiago. "
            f"Revisa servicios, fichas y contacto de talleres registrados. Comuna de {c['province']}.")
    schema = [
        breadcrumb_schema([("Inicio", "/"), ("Comunas", "/comunas/"), (c["name"], f"/comunas/{c['slug']}")]),
        {"@context": "https://schema.org", "@type": "WebPage",
         "name": title, "url": f"{ORIGIN}/comunas/{c['slug']}",
         "about": {"@type": "Place", "name": c["name"], "address": {"@type": "PostalAddress",
                    "addressLocality": c["name"], "addressRegion": "Región Metropolitana de Santiago", "addressCountry": "CL"},
                    "geo": {"@type": "GeoCoordinates", "latitude": c["lat"], "longitude": c["lon"]},
                    "containedInPlace": AREA_REGION},
         "spatialCoverage": AREA_REGION,
         "isPartOf": {"@type": "WebSite", "url": ORIGIN + "/"}},
        faq_schema,
    ]
    extras = """<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
"""
    scripts = """<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" defer></script>
<script src="/js/comunas-data.js" defer></script>
<script src="/js/mapa-comunas.js" defer></script>
<script src="/js/vehiculos-modal.js" defer></script>
<script src="/js/comuna.js" defer></script>
<script src="/js/servicios.js?v=1" defer></script>"""
    return page(title, desc[:158], f"/comunas/{c['slug']}", body, schema=schema,
                extra_head=extras, scripts=scripts, active="comunas")


# ---------------------------------------------------------------------------
# Generación: vehículos
# ---------------------------------------------------------------------------
def vehiculos_index():
    brands = "".join(
        f'<a class="chip" href="/vehiculos/?marca={e(m)}"><i class="fas fa-car-side"></i> {e(m)}</a>' for m in MARCAS)
    comunas_chips = "".join(
        f'<a class="chip" href="/comunas/{c["slug"]}">{e(c["name"])}</a>'
        for c in COMUNAS if c["slug"] in ("santiago", "la-florida", "maipu", "providencia", "las-condes", "puente-alto", "nunoa", "san-bernardo", "la-cisterna", "estacion-central", "quilicura", "colina"))
    body = f"""
<section class="page-hero">
  <div class="container">
    {crumbs([('Inicio', '/'), ('Vehículos', '')])}
    <span class="kicker"><i class="fas fa-car"></i> Marcas y modelos</span>
    <h1>Vehículos en los que se especializan los talleres de Santiago</h1>
    <p class="lead">Revisa las 15 marcas y 32 modelos que los talleres del directorio declaran atender. Filtra por marca y abre la ficha del modelo para saber qué revisar.</p>
    <div class="page-actions">
      <button class="btn-primary" type="button" data-abrir-vehiculos><i class="fas fa-car"></i> Abrir buscador de vehículos</button>
      <a class="btn-outline" href="/search"><i class="fas fa-search"></i> Buscar talleres</a>
    </div>
  </div>
</section>

<section class="page-section">
  <div class="container">
    <h2><i class="fas fa-filter"></i> Filtrar por marca</h2>
    <p class="section-sub">Selecciona una marca para ver solo sus modelos. También puedes buscar por nombre.</p>
    <div class="blog-filter" data-veh-filter><button class="on" data-marca="">Todas</button>{''.join(f'<button data-marca="{e(m)}">{e(m)}</button>' for m in MARCAS)}</div>
    <div class="veh-search" style="margin-bottom:20px">
      <input class="veh-search-input" type="search" data-veh-search placeholder="Buscar modelo, por ejemplo Yaris o CX-5" aria-label="Buscar modelo">
    </div>
    <div class="veh-grid" data-veh-grid>{''.join(veh_card(v, 'Ver ficha y talleres') for v in VEHICULOS)}</div>
    <div class="empty-state" data-veh-empty style="display:none"><i class="fas fa-car-side"></i><h3>Sin resultados</h3><p>Prueba con otra marca o modelo.</p></div>
  </div>
</section>

<section class="page-section alt">
  <div class="container">
    <h2><i class="fas fa-trademark"></i> Las 15 marcas</h2>
    <p class="section-sub">Cada marca enlaza al listado filtrado. Si tu vehículo no aparece, busca igualmente un taller: muchos trabajan todas las marcas.</p>
    <div class="chips">{brands}</div>
  </div>
</section>

<section class="page-section">
  <div class="container">
    <h2><i class="fas fa-location-dot"></i> Comunas donde puedes buscar talleres</h2>
    <p class="section-sub">El directorio cubre las 52 comunas de la Región Metropolitana. Estas son algunas de las más consultadas.</p>
    <div class="chips">{comunas_chips}</div>
    <div class="page-actions" style="margin-top:18px"><a class="btn-outline" href="/comunas/"><i class="fas fa-map"></i> Ver las 52 comunas</a></div>
  </div>
</section>

<section class="page-section" id="modelos-carrusel">
  <div class="container">
    <h2><i class="fas fa-car-side"></i> <span data-car-titulo>Fichas de modelos</span></h2>
    <p class="section-sub">Desliza para ver los modelos. Toca una ficha para saber qué revisar y cómo buscar talleres.</p>
    <div class="mini-wrap"><div class="mini-scroll veh-carousel" data-veh-carousel tabindex="0" aria-label="Fichas de modelos">{''.join(veh_card(v, 'Ver ficha y talleres') for v in VEHICULOS)}</div></div>
  </div>
</section>

{recomendados('<span data-rec-titulo>Talleres recomendados para tu vehículo</span>', "Empieza por Global Pro y Electromecánico a domicilio. Desliza para ver todos y toca una ficha para contactar.", alt=True)}

{cta_registro()}
{modal_vehiculos()}
"""
    schema = [
        breadcrumb_schema([("Inicio", "/"), ("Vehículos", "/vehiculos/")]),
        {"@context": "https://schema.org", "@type": "CollectionPage", "name": "Vehículos que atienden los talleres",
         "url": ORIGIN + "/vehiculos/"},
        {"@context": "https://schema.org", "@type": "ItemList",
         "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": f"{v['make']} {v['model']}",
                              "url": f"{ORIGIN}/vehiculos/{v['slug']}"} for i, v in enumerate(VEHICULOS)]},
    ]
    scripts = """<script src="/js/vehiculos-index.js" defer></script>
<script src="/js/vehiculos-modal.js" defer></script>
<script src="/js/servicios.js?v=1" defer></script>"""
    return page("Vehículos que atienden los talleres en Santiago | Mecánico247",
                "15 marcas y 32 modelos de vehículos que los talleres de Santiago atienden. Filtra por marca y abre la ficha de cada modelo.",
                "/vehiculos/", body, schema=schema, scripts=scripts, active="vehiculos")


def vehiculo_page(v):
    inf = VEH_INFO["modelos"][v["slug"]]
    seg = VEH_INFO["segmentos"][inf["seg"]]
    nm = f"{v['make']} {v['model']}"
    revisar_li = "".join(f"<li><strong>{e(t)}:</strong> {e(d)}</li>" for t, d in seg["revisar"])
    rel_posts = related_posts([seg["revisar"][0][0], seg["revisar"][2][0], v["make"], "mantencion"], 3, seed(v["slug"]))
    rel_html_v = related_posts_html(f"Guías para cuidar tu {e(nm)}", rel_posts)
    same = [x for x in VEHICULOS if x["make"] == v["make"] and x["slug"] != v["slug"]]
    related = (same + [x for x in VEHICULOS if x["slug"] != v["slug"]])[:4]
    related_html = "".join(veh_card(x) for x in related)
    comunas_chips = "".join(
        f'<a class="chip" href="/comunas/{c["slug"]}">{e(c["name"])}</a>'
        for c in COMUNAS if c["slug"] in ("santiago", "la-florida", "maipu", "providencia", "las-condes", "puente-alto", "nunoa", "san-bernardo", "la-cisterna", "estacion-central"))
    faqs = [
        (f"¿Dónde encontrar talleres para un {v['make']} {v['model']} en Santiago?",
         f"Usa el buscador del directorio y filtra por servicio o comuna. También puedes revisar las páginas de comuna para ver los talleres registrados cerca de ti."),
        (f"¿Qué conviene revisar en un {v['make']} {v['model']}?",
         f"Por ser un {seg['nombre']}, lo más habitual es revisar: " + "; ".join(t.lower() for t, d in seg["revisar"][:4]) + ". Confirma intervalos y especificaciones en el manual de tu versión."),
        (f"¿Qué uso suele tener un {v['make']} {v['model']} en Santiago?",
         f"{inf['nota']} Suele enfrentar {seg['uso']}, y de eso depende cada cuánto conviene visitar el taller."),
        ("¿Los talleres del directorio trabajan todas las marcas?",
         "No todos. Cada ficha indica los servicios y especialidades del taller. Si tu modelo no aparece, consulta directamente antes de agendar."),
        ("¿Puedo cotizar por el directorio?",
         "Mecánico247 no intermedia cotizaciones: muestra la ficha del taller y sus datos de contacto para que puedas consultar directamente. Cada negocio define sus precios y disponibilidad."),
    ]
    faq_html = "".join(
        f'<details class="faq-item"><summary>{e(q)}</summary><div class="faq-body">{e(a)}</div></details>'
        for q, a in faqs)
    faq_schema = {"@context": "https://schema.org", "@type": "FAQPage",
                  "mainEntity": [{"@type": "Question", "name": q,
                                  "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faqs]}
    body = f"""
<section class="page-hero">
  <div class="container">
    {crumbs([('Inicio', '/'), ('Vehículos', '/vehiculos/'), (f"{v['make']} {v['model']}", '')])}
    <span class="kicker"><i class="fas fa-car-side"></i> {e(v['make'])}</span>
    <h1>Talleres para {e(v['make'])} {e(v['model'])} en Santiago</h1>
    <p class="lead">Busca talleres que trabajen la mantención, los frenos, el embrague, la electrónica y el aire acondicionado de tu {e(v['make'])} {e(v['model'])}. Revisa las fichas y contacta directamente.</p>
    <div class="page-actions">
      <a class="btn-primary" href="/search?q={e(v['make'] + ' ' + v['model'])}"><i class="fas fa-search"></i> Buscar talleres</a>
      <button class="btn-outline" type="button" data-abrir-vehiculos><i class="fas fa-car"></i> Otros modelos</button>
    </div>
  </div>
</section>

<section class="page-section">
  <div class="container">
    <div class="veh-detail">
      <div class="veh-photo-big"><img src="{v['img']}" alt="{e(v['make'])} {e(v['model'])}" width="{v['w']}" height="{v['h']}"></div>
      <div class="prose">
        <h2>{e(v['make'])} {e(v['model'])}: qué revisar</h2>
        <p>{e(inf['nota'])} Como {e(seg['nombre'])}, enfrenta con frecuencia {e(seg['uso'])}. Estos son los puntos que más conviene vigilar:</p>
        <ul>{revisar_li}</ul>
        <p>Antes de agendar, confirma con el taller si trabaja tu modelo y si tiene disponibilidad. Para una revisión general, puedes <a href="/search?q={e(v['make'])}">buscar talleres que atiendan {e(v['make'])}</a> o revisar las <a href="/comunas/">comunas de la Región Metropolitana</a>.</p>
      </div>
    </div>
  </div>
</section>

{rel_html_v}

{recomendados(f"Talleres recomendados para tu {e(v['make'])} {e(v['model'])}", "Empieza por Global Pro y Electromecánico a domicilio. Desliza para ver todos y toca una ficha para contactar.")}

<section class="page-section alt">
  <div class="container">
    <h2><i class="fas fa-location-dot"></i> Comunas para buscar talleres</h2>
    <p class="section-sub">Empieza por tu comuna o por una cercana. Cada página muestra los talleres registrados y las comunas vecinas.</p>
    <div class="chips">{comunas_chips}</div>
    <div class="page-actions" style="margin-top:18px"><a class="btn-outline" href="/comunas/"><i class="fas fa-map"></i> Ver todas las comunas</a></div>
  </div>
</section>

<section class="page-section">
  <div class="container">
    <h2><i class="fas fa-car"></i> Otros modelos {e(v['make'])} y similares</h2>
    <div class="veh-grid">{related_html}</div>
  </div>
</section>

<section class="page-section alt">
  <div class="container">
    <h2><i class="fas fa-circle-question"></i> Preguntas frecuentes</h2>
    <div class="faq-list">{faq_html}</div>
  </div>
</section>

{cta_registro()}
{modal_vehiculos()}
"""
    title = f"Talleres para {v['make']} {v['model']} en Santiago | Mecánico247"
    desc = (f"Busca talleres para tu {v['make']} {v['model']} en Santiago: mantención, frenos, "
            f"embrague, scanner y aire acondicionado. Revisa fichas y contacta directamente.")
    schema = [
        breadcrumb_schema([("Inicio", "/"), ("Vehículos", "/vehiculos/"),
                           (f"{v['make']} {v['model']}", f"/vehiculos/{v['slug']}")]),
        {"@context": "https://schema.org", "@type": "WebPage",
         "name": title, "url": f"{ORIGIN}/vehiculos/{v['slug']}",
         "about": {"@type": "Product", "name": f"{v['make']} {v['model']}", "category": "Vehículo"},
         "isPartOf": {"@type": "WebSite", "url": ORIGIN + "/"}},
        faq_schema,
    ]
    scripts = """<script src="/js/vehiculos-modal.js" defer></script>
<script src="/js/servicios.js?v=1" defer></script>"""
    return page(title, desc[:158], f"/vehiculos/{v['slug']}", body, schema=schema,
                scripts=scripts, active="vehiculos")


# ---------------------------------------------------------------------------
# Generación: blog
# ---------------------------------------------------------------------------
def blog_index(posts):
    cats = []
    for p in posts:
        if p["category"] not in cats:
            cats.append(p["category"])
    filters = '<button class="on" data-filter="">Todos</button>' + "".join(
        f'<button data-filter="{e(c)}">{e(c)}</button>' for c in cats)
    cards = "".join(article_card(p) for p in posts)
    body = f"""
<section class="page-hero">
  <div class="container">
    {crumbs([('Inicio', '/'), ('Blog', '')])}
    <span class="kicker"><i class="fas fa-book-open"></i> Blog automotriz</span>
    <h1>Guías para conductores: mantención, frenos, motor y seguridad</h1>
    <p class="lead">Artículos prácticos para entender tu vehículo, prevenir fallas y saber cuándo buscar un taller en Santiago. Sin tecnicismos innecesarios.</p>
  </div>
</section>
<section class="page-section">
  <div class="container">
    <div class="blog-filter" data-blog-filter>{filters}</div>
    <div style="margin-bottom:24px">
      <input class="veh-search-input" type="search" data-blog-search placeholder="Buscar en el blog: frenos, aceite, invierno..." aria-label="Buscar en el blog" style="max-width:420px">
    </div>
    <div class="articles-grid">{cards}</div>
    <div class="empty-state" data-blog-empty style="display:none"><i class="fas fa-magnifying-glass"></i><h3>Sin artículos</h3><p>Prueba con otra palabra o categoría.</p></div>
  </div>
</section>
{cta_registro()}
"""
    schema = [
        breadcrumb_schema([("Inicio", "/"), ("Blog", "/blog/")]),
        {"@context": "https://schema.org", "@type": "Blog", "name": "Blog Mecánico247",
         "url": ORIGIN + "/blog/", "inLanguage": "es-CL",
         "blogPost": [{"@type": "BlogPosting", "headline": p["title"],
                       "url": f"{ORIGIN}/blog/{p['slug']}", "datePublished": p["date"]} for p in indexables()[:20]]},
    ]
    scripts = """<script src="/js/blog.js" defer></script>"""
    return page("Blog automotriz: guías para conductores en Santiago | Mecánico247",
                "Artículos sobre mantención, frenos, motor, transmisión, revisión técnica y seguridad para conductores en Santiago de Chile.",
                "/blog/", body, schema=schema, scripts=scripts, active="blog")


def blog_post(p, posts):
    body2, toc = make_toc(p["body"])
    toc_html = "".join(f'<a href="#{sid}">{e(text)}</a>' for sid, text in toc)
    pool = [x for x in posts if x.get("index", "yes") != "no"]
    same = [x for x in pool if x["slug"] != p["slug"] and x["category"] == p["category"]][:2]
    fill = [x for x in pool if x["slug"] != p["slug"] and x not in same][:3 - len(same)]
    related = (same + fill)[:3]
    related_html = "".join(article_card(x) for x in related)
    body = f"""
<section class="page-hero article-head">
  <div class="container">
    {crumbs([('Inicio', '/'), ('Blog', '/blog/'), (p['title'], '')])}
    <span class="kicker"><i class="fas fa-book-open"></i> {e(p['category'])}</span>
    <h1>{e(p['title'])}</h1>
    <p class="lead">{e(p['excerpt'])}</p>
    <div class="chips">
      <span class="chip"><i class="fas fa-calendar"></i> {fecha(p['date'])}</span>
      <span class="chip"><i class="fas fa-clock"></i> {e(p['reading'])} min de lectura</span>
      <span class="chip"><i class="fas fa-folder"></i> {e(p['category'])}</span>
    </div>
  </div>
</section>
<section class="page-section">
  <div class="container">
    <div class="article-wrap">
      <article class="prose" data-article-body>{body2}
        <div class="article-foot">
          <div class="tags"><span>{e(p['category'])}</span><span>Talleres en Santiago</span><span>Mecánico247</span></div>
          <div class="cta-box" style="margin:0">
            <div><h3>¿Necesitas revisar tu vehículo?</h3><p>Busca un taller mecánico o electromecánico en tu comuna y revisa su ficha antes de contactar.</p></div>
            <a class="btn-primary" href="/search"><i class="fas fa-search"></i> Buscar talleres</a>
          </div>
        </div>
      </article>
      <aside class="article-aside">
        <div class="aside-box">
          <h3><i class="fas fa-list"></i> En este artículo</h3>
          <div class="article-toc">{toc_html or '<a href="#">Contenido</a>'}</div>
        </div>
        <div class="aside-box">
          <h3><i class="fas fa-wrench"></i> Directorio</h3>
          <ul>
            <li><a href="/search">Buscar talleres en Santiago</a></li>
            <li><a href="/comunas/">Talleres por comuna</a></li>
            <li><a href="/vehiculos/">Vehículos y modelos</a></li>
            <li><a href="/login">Registrar mi taller</a></li>
          </ul>
        </div>
        <div class="aside-box">
          <h3><i class="fas fa-tags"></i> Más artículos</h3>
          <ul>{''.join(f'<li><a href="/blog/{x["slug"]}">{e(x["title"])}</a></li>' for x in related)}</ul>
        </div>
      </aside>
    </div>
  </div>
</section>
<section class="page-section alt">
  <div class="container">
    <h2><i class="fas fa-book-open"></i> Artículos relacionados</h2>
    <div class="articles-grid">{related_html}</div>
  </div>
</section>
"""
    schema = [
        breadcrumb_schema([("Inicio", "/"), ("Blog", "/blog/"), (p["title"], f"/blog/{p['slug']}")]),
        {"@context": "https://schema.org", "@type": "BlogPosting",
         "headline": p["title"], "description": p["description"],
         "url": f"{ORIGIN}/blog/{p['slug']}", "datePublished": p["date"], "dateModified": p["date"],
         "inLanguage": "es-CL", "articleSection": p["category"],
         "author": {"@type": "Organization", "name": "Mecánico247 En Santiago", "url": ORIGIN + "/"},
         "publisher": {"@type": "Organization", "name": "Mecánico247 En Santiago",
                       "logo": {"@type": "ImageObject", "url": ORIGIN + "/images/og-image.jpg"}},
         "mainEntityOfPage": {"@type": "WebPage", "@id": f"{ORIGIN}/blog/{p['slug']}"}},
    ]
    extras = f'<meta property="article:published_time" content="{p["date"]}">\n'
    robots = "noindex, follow" if p.get("index", "yes") == "no" else "index, follow, max-image-preview:large, max-snippet:-1"
    return page(p["title"] + " | Mecánico247", p["description"], f"/blog/{p['slug']}", body,
                og_type="article", schema=schema, extra_head=extras, active="blog", robots=robots)


# ---------------------------------------------------------------------------
# Bloques de la home
# ---------------------------------------------------------------------------
def home_vehiculos():
    return f"""
<section class="section" id="vehiculos">
  <div class="container">
    <div class="section-header">
      <div>
        <h2><i class="fas fa-car"></i> Vehículos en los que se especializan</h2>
        <p>15 marcas y 32 modelos que los talleres del directorio atienden en Santiago</p>
      </div>
      <a href="/vehiculos/" class="link-more">Ver todos los vehículos <i class="fas fa-arrow-right"></i></a>
    </div>
    <div class="chips" style="margin-bottom:22px">
      {''.join(f'<a class="chip" href="/vehiculos/?marca={e(m)}"><i class="fas fa-car-side"></i> {e(m)}</a>' for m in MARCAS)}
    </div>
    {veh_grid([VEH_BY_SLUG[s] for s in POPULARES])}
    <div class="page-actions" style="margin-top:22px">
      <button class="btn-primary" type="button" data-abrir-vehiculos><i class="fas fa-car"></i> Abrir buscador de vehículos</button>
      <a class="btn-outline" href="/vehiculos/"><i class="fas fa-list"></i> Ver los 32 modelos</a>
    </div>
  </div>
</section>"""


def home_comunas():
    links = "".join(f'<a href="/comunas/{c["slug"]}">{e(c["name"])}</a>' for c in COMUNAS)
    return f"""
<section class="section section-alt" id="comunas">
  <div class="container">
    <div class="section-header">
      <div>
        <h2><i class="fas fa-map"></i> Talleres en las 52 comunas de Santiago</h2>
        <p>Busca por comuna y revisa los talleres registrados, sus servicios y contactos</p>
      </div>
      <a href="/comunas/" class="link-more">Ver todas las comunas <i class="fas fa-arrow-right"></i></a>
    </div>
    <div class="home-map-grid">
      <div>
        <div class="map-wrap">
          <div class="map-canvas" data-mapa-comunas></div>
        </div>
        <div class="map-legend">
          <span><i class="pin on"></i> Con talleres registrados</span>
          <span><i class="pin off"></i> Sin talleres todavía</span>
          <span><i class="pin you"></i> Comuna seleccionada</span>
        </div>
      </div>
      <div>
        <h3 style="font-size:1rem;margin-bottom:10px;color:var(--gray-900)"><i class="fas fa-location-dot"></i> Comunas de la Región Metropolitana</h3>
        <div class="comuna-links">{links}</div>
      </div>
    </div>
  </div>
</section>"""


def home_blog(posts):
    latest = posts[:3]
    return f"""
<section class="section" id="blog">
  <div class="container">
    <div class="section-header">
      <div>
        <h2><i class="fas fa-book-open"></i> Guías para cuidar tu vehículo</h2>
        <p>Consejos de mantención, frenos, motor y seguridad para conductores en Santiago</p>
      </div>
      <a href="/blog/" class="link-more">Ver todo el blog <i class="fas fa-arrow-right"></i></a>
    </div>
    <div class="articles-grid">{''.join(article_card(p) for p in latest)}</div>
  </div>
</section>"""



# ---------------------------------------------------------------------------
# Servicios: índice + una landing por servicio (data/servicios.json)
# ---------------------------------------------------------------------------
SERV = json.load(open(os.path.join(ROOT, "data/servicios.json"), encoding="utf-8"))
NEGOCIOS = SERV["negocios"]                      # slug -> nombre visible
GRUPOS = {g["slug"]: g for g in SERV["grupos"]}
SERVICIOS_LIST = SERV["servicios"]
SERV_BY_SLUG = {x["slug"]: x for x in SERVICIOS_LIST}
# Servicios mecánicos agregados al catálogo (data/servicios.json) que también
# se muestran como tarjetas en cada landing de comuna.
SERVICIOS_NUEVOS_COMUNAS = [
    "bateria",
    "cambio-de-aceite-domicilio",
    "filtros-de-aire-acondicionado",
    "diagnostico-de-automoviles",
    "electricidad",
    "frenos",
    "reparacion-de-direccion-y-suspension",
    "aire-acondicionado-reparacion",
    "autos-automaticos",
    "mecanica-diesel-domicilio",
    "mecanico-de-autos",
    "sistemas-de-transmision",
    "servicios-de-aire-acondicionado",
    "servicio-y-reparacion-de-frenos",
    "trabajos-de-electricidad",
    "scanner-y-diagnostico-electronico",
    "reparacion-de-alternadores-y-motores-de-arranque",
    "deteccion-de-fugas-de-corriente-y-cortocircuitos",
    "mantencion-del-sistema-de-inyeccion-electronica",
    "reparacion-de-alzavidrios-y-cierre-centralizado",
    "diagnostico-y-reparacion-de-luces-automotrices",
    "diagnostico-de-sensores-abs-y-esp",
    "revision-de-electroventiladores-y-sistema-termico",
    "instalacion-de-camaras-de-retroceso-y-accesorios",
    "diagnostico-con-escaner-automotriz-computarizado",
]


def clip(text, n):
    text = re.sub(r"\s+", " ", text).strip()
    if len(text) <= n:
        return text
    return text[: n - 1].rsplit(" ", 1)[0].rstrip(",.;:") + "…"


def nombres_negocios(sv):
    return [NEGOCIOS[s] for s in sv["negocios"] if s in NEGOCIOS]


TALLERES_REC = ["mecanico-a-domicilio-247", "electro-mecanico-a-domicilio", "laminas-de-seguridad", "llanocar-cl-mecanico-a-domicilio", "dr-mecanico-automotriz", "gruas-en-santiago"]
AUTOLAVADOS_REC = ["car-wash-hn-autolavado-en-santiago"]


def mini_static(slugs, label):
    out = []
    for slug in slugs:
        if slug in NEGOCIOS:
            out.append(f"""<article class="mini-card"><div class="mini-body"><span class="mini-cat">{e(label)}</span><a class="mini-title" href="/{slug}">{e(NEGOCIOS[slug])}</a><div class="mini-actions"><a class="btn-secondary mini-btn" href="/{slug}"><i class="fas fa-eye"></i> Ver ficha</a></div></div></article>""")
    return "".join(out)


def recomendados(titulo_taller, sub_taller, alt=False):
    """Bloque 'Talleres recomendados' (carrusel) + desplegable de autolavados. Lo hidrata js/servicios.js."""
    cls = "page-section alt" if alt else "page-section"
    return f"""
<section class="{cls}" id="recomendados">
  <div class="container">
    <h2><i class="fas fa-store"></i> {titulo_taller}</h2>
    <p class="section-sub">{sub_taller}</p>
    <div class="mini-scroll" data-negocios="{','.join(TALLERES_REC)}" tabindex="0" aria-label="Talleres recomendados">{mini_static(TALLERES_REC, 'Taller mecánico')}</div>
    <details class="rec-details">
      <summary><i class="fas fa-soap"></i> Autolavados y estética automotriz <i class="fas fa-chevron-down rec-chev"></i></summary>
      <div class="mini-scroll" data-negocios="{','.join(AUTOLAVADOS_REC)}" tabindex="0" aria-label="Autolavados">{mini_static(AUTOLAVADOS_REC, 'Autolavado')}</div>
    </details>
  </div>
</section>
"""


def srv_card(sv):
    n = len(sv["negocios"])
    return f"""<a class="srv-card" href="/servicios/{sv['slug']}" data-grupo="{sv['grupo']}">
  <span class="srv-icon"><i class="fas {sv['icon']}"></i></span>
  <span class="srv-name">{e(sv['nombre'])}</span>
  <span class="srv-count">{n} negocio{'s' if n != 1 else ''}</span>
</a>"""


def mini_cards_static(sv):
    """Fallback sin JS: la versión dinámica (js/servicios.js) la reemplaza con logos y WhatsApp."""
    out = []
    for slug in sv["negocios"]:
        if slug in NEGOCIOS:
            out.append(f"""<article class="mini-card"><div class="mini-body"><span class="mini-cat">{e(GRUPOS[sv['grupo']]['nombre'])}</span><a class="mini-title" href="/{slug}">{e(NEGOCIOS[slug])}</a><div class="mini-actions"><a class="btn-secondary mini-btn" href="/{slug}"><i class="fas fa-eye"></i> Ver ficha</a></div></div></article>""")
    return "".join(out)


def servicios_index():
    chips = "".join(f'<button data-grupo="{g["slug"]}">{e(g["nombre"])}</button>' for g in SERV["grupos"])
    secciones = ""
    for g in SERV["grupos"]:
        items = [x for x in SERVICIOS_LIST if x["grupo"] == g["slug"]]
        secciones += f"""
    <div class="srv-group" data-srv-group="{g['slug']}">
      <h2><i class="fas {g['icon']}"></i> {e(g['nombre'])}</h2>
      <p class="section-sub">{e(g['descripcion'])}</p>
      <div class="srv-grid">{''.join(srv_card(x) for x in items)}</div>
    </div>"""
    body = f"""
<section class="page-hero">
  <div class="container">
    {crumbs([('Inicio', '/'), ('Servicios', '')])}
    <span class="kicker"><i class="fas fa-screwdriver-wrench"></i> Servicios de mecánica a domicilio que ofrecemos en la Región Metropolitana y sus comunas</span>
    <h1>Servicios mecánicos, electromecánicos y de autolavado en Santiago</h1>
    <p class="lead">{len(SERVICIOS_LIST)} servicios que ofrecen los negocios del directorio. Cada uno tiene su propia página con qué es, cuándo lo necesitas y los negocios que lo realizan.</p>
    <div class="page-actions">
      <a class="btn-primary" href="/search"><i class="fas fa-search"></i> Buscar talleres</a>
      <a class="btn-outline" href="/comunas/"><i class="fas fa-map"></i> Ver por comuna</a>
    </div>
  </div>
</section>

<section class="page-section">
  <div class="container">
    <div class="blog-filter" data-srv-filter><button class="on" data-grupo="">Todos</button>{chips}</div>
    <div class="veh-search" style="margin-bottom:24px">
      <input class="veh-search-input" type="search" data-srv-search placeholder="Buscar servicio, por ejemplo frenos o grúa" aria-label="Buscar servicio">
    </div>
    {secciones}
    <div class="empty-state" data-srv-empty style="display:none"><i class="fas fa-magnifying-glass"></i><h3>Sin resultados</h3><p>Prueba con otra palabra o elige otra categoría.</p></div>
  </div>
</section>

{cta_registro()}
"""
    schema = [
        breadcrumb_schema([("Inicio", "/"), ("Servicios", "/servicios/")]),
        {"@context": "https://schema.org", "@type": "CollectionPage", "name": "Servicios de mecánica a domicilio que ofrecemos en la Región Metropolitana y sus comunas",
         "url": ORIGIN + "/servicios/", "isPartOf": {"@type": "WebSite", "name": SITE, "url": ORIGIN + "/"}},
        {"@context": "https://schema.org", "@type": "ItemList",
         "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": x["nombre"],
                              "url": f"{ORIGIN}/servicios/{x['slug']}"} for i, x in enumerate(SERVICIOS_LIST)]},
    ]
    return page("Servicios mecánicos y de autolavado en Santiago | Mecánico247",
                f"{len(SERVICIOS_LIST)} servicios automotrices en Santiago: mecánica, electromecánica, grúas, autolavado, tapizado de volantes y más. Elige un servicio y contacta al negocio.",
                "/servicios/", body, schema=schema, scripts='<script src="/js/servicios.js?v=1" defer></script>', active="servicios")


def servicio_page(sv):
    g = GRUPOS[sv["grupo"]]
    names = nombres_negocios(sv)
    url = f"/servicios/{sv['slug']}"
    otros = [x for x in SERVICIOS_LIST if x["grupo"] == sv["grupo"] and x["slug"] != sv["slug"]]
    otros_chips = "".join(f'<a class="chip" href="/servicios/{x["slug"]}"><i class="fas {x["icon"]}"></i> {e(x["nombre"])}</a>' for x in otros)
    otros_sec = f"""
<section class="page-section alt">
  <div class="container">
    <h2><i class="fas {g['icon']}"></i> Otros servicios de {e(g['nombre'].lower())}</h2>
    <div class="chips">{otros_chips}</div>
    <div class="page-actions" style="margin-top:18px"><a class="btn-outline" href="/servicios/"><i class="fas fa-list"></i> Ver todos los servicios</a></div>
  </div>
</section>""" if otros else ""
    lista_nombres = ", ".join(names)
    faqs = [
        (f"¿Cuándo conviene contratar {sv['nombre'].lower()}?",
         "Conviene cuando aparece alguna de estas situaciones: " + "; ".join(s_.lower() for s_ in sv["senales"]) + ". Ante la duda, consulta con un negocio antes de seguir usando el vehículo."),
        (f"¿Cuánto cuesta {sv['nombre'].lower()}?",
         "El valor depende del modelo del vehículo, del estado y de los repuestos o materiales. Puedes contactar directamente a los negocios del directorio para pedir cotización; Mecánico247 no cobra por mostrar negocios ni por derivar contactos."),
        (f"¿Qué negocios ofrecen {sv['nombre'].lower()} en Santiago?",
         f"Actualmente: {lista_nombres}. Abre cada ficha para ver sus datos de contacto y comuna."),
    ]
    faq_html = "".join(f'<details class="faq-item"><summary>{e(q)}</summary><div class="faq-body">{e(a)}</div></details>' for q, a in faqs)
    senales = "".join(f"<li>{e(x)}</li>" for x in sv["senales"])
    consultar = "".join(f"<li>{e(x)}</li>" for x in sv["consultar"])
    n = len(names)
    rel_sv = related_posts_html(f"Artículos sobre {e(sv['nombre'].lower())}", related_posts(re.findall(r"\w{5,}", sv["nombre"]) + [g["nombre"]], 3, seed(sv["slug"])))
    body = f"""
<section class="page-hero">
  <div class="container">
    {crumbs([('Inicio', '/'), ('Servicios', '/servicios/'), (sv['nombre'], '')])}
    <span class="kicker"><i class="fas {sv['icon']}"></i> {e(g['nombre'])}</span>
    <h1>{e(sv['nombre'])} en Santiago</h1>
    <p class="lead">{e(sv['resumen'])}</p>
    <div class="page-actions">
      <a class="btn-primary" href="#negocios"><i class="fas fa-store"></i> Ver {n} negocio{'s' if n != 1 else ''} que lo ofrecen{'' if n != 1 else ''}</a>
      <a class="btn-outline" href="/servicios/"><i class="fas fa-list"></i> Todos los servicios</a>
    </div>
  </div>
</section>

<section class="page-section">
  <div class="container">
    <div class="prose">
      <h2>¿Qué es {e(sv['nombre'].lower())} y cuándo lo necesitas?</h2>
      <p>{e(sv['resumen'])}</p>
      <h3>Señales de que lo necesitas</h3>
      <ul>{senales}</ul>
      <h3>Qué conviene consultar antes de contratar</h3>
      <ul>{consultar}</ul>
      <p class="nota">Esta guía es informativa. El diagnóstico y el valor final los define cada negocio al revisar tu vehículo.</p>
    </div>
  </div>
</section>

<section class="page-section alt">
  <div class="container">
    <h2><i class="fas fa-circle-question"></i> Preguntas frecuentes</h2>
    <div class="faq-list">{faq_html}</div>
  </div>
</section>
{otros_sec}
{rel_sv}
<section class="page-section" id="negocios">
  <div class="container">
    <h2><i class="fas fa-store"></i> Negocios que ofrecen {e(sv['nombre'].lower())}</h2>
    <p class="section-sub">Desliza para ver todos. Toca una ficha para ver contacto, servicios y comuna.</p>
    <div class="mini-scroll" data-negocios="{','.join(sv['negocios'])}" data-servicio="{sv['slug']}" tabindex="0" aria-label="Negocios que ofrecen {e(sv['nombre'])}">{mini_cards_static(sv)}</div>
  </div>
</section>

{cta_registro()}
"""
    prov = [{"@type": "LocalBusiness", "name": NEGOCIOS[s_], "url": f"{ORIGIN}/{s_}", "areaServed": AREA_REGION} for s_ in sv["negocios"] if s_ in NEGOCIOS]
    schema = [
        breadcrumb_schema([("Inicio", "/"), ("Servicios", "/servicios/"), (sv["nombre"], url)]),
        {"@context": "https://schema.org", "@type": "Service", "name": sv["nombre"], "serviceType": sv["nombre"],
         "description": sv["resumen"], "url": ORIGIN + url,
         "areaServed": AREA_REGION, "provider": prov},
        {"@context": "https://schema.org", "@type": "FAQPage",
         "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faqs]},
    ]
    title = f"{sv['nombre']} en Santiago | Mecánico247"
    desc = clip(f"{sv['nombre']} en Santiago: {sv['resumen']}", 158)
    return page(title, desc, url, body, schema=schema, scripts='<script src="/js/servicios.js?v=1" defer></script>', active="servicios")


def home_servicios():
    cards = []
    for g in SERV["grupos"]:
        items = [x for x in SERVICIOS_LIST if x["grupo"] == g["slug"]]
        chips = "".join(f'<a class="chip" href="/servicios/{x["slug"]}">{e(x["nombre"])}</a>' for x in items)
        cards.append(f"""<div class="srv-home-card">
  <h3><i class="fas {g['icon']}"></i> {e(g['nombre'])}</h3>
  <p>{e(g['descripcion'])}</p>
  <div class="chips">{chips}</div>
</div>""")
    return f"""
<section class="section section-alt" id="servicios">
  <div class="container">
    <div class="section-header">
      <div>
        <h2><i class="fas fa-screwdriver-wrench"></i> Servicios de mecánica a domicilio que ofrecemos en la Región Metropolitana y sus comunas</h2>
        <p>{len(SERVICIOS_LIST)} servicios, cada uno con su página y los negocios que lo ofrecen</p>
      </div>
      <a href="/servicios/" class="link-more">Ver todos los servicios <i class="fas fa-arrow-right"></i></a>
    </div>
    <div class="srv-home-grid">{''.join(cards)}</div>
  </div>
</section>"""


def replace_markers(path, blocks):
    if not os.path.exists(path):
        return
    txt = open(path, encoding="utf-8").read()
    for name, content in blocks.items():
        start = f"<!-- BEGIN GENERADO:{name} -->"
        end = f"<!-- END GENERADO:{name} -->"
        if start in txt and end in txt:
            txt = re.sub(re.escape(start) + r".*?" + re.escape(end), start + content + end, txt, flags=re.S)
    open(path, "w", encoding="utf-8").write(txt)


def write(path, content):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, "w", encoding="utf-8").write(content)
    print("  +", os.path.relpath(path, ROOT))


def main():
    posts = load_posts()
    print("Artículos:", len(posts))

    write(os.path.join(ROOT, "comunas/index.html"), comunas_index())
    for c in COMUNAS:
        write(os.path.join(ROOT, f"comunas/{c['slug']}.html"), comuna_page(c))

    write(os.path.join(ROOT, "vehiculos/index.html"), vehiculos_index())
    for v in VEHICULOS:
        write(os.path.join(ROOT, f"vehiculos/{v['slug']}.html"), vehiculo_page(v))

    write(os.path.join(ROOT, "servicios/index.html"), servicios_index())
    for sv in SERVICIOS_LIST:
        write(os.path.join(ROOT, f"servicios/{sv['slug']}.html"), servicio_page(sv))
    sdata = [{"slug": x["slug"], "name": x["nombre"], "grupo": x["grupo"], "negocios": x["negocios"]} for x in SERVICIOS_LIST]
    write(os.path.join(ROOT, "js/servicios-data.js"), "window.M247_SERVICIOS = " + json.dumps(sdata, ensure_ascii=False) + ";\n")

    write(os.path.join(ROOT, "blog/index.html"), blog_index(posts))
    for p in posts:
        write(os.path.join(ROOT, f"blog/{p['slug']}.html"), blog_post(p, posts))

    data = [{"slug": c["slug"], "name": c["name"], "lat": c["lat"], "lon": c["lon"],
             "province": c["province"]} for c in COMUNAS]
    write(os.path.join(ROOT, "js/comunas-data.js"),
          "window.M247_COMUNAS = " + json.dumps(data, ensure_ascii=False) + ";\n")

    replace_markers(os.path.join(ROOT, "index.html"), {
        "servicios": home_servicios(),
        "vehiculos": home_vehiculos(),
        "comunas": home_comunas(),
        "blog": home_blog(indexables()),
        "modal": modal_vehiculos(),
    })

    urls = [
        {"path": "/", "changefreq": "daily", "priority": "1.0", "lastmod": TODAY},
        {"path": "/search", "changefreq": "daily", "priority": "0.9", "lastmod": TODAY},
        {"path": "/marketplace", "changefreq": "weekly", "priority": "0.7", "lastmod": TODAY},
        {"path": "/blog/", "changefreq": "weekly", "priority": "0.9", "lastmod": indexables()[0]["date"] if posts else TODAY},
        {"path": "/comunas/", "changefreq": "weekly", "priority": "0.9", "lastmod": TODAY},
        {"path": "/vehiculos/", "changefreq": "weekly", "priority": "0.8", "lastmod": TODAY},
        {"path": "/servicios/", "changefreq": "weekly", "priority": "0.9", "lastmod": TODAY},
    ]
    urls += [{"path": f"/servicios/{x['slug']}", "changefreq": "monthly", "priority": "0.8", "lastmod": TODAY} for x in SERVICIOS_LIST]
    urls += [{"path": f"/blog/{p['slug']}", "changefreq": "monthly", "priority": "0.7", "lastmod": p["date"]} for p in indexables()]
    urls += [{"path": f"/comunas/{c['slug']}", "changefreq": "weekly", "priority": "0.8", "lastmod": TODAY} for c in COMUNAS]
    urls += [{"path": f"/vehiculos/{v['slug']}", "changefreq": "monthly", "priority": "0.6", "lastmod": TODAY,
              "images": [{"loc": v["img"], "title": f"{v['make']} {v['model']}"}]} for v in VEHICULOS]
    # Imágenes de las páginas fijas (sitemap de imágenes)
    for u in urls:
        if u["path"] == "/":
            u["images"] = [{"loc": "/images/og-image.jpg", "title": "Mecánico247 En Santiago: directorio de talleres mecánicos"},
                           {"loc": "/images/llave-512.png", "title": "Logo Mecánico247"}]
    # lastmod real: la fecha solo cambia si cambió el HTML de la página (registro en data/lastmod.json)
    import hashlib
    reg_path = os.path.join(ROOT, "data/lastmod.json")
    reg = json.load(open(reg_path, encoding="utf-8")) if os.path.exists(reg_path) else {}
    for u in urls:
        f = os.path.join(ROOT, u["path"].lstrip("/") + ("index.html" if u["path"].endswith("/") else ".html"))
        if u["path"] == "/":
            f = os.path.join(ROOT, "index.html")
        if not os.path.exists(f) or u["path"] in ("/search", "/marketplace"):
            continue
        h = hashlib.sha1(open(f, "rb").read()).hexdigest()
        prev = reg.get(u["path"])
        if not prev or prev["hash"] != h:
            reg[u["path"]] = {"hash": h, "date": TODAY}
        if not u["path"].startswith("/blog/") or u["path"] == "/blog/":
            u["lastmod"] = reg[u["path"]]["date"]
    json.dump(reg, open(reg_path, "w", encoding="utf-8"), ensure_ascii=False, indent=1, sort_keys=True)
    js = "// Generado por scripts/generate_content.py — no editar a mano.\nexport const STATIC_PAGES = " + \
         json.dumps(urls, ensure_ascii=False, indent=2) + ";\n"
    write(os.path.join(ROOT, "functions/_lib/static-pages.js"), js)
    print("URLs en sitemap:", len(urls))


if __name__ == "__main__":
    main()
