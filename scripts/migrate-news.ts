// Run once with: node --env-file=.env.admin.local --import tsx scripts/migrate-news.ts
import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import imageUrlBuilder from "@sanity/image-url";
import { contentRoot, readPrivateJson, storeImage, writePrivateJson } from "../server/newsStore.js";
import { DEFAULT_NEWS_SETTINGS, type NewsCatalog } from "../src/lib/newsTypes.js";

if (process.env.VERCEL_ENV !== "preview") throw new Error("This migration is restricted to preview.");
const path = `${contentRoot()}/catalog.json`;
if (await readPrivateJson(path)) throw new Error("A catalogue already exists. Refusing to overwrite editorial changes.");
const url = new URL("https://swu4391l.api.sanity.io/v2024-01-15/data/query/production");
url.searchParams.set("query", '*[_type == "noticia" && !(_id in path("drafts.**"))] | order(fecha desc)');
const response = await fetch(url);
if (!response.ok) throw new Error("Cannot read original news.");
const { result } = await response.json();
if (!Array.isArray(result)) throw new Error("Invalid source.");
await mkdir("credentials", { recursive: true });
await writeFile("credentials/noticias-originales-sanity.json", JSON.stringify(result, null, 2));
const builder = imageUrlBuilder({ projectId: "swu4391l", dataset: "production" });
const catalog: NewsCatalog = { schema: 1, revision: randomUUID(), settings: DEFAULT_NEWS_SETTINGS, items: [] };
for (const item of result) {
  let imagePath: string | undefined;
  if (item.imagenPrincipal?.asset) {
    const image = await fetch(builder.image(item.imagenPrincipal).width(1800).fit("max").url());
    if (!image.ok) throw new Error("Cannot copy image for " + item._id);
    imagePath = await storeImage(new Uint8Array(await image.arrayBuffer()));
  }
  catalog.items.push({ _id: item._id, titulo: item.titulo, categoria: item.categoria || "CLUB", fecha: item.fecha || item._createdAt,
    descripcion: "", contenido: item.contenido ?? [], imagePath, imageAlt: item.titulo, published: true, updatedAt: item._updatedAt });
}
await writePrivateJson(path, catalog);
console.log({ imported: catalog.items.length, images: catalog.items.filter(x => x.imagePath).length, sourceChanged: false });
