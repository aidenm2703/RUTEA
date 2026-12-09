# Asignación de APIs a los agentes de RUTEA

Cada agente especialista tiene dos fuentes API principales. El backend prepara el contexto con las fuentes disponibles y el agente solo puede afirmar que consultó una API si sus resultados aparecen en ese contexto. Las APIs complementarias y los respaldos existentes siguen disponibles para enriquecer la respuesta cuando correspondan.

| Agente | Dos APIs principales | Dónde se consultan |
|---|---|---|
| Explorador (`explorador`) | OpenTripMap e iNaturalist | `backend/src/routes/agents.routes.js` llama `geoExplore.discoverNearby()` e `biodiversity.explore()`; las integraciones viven en `backend/src/services/geoExploreService.js` y `backend/src/services/biodiversityService.js`. Wikidata, Overpass, GBIF y eBird son fuentes complementarias. |
| Eventos (`eventos`) | Agenda Cultural MCJ y Ticketmaster | `backend/src/routes/agents.routes.js` llama `events.listEvents()`; la agregación y las claves opcionales están en `backend/src/services/eventsService.js`. |
| Planificador (`planificador`) | Google Routes y Open-Meteo | `backend/src/routes/agents.routes.js` llama `routing.calculateRoute()` y `forecastService.forCanton()`; los proveedores están en `backend/src/services/routingService.js` y `backend/src/services/weatherService.js`. Hacienda, RECOPE, seguridad y sismos son datos complementarios del plan. |
| Orquestador (`orquestador`) | Gemini API para la síntesis y las APIs de hasta dos especialistas seleccionados | `backend/src/routes/agents.routes.js` usa `routeIntent()` y ejecuta como máximo dos especialistas. El Orquestador no duplica las consultas externas; recibe sus respuestas y fuentes, y las sintetiza. |

## Configuración y memoria

- Las variables de inicio de sesión (`RUTEA_ADMIN_*`, `RUTEA_USUARIO_*`) son credenciales de cuentas y no sustituyen las claves de APIs. Las integraciones que requieren clave usan variables independientes, como `GOOGLE_ROUTES_API_KEY`, `TICKETMASTER_API_KEY` u `OPENTRIPMAP_API_KEY`.
- Algunas fuentes, como Open-Meteo o la agenda pública del MCJ, pueden funcionar sin una clave privada. Si una API con clave no está configurada o falla, el contexto puede llegar sin esos resultados; el agente no debe inventarlos.
- La memoria personal sigue funcionando de acuerdo con el consentimiento y aislamiento por usuario documentados en [agentes.md](./agentes.md). Esta asignación de fuentes no altera la memoria ni amplía los datos guardados.
- El inventario de variables requeridas por integración se mantiene en `backend/src/config/integrationStatus.js`.
