#!/usr/bin/env python3
"""
Importa artículos de blog desde 4 repos fuente hacia content/blog/*.html
(con frontmatter), para que scripts/generate_content.py los publique luego.

Repos fuente:
  - analysis-group1/llanocar/blog/*.html      (60 artículos)
  - analysis-group1/gruas-cortes/public/blog/  (7 artículos)
  - analysis-group2/autolavado-en-santiago/src/data/blog.ts  (10 artículos)
  - analysis-group3/optimus-cars-spa/optimus-cars/src/data/blog.ts (11 artículos)

Reglas:
  - No duplicar slugs ya existentes en content/blog/
  - Limpia contenido promocional de cada repo
  - Genera slugs limpios (sin acentos, sin "llanocar-mecanico-a-domicilio-" prefix)
"""
import json
import os
import re
import unicodedata
from datetime import date, timedelta

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONTENT_BLOG = os.path.join(ROOT, "content/blog")

SRC_LLANOCAR = "/home/z/my-project/analysis-group1/llanocar/blog"
SRC_GRUAS = "/home/z/my-project/analysis-group1/gruas-cortes/public/blog"
SRC_AUTOLAVADO = "/home/z/my-project/analysis-group2/autolavado-en-santiago/src/data/blog.ts"
SRC_OPTIMUS = "/home/z/my-project/analysis-group3/optimus-cars-spa/optimus-cars/src/data/blog.ts"

# ---------------------------------------------------------------------------
# Utilidades
# ---------------------------------------------------------------------------
def slugify(s):
    s = unicodedata.normalize("NFKD", s)
    s = s.encode("ascii", "ignore").decode("ascii")
    s = s.lower()
    s = re.sub(r"[^a-z0-9]+", "-", s)
    s = re.sub(r"-+", "-", s).strip("-")
    return s


def e(s):
    return (s or "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")


def existing_slugs():
    slugs = set()
    if os.path.isdir(CONTENT_BLOG):
        for fn in os.listdir(CONTENT_BLOG):
            if fn.endswith(".html"):
                slugs.add(fn[:-5])
    return slugs


def write_post(slug, title, description, category, date_iso, reading, excerpt, body):
    fm = (
        "---\n"
        f"title: {title}\n"
        f"description: {description}\n"
        f"slug: {slug}\n"
        f"category: {category}\n"
        f"date: {date_iso}\n"
        f"reading: {reading}\n"
        f"excerpt: {excerpt}\n"
        "---\n"
    )
    path = os.path.join(CONTENT_BLOG, slug + ".html")
    with open(path, "w", encoding="utf-8") as f:
        f.write(fm + body.strip() + "\n")
    print("  + content/blog/%s.html" % slug)


# ---------------------------------------------------------------------------
# Limpieza de HTML
# ---------------------------------------------------------------------------
PROMO_PATTERNS = [
    r"LLANOCAR", r"llanocar\.cl", r"Confía en", r"Confia en",
    r"Agenda tu cita", r"Ya sea que necesites", r"Recuerda que en",
    r"Las fallas mecánicas no esperan", r"mecánico a domicilio Santiago",
    r"nuestro equipo", r"Nuestros técnicos cubren",
    r"Solicitar Servicio", r"cta-box", r"sticky-bottom-bar",
]


def strip_tags_block(html_text, tagname):
    return re.sub(r"<%s\b[^>]*>.*?</%s>" % (tagname, tagname), "", html_text, flags=re.S | re.I)


def clean_llanocar_body(raw_body):
    """Limpia el body de un artículo llanocar: quita promocional y normaliza."""
    # Quitar divs cta-box y strong etiquetas
    body = re.sub(r'<div class="cta-box".*?</div>', "", raw_body, flags=re.S | re.I)
    body = re.sub(r"<strong>Etiquetas:</strong>.*?(?=</article>|$)", "", body, flags=re.S | re.I)
    # Quitar párrafos promocionales
    paragraphs = re.findall(r"<p>.*?</p>", body, flags=re.S | re.I)
    kept = []
    for p in paragraphs:
        txt = re.sub(r"<[^>]+>", "", p).strip()
        if not txt:
            continue
        if any(re.search(pat, p, re.I) for pat in PROMO_PATTERNS):
            continue
        kept.append(p)
    # Convertir párrafos-cabecera cortos en h2
    cleaned = []
    for p in kept:
        txt = re.sub(r"<[^>]+>", "", p).strip()
        # Si es corto, no termina en punto y parece un título -> h2
        if len(txt) < 70 and not txt.endswith(".") and not txt.endswith(",") \
                and not re.search(r"[¿\?]", txt) and re.match(r"^[A-ZÁÉÍÓÚ¿]", txt) \
                and len(txt.split()) <= 9:
            cleaned.append("<h2>" + txt + "</h2>")
        else:
            cleaned.append(p)
    # Unir
    out = "\n".join(cleaned)
    # Normalizar listas:合并 múltiples <ul> consecutivos
    out = re.sub(r"</ul>\s*<ul[^>]*>", "", out)
    return out.strip()


def _blog_nota_repl(m):
    inner = m.group(1).strip()
    if inner.startswith("<strong>"):
        return "<p>" + inner + "</p>"
    return "<p><strong>" + inner + "</strong></p>"


def clean_gruas_body(raw_body):
    """Limpia el body de gruas-cortes: reescribe enlaces internos a mecanico247."""
    body = raw_body
    # Convertir divs blog-nota a <p> (sin duplicar <strong> si ya lo tiene)
    body = re.sub(r'<div class="blog-nota">(.*?)</div>', _blog_nota_repl, body, flags=re.S | re.I)
    # Reescribir enlaces absolutos cortesgruas -> relativos
    body = re.sub(r'https?://cortesgruas\.com', "", body, flags=re.I)
    # Enlaces /servicios/ quedan igual (mecanico247 tiene los mismos slugs de gruas)
    return body.strip()


# ---------------------------------------------------------------------------
# Llanocar: 60 artículos
# ---------------------------------------------------------------------------
LLANOCAR_PREFIX = "llanocar-mecanico-a-domicilio-"

