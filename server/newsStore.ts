import { get, head, put, BlobPreconditionFailedError } from "@vercel/blob";
import { randomUUID } from "node:crypto";
import type { NewsCatalog, NewsItem } from "../src/lib/newsTypes.js";

export class AdminError extends Error { constructor(message: string, public status = 400) { super(message); } }
export const contentRoot = () => `news/${process.env.VERCEL_ENV === "production" ? "production" : "preview"}`;
const options = () => ({ token: process.env.BLOB_READ_WRITE_TOKEN });
export async function readPrivateJson<T>(path: string): Promise<{ data: T; etag: string } | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const blob = await get(path, { ...options(), access: "private", useCache: false });
    if (!blob) return null;
    if (blob.statusCode !== 200 || blob.blob.size > 4_000_000) throw new AdminError("No se pudo leer el contenido", 502);
    const data = await new Response(blob.stream).json();
    // HTTP GET may expose a weak ETag after transfer encoding. Conditional writes
    // require the strong storage ETag. Confirm both refer to the same revision.
    if (blob.blob.etag.startsWith("W/")) {
      const metadata = await head(path, options());
      if (metadata.etag !== blob.blob.etag.slice(2)) continue;
      return { data, etag: metadata.etag };
    }
    return { data, etag: blob.blob.etag };
  }
  throw new AdminError("El contenido está cambiando. Inténtalo de nuevo.", 409);
}
export async function writePrivateJson(path: string, data: unknown, etag?: string) {
  return put(path, JSON.stringify(data), { ...options(), access: "private", contentType: "application/json", addRandomSuffix: false,
    allowOverwrite: !!etag, ...(etag ? { ifMatch: etag } : {}), cacheControlMaxAge: 0 });
}
export async function readCatalog() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) throw new AdminError("El almacenamiento no está configurado", 503);
  const result = await readPrivateJson<NewsCatalog>(`${contentRoot()}/catalog.json`);
  if (!result || result.data.schema !== 1) throw new AdminError("Las noticias aún no están preparadas en este entorno", 503);
  return result;
}
export async function saveCatalog(data: NewsCatalog, expected: string) {
  const current = await readCatalog();
  if (current.data.revision !== expected) throw new AdminError("Otra persona ha cambiado las noticias. Recarga antes de guardar para conservar sus cambios.", 409);
  // Immutable recovery copy; the current document is updated conditionally.
  await writePrivateJson(`${contentRoot()}/history/${current.data.revision}-${randomUUID()}.json`, current.data);
  const next = { ...data, revision: randomUUID() };
  try { await writePrivateJson(`${contentRoot()}/catalog.json`, next, current.etag); }
  catch (error) { if (error instanceof BlobPreconditionFailedError) throw new AdminError("El contenido ha cambiado. Recarga antes de guardar.", 409); throw error; }
  return next;
}
export function visibleNews(catalog: NewsCatalog) { return catalog.items.filter(item => item.published && !item.deletedAt); }
export function publicNews(item: NewsItem): NewsItem {
  const { imagePath, deletedAt, ...rest } = item;
  return { ...rest, imageUrl: imagePath ? `/api/news?image=${encodeURIComponent(item._id)}&v=${encodeURIComponent(imagePath)}` : undefined };
}
export async function imageFromStore(item: NewsItem, privateResponse = false) {
  if (!item.imagePath?.startsWith(`${contentRoot()}/images/`)) throw new AdminError("Imagen no encontrada", 404);
  const blob = await get(item.imagePath, { ...options(), access: "private" });
  if (!blob || blob.statusCode !== 200) throw new AdminError("Imagen no encontrada", 404);
  return new Response(blob.stream, { headers: { "Content-Type": "image/webp", "X-Content-Type-Options": "nosniff",
    "Cache-Control": privateResponse ? "private, no-store" : "public, max-age=60, s-maxage=60" } });
}
export async function storeImage(bytes: Uint8Array) {
  const { default: sharp } = await import("sharp");
  let output: Buffer;
  try { output = await sharp(bytes, { limitInputPixels: 40_000_000 }).rotate().resize(1800, 1800, { fit: "inside", withoutEnlargement: true }).webp({ quality: 85 }).toBuffer(); }
  catch { throw new AdminError("La foto no se puede abrir. Usa JPG, PNG, WebP o AVIF."); }
  const path = `${contentRoot()}/images/${randomUUID()}.webp`;
  await put(path, output, { ...options(), access: "private", contentType: "image/webp", addRandomSuffix: false });
  return path;
}
