# Mecánico247 En Santiago

Directorio comercial de talleres mecánicos y servicios automotrices en Santiago de Chile.

**Dominio:** https://ensantiago.mecanico247.com
**Repo:** https://github.com/bboymak3/mecanico247-en-santiago
**Stack:** Cloudflare Pages + Functions + D1 + R2 (free tier, $0/mes)

---

## Estructura del proyecto

```
mecanico247-en-santiago/
├── index.html              # Home: listado único de talleres, vehículos, comunas, blog y mapa
├── business/index.html     # Ficha de negocio (URL limpia: /gruas-en-santiago)
├── search/index.html       # Buscador con filtros (comuna, categoría, texto)
├── marketplace/index.html  # Lista de productos
├── blog/                   # Blog: índice + 30 artículos
├── comunas/                # Índice + una landing por cada una de las 52 comunas
├── vehiculos/              # Índice + una ficha por cada uno de los 32 modelos
├── content/blog/           # Fuente de los artículos (frontmatter + HTML), no se publica
├── data/                   # comunas.json y vehiculos.json (fuente), no se publica
├── login/index.html        # Login + setup admin
├── admin/index.html        # Panel CRUD (talleres, productos, categorías)
├── functions/
│   ├── [slug].js           # Catch-all: /slug → ficha con SEO en servidor (title, description,
│   │                       #   canonical, OG, JSON-LD) desde D1; 404 real si el slug no existe
│   ├── _middleware.js      # 301 del dominio anterior (mecanico247.en-santiago.com) → nuevo
│   ├── sitemap.xml.js      # GET /sitemap.xml dinámico (páginas estáticas + cada taller aprobado)
│   ├── _lib/shared.js      # JWT, CORS, ensureSchema, slugify
│   ├── _lib/static-pages.js # Generado: 120 URLs estáticas para el sitemap
│   └── api/
│       ├── auth/           # setup, login, me
│       ├── businesses/     # index (GET/POST), [slug] (GET/PUT/DELETE)
│       ├── comunas.js      # GET conteo de talleres aprobados por comuna (mapa)
│       ├── products/       # index (GET/POST)
│       ├── categories/     # index (GET)
│       ├── upload.js       # POST imagen a R2
│       ├── serve.js        # GET imagen desde R2
│       └── home-data.js    # GET datos agregados para index
├── servicios/              # GENERADO: índice /servicios/ + 1 landing por servicio (55)
├── data/servicios.json     # Fuente de los servicios: texto, FAQ y negocios que lo ofrecen
├── css/styles.css          # Paleta rojo/gris/blanco/negro + verde + capa iOS (safe-area, 16px, 44px)
├── css/contenido.css       # Estilos de blog, comunas, vehículos, mapa y bloques de la home
├── images/                 # favicon.svg, apple-touch-icon.png (180), icon-192/512.png, og-image.jpg
├── images/vehiculos/       # 32 fotos WebP de los modelos (generadas para el modal y las fichas)
├── js/                     # app.js, business.js, search.js, admin.js
├── js/blog.js              # Filtro y búsqueda del blog
├── js/comuna.js            # Talleres por comuna desde /api/businesses
├── js/mapa-comunas.js      # Mapa Leaflet con las 52 comunas y talleres
├── js/vehiculos-modal.js   # Modal de vehículos y filtro por marca
├── js/vehiculos-index.js   # Filtro y búsqueda del índice /vehiculos/
├── js/comunas-data.js      # Generado: window.M247_COMUNAS para el mapa
├── scripts/generate_content.py # Genera las 120 páginas estáticas, sitemap y datos
├── schema.sql              # Esquema D1 con prefijo EnsanMeca_
├── robots.txt              # Allow /, Disallow /admin /api/
├── google7a5c4682e9b25d4f.html  # Verificación Search Console (archivo HTML)
├── manifest.json           # PWA manifest (iconos PNG 192/512)
├── wrangler.toml           # Bindings D1 + R2 + env vars
├── _headers                # Security + CORS headers
└── _redirects              # /home → / (301)
```

---

## Base de datos

**D1:** `generico_db` (uuid: `38dd85ba-03dc-4937-af19-4d1c41a18f27`)
**Prefijo tablas:** `EnsanMeca_`