# Mapeo manual de categoría según el contenido del artículo (basado en título)
LLANOCAR_CATEGORIES = {
    "como-funciona-un-motor": "Motor",
    "el-motor-el-corazon-de-nuestro-vehiculo": "Motor",
    "cuidado-de-los-componentes-del-motor": "Motor",
    "tecnologias-en-el-motor-de-combustion-interna": "Motor",
    "cuando-el-sistema-de-distribucion-asegura-un-buen-rendimiento-del-vehiculo": "Motor",
    "los-sistemas-de-mando-de-distribucion": "Motor",
    "distribucion-bajo-control-claves-para-un-motor-sincronizado-y-duradero": "Motor",
    "el-motor-y-sus-componentes-que-hace-cada-pieza": "Motor",
    "como-elegir-el-camion-adecuado-segun-su-motor": "Motor",
    "como-esta-afectando-el-valor-de-los-fletes-maritimos-en-el-alza-de-los-productos": "Aftermarket",
    "alzas-en-fletes-para-importaciones-se-mantendran-hasta-el-primer-semestre-del-2023": "Aftermarket",
    "la-evolucion-logistica-de-dimac-un-viaje-de-25-anos-en-el-aftermarket": "Aftermarket",
    "algunas-de-las-principales-fabricas-del-aftermarket-en-chile": "Aftermarket",
    "las-grandes-fabricas-del-aftermarket-en-la-historia-de-los-vehiculos-en-chile": "Aftermarket",
    "la-importancia-del-aftermarket-en-el-mercado-automotriz": "Aftermarket",
    "la-amplitud-de-las-garantias-en-los-productos-del-aftermarket-es-impracticable": "Aftermarket",
    "linea-pesada-los-protagonistas-del-aftermarket-durante-la-pandemia": "Aftermarket",
    "el-control-de-la-inflacion-sera-determinante-para-el-exito-en-el-consumo-del-aftermarket-en-el-2024": "Aftermarket",
    "abastecimiento-en-servicios-automotrices-de-chile-una-pieza-fundamental-y-la-estrategia-para-obtenerlos": "Aftermarket",
    "nuevos-vehiculos-nuevos-repuestos-como-enfrentamos-los-cambios-en-la-movilidad-automotriz": "Aftermarket",
    "como-la-ia-puede-ser-utilizada-en-el-comercio-de-repuestos-y-accesorios-automotrices": "Aftermarket",
    "el-desafio-de-la-capacitacion-en-el-sector-automotriz-mas-alla-del-aftermarket": "Aftermarket",
    "cummins-chile-liderazgo-y-adaptacion-en-el-mercado-de-aftermarket": "Aftermarket",
    "cummins-realiza-jornada-de-capacitacion-en-san-pedro-de-la-paz": "Aftermarket",
    "convencion-de-ventas-tab-parts-2023": "Aftermarket",
    "se-presentaron-automechanika-buenos-aires-y-automechanika-frankfurt-en-chile": "Aftermarket",
    "exitosa-automechanika-frankfurt-2021": "Aftermarket",
    "automechanika-buenos-aires-te-espera": "Aftermarket",
    "motortec-chile-2022carep-participa-en-conversatorio-sobre-el-estado-expectativas-y-desafios-del-aftermarket-en-chile": "Aftermarket",
    "rihe-despidio-en-grande-el-2023": "Aftermarket",
    "dia-del-mecanico-al-estilo-rihe-mahle": "Aftermarket",
    "cifras-anac-2022-fue-el-mejor-ano-de-la-historia-del-sector-automotor-chileno": "Aftermarket",
    "bieleta-de-alta-tecnologia-de-ctr": "Suspensión",
    "la-rotula-ctr": "Suspensión",
    "transmision-y-distribucion-generando-fuerza-y-movimiento": "Transmisión",
    "cual-sera-el-tipo-de-transmision-de-tu-nuevo-auto-hay-diferencias-que-es-mejor-conocer": "Transmisión",
    "embrague-mas-que-un-pedal-en-la-accion-del-movimiento": "Transmisión",
    "frenos-primera-linea-de-defensa-en-la-seguridad-vial-y-tecnologia-que-salva-vidas": "Frenos",
    "emasa-te-aconseja-el-cuidado-de-tus-frenos": "Frenos",
    "cuida-los-frenos-de-tu-vehiculo-por-tu-seguridad-y-la-de-tu-familia": "Frenos",
    "mantenciones-preventivas-indispensables-para-el-correcto-funcionamiento-del-vehiculo": "Mantención",
    "los-repuestos-de-alto-impacto": "Mantención",
    "los-reemplazos-de-piezas-mas-caros-del-mercado": "Mantención",
    "los-otros-detalles-que-no-pueden-faltar-en-nuestra-revision": "Mantención",
    "como-elegir-un-buen-refrigerante": "Mantención",
    "el-cuidado-del-vehiculo-en-cuarentena": "Mantención",
    "protege-tu-vehiculo-del-invierno": "Clima y estaciones",
    "algunos-tips-que-te-ayudaran-a-superar-estos-dias-frios": "Clima y estaciones",
    "los-esenciales-de-invierno-cuales-son-las-principales-recomendaciones-para-tu-vehiculo": "Clima y estaciones",
    "los-esenciales-de-la-mantencion-en-invierno": "Clima y estaciones",
    "como-las-altas-temperaturas-afectan-a-nuestro-vehiculo": "Clima y estaciones",
    "verano-y-vacaciones-preparemos-nuestros-vehiculos": "Clima y estaciones",
    "como-danan-las-inundaciones-a-los-vehiculos": "Seguridad",
    "componentes-y-o-sistemas-del-vehiculo-propensos-al-rechazo": "Revisión técnica",
    "revision-tecnica-post-vacaciones-rechazos-mas-significativos": "Revisión técnica",
    "aftermarket-al-rescate-como-enfrentar-las-fallas-mas-comunes-en-la-revision-tecnica": "Revisión técnica",
    "plazos-y-precios-para-el-grabado-obligatorio-de-patente-en-vidrios-y-espejos": "Seguridad",
    "la-evolucion-de-los-robos-de-vehiculos-en-chile": "Seguridad",
    "necesidades-del-taller-automotriz-en-chile": "Talleres",
    "servicios-automotrices-especializados-que-es-lo-que-mas-buscan-en-aftermarket-ademas-de-la-excelencia": "Talleres",
}

# Slugs llanocar cuyo TEMA ya existe en mecanico247 (con slug distinto).
# El blog original de mecanico247 se construyó a partir de llanocar, así que estos
# artículos son versiones reescritas y deben saltarse para no duplicar contenido.
TOPIC_DUPLICATE_LLANO = {
    "como-funciona-un-motor",  # existe con mismo slug
    "cuidado-de-los-componentes-del-motor",  # existe con mismo slug
    "el-motor-y-sus-componentes-que-hace-cada-pieza",  # -> el-motor-y-sus-componentes
    "el-motor-el-corazon-de-nuestro-vehiculo",  # tema motor (ya cubierto)
    "tecnologias-en-el-motor-de-combustion-interna",  # -> tecnologias-del-motor-de-combustion
    "cuando-el-sistema-de-distribucion-asegura-un-buen-rendimiento-del-vehiculo",  # -> sistema-de-distribucion
    "los-sistemas-de-mando-de-distribucion",  # -> mando-de-distribucion
    "distribucion-bajo-control-claves-para-un-motor-sincronizado-y-duradero",  # -> distribucion-sincronizada
    "transmision-y-distribucion-generando-fuerza-y-movimiento",  # -> transmision-y-distribucion
    "cual-sera-el-tipo-de-transmision-de-tu-nuevo-auto-hay-diferencias-que-es-mejor-conocer",  # -> tipos-de-transmision
    "embrague-mas-que-un-pedal-en-la-accion-del-movimiento",  # -> embrague
    "frenos-primera-linea-de-defensa-en-la-seguridad-vial-y-tecnologia-que-salva-vidas",  # -> frenos-seguridad
    "emasa-te-aconseja-el-cuidado-de-tus-frenos",  # -> mantenimiento-de-frenos
    "cuida-los-frenos-de-tu-vehiculo-por-tu-seguridad-y-la-de-tu-familia",  # -> mantenimiento-de-frenos
    "mantenciones-preventivas-indispensables-para-el-correcto-funcionamiento-del-vehiculo",  # -> mantencion-preventiva
    "componentes-y-o-sistemas-del-vehiculo-propensos-al-rechazo",  # -> revision-tecnica-fallas
    "aftermarket-al-rescate-como-enfrentar-las-fallas-mas-comunes-en-la-revision-tecnica",  # -> revision-tecnica-fallas
    "revision-tecnica-post-vacaciones-rechazos-mas-significativos",  # -> revision-tecnica-rechazos
    "como-elegir-un-buen-refrigerante",  # -> como-elegir-refrigerante
    "como-las-altas-temperaturas-afectan-a-nuestro-vehiculo",  # -> altas-temperaturas
    "los-esenciales-de-invierno-cuales-son-las-principales-recomendaciones-para-tu-vehiculo",  # -> esenciales-de-invierno
    "protege-tu-vehiculo-del-invierno",  # -> proteger-el-vehiculo-del-invierno
    "los-esenciales-de-la-mantencion-en-invierno",  # -> mantencion-en-invierno
    "verano-y-vacaciones-preparemos-nuestros-vehiculos",  # -> verano-y-vacaciones
    "como-danan-las-inundaciones-a-los-vehiculos",  # -> inundaciones
    "el-sistema-electronico-indispensable-en-la-vida-util-de-los-vehiculos",  # -> sistema-electronico
    "los-repuestos-de-alto-impacto",  # -> repuestos-de-alto-impacto
    "los-reemplazos-de-piezas-mas-caros-del-mercado",  # -> piezas-mas-caras
    "plazos-y-precios-para-el-grabado-obligatorio-de-patente-en-vidrios-y-espejos",  # -> grabado-de-patente
    "la-evolucion-de-los-robos-de-vehiculos-en-chile",  # -> robos-de-vehiculos
    "necesidades-del-taller-automotriz-en-chile",  # -> necesidades-del-taller
    "servicios-automotrices-especializados-que-es-lo-que-mas-buscan-en-aftermarket-ademas-de-la-excelencia",  # -> servicios-automotrices-especializados
}


