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
| `backend/src/controllers/` | Coordina los casos de uso y construye las respuestas HTTP. Autenticación, catálogo, gobernanza, clima y tipo de cambio ya usan esta capa. |
| `backend/src/models/` | Consultas parametrizadas para usuarios, catálogo y gobernanza. |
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
| `/api/me` | Perfil, preferencias, pasaporte, visitas y recomendaciones personales. |
| `/api/catalog` | Provincias, cantones, glosario y fichas del catálogo. |
| `/api/reviews` | Opiniones, favoritos, reportes y cola de moderación. |
| `/api/community` | Rutas compartidas, fotos, correcciones, reclamos de negocio y moderación. |
| `/api/trips` | Viajes, paradas, gastos, equipaje y estimaciones. |
| `/api/agents` | Catálogo, permisos y ejecución de los ocho agentes y especialistas. |
| `/api/explore` | Exploración geográfica, eventos, biodiversidad, lugares cercanos, clima y mapas. |
| `/api/weather` | Pronóstico y calidad del aire por cantón. |
| `/api/exchange-rate` | Tipo de cambio vigente o último dato almacenado. |
| `/api/google-places` y `/api/places` | Búsqueda externa de lugares y fotos con atribución. |
| `/api/governance` | Bitácoras de auditoría y baja de cuenta. |

La mayoría de entradas se validan en las rutas o controladores; los módulos de autenticación, catálogo, gobernanza, clima y tipo de cambio ya conectan rutas con controladores y, donde corresponde, modelos. Algunas rutas extensas todavía contienen lógica de aplicación y consultas directamente; esa separación continúa pendiente.

## Los ocho agentes requeridos

Los ocho agentes registrados en `backend/src/services/agents/` son distintos de los tres especialistas y del orquestador añadidos para la experiencia extendida. Todos aparecen en el catálogo de la API, se pueden seleccionar en `Frontend/src/Agents.jsx` y usan `POST /api/agents/:id`. El servicio común llama a Gemini, recoge el contexto del backend, limita frecuencia y registra el resultado en `rutea.ai_agent_runs` sin guardar el texto de la consulta/respuesta.

| Agente e ID | Qué hace | Contexto y conexiones activas | Quién puede usarlo |
| --- | --- | --- | --- |
| **Pregúntale a RUTEA** (`preguntale`) | Responde preguntas sobre Costa Rica y los lugares del catálogo, señala datos desconocidos y presenta fuentes. | Busca coincidencias en provincias, fichas y glosario; adjunta enlaces de procedencia. Es una recuperación de contexto del catálogo, no un índice vectorial de documentos. | Viajero y administrador. |
| **Planificador de itinerarios** (`itinerario`) | Propone paradas según consulta, destino y preferencias indicadas. | Usa el catálogo y sus coordenadas; `routingService` calcula ruta cuando hay al menos dos puntos con coordenadas y obtiene avisos de Bomberos. | Viajero y administrador. |
| **Asistente de accesibilidad** (`accesibilidad`) | Explica características de acceso documentadas y separa evidencia de información desconocida. | Recibe fichas del catálogo, atributos de accesibilidad y procedencia disponible. No completa atributos ausentes por inferencia. | Viajero y administrador. |
| **Maleta y clima** (`maleta`) | Sugiere equipaje para el destino y actividades descritas. | Consulta el pronóstico Open-Meteo por cantón y aplica reglas de equipaje del backend; adjunta clima/calidad del aire cuando hay datos. | Viajero y administrador. |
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
| OpenRouteService / Google Routes | Rutas y estimaciones; se usa la conexión disponible/configurada. |
| Bomberos de Costa Rica | Avisos públicos para el contexto de planificación. |
| MCJ, OpenTripMap, Wikidata, Overpass, Flickr, iNaturalist, GBIF y eBird | Agenda, atractivos, patrimonio, accesibilidad comunitaria, fotos y biodiversidad para exploración. |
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
- Comunidad: fotos privadas por defecto; contenido público pasa por moderación antes de publicarse.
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

## Estado y trabajo pendiente conocido

- Las ocho definiciones están separadas por archivo y conectadas al registro, endpoint, control de acceso e interfaz. La clasificación de moderación también se utiliza automáticamente en reseñas/rutas cuando Gemini está disponible.
- El planificador actual usa un proveedor de rutas y coordenadas existentes; el cálculo de cercanía/optimización por PostGIS que promete `contexto.md` no está implementado todavía.
- `Pregúntale` recupera contexto de catálogo y glosario; aún no es RAG con un índice de documentos vectorial.
- Privacidad se activa desde el formulario con rol auditor/administrador; no se ejecuta automáticamente sobre cada contenido público.
- El análisis de datos sensibles redacta formatos comunes (correo/teléfono/identificación), pero no detecta todos los datos personales posibles.
- Controladores/modelos están conectados para autenticación, catálogo, gobernanza, clima y tipo de cambio. Rutas grandes de viajes, pasaporte, reseñas, comunidad, exploración y agentes todavía requieren completar la separación de capas indicada por `contexto.md`.
- La administración completa de usuarios/lugares/reglas, el flujo completo de cambios de negocios y evidencia de despliegue público/HTTPS/costos/respaldos siguen pendientes según los requisitos.
