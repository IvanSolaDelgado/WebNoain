# Club Voleibol Noáin

Web oficial del club, construida con React, TypeScript, Vite y Tailwind CSS. Las noticias y los equipos se consultan en Sanity.

## Entornos

| Entorno | Rama | URL |
| --- | --- | --- |
| Producción | `main` | https://www.cvnoain.com |
| Preproducción | `codex/preproduccion` | https://web-noain-git-codex-preproduccion-ivansoladelgados-projects.vercel.app |

Vercel genera un despliegue automático al subir cambios a cada rama. La URL de rama de preproducción muestra su último despliegue correcto.

## Flujo de trabajo

1. Preparar los cambios en `codex/preproduccion`.
2. Comprobar el despliegue de preproducción y compartir su enlace con el equipo.
3. Recoger ajustes y esperar el OK explícito del responsable.
4. Abrir una pull request hacia `main`, revisar y fusionar tras la aprobación.
5. Comprobar el despliegue automático de producción.

No subir cambios directamente a `main` ni promover una preproducción a producción sin ese OK.

El enlace de preproducción es público: cualquiera que lo reciba puede abrirlo. Vercel añade `X-Robots-Tag: noindex` a los despliegues de preview; esto no constituye autenticación ni garantiza privacidad.

## Contenido de Sanity

Actualmente ambos entornos leen el dataset `production` del proyecto `swu4391l`. El código público no contiene credenciales de escritura. Editar o publicar desde el Studio de Sanity cambia el contenido que ve producción: la rama de Git no aísla los datos. Antes de probar cambios de contenido o esquemas, preparar un dataset de pruebas.

En preproducción, `/api/content` consulta las tres colecciones públicas previstas desde el servidor para evitar depender de la lista CORS de Sanity. No acepta consultas arbitrarias ni permite escrituras. En producción y desarrollo local se mantiene el cliente directo de Sanity. El endpoint responde 404 fuera del entorno preview.

## Galería

La galería de jornadas se encuentra en `/galeria` y usa el Drive del club. La estructura de carpetas está creada; la sincronización autónoma requiere configurar la credencial de lectura en Vercel. Consulta [la guía de la galería](docs/galeria-drive.md) para activar la conexión y publicar nuevas jornadas. El panel de administración queda fuera de esta iteración.

## Desarrollo local

1. Instalar una versión de Node compatible con las dependencias.
2. Ejecutar `npm ci` en la raíz.
3. Ejecutar `npm run dev` y abrir http://localhost:3000.
4. Ejecutar `npm run build` para generar `dist/`.

La web actual no necesita una clave de Gemini para arrancar. La configuración de Vite conserva referencias de la plantilla original, pero los componentes no utilizan esa API.

El panel de Sanity es un proyecto independiente en `studio/`; sus dependencias se instalan allí y se arranca con `npm run dev`. No es necesario para ejecutar la web pública.

## Panel de noticias

Panel privado en `/gestion-rayo`. Uso, autenticación, almacenamiento y separación de entornos: [documentación de administración](docs/administracion.md).