def process_llanocar(existing, report):
    files = sorted(f for f in os.listdir(SRC_LLANOCAR) if f.endswith(".html") and f != "index.html")
    added = 0
    skipped_dup = 0
    for fn in files:
        raw_slug = fn[:-5]
        if not raw_slug.startswith(LLANOCAR_PREFIX):
            continue
        new_slug = raw_slug[len(LLANOCAR_PREFIX):]
        if new_slug in existing:
            report["llanocar_skipped"].append((new_slug, "duplicate of existing mecanico247 slug"))
            skipped_dup += 1
            continue
        if new_slug in TOPIC_DUPLICATE_LLANO:
            report["llanocar_skipped"].append((new_slug, "topic duplicate of existing mecanico247 article"))
            skipped_dup += 1
            continue
        # Ruta no usada todavía -> pero podría coincidir con tema de artículo existente
        text = open(os.path.join(SRC_LLANOCAR, fn), encoding="utf-8").read()
        # Título: h1 dentro de article-hero
        m = re.search(r'<h1[^>]*>(.*?)</h1>', text, re.S | re.I)
        if not m:
            report["llanocar_skipped"].append((new_slug, "no h1 found"))
            continue
        title = re.sub(r"<[^>]+>", "", m.group(1)).strip()
        # Normalizar título: quitar GUIONES-espaciados, poner mayúsculas iniciales limpias
        title = title.replace("_", " ")
        title = re.sub(r"\s+", " ", title).strip()
        # Quitar signos ? ¿ al final
        title = title.rstrip("?¿")
        if title.endswith("."):
            title = title[:-1]
        # Capitalizar primera letra
        if title:
            title = title[0].upper() + title[1:]
        # Body: dentro de <article class="post-body">
        bm = re.search(r'<article class="post-body"[^>]*>(.*?)</article>', text, re.S | re.I)
        if not bm:
            report["llanocar_skipped"].append((new_slug, "no post-body found"))
            continue
        body = clean_llanocar_body(bm.group(1))
        if len(re.sub(r"<[^>]+>", "", body).split()) < 80:
            report["llanocar_skipped"].append((new_slug, "body too short after cleaning"))
            skipped_dup += 1
            continue
        category = LLANOCAR_CATEGORIES.get(new_slug, "Mantención")
        # Excerpt / description: primer párrafo limpio
        first_p = re.search(r"<p>(.*?)</p>", body, re.S | re.I)
        excerpt = re.sub(r"<[^>]+>", "", first_p.group(1)).strip() if first_p else title
        excerpt = excerpt[:155]
        if len(excerpt) == 155:
            excerpt = excerpt.rsplit(" ", 1)[0] + "…"
        description = excerpt
        reading = 6 if len(body) < 4000 else 7
        date_iso = report["next_date"].isoformat()
        report["next_date"] -= timedelta(days=4)
        write_post(new_slug, title, description, category, date_iso, reading, excerpt, body)
        existing.add(new_slug)
        report["llanocar_added"].append(new_slug)
        added += 1
    print("Llanocar: %d added, %d skipped" % (added, skipped_dup))


# ---------------------------------------------------------------------------
# Gruas-cortes: 7 artículos
# ---------------------------------------------------------------------------
def process_gruas(existing, report):
    files = sorted(f for f in os.listdir(SRC_GRUAS) if f.endswith(".html"))
    added = 0
    skipped = 0
    for fn in files:
        raw_slug = fn[:-5]
        new_slug = raw_slug
        if new_slug in existing:
            report["gruas_skipped"].append((new_slug, "duplicate"))
            skipped += 1
            continue
        text = open(os.path.join(SRC_GRUAS, fn), encoding="utf-8").read()
        # Título desde <title>
        tm = re.search(r'<title>(.*?)</title>', text, re.I)
        title = tm.group(1).strip() if tm else new_slug
        title = re.sub(r'\s*\|\s*Grúas Cortes.*$', "", title)
        title = re.sub(r'\s*\|\s*Gruas Cortes.*$', "", title, flags=re.I)
        # Description
        dm = re.search(r'<meta name="description" content="(.*?)">', text, re.I | re.S)
        description = dm.group(1).strip() if dm else title
        description = description[:160]
        # Body: <article class="blog-prose">
        bm = re.search(r'<article class="blog-prose"[^>]*>(.*?)</article>', text, re.S | re.I)
        if not bm:
            report["gruas_skipped"].append((new_slug, "no blog-prose"))
            skipped += 1
            continue
        body = clean_gruas_body(bm.group(1))
        # Excerpt: primer párrafo
        first_p = re.search(r"<p>(.*?)</p>", body, re.S | re.I)
        excerpt = re.sub(r"<[^>]+>", "", first_p.group(1)).strip() if first_p else description
        excerpt = excerpt[:155]
        if len(excerpt) == 155:
            excerpt = excerpt.rsplit(" ", 1)[0] + "…"
        category = "Grúas"
        reading = 6
        date_iso = report["next_date"].isoformat()
        report["next_date"] -= timedelta(days=4)
        write_post(new_slug, title, description, category, date_iso, reading, excerpt, body)
        existing.add(new_slug)
        report["gruas_added"].append(new_slug)
        added += 1
    print("Gruas-cortes: %d added, %d skipped" % (added, skipped))


