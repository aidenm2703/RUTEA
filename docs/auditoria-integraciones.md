# AuditorÃ­a de carga e integraciones

## AuditorÃ­a ampliada de nuevas fuentes â€” 4 de diciembre de 2026

CorrecciÃ³n de auditorÃ­a: en una comprobaciÃ³n segura de nombres y presencia del `.env` local se encontrÃ³ `UNSPLASH_ACCESS_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, las URLs Nager/EONET/Wikivoyage/Wikipedia/Unsplash/Pexels y `GOOGLE_OAUTH_ENABLED`. No se imprimieron valores. No estÃ¡n `PEXELS_API_KEY`, `GOOGLE_CLIENT_ID`, ni las claves IUCN/Protected Planet/Xeno-canto. El informe previo que decÃ­a que faltaban Unsplash y VAPID fue incorrecto.
Inicio Google: backend usa Google Auth Library y comprueba firma/audiencia/emisor/vencimiento/email verificado. Google OAuth permanece apagado en la UI mientras falte GOOGLE_CLIENT_ID. La cuenta nueva requiere aceptar terminos, y los usuarios nuevos conservan rol viajero. database/google-oauth.sql se aplica en demo PGlite y permite vincular correo verificado. La consola admin tiene CRUD para lugares, glosario, insignias, sellos y eventos; permite actualizar roles/borrar usuarios, moderar reseñas y consultar integraciones/bitácoras. El CRUD de viajes sigue pendiente. Los correos autorizados en RUTEA_ADMIN_EMAILS pueden entrar con su propia contraseña sin verificación de correo.

El servicio `backend/src/services/exploreDataService.js` agrega cachÃ© y `integration_logs` para Nager.Date, NASA EONET, Wikimedia/Wikivoyage, Overpass, IUCN Red List, Protected Planet y Xeno-canto. Ahora consume las URLs `NAGER_DATE_API_URL`, `NASA_EONET_API_URL`, `WIKIVOYAGE_API_URL`, `WIKIPEDIA_API_URL` y `WIKIMEDIA_USER_AGENT`. `/api/explore/sun` no hace llamadas externas. La ficha y Biodiversidad ya muestran partes de esos resultados; eventos naturales aÃºn no se pintan como capa del mapa. Los fallos llegan como JSON `{ status: "error", error }` mediante el manejador comÃºn.

| FunciÃ³n | Endpoint | Variables | SituaciÃ³n y lÃ­mites |
|---|---|---|---|
| Feriados CR | `GET /api/explore/holidays?year=&from=&to=` | Ninguna | Nager.Date, cacheado 30 dÃ­as por aÃ±o. |
| Eventos naturales | `GET /api/explore/natural-events?days=&status=open` | Ninguna | NASA EONET, 1â€“365 dÃ­as, caja aproximada CR; datos informativos, no pronÃ³stico. |
| GuÃ­a | `GET /api/explore/destination-guide?q=` | `WIKIMEDIA_USER_AGENT` | Wikivoyage y fallback Wikipedia; atribuciÃ³n CC BY-SA y URL fuente. Se muestra en ficha y da contexto a `preguntale`. |
| Servicios cercanos | `GET /api/explore/nearby-services?lat=&lng=&radius=&types=` | `OVERPASS_API_URL` | Lista blanca, radio 100â€“5000 m, tope 60, Â© OpenStreetMap. |
| Sol y luna | `GET /api/explore/sun?lat=&lng=&date=` | Ninguna | CÃ¡lculo local aproximado; zona America/Costa_Rica. Falta librerÃ­a suncalc y cÃ¡lculos lunares completos. |
| ConservaciÃ³n | `GET /api/explore/conservation-status?taxon=` | `IUCN_API_TOKEN` | Implementa la API v4 con Bearer y cachÃ© de 7 dÃ­as. Token ausente â†’ `not_configured`. Uso sujeto a tÃ©rminos IUCN; confirmar permisos del proyecto. |
| Ãreas protegidas | `GET /api/explore/protected-areas?lat=&lng=&q=` | `PROTECTED_PLANET_API_KEY` | API v4 con Bearer, resultado CR paginado y geometrÃ­a; revisar tÃ©rminos no comerciales y validar punto/cercanÃ­a en UI. |
| Cantos | `GET /api/explore/bird-sounds?species=&country=` | `XENO_CANTO_API_KEY` | Hasta 3 resultados con autor, licencia, tipo, calidad y URL; reproductor visible en Biodiversidad. La documentaciÃ³n oficial fue inaccesible por bloqueo antibot durante esta sesiÃ³n; confirmar versiÃ³n/consulta con el proveedor antes de producciÃ³n. |

Documentacion oficial: Protected Planet API v4 autentica con Bearer; IUCN Red List API v4 requiere token y cita. Xeno-canto no pudo verificarse directamente. /api/explore/place-photo utiliza la clave y URL configuradas de Unsplash, mantiene el hotlink, credito y enlace de fuente; intenta Pexels despues de catalogo/Google/Wikimedia si se configura su clave. VAPID esta conectado con web-push, migracion rutea.push_subscriptions y controles para activar/desactivar desde Viajes. Falta job programado para avisos 24 h/2 h.

Las pruebas iniciales del servicio nuevo cubren cachÃ© Nager, filtrado geogrÃ¡fico EONET, respuesta vacÃ­a Wikimedia, cÃ¡lculo solar, degradaciÃ³n de secretos opcionales y error remoto. Falta completar matrices de Ã©xito/vacÃ­o/error/cachÃ© para cada fuente y pruebas de endpoints.

Fecha: 4 de diciembre de 2026.

## Carga de variables

El arranque carga primero `backend/.env`, despuÃ©s `backend/env/.env.dpapi` y, por compatibilidad, los archivos de entorno antiguos. `dotenv.parse` interpreta espacios alrededor del valor (`CLAVE= valor`) y no hay un esquema Zod/Joi que descarte variables nuevas. Las variables heredadas del sistema siguen teniendo prioridad si contienen un valor; una variable definida pero vacÃ­a se completa desde el archivo local.

Se corrigiÃ³ la lÃ­nea de Google Routes que tenÃ­a un valor sin nombre: ahora queda como `GOOGLE_ROUTES_API_KEY` en el archivo local cifrado. El servicio consume esa variable en `routingService.js` y envÃ­a la cabecera `X-Goog-Api-Key`.

## Estado de configuraciÃ³n local

El estado se calculÃ³ leyendo el `.env` cifrado sin mostrar secretos. `configurado` significa que las variables requeridas estÃ¡n presentes; no garantiza que el proveedor externo responda, que la clave conserve cuota o que el plan habilite el endpoint.

| IntegraciÃ³n | Resultado | Uso en RUTEA |
|---|---|---|
| Google Places y Google Routes | Configuradas | BÃºsqueda/fotos de lugares y cÃ¡lculo de ruta |
| Gemini | 3 credenciales distintas; explorador, eventos y planificador | Agentes y orquestador |
| OpenRouteService | Configurada | Rutas alternativas y perfiles de movilidad |
| OpenTripMap | Configurada | Atractivos y lugares cercanos |
| MapTiler | Configurada | Proxy de mosaicos del mapa |
| eBird | Configurada | Observaciones; usa `X-eBirdApiToken` |
| ChepeTown, Tribe y CulturaCR | Las 3 URLs configuradas | Feeds sin API key desde `eventsService.js` |
| iNaturalist, GBIF y Wikidata | URLs configuradas | Biodiversidad y contexto de lugares |
| Open-Meteo y calidad del aire | URLs configuradas | PronÃ³stico y calidad del aire |
| Overpass | URL configurada | Datos de mapas y accesibilidad |
| Hacienda, RECOPE, MCJ y Bomberos | URLs configuradas | Tipo de cambio, combustible, eventos y avisos |
| Brevo SMTP | Incompleta | Tiene clave; faltan `BREVO_SMTP_USER` y `MAIL_FROM` |
| Ticketmaster y Flickr | Sin configurar | Sus claves estÃ¡n vacÃ­as; ambas fuentes son opcionales |

## Causas de los estados incorrectos

- `backend/src/config/loadEnv.js` originalmente no leÃ­a `backend/env/.env`; solo cargaba `backend/.env` y `backend/env/claves.env`. Esto hacÃ­a que eBird y los feeds de eventos parecieran ausentes segÃºn cuÃ¡l comando iniciara el servidor. Ahora admite el archivo cifrado y mantiene el parseo de las tres entradas Gemini repetidas.
- La clave de Google Routes aparecÃ­a como una lÃ­nea sin `NOMBRE=`; ningÃºn cargador podÃ­a asociarla a `GOOGLE_ROUTES_API_KEY`. Se corrigiÃ³ en el archivo local cifrado y el valor sigue excluido de Git.
- `/api/explore/status` marcaba varias URLs como configuradas con valores fijos. Ahora calcula `configured` y `missing` desde los nombres exactos del entorno, incluyendo URL y clave cuando ambas se requieren.
- `biodiversityService.js` sÃ­ usa eBird y el encabezado requerido. `eventsService.js` consulta las tres URLs configuradas sin exigir API key. Sus estados `active`, `cached` o `error` reflejan la respuesta del proveedor, mientras que `/api/explore/status` refleja solo configuraciÃ³n.
- La cachÃ© externa podÃ­a conservar `configured: false` de eBird despuÃ©s de agregar una clave. Ahora el identificador de cachÃ© separa solicitudes con y sin clave para no servir ese estado anterior.
- Gemini descartaba `GEMINI_MODEL` cuando era `gemini-3.8-flash` y preferÃ­a versiones anteriores. Ahora respeta el modelo configurado y usa alternativas actuales si falla. Cada agente mantiene su espacio Gemini asignado.

## Endpoints existentes

- `GET /api/explore/status`: configuraciÃ³n por integraciÃ³n y nombres de variables faltantes.
- `GET /api/explore/events`: eventos del catÃ¡logo, MCJ, Ticketmaster opcional y los tres feeds configurados.
- `GET /api/explore/biodiversity`: iNaturalist, GBIF y eBird.
- Los servicios de rutas, clima, calidad del aire, tipo de cambio, RECOPE, avisos de Bomberos, bÃºsqueda de lugares y mosaicos MapTiler estÃ¡n conectados a sus rutas actuales de `/api`.

## Pendientes operativos

- Completar `BREVO_SMTP_USER` y `MAIL_FROM` con el usuario SMTP y un remitente verificado en Brevo; tener Ãºnicamente `BREVO_SMTP_KEY` no basta para abrir sesiÃ³n SMTP.
- Mantener vacÃ­as las claves opcionales de Ticketmaster y Flickr si no se van a usar.
- Reiniciar el backend para que el proceso que ya estÃ¡ escuchando en el puerto 3000 cargue las correcciones actuales. Durante la revisiÃ³n, `/health` respondiÃ³, pero iniciar otra demo devolviÃ³ `EADDRINUSE` porque el puerto ya estÃ¡ ocupado.
- Las claves aparecieron en el contexto compartido del editor. Rotarlas en los proveedores y reemplazarlas en el archivo local cifrado.


## Agenda de viajes y Google Calendar
El calendario actual esta en Mis viajes y pertenece a cada viaje: muestra mes/semana, asigna paradas a cada dia y marca feriados. No hay agenda global ni eventos independientes. Se agrego GET /api/trips/:id/export.ics (sesion requerida), que produce un evento de dia completo por parada y solo permite exportar viajes propios. En Google Calendar se importa el archivo desde Configuracion > Importar y exportar; es una carga de una sola vez, sin sincronizacion de cambios.
Para sincronizacion OAuth bidireccional se requiere GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET, configurar or?genes y redirect URI en Google Cloud, consent screen y permisos/scopes de Google Calendar. Las dos credenciales no estan presentes en el entorno. La autenticacion GIS actual solo inicia sesion y no concede permisos de Calendar.

## Ajustes 2026-12-04

- RUTEA_ADMIN_EMAILS autoriza cuentas propias para recibir rol admin despues de iniciar sesion. El cliente no puede cambiar roles.
- La busqueda de fotos invalida resultados vacios antiguos y los conserva 15 minutos; las tarjetas muestran fotos locales de referencia con credito mientras esperan una foto exacta, claramente etiquetada.
- Biodiversidad informa fallos por fuente y permite reintentar; no presenta ceros como ausencia confirmada si fallan iNaturalist, eBird o GBIF.
- El catalogo oculta nombres OSM que no contienen al menos tres letras, sin borrar datos originales.
- Se integraron cambios visuales y de navegacion de origin/bianca; cada agente abre en su pantalla individual.
- Limite: la foto exacta de Google Maps depende de salida de red del backend, coincidencia del lugar y disponibilidad/cuota de Places Photos. En esta sesion no hubo conexion desde consola a iNaturalist/GBIF, asi que no se confirmo respuesta en vivo.
- Los correos incluidos expresamente en RUTEA_ADMIN_EMAILS reciben rol admin al iniciar sesion con su contrasena, aunque no hayan verificado correo. El resto de cuentas conserva la politica normal de verificacion.

## Consola administrativa (2026-12-04)

La interfaz `Frontend/src/AdminPanel.jsx` agrupa resumen, usuarios, lugares, glosario, insignias, sellos, eventos, moderación de reseñas, integraciones y bitácora administrativa. `/api/admin/*` exige sesión y rol `admin`, limita escrituras y valida los campos antes de llamar al modelo. La migración idempotente `database/admin-action-logs.sql` almacena actor, acción y metadatos sin contraseñas; la demo PGlite la aplica al inicio.

Operaciones disponibles: los administradores pueden buscar, editar roles/nombres y eliminar otras cuentas; crear/editar/eliminar lugares, términos, insignias, sellos y eventos; aprobar/ocultar/eliminar reseñas; consultar estado de APIs, logs externos y sus propias acciones. No se permite autoeliminarse ni quitarse el rol admin. El alta de cuentas sigue el formulario público y aceptación de términos. Límite actual: viajes no tienen CRUD administrativo y los enlaces de fuentes de lugares se administran fuera de esta pantalla.

Los correos locales explícitamente listados en `RUTEA_ADMIN_EMAILS` reciben rol admin al iniciar sesión con su contraseña aun sin correo verificado. El resto mantiene la política normal de verificación. Nunca se imprime ni se guarda una contraseña en claro por estas funciones administrativas.

### Visibilidad y métricas del panel

Al detectar el rol administrador desde `/api/me/profile`, el frontend abre `/#vista=admin`; además, el botón «Administración» queda visible en la barra superior y en el menú móvil. El panel consulta `/api/admin/analytics` para graficar búsquedas de catálogo, fichas de lugares abiertas, visitas por mes y usuarios por rol. Dos endpoints autenticados del catálogo registran nuevas consultas y aperturas; omiten términos que parezcan correos o teléfonos y usan límite de frecuencia. `database/admin-search-analytics.sql` es idempotente y se incorpora al arranque de PGlite. El historial de búsquedas comienza con esta migración; no hay datos anteriores. El total de visitas mensuales viene del pasaporte existente.

La consola incorpora también gestión de viajes (consulta, edición de título/fechas y eliminación auditada con paradas/gastos/equipaje dependientes), auditoría de calidad del catálogo (coordenadas, fuentes y revisión editorial vencida) y descargas CSV de lugares/eventos/glosario/insignias/sellos con mitigación de fórmulas CSV. Los endpoints `/api/admin/quality`, `/api/admin/trips` y `/api/admin/export/:collection.csv` están protegidos por JWT admin y límites de escritura.

El panel también incluye una cola propia de moderación comunitaria para rutas compartidas, fotos públicas, correcciones factuales y reclamos de negocios (`/api/admin/community`). Las decisiones se registran en la bitácora administrativa, las identificaciones de negocio se ocultan excepto los últimos cuatro caracteres y solo se muestran aportes pendientes.

### Inicio de sesión y registro rápido con Google

El flujo de Google Identity está implementado: el frontend consulta `/api/auth/google/config`, carga GIS y presenta el botón; el backend verifica firma, correo, audiencia y aceptación de términos, crea/vincula la cuenta y devuelve el JWT RUTEA. El entorno carga un OAuth Client ID web válido y reporta `enabled=true`. La llamada de verificación requiere salida HTTPS a `www.googleapis.com/oauth2/v3/certs`. Comprobación reproducible: el backend ejecutado en el sandbox no puede abrir esa conexión (`EACCES`) y devuelve ahora un mensaje `503` específico; una petición externa permitida respondió HTTP 200. La ejecución elevada no puede abrir `backend/env/.env.dpapi` porque DPAPI está ligado al usuario Windows que lo cifró. Para probar el acceso real, iniciar `npm.cmd run demo` desde PowerShell normal de Windows, con acceso a Internet y el mismo usuario de Windows. Google Cloud también debe autorizar los orígenes Vite (`http://127.0.0.1:5174`/`http://localhost:5174`) y producción HTTPS. El flujo de inicio de sesión no requiere client secret; Calendar OAuth es distinto.

## Correccion Open-Meteo HTTP 429

`weatherService.js` usa `rutea.external_cache` para el pronóstico y la calidad del aire (TTL de 30 minutos), agrupa peticiones simultáneas por cantón, respeta `Retry-After` y aplica una pausa de hasta 15 minutos cuando Open-Meteo responde HTTP 429. Si existe un dato anterior, el servicio lo devuelve marcado como obsoleto. El enlace de atribución del pronóstico apunta a `https://open-meteo.com/en/docs`. La API local respondió HTTP 200 con pronóstico de cinco días y datos de calidad del aire después del cambio.


## Fotos Google Places, Reglas de Agentes y Memoria Personal (2026-12-07)

- **Reglas de respuesta de agentes:** Se eliminaron campos vacíos, coordenadas crudas e IDs de OSM del contexto enviado a Gemini (`responseGuard.js`). Los agentes responden únicamente con información verificada y `accesibilidad` recomienda contacto directo cuando falta evidencia.
- **Política de fotos Google Places:** `googlePhotoResolver.js` guarda únicamente `google_place_id`, `photo_source`, `photo_credit` y `photo_verified` en `rutea.places` (sin almacenar archivos binarios). `/api/explore/place-photo/media` regenera referencias caducadas una vez, respeta `GOOGLE_PHOTOS_DAILY_LIMIT` en `rutea.google_photo_quota` y registra el consumo en `rutea.integration_logs`.
- **Memoria personal de agentes:** `database/agent-memory.sql` crea `agent_conversations`, `agent_messages` (con `expires_at` y purga automática) y `agent_memories` (única por `user_id, kind, key`). No se memorizan categorías sensibles (salud, religión, orientación, pagos, documentos, dirección exacta ni contraseñas), salvo accesibilidad explícitamente solicitada con `pinned=true`. `moderacion` y `privacidad` están excluidos.

## Google Places: control operativo

Text Search usa por defecto la máscara `id`, `displayName`, `location`, `types` y `photos`; rating, precio y horario se solicitan solo si el filtro de esa búsqueda los necesita. En Google Cloud, revisar Cuotas y límites de Places API (New), habilitar facturación, fijar cuotas diarias por API, configurar alertas de presupuesto y restringir la clave por APIs y por IP/dominio. RUTEA no puede hacer estos cambios de consola.

`backend/scripts/audit-photos.js` informa fotos ausentes, fotos no verificadas, IDs y URLs repetidos, fuentes faltantes y errores Google recientes. Requiere `DATABASE_URL` de un PostgreSQL de auditoría o la base PGlite local; no descifra credenciales locales.

La auditoría de fotos de esta sesión no produjo conteos: DPAPI rechazó el acceso y, al reintentarlo con PGlite local, Node terminó por falta de memoria. El backfill no se ejecutó para evitar gastar cuota sin poder medirla.
