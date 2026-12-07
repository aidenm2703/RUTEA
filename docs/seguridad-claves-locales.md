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

Las claves que aparecieron en el contexto compartido deben rotarse en Google AI Studio. Desbloquea el archivo local, reemplaza las claves directamente en el editor y vuelve a cifrarlo; no pegues los valores en el chat ni en registros.