# ---------------------------------------------------------------------------
# Autolavado: 10 artículos (datos embebidos desde blog.ts)
# ---------------------------------------------------------------------------
AUTOLAVADO_ARTICLES = [
    {
        "slug": "cada-cuanto-lavar-el-auto-en-santiago",
        "titulo": "Cada cuánto lavar el auto en Santiago: lo que conviene según la época",
        "resumen": "Entre el polvo, el smog y las primeras lluvias, el auto en Santiago sufre. Te contamos cada cuánto conviene lavarlo según la época del año.",
        "fecha": "2026-11-09",
        "categoria": "Autolavado",
        "secciones": [
            {"h2": "La respuesta corta", "p": [
                "Si usas el auto todos los días, lo ideal es un lavado exterior cada una o dos semanas y un lavado full, por dentro y por fuera, una vez al mes. No es por mañoso: en Santiago el auto junta un polvo fino y hollín que, si se queda pegado y le pega el sol, termina manchando el barniz.",
                "Los autos que vienen seguido a lavarse se lavan en menos tiempo y quedan mejor, porque la suciedad no alcanza a pegarse.",
            ]},
            {"h2": "Otoño e invierno: la primera lluvia es la peor", "p": [
                "Cuando llueve después de semanas secas, el agua baja toda la contaminación del aire y la deja sobre el auto. Por eso, después de esa primera lluvia, vale la pena pasarlo por el lavado. Y una vez por temporada, un lavado de chasis para sacar el barro de abajo, que es donde empieza el óxido.",
            ]},
            {"h2": "Primavera y verano: sol, polen y deposiciones de pájaros", "p": [
                "Con el calor, cualquier mancha se fija rápido. Es la mejor época para un lavado y encerado: la cera protege la pintura del sol y hace que el polvo salga más fácil la próxima vez.",
            ], "lista": [
                "Si un pájaro ensució el auto, límpialo el mismo día: lo ácido daña el barniz.",
                "No lo laves con el capó caliente ni a pleno sol: quedan manchas de agua.",
                "Aspira por dentro: con el calor, los olores se notan el doble.",
            ]},
            {"h2": "¿Lo llevas al local o vas a domicilio?", "p": [
                "Si esa semana no puedes moverte, busca un autolavado o un servicio de lavado a domicilio en tu comuna. Los lavados a mano, sin rodillos, cuidan mejor la pintura que los túneles automáticos.",
                "Recuerda que Mecánico247 es un directorio: en la ficha de cada taller y autolavado aparecen sus servicios. Puedes <a href=\"/search?q=lavado\">buscar talleres de lavado en Mecánico247</a> y comparar alternativas cerca de ti.",
            ]},
        ],
    },
    {
        "slug": "lavado-a-mano-vs-autolavado-automatico",
        "titulo": "Lavado a mano vs autolavado de rodillos: ¿cuál cuida tu auto?",
        "resumen": "El túnel de rodillos es rápido, pero ¿le hace bien a tu pintura? Te contamos la diferencia con el lavado a mano y cuándo conviene cada uno.",
        "fecha": "2026-11-06",
        "categoria": "Autolavado",
        "secciones": [
            {"h2": "Cómo funciona cada uno", "p": [
                "En un autolavado automático, el auto avanza por un túnel y unos rodillos o cepillos giran encima. Es rápido, eso nadie lo discute. El problema es que esos cepillos lavan cientos de autos al día y van acumulando arena de todos.",
                "En el lavado a mano, en cambio, se trabaja panel por panel: primero espuma para soltar la tierra, después guante de microfibra con shampoo suave y, al final, secado con toallas limpias.",
            ]},
            {"h2": "Lo que le pasa a la pintura", "p": [
                "¿Has visto esas rayitas circulares que se notan cuando le da el sol al auto? Casi siempre vienen de rodillos o esponjas sucias. Con un lavado a mano bien hecho no aparecen, porque la tierra se saca antes de tocar la pintura.",
            ]},
            {"h2": "Y por dentro, ¿qué?", "p": [
                "Un túnel lava solo por fuera. Cuando lo hacemos a mano aprovechamos de limpiar llantas, marcos de puertas, vidrios por dentro y, si quieres, aspirado y tapiz.",
            ], "lista": [
                "Túnel de rodillos: rápido y barato, pero con riesgo de rayas.",
                "Lavado a mano: toma más tiempo, pero queda mejor y no raya.",
                "Si tu auto es nuevo, oscuro o recién pulido, no lo pienses: a mano.",
            ]},
            {"h2": "Cómo elegir dónde lavarlo", "p": [
                "Si te importa cuidar la pintura, busca un autolavado que lave a mano. En Mecánico247 puedes <a href=\"/search\">buscar talleres y autolavados</a> en tu comuna y revisar qué servicios ofrece cada uno antes de ir.",
            ]},
        ],
    },
    {
        "slug": "se-puede-lavar-el-motor-del-auto-con-agua",
        "titulo": "¿Se puede lavar el motor del auto con agua?",
        "resumen": "Es una de las preguntas más comunes. La respuesta es sí, pero con cuidado. Te explicamos cómo hacerlo sin echar a perder nada.",
        "fecha": "2026-11-03",
        "categoria": "Autolavado",
        "secciones": [
            {"h2": "Sí se puede, pero no de cualquier forma", "p": [
                "El miedo es entendible: nadie quiere que el auto no parta después de lavarlo. El problema no es el agua, sino el chorro a presión directo a los conectores, al alternador o a la caja de fusibles. Ahí es donde se meten los problemas.",
            ]},
            {"h2": "Cómo se hace para que no pase nada", "p": [
                "Primero hay que esperar que el motor esté frío. Después se tapa la parte eléctrica, se aplica un desengrasante que no daña los conectores y se suelta con pinceles. Al final se enjuaga con vapor o agua a baja presión, se seca con aire y se da un acondicionador a las gomas y plásticos.",
            ], "lista": [
                "Nunca con el motor caliente.",
                "Batería y alternador siempre protegidos.",
                "Nada de chorro fuerte apuntando a los conectores.",
                "Bien seco antes de volver a encender.",
            ]},
            {"h2": "¿Y para qué sirve?", "p": [
                "Además de que se ve impecable, un motor limpio te deja ver a tiempo si hay una fuga de aceite o de refrigerante. Y si vas a vender el auto, abrir el capó y encontrar todo limpio da mucha confianza al comprador.",
            ]},
            {"h2": "Cada cuánto", "p": [
                "Para un auto de ciudad, una o dos veces al año está bien. Si quieres que un taller lo haga, busca uno que ofrezca <a href=\"/servicios/lavado-de-motor-y-chasis\">lavado de motor y chasis</a> en Mecánico247.",
            ]},
        ],
    },
    {
        "slug": "limpieza-de-tapiz-de-auto-manchas-y-olores",
        "titulo": "Limpieza de tapiz de auto: adiós a las manchas y los olores",
        "resumen": "Café, jugo de los niños, pelos del perro o humedad: así se sacan las manchas y los malos olores de los asientos para que no vuelvan a aparecer.",
        "fecha": "2026-10-30",
        "categoria": "Tapiz e interiores",
        "secciones": [
            {"h2": "Por qué la mancha vuelve aunque la limpies", "p": [
                "A todos nos ha pasado: limpias el asiento con un paño y detergente, queda bien, y a los dos días aparece una aureola más grande que la mancha original. Eso pasa porque la suciedad baja a la espuma del asiento y, cuando se seca, sube de nuevo.",
            ]},
            {"h2": "Cómo la sacan de verdad", "p": [
                "Se usa una máquina de inyección-extracción: mete la solución limpiadora en la tela y, en el mismo movimiento, la aspira junto con la mugre. Así se lava a fondo sin empapar la espuma, y la mancha no vuelve.",
            ]},
            {"h2": "Para los olores, vapor", "p": [
                "Si viajas con mascotas, con niños o se te derramó leche alguna vez, sabes de qué olor hablamos. El vapor a alta temperatura mata las bacterias que lo producen, en vez de taparlo con un aromatizante.",
            ], "lista": [
                "Asientos de tela: inyección-extracción y vapor.",
                "Asientos de cuero: limpiador especial y luego hidratante, para que no se resequen.",
                "Techo: con espuma y sin mojar de más, para que no se suelte.",
            ]},
            {"h2": "Cuánto demora", "p": [
                "Entre 2 y 4 horas, según el auto. Si no tienes quién lo haga en casa, busca un taller que ofrezca <a href=\"/servicios/limpieza-de-tapiz\">limpieza de tapiz</a> y deja el auto en la mañana para retirarlo seco en la tarde.",
            ]},
        ],
    },
    {
        "slug": "lavado-en-seco-de-autos-raya-la-pintura",
        "titulo": "Lavado en seco de autos: ¿raya la pintura o no?",
        "resumen": "Mucha gente desconfía del lavado sin agua. Te contamos cómo funciona, cuándo conviene y qué hay que cuidar para que no deje ni una raya.",
        "fecha": "2026-10-27",
        "categoria": "Autolavado",
        "secciones": [
            {"h2": "Qué es, en simple", "p": [
                "El lavado en seco usa un producto que envuelve la tierra y la lubrica, para sacarla con una microfibra sin arrastrarla sobre la pintura. Casi no usa agua y no deja charcos, por eso es tan útil en estacionamientos de edificios.",
            ]},
            {"h2": "Entonces, ¿raya o no raya?", "p": [
                "Bien hecho, no raya. El problema aparece cuando se usa en un auto con barro o arena gruesa, con poco producto o con un paño que ya está sucio. Ahí sí puedes terminar con marcas.",
            ], "lista": [
                "Una microfibra limpia para cada parte del auto.",
                "Producto en abundancia, sin miedo.",
                "Pasadas rectas y suaves, sin apretar.",
                "Si el auto viene con barro, mejor un lavado con agua.",
            ]},
            {"h2": "Cuándo conviene", "p": [
                "Cuando vives en un edificio y no hay dónde usar manguera, o cuando el auto solo tiene el polvo de la semana y quieres algo rápido entre un lavado completo y otro.",
            ]},
            {"h2": "Dónde hacerlo", "p": [
                "Algunos talleres y autolavados ofrecen <a href=\"/servicios/lavado-en-seco-ecologico\">lavado en seco ecológico</a>. En Mecánico247 puedes buscar quien lo ofrezca en tu comuna.",
            ]},
        ],
    },
    {
        "slug": "lavado-a-vapor-de-autos-ventajas",
        "titulo": "Lavado a vapor: por qué se usa en interiores y motores",
        "resumen": "El vapor limpia y desinfecta a la vez, con muy poca agua. Te contamos cuándo conviene más que un lavado normal y para qué partes del auto sirve.",
        "fecha": "2026-10-24",
        "categoria": "Tapiz e interiores",
        "secciones": [
            {"h2": "Cómo funciona", "p": [
                "Una máquina calienta el agua hasta convertirla en vapor seco, a más de 100 °C. Ese calor disuelve la grasa, el azúcar de las bebidas derramadas y la mugre pegada. Como casi no deja humedad, sirve para lugares donde el agua no conviene.",
            ]},
            {"h2": "Lo que más nos gusta del vapor", "p": [], "lista": [
                "Desinfecta de verdad: elimina bacterias, hongos y ácaros.",
                "Saca los olores en vez de taparlos.",
                "Usa muchísima menos agua que un lavado normal.",
                "Llega a rejillas, costuras y rieles de los asientos.",
                "Sirve para lavar el motor con menos riesgo.",
            ]},
            {"h2": "Cuándo lo recomendamos", "p": [
                "Si compraste un auto usado y no sabes quién lo usó antes, si viajas con mascotas, si alguien en la familia tiene alergias, o si se te derramó algo dulce y quedó pegajoso. En todos esos casos el vapor hace la diferencia.",
            ]},
            {"h2": "Dónde encontrarlo", "p": [
                "Pocos autolavados ofrecen <a href=\"/servicios/lavado-a-vapor\">lavado a vapor</a>. En Mecánico247 puedes buscar talleres que lo incluyan entre sus servicios.",
            ]},
        ],
    },
    {
        "slug": "pulido-y-encerado-de-autos-diferencias",
        "titulo": "Pulir o encerar el auto: ¿cuál es la diferencia?",
        "resumen": "Pulir no es lo mismo que encerar, aunque mucha gente los confunde. Te explicamos qué hace cada uno y cuándo conviene cada uno.",
        "fecha": "2026-10-21",
        "categoria": "Autolavado",
        "secciones": [
            {"h2": "Pulir es corregir", "p": [
                "Cuando se pule, se saca una capa muy fina del barniz para borrar las rayitas, las marcas de lavado y esa opacidad que va tomando la pintura con los años. Se hace con pulidora y compuestos especiales, y el auto recupera el brillo de cuando era nuevo.",
            ]},
            {"h2": "Encerar es proteger", "p": [
                "La cera no arregla nada, pero cuida lo que hay: forma una capa que protege del sol, la lluvia y el smog, hace que el agua resbale y le da ese brillo profundo. Con un lavado y encerado cada uno o dos meses, la pintura se mantiene sana.",
            ]},
            {"h2": "¿Cuál necesita tu auto?", "p": [
                "Lo ideal es pulir primero si la pintura tiene rayitas y después encerar, para no tapar los defectos con la cera.",
            ], "lista": [
                "Auto con rayitas u opaco: primero pulido, después cera.",
                "Auto en buen estado: lavado y encerado cada uno o dos meses.",
                "Auto nuevo: encerado seguido para mantener el brillo.",
            ]},
            {"h2": "Dónde hacerlo", "p": [
                "Si no sabes qué necesita tu auto, llévalo a un taller que haga <a href=\"/servicios/pulido-de-pintura\">pulido de pintura</a> y <a href=\"/servicios/lavado-y-encerado\">lavado y encerado</a>. En Mecánico247 puedes comparar opciones en tu comuna.",
            ]},
        ],
    },
    {
        "slug": "gps-para-auto-con-corta-corriente",
        "titulo": "GPS con corta corriente: así protege tu auto de un robo",
        "resumen": "Un GPS con corta corriente te deja ver dónde está tu auto en tiempo real y apagar el motor desde el celular. Te explicamos cómo funciona y por qué importa instalarlo bien.",
        "fecha": "2026-10-18",
        "categoria": "Seguridad",
        "secciones": [
            {"h2": "Qué es, sin palabras técnicas", "p": [
                "Es un aparato chico que va escondido en el auto y le manda su ubicación a tu celular. El \"corta corriente\" es un extra: si te roban el auto, desde la app puedes cortar el encendido o el combustible para que se detenga de forma segura.",
            ]},
            {"h2": "Cómo sabe dónde está el auto", "p": [
                "El equipo recibe la señal de los satélites y manda esa posición por la red de celular a una plataforma. En la app ves el recorrido en vivo, el historial de rutas y avisos si el auto se enciende o pasa cierta velocidad.",
            ]},
            {"h2": "Para qué tipo de vehículo", "p": [], "lista": [
                "Autos particulares: tranquilidad, sobre todo si duermen en la calle.",
                "Motos: hay equipos pequeños y resistentes al agua.",
                "Camionetas, camiones y flotas: control de rutas y horarios.",
            ]},
            {"h2": "Lo más importante: dónde se instala", "p": [
                "Un GPS mal instalado lo encuentran y lo desconectan en dos minutos. Por eso conviene que lo instale un taller que sepa esconderlo bien, con su alimentación protegida, y que pruebe el corta corriente antes de entregar el auto. En Mecánico247 puedes <a href=\"/search?q=gps\">buscar talleres que instalen GPS</a> y comparar opciones.",
            ]},
        ],
    },
    {
        "slug": "que-hace-un-electromecanico-automotriz",
        "titulo": "¿Qué hace un electromecánico? Las fallas que más se ven",
        "resumen": "El auto no parte, la batería se descarga o un vidrio no sube: son trabajos del electromecánico. Te contamos las fallas más comunes y cómo reconocerlas.",
        "fecha": "2026-10-15",
        "categoria": "Electromecánica",
        "secciones": [
            {"h2": "Mecánica y electricidad, todo junto", "p": [
                "Los autos de hoy tienen tanta electrónica como mecánica. El electromecánico se encarga de todo eso: el arranque, la carga de la batería, los sensores, las luces, los alzavidrios, el cierre centralizado y la computadora del motor. Con un scanner y un tester encuentra la falla exacta, sin cambiar piezas al azar.",
            ]},
            {"h2": "Lo que más llega al taller", "p": [], "lista": [
                "El auto no parte o parte con dificultad: suele ser la batería, los bornes o el motor de arranque.",
                "La batería se descarga sola: puede ser el alternador o algo que queda consumiendo.",
                "Se encendió la luz de check engine: casi siempre un sensor o el encendido.",
                "Un alzavidrios sube lento o no sube: motor o mecanismo.",
                "Una puerta no abre con el control: el solenoide del cierre centralizado.",
            ]},
            {"h2": "¿Lo llevo al taller o va a domicilio?", "p": [
                "Lo ideal es llevar el auto al taller, donde están el scanner y los repuestos a mano. Si el auto no arranca y no puedes moverlo, algunos electromecánicos van a domicilio. En Mecánico247 puedes <a href=\"/search?q=electromecanico\">buscar electromecánicos</a> y revisar si ofrecen <a href=\"/servicios/electromecanico-a-domicilio\">electromecánico a domicilio</a>.",
            ]},
        ],
    },
    {
        "slug": "precio-lavado-de-autos-que-influye",
        "titulo": "¿Cuánto cuesta lavar el auto? Lo que hace variar el precio",
        "resumen": "No todos los autos llegan igual al lavado. Te explicamos qué hace variar el precio y qué incluye cada tipo de lavado para que sepas qué estás pagando.",
        "fecha": "2026-10-12",
        "categoria": "Autolavado",
        "secciones": [
            {"h2": "Por qué no hay un precio único", "p": [
                "Un city car con polvo de la semana no es lo mismo que una camioneta que volvió del campo o un auto con pelos de perro en todos los asientos. Por eso el precio varía según el auto y según cómo venga.",
            ], "lista": [
                "El tamaño: city car, sedán, SUV, camioneta o furgón.",
                "Cómo viene: no es lo mismo polvo que barro o pelos.",
                "Lo que quieres: solo por fuera, completo, tapiz o detailing.",
                "Dónde: en el local o a domicilio.",
            ]},
            {"h2": "Qué incluye cada uno", "p": [
                "El lavado exterior es a mano, con llantas y secado. El lavado full suma el aspirado completo, el tablero y los vidrios por dentro. La limpieza de tapiz lava a fondo asientos, alfombras y techo. Y el detailing es la limpieza más completa, rincón por rincón, con protección de la pintura al final.",
            ]},
            {"h2": "Cómo comparar precios", "p": [
                "Antes de ir, pregunta qué incluye el lavado y pide el precio según tu auto y cómo viene. En Mecánico247 puedes <a href=\"/search?q=lavado\">buscar autolavados</a> en tu comuna y revisar qué servicios ofrece cada uno, para comparar y elegir con calma.",
            ]},
        ],
    },
]


