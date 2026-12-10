# Claves de Gemini por parejas de agentes

Los ocho agentes registrados comparten cuatro claves independientes de Gemini: cada clave corresponde a una pareja. El backend las carga desde el entorno y selecciona la clave asignada al agente; los valores nunca se escriben en registros ni se devuelven por la API.

| Variable de entorno | Agentes que la comparten |
|---|---|
| GEMINI_API_KEY_PAIR_1 | preguntale y accesibilidad |
| GEMINI_API_KEY_PAIR_2 | itinerario y maleta |
| GEMINI_API_KEY_PAIR_3 | presupuesto y recuerdos |
| GEMINI_API_KEY_PAIR_4 | moderacion y privacidad |

Ejemplo de nombres para backend/env/.env o para el servicio backend de Render (sin incluir aqui los valores privados):

    GEMINI_API_KEY_PAIR_1=<clave-gemini-pareja-1>
    GEMINI_API_KEY_PAIR_2=<clave-gemini-pareja-2>
    GEMINI_API_KEY_PAIR_3=<clave-gemini-pareja-3>
    GEMINI_API_KEY_PAIR_4=<clave-gemini-pareja-4>
    GEMINI_MODEL=<modelo-gemini-configurado>

Cada variable de pareja debe contener su clave Gemini correspondiente. Si una clave no esta configurada, el cargador conserva la compatibilidad con GEMINI_API_KEY como respaldo. Sin una clave principal ni claves de pareja, los agentes responden con el error de configuracion del proveedor; las contrasenas de admin y viajero no habilitan Gemini.

El backend tambien reconoce los nombres heredados `GEMINI_API_KEY_4` a `GEMINI_API_KEY_7`, asignados en orden a `PAIR_1` a `PAIR_4`. Si existen ambos nombres para una pareja, tiene prioridad `GEMINI_API_KEY_PAIR_n`.

En Render, estas variables deben agregarse al servicio del backend. En el entorno local, protege el archivo con backend/scripts/secure-env.ps1 segun seguridad-claves-locales.md. Nunca guardes claves reales en Git o en documentacion.
