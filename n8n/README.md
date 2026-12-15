# Automatizaciones n8n de RUTEA

Los tres archivos JSON son plantillas importables y se mantienen inactivos en Git. No llevan credenciales ni secretos: cada instancia debe configurarlos desde la interfaz de n8n antes de activar los flujos. El backend no depende de n8n para iniciar, autenticar cuentas, enviar correos de verificación ni borrar una cuenta.

## Flujos incluidos

| Archivo | Evento | Qué hace | Estado en Git |
| --- | --- | --- | --- |
| `bienvenida.json` | `POST /webhook/rutea-bienvenida` | Valida el evento sanitizado de onboarding y responde con confirmación. El backend envía por Brevo los correos de verificación. | Inactivo; activar después de configurar credencial y webhook. |
| `baja.json` | `POST /webhook/rutea-baja-confirmada` | Valida la notificación de baja después de que el backend validó la contraseña, eliminó la cuenta y registró la operación. | Inactivo; activar después de configurar credencial y webhook. |
| `tipo-cambio.json` | Todos los días a las 07:00 de Costa Rica | Llama al backend para consultar Hacienda y guardar el tipo de cambio. | Inactivo; requiere configurar URL y credencial. |

Los webhooks reciben solo `type`, `role` y `termsVersion` en onboarding, y solo `type` en una baja. No reciben correo, nombre, ID de cuenta ni contraseña. Las ejecuciones correctas, fallidas y manuales no se guardan en el flujo para reducir la retención de datos.

## Instalación y configuración

1. Inicia una instancia n8n con HTTPS y una cuenta administradora protegida. Importa `bienvenida.json`, `baja.json` y `tipo-cambio.json` desde **Overview → Add workflow → Import from File**.
2. En **Credentials**, crea una credencial **HTTP Header Auth**. Configura el nombre del encabezado como `Authorization` y el valor como `Bearer <INTERNAL_API_KEY>`. Genera una clave aleatoria de al menos 32 caracteres y guarda el mismo valor directamente en el gestor de secretos de Render como `INTERNAL_API_KEY`. No pegues el secreto en Git, una captura o un registro.
3. Abre los dos nodos **Evento de RUTEA** y selecciona esa credencial en **Authentication → Header Auth**.
4. En el nodo HTTP **Actualizar dato oficial**, elige **Generic Credential Type → Header Auth** y selecciona la misma credencial.
5. En el nodo **Actualizar dato oficial**, cambia `https://CONFIGURAR-RUTEA-API` por el dominio HTTPS público actual del backend, por ejemplo `https://<servicio>.onrender.com`. Conserva el sufijo `/api/internal/exchange-rate/refresh`.
6. Guarda los tres flujos y prueba el flujo de Hacienda manualmente. Revisa la respuesta y el registro de integración del backend; luego activa cada workflow en n8n.
7. Copia la URL **Production** del webhook `rutea-bienvenida` y guárdala en Render como `N8N_WEBHOOK_URL`. RUTEA construye la URL de baja reemplazando el último segmento por `rutea-baja-confirmada`. Reinicia/reimplementa el backend para cargar el valor.
8. Mantén `ALLOW_DEMO_REGISTRATION` habilitado solo cuando quieras aceptar cuentas nuevas; de lo contrario el flujo de bienvenida no recibirá eventos de registro. Las cuentas existentes siguen iniciando sesión.

El secreto de n8n debe ser el mismo que `INTERNAL_API_KEY` del backend. El backend rechaza llamadas internas si falta, tiene menos de 32 caracteres o no coincide; el endpoint del tipo de cambio también limita las solicitudes. Usa siempre HTTPS entre servicios.

## Verificación desde un clon

Desde la raíz del repositorio ejecuta `npm run verify:repo`, `npm ci --prefix backend` y `npm test --prefix backend`. La suite Node valida que los JSON se puedan importar, que los endpoints y tipos de evento coincidan con el backend, que Hacienda no apunte a localhost y que los flujos no incluyan credenciales. GitHub Actions ejecuta también Jest, ESLint y el build del frontend en cada push a `main` y en cada pull request.

Los archivos se dejan deliberadamente inactivos porque la activación requiere una instancia externa de n8n, credenciales privadas y el dominio de despliegue del backend. Esos valores no deben subirse a Git.