def build_body_from_sections(intro, secciones):
    parts = []
    if intro:
        for ip in intro:
            parts.append("<p>" + ip + "</p>")
    for s in secciones:
        parts.append("<h2>" + s["h2"] + "</h2>")
        for pp in s.get("p", []):
            parts.append("<p>" + pp + "</p>")
        if s.get("lista"):
            parts.append("<ul>")
            for li in s["lista"]:
                parts.append("  <li>" + li + "</li>")
            parts.append("</ul>")
    return "\n".join(parts)


def process_autolavado(existing, report):
    added = 0
    skipped = 0
    for a in AUTOLAVADO_ARTICLES:
        slug = a["slug"]
        if slug in existing:
            report["autolavado_skipped"].append((slug, "duplicate"))
            skipped += 1
            continue
        title = a["titulo"]
        description = a["resumen"]
        excerpt = a["resumen"][:155]
        if len(a["resumen"]) > 155:
            excerpt = a["resumen"][:155].rsplit(" ", 1)[0] + "…"
        category = a["categoria"]
        body = build_body_from_sections(None, a["secciones"])
        reading = 6 if len(body) < 4000 else 7
        date_iso = a["fecha"]
        write_post(slug, title, description, category, date_iso, reading, excerpt, body)
        existing.add(slug)
        report["autolavado_added"].append(slug)
        added += 1
    print("Autolavado: %d added, %d skipped" % (added, skipped))


