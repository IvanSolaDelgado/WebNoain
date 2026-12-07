import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Camera, Check, ChevronLeft, ChevronRight, Maximize2, Share2, X } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { SEO } from "../components/SEO";
import { AlbumArt, GalleryErrorState, GalleryLoading } from "../components/GalleryCard";
import type { GalleryPhoto } from "../lib/galleryTypes";
import { useGalleryAlbum } from "../lib/useGallery";

const PhotoTile = ({ photo, label, onOpen }: { photo: GalleryPhoto; label: string; onOpen: () => void }) => {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [photo.thumbnailUrl]);
  const aspect = photo.width && photo.height ? Math.max(0.65, Math.min(1.7, photo.width / photo.height)) : 4 / 3;
  return (
    <button onClick={onOpen} aria-label={`Ampliar ${label}`} style={{ aspectRatio: aspect }}
      className="group relative mb-3 block w-full break-inside-avoid overflow-hidden rounded-xl border border-white/10 bg-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF6B95]">
      {failed ? <span className="flex h-full w-full items-center justify-center text-slate-500"><Camera className="h-8 w-8" /><span className="sr-only">Imagen no disponible</span></span> : <img src={photo.thumbnailUrl} alt={label} loading="lazy" decoding="async" onError={() => setFailed(true)} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />}
      <span className="absolute inset-0 bg-slate-950/0 transition-colors group-hover:bg-slate-950/20" />
      <span className="absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-slate-950/60 text-white opacity-0 backdrop-blur-md transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"><Maximize2 className="h-4 w-4" /></span>
    </button>
  );
};

