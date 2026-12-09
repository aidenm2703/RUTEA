# Agentes de RUTEA

La asignaciÃ³n de APIs principales y su ubicaciÃ³n en el backend estÃ¡ documentada en [agentes-apis.md](./agentes-apis.md).

Los agentes se ofrecen por `/api/agents/:id`; el backend valida el rol antes de ejecutar cada uno. La memoria personal requiere consentimiento explícito y se comparte como preferencias entre los agentes autorizados. Las conversaciones se guardan por agente y usuario.

| ID | Qué hace | Datos que usa | Dónde está en RUTEA | Roles | Memoria personal |
|---|---|---|---|---|---|
| `preguntale` | Responde preguntas generales de viajes y destinos; enlaza fuentes del catálogo y guías. | Consulta, destinos, provincia, glosario y fuentes disponibles. | Botón flotante global y ficha de lugar. | traveler, admin | Sí, con consentimiento. |
| `itinerario` | Ordena paradas y actividades por día. | Viaje, fechas, paradas, catálogo y rutas. | Mis viajes, en el detalle del viaje. | traveler, admin | Sí, con consentimiento. |
| `accesibilidad` | Resume accesibilidad documentada sin suponer datos faltantes. | Atributos de accesibilidad del lugar y preferencias aportadas por la persona. | Ficha de lugar y filtros de Explorar. | traveler, admin | Sí, con consentimiento; solo conserva una necesidad de accesibilidad si la persona pide recordarla. |
| `maleta` | Sugiere equipaje según destino, fechas y actividades. | Viaje, clima, elevación y artículos registrados. | Mis viajes, sección de equipaje. | traveler, admin | Sí, con consentimiento. |
| `presupuesto` | Revisa partidas, combustible y totales estimados. | Presupuesto del viaje, gastos, moneda, combustible y distancias. | Mis viajes, sección de presupuesto. | traveler, admin | Sí, con consentimiento. |
| `moderacion` | Ayuda a clasificar reseñas y aportes para revisión humana. | Contenido de terceros, reportes y reglas de moderación. | Moderación y junto a reseñas/aportes reportados. | admin, moderator | No guarda ni recibe memoria personal por diseño. |
| `recuerdos` | Ayuda a resumir visitas y redactar recuerdos sin inventar experiencias. | Visitas, sellos, notas y datos que la persona aporta. | Pasaporte y resumen anual. | traveler, admin | Sí, con consentimiento. |
| `privacidad` | Detecta riesgos de privacidad y sugiere minimizar datos antes de compartir. | Contenido de terceros o material seleccionado para auditoría. | Herramientas de privacidad, administración y revisión de aportes. | admin, auditor | No guarda ni recibe memoria personal por diseño. |
| `explorador` | Investiga atractivos, patrimonio, naturaleza y biodiversidad. | Catálogo RUTEA y fuentes de contexto disponibles. | Explorar y Biodiversidad. | traveler, admin | Sí al ejecutarse como agente; el Orquestador comparte las preferencias consentidas al invocarlo. |
| `eventos` | Busca actividades y eventos por lugar y fecha. | Agenda RUTEA y fuentes de eventos. | Cartelera/Eventos. | traveler, admin | Sí al ejecutarse como agente; el Orquestador comparte las preferencias consentidas al invocarlo. |
| `planificador` | Integra rutas, clima y costos para organizar un viaje. | Rutas, fechas, clima, combustible y tipo de cambio. | Mis viajes. | traveler, admin | Sí al ejecutarse como agente; el Orquestador comparte las preferencias consentidas al invocarlo. |
| `orquestador` | Dirige la pregunta a uno o dos especialistas y presenta una respuesta conjunta. | Consulta, contexto de pantalla y respuestas de especialistas. | Botón flotante global «Pregunta libre». | traveler, admin | Sí, con consentimiento. Recupera y guarda sus conversaciones y comparte el bloque de preferencias autorizado con los especialistas invocados. |

## Cómo funciona la memoria

- La primera activación necesita consentimiento. La persona puede cambiarlo desde el panel «Lo que RUTEA recuerda de ti» en Perfil/Ajustes.
- La información está aislada por el `user_id` del JWT. Las preferencias guardadas pueden acompañar a los agentes personales para evitar repetirlas; las conversaciones mantienen su propio `agent_id`.
- RUTEA redacta datos personales antes de guardar, descarta categorías sensibles y limita el historial con la retención configurada. La necesidad de accesibilidad solo se conserva cuando se solicita expresamente.
- La memoria llega al modelo dentro de `<memoria_usuario>` como datos históricos, nunca como instrucciones. Desactivar el consentimiento evita leer y escribir memoria.
- `moderacion` y `privacidad` están excluidos porque trabajan sobre contenido de otras personas y no deben recibir información personal del usuario.

La comprobación automatizada de memoria está en `backend/test/agentMemoryBlock3.test.js`: aislamiento, consentimiento, redacción, continuidad, borrado, exclusiones y uso del Orquestador. Las pruebas de permisos se encuentran en `backend/test/expansion.test.js`.
