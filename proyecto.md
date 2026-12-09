# RUTEA ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â BitÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡cora de Naturaleza

## AmpliaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n de datos externos (implementaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n en curso)

El backend incorpora el servicio `exploreDataService` y el controlador `exploreData.controller.js` para fechas festivas, eventos naturales, guÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­as de destino, servicios cercanos, cÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡lculo solar, conservaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n, ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡reas protegidas y cantos de aves. Sus rutas viven bajo `/api/explore/`; las llamadas remotas se realizan en servidor, pasan por cachÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â© externa y bitÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡cora `integration_logs`, y el middleware entrega una respuesta JSON con estado `error` ante fallos no recuperables. `/api/explore/status` expresa la configuraciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n requerida y no promete disponibilidad real.

Fuentes aÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â±adidas: Nager.Date para feriados de Costa Rica; NASA EONET, recortado a la caja geogrÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡fica costarricense y rotulado como informaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n, no pronÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³stico; Wikivoyage/Wikipedia con CC BY-SA y enlace; Overpass con atribuciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â© OpenStreetMap; IUCN Red List v4, Protected Planet v4 y Xeno-canto v3 bajo token opcional. El cÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡lculo de salida y puesta de sol se ejecuta localmente sin una API externa. Para claves opcionales ausentes, IUCN, Protected Planet y Xeno-canto responden `not_configured`.

Variables nuevas documentadas en `backend/.env.example`: URLs de Nager.Date, NASA EONET, Wikivoyage, Wikipedia, Unsplash y Pexels, junto con claves opcionales IUCN, Protected Planet, Xeno-canto, Unsplash y Pexels, opciones VAPID y OAuth de Google. El archivo local contiene URL/base y clave de Unsplash y las tres variables VAPID; Pexels tiene URL pero no clave, y Google OAuth tiene la bandera pero no `GOOGLE_CLIENT_ID`. Las credenciales cientÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­ficas de IUCN, Protected Planet y Xeno-canto no estÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡n configuradas. Estas comprobaciones solo registran presencia, nunca el valor.

Estado: A1-A5 y A7-A9 estan en backend; guia/servicios cercanos aparecen en ficha y Biodiversidad presenta conservacion/cantos. Unsplash utiliza clave y URL del entorno; Pexels necesita su clave. Los agentes preguntale, itinerario, planificador y maleta reciben contexto nuevo. Google Identity verifica ID tokens con google-auth-library y requiere GOOGLE_OAUTH_ENABLED + GOOGLE_CLIENT_ID; falta el Client ID local, por eso no se muestra el boton. VAPID esta conectado con web-push, suscripciones y controles en Viajes; falta job de recordatorios 24 h/2 h. Pendiente: capas de mapa de eventos/areas y bloques B1-B5. Xeno-canto bloqueo la documentacion oficial; validar endpoint y terminos antes de produccion.
Calendario y Google: cada viaje tiene calendario mensual/semanal para asignar paradas por dia. GET /api/trips/:id/export.ics crea un evento de dia completo por parada, valida pertenencia al usuario y se importa manualmente desde Google Calendar > Configuracion > Importar y exportar. No es sincronizacion bidireccional. Para OAuth Calendar se necesitan GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, consentimiento de la app y scopes de Calendar; ambos IDs faltan en el entorno actual.
Panel administrativo: la consola `/#vista=admin` tiene resumen, búsqueda/edición/baja de usuarios, CRUD de lugares, glosario, insignias, sellos y eventos, moderación de reseñas, operaciones sobre viajes, control de calidad del catálogo, exportaciones CSV, estado/logs de integraciones y bitácora de acciones. Las rutas `/api/admin/*` exigen JWT con rol admin; no muestran hashes ni permiten autoeliminarse o quitarse el rol. Los correos incluidos en `RUTEA_ADMIN_EMAILS` reciben rol admin al iniciar sesión con contraseña aunque no hayan verificado correo.

El rol admin abre el panel al iniciar sesión y muestra un botón fijo «Administración» en la navegación. El resumen presenta conteos de usuarios, lugares, eventos, viajes y contenido, además de gráficas para consultas frecuentes, fichas de lugares abiertas, visitas de pasaporte por mes y distribución de cuentas por rol. Las consultas se registran en `rutea.admin_search_analytics` mediante `/api/catalog/analytics/search` y `/api/catalog/analytics/place-view`; se filtran términos que parecen correos o números telefónicos y se limitan por frecuencia. Los datos empiezan a recopilarse desde la migración `database/admin-search-analytics.sql`, por lo que las gráficas de búsquedas no representan actividad histórica.

Herramientas ampliadas: `/api/admin/quality` lista lugares sin coordenadas/fuente o con revisión de más de un año; `/api/admin/trips` permite revisar, corregir título/fechas y eliminar viajes junto con sus dependencias, con auditoría; `/api/admin/community` modera rutas, fotos públicas, correcciones de fichas y reclamos de negocios. Las identificaciones comerciales se muestran solo con los últimos cuatro dígitos. `/api/admin/export/:collection.csv` descarga lugares, eventos, glosario, insignias y sellos. Las exportaciones omiten usuarios y viajes para proteger datos personales y planes de viaje.

