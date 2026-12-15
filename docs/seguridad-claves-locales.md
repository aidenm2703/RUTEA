# Claves locales de RUTEA

## Cifrado en Windows

Las claves locales viven en `backend/env/.env.dpapi`, protegidas con DPAPI en el ámbito del usuario actual de Windows. El repositorio no contiene la clave de descifrado: Windows solo permite abrir el archivo a la cuenta que lo protegió. El backend descifra el archivo en memoria durante el arranque y nunca imprime sus valores.

Para volver a editar las claves desde la misma cuenta de Windows:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File backend/scripts/secure-env.ps1 -Action Unlock
```

Edita `backend/env/.env.edit`, guárdalo como `backend/env/.env` y vuelve a protegerlo:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File backend/scripts/secure-env.ps1 -Action Protect
```

Protege el archivo antes de iniciar el servidor. `backend/env/` está excluida de Git.

## Asignación Gemini

El cargador conserva las entradas repetidas `GEMINI_API_KEY` del archivo para asignarlas, en orden, a los espacios Explorador, Eventos y Planificador. También admite `GEMINI_API_KEY_EXPLORER`, `GEMINI_API_KEY_EVENTS` y `GEMINI_API_KEY_PLANNER`. Las ocho herramientas/agentes heredados están asignados entre esos tres espacios; los agentes especialistas siguen el dominio correspondiente y el orquestador usa Planificador. Si faltan claves distintas, el agente usa la clave principal disponible. Las claves duplicadas se deduplican en memoria, por lo que tener tres entradas iguales no crea tres credenciales ni tres cuotas.

## Rotación sin interrumpir las APIs

Las credenciales que se mostraron en el contexto compartido deben considerarse comprometidas, aunque `backend/env/` esté excluida de Git. El alcance incluye los nombres de variable `GEMINI_API_KEY_PAIR_*`, `GOOGLE_PLACES_API_KEY`, `GOOGLE_ROUTES_API_KEY`, `GOOGLE_CALENDAR_KEY`, `GOOGLE_CLIENT_SECRET`, `JWT_SECRET`, las contraseñas de aprovisionamiento y cualquier credencial dentro de `DATABASE_URL`. No copies ni publiques sus valores al pedir ayuda.

Para conservar el servicio mientras se rotan:

1. Crea claves de reemplazo en las consolas de Gemini/Google y proveedores que correspondan. Restringe cada clave de Google a las APIs necesarias y revisa cuotas.
2. Actualiza primero las variables de Render y el archivo local desbloqueado. Para Gemini, conserva durante la transición una clave activa por cada dominio que uses; el cargador admite varios pares.
3. Despliega y verifica `/health`, el inicio de sesión, una consulta de agente, Google Places y rutas/calendario que uses. No retires la credencial vieja hasta que la nueva funcione.
4. Revoca las credenciales expuestas tras esas comprobaciones. Al cambiar `JWT_SECRET`, todas las sesiones existentes tendrán que iniciar sesión de nuevo; las cuentas y sus datos permanecen.
5. Cambia las contraseñas de aprovisionamiento y la cuenta administrativa. Genera un `JWT_SECRET` nuevo con un gestor de contraseñas o `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`; no uses un valor de ejemplo ni guardes la salida en Git.

`backend/.env.example` deja ahora los secretos vacíos y el registro público deshabilitado por defecto. Copia la plantilla y configura cada valor en el gestor de secretos del entorno; la plantilla nunca contiene credenciales operativas.
