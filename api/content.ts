import { LATEST_NEWS_QUERY, NEWS_QUERY, TEAMS_QUERY } from "../src/lib/contentQueries.ts";

const queries = new Map([
  ["latest-news", LATEST_NEWS_QUERY],
  ["news", NEWS_QUERY],
  ["teams", TEAMS_QUERY],
]);

export async function GET(request: Request) {
  // This bridge only serves published, public content in preview deployments.
  if (process.env.VERCEL_ENV !== "preview") {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  const collection = new URL(request.url).searchParams.get("collection");
  const query = collection ? queries.get(collection) : undefined;
  if (!query) {
    return Response.json({ error: "Unknown collection" }, { status: 400 });
  }

  const upstream = new URL("https://swu4391l.apicdn.sanity.io/v2024-01-15/data/query/production");
  upstream.searchParams.set("query", query);
  upstream.searchParams.set("perspective", "published");

  try {
    // Do not forward browser Origin, cookies or credentials to Sanity.
    const response = await fetch(upstream, { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) {
      console.error("Preview content request failed", response.status);
      return Response.json({ error: "Content unavailable" }, { status: 502 });
    }
    const data = await response.json();
    return Response.json(data.result, {
      headers: { "Cache-Control": "public, max-age=0, s-maxage=60" },
    });
  } catch (error) {
    console.error("Preview content request failed", error instanceof Error ? error.message : "Unknown error");
    return Response.json({ error: "Content unavailable" }, { status: 502 });
  }
}