> Convenciones de datos: `ciudad = 'Santiago'`, `region = 'Región Metropolitana'`, `comuna` = comuna real del negocio, `website` siempre con `https://`. Estos campos alimentan el JSON-LD de cada ficha.

### Tablas
- `EnsanMeca_users` — 1 usuario admin
- `EnsanMeca_categories` — 18 categorías, todas automotrices o afines, sin duplicados (ver `migrations/`)
- `EnsanMeca_businesses` — 9 talleres automotrices (columna `sort_order` = orden manual, `featured` = destacado)
- `EnsanMeca_products` — productos vinculados a talleres
- `EnsanMeca_images` — 563 imágenes en R2
- `EnsanMeca_contacts` — leads/contactos
- `EnsanMeca_settings` — configuración global

### R2
**Bucket:** `ensan-meca-images`
**Objetos:** 563 (logos, banners, galerías de los 9 talleres)

---

## Negocios activos (9)

Orden de aparición en home, `/search` y sitemap (`sort_order`, editable en `/admin`). Los **3 primeros** son *Destacados*: badge rojo + botón verde de WhatsApp en la tarjeta (`featured = 1`).

| # | Negocio | Slug | Categoría | Comuna | Destacado |
|---|---|---|---|---|---|
| 1 | Mecánico a Domicilio 24/7 (GlobalPro) | `/mecanico-a-domicilio-247` | Mecánico a Domicilio | Pedro Aguirre Cerda | ⭐ |
| 2 | Electromecánico a Domicilio 24/7 | `/electro-mecanico-a-domicilio` | Electromecánico | Santiago | ⭐ |
| 3 | Grúas Cortes (Grúas en Santiago) | `/gruas-en-santiago` | Grúas 24/7 | Santiago | ⭐ |
| 4 | Láminas de Seguridad | `/laminas-de-seguridad` | Repuestos y Accesorios | Santiago | |
| 5 | Tienda Optimus (OPTIMUSCARS.CL) | `/optimuscarscl-tienda` | Autolavado | Santiago | |
| 6 | LLANOCAR CL Mecánico a Domicilio | `/llanocar-cl-mecanico-a-domicilio` | Mecánico a Domicilio | Pudahuel | |
| 7 | DR MECANICO AUTOMOTRIZ | `/dr-mecanico-automotriz` | Mecánico a Domicilio | Santiago | |
| 8 | Car Wash H&N Autolavado En Santiago | `/car-wash-hn-autolavado-en-santiago` | Autolavado | Estación Central | |
| 9 | Tapizado de Volantes | `/tapizado-de-volantes` | Tapizado de Volantes | Pedro Aguirre Cerda | |

---|---|---|---|---|
| 1 | Tapizado de Volantes | `/tapizado-de-volantes` | Tapizado de Volantes | Pedro Aguirre Cerda |
| 2 | DR MECANICO AUTOMOTRIZ | `/dr-mecanico-automotriz` | Mecánico a Domicilio | Santiago |
| 3 | ELECTRO-MECANICO a Domicilio | `/electro-mecanico-a-domicilio` | Electromecánico | Santiago |
| 4 | LLANOCAR CL Mecánico a Domicilio | `/llanocar-cl-mecanico-a-domicilio` | Mecánico a Domicilio | Pudahuel |
| 5 | Mecánico a Domicilio 24/7 | `/mecanico-a-domicilio-247` | Mecánico a Domicilio | Pedro Aguirre Cerda |
| 6 | Láminas de Seguridad | `/laminas-de-seguridad` | Repuestos y Accesorios | Santiago |
| 7 | Car Wash H&N Autolavado En Santiago | `/car-wash-hn-autolavado-en-santiago` | Autolavado | Estación Central |
| 8 | OPTIMUSCARS.CL TIENDA | `/optimuscarscl-tienda` | Autolavado | Santiago |
| 9 | Gruas en Santiago | `/gruas-en-santiago` | Grúas 24/7 | Santiago |

---

## Admin

**URL:** https://ensantiago.mecanico247.com/admin
**Usuario:** admin@mecanico247.cl
**Password:** definida en `/login` (setup inicial). No se documenta aquí; cámbiala si usaste la de ejemplo anterior.

