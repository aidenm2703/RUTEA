# Auditoría de carga e integraciones

## Auditoría ampliada de nuevas fuentes — 4 de diciembre de 2026

El archivo `.env` local se consultó sin mostrar ni volcar valores: no contiene `IUCN_API_TOKEN`, `PROTECTED_PLANET_API_KEY`, `XENO_CANTO_API_KEY`, `UNSPLASH_ACCESS_KEY`, `PEXELS_API_KEY`, variables VAPID ni `GOOGLE_CLIENT_ID`. Por ello, las integraciones que dependen de esos secretos están registradas como no configuradas y deben degradar sin excepción. El `.env.example` solo contiene nombres y valores de ejemplo.

El servicio `backend/src/services/exploreDataService.js` agrega caché y `integration_logs` para Nager.Date, NASA EONET, Wikimedia/Wikivoyage, Overpass, IUCN Red List, Protected Planet y Xeno-canto; `/api/explore/sun` no hace llamadas externas. El controlador `exploreData.controller.js` contiene coordinación HTTP y `explore.routes.js` valida parámetros y limita frecuencia. Los fallos llegan como JSON `{ status: "error", error }` mediante el manejador común. La integración web todavía debe renderizar atribuciones/resultados y pasar contexto a los agentes.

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

La documentación oficial consultada confirma Protected Planet API v4, autenticación `Authorization: Bearer`, y la migración desde v3; IUCN Red List API v4 solicita token y define restricciones de uso/comercialización y cita propia. Xeno-canto no pudo verificarse directamente. La cadena de `/api/explore/place-photo` intenta Unsplash y después Pexels tras catálogo/Google/Wikimedia, con caché de 7 días, autor y enlace del fotógrafo. Las claves están ausentes localmente, así que esos proveedores no devuelven fotos en esta instancia. Unsplash exige hotlink a las URLs de la API y atribución; las vistas hotlink se registran automáticamente y `download_location` corresponde a una descarga/uso equivalente. RUTEA conserva ese enlace, pero aún no tiene acción explícita de descarga que lo invoque.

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
