# Galería de CV Noáin

## Carpeta del club

[Galería CV Noain en Drive](https://drive.google.com/drive/folders/1VOvQVMPCNDV1DJ_MhPxIZeXkoym8ZqKw), creada con la cuenta `cvnoain@gmail.com`.

```text
Galería CV Noain/
  Infantil/Infantil femenino/Jornada 01/
  Cadete/Cadete femenino/Jornada 01/
  Juvenil/Juvenil femenino/Jornada 01/
  Sénior/Sénior A mixto/Jornada 01/
  Sénior/Sénior B mixto/Jornada 01/
```

Estas carpetas existen y están vacías. La primera iteración no publica fotografías de muestra ni cambia permisos de Drive.

## Activar la conexión una sola vez

La conexión de Google Drive del chat de Codex no se comparte con la aplicación en Vercel. Para acceder de forma autónoma y de solo lectura:

1. Con la cuenta del club, crear o elegir un proyecto en Google Cloud y habilitar **Google Drive API**.
2. Crear una cuenta de servicio para la galería. No necesita roles de administración del proyecto ni delegación de dominio.
3. En Drive, compartir **únicamente la carpeta Galería CV Noain** con el correo de esa cuenta de servicio como **Lector**. No hacer público el resto de Drive.
4. Crear una clave JSON de esa cuenta y guardarla directamente en Vercel → proyecto `web-noain` → Environment Variables, como Secret `GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON`, solo para **Preview** durante las pruebas. No pegar la clave en el chat ni subirla al repositorio.
5. `GOOGLE_DRIVE_GALLERY_ROOT_ID` ya está configurada en Preview con el ID de la carpeta raíz. Volver a desplegar `codex/preproduccion` después de añadir la credencial.
6. Comprobar que `/api/gallery` devuelve `connection: "connected"`. Hasta entonces devuelve `pending` y solo muestra la estructura vacía creada, sin afirmar que está sincronizada.

Para producción, añadir las mismas variables al entorno Production únicamente al aprobar y fusionar la galería. El código y la configuración actual de `main` no se modifican en esta iteración.

## Publicar jornadas y fotos

- Dentro de un equipo, crear una carpeta con el nombre que deba verse en la web: por ejemplo `Jornada 02 · CV Noáin - Rival`.
- Subir dentro las fotos JPG/JPEG, PNG, WebP, AVIF o GIF. Se aceptan originales de hasta 20 MB y 80 megapíxeles. La web entrega versiones WebP reducidas y sin metadatos EXIF. Para HEIC, exportar primero a JPG.
- Si una foto se llama `portada.jpg`, `portada.png`, etc., se usará de portada. Si no, se usa la primera por nombre. Los prefijos `01-`, `02-` permiten ordenar las fotos.
- Las carpetas y archivos que empiezan por `_` o `.` quedan fuera de la galería. Se ignoran accesos directos, documentos y archivos que no sean imágenes compatibles.
- Se detectan nuevas categorías y equipos siguiendo los mismos niveles. Los nombres se muestran tal cual están en Drive.
- Una vez conectada, los cambios se consultan al abrir la galería y cada minuto con la página visible. El catálogo se cachea hasta 60 segundos en Vercel: la aparición de cambios puede tardar aproximadamente 1–2 minutos. No hace falta nuevo despliegue ni una automatización de Codex para cada jornada.
- Eliminar o mover una foto fuera del álbum la retira del catálogo en la siguiente actualización. Las respuestas de imágenes ya cacheadas pueden seguir disponibles hasta 15 minutos.

La aplicación solo lee el árbol configurado y publica su contenido en la galería web. Las credenciales y los originales de Drive no se envían al navegador. No se ha implementado un panel de administración ni se ha sustituido Sanity.

## Rutas y comprobaciones

- `/galeria`: categorías, equipos, búsqueda, portadas y orden de jornadas.
- `/galeria/:albumId`: fotos y visor con teclado, cierre con Escape y foco contenido en el diálogo.
- `/api/gallery`: catálogo.
- `/api/gallery?album=...`: álbum; verifica su pertenencia al árbol de la galería.
- `/api/gallery?image=...`: imágenes mediante URL firmada, caducidad y tamaños predefinidos; no acepta destinos ni consultas de Drive arbitrarios.

```sh
npm run typecheck
npm test
npm run build
```

En local, las variables se cargan en un archivo `.env.local` ignorado por Git. Para probar las funciones junto a Vite, usar `vercel dev`; `npm run dev` por sí solo sirve el frontend y no ejecuta `/api`.

Referencias: [Google: cuentas de servicio](https://developers.google.com/identity/protocols/oauth2/service-account), [Google Drive: búsqueda de archivos](https://developers.google.com/workspace/drive/api/guides/search-files).
