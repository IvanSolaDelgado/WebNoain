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
  return builder.image(source);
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

export const fetchLatestNews = () => fetchCollection("latest-news", LATEST_NEWS_QUERY);
export const fetchNews = () => fetchCollection("news", NEWS_QUERY);
export const fetchTeams = () => fetchCollection("teams", TEAMS_QUERY);