### Migración de dominio (diciembre 2026)

`mecanico247.en-santiago.com` → **`ensantiago.mecanico247.com`**. Todo el código (canonicals, Open Graph, JSON-LD, sitemap, robots) usa el dominio nuevo y `functions/_middleware.js` redirige con 301 el host antiguo conservando ruta y query.

Pasos manuales:
1. Cloudflare Pages → proyecto → Custom domains → agregar `ensantiago.mecanico247.com` (y mantener el dominio antiguo apuntando al proyecto para que el 301 funcione).
2. Search Console: crear la propiedad `https://ensantiago.mecanico247.com/` (verificación por meta tag/archivo ya incluidos), enviar `sitemap.xml`.
3. En la propiedad **antigua** usar "Cambio de dirección" hacia la nueva.
4. Actualizar el sitio web/enlaces en Google Business Profile, YouTube y los 9 sitios de la Malla Local.

---

## Registro de talleres (dueños) y aprobación

- Cualquiera crea su cuenta en `/login` ("Crear cuenta y publicar mi taller") → `POST /api/auth/register` (rol `owner`, mín. 8 caracteres, máx. 5 registros/hora por IP).
- En `/cuenta` el dueño crea y edita **sus** talleres (máx. 3, logo y banner por subida a R2). Todo taller nuevo queda `pending`; **si el dueño edita uno ya aprobado, vuelve a `pending`**.
- El admin (`/admin`) ve los pendientes primero, con contador "N por aprobar", el email del dueño y botones **Aprobar / Rechazar**. Solo `approved` aparece en el sitio, en el sitemap y en el marketplace.
- **Fotos (R2):** en `/cuenta` el dueño sube logo, banner y galería (hasta 30) desde el teléfono (`accept="image/*"`, cámara incluida). El navegador las **convierte a WebP** y las reduce (logo 800 px, banner 1920 px, galería 1600 px) antes de subir. `functions/api/upload.js` verifica la firma real del archivo y las **renombra con palabras clave con guiones**: `<taller>-<categoria>-<comuna>-santiago-<logo|banner|galeria>-<xxxx>.webp`. Se sirven en `/img/<clave R2>` (`functions/img/[[path]].js`). Subir fotos a un taller aprobado lo devuelve a revisión.
- **Sitemap:** `/sitemap.xml` se genera desde D1 en cada petición: todo negocio aprobado aparece solo, y cada URL lleva `<image:image>` con su logo, banner, galería y productos; las páginas fijas (home, vehículos) llevan sus imágenes desde `functions/_lib/static-pages.js`.
- **Productos:** en `/cuenta` el dueño agrega, edita y elimina productos de sus talleres (foto en WebP, precio opcional → "A consultar"); se asocian a un taller y se publican cuando ese taller está aprobado (`GET /api/products?mine=1`). En `/admin` el admin agrega productos a cualquier tienda/taller y ve también los ocultos o de talleres sin aprobar (`?admin=1`).
- Permisos: `status`, `featured`, `sort_order`, categorías y cambiar slug son solo admin; un dueño solo puede tocar sus negocios/productos (`canManageBusiness` en `functions/_lib/shared.js`). Los productos de un taller no aprobado no se muestran.

## Tienda Optimus (productos)

La ficha `optimuscarscl-tienda` (business_id 127) es una **tienda**: sus 166 productos viven en `EnsanMeca_products` (10 categorías) y se listan en `/marketplace/` con buscador, filtro por categoría, paginación y botón de WhatsApp.
- Precios = catálogo PDF de tienda.optimuscars.cl **+20 %** (ej. 151.000 → 181.200). 38 productos sin precio se muestran como "Precio a consultar".
- Imágenes en `images/productos/<slug>.jpg`, servidas por `/api/serve?key=static/productos/<slug>.jpg` (ver `functions/api/serve.js`).
- Carga registrada en `migrations/2026-12-09-productos-optimus.sql` (ya aplicada; idempotente por slug).
- Datos estructurados: `functions/[slug].js` inyecta JSON-LD `Product` + `Offer` (CLP, InStock, vendedor) en la ficha, solo para productos con precio (máx. 200); los "Precio a consultar" se omiten porque Google exige precio.
- `functions/marketplace/index.js` sirve `/marketplace` inyectando un `ItemList` de `Product` + `Offer` (hasta 100 productos con precio) en el HTML.
- Tienda Optimus no figura en las landings de servicios; "Tapizado de Volantes" se mantiene sin servicios adicionales.

