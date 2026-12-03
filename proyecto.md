# RUTEA: guía del proyecto

## Qué es

RUTEA es una aplicación web para descubrir destinos de Costa Rica, consultar información turística con procedencia, planificar viajes y conservar visitas en un pasaporte digital. Incluye funciones de comunidad, herramientas de inteligencia artificial, integraciones con servicios externos y procesos automatizados con n8n.

El repositorio contiene el frontend, la API, los scripts de base de datos, los flujos de automatización y la documentación. El alcance implementado se describe abajo con su estado actual; las funciones que todavía tienen límites aparecen como pendientes al final.

## Cómo se ejecuta una petición

```text
Navegador React
  → API Express (src/app.js)
  → middleware de sesión, autorización y validación
  → ruta
  → controlador (caso de uso)
  → modelo/repository o service
  → PostgreSQL y/o proveedor externo
  → respuesta JSON
```

El servidor de producción lee variables de entorno y abre un pool de PostgreSQL. La demo local usa PGlite y aplica automáticamente su esquema de desarrollo. Los servicios externos se llaman desde el backend para mantener sus credenciales fuera del navegador.

## Estructura del repositorio

| Carpeta/archivo | Responsabilidad |
| --- | --- |
| `Frontend/` | Interfaz React/Vite, navegación, formularios, mapas y componentes accesibles. |
| `backend/src/server.js` | Carga `.env`, crea la conexión PostgreSQL e inicia Express. |
| `backend/src/app.js` | Configura servicios compartidos, middlewares y montaje de las rutas. |
| `backend/src/config/` | Conexión a PostgreSQL y constantes de autenticación. |
| `backend/src/routes/` | Declara los endpoints y el orden de sus middlewares. |
| `backend/src/controllers/` | Coordina casos de uso y respuestas HTTP. Incluye controladores de autenticación, catálogo, gobernanza, clima, tipo de cambio y social/resumen anual. |
| `backend/src/models/` | Consultas parametrizadas de usuarios, catálogo, gobernanza y relaciones sociales, amistades, privacidad y resumen anual. |
| `backend/src/repositories/` | Consultas de catálogo y pasaporte que el backend ya usa como acceso a datos. |
| `backend/src/middlewares/` | JWT, roles, API key interna, validación, captura de errores y handlers asíncronos. |
| `backend/src/services/` | Reglas de negocio, agentes, correo, automatización y conectores de APIs externas. |
| `backend/src/services/agents/` | Una definición por cada uno de los ocho agentes requeridos, registro y minimización de datos sensibles. |
| `backend/test/` | Pruebas Jest de integraciones, gobernanza, expansión y fotografías. |
| `database/` | Esquemas, semillas, migraciones, importación y enriquecimiento del catálogo. |
| `n8n/` | Tres workflows exportados y su guía de configuración. |
| `docs/` | Documentos de marca y diseño. |

## Funciones de la aplicación

### Frontend

- **Inicio y explicación del producto:** portada, guía del proyecto y contenidos de marca.
- **Exploración:** mapa y catálogo con búsqueda, filtros, fichas, procedencia y medios de lugares.
- **Google Places:** búsqueda externa separada del catálogo curado de RUTEA.
- **Eventos y biodiversidad:** consultas a fuentes externas disponibles desde sus servicios.
- **Opiniones y favoritos:** publicar reseñas de visitas, reportar contenido y guardar/quitar favoritos.
- **Pasaporte:** registrar visitas personales, consultar sellos, retos, preferencias y recomendaciones.
- **Viajes:** organizar paradas, fechas, gastos y equipaje.
- **Comunidad:** rutas compartidas, fotografías y solicitudes de corrección/reclamo, con moderación.
- **Agentes:** elegir un agente registrado o un especialista, enviar una consulta y ver respuesta y fuentes.
- **Cuenta y auditoría:** perfil, baja de cuenta y vistas de auditoría según el rol.
- **Páginas legales:** términos y privacidad publicados en `Frontend/public/`.

La interfaz muestra la disponibilidad y los errores de los servicios. La autorización real se aplica en el backend, aunque la interfaz oculte o deshabilite opciones.

### Backend y rutas

Las rutas se montan en `backend/src/app.js`:

