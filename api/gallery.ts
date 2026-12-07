import { buildCatalog, galleryConnection, galleryRoot, GalleryError, imageResponse, pendingGallery, photoSigner, readAlbum } from "../server/gallery.js";

export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const root = galleryRoot();
    const connection = galleryConnection();
    if (params.has("image")) {
      if (!connection) throw new GalleryError("Imagen no disponible", 404);
      return await imageResponse(params, root, connection);
    }
    const albumId = params.get("album");
    if (!connection) {
      const catalog = pendingGallery(root);
      if (!albumId) return Response.json({ ...catalog, albums: [] }, { headers: { "Cache-Control": "no-store" } });
      const album = catalog.albums.find(item => item.id === albumId);
      if (!album) throw new GalleryError("Álbum no encontrado", 404);
      return Response.json({ connection: "pending", album, category: catalog.categories.find(item => item.id === album.categoryId),
        team: catalog.teams.find(item => item.id === album.teamId), photos: [] }, { headers: { "Cache-Control": "no-store" } });
    }
    const mapper = photoSigner(root, connection.key);
    const data = albumId ? await readAlbum(connection.source, root, albumId, mapper) : await buildCatalog(connection.source, root, mapper);
    return Response.json(data, { headers: { "Cache-Control": "public, max-age=0, s-maxage=60" } });
  } catch (error) {
    const status = error instanceof GalleryError ? error.status : 502;
    if (status >= 500) console.error("Gallery request failed", error instanceof GalleryError ? error.message : "Unexpected upstream error");
    return Response.json({ error: status === 404 ? "Álbum o imagen no encontrado" : "La galería no está disponible en este momento" }, { status, headers: { "Cache-Control": "no-store" } });
  }
}
