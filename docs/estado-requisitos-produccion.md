# Auditoria de requisitos de RUTEA

Fecha de revision: 2026-12-09

## Alcance y metodo

La puntuacion principal usa los 20 requisitos funcionales (RF-01 a RF-20) y los 12 no funcionales (RNF-01 a RNF-12) del documento de requisitos en `contexto.md`. Un requisito completo vale 1 punto, parcial 0.5 y no implementado/roto 0. El puntaje no cuenta dos veces las historias de usuario, que trazan los mismos requisitos. La especificacion maestra distingue el MVP de las funciones de fases posteriores; el 84.4% no significa que todas las ideas futuras esten listas.

Resultado local: **84.4% (27 de 32 puntos ponderados)**. Estado asignado: **22 completos, 10 parciales y 0 no implementados** en el alcance formal RF/RNF.

## Requisitos funcionales

| Requisitos | Estado | Evidencia y limite |
|---|---|---|
| RF-01 a RF-08 | Completo | Registro/consentimiento, JWT, roles, perfil/preferencias, baja, catalogo/fichas y favoritos: `backend/src/routes/auth.routes.js`, `backend/src/routes/governance.routes.js`, `backend/src/routes/explore.routes.js`, `backend/src/routes/catalog.routes.js`; pruebas `backend/test/governance.test.js` y `backend/test/expansion.test.js`. |
| RF-09 a RF-14 | Completo | Correcciones comunitarias, resenas/moderacion, visitas, insignias y viajes: `backend/src/routes/community.routes.js`, `backend/src/routes/reviews.routes.js`, `backend/src/routes/passport.routes.js`, `backend/src/routes/trips.routes.js`; migraciones `database/expansion-v2.sql` y `database/pasaporte.sql`. |
| RF-15 | Parcial | Hay reclamos/correcciones de negocios y cola de aprobacion, pero la experiencia completa del negocio y su edicion tras aprobacion necesita una prueba de extremo a extremo. |
| RF-16 | Parcial | Los ocho agentes, controles de rol, memoria con consentimiento y bitacora estan implementados. La carga segura local encontro cero claves Gemini; las respuestas reales del proveedor no se pudieron verificar. Pruebas: `backend/test/agentMemoryBlock3.test.js` y `backend/test/expansion.test.js`. |
| RF-17 | Parcial | Servicio y ruta de tipo de cambio existen (`backend/src/services/exchangeRateService.js`). No se verifico una consulta al proveedor desde produccion en esta auditoria. |
| RF-18 | Completo | Clima y calidad del aire pasan por el servicio del backend (`backend/src/services/weatherService.js`), con timeout, cache y manejo de limite. |
| RF-19 | Parcial | Hay tres workflows JSON documentados en `n8n/`; no se pudo confirmar que esten publicados y conectados a los webhooks de produccion. |
| RF-20 | Completo | Panel y endpoints administrativos protegidos por rol, con bitacora y limites de escritura: `Frontend/src/AdminPanel.jsx`, `backend/src/routes/admin.routes.js`; pruebas `backend/test/adminManagement.test.js`. |

## Requisitos no funcionales

| Requisitos | Estado | Evidencia y limite |
|---|---|---|
| RNF-01 a RNF-03 | Completo | bcrypt, JWT y autorizacion de backend; evidencia en `backend/src/controllers/auth.controller.js`, middlewares y pruebas de `backend/test/governance.test.js`. |
| RNF-04 | Parcial | Validaciones y limites existen en las rutas principales, pero no se completo una auditoria automatizada de todos los payloads del backend. |
| RNF-05 | Parcial | Consentimiento, baja y visibilidad por elemento existen. El alcance ampliado de privacidad y las preferencias de cookies sigue incompleto. |
| RNF-06 | Parcial | Hay estilos y controles responsivos/accesibles, pero no hay una auditoria completa de teclado, lector de pantalla y contraste en las pantallas publicadas. |
| RNF-07 | Parcial | Cache, timeouts y manejo de fallos existen en varios proveedores; falta cubrir de forma uniforme cada integracion y confirmar su comportamiento en produccion. |
| RNF-08 | Parcial / sin verificar | La persona reporta el sitio publicado en Render, pero `https://rutea.onrender.com` no fue accesible desde el entorno de esta revision; no se afirma que el servicio este caido ni que este saludable. |
| RNF-09 a RNF-10 | Completo | Separacion por rutas/servicios/repositorios y registros administrativos, de agentes e integraciones. |
| RNF-11 | Parcial | Varias fichas y fuentes incluyen procedencia/fecha y muestran ausencia como desconocida; no se comprobo cobertura uniforme en todo el catalogo. |
| RNF-12 | Completo | `npm test`: 18 suites y 84 pruebas pasaron. `npm run lint` y `npm run build` del frontend pasaron. |