| Prefijo | Uso |
| --- | --- |
| `/health` | Estado del proceso. |
| `/api/auth` | Registro, login, verificación y recuperación de cuenta. |
| `/api/me` | Perfil, preferencias, pasaporte, visitas, recomendaciones, amistades y resumen anual. |
| `/api/catalog` | Provincias, cantones, glosario y fichas del catálogo. |
| `/api/reviews` | Opiniones, favoritos, reportes y cola de moderación. |
| `/api/community` | Rutas compartidas, fotos, correcciones, reclamos de negocio y moderación. |
| `/api/trips` | Viajes, paradas, gastos, equipaje y estimaciones. |
| `/api/agents` | Catálogo, permisos y ejecución de los ocho agentes y especialistas. |
| `/api/explore` | Exploración geográfica, eventos, biodiversidad, lugares cercanos, proximidad, sismos USGS, capas GeoJSON SNIT, clima y mapas. |
| `/api/weather` | Pronóstico y calidad del aire por cantón. |
| `/api/exchange-rate` | Tipo de cambio vigente o último dato almacenado. |
| `/api/google-places` y `/api/places` | Búsqueda externa de lugares y fotos con atribución. |
| `/api/governance` | Bitácoras de auditoría y baja de cuenta. |

La separación está aplicada en módulos nuevos de social/resumen anual y en los dominios de autenticación, catálogo, gobernanza, clima y tipo de cambio. Algunas rutas históricas extensas (viajes, pasaporte, reseñas, comunidad, exploración y agentes) aún conservan parte de las consultas/reglas dentro de sus routers; la extracción completa de esas rutas es trabajo pendiente.

## Los ocho agentes requeridos

Los ocho agentes registrados en `backend/src/services/agents/` son distintos de los tres especialistas y del orquestador añadidos para la experiencia extendida. Todos aparecen en el catálogo de la API, se pueden seleccionar en `Frontend/src/Agents.jsx` y usan `POST /api/agents/:id`. El servicio común llama a Gemini, recoge el contexto del backend, limita frecuencia y registra el resultado en `rutea.ai_agent_runs` sin guardar el texto de la consulta/respuesta.

| Agente e ID | Qué hace | Contexto y conexiones activas | Quién puede usarlo |
| --- | --- | --- | --- |
| **Pregúntale a RUTEA** (`preguntale`) | Responde preguntas sobre Costa Rica y los lugares del catálogo, señala datos desconocidos y presenta fuentes. | Embeddings locales `Xenova/all-MiniLM-L6-v2` en JSONB y similitud coseno recuperan hasta cinco lugares y cinco términos del glosario; usa puntuación léxica como respaldo. Adjunta fuentes. | Viajero y administrador. |
| **Planificador de itinerarios** (`itinerario`) | Propone paradas según consulta, destino y preferencias indicadas. | Usa catálogo y coordenadas; routingService calcula con Google/ORS/OSRM según disponibilidad, consulta avisos de Bomberos y sismos recientes USGS. | Viajero y administrador. |
| **Asistente de accesibilidad** (`accesibilidad`) | Explica características de acceso documentadas y separa evidencia de información desconocida. | Recibe fichas del catálogo, atributos de accesibilidad y procedencia disponible. No completa atributos ausentes por inferencia. | Viajero y administrador. |
| **Maleta y clima** (`maleta`) | Sugiere equipaje para el destino y actividades descritas. | Consulta Open-Meteo y elevación Open-Elevation por coordenadas; considera destinos altos en sugerencias de abrigo. | Viajero y administrador. |
| **Presupuesto y gastos** (`presupuesto`) | Clasifica gastos y compara montos estimados con los reales indicados. | Recibe el tipo de cambio de Hacienda y precios de combustible RECOPE cuando están disponibles; la respuesta distingue estimación y precio verificado. | Viajero y administrador. |
| **Moderador de reseñas** (`moderacion`) | Sugiere si hay spam, ofensas o publicidad encubierta; una persona conserva la decisión final. | El formulario de agentes lo permite ejecutar manualmente. Reseñas y rutas compartidas también invocan clasificación automática cuando Gemini está configurado; la cola de moderación la resuelven moderadores/administradores. Los textos se minimizan antes de enviarlos desde el endpoint de agentes. | Moderador y administrador. |
| **Recuerdos y diario** (`recuerdos`) | Redacta una entrada breve sin inventar experiencias. | Añade al contexto las visitas recientes del pasaporte privado del titular y toma las notas de viaje de su consulta. | Viajero y administrador. |
| **Cumplimiento y privacidad** (`privacidad`) | Identifica categorías de datos personales y sugiere una redacción más privada sin repetir valores. | Se ejecuta desde el formulario de agentes para auditoría. El endpoint redacta correos, teléfonos e identificaciones detectables antes de llamar al proveedor; no es un escáner automático de todas las publicaciones. | Auditor y administrador. |

