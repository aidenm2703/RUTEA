# RUTEA — Bitácora de Naturaleza

## Ampliación de datos externos (implementación en curso)

El backend incorpora el servicio `exploreDataService` y el controlador `exploreData.controller.js` para fechas festivas, eventos naturales, guías de destino, servicios cercanos, cálculo solar, conservación, áreas protegidas y cantos de aves. Sus rutas viven bajo `/api/explore/`; las llamadas remotas se realizan en servidor, pasan por caché externa y bitácora `integration_logs`, y el middleware entrega una respuesta JSON con estado `error` ante fallos no recuperables. `/api/explore/status` expresa la configuración requerida y no promete disponibilidad real.

Fuentes añadidas: Nager.Date para feriados de Costa Rica; NASA EONET, recortado a la caja geográfica costarricense y rotulado como información, no pronóstico; Wikivoyage/Wikipedia con CC BY-SA y enlace; Overpass con atribución © OpenStreetMap; IUCN Red List v4, Protected Planet v4 y Xeno-canto v3 bajo token opcional. El cálculo de salida y puesta de sol se ejecuta localmente sin una API externa. Para claves opcionales ausentes, IUCN, Protected Planet y Xeno-canto responden `not_configured`.

Variables nuevas documentadas en `backend/.env.example`: URLs de Nager.Date, NASA EONET, Wikivoyage, Wikipedia, Unsplash y Pexels, junto con claves opcionales IUCN, Protected Planet, Xeno-canto, Unsplash y Pexels, opciones VAPID y OAuth de Google. El archivo local contiene URL/base y clave de Unsplash y las tres variables VAPID; Pexels tiene URL pero no clave, y Google OAuth tiene la bandera pero no `GOOGLE_CLIENT_ID`. Las credenciales científicas de IUCN, Protected Planet y Xeno-canto no están configuradas. Estas comprobaciones solo registran presencia, nunca el valor.

Estado: A1-A5 y A7-A9 estan en backend; guia/servicios cercanos aparecen en ficha y Biodiversidad presenta conservacion/cantos. Unsplash utiliza clave y URL del entorno; Pexels necesita su clave. Los agentes preguntale, itinerario, planificador y maleta reciben contexto nuevo. Google Identity verifica ID tokens con google-auth-library y requiere GOOGLE_OAUTH_ENABLED + GOOGLE_CLIENT_ID; falta el Client ID local, por eso no se muestra el boton. VAPID esta conectado con web-push, suscripciones y controles en Viajes; falta job de recordatorios 24 h/2 h. Pendiente: capas de mapa de eventos/areas y bloques B1-B5. Xeno-canto bloqueo la documentacion oficial; validar endpoint y terminos antes de produccion.
Calendario y Google: cada viaje tiene calendario mensual/semanal para asignar paradas por dia. GET /api/trips/:id/export.ics crea un evento de dia completo por parada, valida pertenencia al usuario y se importa manualmente desde Google Calendar > Configuracion > Importar y exportar. No es sincronizacion bidireccional. Para OAuth Calendar se necesitan GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, consentimiento de la app y scopes de Calendar; ambos IDs faltan en el entorno actual.
Panel administrativo: el acceso aparece solo a sesiones con rol admin y centraliza integraciones, moderacion y auditoria. El CRUD integral de usuarios, lugares, glosario, insignias y viajes aun no esta implementado; no se asignan roles desde el cliente ni se crea un admin con una clave compartida.

## Resumen para presentar

**RUTEA** es una aplicación web para descubrir Costa Rica y organizar viajes con información turística, cultural y natural acompañada de sus fuentes. Reúne un catálogo propio de lugares, mapas, agendas de eventos, observaciones de biodiversidad, planificación de rutas, un pasaporte digital y herramientas de comunidad. Ocho agentes especializados y cuatro capacidades de IA extendidas ayudan a consultar esa información usando Gemini y datos del backend.

**Problema que atiende:** la información para preparar una visita suele estar dispersa entre catálogos, mapas, agendas, organismos públicos y fuentes científicas. RUTEA la reúne en una experiencia donde se puede explorar, comparar, planear y guardar lo visitado.

