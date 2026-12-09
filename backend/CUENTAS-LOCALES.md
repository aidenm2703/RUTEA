# Credenciales y alta de cuentas para RUTEA en Render

## Por qué no aparecen las cuentas

`backend/env/.env` es un archivo local ignorado por Git. Render no lo lee. Además, el backend no crea cuentas automáticamente al encontrar `RUTEA_ADMIN_PASSWORD` o `RUTEA_USUARIO_PASSWORD`; las cuentas se guardan en `rutea.users` y las contraseñas se convierten a hash bcrypt.

## Variables requeridas

Configura estas cuatro variables en el servicio **backend/API** de Render, en **Environment**. También puedes importar el archivo `.env` desde el panel de Render, pero verifica que lo importas en el servicio API y no en el sitio estático del frontend:

```dotenv
RUTEA_ADMIN_EMAIL=admin@tu-dominio.com
RUTEA_ADMIN_PASSWORD=una-clave-admin-fuerte-de-al-menos-16-caracteres
RUTEA_USUARIO_EMAIL=usuario@tu-dominio.com
RUTEA_USUARIO_PASSWORD=una-clave-de-usuario-de-al-menos-12-caracteres
```

Usa los valores reales solo en el panel privado de Render o en el `.env` local ignorado. No los subas a Git, a `proyecto.md` ni al chat. El backend también acepta `RUTEA_ADMIN_EMAILS` como lista de correos permitidos para admin. Si el archivo solo tiene `RUTEA_ADMIN_EMAILS`, debe contener exactamente el correo asociado a esa contraseña; si contiene varios, agrega `RUTEA_ADMIN_EMAIL` con el correo admin que vas a provisionar.

## Provisionar en la base de datos

Con las variables configuradas en Render, abre el Shell del servicio backend y ejecuta primero el modo de validación:

```sh
npm run accounts:provision
```

Comprueba que muestra el correo y rol correctos sin mostrar contraseñas. Después ejecuta el cambio de base de datos una sola vez:

```sh
npm run accounts:provision -- --apply
```

El comando crea o actualiza esas cuentas en la base de datos conectada por `DATABASE_URL`, guarda hashes bcrypt, asigna `admin` y `traveler`, y revoca sesiones anteriores al actualizar `credential_version`. Repetirlo vuelve a cambiar las contraseñas configuradas.

Si `REQUIRE_EMAIL_VERIFICATION=true`, la cuenta de usuario debe confirmar su correo por el flujo normal. Configura el proveedor de correo antes de probar ese caso. La cuenta admin está permitida por correo.

Después de verificar ambos inicios de sesión, elimina `RUTEA_ADMIN_PASSWORD` y `RUTEA_USUARIO_PASSWORD` de Render y vuelve a desplegar. Conserva los correos y `RUTEA_ADMIN_EMAILS` si quieres que el backend pueda promover esa cuenta admin al iniciar sesión.

## Seguridad y permisos

Las contraseñas no son variables de sesión: RUTEA las guarda como hashes bcrypt. El script valida el formato antes de escribir y nunca imprime contraseñas. La API valida el JWT y los permisos por rol; el panel `/api/admin` exige `admin`, y las rutas de gobernanza de auditoría exigen `auditor` o `admin`.

Las variables de entorno de Render se configuran en el panel del servicio y se aplican al guardar/reiniciar o desplegar. El archivo local no se sincroniza automáticamente con Render.

Si `rutea.onrender.com` es un **Static Site**, los encabezados de la página se agregan en el servicio frontend de Render, en **Headers**. Agrega para `/*`: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=(self)` y `Strict-Transport-Security: max-age=31536000`. Los encabezados que define Express solo aplican a las respuestas del API. No agregues una política CSP sin probar primero recursos, fuentes y mapas en el sitio real.