### Acceso por rol

`canRun()` valida los permisos en el backend y `/api/agents/permissions` alimenta el estado de la interfaz. El administrador puede usar los agentes; el viajero usa los seis asistentes de viaje; moderación se reserva a moderador/administrador; privacidad se reserva a auditor/administrador. Las definiciones y prompts están en archivos separados para que cada agente tenga una función identificable y mantenible.

### Especialistas y orquestador adicionales

Además de los ocho requisitos, la interfaz ofrece:

- **Explorador (`explorador`):** integra catálogo, Google Places, OpenTripMap, Wikidata, Overpass, Flickr, iNaturalist, GBIF y eBird cuando cada servicio devuelve datos.
- **Eventos y Experiencias (`eventos`):** consulta el servicio de agenda cultural y fuentes configuradas.
- **Planificador (`planificador`):** combina rutas, pronóstico/calidad del aire, Hacienda, RECOPE y avisos de Bomberos.
- **Orquestador (`orquestador`):** clasifica la intención y activa uno o dos especialistas; registra ejecuciones de especialistas y síntesis.

Estos cuatro son capacidades extendidas, no sustituyen ni cambian la cuenta de ocho agentes del requisito. Se permiten a viajeros y administradores.

## Servicios e integraciones

| Servicio | Para qué se usa |
| --- | --- |
| Gemini | Respuestas de agentes y sugerencias de clasificación de moderación. Configuración: `GEMINI_API_KEY`, `GEMINI_MODEL`. |
| Google Places API | Buscar lugares externos, detalles y fotos atribuidas. Configuración: `GOOGLE_PLACES_API_KEY`. |
| Open-Meteo | Pronóstico y calidad del aire. |
| Hacienda | Tipo de cambio de referencia USD/CRC. |
| RECOPE | Precios de combustibles cuando el endpoint configurado responde. |
| Google Routes / OpenRouteService / OSRM | Rutas y estimaciones en cadena; OSRM público es respaldo gratuito. Haversine brinda estimación geométrica si los proveedores fallan. |
| Turf.js | Distancia geográfica, filtro de lugares por radio y optimización de paradas por vecino más cercano. |
| Open-Elevation | Altitud aproximada del destino para contexto del agente de equipaje. |
| USGS Earthquake Hazards Program | GeoJSON cacheado de sismos recientes dentro del área de Costa Rica; contexto informativo, no pronóstico. |
| SNIT | Capas GeoJSON HTTPS configuradas por instalación y cacheadas en backend; no se incluye una capa por defecto. |
| Wikipedia en español | Foto thumbnail de respaldo sin llave cuando Google Places no entrega foto; se cachea y se informa la fuente. |
| Transformers.js | Modelo `Xenova/all-MiniLM-L6-v2` ejecutado localmente para embeddings del RAG del catálogo; el primer uso puede descargar el modelo. |
| Bomberos de Costa Rica | Avisos públicos para el contexto de planificación. |
| MCJ, ChepeTown (Events y Tribe), CulturaCR, OpenTripMap, Wikidata, Overpass, Flickr, iNaturalist, GBIF y eBird | Agendas culturales, atractivos, patrimonio, accesibilidad comunitaria, fotos y biodiversidad para exploración. Las tres fuentes de eventos configurables se normalizan, cachean y se entregan al agente Eventos. |
| Brevo SMTP | Correo de verificación y recuperación si se configura. Variables: `BREVO_SMTP_USER`, `BREVO_SMTP_KEY`, `MAIL_FROM`. |
| n8n | Webhooks de bienvenida y baja, más actualización programada de tipo de cambio. |

Los conectores registran información de integración cuando la tabla correspondiente está disponible, aplican límites de tiempo/caché según el servicio y conservan datos para respuestas de último valor cuando está implementado.

## Datos y persistencia

PostgreSQL usa el esquema `rutea`; los scripts están en `database/`. El dominio cubre:

- cuentas, roles, contraseñas y desafíos de correo;
- provincias, cantones, lugares, categorías, fuentes, enlaces, horarios, servicios y evidencia de accesibilidad;
- favoritos, reseñas, reportes y recomendaciones;
- visitas, sellos, insignias, retos y preferencias;
- viajes, paradas, gastos y equipaje;
- rutas/fotos comunitarias, correcciones y reclamos de negocios;
- ejecuciones de agentes, caché/logs de integraciones y tipos de cambio;
- consentimiento, auditoría y eliminación de cuenta.

