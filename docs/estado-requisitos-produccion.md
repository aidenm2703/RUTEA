# Evaluacion de avance FWD de RUTEA

Fecha de revision: 2026-12-09
Rama principal revisada: main, con el cierre de esta auditoria publicado y sincronizado con origin/main. Se integro el historial de Aiden mediante fast-forward, sin reescribir los 177 commits que ya existian en esa rama.

## Resultado ponderado

- **Avance de codigo (pasos 1-4): 84.4%**. Subtotal 75.95 de 90 puntos, normalizado a 100.
- **Avance total: 84.2%**. Puntaje ponderado total 84.15 de 100.
- Es una estimacion tecnica. No equivale a una nota ni demuestra que Render tenga todas las integraciones configuradas.

| Area | Peso | Cumplimiento | Evidencia principal |
|---|---:|---:|---|
| Seguridad | 25% | 85% | bcrypt, JWT con vencimiento, validacion de rol por DB, invalidacion de sesion en logout, audit de dependencias de produccion sin hallazgos |
| Funcionalidad real | 20% | 82% | Flujo de autenticacion, viajes, catalogo, pasaporte, gobernanza, agentes y pruebas locales; el smoke test de Render no se pudo confirmar |
| Stack y arquitectura | 6% | 100% | React/Vite, Express, PostgreSQL/PGlite; config, models, controllers, routes, middlewares, services y tests en uso |
| Base de datos | 6% | 90% | Esquemas SQL, registros de gobernanza/agentes e integraciones y nuevo diagrama/diccionario; normalizacion integral de todas las tablas no auditada |
| Agentes de IA | 10% | 80% | Ocho agentes, cuatro pares de credenciales documentados, memoria y registro; llamadas reales por pareja no probadas en Render |
| APIs externas | 4% | 90% | Servicios con integraciones, timeouts/cache y manejo de errores; disponibilidad y llaves de produccion no verificadas |
| Workflows n8n | 5% | 80% | Tres JSON exportados y llamadas backend presentes; publicacion, webhooks y secretos de produccion sin comprobar |
| Pruebas | 4% | 95% | 18 suites y 84 pruebas backend aprobadas; lint y build frontend aprobados |
| GitHub | 10% | 75% | main esta actualizado y conserva el historial; no se comprobo flujo PR ni existen todas las ramas de trabajo pedidas |
| Anteproyecto y documentacion | 10% | 82% | Documentacion de proyecto y agentes, mas esquema/diccionario de 45 tablas y 314 columnas; quedan validaciones y evidencias de demo |

## Seguridad, revisada primero

No se confirmo un hallazgo critico en esta revision.

- **Alto, corregido:** cerrar sesion antes solo eliminaba el JWT del navegador. Ahora POST /api/auth/logout requiere autenticacion e incrementa credential_version; el middleware rechaza el JWT anterior. Evidencia: backend/src/controllers/auth.controller.js:80, backend/src/models/auth.model.js:70, backend/src/routes/auth.routes.js:7, backend/src/app.js:82, Frontend/src/App.jsx:276. La prueba cubre el rechazo del token revocado en backend/test/governance.test.js.
- **Medio, pendiente:** el JWT se guarda en sessionStorage (Frontend/src/App.jsx:254). Una vulnerabilidad XSS podria leerlo. Conviene migrar la sesion a cookie HttpOnly, Secure y SameSite, con proteccion CSRF y ajuste de CORS acorde al despliegue.
- **Dependencias de produccion:** npm audit --omit=dev del backend reporto 0 vulnerabilidades despues de migrar de @xenova/transformers al paquete oficial @huggingface/transformers (backend/src/services/semanticCatalogService.js:5). El audit de produccion del frontend tambien reporto 0.
- **Auditoria completa de frontend:** npm audit primero detecto cross-spawn critico en herramientas de desarrollo; npm audit fix compatible lo corrigio y la consulta final reporto 0 vulnerabilidades.
- **Dependencias de desarrollo:** npm audit completo del backend reporto 19 vulnerabilidades moderadas en dependencias de Jest/nodemon (glob y minimatch). El arreglo sugerido automaticamente implicaba bajar versiones; queda pendiente una actualizacion compatible y probada.
- Las claves, credenciales de usuario y configuracion real de Render no se imprimieron ni se copiaron al repositorio. No se verifico la configuracion del dashboard de Render.

## Funcionalidad y rendimiento

El logout revoca ahora todas las sesiones activas de la cuenta, no solo la del dispositivo actual. El cambio tiene prueba automatizada.

Las pantallas del frontend se cargan bajo demanda. El chunk inicial paso de aproximadamente 1,062 kB a 380 kB en el build local; las pantallas y el mapa quedaron en chunks propios. Esto reduce descarga inicial, aunque el bundle principal sigue por encima de 300 kB sin comprimir.

## Mejoras verificadas en esta ronda

- Backend: 18 suites, 84 pruebas aprobadas despues del logout y el cambio de Transformers.js.
- Frontend: npm run lint aprobado.
- Frontend: npm run build aprobado; chunks por pantalla/mapa generados.
- git diff --check: sin errores al revisar los cambios de codigo.
- npm audit --omit=dev: backend 0; npm audit completo del frontend: 0 despues de corregir cross-spawn.
- docs/esquema-diccionario-datos.md: diagrama ER y diccionario derivado de 45 declaraciones de tabla y 314 columnas.
- Mejoras publicadas en main: revocacion de logout, carga diferida y reemplazo de dependencia de IA, diagrama/diccionario y arreglo de dependencias del frontend. El remoto origin/main quedo sincronizado con main.

## Pendientes para acercarse al 100%

1. Ejecutar smoke tests autenticados en Render para viajero/admin, permisos, logout, los cuatro pares Gemini, APIs externas, correo y webhooks n8n; revisar los logs de despliegue.
2. Mover JWT de sessionStorage a cookie HttpOnly con CSRF/CORS configurados para los dominios reales y probar login, renovacion, logout y expiracion.
3. Actualizar Jest/nodemon y resolver las 19 alertas moderadas de desarrollo sin downgrades automaticos; repetir tests y audit completo.
4. Confirmar que cada uno de los ocho agentes llama a su modelo asignado, mantiene memoria con consentimiento y registra la ejecucion en la base de Render.
5. Confirmar en GitHub la politica de pull requests y completar ramas develop/feature/fix si el enunciado las exige.
6. Hacer una auditoria manual de accesibilidad, seguridad XSS/CSRF y el comportamiento visual en dispositivos reales.

## No verificado

- Estado y variables configuradas en Render; este entorno no valida el dashboard ni la base de datos de produccion.
- Disponibilidad de proveedores externos, envio real de correo, webhooks n8n publicados y llamadas reales de Gemini.
- Pull requests, protecciones de rama y auditoria manual de teclado/lector de pantalla.
- Requisitos propios de negocio e historias de usuario del proyecto.

**Aviso:** esta revisión cubre únicamente los requerimientos del documento general del profesor. Los requerimientos propios de la lógica de negocio de tu proyecto (tus RF, RNF e historias de usuario) no se evaluaron aquí y los revisa el profesor por separado. El porcentaje es una estimación de avance, no una nota.