**Usuarios principales:** viajeros que buscan y planifican destinos; moderadores que revisan contenido de la comunidad; auditores que consultan bitácoras; y administradores que operan el sistema.

**Propuesta de valor:** conectar fuentes diversas y herramientas de planificación con una bitácora personal que acompaña a la persona desde que busca un destino hasta que recuerda la visita.

## Objetivos y alcance

- Reunir lugares, actividades, naturaleza y cultura de las siete provincias.
- Ofrecer filtros por provincia/cantón, categoría, accesibilidad, servicios, horarios, precio, fotos y otros atributos documentados.
- Combinar fuentes públicas y comerciales mediante el backend, sin exponer claves privadas al navegador.
- Ayudar a crear itinerarios, estimar tiempo y costo, preparar equipaje y consultar el contexto del destino.
- Permitir guardar visitas, sellos, insignias, reseñas, favoritos y viajes.
- Crear una comunidad con privacidad, moderación, solicitudes de corrección y controles por rol.
- Usar agentes de IA con funciones delimitadas, asignación de Gemini por dominio, registro de ejecuciones y reducción de datos personales.

## Recorrido de una persona

1. Inicia sesión y entra al catálogo o al mapa.
2. Busca un lugar, aplica filtros y abre su ficha con fuentes, detalles y fotos.
3. Consulta eventos, biodiversidad, clima, avisos, tipo de cambio o combustible según su viaje.
4. Pide ayuda a un agente o prepara un viaje con paradas, fechas, gastos y equipaje.
5. Registra la visita en su pasaporte, consigue sellos/insignias y, si lo desea, escribe una reseña o comparte contenido con los controles de privacidad disponibles.

## Arquitectura y conexión de componentes

```mermaid
flowchart LR
  Browser[React + Vite<br/>navegador] -->|/api con token JWT| Express[Express<br/>rutas y controladores]
  Express --> MW[Middlewares<br/>JWT · roles · validación · privacidad · errores]
  MW --> Services[Servicios de dominio<br/>agentes · rutas · eventos · clima · biodiversidad]
  Services --> DB[(PostgreSQL<br/>esquema rutea)]
  Services --> Cache[Caché externa y bitácoras]
  Services --> Gemini[Gemini<br/>3 credenciales por dominio]
  Services --> Maps[Google Places · Google Routes · MapTiler]
  Services --> Open[OpenRouteService · OpenTripMap · Overpass]
  Services --> Science[iNaturalist · GBIF · Wikidata · eBird]
  Services --> Public[Open-Meteo · Hacienda · RECOPE · MCJ · Bomberos]
  N8N[n8n] -->|webhooks con INTERNAL_API_KEY| Express
```

En desarrollo, Vite sirve la interfaz y reenvía `/api` al backend local. En producción, el frontend debe apuntar a la URL publicada del backend. El backend carga configuración, verifica sesión y rol, ejecuta la lógica del dominio, consulta PostgreSQL y/o fuentes externas, registra la integración cuando aplica y devuelve JSON al navegador.

### Capas del backend

| Capa | Responsabilidad | Ubicación principal |
|---|---|---|
| Arranque y composición | Carga el entorno, crea la base, registra servicios y monta Express. | `backend/src/server.js`, `backend/src/demo.js`, `backend/src/app.js` |
| Configuración | PostgreSQL, descifrado local DPAPI y requisitos de integración. | `backend/src/config/` |
| Rutas | Declara endpoints, validación, límites y controles de acceso. | `backend/src/routes/` |
| Controladores | Coordina operaciones de cuenta, catálogo, gobernanza, clima, tipo de cambio y social. | `backend/src/controllers/` |
| Modelos y repositorios | Consultas parametrizadas y acceso a tablas. | `backend/src/models/`, `backend/src/repositories/` |
| Middlewares | JWT, roles, API key interna, validación, privacidad, errores y promesas. | `backend/src/middlewares/` |
| Servicios | Reglas de negocio, caché y llamadas a proveedores externos. | `backend/src/services/` |

Los módulos nuevos suelen seguir `ruta → controlador → modelo/servicio`. Algunas rutas históricas mantienen consultas SQL y coordinación de negocio dentro del router; la separación completa de esas rutas es una mejora pendiente.

## Qué contiene el repositorio