# ---------------------------------------------------------------------------
# Optimus: 11 artículos (datos embebidos desde blog.ts)
# ---------------------------------------------------------------------------
OPTIMUS_ARTICLES = [
    {
        "slug": "recarga-de-aire-acondicionado-a-domicilio-como-lo-hacemos",
        "titulo": "Recarga de aire acondicionado a domicilio: cómo se hace paso a paso",
        "descripcion": "Así se hace la recarga de aire acondicionado del auto a domicilio en Santiago: detección de fugas con UV, vacío, gas R134a y control de presiones.",
        "fecha": "2026-11-20",
        "categoria": "Aire acondicionado",
        "intro": [
            "Cuando hay mucho calor en Santiago y el aire acondicionado del auto deja de enfriar, casi siempre falta gas refrigerante o hay una fuga en el circuito. Una recarga bien hecha no es solo \"echar gas\": hay que revisar fugas, sacar la humedad del sistema y cargar la cantidad exacta que pide el fabricante.",
        ],
        "secciones": [
            {"h2": "Señales de que tu aire acondicionado necesita recarga", "parrafos": ["Estas son las señales más comunes de que el sistema perdió gas o tiene un problema:"], "lista": [
                "El aire sale tibio o tarda mucho en enfriar.",
                "Enfría bien al partir y después pierde fuerza.",
                "Tuviste que recargarlo hace poco y volvió a fallar: probablemente hay una fuga.",
                "Los vidrios se empañan y el aire no logra sacarlos.",
            ]},
            {"h2": "El proceso de recarga de gas R134a, paso a paso", "parrafos": ["Con equipos portátiles de recuperación y carga, todo el proceso se hace en tu casa, tu oficina o donde estés:"], "lista": [
                "Diagnóstico del sistema con trazador UV para encontrar fugas en mangueras, juntas, válvulas y conexiones.",
                "Recuperación del gas que queda en el sistema.",
                "Vacío profundo de 30 minutos para eliminar la humedad y el aire acumulados.",
                "Prueba de estanqueidad para confirmar que el circuito no pierde.",
                "Carga de gas R134a certificado según el peso que indica el fabricante del vehículo.",
                "Verificación de presiones de alta y baja, temperatura de salida y funcionamiento del electroventilador.",
            ]},
            {"h2": "¿Por qué es importante detectar fugas antes de cargar?", "parrafos": [
                "El refrigerante no se consume con el uso normal. Si el aire perdió gas, es porque se está escapando por algún punto del circuito. Cargar gas sin revisar significa que en pocas semanas vuelve a faltar.",
                "Por eso el trazador UV es el primer paso: muestra dónde está la fuga para resolverla antes de cargar, y así la recarga dura.",
            ]},
            {"h2": "¿Cuánto demora y cuánto cuesta?", "parrafos": [
                "El servicio completo toma entre 60 y 90 minutos e incluye el diagnóstico de fugas con UV, la recuperación del gas, el vacío, la carga de refrigerante nuevo y la verificación de presiones.",
                "Para encontrar un taller que haga <a href=\"/servicios/aire-acondicionado\">recarga de aire acondicionado</a> en tu comuna, busca en Mecánico247 y compara opciones antes de agendar.",
            ]},
        ],
    },
    {
        "slug": "laminas-de-seguridad-a-domicilio-maipu-y-conchali",
        "titulo": "Láminas de seguridad a domicilio: dos trabajos reales en Maipú y Conchalí",
        "descripcion": "Instalamos láminas de seguridad a domicilio en un Hyundai i20 en Maipú y un Kia Rio 5 en Conchalí. Así se trabaja en la casa del cliente.",
        "fecha": "2026-11-20",
        "categoria": "Seguridad",
        "intro": [
            "No hace falta llevar el auto al taller para instalar láminas de seguridad. Con un servicio a domicilio el técnico va hasta tu casa u oficina y hace el trabajo ahí mismo. Estos son dos ejemplos de cómo se trabaja en la Región Metropolitana.",
        ],
        "secciones": [
            {"h2": "Hyundai i20 en Maipú: láminas certificadas de 8 micras", "parrafos": [
                "Para instalar láminas de seguridad certificadas de 8 micras en un Hyundai i20, todo el trabajo se hizo en la casa del cliente.",
                "Se desarmaron los paneles de las puertas y se sacaron los vidrios para aplicar la lámina en el vidrio completo, de borde a borde. En la luneta trasera se moldeó la lámina a la curva del vidrio antes de instalarla.",
            ]},
            {"h2": "Kia Rio 5 en Conchalí: instalación frente a la casa del cliente", "parrafos": [
                "En Conchalí se instalaron láminas de seguridad polarizadas en un Kia Rio 5. El trabajo se hizo en la calle, frente a la casa del cliente, sin que tuviera que mover el auto.",
                "Se trabajaron los vidrios laterales con las puertas abiertas y se aplicó la lámina también en la luneta trasera.",
            ]},
            {"h2": "Qué ganas con las láminas de seguridad", "parrafos": ["En los dos casos el resultado fue el mismo: vidrios protegidos y un auto más cómodo."], "lista": [
                "Más resistencia del vidrio ante impactos y portonazos.",
                "Más privacidad para los ocupantes.",
                "Menos calor dentro de la cabina y protección contra los rayos UV.",
                "Sin mover el auto: el servicio va a las 52 comunas de la Región Metropolitana.",
            ]},
            {"h2": "Dónde instalarlas", "parrafos": [
                "Para encontrar un taller que instale <a href=\"/servicios/laminas-de-seguridad\">láminas de seguridad</a> a domicilio o en local, busca en Mecánico247 y compara opciones cerca de ti.",
            ]},
        ],
    },
    {
        "slug": "laminas-de-seguridad-8-o-12-micras-toyota-hilux-y-rav4",
        "titulo": "¿Láminas de seguridad de 8 o 12 micras? Lo que cambia según el grosor",
        "descripcion": "Instalamos láminas de seguridad de 12 micras en una Toyota Hilux y de 8 micras en una RAV4. Te contamos qué cambia según el grosor de la lámina.",
        "fecha": "2026-11-20",
        "categoria": "Seguridad",
        "intro": [
            "Una de las preguntas más comunes al cotizar láminas de seguridad es qué grosor elegir. El grosor se mide en micras: mientras más micras, más gruesa es la lámina y más resistencia le suma al vidrio. Lo vemos con dos trabajos reales.",
        ],
        "secciones": [
            {"h2": "Toyota Hilux doble cabina: láminas polarizadas de 12 micras", "parrafos": [
                "En una Toyota Hilux doble cabina se instalaron láminas de seguridad polarizadas de 12 micras en los vidrios de las cuatro puertas y en la luneta trasera de la cabina.",
                "Es una buena elección para quien busca más protección contra impactos y portonazos, además de privacidad y menos calor en la cabina.",
            ]},
            {"h2": "Toyota RAV4: láminas de 8 micras en todos los vidrios", "parrafos": [
                "En una RAV4 se instalaron láminas de seguridad de 8 micras en el parabrisas, los vidrios de las puertas y la luneta trasera del portalón. Antes de empezar se protegió el tablero, los asientos, la maleta y los paneles con toallas y plástico.",
                "Se aplicó la lámina con solución de montaje y espátula para que quedara sin burbujas.",
            ]},
            {"h2": "Entonces, ¿8 o 12 micras?", "parrafos": [
                "Las dos son láminas de seguridad: protegen el vidrio y bajan el calor. La diferencia está en el grosor: la de 12 micras le suma más resistencia al vidrio. Lo mejor es contar qué auto tienes y para qué lo usas, y te recomiendan la que más te conviene.",
                "Para cotizar <a href=\"/servicios/laminas-de-seguridad\">láminas de seguridad</a>, busca talleres en Mecánico247 y compara alternativas.",
            ]},
        ],
    },
    {
        "slug": "polarizado-nanoceramico-bmw-550i-retiro-y-medicion",
        "titulo": "Polarizado certificado nanocerámico: retiro, instalación y medición",
        "descripcion": "Retiramos el polarizado antiguo de un BMW 550i e instalamos polarizado certificado nanocerámico. Te contamos el proceso y por qué importa la medición de luz.",
        "fecha": "2026-11-20",
        "categoria": "Polarizado",
        "intro": [
            "Un BMW 550i llegó con un polarizado antiguo. El cliente quería cambiarlo por un polarizado certificado nanocerámico. Te mostramos cómo se hace.",
        ],
        "secciones": [
            {"h2": "Primero, retirar el polarizado antiguo", "parrafos": [
                "Antes de instalar la lámina nueva hay que sacar la anterior por completo, para que el vidrio quede limpio y la nueva se adhiera bien, sin marcas ni burbujas.",
            ]},
            {"h2": "Instalación de la lámina nanocerámica", "parrafos": [
                "Se instala la lámina nanocerámica en los vidrios laterales y en la luneta. La luneta es curva, así que se moldea la lámina con pistola de calor para que siga la forma del vidrio.",
            ]},
            {"h2": "Medimos la transmisión de luz", "parrafos": [
                "Al terminar se mide cuánta luz deja pasar el vidrio con un medidor Tint-Chek Pro. Así el cliente sabe exactamente qué tan oscuro quedó su auto y si cumple con la normativa.",
            ]},
            {"h2": "El resultado", "parrafos": [
                "El auto queda con un polarizado parejo en los vidrios laterales y la luneta, con más privacidad y menos calor dentro del auto.",
                "Si quieres polarizar tu auto, busca un taller que haga <a href=\"/servicios/polarizado\">polarizado</a> en Mecánico247.",
            ]},
        ],
    },
    {
        "slug": "laminas-de-seguridad-en-4x4-suzuki-jimny-y-jeep-wrangler",
        "titulo": "Láminas de seguridad en 4x4: Suzuki Jimny y Jeep Wrangler Rubicon",
        "descripcion": "Instalamos láminas de seguridad nanocerámicas en un Suzuki Jimny y polarizadas en un Jeep Wrangler Rubicon. Así se trabaja con vidrios de formas distintas.",
        "fecha": "2026-11-20",
        "categoria": "Seguridad",
        "intro": [
            "Los 4x4 tienen vidrios con formas muy distintas a las de un auto común, y cada lámina hay que cortarla a la medida. Estos son dos trabajos de taller.",
        ],
        "secciones": [
            {"h2": "Suzuki Jimny: láminas nanocerámicas cortadas a medida", "parrafos": [
                "En un Jimny se cortó la lámina a la medida de cada vidrio en el taller y se instaló en los vidrios de las puertas, las ventanas laterales traseras y la luneta.",
            ]},
            {"h2": "Jeep Wrangler Rubicon: desarme de paneles para cubrir el vidrio completo", "parrafos": [
                "En el Wrangler Unlimited Rubicon se desarmaron los paneles de puerta para trabajar el vidrio completo, se cortó cada lámina a la medida exacta de sus vidrios y se aplicó a mano, incluida la luneta trasera del portalón. El resultado es un acabado limpio, sin burbujas y con el vidrio protegido de borde a borde.",
            ]},
            {"h2": "Lo que ganan estos 4x4", "parrafos": ["Con las láminas, los dos vehículos quedaron con:"], "lista": [
                "Vidrios protegidos contra impactos y portonazos.",
                "Más privacidad para los ocupantes.",
                "Menos calor dentro de la cabina.",
            ]},
            {"h2": "Dónde instalarlas", "parrafos": [
                "Para instalar <a href=\"/servicios/laminas-de-seguridad\">láminas de seguridad</a> en un 4x4, busca un taller con experiencia en Mecánico247.",
            ]},
        ],
    },
    {
        "slug": "pintura-de-llantas-negro-satinado-jeep-patriot",
        "titulo": "Pintura de llantas en negro satinado: el cambio de un Jeep Patriot",
        "descripcion": "Pintamos en negro satinado las llantas de un Jeep Patriot y un juego de llantas de aleación: enmascarado, fondo y pintura con pistola.",
        "fecha": "2026-11-20",
        "categoria": "Estética",
        "intro": [
            "Pintar las llantas es una de las formas más simples de cambiarle la cara a un auto sin comprar llantas nuevas. Te mostramos dos trabajos en negro satinado.",
        ],
        "secciones": [
            {"h2": "Jeep Patriot: de plateado a negro satinado", "parrafos": [
                "Un Jeep Patriot llegó con sus llantas de aleación plateadas. Se protegió cada neumático con cinta y plástico, se aplicó fondo gris y luego la pintura negra con pistola, rayo por rayo.",
                "Una vez seca la pintura, se montaron las llantas de vuelta: un look más deportivo que combina con la carrocería.",
            ]},
            {"h2": "Llantas de 7 rayos con efecto plástico", "parrafos": [
                "En un juego de llantas de aleación de 7 rayos se eligió negro satinado con efecto plástico: una terminación sin brillo, de aspecto sobrio y deportivo. La pintura cubre la cara completa, los rayos y el interior del aro, con un acabado parejo en todas las piezas.",
            ]},
            {"h2": "Cómo se pintan las llantas", "parrafos": ["El proceso que se sigue en el taller:"], "lista": [
                "Enmascarado del neumático con cinta y plástico.",
                "Aplicación de fondo.",
                "Pintura con pistola, rayo por rayo, para un acabado parejo.",
                "Secado y montaje de las llantas en el vehículo.",
            ]},
            {"h2": "Dónde hacerlo", "parrafos": [
                "Para pintar las llantas de tu auto, busca un taller que ofrezca <a href=\"/servicios/pulido-de-opticos\">pintura de llantas</a> en Mecánico247.",
            ]},
        ],
    },
    {
        "slug": "cambio-de-parabrisas-bmw-218-paso-a-paso",
        "titulo": "Cambio de parabrisas en un BMW 218, paso a paso",
        "descripcion": "Cambiamos el parabrisas de un BMW 218 en taller: retiro, limpieza del marco, adhesivo de poliuretano y montaje con ventosas.",
        "fecha": "2026-11-20",
        "categoria": "Vidrios",
        "intro": [
            "Un parabrisas trizado o quebrado afecta la visibilidad y la seguridad. Así se cambió el parabrisas de un BMW 218 en taller.",
        ],
        "secciones": [
            {"h2": "1. Retiro del parabrisas anterior y limpieza del marco", "parrafos": [
                "Se retira el vidrio anterior y se deja limpio el marco, protegiendo el tablero y los asientos durante todo el trabajo.",
            ]},
            {"h2": "2. Adhesivo de poliuretano en todo el contorno", "parrafos": [
                "Se aplica un cordón de adhesivo de poliuretano en todo el marco, que es lo que mantiene el parabrisas firme y sellado.",
            ]},
            {"h2": "3. Montaje del parabrisas nuevo", "parrafos": [
                "Se monta el parabrisas nuevo con ventosas, se centra y se fija con cinta mientras el adhesivo cura.",
            ]},
            {"h2": "El resultado", "parrafos": [
                "Un parabrisas nuevo, bien asentado y con la visibilidad original desde la cabina.",
                "Si necesitas <a href=\"/servicios/vidrios-y-parabrisas\">cambio de parabrisas o vidrios</a>, busca un taller en Mecánico247.",
            ]},
        ],
    },
    {
        "slug": "cambio-de-optico-a-domicilio-exeed-lx-lo-barnechea",
        "titulo": "Óptico roto y con humedad: cambio a domicilio en un Exeed LX",
        "descripcion": "El óptico de un Exeed LX tenía el lente roto y humedad. Lo cambiamos a domicilio en Lo Barnechea, retirando el parachoques delantero.",
        "fecha": "2026-11-20",
        "categoria": "Vidrios",
        "intro": [
            "Un óptico con el lente roto deja entrar agua y polvo, y con el tiempo la humedad empaña el foco y baja la iluminación. Eso le pasaba a un Exeed LX, y se resolvió a domicilio en Lo Barnechea.",
        ],
        "secciones": [
            {"h2": "El problema: lente roto y humedad dentro del foco", "parrafos": [
                "El óptico delantero original tenía el lente roto y le había entrado humedad. Eso afecta la iluminación y deja pasar agua y polvo al interior del foco.",
            ]},
            {"h2": "El trabajo, en la entrada de la casa del cliente", "parrafos": [
                "Se retiró el parachoques delantero para llegar al óptico, se cambió por uno nuevo y se volvió a armar todo el frontal. El cliente no tuvo que llevar el auto al taller.",
            ]},
            {"h2": "Dónde hacerlo", "parrafos": [
                "Si necesitas cambiar o <a href=\"/servicios/pulido-de-opticos\">restaurar ópticos</a>, busca un taller en Mecánico247 que ofrezca el servicio en local o a domicilio.",
            ]},
        ],
    },
    {
        "slug": "limpieza-de-tapiceria-hyundai-tucson-antes-y-despues",
        "titulo": "Limpieza de tapicería de un Hyundai Tucson: antes y después",
        "descripcion": "Desmontamos los asientos de un Hyundai Tucson, sacamos la basura escondida y limpiamos la alfombra y la tela. Mira el antes y después.",
        "fecha": "2026-11-20",
        "categoria": "Tapiz e interiores",
        "intro": [
            "Un Hyundai Tucson llegó a taller con los asientos de tela manchados, la alfombra con manchas y, bajo los asientos traseros, basura acumulada. Así quedó.",
        ],
        "secciones": [
            {"h2": "Antes: manchas y basura escondida bajo los asientos", "parrafos": [
                "Mucha suciedad no se ve hasta que se sacan los asientos: bajo la banca trasera había paja, envoltorios y basura.",
            ]},
            {"h2": "Se desmontaron los asientos para limpiar a fondo", "parrafos": [
                "Se desmontaron los asientos para llegar a toda la alfombra del piso, se retiró la suciedad acumulada y se limpió la alfombra delantera, trasera y laterales. Luego se limpió la tela de los asientos delanteros y de la banca trasera, y se volvió a instalar todo.",
            ]},
            {"h2": "Después: un interior limpio", "parrafos": [
                "El resultado: un interior limpio, sin manchas a la vista y sin la basura que se escondía bajo los asientos.",
                "Para una <a href=\"/servicios/limpieza-de-tapiz\">limpieza de tapiz</a> a fondo, busca un taller en Mecánico247.",
            ]},
        ],
    },
    {
        "slug": "vinilos-graficas-personalizadas-jimny-y-proteccion-zocalos-rubicon",
        "titulo": "Vinilos para tu auto: gráficas personalizadas y protección de zócalos",
        "descripcion": "Diseñamos e instalamos gráficas personalizadas en un Suzuki Jimny y protegimos con vinilo los zócalos de un Jeep Wrangler Rubicon.",
        "fecha": "2026-11-20",
        "categoria": "Estética",
        "intro": [
            "El vinilo sirve para mucho más que cambiar el color de un auto: con él se pueden hacer gráficas a medida o proteger piezas que se desgastan con el uso. Te mostramos dos trabajos.",
        ],
        "secciones": [
            {"h2": "Suzuki Jimny: gráficas diseñadas a medida", "parrafos": [
                "Para un Jimny se diseñó en el computador una gráfica a la medida de su carrocería: una silueta de montañas, franjas en amarillo y negro, una textura de piedras y el logo Jimny 4x4.",
                "Se marcó la posición con cinta guía, se aplicó cada pieza de vinilo con espátula y se retiró el papel de transferencia, haciendo calzar las líneas de una puerta a la otra.",
            ]},
            {"h2": "Jeep Wrangler Rubicon: vinilo protector en los zócalos", "parrafos": [
                "Los zócalos interiores de un Rubicon estaban rayados por el roce de los pies al subir y bajar. Se aplicó vinilo protector y se moldeó con pistola de calor para que siguiera cada curva de la pieza.",
                "Ahora el vinilo recibe el desgaste en lugar del plástico original, y las rayas ya no se ven.",
            ]},
            {"h2": "Dónde hacerlo", "parrafos": [
                "Si quieres <a href=\"/servicios/wrapping\">wrapping o vinilos</a> para tu auto, busca un taller especializado en Mecánico247.",
            ]},
        ],
    },
    {
        "slug": "extraccion-de-humedad-en-alfombra-de-auto",
        "titulo": "Extracción de humedad en la alfombra del auto: cómo se hace",
        "descripcion": "Si el piso del auto quedó mojado por una filtración o lluvia, hay que secar la alfombra a fondo para evitar óxido y malos olores. Te contamos el proceso.",
        "fecha": "2026-11-15",
        "categoria": "Tapiz e interiores",
        "intro": [
            "La humedad bajo la alfombra del auto es un problema serio: si no se seca bien, el piso se oxida, aparece moho y el olor se queda para siempre. Te contamos cómo se hace una extracción de humedad a fondo.",
        ],
        "secciones": [
            {"h2": "De dónde viene la humedad", "parrafos": [
                "Lo más común es que el agua entre por una filtración en los burletes de las puertas, el parabrisas o la luneta. También puede venir del aire acondicionado si el desagüe se tapa, o de haber dejado una ventana abierta con lluvia.",
                "Sea cual sea la causa, si la alfombra quedó mojada hay que sacarla y secar todo el piso, no solo pasar una toalla por encima.",
            ]},
            {"h2": "El proceso de extracción de humedad", "parrafos": ["Estos son los pasos que se siguen en el taller:"], "lista": [
                "Retiro de la alfombra y el aislante del piso, que suelen quedar empapados.",
                "Limpieza del piso: si hay óxido, se trata antes de seguir.",
                "Secado completo del piso con equipos de aire y calor.",
                "Secado de la alfombra y el aislante por separado, hasta que no quede nada de humedad.",
                "Reinstalación de la alfombra seca, ya sin olor ni riesgo de óxido.",
            ]},
            {"h2": "Por qué no basta con \"dejar secar\"", "parrafos": [
                "Si solo dejas que el piso se seque con el tiempo, la humedad que quedó atrapada entre la alfombra y el metal empieza a oxidar el piso. Y el olor a humedad, una vez instalado, es muy difícil de sacar.",
                "Por eso conviene llevar el auto a un taller que haga extracción de humedad cuanto antes, sobre todo si el auto quedó mucho tiempo mojado.",
            ]},
            {"h2": "Dónde hacerlo", "parrafos": [
                "Pocos talleres ofrecen extracción de humedad como servicio específico. En Mecánico247 puedes buscar talleres que ofrezcan <a href=\"/servicios/limpieza-de-tapiz\">limpieza de tapiz</a> y consultar si también secan alfombras y pisos.",
            ]},
        ],
    },
]


