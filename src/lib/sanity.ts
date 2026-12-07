// src/lib/sanity.ts
import { createClient } from "@sanity/client";
import imageUrlBuilder from "@sanity/image-url";
import { LATEST_NEWS_QUERY, NEWS_QUERY, TEAMS_QUERY } from "./contentQueries";

export const client = createClient({
  // SUSTITUYE ESTO: Ve a tu carpeta 'studio' -> archivo 'sanity.config.ts'
  // y copia el valor de 'projectId' que aparece ahí.
  projectId: "swu4391l",
  dataset: "production",
  useCdn: true,
  apiVersion: "2024-01-15",
});

// Esto sirve para que Sanity nos dé URLs de las imágenes que subes
const builder = imageUrlBuilder(client);

export function urlFor(source: any) {
  return typeof source === "string" && source.startsWith("/api/news?") ? { url: () => source } : builder.image(source);
}

export async function fetchNewsPanel() {
  const response = await fetch("/api/news?collection=latest");
  if (!response.ok) throw new Error("No se han podido cargar las noticias");
  return response.json();
}
async function fetchManagedNews() {
  const response = await fetch("/api/news");
  if (!response.ok) throw new Error("No se han podido cargar las noticias");
  return (await response.json()).items;
}

async function fetchCollection(collection: string, query: string): Promise<any[]> {
  if (process.env.VERCEL_ENV !== "preview") {
    return client.fetch(query);
  }

  const response = await fetch(`/api/content?collection=${encodeURIComponent(collection)}`);
  if (!response.ok) {
    throw new Error("No se ha podido cargar el contenido de preproducción");
  }
  return response.json();
}

export const fetchLatestNews = async () => (await fetchNewsPanel()).items;
export const fetchNews = () => fetchManagedNews();
export const fetchTeams = () => fetchCollection("teams", TEAMS_QUERY);