| Ruta | Contenido |
|---|---|
| `Frontend/` | Aplicación React, estilos, componentes, mapas y medios. Vite es el servidor de desarrollo. |
| `backend/src/` | API Express, configuración, controladores, middlewares, modelos, repositorios, rutas, servicios y agentes. |
| `backend/test/` | Pruebas Jest de autenticación, integraciones, gobernanza, expansión, privacidad y fotos. |
| `database/` | Esquema inicial, datos semilla, migraciones y ampliaciones del catálogo, pasaporte, comunidad y viajes. |
| `n8n/` | Tres workflows exportados y guía para conectarlos con la API. |
| `docs/` | Auditoría de integraciones, guía de claves locales, marca, diseño y documentos del curso. |
| `contexto.md`, `requisitos.md` | Contexto, especificación y alcance esperado. |
| `proyecto.md` | Resumen técnico y guion base para presentar RUTEA. |

## Interfaz: módulos visibles

- **Inicio y cuenta:** portada, registro/inicio de sesión, confirmación de correo y recuperación.
- **Explorar:** catálogo y mapa; filtros, búsqueda, fotos, fichas completas, comparación y cómo llegar.
- **Google Places:** búsqueda externa de lugares y detalles/fotos cuando Google los devuelve.
- **Biodiversidad:** observaciones con fotografías de iNaturalist, registros de GBIF y avistamientos de eBird.
- **Eventos:** actividades del catálogo local, agenda cultural y proveedores configurados.
- **Glosario:** términos de viaje, naturaleza, comida y expresiones costarricenses.
- **Agentes:** ocho agentes requeridos, especialistas y orquestador.
- **Viajes:** itinerarios, paradas, calendario, estimación de rutas/combustible, gastos y equipaje.
- **Pasaporte y sellos:** visitas, insignias visuales, retos y preferencias.
- **Comunidad:** rutas y fotos compartidas, correcciones del catálogo, reclamos de negocios y moderación.
- **Opiniones y favoritos:** reseñas, favoritos, reportes y recomendaciones.
- **Resumen anual:** estadísticas personales y compartidas según privacidad.
- **Moderación y auditoría:** herramientas disponibles según el rol.
- **Ayuda y páginas informativas:** explicación del producto y páginas legales del frontend.

La navegación se conserva en la URL como `#vista=...`; la sesión se guarda en `sessionStorage` y la interfaz envía el token al backend mediante `Authorization: Bearer ...`.

## API del backend

El montaje central está en `backend/src/app.js`. Los recursos bajo `/api` usan la autenticación configurada por el servidor; los permisos se vuelven a comprobar en el backend.

| Prefijo | Funciones principales |
|---|---|
| `GET /health` | Estado del proceso; no prueba todos los proveedores externos. |
| `/api/auth` | Registro, login, desafíos, verificación y recuperación de cuenta. |
| `/api/me` | Perfil, preferencias, pasaporte/visitas, recomendaciones, amistades y resumen anual. |
| `/api/catalog` | Provincias, cantones, fichas y glosario. |
| `/api/reviews` | Reseñas, favoritos, reportes, recomendaciones y moderación. |
| `/api/community` | Rutas, fotos, correcciones, reclamos de negocios y cola de moderación. |
| `/api/trips` | Viajes, paradas, optimización, gastos, equipaje, combustible y estimación de ruta. |
| `/api/agents` | Catálogo, permisos por rol y ejecución limitada por frecuencia. |
| `/api/explore` | Estado de integraciones, eventos, biodiversidad, lugares, geocodificación, fotos, mapas, avisos, sismos y capas SNIT. |
| `/api/weather` | Pronóstico y calidad del aire. |
| `/api/exchange-rate` | Tipo de cambio, almacenamiento y actualización interna. |
| `/api/google-places`, `/api/places` | Búsqueda de lugares, detalles y resolución de fotografías. |
| `/api/governance` | Bitácoras de agentes/integraciones y solicitudes de baja según el rol. |

Endpoints de exploración: `/api/explore/status`, `/events`, `/biodiversity`, `/nearby`, `/proximity`, `/geocode`, `/place-photo`, `/tiles/:z/:x/:y`, `/safety`, `/earthquakes`, `/snit-layers` y `/weather-destinations`.

