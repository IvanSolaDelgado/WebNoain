import React, { useState } from "react";
import { ArrowRight, Camera } from "lucide-react";
import { Link } from "react-router-dom";
import { useGalleryCatalog } from "../lib/useGallery";
import { GalleryCard, GalleryErrorState, GalleryLoading } from "./GalleryCard";
import { latestMatchdayFirst } from "../lib/galleryOrder";

export const GallerySection: React.FC = () => {
  const { data, loading, error, retry } = useGalleryCatalog();
  const [category, setCategory] = useState("all");
  const albums = data?.albums.filter(album => album.photoCount > 0 && (category === "all" || album.categoryId === category)).sort(latestMatchdayFirst).slice(0, 3) ?? [];

  return (
    <section id="galeria" className="relative overflow-hidden border-y border-white/5 bg-slate-950 px-6 py-24 md:px-12 lg:px-24 scroll-mt-24">
      <div className="pointer-events-none absolute -left-40 top-0 h-96 w-96 rounded-full bg-[#FF6B95]/[0.035] blur-3xl" />
      <div className="relative mx-auto max-w-7xl">
        <div className="mb-10 flex flex-col justify-between gap-8 md:flex-row md:items-end">
          <div>
            <p className="mb-4 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.25em] text-[#FF6B95]"><Camera className="h-4 w-4" />Más allá del marcador</p>
            <h2 className="text-4xl font-black uppercase leading-[1.05] tracking-tighter text-white md:text-5xl">Cada jornada.<br /><span className="text-[#FF6B95]">Un recuerdo.</span></h2>
            <p className="mt-5 max-w-lg text-sm leading-relaxed text-slate-400">La pista, la grada y todo lo que nos une. Así se vive el voleibol en nuestra familia.</p>
          </div>
          <Link to="/galeria" className="inline-flex w-fit items-center gap-3 border-b border-[#FF6B95]/40 pb-2 text-xs font-bold uppercase tracking-widest text-white transition-colors hover:text-[#FF6B95]">Explorar la galería<ArrowRight className="h-4 w-4" /></Link>
        </div>
        {data && <div className="mb-8 flex gap-2 overflow-x-auto pb-2" role="group" aria-label="Filtrar galería por categoría">
          {[{ id: "all", name: "Todas" }, ...data.categories].map(item => <button key={item.id} aria-pressed={category === item.id} onClick={() => setCategory(item.id)}
            className={`shrink-0 rounded-full border px-4 py-2 text-[10px] font-black uppercase tracking-wider transition-colors ${category === item.id ? "border-[#FF6B95] bg-[#FF6B95] text-slate-950" : "border-white/10 text-slate-400 hover:border-white/30 hover:text-white"}`}>{item.name}</button>)}
        </div>}
        {loading ? <GalleryLoading /> : error && !data ? <GalleryErrorState retry={retry} /> : <>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {albums.map(album => <GalleryCard key={album.id} album={album} category={data?.categories.find(item => item.id === album.categoryId)?.name ?? "Club"} team={data?.teams.find(item => item.id === album.teamId)?.name ?? "CV Noáin"} />)}
          </div>
          {!albums.length && <p className="rounded-2xl border border-dashed border-white/15 px-6 py-12 text-center text-sm text-slate-400">Muy pronto, las primeras imágenes de nuestras jornadas.</p>}
        </>}
      </div>
    </section>
  );
};