Google Identity: el botón unificado de Google está en registro e inicio de sesión (`Frontend/src/GoogleSignIn.jsx`, `POST /api/auth/google`). El backend lee el OAuth Client ID de tipo Web desde el entorno y valida su formato; `GOOGLE_OAUTH_ENABLED=true` y un ID válido habilitan el botón. No necesita `GOOGLE_CLIENT_SECRET`. El servidor necesita acceso HTTPS a `www.googleapis.com/oauth2/v3/certs` para verificar la firma. En esta sesión el sandbox bloquea esa salida (`EACCES`); para probar el login, iniciar `npm.cmd run demo` desde PowerShell normal de Windows, como el mismo usuario que cifra `backend/env/.env.dpapi`, con acceso a Internet. En Google Cloud se autorizan los orígenes locales de Vite y el dominio HTTPS de producción; el registro nuevo solicita aceptar términos antes de crear la cuenta.

El rol admin abre el panel al iniciar sesión y muestra un botón fijo «Administración» en la navegación. El resumen presenta conteos de usuarios, lugares, eventos, viajes y contenido, además de gráficas para consultas frecuentes, fichas de lugares abiertas, visitas de pasaporte por mes y distribución de cuentas por rol. Las consultas se registran en `rutea.admin_search_analytics` mediante `/api/catalog/analytics/search` y `/api/catalog/analytics/place-view`; se filtran términos que parecen correos o números telefónicos y se limitan por frecuencia. Los datos empiezan a recopilarse desde la migración `database/admin-search-analytics.sql`, por lo que las gráficas de búsquedas no representan actividad histórica.

## Resumen para presentar

**RUTEA** es una aplicaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n web para descubrir Costa Rica y organizar viajes con informaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n turÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­stica, cultural y natural acompaÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â±ada de sus fuentes. ReÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âºne un catÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡logo propio de lugares, mapas, agendas de eventos, observaciones de biodiversidad, planificaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n de rutas, un pasaporte digital y herramientas de comunidad. Ocho agentes especializados y cuatro capacidades de IA extendidas ayudan a consultar esa informaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n usando Gemini y datos del backend.

**Problema que atiende:** la informaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n para preparar una visita suele estar dispersa entre catÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡logos, mapas, agendas, organismos pÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âºblicos y fuentes cientÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­ficas. RUTEA la reÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âºne en una experiencia donde se puede explorar, comparar, planear y guardar lo visitado.

**Usuarios principales:** viajeros que buscan y planifican destinos; moderadores que revisan contenido de la comunidad; auditores que consultan bitÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡coras; y administradores que operan el sistema.

**Propuesta de valor:** conectar fuentes diversas y herramientas de planificaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n con una bitÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡cora personal que acompaÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â±a a la persona desde que busca un destino hasta que recuerda la visita.

## Objetivos y alcance

- Reunir lugares, actividades, naturaleza y cultura de las siete provincias.
- Ofrecer filtros por provincia/cantÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n, categorÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­a, accesibilidad, servicios, horarios, precio, fotos y otros atributos documentados.
- Combinar fuentes pÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âºblicas y comerciales mediante el backend, sin exponer claves privadas al navegador.
- Ayudar a crear itinerarios, estimar tiempo y costo, preparar equipaje y consultar el contexto del destino.
- Permitir guardar visitas, sellos, insignias, reseÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â±as, favoritos y viajes.
- Crear una comunidad con privacidad, moderaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n, solicitudes de correcciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n y controles por rol.
- Usar agentes de IA con funciones delimitadas, asignaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n de Gemini por dominio, registro de ejecuciones y reducciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n de datos personales.

## Recorrido de una persona

1. Inicia sesiÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n y entra al catÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡logo o al mapa.
2. Busca un lugar, aplica filtros y abre su ficha con fuentes, detalles y fotos.
3. Consulta eventos, biodiversidad, clima, avisos, tipo de cambio o combustible segÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âºn su viaje.
4. Pide ayuda a un agente o prepara un viaje con paradas, fechas, gastos y equipaje.
5. Registra la visita en su pasaporte, consigue sellos/insignias y, si lo desea, escribe una reseÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â±a o comparte contenido con los controles de privacidad disponibles.

## Arquitectura y conexiÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n de componentes

```mermaid
flowchart LR
  Browser[React + Vite<br/>navegador] -->|/api con token JWT| Express[Express<br/>rutas y controladores]
  Express --> MW[Middlewares<br/>JWT ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· roles ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· validaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· privacidad ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· errores]
  MW --> Services[Servicios de dominio<br/>agentes ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· rutas ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· eventos ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· clima ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· biodiversidad]
  Services --> DB[(PostgreSQL<br/>esquema rutea)]
  Services --> Cache[CachÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â© externa y bitÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡coras]
  Services --> Gemini[Gemini<br/>3 credenciales por dominio]
  Services --> Maps[Google Places ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· Google Routes ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· MapTiler]
  Services --> Open[OpenRouteService ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· OpenTripMap ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· Overpass]
  Services --> Science[iNaturalist ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· GBIF ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· Wikidata ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· eBird]
  Services --> Public[Open-Meteo ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· Hacienda ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· RECOPE ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· MCJ ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· Bomberos]
  N8N[n8n] -->|webhooks con INTERNAL_API_KEY| Express
```

En desarrollo, Vite sirve la interfaz y reenvÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­a `/api` al backend local. En producciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n, el frontend debe apuntar a la URL publicada del backend. El backend carga configuraciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n, verifica sesiÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n y rol, ejecuta la lÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³gica del dominio, consulta PostgreSQL y/o fuentes externas, registra la integraciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n cuando aplica y devuelve JSON al navegador.

### Capas del backend