## Los ocho agentes requeridos

Los ocho agentes están registrados en `backend/src/services/agents/registered.js`, se ofrecen desde la API y la interfaz, y sus permisos se validan por rol. Cada uno tiene propósito y contexto propios. Un servicio común gestiona selección de modelo, límite de frecuencia, registro de uso y llamada a Gemini.

| Agente | ID | Función y contexto | Acceso |
|---|---|---|---|
| Pregúntale a RUTEA | `preguntale` | Responde consultas de viaje y destinos. Recupera lugares y glosario con búsqueda semántica/léxica y cita el contexto disponible. | Viajero, administrador |
| Planificador de itinerarios | `itinerario` | Organiza destinos y etapas usando catálogo, coordenadas, rutas, clima y contexto del viaje. | Viajero, administrador |
| Asistente de accesibilidad | `accesibilidad` | Explica atributos documentados y marca como desconocida la información que falta. | Viajero, administrador |
| Maleta y clima | `maleta` | Sugiere equipaje a partir de actividades, pronóstico y elevación cuando existen datos. | Viajero, administrador |
| Presupuesto y gastos | `presupuesto` | Presenta partidas y estima costos con tipo de cambio y precios de combustible disponibles. | Viajero, administrador |
| Moderador de reseñas | `moderacion` | Sugiere una clasificación; la decisión final corresponde al rol humano autorizado. | Moderador, administrador |
| Recuerdos y diario | `recuerdos` | Ayuda a redactar una bitácora con visitas/notas suministradas, sin inventar experiencias. | Viajero, administrador |
| Cumplimiento y privacidad | `privacidad` | Identifica categorías de datos sensibles y sugiere redacción; minimiza texto antes de enviarlo al proveedor. | Auditor, administrador |

## Especialistas y coordinación de Gemini

Además de los ocho agentes, la experiencia extendida ofrece cuatro capacidades: **Explorador**, **Eventos**, **Planificador** y **Orquestador**. El orquestador clasifica la petición, activa uno o dos especialistas pertinentes y sintetiza sus respuestas. No reemplaza a los ocho agentes requeridos.

| Credencial Gemini | Agentes asignados |
|---|---|
| Explorador | `preguntale`, `accesibilidad`, `recuerdos`, especialista `explorador` |
| Eventos | `moderacion`, `privacidad`, especialista `eventos` |
| Planificador | `itinerario`, `maleta`, `presupuesto`, especialista `planificador`, `orquestador` |

Las claves se cargan desde el entorno y se deduplican; tres entradas idénticas no crean tres credenciales ni cuotas. No se rotan claves entre agentes para eludir cuotas. Si una asignación no está disponible, el backend usa la clave principal.

## Inventario de APIs y conexiones

El backend lee las variables indicadas. `backend/.env.example` contiene nombres y ejemplos sin secretos. “Configurada” significa que las variables requeridas están presentes; no garantiza cuota, permisos del plan, disponibilidad del proveedor ni éxito de una llamada en vivo. Las respuestas externas pueden dar error, datos vacíos o resultados cacheados.

### IA, mapas, lugares y rutas

| Servicio | Variables | Uso dentro de RUTEA |
|---|---|---|
| Gemini / Google AI Studio | `GEMINI_API_KEY`, `GEMINI_MODEL`; opcionales por dominio: `GEMINI_API_KEY_EXPLORER`, `GEMINI_API_KEY_EVENTS`, `GEMINI_API_KEY_PLANNER` | Respuestas de agentes, especialistas y sugerencias de moderación. La clave se envía desde el backend, no desde el navegador. |
| Google Places API New | `GOOGLE_PLACES_API_KEY` | Búsqueda y detalles de lugares, fotos y enriquecimiento de fichas. Las fotos conservan atribución. |
| Google Routes API New | `GOOGLE_ROUTES_API_KEY` | Ruta de conducción entre dos puntos con distancia/duración; usa `X-Goog-Api-Key`. |
| OpenRouteService | `OPENROUTESERVICE_API_URL`, `OPENROUTESERVICE_API_KEY` | Rutas de conducción, caminata, bicicleta y perfil accesible; consume el URL configurado y envía la clave en `Authorization`. |
| OSRM público | Sin clave propia | Alternativa de conducción cuando los proveedores anteriores no responden. |
| Estimación geodésica | Sin API | Última alternativa: Haversine ajustado con factores estimados, marcado como estimación. |
| OpenTripMap | `OPENTRIPMAP_API_URL`, `OPENTRIPMAP_API_KEY` | Atractivos y lugares cercanos para exploración y contexto de agentes. |
| MapTiler | `MAPTILER_API_URL`, `MAPTILER_API_KEY` | El backend sirve mosaicos del mapa sin exponer la clave al cliente; OpenStreetMap sirve de respaldo. |
| Open-Elevation | Sin clave propia | Elevación aproximada para dar contexto a la preparación de equipaje. |
| Turf.js | Dependencia local | Distancia por radio, proximidad geográfica y heurística para ordenar paradas. |

