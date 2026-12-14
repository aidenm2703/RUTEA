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

RUTEA sincroniza automáticamente las paradas futuras del itinerario con el calendario principal de Google una vez que la persona conecta su cuenta. La app usa el permiso `calendar.events`; no lee los demás eventos. Los cambios en una parada actualizan su evento, y al desconectar RUTEA intenta borrar los eventos que creó.

1. En el mismo cliente OAuth web, agrega `http://127.0.0.1:3000/api/google-calendar/callback` a **URIs de redireccionamiento autorizados**. Es distinto de los orígenes JavaScript que se usan para el botón de inicio de sesión.
2. En Google Cloud habilita **Google Calendar API** para el proyecto.
3. Asegúrate de que `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` estén en `backend/env/.env`. El secreto solo va en el backend; nunca en React.
4. Configura `GOOGLE_CALENDAR_REDIRECT_URI` con la URI de callback anterior y `GOOGLE_CALENDAR_TOKEN_ENCRYPTION_KEY` con una llave aleatoria de 32 bytes codificada en Base64. La llave debe ser estable: cambiarla impide descifrar los tokens ya guardados.
5. Reinicia el backend para que aplique la migración y cargue la configuración.
6. En **Mis viajes**, pulsa **Conectar Google Calendar** y acepta el permiso. RUTEA añadirá automáticamente los itinerarios futuros y las nuevas paradas.

Para producción, configura una URI callback HTTPS con el dominio real y registra esa URI exacta en Google Cloud. Configura las mismas variables en el entorno del servidor de producción y conserva la misma llave de cifrado entre reinicios. Los alcances de Calendar pueden requerir revisión de Google antes de publicar la aplicación.

Consulta las guías oficiales de [obtener un Client ID web](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid) y [alcances de Calendar](https://developers.google.com/workspace/calendar/api/auth).
## Configuración en Render

Para este despliegue, registra en Google Cloud el origen JavaScript `https://rutea.onrender.com` y la URI exacta `https://rutea.onrender.com/api/google-calendar/callback`. En Render > `rutea-web` > Environment, configura `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` y `GOOGLE_CALENDAR_TOKEN_ENCRYPTION_KEY`. El Blueprint declara los nombres y valores públicos de callback. Activa `GOOGLE_OAUTH_ENABLED=true` después de autorizar el origen en Google Cloud. Si una credencial se publicó en un chat, revócala y genera otra antes de usarla.

`GOOGLE_CALENDAR_KEY` no se usa para acceder a calendarios privados. Calendar utiliza OAuth de servidor (`GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET`) y `GOOGLE_CALENDAR_TOKEN_ENCRYPTION_KEY` para cifrar los refresh tokens guardados. Una API key de Google solo debe configurarse con el nombre de la API que realmente use (por ejemplo, `GOOGLE_PLACES_API_KEY`) y con restricciones de API y origen/IP.
