import { AdminError, readCatalog, visibleNews, publicNews, imageFromStore } from "../server/newsStore.js";

export async function GET(request: Request) {
  try {
    const { data } = await readCatalog();
    const items = visibleNews(data);
    const params = new URL(request.url).searchParams;
    if (params.has("image")) {
      const item = items.find(x => x._id === params.get("image") && x.imagePath === params.get("v"));
      if (!item) throw new AdminError("Imagen no encontrada", 404);
      return await imageFromStore(item);
    }
    return Response.json({ items: (params.get("collection") === "latest" ? items.slice(0, data.settings.homeCount) : items).map(publicNews), settings: data.settings },
      { headers: { "Cache-Control": "public, max-age=0, s-maxage=15", "X-Content-Type-Options": "nosniff" } });
  } catch (error) {
    const status = error instanceof AdminError ? error.status : 502;
    return Response.json({ error: status === 404 ? "Imagen no encontrada" : "Noticias no disponibles" }, { status, headers: { "Cache-Control": "no-store" } });
  }
}