## Servicios (landings)

`/servicios/` lista los **55 servicios** del directorio en 6 categorías (mecánica, electromecánica, seguridad y accesorios, autolavado y estética, grúas, tapizado). Cada servicio tiene su landing `/servicios/<slug>` con: qué es y cuándo lo necesitas, qué consultar antes de contratar, preguntas frecuentes, otros servicios de la categoría y, al final, un **carrusel desplazable de fichas pequeñas** con los negocios que lo ofrecen (destacados con badge y botón de WhatsApp, en el orden `sort_order` del directorio). JSON-LD `Service` + `FAQPage` + `BreadcrumbList`.

- **Fuente única:** `data/servicios.json` (servicios, textos y qué negocios los ofrecen, tomados de los menús de servicios de los sitios de cada negocio). Para agregar un servicio o asignarlo a un negocio se edita ese archivo y se ejecuta `python3 scripts/generate_content.py`.
- El generador crea las páginas, el bloque de servicios de la home, `js/servicios-data.js` (usado por la ficha del negocio para enlazar sus servicios) y las URLs del sitemap.
- Cobertura actual de datos: GlobalPro, LLANOCAR, Car Wash H&N, Optimus Cars, Grúas Cortes y DR Automotriz según sus sitios. **Electromecánico a Domicilio, Tienda Optimus y Tapizado de Volantes están asignados con información parcial** y conviene confirmarlos.

---

## Reseñas de Google

- Cada taller puede tener un **Google Place ID** (campo en `/admin` y en `/cuenta`). La ficha muestra nota, total y hasta 5 reseñas recientes, con enlace "Ver todas en Google" y "Escribir reseña" (`functions/api/reviews/[slug].js`, caché de 24 h en `EnsanMeca_google_reviews`).
- Requiere el **secreto `GOOGLE_PLACES_API_KEY`** en Cloudflare Pages (Settings → Variables and Secrets → *Secret*) con la **Places API (New)** habilitada en Google Cloud. **Modo gratuito:** sin la clave, la ficha muestra solo los botones "Ver reseñas en Google" y "Escribir reseña" (se arman con el Place ID, sin costo).
- No se publica marcado schema.org de reseñas: Google no lo acepta como rich result cuando el propio sitio muestra reseñas de sus negocios.

## APK (Android)

La PWA ya cumple los requisitos para empaquetarse como **Trusted Web Activity**. Camino recomendado: https://www.pwabuilder.com → URL `https://ensantiago.mecanico247.com` → *Package for stores → Android* → descargar el `.aab`/`.apk` y **guardar el keystore y su contraseña**. Luego hay que publicar `/.well-known/assetlinks.json` con la huella SHA-256 del keystore para que la app abra sin barra del navegador.

## PWA (app instalable)

- `manifest.json` (iconos normales y *maskable*, accesos directos: Talleres, Servicios, Productos, Mi cuenta), `sw.js` (service worker) y `offline.html`.
- `sw.js`: páginas con red primero (si no hay internet, copia guardada o `/offline.html`); CSS/JS/imágenes desde caché con actualización en segundo plano. **Nunca** guarda `/api/`, `/admin`, `/cuenta` ni `/login`. Para forzar que todos refresquen su caché, sube `VERSION` en `sw.js`.
- `js/app.js` registra el service worker y muestra el banner "Instalar" (Android/escritorio, vía `beforeinstallprompt`) o la guía "Compartir → Agregar a inicio" en Safari iOS; si lo cierran no vuelve por 14 días.
- Se puede instalar solo en HTTPS (el dominio ya lo es).

## iOS / iPhone

El sitio está optimizado para Safari iOS y para instalarse en la pantalla de inicio:

- `viewport-fit=cover` + `env(safe-area-inset-*)` (notch, Dynamic Island y barra de gestos).
- `apple-mobile-web-app-capable`, `status-bar-style=black-translucent` (la barra negra del navbar se integra con la hora/batería) y `apple-mobile-web-app-title`.
- `apple-touch-icon` 180×180 (`/images/apple-touch-icon.png`) y `manifest.json` con iconos PNG 192/512.
- Inputs y selects a 16px en móvil (iOS no hace zoom al enfocar), `appearance: none`, objetivos táctiles ≥ 44px, `-webkit-text-size-adjust`, `100dvh` en el menú, feedback `:active` y `prefers-reduced-motion`.
- `format-detection: telephone=no` (los teléfonos son enlaces `tel:`/WhatsApp explícitos).

---

## SEO y Search Console

**Propiedad:** `https://ensantiago.mecanico247.com/` (verificada con meta tag + archivo `google7a5c4682e9b25d4f.html`).

- **Sitemap:** `https://ensantiago.mecanico247.com/sitemap.xml`, generado por `functions/sitemap.xml.js` (120 páginas estáticas + cada taller aprobado desde D1, sin duplicados). Los negocios nuevos aparecen solos. Declarado en `robots.txt`.
- **Meta descriptions** (≤160 caracteres) únicas en home, `/search` y `/marketplace`; en cada ficha se generan en el servidor desde `short_description`.
- **Canonical + Open Graph + Twitter Card** en páginas públicas; JSON-LD `WebSite` + `Organization` en home y `AutomotiveBusiness` en cada ficha.
- **No indexables:** `/admin` y `/login` (`noindex`), `/api/` bloqueado en robots.
- **404 reales:** slugs inexistentes o no aprobados devuelven HTTP 404 (antes 200 → "soft 404").
- **`/home`** redirige 301 a `/`.

### Pasos manuales pendientes en Search Console

1. Sitemaps → enviar `sitemap.xml` y confirmar "Correcto" con las 120 páginas estáticas + los talleres aprobados.
2. Inspección de URL → probar `/`, `/comunas/`, `/vehiculos/`, `/blog/` y 2–3 fichas, "Solicitar indexación".
3. Revisar Páginas → "No indexadas" tras 1–2 semanas (esperado: `/admin`, `/login`).
4. Cuando exista, enlazar la propiedad con GA4 (`G-KBV8M0TFFV`, pendiente de instalar el tag).

---

## Contenido generado

El sitio es estático y no compila en producción: el HTML generado se commitea.

```bash
python3 scripts/generate_content.py
```

Regenera:

- `comunas/` (52 landings), `vehiculos/` (32 fichas), `blog/` (30 artículos desde `content/blog/*.html`).
- Los bloques marcados `BEGIN/END GENERADO` de `index.html`.
- `js/comunas-data.js`, `functions/_lib/static-pages.js` y las 120 URLs del sitemap.

Al agregar o editar un artículo en `content/blog/`, vuelve a ejecutar el generador. `content/`, `data/` y `scripts/` se excluyen del despliegue con `.assetsignore`.

### Modelo de contacto

El directorio no usa WhatsApp ni botones de llamada: las tarjetas y fichas muestran el teléfono como dato y el CTA lleva a la ficha del taller o al registro. No se inventan reseñas ni cobertura: las comunas sin talleres muestran un estado vacío honesto con CTA de registro.

---

# ESTRATEGIAS FUTURAS (PENDIENTES DE EJECUCIÓN)

Las siguientes estrategias están documentadas y listas para ejecutar cuando se decida.
Cada una tiene nombre, descripción, plan y dependencias.

---

## Estrategia 1: Método Malla Local

**Estado:** Documentado en metodo-malla-local.docx
**Nombre:** Malla Local

### Resumen

Sistema estratégico para dominar SERP local de Google en Santiago para servicios automotrices.
Arquitectura hub-and-spoke: 9 sitios individuales (spokes) + 1 directorio (hub) que se derivan
leads mutuamente con tracking de identificadores g-XX/t-XX.

### Componentes ya implementados

- Cross-promoción Grúas Cortes en LLANOCAR (g33), Doctor Aut. (g34), Car Wash H&N (g35)
- Tapizado de Volantes en Car Wash H&N (t35)
- Directorio hub: ensantiago.mecanico247.com
- Tracking de leads vía WhatsApp con identificadores

### Pendiente

- Dashboard de monitoreo unificado (ver Estrategia 4)
- Reparto geográfico formal por comuna
- Contratos de exclusividad geográfica con clientes
- Expansión a 20 clientes