### Eventos, biodiversidad y cultura

| Servicio | Variables | Uso dentro de RUTEA |
|---|---|---|
| eBird | `EBIRD_API_URL`, `EBIRD_API_KEY` | Observaciones recientes por coordenadas o para Costa Rica; envía `X-eBirdApiToken`. |
| iNaturalist | `INATURALIST_API_URL` | Observaciones con foto, taxón, fecha, atribución y enlace. |
| GBIF | `GBIF_API_URL` | Registros científicos, conteo, localidad y enlace de ocurrencia. |
| Wikidata SPARQL | `WIKIDATA_API_URL` | Contexto de lugares y patrimonio. |
| Overpass / OpenStreetMap | `OVERPASS_API_URL` | Elementos geográficos y datos comunitarios de accesibilidad y alrededores cuando existen. |
| ChepeTown — publicaciones | `CHEPETOWN_EVENTS_API` | Feed público consultado directamente, sin API key. |
| ChepeTown — Tribe | `CHEPETOWN_TRIBE_API` | Feed público de eventos, sin API key. |
| CulturaCR | `CULTURACR_EVENTS_API` | Feed público de agenda cultural, sin API key. |
| MCJ | `MCJ_DATA_URL` | Agenda cultural del Ministerio, transformada al formato común de eventos. |
| Ticketmaster | `TICKETMASTER_API_KEY` | Fuente opcional de eventos/boletos; vacía no impide usar agenda local y feeds públicos. |
| Flickr | `FLICKR_API_URL`, `FLICKR_API_KEY` | Fuente opcional de fotos adicionales con atribución. |
| Wikimedia/Wikipedia | URLs públicas, sin clave propia | Respaldo de imágenes/contenido cuando no hay una foto adecuada en otras fuentes. |

El servicio de eventos normaliza formatos distintos, elimina duplicados por título/fecha y filtra por fecha, provincia, cantón, categoría y características. `configured` en el estado global indica que hay URL; `active`, `cached` o `error` en la respuesta de eventos describe el resultado del proveedor.

### Clima, economía, seguridad y datos abiertos

| Servicio | Variables | Uso dentro de RUTEA |
|---|---|---|
| Open-Meteo Forecast | `OPEN_METEO_URL` | Pronóstico por coordenadas/cantón para vistas y agentes de viaje. |
| Open-Meteo Air Quality | `OPEN_METEO_AIR_URL` | Calidad del aire que complementa el contexto de destino. |
| Hacienda Costa Rica | `HACIENDA_TC_URL` | Tipo de cambio USD/CRC; valida la respuesta y puede conservar el último dato correcto. |
| RECOPE | `RECOPE_DATA_URL` | Precios de combustible para estimar presupuesto. |
| Bomberos de Costa Rica | `BOMBEROS_DATA_URL` | Avisos públicos para contexto de seguridad y planificación. |
| USGS | Endpoint público fijo, sin clave | Sismos recientes en Costa Rica, cacheados y descritos como información, nunca como pronóstico. |
| SNIT | `SNIT_GEOJSON_LAYERS` | Lista JSON opcional de hasta ocho capas GeoJSON públicas HTTPS que pueden superponerse al mapa. |

### Correo y automatización

