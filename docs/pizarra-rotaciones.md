# Pizarra de rotaciones

Ruta experimental: `/pizarra-rayo`. Solo habilitada cuando VERCEL_ENV no es production; sin entrada en menús ni sitemap y con noindex. El enlace no constituye autenticación. No contiene datos compartidos del club ni añade servicios de pago.

Cada navegador guarda hasta 30 equipos de 24 jugadores en localStorage (`cvnoain-rotation-board-v1`). Incluye plantilla, roles, seis inicial, rotación, fase y reemplazo de líbero. No hay sincronización entre dispositivos. Mis equipos permite exportar/importar JSON, conservando los equipos anteriores. Borrar los datos del navegador borra su copia local.

Campo visto desde el lado propio, red arriba: 4–3–2 / 5–6–1. Avance horario 1→6→5→4→3→2→1 según las [reglas FIVB](https://www.fivb.com/volleyball/the-game/). Al editar otra rotación se modifica la misma alineación inicial. El líbero queda asociado al titular elegido y solo aparece en zaga; en fase de saque sale de zona 1. Es una ayuda visual, no un registro reglamentario de sustituciones ni un acta.

Tocar permite asignar o intercambiar; arrastrar con el ratón intercambia titulares. En pantallas táctiles, el gesto vertical sobre el campo desplaza la página de forma nativa, sin capturar el puntero ni activar arrastres. Mostrar al equipo oculta edición. Compartir imagen genera un PNG en el dispositivo y utiliza compartir nativo cuando existe; en otros navegadores descarga la imagen. Se adapta a orientación vertical y horizontal sin bloquear la orientación.

Pruebas: `npm run typecheck`, `npm test`, `npm run build`; verificar interfaz y persistencia en móvil, tableta y escritorio antes de publicar.