### Documentación completa

Ver archivo: metodo-malla-local.docx (15 páginas, 12 secciones)

---

## Estrategia 2: Malla Video (Canal YouTube)

**Estado:** Pendiente de ejecución
**Nombre:** Malla Video
**Dependencias:** Ninguna (se puede empezar ya)
**Tiempo estimado:** 1 semana para setup + ongoing 2 videos/semana

### Concepto

Extender la Malla Local al segundo buscador más grande del mundo: YouTube.
Google NO reemplaza YouTube con AI Overviews porque YouTube es de Google.
Los videos que los mecánicos ya envían se publican con SEO optimizado y se
embeben en las fichas del directorio.

### Por qué funciona

- YouTube es el 2do buscador del mundo (Google lo es 1ro)
- AI Overviews de Google NO afectan YouTube (es su propia plataforma)
- Los videos generan autoridad de marca independiente del SEO web
- Los videos embebidos en fichas del directorio aumentan tiempo en página (SEO signal)
- Contenido evergreen: los tutoriales generan views durante años

### Plan de contenido (6 tipos)

1. **Trabajos reales** — videos que envían los mecánicos (before/during/after)
   - Título SEO: "Cambio de Embrague Toyota Corolla en Santiago — LLANOCAR"
   - Duración: 30-90 segundos
   - Link en descripción: /llanocar-cl-mecanico-a-domicilio

2. **Tutoriales cortos** — contenido evergreen educativo
   - "¿Cómo saber si necesitas cambiar los frenos?"
   - "¿Qué hacer si tu auto no parte en la mañana?"
   - Generan suscriptores que después buscan talleres

3. **Presentación de cada taller** — 1 video por negocio
   - "Mecánico a Domicilio en Pudahuel — LLANOCAR Servicios Automotrices"
   - Embed en la ficha del directorio

4. **Recorridos por comuna**
   - "Mecánicos en San Miguel — Directorio Mecánico247"
   - Link a /search?comuna=san-miguel

5. **Testimonios de clientes reales**
   - Videos de clientes satisfechos enviados por los mecánicos

6. **Tips de mantenimiento estacional**
   - "Prepara tu auto para el invierno en Santiago"
   - "Mantención de verano: aire acondicionado"

### SEO de YouTube (por video)

- Título: keyword + comuna + nombre del taller
- Descripción primera línea: link directo al directorio
- Tags: mecánico, santiago, automotriz, [comuna], [servicio]
- Thumbnail: generado con IA (imagen del trabajo + texto grande + logo)
- Playlists: "Trabajos Realizados", "Tutoriales", "Por Comuna", "Por Taller"

### Integración con directorio

- Cada ficha de negocio tiene un video de YouTube embebido
- Sección "Galería de Videos" en el directorio (últimos videos del canal)
- Videos linkean al directorio en la descripción (backlink YouTube → web)

### Plan de ejecución

| Semana | Acción |
|---|---|
| 1 | Crear canal "Mecánico247 En Santiago" |
| 1 | Subir 5 videos que ya existen (trabajos reales de mecánicos) |
| 2 | Generar thumbnails con IA |
| 2 | Optimizar títulos + descripciones + tags |
| 3 | Embed primer video en ficha de taller en directorio |
| 3-4 | Subir 2 videos/semana consistentemente |
| 5+ | 1 video/semana mínimo |

### Costo

$0. YouTube es gratis. Los videos ya existen. Thumbnails con IA. SEO con IA.

---

## Estrategia 3: Malla Móvil (App + Estrellas de Google)

**Estado:** Pendiente de ejecución
**Nombre:** Malla Móvil
**Dependencias:** Google Business Profile API access (Service Account)
**Tiempo estimado:** PWA 1-2 semanas + app nativa 1-2 meses

### Concepto

Convertir el directorio en una app móvil instalable que muestra las estrellas
y reviews reales de Google Business Profile de cada taller, sincronizadas
cada 24 horas. La app funciona como destino directo (no depende de Google Search).

### Por qué funciona

