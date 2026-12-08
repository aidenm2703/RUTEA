# Agentes RUTEA: mapa actual

La API registra ejecuciones y limita el acceso por rol. El idioma se obtiene de las preferencias o `Accept-Language`. La memoria requiere consentimiento; `moderacion` y `privacidad` se excluyen por diseño.

| Agente/capacidad | Función | Contexto/datos usados | Pantalla/API | Rol permitido | Memoria personal | Verificación disponible |
|---|---|---|---|---|---|---|
| preguntale | Responde preguntas de destinos | Catálogo y consulta | Asistentes / `/api/agents/preguntale` | traveler, admin | Sí, con consentimiento | Jest: `agentsBlock1`, `agentMemoryBlock3` |
| itinerario | Organiza rutas por días | Catálogo, destinos y fechas | Viajes / `/api/agents/itinerario` | traveler, admin | Sí, con consentimiento | Jest de agentes y memoria |
| accesibilidad | Revisa accesibilidad | Atributos y preferencias | Ficha/Viajes / `/api/agents/accesibilidad` | traveler, admin | Sí, con consentimiento | Jest de agentes y memoria |
| maleta | Sugiere equipaje | Destino, fechas, clima | Viajes / `/api/agents/maleta` | traveler, admin | Sí, con consentimiento | Jest de agentes y memoria |
| presupuesto | Estima costos | Itinerario, moneda y combustible | Viajes / `/api/agents/presupuesto` | traveler, admin | Sí, con consentimiento | Jest de agentes y memoria |
| moderacion | Revisa contenido | Contenido de terceros | Moderación / `/api/agents/moderacion` | admin, moderator | Sin memoria por diseño | Roles en router |
| recuerdos | Resume recuerdos de viaje | Visitas y datos aportados | Pasaporte / `/api/agents/recuerdos` | traveler, admin | Sí, con consentimiento | Jest de agentes y memoria |
| privacidad | Revisa riesgos en contenido | Contenido de terceros | Moderación / `/api/agents/privacidad` | admin, auditor | Sin memoria por diseño | Roles en router |
| Explorador | Investiga destinos y patrimonio | Catálogo y fuentes enlazadas | Explorar / `/api/agents/explorador` | traveler, admin | Sí, con consentimiento | Registrado como capacidad especializada |
| Eventos | Consulta actividades | Agenda y fuentes de eventos | Eventos / `/api/agents/eventos` | traveler, admin | Sí, con consentimiento | Registrado como capacidad especializada |
| Planificador | Integra rutas, clima y costo | Rutas, clima y combustible | Viajes / `/api/agents/planificador` | traveler, admin | Sí, con consentimiento | Registrado como capacidad especializada |
| Orquestador | Coordina especialistas | Consulta y respuestas | Agentes / `/api/agents/orquestador` | traveler, admin | Sí, con consentimiento | Registrado como capacidad especializada |

Este mapa refleja las definiciones del backend; falta la auditoría automatizada de presencia en pantalla y las matrices con Gemini simulado para cada rol, idioma y combinación de memoria.
