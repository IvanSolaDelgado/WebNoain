import { useCallback, useEffect, useState } from "react";
import type { GalleryAlbumDetail, GalleryCatalog } from "./galleryTypes";

export function useGalleryResource<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt(value => value + 1), []);

  useEffect(() => {
    let active = true;
    let controller: AbortController | undefined;
    setData(null);
    setLoading(true);
    setError(false);
    const refresh = async () => {
      controller?.abort();
      controller = new AbortController();
      const currentRequest = controller;
      try {
        const response = await fetch(url, { signal: currentRequest.signal });
        if (!response.ok) throw new Error("Gallery unavailable");
        const result: T = await response.json();
        if (active && !currentRequest.signal.aborted) { setData(result); setError(false); }
      } catch (reason) {
        if (active && !(reason instanceof DOMException && reason.name === "AbortError")) setError(true);
      } finally { if (active && !currentRequest.signal.aborted) setLoading(false); }
    };
    void refresh();
    const onVisible = () => { if (document.visibilityState === "visible") void refresh(); };
    const timer = window.setInterval(onVisible, 60_000);
    document.addEventListener("visibilitychange", onVisible);
    return () => { active = false; controller?.abort(); window.clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, [url, attempt]);

  return { data, loading, error, retry };
}

export const useGalleryCatalog = () => useGalleryResource<GalleryCatalog>("/api/gallery");
export const useGalleryAlbum = (id: string) => useGalleryResource<GalleryAlbumDetail>(`/api/gallery?album=${encodeURIComponent(id)}`);
