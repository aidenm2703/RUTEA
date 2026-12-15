# API de RUTEA

Ejecuta `npm ci` en `backend`. Copia `.env.example` a `.env` y configura `DATABASE_URL` con la conexión PostgreSQL de desarrollo que entrega el panel **Connect** de Supabase. El proceso toma el puerto de `PORT` y arranca con `npm start`.

El catálogo de RUTEA se instaló en el esquema privado `rutea`. Para reproducirlo en otra base vacía, aplica `database/catalogo-schema.sql` y después `database/catalogo-seed.sql`. La aplicación de producción debe usar un rol PostgreSQL de lectura con acceso al esquema y políticas de lectura del catálogo.

La portada **Qué es RUTEA** es pública. Las rutas del catálogo, Google Places, el pasaporte y los agentes requieren una sesión válida mediante `Authorization: Bearer <accessToken>`.

| Ruta GET | Contenido |
| --- | --- |
| `/health` | Estado del proceso |
| `/api/catalog/provinces` | Provincias con curiosidades y procedencia |
| `/api/catalog/cantons` | 84 cantones con sus códigos oficiales y provincias |
| `/api/catalog/provinces/:slug` | Lugares, enlaces y glosario aplicable a una provincia |
| `/api/catalog/glossary` | Glosario completo |

El enlace de mapa realiza una búsqueda por nombre. El enlace de alojamiento dirige al directorio del ICT. Las futuras fichas de negocios pueden añadir su sitio oficial y su enlace externo de reserva. Las tarifas, horarios, coordenadas y condiciones de accesibilidad requieren evidencia específica antes de publicarse.

## Perfil y pasaporte

Después del esquema y el catálogo inicial, aplica `database/cantones.sql`, `database/catalogo-ampliacion.sql` y `database/pasaporte.sql`, en ese orden. Para habilitar las rutas personales, configura `JWT_SECRET` con al menos 32 bytes aleatorios. `ALLOW_DEMO_REGISTRATION=true` habilita el registro en una instancia de pruebas con datos ficticios.

Después del pasaporte aplica `database/catalogo-filtros-agentes.sql`. Los lugares incluyen una categoría. El menú vegano distingue `fully_vegan` y `vegan_options`, con evidencia del operador enlazada en la ficha.

Aplica después `database/catalogo-atributos.sql` y `database/catalogo-osm.sql` para las cocinas, opciones vegetarianas, accesibilidad y cobertura cantonal. Las fichas importadas conservan el enlace a la entidad de OpenStreetMap y muestran su procedencia comunitaria. La ausencia de una etiqueta representa información desconocida. Una etiqueta de acceso en silla de ruedas se registra por separado de una rampa.

