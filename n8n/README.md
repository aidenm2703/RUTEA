# Workflows de RUTEA

Importa los tres JSON en tu instancia de n8n y configura una credencial SMTP en los nodos de correo. Ajusta el remitente y el destinatario del resumen diario. En los dos nodos Webhook y en el nodo HTTP Request configura una credencial **Header Auth** con nombre de encabezado `Authorization` y valor `Bearer <N8N_RUTEA_SECRET>`. Usa un secreto aleatorio de al menos 32 caracteres y guárdalo también en `backend/.env`.

| Workflow | Ejecución |
| --- | --- |
| Onboarding y correo de cuenta | Registra una cuenta, acepta los términos y comprueba que llegue el mensaje. Express registra el rol y el consentimiento antes de notificar a n8n. La verificación y la recuperación usan el mismo webhook. |
| Tipo de cambio | Configura el endpoint del backend en el nodo HTTP y ejecuta el flujo manualmente. El backend consulta al BCCR, guarda el dato y devuelve compra, venta y fecha. El flujo envía el resumen y se ejecuta todos los días a las 07:00 de Costa Rica. |
| Confirmación de baja | En una cuenta de prueba, confirma la eliminación desde Mi pasaporte. Express verifica la identidad, elimina los datos y anota la operación, luego n8n envía la confirmación al correo de esa cuenta. |

Publica los workflows y copia las dos URLs de producción de los webhooks a `N8N_WELCOME_WEBHOOK` y `N8N_ACCOUNT_REMOVED_WEBHOOK`. En el backend configura `PUBLIC_APP_URL` con el origen del frontend y `BCCR_API_TOKEN` con el token oficial. Habilita `REQUIRE_EMAIL_VERIFICATION=true` después de probar SMTP. Los webhooks de correo se envían después de guardar el cambio, y un fallo de entrega se registra en el backend. La persona puede volver a pedir el enlace de cuenta.