| Servicio | Variables | Uso |
|---|---|---|
| Brevo SMTP | `BREVO_SMTP_HOST`, `BREVO_SMTP_PORT`, `BREVO_SMTP_USER`, `BREVO_SMTP_KEY`, `MAIL_FROM` | Verificación y recuperación de cuenta mediante SMTP con STARTTLS. La clave sola no basta: también se necesita usuario SMTP y remitente verificado. |
| n8n | `N8N_WEBHOOK_URL`, `INTERNAL_API_KEY` | Webhook de bienvenida, actualización programada del tipo de cambio y confirmación de baja. Los endpoints internos exigen la clave. |

## Configuración de entorno y secretos

`backend/src/config/loadEnv.js` carga, por orden, `backend/.env`, `backend/env/.env.dpapi`, `backend/env/.env` y el formato legado `backend/env/claves.env`. Usa `dotenv.parse`, acepta espacios alrededor del valor y no filtra variables nuevas por esquema. Las variables no vacías ya definidas por el sistema conservan prioridad.

En este equipo, `backend/env/.env.dpapi` está protegido con **DPAPI de Windows para el usuario actual**. El backend lo descifra solo en memoria al iniciar; el proceso debe ejecutarse con la misma cuenta de Windows que cifró el archivo. `backend/scripts/secure-env.ps1` contiene las acciones de protección y edición local. `backend/env/` está excluida de Git.

Variables de servidor y base que se configuran según el entorno: `DATABASE_URL`, `JWT_SECRET`, `PORT`, `PUBLIC_APP_URL`, `INTERNAL_API_KEY`, `ALLOW_DEMO_REGISTRATION`, `REQUIRE_EMAIL_VERIFICATION`, `RUTEA_DEMO_DATA_DIR` y `RUTEA_INDEX_CATALOG_EMBEDDINGS`. Nunca se copian valores secretos a este documento ni a Git.

## Datos y persistencia

La base relacional es PostgreSQL, esquema `rutea`; la demo local usa PGlite persistente en la ruta de `RUTEA_DEMO_DATA_DIR`. Las semillas y migraciones están en `database/`.

| Dominio | Ejemplos de tablas |
|---|---|
| Ubicaciones y conocimiento | `provinces`, `cantons`, `places`, `place_links`, `glossary` |
| Cuenta y pasaporte | `users`, `auth_challenges`, `visits`, `badges`, `user_preferences` |
| Opiniones y comunidad | `reviews`, `review_reports`, `favorites`, `shared_routes`, `community_photos`, `friendships` |
| Viajes | `trips`, `trip_stops`, `trip_expenses`, `packing_items` |
| Eventos y economía | `events`, `fuel_prices`, `exchange_rates` |
| Integración y búsqueda | `integration_logs`, `external_cache`, `ai_agent_runs`, `catalog_embeddings` |
| Gobernanza | `account_removals`, `year_review_shares` y datos de consentimiento/cuenta |

Las consultas SQL usan parámetros. Las cachés reducen llamadas repetidas; varios servicios pueden conservar el último resultado válido si una consulta externa falla.

## Seguridad, privacidad y gobernanza

- Contraseñas protegidas con bcrypt; sesiones JWT firmadas y de duración limitada.
- El backend comprueba usuario y rol; ocultar una opción en la interfaz no reemplaza esa comprobación.
- Consultas parametrizadas, validación de entradas, límites de frecuencia y manejo central de errores.
- `privacyScanner` busca patrones comunes de correo, teléfono e identificación en reseñas y aportes comunitarios antes de guardarlos.
- Las fotos comunitarias tienen niveles de visibilidad; las respuestas respetan privacidad y autorización.
- La bitácora de agentes guarda proveedor, estado, uso y duración, no el texto completo de entrada/salida.
- Auditoría de agentes e integraciones disponible para auditor/administrador.
- Rutas para desafíos de correo, aceptación de términos y baja de cuenta.
- Claves de proveedor se usan desde el backend; el navegador nunca recibe el archivo de entorno.

## Automatizaciones n8n

Se entregan tres workflows en `n8n/`:

| Flujo | Activación | Conexión |
|---|---|---|
| `bienvenida.json` | Webhook `rutea-bienvenida` | Recibe metadatos de onboarding; el correo lo envía el backend con Brevo cuando está configurado. |
| `tipo-cambio.json` | Programación diaria, hora Costa Rica | Llama al endpoint interno, que consulta Hacienda y guarda el valor. |
| `baja.json` | Webhook `rutea-baja-confirmada` | Recibe confirmación después de validación, baja y registro de la operación en Express. |