def process_optimus(existing, report):
    added = 0
    skipped = 0
    for a in OPTIMUS_ARTICLES:
        slug = a["slug"]
        if slug in existing:
            report["optimus_skipped"].append((slug, "duplicate"))
            skipped += 1
            continue
        title = a["titulo"]
        description = a["descripcion"]
        excerpt = a["descripcion"][:155]
        if len(a["descripcion"]) > 155:
            excerpt = a["descripcion"][:155].rsplit(" ", 1)[0] + "…"
        category = a["categoria"]
        body = build_body_from_sections(a.get("intro"), a["secciones"])
        reading = 6 if len(body) < 4000 else 7
        date_iso = a["fecha"]
        write_post(slug, title, description, category, date_iso, reading, excerpt, body)
        existing.add(slug)
        report["optimus_added"].append(slug)
        added += 1
    print("Optimus: %d added, %d skipped" % (added, skipped))


# ---------------------------------------------------------------------------
# Principal
# ---------------------------------------------------------------------------
def main():
    existing = existing_slugs()
    print("Slugs existentes en content/blog/:", len(existing))
    report = {
        "next_date": date(2024, 6, 28),
        "llanocar_added": [], "llanocar_skipped": [],
        "gruas_added": [], "gruas_skipped": [],
        "autolavado_added": [], "autolavado_skipped": [],
        "optimus_added": [], "optimus_skipped": [],
    }
    process_llanocar(existing, report)
    process_gruas(existing, report)
    process_autolavado(existing, report)
    process_optimus(existing, report)
    total_added = sum(len(report[k + "_added"]) for k in ("llanocar", "gruas", "autolavado", "optimus"))
    total_skipped = sum(len(report[k + "_skipped"]) for k in ("llanocar", "gruas", "autolavado", "optimus"))
    print("\nTotal: %d added, %d skipped" % (total_added, total_skipped))
    rep_path = os.path.join(ROOT, "scripts/import_report.json")
    report_save = dict(report)
    report_save["next_date"] = report_save["next_date"].isoformat()
    with open(rep_path, "w", encoding="utf-8") as f:
        json.dump(report_save, f, ensure_ascii=False, indent=2)
    print("Reporte:", rep_path)


if __name__ == "__main__":
    main()
