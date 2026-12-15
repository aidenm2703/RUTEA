# RUTEA

RUTEA es una guía turística y bitácora privada de Costa Rica. La portada y las páginas legales son públicas. Los lugares, el pasaporte, las opiniones y los ocho agentes requieren sesión.

Consulta [proyecto.md](proyecto.md) para conocer los módulos, rutas, integraciones, los ocho agentes y el estado actual del proyecto.

## Ejecutar en local

Requisitos: Git y Node.js 20 o superior. Después de clonar el repositorio:

```sh
npm run verify:repo
npm ci --prefix backend
npm ci --prefix Frontend
```

Copia `backend/.env.example` a `backend/.env` y configura únicamente las integraciones que vayas a probar. En terminales separadas, inicia `npm run demo` desde `backend` y `npm run dev` desde `Frontend`. Abre [RUTEA](http://127.0.0.1:5173/). La base embebida de la demo se inicializa y actualiza al arrancar. Nunca subas `.env` ni credenciales.

El registro está deshabilitado por defecto en la plantilla. Para crear cuentas nuevas en la demo local, establece `ALLOW_DEMO_REGISTRATION=true` en `backend/.env`; la configuración de producción se controla por separado desde Render.

## Verificación automatizada

```sh
npm test --prefix backend
npm audit --prefix backend
npm audit --prefix Frontend
npm run lint --prefix Frontend
npm run build --prefix Frontend
```

`npm run verify:repo` comprueba que Git no incluya archivos `.env`, que la plantilla contenga las variables de entorno usadas por el backend y que no haya credenciales de formatos conocidos en archivos rastreados. GitHub Actions repite estas verificaciones, las suites Jest y Node, ESLint y el build en cada push a `main` y pull request hacia `main`. Revisa el resultado verde de **Actions → CI → verify** antes de entregar.

Para crear cuentas de prueba con los cinco roles, detén la API de demo y ejecuta `npm run demo -- --accounts-only` desde `backend`. Guarda las contraseñas generadas de forma privada. El comando muestra cada contraseña únicamente al crear su cuenta. Arranca de nuevo la demo. El menú **Moderación** está disponible para moderadores y administradores. **Auditoría** está disponible para auditores y administradores.

## PostgreSQL, integraciones y pruebas

Supabase aloja PostgreSQL. Express verifica las contraseñas con bcrypt y firma sesiones JWT propias. Copia `backend/.env.example` a `backend/.env` para configurar las integraciones del servidor. Ejecuta `npm test` desde `backend` y `npm run lint` y `npm run build` desde `Frontend`.

En una instalación ya inicializada, aplica las migraciones nuevas `catalogo-google-id.sql`, `resenas.sql`, `gobernanza.sql`, `tipo-cambio.sql`, `integraciones.sql` y `expansion-v2.sql` desde el directorio `database` antes del arranque con `npm start`.

## Expansión Full Stack: 3 Especialistas, Orquestador y 20 APIs

RUTEA conserva sus **8 agentes registrados** (`preguntale`, `itinerario`, `accesibilidad`, `maleta`, `presupuesto`, `moderacion`, `recuerdos`, `privacidad`) y añade un **Orquestador** (`orquestador`) que coordina tres especialistas bajo demanda:
- **Agente Explorador (`explorador`):** Google Places, OpenTripMap, Flickr (CC), Wikidata, GBIF, iNaturalist, eBird y Overpass.
- **Agente Eventos y Experiencias (`eventos`):** Agenda MCJ, Ticketmaster y agenda local (AllEvents evaluado como no viable por plan comercial exclusivo).
- **Agente Planificador (`planificador`):** Google Routes, OpenRouteService, Open-Meteo (clima y calidad del aire), Hacienda, RECOPE y avisos de Bomberos de Costa Rica.

Nuevas áreas funcionales conectadas extremo a extremo: **Mapa vivo (Leaflet/OpenStreetMap y proxy MapTiler)**, **Agenda turística con filtros por fecha**, **Planificador de viajes con comparador de costos RECOPE/Hacienda, gastos grupales y Modo Viaje**, **Explorador de biodiversidad**, **Pasaporte con colecciones/retos/preferencias** y **Comunidad viajera con moderación**.

Para verificar fotos de una ficha en la demo, detén la API y ejecuta `npm run demo -- --match-place <slug> --apply` en `backend`. El script busca una coincidencia de nombre, cantón y coordenadas. La ficha muestra «Sin foto disponible» cuando falta esa evidencia.

- [Rutas, configuración y emparejamiento de lugares](backend/README.md)
- [Diagrama entidad-relación y diccionario de datos](docs/database/modelo-y-diccionario.md)
- [Configurar Google Sign-In y conocer requisitos de Calendar](docs/google-oauth-setup.md)
- [Configuración y pruebas de las integraciones](backend/README.md#integraciones-hacienda-open-meteo-y-brevo)
- [Importación y configuración de n8n](n8n/README.md)
- [API de referencia de Hacienda](https://api.hacienda.go.cr/indicadores/tc/dolar)
- [Políticas de atribución de Places API](https://developers.google.com/maps/documentation/places/web-service/policies)

## Historial en GitHub

El desarrollo se registra en [Aiden](https://github.com/aidenm2703/RUTEA/commits/Aiden/) y la rama principal es [main](https://github.com/aidenm2703/RUTEA/commits/main/). Los cambios se pueden revisar en la [comparación Aiden con main](https://github.com/aidenm2703/RUTEA/compare/main...Aiden) y las propuestas en [Pull Requests](https://github.com/aidenm2703/RUTEA/pulls).
