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

## Asignacion Gemini

El cargador conserva las entradas repetidas GEMINI_API_KEY por compatibilidad y asigna las variables explicitas de pareja a los ocho agentes registrados. La asignacion vigente esta en gemini-parejas-agentes.md. Tambien admite GEMINI_API_KEY_EXPLORER, GEMINI_API_KEY_EVENTS y GEMINI_API_KEY_PLANNER para los tres especialistas nuevos. Las claves iguales se deduplican en memoria sin imprimir sus valores.

Las claves que aparecieron en el contexto compartido deben rotarse en Google AI Studio. Desbloquea el archivo local, reemplaza las claves directamente en el editor y vuelve a cifrarlo; no pegues los valores en el chat ni en registros.