La demo aplica los scripts necesarios para su esquema local. En una instalación PostgreSQL existente se deben seguir los órdenes de migración de [backend/README.md](backend/README.md), incluidas las dependencias de catálogo, pasaporte, reseñas, gobernanza, integraciones y expansión. No apliques un SQL de importación grande sobre una base existente sin revisar primero el archivo y respaldar los datos.

## Seguridad y privacidad

- Contraseñas: bcrypt; nunca se guardan en texto plano.
- Sesión: JWT firmado con `JWT_SECRET`, expiración de 30 minutos y verificación de usuario/versión de credenciales en cada petición.
- Autorización: roles validados en la API además de la interfaz.
- SQL: parámetros `$1`, `$2`, etc. en las consultas a PostgreSQL.
- Cuenta: registro exige aceptación de términos; correo verificable opcional por configuración; recuperación con desafío de un solo uso; baja verifica contraseña y registra la operación.
- Auditoría: acceso de solo lectura para auditor/administrador a registros de agentes e integraciones.
- Comunidad: fotos privadas por defecto; la visibilidad puede ser privada, amistades o pública. Contenido público pasa por moderación antes de publicarse; las rutas filtran fotos privadas y de amigos por identidad/autorización.
- Publicación: el escáner de reseñas y comunidad bloquea correos, teléfonos y cédulas costarricenses detectables antes de persistir contenido.
- Proveedores IA: el formulario de privacidad/moderación minimiza patrones de correo, teléfono e identificación; el sistema no almacena el texto de entrada/salida de la ejecución en la bitácora de IA.
- Llaves: se configuran en `backend/.env`, nunca en React. `.env.example` contiene nombres y valores de ejemplo, no credenciales productivas.

## Automatizaciones n8n

| Archivo | Activación y función |
| --- | --- |
| `n8n/bienvenida.json` | Webhook al registrar; confirma el evento de onboarding. El backend es quien envía el correo. |
| `n8n/tipo-cambio.json` | Programación diaria; llama al endpoint interno que obtiene y guarda el tipo de cambio. |
| `n8n/baja.json` | Webhook de confirmación posterior a la baja; el backend valida la contraseña, elimina la cuenta y registra la operación antes de notificarlo. |

Las credenciales del webhook usan `INTERNAL_API_KEY` (mínimo 32 caracteres). Los pasos para importar los flujos están en [n8n/README.md](n8n/README.md).

## Cómo desarrollar y verificar

1. Instala dependencias con `npm ci` dentro de `backend` y `Frontend`.
2. Para demo local, ejecuta `npm run demo` en `backend` y `npm run dev` en `Frontend`.
3. Configura `.env` para PostgreSQL, JWT y proveedores que quieras habilitar.
4. Ejecuta `npm test` en `backend`; frontend usa `npm run lint` y `npm run build`.
5. Consulta [README.md](README.md), [backend/README.md](backend/README.md) y [n8n/README.md](n8n/README.md) para configuraciones de desarrollo e integraciones.

## Funciones añadidas en la expansión actual

- **Fotografías:** la API resuelve Google Places con el ID conocido o busca una coincidencia por nombre/provincia y devuelve `photoUri` y atribución; la llave solo se usa en el backend. Las URI temporales de Google no se guardan en caché. Si Google no entrega foto, se prueban Wikipedia, Wikimedia Commons y Flickr cuando está configurado.
- **Glosario:** `database/glosario-ampliado.sql` incorpora más de cincuenta expresiones de habla, comida, cultura y naturaleza costarricense con ejemplos y enlaces de consulta; el buscador separa habla cotidiana, mesa y tradiciones/regiones.
- **Insignias:** las insignias logradas ahora tienen medallas visuales únicas en Pasaporte y Sellos; al desbloquear una aparece una tarjeta visual destacada junto con el sello que se acaba de ganar.
- **Geografía y viajes:** `proximityService` usa Turf para distancias, radio y vecino más cercano. `POST /api/trips/:id/optimize` reordena las paradas por día, guarda el orden y vuelve a calcular distancias/costo estimado de combustible. La interfaz Viajes incluye la acción de optimizar. Rutas en carretera usan Google Routes, ORS, OSRM y estimación geométrica como respaldo.
- **Mapa y agentes:** `/api/explore/earthquakes` entrega sismos USGS recientes cacheados. `/api/explore/snit-layers` publica las capas configuradas con `SNIT_GEOJSON_LAYERS`; la vista Explorar puede superponerlas. `/api/explore/proximity` permite buscar lugares por radio. La elevación de Open-Elevation entra al contexto de `maleta`.
- **RAG:** fichas, provincias y términos del glosario se vectorizan de forma asíncrona al iniciar el backend (salvo `NODE_ENV=test` o `RUTEA_INDEX_CATALOG_EMBEDDINGS=false`). Pregúntale recupera los cinco lugares y hasta cinco términos pertinentes antes de invocar Gemini. Vectores en JSONB evitan requerir extensión pgvector y el ranking léxico permite degradación si falla el modelo.
- **Amistades y resumen anual:** `database/social-year-review.sql` agrega amistades, privacidad `private/friends/public`, fecha de visita, compartición anual y tabla de embeddings. `/api/me/friends` gestiona búsqueda/solicitudes/aceptación/listado; `/api/me/year-in-review?year=YYYY` calcula visitas, cantones/provincias, distancia estimada, sellos y fotos. El resumen oficial aparece desde el 1 de diciembre; `preview=true` permite mostrarlo antes. La vista Resumen anual incluye privacidad por foto y compartir con amigos.
- **Privacidad automática:** `privacyScanner` protege envíos de reseñas y publicaciones/correcciones comunitarias al detectar correo, teléfono o formato de cédula de Costa Rica. Se rechaza la entrada con un mensaje que indica las categorías encontradas.
- **Calendario:** Viajes presenta vista mensual/semanal de paradas; `Frontend/src/utils/costa-rica-holidays.js` calcula Semana Santa y efemérides nacionales, con estilos y sugerencias turísticas que permiten añadir un destino al día seleccionado.