- Si Google elimina el SERP tradicional (AI Overviews), la app sigue funcionando
- Estrellas reales de Google = credibilidad que ninguna app competidora tiene
- Solo talleres verificados de la Malla Local (calidad sobre cantidad)
- Derivación inteligente: 3 preguntas → taller óptimo
- WhatsApp directo desde la app
- Push notifications para promociones y recordatorios de mantención

### Fases

**Fase 1 — PWA (1-2 semanas, $0)**
- Convertir directorio existente en PWA instalable
- Service worker para offline
- "Agregar a pantalla de inicio" en iOS + Android
- Push notifications vía OneSignal (gratis hasta 10k usuarios)

**Fase 2 — Google Business Profile API (1 semana)**
- Crear Service Account en Google Cloud Console
- Habilitar Google Business Profile API
- Cada taller da acceso al Service Account en su GBP (gestionado por agencia)
- Cron job diario (Cloudflare Workers Cron) consulta GBP API
- Guarda rating + review_count + reviews en D1

**Fase 3 — Frontend estrellas (1 semana)**
- Cards de negocio muestran: "4.8 estrellas (47 reviews)" actualizado
- Ficha de detalle: sección "Reviews de Google" con últimas 5 reviews
- Filtro de búsqueda: ordenar por rating
- Schema: nuevo ALTER TABLE para gbp_rating, gbp_review_count, gbp_place_id

**Fase 4 — Features avanzadas (2-4 semanas)**
- Filtros: comuna + categoría + rating + servicio
- Derivación inteligente (3 preguntas → taller óptimo)
- Login de usuarios (Google OAuth)
- Talleres favoritos
- Historial de contactos
- Recordatorio de mantención por kilometraje

**Fase 5 — App nativa (1-2 meses, ~$25 USD/mes)**
- React Native / Expo
- Publicación en App Store + Google Play
- GPS: talleres cercanos con mapa nativo
- Push notifications nativas
- Login con Google nativo

### Schema D1 necesario (nuevas columnas/tablas)

```sql
ALTER TABLE EnsanMeca_businesses ADD COLUMN gbp_rating REAL;
ALTER TABLE EnsanMeca_businesses ADD COLUMN gbp_review_count INTEGER;
ALTER TABLE EnsanMeca_businesses ADD COLUMN gbp_place_id TEXT;

CREATE TABLE EnsanMeca_reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  business_id INTEGER,
  author TEXT,
  rating INTEGER,
  text TEXT,
  gbp_review_id TEXT UNIQUE,
  created_at TEXT,
  FOREIGN KEY (business_id) REFERENCES EnsanMeca_businesses(id)
);
```

### Cron job (Cloudflare Workers Cron Trigger)

```
Cada 24h a las 03:00 AM:
1. Para cada negocio con gbp_place_id:
   a. Consultar GBP API: GET reviews
   b. Actualizar gbp_rating + gbp_review_count en EnsanMeca_businesses
   c. Insertar reviews nuevas en EnsanMeca_reviews (INSERT OR IGNORE por gbp_review_id)
2. Log de sync en EnsanMeca_settings
```

### Features que hacen la app ÚNICA

1. Estrellas de Google en tiempo real — nadie más en Chile hace esto para mecánicos
2. Solo talleres verificados de la malla — no es directorio abierto, es red curada
3. Videos de trabajos reales — cada ficha tiene YouTube embebido
4. Derivación inteligente — 3 preguntas → match óptimo, no listado plano
5. WhatsApp directo — un click desde la app al taller correcto

### Costo

- Fases 1-4: $0 (Cloudflare + Google APIs + OneSignal free tier)
- Fase 5: ~$25 USD/mes (Expo EAS para build + deploy a stores)

### Lo que se necesita para empezar

1. Crear Service Account en Google Cloud Console (guion paso a paso pendiente)
2. Cada taller debe dar acceso al Service Account en su GBP (agencia lo gestiona)
3. Decidir PWA primero vs app nativa directa (recomendado: PWA primero)

---

## Estrategia 4: Panel247 (Dashboard de Monitoreo)

**Estado:** Pendiente de ejecución
**Nombre:** Panel247
**Dependencias:** Google Cloud Service Account con acceso a Search Console + GA4 + GBP de todos los clientes
**Tiempo estimado:** 7-10 días

### Concepto

