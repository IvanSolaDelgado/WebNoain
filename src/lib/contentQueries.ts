export const NEWS_QUERY = `*[_type == "noticia"] | order(fecha desc) {
  _id, titulo, categoria, fecha, imagenPrincipal, contenido
}`;

export const LATEST_NEWS_QUERY = `*[_type == "noticia"] | order(fecha desc) [0...3] {
  _id, titulo, categoria, fecha, imagenPrincipal, contenido
}`;

export const TEAMS_QUERY = `*[_type == "equipo"] | order(idEquipo asc) {
  _id, idEquipo, categoria, liga, entrenador, pista, horarios, plantilla
}`;