const PhotoLightbox = ({ photos, index, title, onChange, onClose }: { photos: GalleryPhoto[]; index: number; title: string; onChange: (index: number) => void; onClose: () => void }) => {
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const [failed, setFailed] = useState(false);
  const photo = photos[index];
  useEffect(() => {
    const element = dialog.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    element?.showModal();
    closeButton.current?.focus();
    return () => { document.body.style.overflow = previousOverflow; element?.close(); };
  }, []);
  useEffect(() => { setFailed(false); }, [photo.imageUrl]);
  const previous = () => onChange((index - 1 + photos.length) % photos.length);
  const next = () => onChange((index + 1) % photos.length);
  return (
    <dialog ref={dialog} aria-label={`Visor de fotos: ${title}`} onCancel={onClose} onClose={onClose}
      onKeyDown={event => { if (event.key === "ArrowLeft") { event.preventDefault(); previous(); } if (event.key === "ArrowRight") { event.preventDefault(); next(); } }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none bg-slate-950/98 p-0 text-white backdrop:bg-slate-950/95">
      <div className="flex h-full flex-col">
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-white/10 px-5 py-4 md:px-8">
          <div className="min-w-0"><p className="truncate text-xs font-black uppercase tracking-wide text-white">{title}</p><p aria-live="polite" className="mt-1 text-[11px] text-slate-400">Foto {index + 1} de {photos.length}</p></div>
          <button ref={closeButton} onClick={onClose} aria-label="Cerrar visor" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/10 text-white hover:bg-white/10 focus-visible:outline-[#FF6B95]"><X className="h-5 w-5" /></button>
        </div>
        <div className="relative flex min-h-0 flex-1 items-center justify-center px-3 py-6 md:px-20" onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
          {failed ? <p role="status" className="px-12 text-center text-sm text-slate-400">No se ha podido cargar esta foto. Prueba con la siguiente.</p> : <img src={photo.imageUrl} alt={`${title}, foto ${index + 1}`} onError={() => setFailed(true)} className="max-h-full max-w-full rounded-sm object-contain" />}
          {photos.length > 1 && <>
            <button onClick={previous} aria-label="Foto anterior" className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-slate-950/70 text-white backdrop-blur-md hover:bg-[#FF6B95] hover:text-slate-950 md:left-5"><ChevronLeft className="h-6 w-6" /></button>
            <button onClick={next} aria-label="Foto siguiente" className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-slate-950/70 text-white backdrop-blur-md hover:bg-[#FF6B95] hover:text-slate-950 md:right-5"><ChevronRight className="h-6 w-6" /></button>
          </>}
        </div>
        <p className="shrink-0 pb-5 text-center text-[10px] font-bold uppercase tracking-[0.3em] text-slate-500">CV Noáin · Somos El Rayo</p>
      </div>
    </dialog>
  );
};

export const GalleryAlbumPage: React.FC = () => {
  const { albumId = "" } = useParams();
  const { data, loading, error, retry } = useGalleryAlbum(albumId);
  const [selected, setSelected] = useState<number | null>(null);
  const [shareMessage, setShareMessage] = useState("");
  useEffect(() => { window.scrollTo(0, 0); setSelected(null); }, [albumId]);
  useEffect(() => { if (selected !== null && data && selected >= data.photos.length) setSelected(null); }, [data, selected]);
  const share = async () => {
    try { await navigator.clipboard.writeText(window.location.href); setShareMessage("Enlace copiado"); }
    catch { setShareMessage("Puedes copiar el enlace desde la barra del navegador"); }
  };

  return (
    <div className="min-h-screen bg-slate-950 px-6 pb-24 pt-36 md:px-12 md:pt-44">
      <SEO title={data ? `${data.album.name} · ${data.team.name}` : "Álbum de fotos"} description={data ? `Fotos de ${data.album.name}, ${data.team.name}, Club Voleibol Noáin.` : "Fotos de las jornadas del Club Voleibol Noáin."} />
      <div className="mx-auto max-w-7xl">
        <Link to="/galeria" className="mb-9 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-400 hover:text-[#FF6B95]"><ArrowLeft className="h-4 w-4" />Volver a la galería</Link>
        {loading ? <GalleryLoading /> : error && !data ? <GalleryErrorState retry={retry} /> : data && <>
          <header className="mb-10 flex flex-col justify-between gap-7 border-b border-white/10 pb-8 md:flex-row md:items-end">
            <div><p className="mb-4 text-[10px] font-black uppercase tracking-[0.2em] text-[#FF6B95]">{data.category.name} / {data.team.name}</p><h1 className="text-4xl font-black uppercase tracking-tighter text-white md:text-6xl">{data.album.name}</h1><p className="mt-4 flex items-center gap-2 text-xs text-slate-400"><Camera className="h-4 w-4 text-[#FF6B95]" />{data.photos.length} {data.photos.length === 1 ? "foto" : "fotos"} · Un equipo, muchos recuerdos</p></div>
            <div className="flex flex-col items-start gap-2"><button onClick={share} className="inline-flex items-center gap-2 rounded-full border border-white/15 px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-white hover:border-[#FF6B95] hover:text-[#FF6B95]">{shareMessage === "Enlace copiado" ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}Compartir álbum</button><span aria-live="polite" className="text-[11px] text-slate-400">{shareMessage}</span></div>
          </header>
          {data.photos.length ? <div className="columns-2 gap-3 md:columns-3 lg:columns-4">{data.photos.map((photo, index) => <PhotoTile key={photo.id} photo={photo} label={`${data.team.name}, ${data.album.name}, foto ${index + 1}`} onOpen={() => setSelected(index)} />)}</div> : <div className="relative isolate flex min-h-[26rem] flex-col items-center justify-center overflow-hidden rounded-2xl border border-white/10 px-6 py-20 text-center">
            <div className="pointer-events-none absolute inset-0 -z-10 opacity-30"><AlbumArt label="" /></div><Camera className="mb-6 h-10 w-10 text-[#FF6B95]" strokeWidth={1.3} /><h2 className="text-3xl font-black uppercase tracking-tighter text-white">La próxima foto,<br /><span className="text-[#FF6B95]">la hacemos juntos.</span></h2><p className="mt-5 max-w-sm text-sm leading-relaxed text-slate-400">Este álbum está preparado. Pronto podrás revivir aquí los mejores momentos de esta jornada.</p><Link to="/galeria" className="mt-8 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-white hover:text-[#FF6B95]">Explorar otros álbumes<ArrowRight className="h-4 w-4" /></Link>
          </div>}
          {selected !== null && data.photos[selected] && <PhotoLightbox photos={data.photos} index={selected} title={`${data.album.name} · ${data.team.name}`} onChange={setSelected} onClose={() => setSelected(null)} />}
        </>}
      </div>
    </div>
  );
};
