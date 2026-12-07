import { randomUUID } from "node:crypto";
import { AdminError, readCatalog, saveCatalog, storeImage, imageFromStore } from "../server/newsStore.js";
import { loginAttempt, readSession, requireOrigin, requireSession, requireWrite, sessionCookie } from "../server/adminAuth.js";
import { boundedBody, safeId, validateNews, validateSettings } from "../server/newsValidation.js";

const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow", "X-Content-Type-Options": "nosniff" };
const json = (data: unknown, status = 200, extra = {}) => Response.json(data, { status, headers: { ...headers, ...extra } });
async function handle(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    if (request.method === "GET") {
      if (params.get("action") === "session") {
        const session = readSession(request);
        return session ? json({ authenticated: true, csrf: session.csrf }) : json({ authenticated: false }, 401);
      }
      requireSession(request);
      const { data } = await readCatalog();
      if (params.has("image")) {
        const item = data.items.find(x => x._id === params.get("image"));
        if (!item) throw new AdminError("Imagen no encontrada", 404);
        return await imageFromStore(item, true);
      }
      return json(data);
    }
    requireOrigin(request);
    if (params.get("action") === "login" && request.method === "POST") {
      const raw = JSON.parse((await boundedBody(request, 1500)).toString());
      if (typeof raw.password !== "string") throw new AdminError("Introduce la clave");
      const result = await loginAttempt(request, raw.password);
      return json({ authenticated: true, csrf: result.session.csrf }, 200, { "Set-Cookie": sessionCookie(result.token) });
    }
    requireWrite(request);
    if (params.get("action") === "logout") return json({ ok: true }, 200, { "Set-Cookie": sessionCookie("", 0) });
    if (params.get("action") === "upload" && request.method === "POST") {
      if (!["image/jpeg", "image/png", "image/webp", "image/avif"].includes(request.headers.get("content-type") ?? "")) throw new AdminError("Usa una foto JPG, PNG, WebP o AVIF", 415);
      const bytes = await boundedBody(request, 3_800_000);
      const imagePath = await storeImage(bytes);
      return json({ imagePath });
    }
    if (request.method !== "POST") return json({ error: "Método no permitido" }, 405);
    const body = JSON.parse((await boundedBody(request, 350_000)).toString());
    const { data } = await readCatalog();
    if (typeof body.revision !== "string" || body.revision !== data.revision) throw new AdminError("Otra persona ha cambiado las noticias. Recarga antes de guardar.", 409);
    const next = structuredClone(data);
    if (body.action === "save") {
      const id = body.item?._id || randomUUID();
      if (!safeId(id)) throw new AdminError("Noticia no válida");
      const index = next.items.findIndex(x => x._id === id);
      if (body.item?._id && index < 0) throw new AdminError("La noticia ya no existe", 404);
      if (index >= 0 && next.items[index].deletedAt) throw new AdminError("Restaura la noticia antes de editarla");
      const item = validateNews(body.item, id);
      if (index < 0) { if (next.items.length >= 500) throw new AdminError("Se ha alcanzado el límite de noticias"); next.items.unshift(item); }
      else next.items[index] = item;
    } else if (["trash", "restore"].includes(body.action)) {
      const item = next.items.find(x => x._id === body.id);
      if (!item) throw new AdminError("Noticia no encontrada", 404);
      item.deletedAt = body.action === "trash" ? new Date().toISOString() : undefined;
      item.published = false; item.updatedAt = new Date().toISOString();
    } else if (body.action === "order") {
      if (!Array.isArray(body.ids) || body.ids.length !== next.items.length || new Set(body.ids).size !== next.items.length || body.ids.some((id: string) => !next.items.some(x => x._id === id))) throw new AdminError("Orden no válido");
      next.items = body.ids.map((id: string) => next.items.find(x => x._id === id)!);
    } else if (body.action === "settings") next.settings = validateSettings(body.settings);
    else throw new AdminError("Acción no válida");
    return json(await saveCatalog(next, body.revision));
  } catch (error) {
    const status = error instanceof AdminError ? error.status : error instanceof SyntaxError ? 400 : 502;
    if (status >= 500) console.error("Admin request failed", error instanceof AdminError ? error.message : "Storage unavailable");
    return json({ error: error instanceof AdminError ? error.message : status === 400 ? "Petición no válida" : "No se pudo completar la operación. Inténtalo de nuevo." }, status);
  }
}
export const GET = handle;
export const POST = handle;
