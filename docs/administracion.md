# Administración de noticias

El panel está en `/gestion-rayo`. No aparece en la navegación ni en los sitemaps; responde con `noindex, nofollow`. La protección efectiva es la clave comprobada en el servidor, no el desconocimiento del enlace.

## Uso

- **Nueva noticia**: título, descripción breve, contenido con formato, categoría, fecha y foto de portada. La descripción es opcional: se usa el primer párrafo si se deja vacía.
- **Guardar borrador**: conserva la noticia sin mostrarla en la web. En una noticia publicada, este botón también la retira de la web.
- **Vista previa**: permite revisar el contenido antes de publicar.
- **Publicar noticia / Guardar y publicar cambios**: actualiza la web en unos segundos. La fecha es informativa; no programa una publicación futura.
- Las flechas de la lista cambian el orden editorial. La página de noticias y la portada respetan ese orden, omitiendo borradores y noticias de la papelera.
- **Configurar portada**: cambia el título, descripción y número de noticias visibles (3, 6 o 9).
- **Borrar** mueve la noticia a la papelera. Restaurar la devuelve como borrador para revisarla antes de volver a publicar.
- Al terminar, pulsar **Salir**. La sesión caduca a las ocho horas. Los cambios sin guardar se avisan al cerrar o cambiar de pantalla dentro del panel.

## Almacenamiento y entornos

Las noticias se guardan en Vercel Blob **privado**, almacén `cvnoain-content`, con los catálogos separados en `news/preview/` y `news/production/`. Cada actualización usa la revisión del catálogo y una escritura condicional por ETag para evitar sobrescribir cambios de otra persona. Se guarda una copia anterior en `history/`.

Las cuatro noticias y sus cuatro imágenes originales de Sanity se han copiado a Preview. Sanity no se modifica. Los equipos siguen usando la integración antigua de lectura; el panel actual solo gestiona noticias. La galería sigue usando Drive.

El catálogo público solo devuelve noticias publicadas; borradores, papelera y archivos del almacén no son accesibles directamente. Las imágenes se sirven mediante la API y se vuelven a validar como imágenes reales, se reducen y se eliminan sus metadatos. Cambiar o retirar una imagen puede tardar hasta 60 segundos en reflejarse en cachés.

## Secretos

- `ADMIN_PASSWORD_HASH`: sal y hash scrypt separados por `:`. Nunca guardar la clave en texto plano en Vercel ni en el repositorio.
- `ADMIN_SESSION_SECRET`: clave aleatoria de firma. La cookie de sesión es Secure, HttpOnly y SameSite=Strict; las escrituras exigen además mismo origen y token CSRF.
- `BLOB_READ_WRITE_TOKEN`: acceso del servidor al almacén privado.

Los tres secretos están configurados únicamente para Preview. La clave inicial y el enlace se entregan en un archivo local ignorado por Git: `credentials/acceso-panel.txt`. El archivo `.env.admin.local` contiene los secretos necesarios para mantenimiento local y también se ignora en Git. No publicar ninguno de esos archivos.

El acceso limita los fallos por dirección y ventana de 15 minutos usando almacenamiento persistente. Cambiar `ADMIN_PASSWORD_HASH` o `ADMIN_SESSION_SECRET` invalida todas las sesiones después del despliegue.

## Paso posterior a producción

No fusionar `main` sin aprobación. Para activar el panel en producción hay que copiar el catálogo revisado a `news/production/catalog.json`, copiar las fotos a su prefijo de producción, comprobar sus rutas, configurar los tres secretos en Production y desplegar el código aprobado. Nunca reutilizar directamente el catálogo de pruebas como catálogo de producción ni sobrescribirlo en cada despliegue.

## Comprobaciones

`npm run typecheck`, `npm test` y `npm run build`. La migración inicial es explícita e idempotente por rechazo: `node --env-file=.env.admin.local --import tsx scripts/migrate-news.ts` se niega a sobrescribir un catálogo existente. Las pruebas end-to-end deben usar noticias de prueba y no editar noticias del club.
