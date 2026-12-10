# Despliegue de RUTEA en Render

RUTEA está configurado para desplegarse en **Render** como un **Blueprint (`render.yaml`)** con un único servicio web Node.js (que sirve tanto la API como el frontend compilado de Vite) y una base de datos **Render PostgreSQL**.

## Qué ya quedó configurado

- `render.yaml`: Blueprint listo para crear `rutea-web` (Node 20) y `rutea-db` automáticamente.
- `package.json` (raíz): scripts `render:build` y `render:start`.
- `backend/src/db/migrate.js`: ejecuta automáticamente y de forma idempotente todas las migraciones SQL de `database/` al iniciar el servidor en PostgreSQL.
- `backend/src/config/database.js`: activa SSL automáticamente para PostgreSQL en la nube.
- `backend/src/app.js`: incluye `helmet`, `compression`, `trust proxy`, `cors` opcional, `/health` para el health check de Render y entrega automática de `Frontend/dist`.

## Pasos para subirlo a Render

1. Inicia sesión en [https://dashboard.render.com](https://dashboard.render.com).
2. Haz clic en **New + → Blueprint**.
3. Conecta tu repositorio de GitHub (`RUTEA`) y elige la rama que quieras desplegar (por ejemplo `bianca` o `main`).
4. Render detectará `render.yaml` automáticamente y creará:
   - **rutea-db** (PostgreSQL)
   - **rutea-web** (Web Service con `DATABASE_URL`, `JWT_SECRET` e `INTERNAL_API_KEY` generados automáticamente)
5. En el paso de variables de entorno, pega tus llaves opcionales si las usas:
   - `GEMINI_API_KEY_PAIR_1` a `GEMINI_API_KEY_PAIR_4` (una clave por pareja de agentes)
   - También se admiten los nombres existentes `GEMINI_API_KEY_4` a `GEMINI_API_KEY_7`.
   - `GOOGLE_PLACES_API_KEY` (para fotos y lugares de Google)
   - `OPENROUTESERVICE_API_KEY`, `EBIRD_API_KEY`, `RUTEA_ADMIN_EMAILS`
6. Haz clic en **Apply** y espera ~3 minutos mientras compila el frontend, instala dependencias y aplica las migraciones iniciales.

Una vez arriba, verifica `https://<tu-app>.onrender.com/health` → `{"status":"ok"}`.

### Servicio de Render ya creado

El archivo local `backend/env/.env` no se publica ni se carga en Render. En el Dashboard, abre el servicio `rutea-web` → **Environment** y agrega las cuatro llaves como `GEMINI_API_KEY_4` a `GEMINI_API_KEY_7` (o usa los nombres `GEMINI_API_KEY_PAIR_1` a `GEMINI_API_KEY_PAIR_4`). Guarda con **Save, rebuild, and deploy**. Render no sincroniza automáticamente nuevos valores `sync: false` al actualizar un Blueprint existente; hay que agregarlos en Environment.