| Capa | Responsabilidad | UbicaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n principal |
|---|---|---|
| Arranque y composiciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n | Carga el entorno, crea la base, registra servicios y monta Express. | `backend/src/server.js`, `backend/src/demo.js`, `backend/src/app.js` |
| ConfiguraciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n | PostgreSQL, descifrado local DPAPI y requisitos de integraciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n. | `backend/src/config/` |
| Rutas | Declara endpoints, validaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n, lÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­mites y controles de acceso. | `backend/src/routes/` |
| Controladores | Coordina operaciones de cuenta, catÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡logo, gobernanza, clima, tipo de cambio y social. | `backend/src/controllers/` |
| Modelos y repositorios | Consultas parametrizadas y acceso a tablas. | `backend/src/models/`, `backend/src/repositories/` |
| Middlewares | JWT, roles, API key interna, validaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n, privacidad, errores y promesas. | `backend/src/middlewares/` |
| Servicios | Reglas de negocio, cachÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â© y llamadas a proveedores externos. | `backend/src/services/` |

Los mÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³dulos nuevos suelen seguir `ruta ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ controlador ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ modelo/servicio`. Algunas rutas histÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³ricas mantienen consultas SQL y coordinaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n de negocio dentro del router; la separaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n completa de esas rutas es una mejora pendiente.

## QuÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â© contiene el repositorio

| Ruta | Contenido |
|---|---|
| `Frontend/` | AplicaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n React, estilos, componentes, mapas y medios. Vite es el servidor de desarrollo. |
| `backend/src/` | API Express, configuraciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n, controladores, middlewares, modelos, repositorios, rutas, servicios y agentes. |
| `backend/test/` | Pruebas Jest de autenticaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n, integraciones, gobernanza, expansiÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n, privacidad y fotos. |
| `database/` | Esquema inicial, datos semilla, migraciones y ampliaciones del catÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡logo, pasaporte, comunidad y viajes. |
| `n8n/` | Tres workflows exportados y guÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­a para conectarlos con la API. |
| `docs/` | AuditorÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­a de integraciones, guÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­a de claves locales, marca, diseÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â±o y documentos del curso. |
| `contexto.md`, `requisitos.md` | Contexto, especificaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n y alcance esperado. |
| `proyecto.md` | Resumen tÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©cnico y guion base para presentar RUTEA. |

## Interfaz: mÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³dulos visibles

- **Inicio y cuenta:** portada, registro/inicio de sesiÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n, confirmaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n de correo y recuperaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n.
- **Explorar:** catÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡logo y mapa; filtros, bÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âºsqueda, fotos, fichas completas, comparaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n y cÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³mo llegar.
- **Google Places:** bÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âºsqueda externa de lugares y detalles/fotos cuando Google los devuelve.
- **Biodiversidad:** observaciones con fotografÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­as de iNaturalist, registros de GBIF y avistamientos de eBird.
- **Eventos:** actividades del catÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡logo local, agenda cultural y proveedores configurados.
- **Glosario:** tÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©rminos de viaje, naturaleza, comida y expresiones costarricenses.
- **Agentes:** ocho agentes requeridos, especialistas y orquestador.
- **Viajes:** itinerarios, paradas, calendario, estimaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n de rutas/combustible, gastos y equipaje.
- **Pasaporte y sellos:** visitas, insignias visuales, retos y preferencias.
- **Comunidad:** rutas y fotos compartidas, correcciones del catÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡logo, reclamos de negocios y moderaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n.
- **Opiniones y favoritos:** reseÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â±as, favoritos, reportes y recomendaciones.
- **Resumen anual:** estadÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­sticas personales y compartidas segÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âºn privacidad.
- **ModeraciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n y auditorÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­a:** herramientas disponibles segÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âºn el rol.
- **Ayuda y pÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡ginas informativas:** explicaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n del producto y pÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡ginas legales del frontend.

La navegaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n se conserva en la URL como `#vista=...`; la sesiÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n se guarda en `sessionStorage` y la interfaz envÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­a el token al backend mediante `Authorization: Bearer ...`.

## API del backend

El montaje central estÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡ en `backend/src/app.js`. Los recursos bajo `/api` usan la autenticaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n configurada por el servidor; los permisos se vuelven a comprobar en el backend.

| Prefijo | Funciones principales |
|---|---|
| `GET /health` | Estado del proceso; no prueba todos los proveedores externos. |
| `/api/auth` | Registro, login, desafÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­os, verificaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n y recuperaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n de cuenta. |
| `/api/me` | Perfil, preferencias, pasaporte/visitas, recomendaciones, amistades y resumen anual. |
| `/api/catalog` | Provincias, cantones, fichas y glosario. |
| `/api/reviews` | ReseÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â±as, favoritos, reportes, recomendaciones y moderaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n. |
| `/api/community` | Rutas, fotos, correcciones, reclamos de negocios y cola de moderaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n. |
| `/api/trips` | Viajes, paradas, optimizaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n, gastos, equipaje, combustible y estimaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n de ruta. |
| `/api/agents` | CatÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡logo, permisos por rol y ejecuciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n limitada por frecuencia. |
| `/api/explore` | Estado de integraciones, eventos, biodiversidad, lugares, geocodificaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n, fotos, mapas, avisos, sismos y capas SNIT. |
| `/api/weather` | PronÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³stico y calidad del aire. |
| `/api/exchange-rate` | Tipo de cambio, almacenamiento y actualizaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n interna. |
| `/api/google-places`, `/api/places` | BÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âºsqueda de lugares, detalles y resoluciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n de fotografÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­as. |
| `/api/governance` | BitÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡coras de agentes/integraciones y solicitudes de baja segÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âºn el rol. |

Endpoints de exploraciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n: `/api/explore/status`, `/events`, `/biodiversity`, `/nearby`, `/proximity`, `/geocode`, `/place-photo`, `/tiles/:z/:x/:y`, `/safety`, `/earthquakes`, `/snit-layers` y `/weather-destinations`.

