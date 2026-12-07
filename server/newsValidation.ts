import type { NewsItem, NewsSettings } from "../src/lib/newsTypes.js";
import { NEWS_CATEGORIES } from "../src/lib/newsTypes.js";
import { AdminError, contentRoot } from "./newsStore.js";

const text = (value: unknown, max: number, required = false) => {
  if (typeof value !== "string" || value.length > max || (required && !value.trim())) throw new AdminError("Revisa los campos obligatorios y la longitud del texto.");
  return value.trim();
};
export const safeId = (id: unknown): id is string => typeof id === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(id);
export function validateContent(value: unknown): any[] {
  if (!Array.isArray(value) || value.length > 1000 || JSON.stringify(value).length > 250_000) throw new AdminError("El contenido es demasiado largo.");
  return value.map(block => {
    if (block?._type !== "block" || !Array.isArray(block.children) || !Array.isArray(block.markDefs)) throw new AdminError("El contenido tiene un formato no compatible.");
    if (!["normal", "h1", "h2", "h3", "h4", "h5", "h6", "blockquote"].includes(block.style ?? "normal")) throw new AdminError("Formato de párrafo no compatible.");
    const defs = block.markDefs.map((mark: any) => {
      if (mark._type !== "link" || !safeId(mark._key) || typeof mark.href !== "string" || mark.href.length > 2000 || !/^(https?:\/\/|mailto:|tel:)/i.test(mark.href)) throw new AdminError("Los enlaces deben empezar por https://, http://, mailto: o tel:.");
      return { _key: mark._key, _type: "link", href: mark.href };
    });
    const keys = new Set(["strong", "em", "underline", "strike-through", "code", ...defs.map((d: any) => d._key)]);
    const children = block.children.map((child: any) => {
      if (child._type !== "span" || typeof child.text !== "string" || !Array.isArray(child.marks) || child.marks.some((m: string) => !keys.has(m))) throw new AdminError("Texto no compatible.");
      return { _type: "span", _key: safeId(child._key) ? child._key : crypto.randomUUID(), text: child.text, marks: child.marks };
    });
    const list = block.listItem ? { listItem: ["bullet", "number"].includes(block.listItem) ? block.listItem : "bullet", level: Math.min(6, Math.max(1, Number(block.level) || 1)) } : {};
    return { _type: "block", _key: safeId(block._key) ? block._key : crypto.randomUUID(), style: block.style ?? "normal", markDefs: defs, children, ...list };
  });
}
export function validateNews(raw: any, id: string): NewsItem {
  if (!raw || typeof raw !== "object" || typeof raw.published !== "boolean") throw new AdminError("Noticia no válida.");
  const titulo = text(raw.titulo, 180, true);
  const categoria = text(raw.categoria, 30, true);
  if (!(NEWS_CATEGORIES as readonly string[]).includes(categoria)) throw new AdminError("Elige una categoría.");
  const fecha = text(raw.fecha, 40, true);
  if (!Number.isFinite(Date.parse(fecha))) throw new AdminError("La fecha no es válida.");
  const imagePath = raw.imagePath ? text(raw.imagePath, 250) : undefined;
  if (imagePath && !new RegExp(`^${contentRoot()}/images/[a-f0-9-]{36}\\.webp$`).test(imagePath)) throw new AdminError("Imagen no válida.");
  const contenido = validateContent(raw.contenido);
  if (raw.published && !contenido.some(b => b.children.some((c: any) => c.text.trim()))) throw new AdminError("Añade el contenido antes de publicar.");
  if (raw.published && !imagePath) throw new AdminError("Añade una foto de portada antes de publicar.");
  return { _id: id, titulo, categoria, fecha: new Date(fecha).toISOString(), descripcion: text(raw.descripcion ?? "", 600), contenido,
    imagePath, imageAlt: text(raw.imageAlt ?? "", 200), published: raw.published, updatedAt: new Date().toISOString() };
}
export function validateSettings(raw: any): NewsSettings {
  if (!raw || ![3, 6, 9].includes(raw.homeCount)) throw new AdminError("Elige 3, 6 o 9 noticias para la portada.");
  return { title: text(raw.title, 80, true), subtitle: text(raw.subtitle, 220), homeCount: raw.homeCount };
}
export async function boundedBody(request: Request, limit: number) {
  if (Number(request.headers.get("content-length") ?? 0) > limit) throw new AdminError("El archivo o contenido es demasiado grande", 413);
  const reader = request.body?.getReader(); if (!reader) throw new AdminError("Petición vacía");
  const chunks: Uint8Array[] = []; let size = 0;
  try { for (;;) { const { done, value } = await reader.read(); if (done) break; size += value.byteLength;
    if (size > limit) { await reader.cancel(); throw new AdminError("El archivo o contenido es demasiado grande", 413); } chunks.push(value); }
  } finally { reader.releaseLock(); }
  return Buffer.concat(chunks);
}