Los workflows usan Bearer con `INTERNAL_API_KEY`. `N8N_WEBHOOK_URL` configura bienvenida. Para que corran en cada entorno hay que importarlos, vincular credenciales y activarlos; la presencia de los JSON no demuestra que una instancia productiva esté activa.

## Cómo ejecutar y verificar

1. Instala dependencias en `backend/` y `Frontend/` con `npm ci`.
2. Configura el entorno en `backend/.env` o cifra las claves localmente con el script DPAPI en Windows.
3. Inicia el backend demo desde `backend/`: `npm run demo`.
4. Inicia Vite desde `Frontend/`: `npm run dev`.
5. Abre la URL mostrada por Vite; en la configuración local habitual es `http://127.0.0.1:5173`.
6. Usa `GET /health` para comprobar que responde el proceso. Reinicia el backend después de cambiar el entorno.

El servidor normal (`npm start`) requiere `DATABASE_URL`; la demo (`npm run demo`) usa PGlite. En producción se configura PostgreSQL y se aplican las migraciones según `backend/README.md`.

Comandos de verificación: `npm test` en `backend/`; `npm run lint` y `npm run build` en `Frontend/`. Un estado “configurado” solo confirma variables presentes; el dato en vivo depende de conectividad, credenciales válidas, cuotas y permisos del proveedor.

## Estado actual y límites conocidos

- Brevo necesita usuario SMTP y remitente además de su clave. Ticketmaster y Flickr son fuentes opcionales.
- Una integración puede estar configurada y aun así devolver error o cero resultados. eBird puede no tener observaciones para un filtro o ubicación.
- Las rutas usan Turf y proveedores externos; todavía no hay índices PostGIS ni optimizador global de itinerarios. El ordenamiento de paradas es heurístico.
- El RAG local cubre catálogo y glosario; guarda embeddings en JSONB y usa búsqueda léxica de respaldo. No depende de pgvector ni incluye todos los documentos del proyecto.
- La moderación combina herramientas automáticas y revisión humana. El detector de datos personales reconoce patrones frecuentes, no toda información sensible.
- Se debe completar despliegue, dominio/HTTPS, respaldos, monitoreo, costos y evidencia de pruebas públicas antes de afirmar que producción está publicada.
- Solicitudes/reclamos de negocio, administración avanzada de catálogo y algunas operaciones del anteproyecto tienen alcance parcial; consultar `contexto.md` y `requisitos.md` para la matriz detallada.

## Guion sugerido para una demostración

1. Presentar el problema: la información para viajar está distribuida en varias fuentes.
2. Filtrar el catálogo, abrir una ficha, mostrar procedencia/fotos y ubicarla en el mapa.
3. Consultar biodiversidad o eventos para mostrar fuentes especializadas.
4. Crear un viaje, añadir paradas y explicar rutas, clima, tipo de cambio y combustible.
5. Consultar un agente y enseñar cómo el orquestador deriva la petición a especialistas.
6. Registrar una visita, mostrar el sello/insignia y explicar la privacidad de un aporte comunitario.
7. Cerrar con arquitectura, roles, seguridad y automatizaciones n8n.

**Frase de cierre:** RUTEA conecta datos, planificación y memoria personal para convertir la exploración de Costa Rica en un recorrido que se descubre, organiza y recuerda.

## Documentos relacionados

- [`contexto.md`](contexto.md): contexto y decisiones de diseño.
- [`requisitos.md`](requisitos.md): requisitos funcionales, técnicos y de entrega.
- [`README.md`](README.md): instrucciones generales.
- [`backend/README.md`](backend/README.md): ejecución, migraciones y backend.
- [`docs/auditoria-integraciones.md`](docs/auditoria-integraciones.md): variables, integraciones y pendientes operativos.
- [`docs/seguridad-claves-locales.md`](docs/seguridad-claves-locales.md): cifrado DPAPI y edición local del entorno.
- [`n8n/README.md`](n8n/README.md): importación y activación de workflows.