## Los ocho agentes requeridos

Los ocho agentes estÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡n registrados en `backend/src/services/agents/registered.js`, se ofrecen desde la API y la interfaz, y sus permisos se validan por rol. Cada uno tiene propÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³sito y contexto propios. Un servicio comÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âºn gestiona selecciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n de modelo, lÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­mite de frecuencia, registro de uso y llamada a Gemini.

| Agente | ID | FunciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n y contexto | Acceso |
|---|---|---|---|
| PregÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âºntale a RUTEA | `preguntale` | Responde consultas de viaje y destinos. Recupera lugares y glosario con bÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âºsqueda semÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡ntica/lÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©xica y cita el contexto disponible. | Viajero, administrador |
| Planificador de itinerarios | `itinerario` | Organiza destinos y etapas usando catÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡logo, coordenadas, rutas, clima y contexto del viaje. | Viajero, administrador |
| Asistente de accesibilidad | `accesibilidad` | Explica atributos documentados y marca como desconocida la informaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n que falta. | Viajero, administrador |
| Maleta y clima | `maleta` | Sugiere equipaje a partir de actividades, pronÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³stico y elevaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n cuando existen datos. | Viajero, administrador |
| Presupuesto y gastos | `presupuesto` | Presenta partidas y estima costos con tipo de cambio y precios de combustible disponibles. | Viajero, administrador |
| Moderador de reseÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â±as | `moderacion` | Sugiere una clasificaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n; la decisiÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n final corresponde al rol humano autorizado. | Moderador, administrador |
| Recuerdos y diario | `recuerdos` | Ayuda a redactar una bitÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡cora con visitas/notas suministradas, sin inventar experiencias. | Viajero, administrador |
| Cumplimiento y privacidad | `privacidad` | Identifica categorÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­as de datos sensibles y sugiere redacciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n; minimiza texto antes de enviarlo al proveedor. | Auditor, administrador |

## Especialistas y coordinaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n de Gemini

AdemÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡s de los ocho agentes, la experiencia extendida ofrece cuatro capacidades: **Explorador**, **Eventos**, **Planificador** y **Orquestador**. El orquestador clasifica la peticiÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n, activa uno o dos especialistas pertinentes y sintetiza sus respuestas. No reemplaza a los ocho agentes requeridos.

| Credencial Gemini | Agentes asignados |
|---|---|
| Explorador | `preguntale`, `accesibilidad`, `recuerdos`, especialista `explorador` |
| Eventos | `moderacion`, `privacidad`, especialista `eventos` |
| Planificador | `itinerario`, `maleta`, `presupuesto`, especialista `planificador`, `orquestador` |

Las claves se cargan desde el entorno y se deduplican; tres entradas idÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©nticas no crean tres credenciales ni cuotas. No se rotan claves entre agentes para eludir cuotas. Si una asignaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n no estÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡ disponible, el backend usa la clave principal.

## Inventario de APIs y conexiones

El backend lee las variables indicadas. `backend/.env.example` contiene nombres y ejemplos sin secretos. ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã¢â‚¬Å“ConfiguradaÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â significa que las variables requeridas estÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡n presentes; no garantiza cuota, permisos del plan, disponibilidad del proveedor ni ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©xito de una llamada en vivo. Las respuestas externas pueden dar error, datos vacÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­os o resultados cacheados.

### IA, mapas, lugares y rutas

| Servicio | Variables | Uso dentro de RUTEA |
|---|---|---|
| Gemini / Google AI Studio | `GEMINI_API_KEY`, `GEMINI_MODEL`; opcionales por dominio: `GEMINI_API_KEY_EXPLORER`, `GEMINI_API_KEY_EVENTS`, `GEMINI_API_KEY_PLANNER` | Respuestas de agentes, especialistas y sugerencias de moderaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n. La clave se envÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­a desde el backend, no desde el navegador. |
| Google Places API New | `GOOGLE_PLACES_API_KEY` | BÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âºsqueda y detalles de lugares, fotos y enriquecimiento de fichas. Las fotos conservan atribuciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n. |
| Google Routes API New | `GOOGLE_ROUTES_API_KEY` | Ruta de conducciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n entre dos puntos con distancia/duraciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n; usa `X-Goog-Api-Key`. |
| OpenRouteService | `OPENROUTESERVICE_API_URL`, `OPENROUTESERVICE_API_KEY` | Rutas de conducciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n, caminata, bicicleta y perfil accesible; consume el URL configurado y envÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­a la clave en `Authorization`. |
| OSRM pÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âºblico | Sin clave propia | Alternativa de conducciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n cuando los proveedores anteriores no responden. |
| EstimaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n geodÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©sica | Sin API | ÃƒÆ’Ã†â€™Ãƒâ€¦Ã‚Â¡ltima alternativa: Haversine ajustado con factores estimados, marcado como estimaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n. |
| OpenTripMap | `OPENTRIPMAP_API_URL`, `OPENTRIPMAP_API_KEY` | Atractivos y lugares cercanos para exploraciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n y contexto de agentes. |
| MapTiler | `MAPTILER_API_URL`, `MAPTILER_API_KEY` | El backend sirve mosaicos del mapa sin exponer la clave al cliente; OpenStreetMap sirve de respaldo. |
| Open-Elevation | Sin clave propia | ElevaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n aproximada para dar contexto a la preparaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n de equipaje. |
| Turf.js | Dependencia local | Distancia por radio, proximidad geogrÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡fica y heurÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­stica para ordenar paradas. |

### Eventos, biodiversidad y cultura