## Configuración y migración de la expansión

1. Desde `backend`, usa `npm ci`; para frontend repite en `Frontend`.
2. Copia `backend/.env.example` a `backend/.env`. El backend también completa valores ausentes con el archivo local ignorado `backend/env/claves.env`. Las llaves de Gemini/Google/otros son opcionales; `SNIT_GEOJSON_LAYERS` acepta hasta ocho capas públicas HTTPS como JSON de `{id,name,url}`. Déjalo en `[]` si no se configura SNIT.
3. Ejecuta la demo local con `npm run demo` en `backend` y `npm run dev` en `Frontend`. La primera indexación semántica puede descargar el modelo Transformers; se puede desactivar con `RUTEA_INDEX_CATALOG_EMBEDDINGS=false`.
4. En PostgreSQL, aplica primero las migraciones previas siguiendo `backend/README.md` y después `database/social-year-review.sql`; la demo PGlite lo aplica automáticamente.
5. Verificación: `npm test` en backend; `npm run lint` y `npm run build` en Frontend.

## Pendientes contrastados con `contexto.md`

- **Planificación espacial de producción:** el requisito describe PostGIS para cercanía y rutas. Actualmente Turf calcula con coordenadas en aplicación y optimización heurística del vecino más cercano; no hay columna/índice PostGIS ni optimización global de itinerarios. Es un pendiente explícito.
- **Roles y módulos aún incompletos:** la app no tiene panel completo de administración de usuarios/lugares/reglas de insignias; reclamos/cambios de negocio no implementan todavía ciclo completo de validación, historial y respuesta; estadísticas del negocio tampoco están completas.
- **Modelo social/media:** fotos usan `place_slug` existente como vínculo al catálogo y una URL, no un `place_id` relacional dedicado. No se implementó `user_blocks`, avatar configurable, carga segura a Supabase Storage, validación de MIME/tamaño ni eliminación de EXIF descritas en el anteproyecto.
- **Agentes:** los ocho IDs están registrados, autorizados y conectados a UI; sin `GEMINI_API_KEY` responden con el modo disponible de fallback/error según servicio. RAG abarca catálogo/glosario y no todos los documentos del proyecto.
- **Auditoría y privacidad:** el escáner cubre patrones comunes solicitados, no toda PII; no equivale a la revisión global por un auditor. Revisar políticas RLS/roles de PostgreSQL al desplegar con un usuario de BD de privilegios mínimos.
- **Producción y evidencia:** no se incluyen evidencia de hosting público, HTTPS, monitoreo, costos/respaldos, capturas finales ni importación y activación de n8n con secretos del entorno de entrega. No se afirma que la app esté desplegada.
- **Arquitectura heredada:** varias rutas antiguas siguen agrupando validación, caso de uso y consulta. Nuevos módulos sociales sí usan routes → controller → model; la refactorización global por capas sigue pendiente.

El estado de implementación se debe leer junto con [`contexto.md`](contexto.md) y la guía operativa de [`backend/README.md`](backend/README.md); los requisitos marcados como pendientes arriba requieren trabajo o evidencia antes de declarar completa la entrega del anteproyecto.
