# Workflows de RUTEA

Inicia n8n con `npx n8n` e importa los tres archivos JSON. Configura una credencial **Header Auth** con el encabezado `Authorization` y el valor `Bearer <INTERNAL_API_KEY>`. Selecciónala en ambos webhooks y en el nodo HTTP del flujo de Hacienda. Define ese mismo secreto, de al menos 32 caracteres, en `backend/.env`.

| Archivo | Activador | Resultado |
| --- | --- | --- |
| bienvenida.json | Webhook `rutea-bienvenida` | Confirma que Express registró el rol inicial y el consentimiento. El backend envía los correos con Brevo. |
| tipo-cambio.json | 07:00 de Costa Rica | Llama al endpoint interno de Express, que consulta Hacienda y guarda la tasa USD. |
| baja.json | Webhook `rutea-baja-confirmada` | Confirma el evento una vez que Express ha validado la contraseña, eliminado la cuenta y registrado la operación. |

Publica los flujos. En el backend, configura `N8N_WEBHOOK_URL` con la URL de producción de `rutea-bienvenida`. El backend obtiene la URL de baja sustituyendo el segmento final. Ambos eventos usan metadatos sin correo ni identificador de usuario. Ejecuta el flujo diario manualmente para validar la conexión antes de usar la programación.