| Servicio | Variables | Uso dentro de RUTEA |
|---|---|---|
| eBird | `EBIRD_API_URL`, `EBIRD_API_KEY` | Observaciones recientes por coordenadas o para Costa Rica; envÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­a `X-eBirdApiToken`. |
| iNaturalist | `INATURALIST_API_URL` | Observaciones con foto, taxÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n, fecha, atribuciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n y enlace. |
| GBIF | `GBIF_API_URL` | Registros cientÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­ficos, conteo, localidad y enlace de ocurrencia. |
| Wikidata SPARQL | `WIKIDATA_API_URL` | Contexto de lugares y patrimonio. |
| Overpass / OpenStreetMap | `OVERPASS_API_URL` | Elementos geogrÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡ficos y datos comunitarios de accesibilidad y alrededores cuando existen. |
| ChepeTown ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â publicaciones | `CHEPETOWN_EVENTS_API` | Feed pÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âºblico consultado directamente, sin API key. |
| ChepeTown ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Tribe | `CHEPETOWN_TRIBE_API` | Feed pÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âºblico de eventos, sin API key. |
| CulturaCR | `CULTURACR_EVENTS_API` | Feed pÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âºblico de agenda cultural, sin API key. |
| MCJ | `MCJ_DATA_URL` | Agenda cultural del Ministerio, transformada al formato comÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âºn de eventos. |
| Ticketmaster | `TICKETMASTER_API_KEY` | Fuente opcional de eventos/boletos; vacÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­a no impide usar agenda local y feeds pÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âºblicos. |
| Flickr | `FLICKR_API_URL`, `FLICKR_API_KEY` | Fuente opcional de fotos adicionales con atribuciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n. |
| Wikimedia/Wikipedia | URLs pÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âºblicas, sin clave propia | Respaldo de imÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡genes/contenido cuando no hay una foto adecuada en otras fuentes. |

El servicio de eventos normaliza formatos distintos, elimina duplicados por tÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­tulo/fecha y filtra por fecha, provincia, cantÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n, categorÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­a y caracterÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­sticas. `configured` en el estado global indica que hay URL; `active`, `cached` o `error` en la respuesta de eventos describe el resultado del proveedor.

### Clima, economÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­a, seguridad y datos abiertos

| Servicio | Variables | Uso dentro de RUTEA |
|---|---|---|
| Open-Meteo Forecast | `OPEN_METEO_URL` | PronÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³stico por coordenadas/cantÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n para vistas y agentes de viaje. |

Pronóstico y calidad del aire se guardan en `rutea.external_cache` con TTL de 30 minutos, se agrupan las solicitudes simultáneas por cantón y, si el proveedor responde HTTP 429, se reutiliza el último dato disponible y se aplica una pausa antes del siguiente intento. Los enlaces de atribución llevan a la documentación de Open-Meteo; una respuesta 429 no debe convertirse en solicitudes repetidas desde RUTEA.
| Open-Meteo Air Quality | `OPEN_METEO_AIR_URL` | Calidad del aire que complementa el contexto de destino. |
| Hacienda Costa Rica | `HACIENDA_TC_URL` | Tipo de cambio USD/CRC; valida la respuesta y puede conservar el ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âºltimo dato correcto. |
| RECOPE | `RECOPE_DATA_URL` | Precios de combustible para estimar presupuesto. |
| Bomberos de Costa Rica | `BOMBEROS_DATA_URL` | Avisos pÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âºblicos para contexto de seguridad y planificaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n. |
| USGS | Endpoint pÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âºblico fijo, sin clave | Sismos recientes en Costa Rica, cacheados y descritos como informaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n, nunca como pronÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³stico. |
| SNIT | `SNIT_GEOJSON_LAYERS` | Lista JSON opcional de hasta ocho capas GeoJSON pÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âºblicas HTTPS que pueden superponerse al mapa. |

### Correo y automatizaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n

| Servicio | Variables | Uso |
|---|---|---|
| Brevo SMTP | `BREVO_SMTP_HOST`, `BREVO_SMTP_PORT`, `BREVO_SMTP_USER`, `BREVO_SMTP_KEY`, `MAIL_FROM` | VerificaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n y recuperaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n de cuenta mediante SMTP con STARTTLS. La clave sola no basta: tambiÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©n se necesita usuario SMTP y remitente verificado. |
| n8n | `N8N_WEBHOOK_URL`, `INTERNAL_API_KEY` | Webhook de bienvenida, actualizaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n programada del tipo de cambio y confirmaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n de baja. Los endpoints internos exigen la clave. |

## ConfiguraciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n de entorno y secretos

`backend/src/config/loadEnv.js` carga, por orden, `backend/.env`, `backend/env/.env.dpapi`, `backend/env/.env` y el formato legado `backend/env/claves.env`. Usa `dotenv.parse`, acepta espacios alrededor del valor y no filtra variables nuevas por esquema. Las variables no vacÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­as ya definidas por el sistema conservan prioridad.

En este equipo, `backend/env/.env.dpapi` estÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡ protegido con **DPAPI de Windows para el usuario actual**. El backend lo descifra solo en memoria al iniciar; el proceso debe ejecutarse con la misma cuenta de Windows que cifrÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³ el archivo. `backend/scripts/secure-env.ps1` contiene las acciones de protecciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n y ediciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n local. `backend/env/` estÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡ excluida de Git.

Variables de servidor y base que se configuran segÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âºn el entorno: `DATABASE_URL`, `JWT_SECRET`, `PORT`, `PUBLIC_APP_URL`, `INTERNAL_API_KEY`, `ALLOW_DEMO_REGISTRATION`, `REQUIRE_EMAIL_VERIFICATION`, `RUTEA_DEMO_DATA_DIR` y `RUTEA_INDEX_CATALOG_EMBEDDINGS`. Nunca se copian valores secretos a este documento ni a Git.

## Datos y persistencia

La base relacional es PostgreSQL, esquema `rutea`; la demo local usa PGlite persistente en la ruta de `RUTEA_DEMO_DATA_DIR`. Las semillas y migraciones estÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡n en `database/`.

| Dominio | Ejemplos de tablas |
|---|---|
| Ubicaciones y conocimiento | `provinces`, `cantons`, `places`, `place_links`, `glossary` |
| Cuenta y pasaporte | `users`, `auth_challenges`, `visits`, `badges`, `user_preferences` |
| Opiniones y comunidad | `reviews`, `review_reports`, `favorites`, `shared_routes`, `community_photos`, `friendships` |
| Viajes | `trips`, `trip_stops`, `trip_expenses`, `packing_items` |
| Eventos y economÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­a | `events`, `fuel_prices`, `exchange_rates` |
| IntegraciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n y bÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âºsqueda | `integration_logs`, `external_cache`, `ai_agent_runs`, `catalog_embeddings` |
| Gobernanza | `account_removals`, `year_review_shares` y datos de consentimiento/cuenta |

Las consultas SQL usan parÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡metros. Las cachÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©s reducen llamadas repetidas; varios servicios pueden conservar el ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âºltimo resultado vÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡lido si una consulta externa falla.

## Seguridad, privacidad y gobernanza

- ContraseÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â±as protegidas con bcrypt; sesiones JWT firmadas y de duraciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n limitada.
- El backend comprueba usuario y rol; ocultar una opciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n en la interfaz no reemplaza esa comprobaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n.
- Consultas parametrizadas, validaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n de entradas, lÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­mites de frecuencia y manejo central de errores.
- `privacyScanner` busca patrones comunes de correo, telÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©fono e identificaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n en reseÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â±as y aportes comunitarios antes de guardarlos.
- Las fotos comunitarias tienen niveles de visibilidad; las respuestas respetan privacidad y autorizaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n.
- La bitÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡cora de agentes guarda proveedor, estado, uso y duraciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n, no el texto completo de entrada/salida.
- AuditorÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­a de agentes e integraciones disponible para auditor/administrador.
- Rutas para desafÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­os de correo, aceptaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n de tÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©rminos y baja de cuenta.
- Claves de proveedor se usan desde el backend; el navegador nunca recibe el archivo de entorno.

## Automatizaciones n8n

Se entregan tres workflows en `n8n/`:

| Flujo | ActivaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n | ConexiÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n |
|---|---|---|
| `bienvenida.json` | Webhook `rutea-bienvenida` | Recibe metadatos de onboarding; el correo lo envÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­a el backend con Brevo cuando estÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡ configurado. |
| `tipo-cambio.json` | ProgramaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n diaria, hora Costa Rica | Llama al endpoint interno, que consulta Hacienda y guarda el valor. |
| `baja.json` | Webhook `rutea-baja-confirmada` | Recibe confirmaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n despuÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©s de validaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n, baja y registro de la operaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n en Express. |

Los workflows usan Bearer con `INTERNAL_API_KEY`. `N8N_WEBHOOK_URL` configura bienvenida. Para que corran en cada entorno hay que importarlos, vincular credenciales y activarlos; la presencia de los JSON no demuestra que una instancia productiva estÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â© activa.

## CÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³mo ejecutar y verificar

1. Instala dependencias en `backend/` y `Frontend/` con `npm ci`.
2. Configura el entorno en `backend/.env` o cifra las claves localmente con el script DPAPI en Windows.
3. Inicia el backend demo desde `backend/`: `npm run demo`.
4. Inicia Vite desde `Frontend/`: `npm run dev`.
5. Abre la URL mostrada por Vite; en la configuraciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n local habitual es `http://127.0.0.1:5173`.
6. Usa `GET /health` para comprobar que responde el proceso. Reinicia el backend despuÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©s de cambiar el entorno.

El servidor normal (`npm start`) requiere `DATABASE_URL`; la demo (`npm run demo`) usa PGlite. En producciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n se configura PostgreSQL y se aplican las migraciones segÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âºn `backend/README.md`.

Comandos de verificaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n: `npm test` en `backend/`; `npm run lint` y `npm run build` en `Frontend/`. Un estado ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã¢â‚¬Å“configuradoÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â solo confirma variables presentes; el dato en vivo depende de conectividad, credenciales vÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡lidas, cuotas y permisos del proveedor.

## Estado actual y lÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­mites conocidos

- Brevo necesita usuario SMTP y remitente ademÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡s de su clave. Ticketmaster y Flickr son fuentes opcionales.
- Una integraciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n puede estar configurada y aun asÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­ devolver error o cero resultados. eBird puede no tener observaciones para un filtro o ubicaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n.
- Las rutas usan Turf y proveedores externos; todavÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­a no hay ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­ndices PostGIS ni optimizador global de itinerarios. El ordenamiento de paradas es heurÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­stico.
- El RAG local cubre catÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡logo y glosario; guarda embeddings en JSONB y usa bÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âºsqueda lÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©xica de respaldo. No depende de pgvector ni incluye todos los documentos del proyecto.
- La moderaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n combina herramientas automÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡ticas y revisiÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n humana. El detector de datos personales reconoce patrones frecuentes, no toda informaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n sensible.
- Se debe completar despliegue, dominio/HTTPS, respaldos, monitoreo, costos y evidencia de pruebas pÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âºblicas antes de afirmar que producciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n estÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡ publicada.
- Solicitudes/reclamos de negocio, administraciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n avanzada de catÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡logo y algunas operaciones del anteproyecto tienen alcance parcial; consultar `contexto.md` y `requisitos.md` para la matriz detallada.