## Lista adicional A-G solicitada anteriormente

Esta lista incluye mejoras especificas mas amplias que el MVP formal. No se suma al 84.4% para no mezclar escalas. Cada bloque activo se califica por igual; parcial vale la mitad. El bloque A de idiomas se considera retirado por la instruccion posterior de quitar el selector.

| Bloque | Estado | Hallazgo |
|---|---|---|
| A - Idiomas | Retirado por instruccion del usuario | `Frontend/src/i18n.js` solo carga espanol (`supportedLngs: ['es']`). Los archivos de otros idiomas no se conectan; esto es coherente con retirar el selector, no con completar la solicitud antigua de multidioma. |
| B - Fotos y cuota | Parcial | Existen `backend/scripts/audit-photos.js`, `backfill-google-photos.js`, cuotas, cache y carga diferida. No se obtuvieron conteos de la base de produccion ni se ejecuto un backfill; no se gastaron llamadas Google. |
| C - Agentes y memoria | Parcial | Documentacion, memoria con consentimiento y pruebas existen. No se encontro `backend/scripts/audit-agents.js` y no hay claves Gemini cargadas localmente para una prueba real de proveedor. |
| D - Cookies | No implementado | No se encontro banner/centro de consentimiento con categorias, version, retiro y bloqueo previo de SDK opcionales. |
| E - Ajustes | Parcial | `Frontend/src/SettingsMenu.jsx` ofrece General, Perfil y Resenas; no cubre las nueve secciones solicitadas. Faltan, entre otras, sesiones y 2FA, canales completos de notificacion, facturacion de muestra y controles de datos/offline. |
| F - Amistades | Parcial | Hay solicitudes, busqueda y resumen compartido. La busqueda acepta dos caracteres (la especificacion pide tres); no se encontro `public_handle`, bloqueo completo ni perfil social con todos los controles requeridos. |
| G - Tarjeta postal | Parcial | `Frontend/src/postcard.js` genera y descarga un PNG de un formato. No se encontro el editor de plantillas/formatos ni enlace compartible con token, expiracion y revocacion. |

Con A fuera de alcance, los bloques B-G suman **41.7% (2.5 de 6 puntos)** con la regla de parcial = 0.5.

## Verificaciones de este cambio y del entorno

- Backend: 18 suites, 84 pruebas pasaron, incluida `backend/test/geminiPairing.test.js`.
- Frontend: lint y build pasaron. Vite reporto que el chunk JavaScript principal supera 500 kB minificado (aprox. 1,062 kB); conviene dividirlo antes de optimizar rendimiento.
- URL de produccion: no accesible desde este entorno de revision; la puntuacion es de codigo/documentacion y pruebas locales, no de una inspeccion visual o funcional de Render.
- El cargador local no encontro `GEMINI_API_KEY` ni `GEMINI_API_KEY_PAIR_1` a `GEMINI_API_KEY_PAIR_4`. No se imprimieron ni copiaron valores secretos. Las contrasenas de admin/usuario no son claves Gemini.
- El cargador local tampoco encontro `RUTEA_USUARIO_EMAIL`; la provision de esa cuenta viajera no puede verificarse con el entorno actual. Esto no permite inferir que Render tenga la misma configuracion.
- Se dejaron sin tocar los cambios locales preexistentes `D backend/.env.example` y `M backend/src/services/geoExploreService.js`.

## Prioridades antes de considerar cerrada la salida a produccion

1. Cargar las cuatro claves Gemini `GEMINI_API_KEY_PAIR_1` a `GEMINI_API_KEY_PAIR_4` en el servicio backend de Render, desplegar y probar una llamada autenticada por cada pareja.
2. Confirmar en Render la variable de correo de viajero y correr la provision de cuentas una sola vez; no incluir contrasenas en Git.
3. Publicar/verificar los tres workflows n8n y sus secretos/webhooks de produccion.
4. Completar y probar consentimiento de cookies, ajustes ampliados y controles de amistad/bloqueo.
5. Ejecutar la auditoria de fotos contra la base de produccion con acceso autorizado y revisar las cuotas reales de Google Cloud; no ejecutar backfill sin limite de gasto aprobado.
6. Repetir una prueba de humo de HTTPS, login de viajero/admin, permisos y agentes directamente en Render. Optimizar el chunk de frontend.
