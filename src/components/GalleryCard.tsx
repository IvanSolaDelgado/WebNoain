import React, { useEffect, useState } from "react";
import { ArrowUpRight, Camera, Zap } from "lucide-react";
import { Link } from "react-router-dom";
import type { GalleryAlbum } from "../lib/galleryTypes";

export const AlbumArt = ({ label, number = "01" }: { label: string; number?: string }) => (
  <div className="gallery-art absolute inset-0 overflow-hidden" aria-hidden="true">
    <div className="gallery-court" />
    <span className="absolute -right-2 -bottom-5 text-[9rem] sm:text-[11rem] font-black italic leading-none tracking-tighter text-white/[0.035] select-none">{number}</span>
    <Zap className="absolute top-12 right-10 h-24 w-24 text-[#FF6B95]/15 -rotate-12" strokeWidth={0.75} />
    <div className="absolute inset-x-7 bottom-8">
      <span className="text-[9px] font-bold uppercase tracking-[0.3em] text-[#FF6B95]/70">Club Voleibol Noáin</span>
      <div className="mt-2 text-3xl font-black italic uppercase tracking-tighter text-white/90 max-w-[15rem] leading-[1.05]">{label}</div>
    </div>
  </div>
);

export const GalleryCard = ({ album, category, team }: { album: GalleryAlbum; category: string; team: string }) => {
  const [failedImage, setFailedImage] = useState(false);
  useEffect(() => { setFailedImage(false); }, [album.cover?.thumbnailUrl]);
  const number = album.name.match(/\d+/)?.[0].padStart(2, "0") ?? "CV";
  return (
    <Link to={`/galeria/${album.id}`} aria-label={`${album.name}, ${team}. ${album.photoCount} fotos.`}
      className="group block overflow-hidden rounded-2xl border border-white/10 bg-slate-900/70 transition-all duration-300 hover:-translate-y-1 hover:border-[#FF6B95]/60 hover:shadow-[0_12px_36px_-20px_#ff6b95] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FF6B95]">
      <div className="relative aspect-[4/3] overflow-hidden bg-slate-900">
        <AlbumArt label={team} number={number} />
        {album.cover && !failedImage && <img src={album.cover.thumbnailUrl} alt="" loading="lazy" decoding="async"
          onError={() => setFailedImage(true)} className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-slate-950/20" />
        <div className="absolute inset-x-5 top-5 flex items-center justify-between gap-2">
          <span className="rounded-full border border-white/15 bg-slate-950/70 px-3 py-1.5 text-[9px] font-black uppercase tracking-[0.16em] text-white backdrop-blur-md">{category}</span>
          <span className="flex items-center gap-1.5 rounded-full bg-slate-950/70 px-2.5 py-1.5 text-[10px] font-bold text-white backdrop-blur-md"><Camera className="h-3 w-3" />{album.photoCount || "Próximamente"}</span>
        </div>
        <div className="absolute bottom-0 left-0 h-1 w-16 bg-[#FF6B95] transition-all duration-500 group-hover:w-full" />
      </div>
      <div className="flex items-center justify-between gap-4 p-6">
        <div className="min-w-0">
          <p className="mb-1.5 text-[9px] font-bold uppercase tracking-[0.18em] text-[#FF6B95]">{team}</p>
          <h3 className="text-xl font-black uppercase tracking-tight text-white leading-tight">{album.name}</h3>
          <p className="mt-2 text-xs text-slate-400">{album.photoCount ? `${album.photoCount} momentos para recordar` : "Las fotos de esta jornada llegarán pronto"}</p>
        </div>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 text-white transition-colors group-hover:border-[#FF6B95] group-hover:bg-[#FF6B95] group-hover:text-slate-950"><ArrowUpRight className="h-5 w-5" /></span>
      </div>
    </Link>
  );
};

export const GalleryLoading = () => (
  <div role="status" aria-label="Cargando galería" className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
    {[0, 1, 2].map(item => <div key={item} className="h-96 animate-pulse rounded-2xl border border-white/5 bg-slate-900/60" />)}
    <span className="sr-only">Cargando galería…</span>
  </div>
);

export const GalleryErrorState = ({ retry }: { retry: () => void }) => (
  <div role="alert" className="rounded-2xl border border-white/10 bg-slate-900/50 px-6 py-10 text-center">
    <Camera className="mx-auto mb-4 h-8 w-8 text-[#FF6B95]" />
    <p className="text-sm text-slate-300">No hemos podido cargar las fotos en este momento.</p>
    <button onClick={retry} className="mt-5 rounded-full border border-[#FF6B95]/40 px-5 py-2 text-xs font-bold text-[#FF6B95] hover:bg-[#FF6B95]/10">Volver a intentar</button>
  </div>
);