El archivo `database/catalogo-osm.sql` contiene datos de los colaboradores de OpenStreetMap bajo [ODbL 1.0](https://www.openstreetmap.org/copyright), extraídos de [Geofabrik](https://download.geofabrik.de/central-america/costa-rica.html). Para generar un extracto nuevo usa Python con `osmium` y `shapely`, el PBF de Costa Rica y `python database/importar_catalogo_osm.py <extracto.osm.pbf> <salida.sql> --snapshot-date AAAA-MM-DD`. El generador exige cobertura de los 84 cantones y asigna fichas mediante los límites cantonales de OpenStreetMap. Revisa el resultado antes de aplicarlo a una base existente.

Aplica `database/catalogo-detalles.sql` y después `database/catalogo-osm-detalles.sql` para habilitar subtipos, servicios, horarios, direcciones y coordenadas. Puedes reproducir el segundo archivo con el mismo PBF mediante `python database/enriquecer_catalogo_osm.py <extracto.osm.pbf> <salida.sql>`. Una coordenada de OpenStreetMap señala la ficha cartográfica y puede diferir de la entrada. Los filtros de servicio y horario incluyen las fichas que tienen datos registrados.

Aplica `database/catalogo-entradas.sql` para agregar información editorial de entrada gratuita y de pago con fuentes oficiales.

Aplica `database/catalogo-mascotas-menu.sql` para habilitar fichas con menú oficial, vista previa, opciones con carne documentadas y admisión de mascotas. Los filtros de menú mixto y mascotas usan estos datos del catálogo.

| Método y ruta | Datos |
| --- | --- |
| `POST /api/auth/register` | `displayName`, `email`, `password` y `acceptTerms: true` cuando se habilita el registro. |
| `POST /api/auth/login` | `email`, `password`. Devuelve `accessToken`. |
| `GET /api/me/profile` | Perfil del titular de la sesión. |
| `PATCH /api/me/profile` | `homeProvinceSlug` y `homeCantonCode` opcional. Envía provincia nula para borrar el origen. |
| `GET /api/me/passport` | Historial, progreso, sellos e insignias. |
| `POST /api/me/passport/visits` | `visitedOn` (AAAA-MM-DD) y uno de `placeSlug`, `cantonCode` o `provinceSlug`. |

Envía el token en `Authorization: Bearer <accessToken>` para usar `/api/me`. El perfil guarda el origen a nivel de provincia y cantón. El historial es privado y las visitas son autorregistradas. Un registro repetido para el mismo destino y fecha devuelve el pasaporte existente. El progreso cuenta lugares, cantones y provincias distintos. Cada lugar aporta un sello con la fecha de la primera visita y las insignias se calculan con los umbrales de PostgreSQL.

## Agentes Gemini

Configura `GEMINI_API_KEY` y `GEMINI_MODEL` con un modelo que tenga habilitado `generateContent` en tu proyecto de Google AI Studio. `GET /api/agents` lista los ocho agentes requeridos más los especialistas y el orquestador, con ejemplos y disponibilidad del proveedor. `GET /api/agents/permissions` devuelve los agentes habilitados para el titular de la sesión. `POST /api/agents/:id` requiere JWT y recibe `prompt`, `provinceSlug` y `cantonCode` opcionales. Las definiciones de los ocho agentes requeridos están separadas en `src/services/agents/`; el servicio común ejecuta Gemini y guarda autor, estado, duración y metadatos de uso en `rutea.ai_agent_runs`. Las consultas y respuestas quedan fuera de la bitácora.

| Agente | ID | Comportamiento actual |
| --- | --- | --- |
| Pregúntale a RUTEA | `preguntale` | Consulta el catálogo y el glosario de la provincia elegida. |
| Planificador | `itinerario` | Propone paradas del catálogo y agrega estimaciones de ruta cuando existen coordenadas y un proveedor de rutas disponible. El cálculo espacial con PostGIS sigue pendiente. |
| Accesibilidad | `accesibilidad` | Resume la evidencia disponible e identifica información pendiente. |
| Maleta y clima | `maleta` | Con `cantonCode` usa el punto de una ficha del catálogo en ese cantón y consulta [Open-Meteo](https://open-meteo.com/). El backend calcula las recomendaciones de equipaje. |
| Presupuesto | `presupuesto` | Organiza gastos y recibe la tasa de referencia vigente o el último dato guardado de Hacienda. |
| Moderación | `moderacion` | Sugiere revisión humana; también clasifica reseñas y rutas compartidas si Gemini está configurado. La decisión final es del personal moderador. |
| Recuerdos | `recuerdos` | Redacta un diario con notas y visitas del titular. |
| Privacidad | `privacidad` | Revisa texto enviado por auditores/administradores, redactando patrones comunes de correo, teléfono e identificación antes de llamar al proveedor. No escanea automáticamente todas las publicaciones. |

Los permisos se validan en el backend: viajeros usan los seis asistentes de viaje, moderadores y administradores usan moderación, y auditores y administradores usan privacidad. El mapa completo de entradas, contexto, integraciones y límites está en [proyecto.md](../proyecto.md#los-ocho-agentes-requeridos).

## Búsqueda en Google Maps

Agrega `GOOGLE_PLACES_API_KEY` al entorno de Express y reinicia el backend. En Google Cloud, habilita únicamente **Places API (New)** para esa llave y configura las cuotas del proyecto. **Adónde ir** envía búsquedas en vivo tras una pausa de 750 ms al escribir o cambiar un filtro de destino. La búsqueda devuelve hasta ocho resultados y solicita una foto por resultado cuando Google devuelve una referencia. Al abrir una ficha, solicita sus detalles y permite abrir un carrusel de fotos bajo demanda. Los filtros de accesibilidad, servicios, horario y fuente pertenecen al catálogo de RUTEA.

| Método y ruta | Datos |
| --- | --- |
| `GET /api/google-places/status` | Indica si hay una llave configurada. |
| `POST /api/google-places/search` | `query` y filtros opcionales `minRating`, `priceLevel`, `openNow` y `withPhotos`. |
| `GET /api/google-places/:id` | Ficha, reseñas destacadas y foto disponible con atribución. |
| `GET /api/places/:id/photos` | Hasta seis referencias vigentes con cr?ditos de autor. |
| `GET /api/places/photo?name=…&w=960` | Redirección a la imagen, o URL en JSON con `Accept: application/json`. |

La interfaz diferencia estos resultados del catálogo de RUTEA. El backend mantiene la llave en el servidor y entrega el contenido de Google con `Cache-Control: no-store`. La integración consulta el servicio en vivo y respeta las [reglas de atribución de Google Maps](https://developers.google.com/maps/documentation/places/web-service/policies).

## Siguiente alcance

1. Completar cuentas y roles con verificación y recuperación por correo, y consentimiento versionado.
2. Catálogo editorial con accesibilidad documentada, favoritos, reseñas, moderación y gestión de establecimientos.
3. Viajes, pasaporte, insignias, amistades y fotos privadas en Supabase Storage.
4. Completar distancias PostGIS y verificar Brevo en el entorno de entrega. Los flujos n8n importables y sus pasos de activación externa están en [n8n/README.md](../n8n/README.md); no se activan desde Git porque requieren credenciales y dominio de la instancia.

Registra cada actualización en la rama `Aiden` con un commit que describa el cambio.
### Demo local

Ejecuta `npm run demo` desde `backend` y `npm run dev` desde `Frontend`. La demo actualiza la base PostgreSQL embebida que ya existe en la carpeta temporal y acepta registros locales. Las llaves opcionales de Google Places y Gemini se leen de `backend/.env`. El servidor de despliegue se inicia con `npm start` y requiere `DATABASE_URL`.

### Vincular fotos del catálogo

Aplica `database/catalogo-google-id.sql` después del catálogo. Desde `backend`, ejecuta `node scripts/match-place.js <slug>` para comprobar una coincidencia, o agrega `--apply` para guardar el ID verificado o dejar la ficha en revisión. El script exige un nombre exacto normalizado, dirección con cantón y país, y coordenadas a menos de 250 m. Ejecuta `npm test` para probar el manejo de fotos sin llamar a Google.

### Opiniones y recomendaciones

Aplica `database/resenas.sql` después de las migraciones del catálogo y del pasaporte. En la demo se aplica al reiniciar el backend. En una ficha, registra una visita al lugar, abre **Opiniones y favoritos**, guarda un favorito y envía una opinión. Los roles `moderator` y `admin` deciden desde **Moderación**. Si Gemini está configurado, su clasificación aparece como sugerencia.

Para recomendar un lugar se exigen al menos dos visitantes, un favorito, dos reseñas aprobadas con promedio de al menos 4 y una ficha revisada con enlace oficial. El cálculo usa señales de RUTEA.

### Recordatorios de paradas

Cada parada tiene una hora planificada (por defecto, 09:00 de Costa Rica). El job del backend revisa cada minuto las paradas próximas y manda avisos push 24 y 2 horas antes. Configura `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` y `VAPID_SUBJECT`; si el proveedor push no está listo, el recordatorio queda disponible para reintento. Aplica automáticamente la migración `trip-reminders.sql` al iniciar `npm start` o `npm run demo`.

### Integraciones Hacienda, Open-Meteo y Brevo

`HACIENDA_TC_URL` y `OPEN_METEO_URL` pueden quedar vacías para usar las URLs oficiales. Las tasas se guardan por fecha y moneda. El clima usa un punto del catálogo en el cantón pedido y se reutiliza en caché en memoria y PostgreSQL durante 30 minutos; si Open-Meteo limita una solicitud, usa el último dato guardado y pausa los nuevos intentos. Si no hay coordenadas verificadas en el catálogo, se muestra Desconocido.

Configura `BREVO_SMTP_USER` con el login SMTP, `BREVO_SMTP_KEY` con la clave SMTP y `MAIL_FROM` con un remitente verificado. El host por defecto es `smtp-relay.brevo.com` y el puerto 587 negocia STARTTLS. Configura `PUBLIC_APP_URL` con la URL del frontend y habilita `REQUIRE_EMAIL_VERIFICATION=true` si quieres requerir la verificación para entrar. En desarrollo un fallo de correo muestra el enlace local en la consola de la API. Consulta [Brevo SMTP](https://help.brevo.com/hc/en-us/articles/7924908994450-Send-transactional-emails-using-Brevo-SMTP).

La demo admite `RUTEA_DEMO_DATA_DIR` como ruta local persistente. Si ya existe una demo anterior, conserva una copia o migra los datos antes de apuntar a una carpeta vacía. `npm run demo -- --accounts-only` crea o verifica las cuentas por rol en la base local con la API detenida.

Ejemplos con curl desde una terminal Bash. Usa la sesión de un viajero en `TOKEN`, la de un auditor en `AUDITOR_TOKEN` y el secreto del backend en `INTERNAL_API_KEY`.

```bash
BASE=http://127.0.0.1:5173/api
curl -sS -H "Authorization: Bearer $TOKEN" "$BASE/exchange-rate"
curl -sS -X POST -H "Authorization: Bearer $INTERNAL_API_KEY" "$BASE/internal/exchange-rate/refresh"
curl -sS -H "Authorization: Bearer $TOKEN" "$BASE/weather?canton=101&days=3"
curl -sS -H "Authorization: Bearer $AUDITOR_TOKEN" "$BASE/governance/audit/integrations"
curl -sS --json '{"email":"prueba@example.invalid"}' "$BASE/auth/forgot"
curl -sS --json '{"email":"prueba@example.invalid"}' "$BASE/auth/verify/resend"
curl -sS --json '{"token":"invalido"}' "$BASE/auth/verify"
curl -sS --json '{"token":"invalido"}' "$BASE/auth/reset"
```

Verificación en la demo del 1 de diciembre de 2026. Hacienda devolvió HTTP 200, compra 439,39 y venta 445,39, con fecha del día. El refresco interno respondió HTTP 200 con la clave y HTTP 401 sin ella. Clima devolvió tres días para San José. Recuperación y reenvío devolvieron HTTP 200 con la respuesta genérica. Verificación y reinicio devolvieron HTTP 400 para el token inválido. La bitácora respondió HTTP 200 para Auditor y HTTP 403 para Viajero. Jest cubre el caso positivo de los tokens con transporte SMTP simulado.

## Expansión v2 (`database/expansion-v2.sql`)

Aplica `database/expansion-v2.sql` después de `integraciones.sql`, luego `database/social-year-review.sql` y `database/glosario-ampliado.sql` (la demo local los aplica automáticamente). La migración social agrega amistades, privacidad de fotos, fecha de visita, compartición anual y embeddings JSONB; la del glosario añade entradas temáticas idempotentes.

| Grupo de rutas | Endpoints principales |
| --- | --- |
| Exploración y APIs | `GET /api/explore/status`, `/events`, `/biodiversity`, `/nearby`, `/proximity`, `/earthquakes`, `/snit-layers`, `/snit-layers/:id`, `/geocode`, `/tiles/:z/:x/:y`, `/safety`, `/weather-destinations` |
| Viajes y costos | `GET /api/trips/fuel-prices`, `POST /api/trips/route-estimate`, `GET/POST /api/trips`, `GET/PATCH/DELETE /api/trips/:id`, `POST/PATCH /api/trips/:id/stops`, `POST /api/trips/:id/optimize`, `POST/DELETE /api/trips/:id/expenses`, `PATCH /api/trips/:id/packing/:itemId` |
| Comunidad | `GET/POST /api/community/routes`, `GET/POST /api/community/photos`, `GET/POST /api/community/business-claims`; las fotos aceptan `visitedOn` y `visibility` (`private`, `friends`, `public`). |
| Amistades y resumen anual | `GET /api/me/friends?q=...`, `POST /api/me/friends/:friendId`, `POST /api/me/friends/:friendId/accept`, `GET /api/me/year-in-review?year=YYYY&preview=true`, `GET /api/me/friends/:friendId/year-in-review?year=YYYY`, `POST /api/me/year-in-review/share`, `PATCH /api/me/community-photos/:photoId/visibility` |
| Pasaporte y preferencias | `GET/PATCH /api/me/preferences`, `GET /api/me/recommendations`, `GET /api/me/passport` |
| Orquestación IA | `POST /api/agents/orquestador`, `POST /api/agents/explorador`, `POST /api/agents/eventos`, `POST /api/agents/planificador` y `POST /api/agents/:id` para los ocho agentes registrados. |

La expansión también añade `privacyScanner` a reseñas y escritura comunitaria, embeddings JSONB con Transformers.js para Pregúntale, elevación Open-Elevation para Maleta, rutas OSRM como respaldo y fotos de Wikipedia cuando Google no devuelve imagen. Las capas SNIT se configuran como JSON en `SNIT_GEOJSON_LAYERS`; cada fuente debe ser HTTPS y entregar GeoJSON público.

El backend carga `backend/.env` y completa las variables ausentes desde el archivo local ignorado `backend/env/claves.env`. Google Places busca fotos por ID o por nombre/provincia. Sus URI de foto son temporales, por lo que se solicitan al mostrar la ficha y no se guardan en caché. Para fotos de Maps, habilita Places API (New) y Place Photos en Google Cloud. Las agendas `CHEPETOWN_EVENTS_API`, `CHEPETOWN_TRIBE_API` y `CULTURACR_EVENTS_API` aceptan endpoints HTTPS con respuesta JSON; Eventos y el agente correspondiente usan sus resultados junto con MCJ, Ticketmaster y el catálogo local.