Dashboard unificado que muestra datos de Search Console + GA4 + Google Business Profile
de TODOS los clientes en una sola pantalla. Permite ver qué sitio genera más tráfico,
qué keyword cae, qué GBP necesita posts, qué cliente está en riesgo.

### Niveles

**Nivel Básico:** Dashboard estático HTML+JS con datos de Search Console + GA4 de 1 cliente.
**Nivel Intermedio:** Multi-cliente agregado con cron job diario + comparativas.
**Nivel Avanzado:** Tracking de leads (g-XX/t-XX) + GBP + alertas proactivas + IA recomendaciones.

### Stack

- Frontend: Astro estático en Cloudflare Pages
- Backend: Cloudflare Pages Functions
- DB: Cloudflare D1 (métricas_diarias, keywords, alertas)
- Cron: Cloudflare Workers Cron Trigger (03:00 AM diario)
- Auth: Cloudflare Access (Zero Trust, gratis hasta 50 usuarios)
- APIs: Search Console API + GA4 Data API + GBP API

### Lo que se necesita para empezar

1. Google Cloud Console con Service Account
2. Compartir cada propiedad Search Console + GA4 + GBP con el Service Account
3. Subdominio para el panel (sugerido: panel.mundonet.app)
4. Confirmar auth con Cloudflare Access

---

## Resumen de estrategias

| # | Nombre | Estado | Tiempo | Costo | Descripción |
|---|---|---|---|---|---|
| 1 | Malla Local | Documentado + parcialmente implementado | Ongoing | $0 | Hub-and-spoke + cross-promoción + tracking |
| 2 | Malla Video | Pendiente | 1 sem setup + ongoing | $0 | Canal YouTube + SEO + embed en directorio |
| 3 | Malla Móvil | Pendiente | 2-6 sem | $0-$25/mes | PWA/app con estrellas reales de Google |
| 4 | Panel247 | Pendiente | 7-10 días | $0 | Dashboard multi-cliente Search Console + GA4 + GBP |

### Orden recomendado de ejecución

1. **Panel247** — sin datos, no puedes optimizar. Prioridad 1.
2. **Malla Video** — videos ya existen, solo subir con SEO. Quick win.
3. **Malla Móvil** — requiere GBP API access. Después del dashboard.
4. **Malla Local expansión** — captar más clientes con datos del dashboard.

---

## Credenciales y acceso

- **Cloudflare account:** bboymak3 (6fc12c9a89723c0039cf189380c0b02f)
- **GitHub:** bboymak3/mecanico247-en-santiago
- **D1:** generico_db (uuid 38dd85ba-03dc-4937-af19-4d1c41a18f27)
- **R2:** ensan-meca-images
- **Google verification:** DRW4YFTfGjr1XCCprRbvBijLe0C12533-CdghNfldL0 y juTsKKR20atWQtpwhtCsQ987A6J5JRT0PkDYAgipjfQ (ambos meta tags en la home)
- **Google Analytics:** G-KBV8M0TFFV (pendiente configurar)
- **GTM:** pendiente

---

_Última actualización: Diciembre 2026_
_Autor: soluciones360_

## Botón "atrás" y sitemap
- `js/backnav.js`: en fichas y paneles, cerrar una foto ampliada o ventana con "atrás" da un paso atrás sin salir de la página; en el inicio (`/`) pide confirmar "¿Seguro que deseas salir de la aplicación?" (Salir / No salir).
- `/sitemap.xml` se arma desde D1 en cada petición: negocios aprobados, logo, banner, galería y fotos de productos (también bajo `/marketplace`) más las páginas estáticas del generador. Lo nuevo aparece solo.

## Indexación (Search Console)
- `robots.txt` permite las lecturas públicas de `/api/` (businesses, products, categories, comunas, home-data, reviews, serve, images) para que Google pueda renderizar fichas y productos; sigue bloqueando `/admin`, `/cuenta`, `/api/auth` y `/api/upload`.
- `functions/search/index.js` sirve `/search` con 200 (Pages lo redirigía a `/search/`).
- Las fichas y `/marketplace` traen contenido visible desde el servidor (nombre, descripción, teléfono, productos), y el JSON-LD usa imágenes públicas (`/images`, `/img`) en vez de `/api/serve`.