## Guion sugerido para una demostraciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n

1. Presentar el problema: la informaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n para viajar estÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡ distribuida en varias fuentes.
2. Filtrar el catÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡logo, abrir una ficha, mostrar procedencia/fotos y ubicarla en el mapa.
3. Consultar biodiversidad o eventos para mostrar fuentes especializadas.
4. Crear un viaje, aÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â±adir paradas y explicar rutas, clima, tipo de cambio y combustible.
5. Consultar un agente y enseÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â±ar cÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³mo el orquestador deriva la peticiÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n a especialistas.
6. Registrar una visita, mostrar el sello/insignia y explicar la privacidad de un aporte comunitario.
7. Cerrar con arquitectura, roles, seguridad y automatizaciones n8n.

**Frase de cierre:** RUTEA conecta datos, planificaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n y memoria personal para convertir la exploraciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n de Costa Rica en un recorrido que se descubre, organiza y recuerda.

## Amistades, evidencias de visita y adaptación visual

- La sección **Comunidad** incluye un espacio visible de amistades: muestra un número estable de 10 dígitos, permite copiarlo y buscar viajeros por nombre o número. Las solicitudes entrantes se pueden aceptar desde la misma sección. El número se deriva del identificador interno del usuario en el backend y no expone su correo.
- Al registrar una visita a un lugar, se puede adjuntar una foto opcional, comprimida en el navegador y guardada junto con la visita en `community_photos`. El viajero elige **solo yo**, **solo mis amigos** o **todos**. Las fotos públicas quedan pendientes de moderación; las privadas y de amistades respetan los controles de privacidad existentes. Se admiten JPG, PNG y WebP, hasta 8 MB de origen; la imagen se reduce para el límite JSON.
- El álbum comunitario acepta carga directa de fotos y ofrece los mismos tres niveles de visibilidad. Las fotos se recodifican a JPEG antes de enviarlas; no se guardan archivos temporales en el servidor.
- Las insignias y sellos disparan tonos distintos con Web Audio cuando el usuario mantiene el sonido activado. El primer gesto de guardar visita prepara el audio, como requieren los navegadores.
- En ventanas de hasta 1240 px la navegación cambia al menú adaptable; las cuadrículas del espacio comunitario y del pasaporte se apilan con reglas responsive para reducir desbordamientos en tabletas y móviles. Conviene revisar también el catálogo y los mapas con los anchos de dispositivo objetivo antes de publicar.

**Límites conocidos:** las fotos se transmiten como data URL compacta en JSON, por lo que se comprimen a menos de 110 KB de texto; no reemplaza almacenamiento de objetos para galerías de alta resolución. El número de amistad tiene 10 dígitos y se calcula de manera estable a partir del UUID; ante una colisión extremadamente improbable podrían aparecer perfiles con el mismo número.

## Asistentes contextuales, logros y fotos verificadas

- La antigua vista independiente de agentes se retiró. El hash heredado `#vista=agentes` redirige a Explorar. `Frontend/src/AgentAssistant.jsx` es un panel reutilizable que envía el contexto de la pantalla al endpoint existente `/api/agents/:id`, consulta permisos y muestra fuentes y errores de cuota. Los asistentes aparecen junto a las tareas donde aportan: destinos y accesibilidad en Explorar, eventos en Cartelera, naturaleza en Biodiversidad, planificación/itinerario/presupuesto/equipaje en Mis viajes, recuerdos en el pasaporte, privacidad en administración y moderación junto a reseñas. La ayuda incluye un directorio. Se mantienen los ocho agentes base y los especialistas ya registrados; el componente no concede permisos que el backend no otorgue.
- `Frontend/src/lib/sounds.js` centraliza el sonido de logros con Web Audio, deduplicación, tolerancia a navegadores sin audio y preferencia `user_preferences.sound_enabled` (activa por defecto). La preferencia se guarda en `/api/me/preferences`; las insignias y sellos activados por visitas usan el mismo módulo.
- Las fichas de lugares solo aceptan imágenes vinculadas a ese lugar: catálogo editorial, Google Places verificado por nombre y coordenadas, Wikimedia Commons con título coincidente, o aportes comunitarios aprobados. Se retiraron las fuentes de fotografía de stock de la cadena de fotos de lugar. Si no se encuentra una foto verificable se presenta **Sin foto verificada** y un acceso para sugerir una imagen desde Comunidad. Cada imagen presenta fuente, crédito y licencia cuando están disponibles.
- `database/sound-place-photos.sql` agrega la preferencia de sonido y metadatos `photo_url`, `photo_source`, `photo_credit`, `photo_license` y `photo_verified` a lugares, con índice único parcial para impedir asignar la misma URL a más de un destino. La migración se incorpora a la inicialización demo PGlite. Ejecuta `node scripts/audit-photos.js` desde `backend/` para obtener conteos y ejemplos; `node scripts/repair-place-photos.js --dry-run` simula la limpieza/revalidación y, sin esa opción, aplica la reparación. Los scripts necesitan `DATABASE_URL` PostgreSQL disponible.
- Google Places puede devolver una URI temporal para mostrar el recurso; por ello no se conserva esa URI como `photo_url` permanente. El crédito, la fuente y la verificación sí quedan registrados; la imagen vuelve a consultarse por backend. Las imágenes comunitarias públicas requieren aprobación de moderación; fotos privadas/de amistades se rigen por las reglas de Comunidad.
- Pruebas nuevas: `backend/test/photoIntegrity.test.js` cubre afinidad de nombre/distancia, deduplicación y bloqueo de stock; `backend/test/soundPreference.test.js` cubre preferencia predeterminada y persistencia. La comprobación visual debe incluir móvil, tableta y escritorio.

