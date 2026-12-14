# Configurar Google para RUTEA

## Activar el botón «Continuar con Google»

1. Abre [Google Cloud Console > Clientes](https://console.cloud.google.com/auth/clients) e inicia sesión con la cuenta que administrará el proyecto.
2. Selecciona el proyecto de RUTEA o crea uno.
3. En **Google Auth Platform**, completa Branding, audiencia y datos de contacto. Para pruebas con audiencia externa, agrega las cuentas autorizadas como usuarios de prueba.
4. Crea un cliente OAuth de tipo **Aplicación web**.
5. En **Orígenes de JavaScript autorizados**, agrega el origen local que uses (`http://localhost:5173` y/o `http://127.0.0.1:5173`) y el origen HTTPS de producción. No incluyas rutas ni `/` final.
6. Copia el **ID de cliente** (termina en `.apps.googleusercontent.com`) a `GOOGLE_CLIENT_ID` en `backend/.env` y configura `GOOGLE_OAUTH_ENABLED=true`. No pongas el ID en el frontend ni publiques el archivo `.env`.
7. Reinicia el backend y comprueba `GET /api/auth/google/config`: debe responder `enabled: true`.

La configuración de Sign in with Google solo autentica la cuenta de RUTEA. No da permiso para leer o modificar Google Calendar.

## Google Calendar

La exportación `.ics` actual se puede importar manualmente en Google Calendar. La sincronización directa requiere ampliar el flujo OAuth para pedir consentimiento de Calendar, almacenar tokens de actualización cifrados y solicitar solo los permisos mínimos necesarios. En Google Cloud hay que habilitar **Google Calendar API** y configurar la pantalla de consentimiento. Para una aplicación web con backend se necesita también el **Client Secret**, guardado únicamente como `GOOGLE_CLIENT_SECRET` en el entorno del servidor. No reutilices el ID de cliente como secreto. Los alcances sensibles de Calendar pueden requerir verificación de Google antes de publicar la integración.

Consulta las guías oficiales de [obtener un Client ID web](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid) y [alcances de Calendar](https://developers.google.com/workspace/calendar/api/auth).
