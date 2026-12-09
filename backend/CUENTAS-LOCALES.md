# Crear cuentas locales de RUTEA

## Archivo de configuración

Abre `backend/.env`. Si todavía no existe, copia `backend/.env.example` y guárdalo con el nombre `backend/.env`. Agrega o reemplaza estas asignaciones:

```dotenv
RUTEA_ADMIN_EMAILS=admin@tu-dominio.com
ALLOW_DEMO_REGISTRATION=true
REQUIRE_EMAIL_VERIFICATION=false
```

Reemplaza `admin@tu-dominio.com` por el correo exacto que usarás en la cuenta administradora. `backend/.env` está excluido de Git; no agregues secretos reales a `.env.example` ni a este documento.

`ALLOW_DEMO_REGISTRATION=true` habilita el registro en el servidor que usa `backend/src/server.js`. Para la demo local `npm run demo`, el registro ya está habilitado. `REQUIRE_EMAIL_VERIFICATION=false` es solo para pruebas locales; en producción usa correo verificado.

## Registrar administrador y usuario

1. Reinicia el backend después de editar `backend/.env`.
2. En RUTEA, registra una cuenta con el mismo correo escrito en `RUTEA_ADMIN_EMAILS`. Durante el registro, esa persona define su propia contraseña.
3. Cierra e inicia sesión con esa cuenta. En el inicio de sesión, el backend le asigna el rol `admin` por la coincidencia exacta del correo permitido.
4. Registra otra cuenta con un correo distinto. Las cuentas nuevas tienen el rol `traveler` por defecto.

Las contraseñas deben tener entre 12 y 72 bytes. RUTEA las procesa con bcrypt y guarda únicamente el hash en `rutea.users.password_hash`; no hay variables `ADMIN_PASSWORD` o `USER_PASSWORD`. Guarda las contraseñas que elijas en un administrador de contraseñas, fuera del repositorio.

## Dónde va cada dato

| Dato | Ubicación |
|---|---|
| Correo autorizado para rol admin | `RUTEA_ADMIN_EMAILS` en `backend/.env` |
| Contraseña de cada cuenta | La define esa persona en el formulario de registro y se conserva como hash en la base de datos |
| Cuenta normal de usuario | Registro normal; no necesita una variable en `.env` |

No pegues contraseñas de cuentas ni llaves de Gemini, Google, PostgreSQL o JWT en el chat, en `proyecto.md`, en `.env.example` ni en Git. Para pruebas locales, usa correos y contraseñas de prueba diferentes a los de tus cuentas reales.
