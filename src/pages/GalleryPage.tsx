import React, { useEffect, useState } from "react";
import { Camera, X, Zap } from "lucide-react";
import { useGalleryCatalog } from "../lib/useGallery";
import { GalleryCard, GalleryErrorState, GalleryLoading } from "../components/GalleryCard";
import { latestMatchdayFirst } from "../lib/galleryOrder";

export const GalleryPage: React.FC = () => {
  const { data, loading, error, retry } = useGalleryCatalog();
  const [category, setCategory] = useState("all");
  useEffect(() => { window.scrollTo(0, 0); }, []);
  const albums = data?.albums.filter(album => album.photoCount > 0 && (category === "all" || album.categoryId === category)).sort(latestMatchdayFirst) ?? [];
  const photoCount = data?.albums.reduce((count, album) => count + album.photoCount, 0) ?? 0;
  const reset = () => setCategory("all");

  return (
    <div className="min-h-screen bg-slate-950 pb-24">
      <header className="relative isolate overflow-hidden border-b border-white/10 px-6 pb-14 pt-40 md:px-12 md:pb-20 md:pt-48">
        <div className="gallery-hero-grid pointer-events-none absolute inset-0 -z-10 opacity-60" />
        <div className="pointer-events-none absolute -right-28 -top-20 -z-10 h-[35rem] w-[35rem] rounded-full bg-[#FF6B95]/[0.06] blur-[100px]" />
        <Zap aria-hidden="true" className="pointer-events-none absolute right-[8%] top-24 -z-10 hidden h-80 w-80 -rotate-12 text-[#FF6B95]/[0.08] md:block" strokeWidth={0.7} />
        <div className="mx-auto max-w-7xl">
          <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#FF6B95]/25 bg-[#FF6B95]/10 px-4 py-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#FF6B95]"><Camera className="h-3.5 w-3.5" />Nuestra galería</p>
          <h1 className="text-5xl font-black uppercase leading-[0.98] tracking-tighter text-white sm:text-6xl md:text-8xl">El Rayo,<br /><span className="text-[#FF6B95]">en imágenes.</span></h1>
          <div className="mt-8 flex flex-col justify-between gap-8 md:flex-row md:items-end">
            {data && <div className="flex gap-8 border-l border-white/15 pl-6">
              <div><p className="text-2xl font-black text-white">{data.teams.length.toString().padStart(2, "0")}</p><p className="mt-1 text-[9px] font-bold uppercase tracking-[0.2em] text-slate-500">Equipos</p></div>
              <div><p className="text-2xl font-black text-white">{data.albums.length.toString().padStart(2, "0")}</p><p className="mt-1 text-[9px] font-bold uppercase tracking-[0.2em] text-slate-500">Álbumes</p></div>
              <div><p className="text-2xl font-black text-[#FF6B95]">{photoCount.toString().padStart(2, "0")}</p><p className="mt-1 text-[9px] font-bold uppercase tracking-[0.2em] text-slate-500">Fotos</p></div>
            </div>}
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-6 pt-10 md:px-12" aria-label="Álbumes de jornadas">
        <div className="mb-8 flex gap-2 overflow-x-auto pb-2" role="group" aria-label="Categorías">
          {[{ id: "all", name: "Todas las categorías" }, ...(data?.categories ?? [])].map(item => <button key={item.id} aria-pressed={category === item.id}
            onClick={() => setCategory(item.id)} className={`shrink-0 rounded-full border px-5 py-3 text-[10px] font-black uppercase tracking-wider transition-colors ${category === item.id ? "border-[#FF6B95] bg-[#FF6B95] text-slate-950" : "border-white/10 bg-slate-900/40 text-slate-400 hover:border-white/30 hover:text-white"}`}>{item.name}</button>)}
        </div>
        {!loading && <div className="mb-6 flex items-center justify-between gap-4"><p aria-live="polite" className="text-xs font-medium text-slate-500">{albums.length} {albums.length === 1 ? "álbum" : "álbumes"}</p>{category !== "all" && <button onClick={reset} className="flex items-center gap-1 text-xs text-[#FF6B95]"><X className="h-3.5 w-3.5" />Limpiar filtros</button>}</div>}
        {loading ? <GalleryLoading /> : error && !data ? <GalleryErrorState retry={retry} /> : albums.length ? <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">{albums.map(album => <GalleryCard key={album.id} album={album} category={data?.categories.find(item => item.id === album.categoryId)?.name ?? "Club"} team={data?.teams.find(item => item.id === album.teamId)?.name ?? "CV Noáin"} />)}</div> : <div className="rounded-2xl border border-dashed border-white/15 px-6 py-20 text-center"><Camera className="mx-auto mb-5 h-10 w-10 text-[#FF6B95]/70" /><h2 className="text-xl font-black uppercase text-white">Aún no hay álbumes por aquí</h2><p className="mt-3 text-sm text-slate-400">Prueba con otra categoría o vuelve pronto para ver nuevos recuerdos.</p><button onClick={reset} className="mt-6 text-xs font-bold uppercase tracking-wider text-[#FF6B95]">Ver todos los álbumes</button></div>}

      </section>
    </div>
  );
};
