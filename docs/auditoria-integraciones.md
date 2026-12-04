# Auditoría de carga e integraciones

## Auditoría ampliada de nuevas fuentes — 4 de diciembre de 2026

Corrección de auditoría: en una comprobación segura de nombres y presencia del `.env` local se encontró `UNSPLASH_ACCESS_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, las URLs Nager/EONET/Wikivoyage/Wikipedia/Unsplash/Pexels y `GOOGLE_OAUTH_ENABLED`. No se imprimieron valores. No están `PEXELS_API_KEY`, `GOOGLE_CLIENT_ID`, ni las claves IUCN/Protected Planet/Xeno-canto. El informe previo que decía que faltaban Unsplash y VAPID fue incorrecto.
Inicio Google: backend usa Google Auth Library y comprueba firma/audiencia/emisor/vencimiento/email verificado. Google OAuth permanece apagado en la UI mientras falte GOOGLE_CLIENT_ID. La cuenta nueva requiere aceptar terminos, y los usuarios nuevos conservan rol viajero. database/google-oauth.sql se aplica en demo PGlite y permite vincular correo verificado. La vista /#vista=admin solo aparece con role=admin y resume APIs/moderacion/auditoria; el CRUD total aun falta. No se crea cuenta fija admin@gmail.com con 12345678: esa clave tiene 8 caracteres, la politica actual exige 12 y una credencial universal seria un acceso privilegiado compartido.

El servicio `backend/src/services/exploreDataService.js` agrega caché y `integration_logs` para Nager.Date, NASA EONET, Wikimedia/Wikivoyage, Overpass, IUCN Red List, Protected Planet y Xeno-canto. Ahora consume las URLs `NAGER_DATE_API_URL`, `NASA_EONET_API_URL`, `WIKIVOYAGE_API_URL`, `WIKIPEDIA_API_URL` y `WIKIMEDIA_USER_AGENT`. `/api/explore/sun` no hace llamadas externas. La ficha y Biodiversidad ya muestran partes de esos resultados; eventos naturales aún no se pintan como capa del mapa. Los fallos llegan como JSON `{ status: "error", error }` mediante el manejador común.

| Función | Endpoint | Variables | Situación y límites |
|---|---|---|---|
| Feriados CR | `GET /api/explore/holidays?year=&from=&to=` | Ninguna | Nager.Date, cacheado 30 días por año. |
| Eventos naturales | `GET /api/explore/natural-events?days=&status=open` | Ninguna | NASA EONET, 1–365 días, caja aproximada CR; datos informativos, no pronóstico. |
| Guía | `GET /api/explore/destination-guide?q=` | `WIKIMEDIA_USER_AGENT` | Wikivoyage y fallback Wikipedia; atribución CC BY-SA y URL fuente. Se muestra en ficha y da contexto a `preguntale`. |
| Servicios cercanos | `GET /api/explore/nearby-services?lat=&lng=&radius=&types=` | `OVERPASS_API_URL` | Lista blanca, radio 100–5000 m, tope 60, © OpenStreetMap. |
| Sol y luna | `GET /api/explore/sun?lat=&lng=&date=` | Ninguna | Cálculo local aproximado; zona America/Costa_Rica. Falta librería suncalc y cálculos lunares completos. |
| Conservación | `GET /api/explore/conservation-status?taxon=` | `IUCN_API_TOKEN` | Implementa la API v4 con Bearer y caché de 7 días. Token ausente → `not_configured`. Uso sujeto a términos IUCN; confirmar permisos del proyecto. |
| Áreas protegidas | `GET /api/explore/protected-areas?lat=&lng=&q=` | `PROTECTED_PLANET_API_KEY` | API v4 con Bearer, resultado CR paginado y geometría; revisar términos no comerciales y validar punto/cercanía en UI. |
| Cantos | `GET /api/explore/bird-sounds?species=&country=` | `XENO_CANTO_API_KEY` | Hasta 3 resultados con autor, licencia, tipo, calidad y URL; reproductor visible en Biodiversidad. La documentación oficial fue inaccesible por bloqueo antibot durante esta sesión; confirmar versión/consulta con el proveedor antes de producción. |

Documentacion oficial: Protected Planet API v4 autentica con Bearer; IUCN Red List API v4 requiere token y cita. Xeno-canto no pudo verificarse directamente. /api/explore/place-photo utiliza la clave y URL configuradas de Unsplash, mantiene el hotlink, credito y enlace de fuente; intenta Pexels despues de catalogo/Google/Wikimedia si se configura su clave. VAPID esta conectado con web-push, migracion rutea.push_subscriptions y controles para activar/desactivar desde Viajes. Falta job programado para avisos 24 h/2 h.

Las pruebas iniciales del servicio nuevo cubren caché Nager, filtrado geográfico EONET, respuesta vacía Wikimedia, cálculo solar, degradación de secretos opcionales y error remoto. Falta completar matrices de éxito/vacío/error/caché para cada fuente y pruebas de endpoints.

Fecha: 4 de diciembre de 2026.

## Carga de variables

El arranque carga primero `backend/.env`, después `backend/env/.env.dpapi` y, por compatibilidad, los archivos de entorno antiguos. `dotenv.parse` interpreta espacios alrededor del valor (`CLAVE= valor`) y no hay un esquema Zod/Joi que descarte variables nuevas. Las variables heredadas del sistema siguen teniendo prioridad si contienen un valor; una variable definida pero vacía se completa desde el archivo local.

Se corrigió la línea de Google Routes que tenía un valor sin nombre: ahora queda como `GOOGLE_ROUTES_API_KEY` en el archivo local cifrado. El servicio consume esa variable en `routingService.js` y envía la cabecera `X-Goog-Api-Key`.

## Estado de configuración local

El estado se calculó leyendo el `.env` cifrado sin mostrar secretos. `configurado` significa que las variables requeridas están presentes; no garantiza que el proveedor externo responda, que la clave conserve cuota o que el plan habilite el endpoint.

| Integración | Resultado | Uso en RUTEA |
|---|---|---|
| Google Places y Google Routes | Configuradas | Búsqueda/fotos de lugares y cálculo de ruta |
| Gemini | 3 credenciales distintas; explorador, eventos y planificador | Agentes y orquestador |
| OpenRouteService | Configurada | Rutas alternativas y perfiles de movilidad |
| OpenTripMap | Configurada | Atractivos y lugares cercanos |
| MapTiler | Configurada | Proxy de mosaicos del mapa |
| eBird | Configurada | Observaciones; usa `X-eBirdApiToken` |
| ChepeTown, Tribe y CulturaCR | Las 3 URLs configuradas | Feeds sin API key desde `eventsService.js` |
| iNaturalist, GBIF y Wikidata | URLs configuradas | Biodiversidad y contexto de lugares |
| Open-Meteo y calidad del aire | URLs configuradas | Pronóstico y calidad del aire |
| Overpass | URL configurada | Datos de mapas y accesibilidad |
| Hacienda, RECOPE, MCJ y Bomberos | URLs configuradas | Tipo de cambio, combustible, eventos y avisos |
| Brevo SMTP | Incompleta | Tiene clave; faltan `BREVO_SMTP_USER` y `MAIL_FROM` |
| Ticketmaster y Flickr | Sin configurar | Sus claves están vacías; ambas fuentes son opcionales |

## Causas de los estados incorrectos

- `backend/src/config/loadEnv.js` originalmente no leía `backend/env/.env`; solo cargaba `backend/.env` y `backend/env/claves.env`. Esto hacía que eBird y los feeds de eventos parecieran ausentes según cuál comando iniciara el servidor. Ahora admite el archivo cifrado y mantiene el parseo de las tres entradas Gemini repetidas.
- La clave de Google Routes aparecía como una línea sin `NOMBRE=`; ningún cargador podía asociarla a `GOOGLE_ROUTES_API_KEY`. Se corrigió en el archivo local cifrado y el valor sigue excluido de Git.
- `/api/explore/status` marcaba varias URLs como configuradas con valores fijos. Ahora calcula `configured` y `missing` desde los nombres exactos del entorno, incluyendo URL y clave cuando ambas se requieren.
- `biodiversityService.js` sí usa eBird y el encabezado requerido. `eventsService.js` consulta las tres URLs configuradas sin exigir API key. Sus estados `active`, `cached` o `error` reflejan la respuesta del proveedor, mientras que `/api/explore/status` refleja solo configuración.
- La caché externa podía conservar `configured: false` de eBird después de agregar una clave. Ahora el identificador de caché separa solicitudes con y sin clave para no servir ese estado anterior.
- Gemini descartaba `GEMINI_MODEL` cuando era `gemini-3.8-flash` y prefería versiones anteriores. Ahora respeta el modelo configurado y usa alternativas actuales si falla. Cada agente mantiene su espacio Gemini asignado.

## Endpoints existentes

- `GET /api/explore/status`: configuración por integración y nombres de variables faltantes.
- `GET /api/explore/events`: eventos del catálogo, MCJ, Ticketmaster opcional y los tres feeds configurados.
- `GET /api/explore/biodiversity`: iNaturalist, GBIF y eBird.
- Los servicios de rutas, clima, calidad del aire, tipo de cambio, RECOPE, avisos de Bomberos, búsqueda de lugares y mosaicos MapTiler están conectados a sus rutas actuales de `/api`.

## Pendientes operativos

- Completar `BREVO_SMTP_USER` y `MAIL_FROM` con el usuario SMTP y un remitente verificado en Brevo; tener únicamente `BREVO_SMTP_KEY` no basta para abrir sesión SMTP.
- Mantener vacías las claves opcionales de Ticketmaster y Flickr si no se van a usar.
- Reiniciar el backend para que el proceso que ya está escuchando en el puerto 3000 cargue las correcciones actuales. Durante la revisión, `/health` respondió, pero iniciar otra demo devolvió `EADDRINUSE` porque el puerto ya está ocupado.
- Las claves aparecieron en el contexto compartido del editor. Rotarlas en los proveedores y reemplazarlas en el archivo local cifrado.


## Agenda de viajes y Google Calendar
El calendario actual esta en Mis viajes y pertenece a cada viaje: muestra mes/semana, asigna paradas a cada dia y marca feriados. No hay agenda global ni eventos independientes. Se agrego GET /api/trips/:id/export.ics (sesion requerida), que produce un evento de dia completo por parada y solo permite exportar viajes propios. En Google Calendar se importa el archivo desde Configuracion > Importar y exportar; es una carga de una sola vez, sin sincronizacion de cambios.
Para sincronizacion OAuth bidireccional se requiere GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET, configurar or?genes y redirect URI en Google Cloud, consent screen y permisos/scopes de Google Calendar. Las dos credenciales no estan presentes en el entorno. La autenticacion GIS actual solo inicia sesion y no concede permisos de Calendar.