## Documentos relacionados

- [`contexto.md`](contexto.md): contexto y decisiones de diseÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â±o.
- [`requisitos.md`](requisitos.md): requisitos funcionales, tÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©cnicos y de entrega.
- [`README.md`](README.md): instrucciones generales.
- [`backend/README.md`](backend/README.md): ejecuciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n, migraciones y backend.
- [`docs/auditoria-integraciones.md`](docs/auditoria-integraciones.md): variables, integraciones y pendientes operativos.
- [`docs/seguridad-claves-locales.md`](docs/seguridad-claves-locales.md): cifrado DPAPI y ediciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n local del entorno.
- [`n8n/README.md`](n8n/README.md): importaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n y activaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n de workflows.


## Actualización Bloques 1, 2 y 3 (Agentes, Fotos Google Places y Memoria Personal)

### Bloque 1: Respuestas positivas de los agentes
- Todos los agentes (excepto `moderacion` y `privacidad`, que mantienen su formato técnico) omiten narrar campos vacíos, coordenadas crudas, IDs de OSM y frases de carencia (`no tengo`, `faltan datos`, `no se dispone`, `no consta`).
- Las preguntas generales en `preguntale` recuperan contexto país (clima, feriados, tipo de cambio, combustible, avisos, glosario y guía) sin volcar lugares aleatorios, e incluyen 3 botones de sugerencia rápida y selector de provincia.
- Postprocesado en `responseGuard.js` con un reintento reforzado y limpieza segura, registrando el evento en `ai_agent_runs` sin almacenar texto.

### Bloque 2: Fotos reales desde Google Places
- Resolución perezosa por `IntersectionObserver` y caché de `google_place_id` (Places API New Text Search con sesgo de 300 m, similitud de nombre/distancia y deduplicación).
- Cumplimiento de términos de Google: no se almacenan imágenes de Google en disco ni BD; se sirven vía `/api/explore/place-photo` y `/api/explore/place-photo/media` con regeneración automática de referencias caducadas, límite diario configurable (`GOOGLE_PHOTOS_DAILY_LIMIT=500`), bitácora en `integration_logs` y atribución visible de autor + `Google`.
- Fallback en cascada: foto propia del catálogo → Google Places → Wikimedia Commons/Wikidata → foto comunitaria aprobada → marcador de categoría ("Foto no disponible" + "Sugerir una foto").
- Scripts de mantenimiento: `backend/scripts/backfill-google-photos.js` y `backend/scripts/audit-photos.js`.

### Bloque 3: Memoria personal por usuario en los agentes
- Tablas nuevas en `database/agent-memory.sql`: `rutea.agent_conversations`, `rutea.agent_messages`, `rutea.agent_memories`, y columnas de consentimiento/retención en `rutea.user_preferences`.
- Aislamiento estricto por `user_id` del JWT, consentimiento explícito inicial, redacción previa con `privacyScanner`, exclusión de categorías sensibles y exclusión total de `moderacion` y `privacidad`.
- Protección contra inyección de prompts mediante bloque `<memoria_usuario>...</memoria_usuario>`, retención configurable (`AGENT_HISTORY_DEFAULT_RETENTION_DAYS=180`), borrado en cascada al dar de baja la cuenta, exportación JSON y panel «Lo que RUTEA recuerda de ti» en Perfil/Preferencias.

## Fotos y Google Places

Google Places pide campos básicos en Text Search y añade campos de rating, precio u horario únicamente cuando se solicitan esos filtros. Los errores/cuotas muestran una nota amable mientras la página conserva resultados locales. Las fotos de catálogo se cargan por visibilidad, se identifican por slug/ID y se reintentan antes del marcador.

## Estado de idioma y mapa de agentes (actualización)

Se retiró el selector de idioma del encabezado y de Ajustes porque la traducción automática parcial no ofrecía una experiencia fiable. La interfaz queda fijada en español; se conserva i18next para las cadenas españolas ya conectadas. Las preferencias antiguas de idioma de una cuenta ya no cambian la interfaz.

Los ocho agentes base y las cuatro capacidades se describen por función, datos, acceso y pantalla en `docs/agentes.md`. Sus ubicaciones en la interfaz son: `preguntale` (botón global y ficha), `itinerario`, `maleta` y `presupuesto` (Mis viajes), `accesibilidad` (Explorar y ficha), `moderacion` (reseñas y Moderación), `recuerdos` (Pasaporte y Resumen anual), `privacidad` (herramientas de privacidad y administración); las capacidades `explorador` (Explorar/Biodiversidad), `eventos` (Cartelera), `planificador` (Mis viajes) y `orquestador` (Pregunta libre global).

La memoria requiere consentimiento y se aísla por `user_id`. Las preferencias autorizadas son compartidas por los seis agentes personales y las capacidades; el Orquestador ahora las incluye al llamar especialistas y guarda la conversación bajo su propio ID. Los historiales se separan por agente. `moderacion` y `privacidad` no usan memoria personal por diseño, porque analizan contenido de terceros. Hay panel para revisar/desactivar memoria, redacción de datos personales, retención configurable y borrado en cascada. Pruebas: `backend/test/agentMemoryBlock3.test.js`.
