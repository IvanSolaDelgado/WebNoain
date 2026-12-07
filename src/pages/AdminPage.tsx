import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowLeft, ArrowUp, Check, Eye, ImagePlus, LockKeyhole, LogOut, Plus, RotateCcw, Settings, Trash2, X } from "lucide-react";
import { PortableText } from "@portabletext/react";
import { NewsEditor } from "../components/admin/NewsEditor";
import { DEFAULT_NEWS_SETTINGS, NEWS_CATEGORIES, type NewsCatalog, type NewsItem } from "../lib/newsTypes";

const emptyNews = (): NewsItem => ({ _id: "", titulo: "", categoria: "CLUB", fecha: new Date().toISOString(), descripcion: "", contenido: [], published: false, updatedAt: "" });
const localDate = (iso: string) => { const date = new Date(iso); return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16); };
const imageUrl = (item: NewsItem) => `/api/admin?image=${encodeURIComponent(item._id)}&v=${encodeURIComponent(item.imagePath ?? "")}`;

async function prepareImage(file: File) {
  if (!/^image\/(jpeg|png|webp|avif)$/.test(file.type) || file.size > 20_000_000) throw new Error("Usa una foto JPG, PNG, WebP o AVIF de hasta 20 MB.");
  const bitmap = await createImageBitmap(file);
  try {
    const ratio = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas"); canvas.width = Math.round(bitmap.width * ratio); canvas.height = Math.round(bitmap.height * ratio);
    const ctx = canvas.getContext("2d"); if (!ctx) throw new Error("No se pudo preparar la foto.");
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", 0.88));
    if (!blob || blob.size > 3_800_000) throw new Error("La foto es demasiado grande. Prueba con otra de menor tamaño."); return blob;
  } finally { bitmap.close(); }
}

export default function AdminPage() {
  const [checking, setChecking] = useState(true);
  const [csrf, setCsrf] = useState("");
  const [password, setPassword] = useState("");
  const [catalog, setCatalog] = useState<NewsCatalog | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [view, setView] = useState<"list" | "edit" | "settings">("list");
  const [tab, setTab] = useState("all");
  const [search, setSearch] = useState("");
  const [form, setForm] = useState<NewsItem>(emptyNews);
  const [dirty, setDirty] = useState(false);
  const [photo, setPhoto] = useState("");
  const [preview, setPreview] = useState(false);
  const [deleting, setDeleting] = useState<NewsItem | null>(null);
  const [settings, setSettings] = useState(DEFAULT_NEWS_SETTINGS);
  const previewDialog = useRef<HTMLDialogElement>(null);
  const deleteDialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const oldTitle = document.title; document.title = "Administración | CV Noáin";
    const meta = document.createElement("meta"); meta.name = "robots"; meta.content = "noindex, nofollow"; document.head.appendChild(meta);
    let active = true;
    fetch("/api/admin?action=session", { cache: "no-store" }).then(async r => { const d = await r.json(); if (!active) return; if (r.ok) setCsrf(d.csrf); else if (r.status !== 401) setError(d.error ?? "No se pudo comprobar el acceso."); }).catch(() => active && setError("No se pudo conectar. Comprueba tu conexión.")).finally(() => active && setChecking(false));
    return () => { active = false; meta.remove(); document.title = oldTitle; };
  }, []);
  useEffect(() => { if (!csrf) return; let active = true;
    fetch("/api/admin", { cache: "no-store" }).then(async r => { const d = await r.json(); if (!r.ok) throw new Error(d.error); if (active) { setCatalog(d); setSettings(d.settings); } }).catch(e => active && setError(e.message));
    return () => { active = false; };
  }, [csrf]);
  useEffect(() => { const handler = (e: BeforeUnloadEvent) => { if (dirty || uploading) { e.preventDefault(); e.returnValue = ""; } }; window.addEventListener("beforeunload", handler); return () => window.removeEventListener("beforeunload", handler); }, [dirty, uploading]);
  useEffect(() => () => { if (photo.startsWith("blob:")) URL.revokeObjectURL(photo); }, [photo]);
  useEffect(() => { if (preview) previewDialog.current?.showModal(); else previewDialog.current?.close(); }, [preview]);
  useEffect(() => { if (deleting) deleteDialog.current?.showModal(); else deleteDialog.current?.close(); }, [deleting]);

  async function request(action: string, body?: unknown, raw?: Blob) {
    const response = await fetch(`/api/admin${action ? `?action=${action}` : ""}`, { method: "POST", headers: { "Content-Type": raw ? raw.type : "application/json", "X-CSRF-Token": csrf }, body: raw ?? JSON.stringify(body ?? {}) });
    const data = await response.json();
    if (!response.ok) { if (response.status === 401 && action !== "login") setCsrf(""); throw new Error(data.error ?? "No se pudo guardar."); } return data;
  }
  async function login(e: React.FormEvent) { e.preventDefault(); setBusy(true); setError(""); try { const data = await request("login", { password }); setCsrf(data.csrf); setPassword(""); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } }
  function canLeave() { return !uploading && (!dirty || window.confirm("Tienes cambios sin guardar. ¿Quieres descartarlos?")); }
  function edit(item?: NewsItem) { if (!canLeave()) return; setForm(structuredClone(item ?? emptyNews())); setPhoto(item?.imagePath ? imageUrl(item) : ""); setDirty(false); setView("edit"); setError(""); setNotice(""); window.scrollTo(0, 0); }
  function update(patch: Partial<NewsItem>) { setForm(previous => ({ ...previous, ...patch })); setDirty(true); }
  async function mutate(body: object, message: string) {
    if (!catalog) return null;
    const data = await request("", { ...body, revision: catalog.revision }); setCatalog(data); setSettings(data.settings); setNotice(message); return data as NewsCatalog;
  }
  async function save(published: boolean) { if (uploading || !catalog) return; setBusy(true); setError(""); try { await mutate({ action: "save", item: { ...form, published } }, published ? "Noticia publicada. Los cambios aparecerán en la web en unos segundos." : "Borrador guardado. Solo se ve en este panel."); setDirty(false); setView("list"); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } }
  async function upload(file?: File) { if (!file) return; setUploading(true); setError(""); try { const blob = await prepareImage(file); const data = await request("upload", undefined, blob); setPhoto(URL.createObjectURL(blob)); update({ imagePath: data.imagePath }); } catch (e) { setError((e as Error).message); } finally { setUploading(false); } }
  async function move(item: NewsItem, direction: number) {
    if (!catalog) return; const active = catalog.items.filter(x => !x.deletedAt); const index = active.findIndex(x => x._id === item._id); const other = active[index + direction]; if (!other) return;
    const ids = catalog.items.map(x => x._id); const a = ids.indexOf(item._id), b = ids.indexOf(other._id); [ids[a], ids[b]] = [ids[b], ids[a]];
    setBusy(true); setError(""); try { await mutate({ action: "order", ids }, "Orden guardado. La portada respeta este orden."); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  const items = catalog?.items.filter(item => (tab === "trash" ? !!item.deletedAt : !item.deletedAt && (tab === "all" || (tab === "published" ? item.published : !item.published))) && item.titulo.toLocaleLowerCase("es").includes(search.toLocaleLowerCase("es"))) ?? [];
  const publishedCount = catalog?.items.filter(x => x.published && !x.deletedAt).length ?? 0;
  const activeItems = catalog?.items.filter(x => !x.deletedAt) ?? [];
  const banner = <>{error && <div role="alert" className="mb-6 rounded-xl border border-rose-400/30 bg-rose-400/10 p-4 text-sm text-rose-200">{error}{error.includes("Recarga") && <button className="ml-3 underline" onClick={async () => { if (!canLeave()) return; const r = await fetch("/api/admin", { cache: "no-store" }); if (r.ok) { setCatalog(await r.json()); setDirty(false); setView("list"); setError(""); } }}>Recargar noticias</button>}</div>}{notice && <p role="status" className="mb-6 flex items-start gap-2 rounded-xl border border-emerald-400/25 bg-emerald-400/10 p-4 text-sm text-emerald-200"><Check className="h-4 w-4 shrink-0" />{notice}</p>}</>;

  if (checking) return <div className="grid min-h-screen place-items-center bg-slate-950 text-slate-400">Comprobando acceso…</div>;
  if (!csrf) return <div className="admin-page grid min-h-screen place-items-center px-6 py-12"><div className="w-full max-w-sm">
    <Link to="/" className="mb-10 flex items-center gap-3 text-xl font-black text-white"><img src="/logo-noain.png" alt="" className="h-16 w-16 object-contain" />CV NOÁIN</Link>
    <div className="admin-card p-7"><LockKeyhole className="mb-5 h-8 w-8 text-[#FF6B95]" /><p className="admin-eyebrow">Solo para el equipo del club</p><h1 className="mb-3 mt-2 text-3xl font-black text-white">Administración</h1><p className="mb-7 text-sm leading-relaxed text-slate-400">Introduce la clave para gestionar las noticias.</p>{banner}
      <form onSubmit={login}><label className="admin-label" htmlFor="admin-password">Clave de acceso</label><input id="admin-password" type="password" autoComplete="current-password" required maxLength={200} value={password} onChange={e => setPassword(e.target.value)} className="admin-input mb-5 w-full" autoFocus /><button className="admin-button w-full" disabled={busy}>{busy ? "Entrando…" : "Entrar al panel"}</button></form></div><Link to="/" className="mt-6 block text-center text-sm text-slate-400 hover:text-white">Volver a la web</Link>
    </div></div>;
  return <div className="admin-page min-h-screen pb-20">
    <header className="sticky top-0 z-30 border-b border-white/10 bg-slate-950/95 backdrop-blur-xl"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-4 md:px-8">
      <button onClick={() => { if (canLeave()) { setView("list"); setDirty(false); } }} className="flex items-center gap-3 text-left"><img src="/logo-noain.png" alt="" className="h-12 w-12 object-contain" /><span><strong className="block text-sm font-black text-white">CV NOÁIN</strong><span className="text-xs text-slate-400">Panel del club</span></span></button>
      <div className="flex items-center gap-2"><a href="/" target="_blank" rel="noopener noreferrer" className="admin-secondary"><Eye className="h-4 w-4" /><span className="hidden sm:inline">Ver web</span></a><button className="admin-secondary" disabled={busy || uploading} onClick={async () => { if (!canLeave()) return; setBusy(true); try { await request("logout"); setCsrf(""); setCatalog(null); setDirty(false); setView("list"); setNotice(""); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } }}><LogOut className="h-4 w-4" />Salir</button></div>
    </div></header>
    <div className="mx-auto max-w-7xl px-5 py-8 md:px-8 md:py-12">{banner}
    {view === "list" && <>
      <div className="mb-9 flex flex-wrap items-end justify-between gap-5"><div><p className="admin-eyebrow">Actualidad del club</p><h1 className="mt-2 text-4xl font-black text-white">Noticias</h1><p className="mt-3 text-sm text-slate-400">{publishedCount} publicadas · Sube una foto, escribe y publica.</p></div><div className="flex flex-wrap gap-2"><button className="admin-secondary" onClick={() => { setSettings(catalog?.settings ?? DEFAULT_NEWS_SETTINGS); setView("settings"); }}><Settings className="h-4 w-4" />Configurar portada</button><button className="admin-button" disabled={!catalog} onClick={() => edit()}><Plus className="h-4 w-4" />Nueva noticia</button></div></div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4"><div className="flex flex-wrap gap-2" role="group" aria-label="Estado de las noticias">{[["all", "Todas"], ["published", "Publicadas"], ["draft", "Borradores"], ["trash", "Papelera"]].map(([value, label]) => <button key={value} aria-pressed={tab === value} onClick={() => setTab(value)} className={`rounded-full border px-4 py-2 text-xs font-bold ${tab === value ? "border-[#FF6B95] bg-[#FF6B95] text-slate-950" : "border-white/10 text-slate-400"}`}>{label}</button>)}</div><input aria-label="Buscar noticia" placeholder="Buscar por título…" value={search} onChange={e => setSearch(e.target.value)} className="admin-input w-full sm:w-64" /></div>
      {tab !== "trash" && <p className="mb-5 text-xs leading-relaxed text-slate-500">Las flechas cambian el orden de las noticias en la web. Las primeras {catalog?.settings.homeCount ?? 3} publicadas aparecen en portada.</p>}
      {!catalog ? <div className="admin-card p-8 text-slate-400">Cargando noticias…</div> : !items.length ? <div className="admin-card p-12 text-center text-slate-400">{tab === "trash" ? "La papelera está vacía." : "No hay noticias en esta vista."}</div> : <div className="space-y-3">{items.map(item => <article key={item._id} className="admin-card flex flex-wrap items-center gap-4 p-4 md:flex-nowrap md:p-5">
        <div className="h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-slate-800">{item.imagePath ? <img src={imageUrl(item)} alt="" className="h-full w-full object-cover" loading="lazy" /> : <ImagePlus className="m-auto mt-6 h-7 w-7 text-slate-500" />}</div>
        <div className="min-w-0 flex-1"><div className="mb-2 flex flex-wrap items-center gap-2"><span className="text-[10px] font-bold uppercase tracking-wider text-[#FF6B95]">{item.categoria}</span><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${item.deletedAt ? "bg-rose-500/10 text-rose-300" : item.published ? "bg-emerald-400/10 text-emerald-300" : "bg-amber-400/10 text-amber-300"}`}>{item.deletedAt ? "En papelera" : item.published ? "Publicada" : "Borrador"}</span></div><h2 className="break-words text-base font-bold text-white md:text-lg">{item.titulo}</h2><p className="mt-1 text-xs text-slate-500">{new Date(item.fecha).toLocaleDateString("es-ES")}</p></div>
        <div className="flex w-full flex-wrap items-center justify-end gap-2 md:w-auto">{item.deletedAt ? <button className="admin-secondary" disabled={busy} onClick={async () => { setBusy(true); setError(""); try { await mutate({ action: "restore", id: item._id }, "Noticia recuperada como borrador."); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } }}><RotateCcw className="h-4 w-4" />Restaurar</button> : <><div className="flex gap-1"><button className="admin-icon" title="Subir en el orden" aria-label={`Subir ${item.titulo}`} disabled={busy || activeItems[0]?._id === item._id} onClick={() => move(item, -1)}><ArrowUp className="h-4 w-4" /></button><button className="admin-icon" title="Bajar en el orden" aria-label={`Bajar ${item.titulo}`} disabled={busy || activeItems[activeItems.length - 1]?._id === item._id} onClick={() => move(item, 1)}><ArrowDown className="h-4 w-4" /></button></div><button className="admin-secondary" disabled={busy} onClick={() => edit(item)}>Editar</button><button className="admin-icon text-rose-300" aria-label={`Borrar ${item.titulo}`} disabled={busy} onClick={() => setDeleting(item)}><Trash2 className="h-4 w-4" /></button></>}</div>
      </article>)}</div>}
    </>}
    {view === "edit" && <><button className="mb-6 flex items-center gap-2 text-sm text-slate-400 hover:text-white" onClick={() => { if (canLeave()) { setView("list"); setDirty(false); } }}><ArrowLeft className="h-4 w-4" />Volver a noticias</button><div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><p className="admin-eyebrow">{form._id ? "Editar noticia" : "Nueva noticia"}</p><h1 className="mt-2 text-3xl font-black text-white">{form._id ? "Ponla al día" : "Cuenta lo que está pasando"}</h1></div><span className="text-xs text-slate-400">{uploading ? "Subiendo foto…" : dirty ? "Cambios sin guardar" : "Sin cambios pendientes"}</span></div>
      <form onSubmit={e => { e.preventDefault(); void save(true); }} className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="admin-card space-y-6 p-5 md:p-7"><div><label className="admin-label" htmlFor="news-title">Título *</label><input id="news-title" className="admin-input w-full text-lg font-bold" maxLength={180} required value={form.titulo} onChange={e => update({ titulo: e.target.value })} placeholder="Un título claro para la noticia" /></div>
          <div><label className="admin-label" htmlFor="news-description">Descripción breve</label><textarea id="news-description" className="admin-input min-h-24 w-full resize-y" maxLength={600} value={form.descripcion} onChange={e => update({ descripcion: e.target.value })} placeholder="El resumen que se verá en la tarjeta de la noticia" /><p className="mt-2 text-xs text-slate-500">Si la dejas vacía, usaremos el primer párrafo.</p></div>
          <div><p className="admin-label">Contenido *</p><NewsEditor key={form._id || "new"} content={form.contenido} onChange={contenido => update({ contenido })} /></div>
        </div>
        <div className="space-y-5"><div className="admin-card p-5"><label className="admin-label" htmlFor="news-photo">Foto de portada *</label><div className="mb-4 aspect-[4/3] overflow-hidden rounded-xl border border-dashed border-white/15 bg-slate-950">{photo ? <img src={photo} alt={form.imageAlt || "Vista previa de portada"} className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-slate-500"><ImagePlus className="h-9 w-9" /></div>}</div><input id="news-photo" type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={uploading || busy} className="block w-full text-xs text-slate-400 file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-white" onChange={e => { void upload(e.target.files?.[0]); e.target.value = ""; }} /><p className="mt-3 text-xs leading-relaxed text-slate-500">JPG, PNG, WebP o AVIF, hasta 20 MB. La foto se optimiza automáticamente.</p><label className="admin-label mt-5" htmlFor="news-alt">Descripción de la foto</label><input id="news-alt" className="admin-input w-full" maxLength={200} value={form.imageAlt ?? ""} onChange={e => update({ imageAlt: e.target.value })} placeholder="Qué aparece en la imagen" /></div>
          <div className="admin-card space-y-4 p-5"><div><label className="admin-label" htmlFor="news-category">Categoría</label><select id="news-category" className="admin-input w-full" value={form.categoria} onChange={e => update({ categoria: e.target.value })}>{NEWS_CATEGORIES.map(value => <option key={value}>{value}</option>)}</select></div><div><label className="admin-label" htmlFor="news-date">Fecha que se muestra</label><input id="news-date" type="datetime-local" required className="admin-input w-full" value={localDate(form.fecha)} onChange={e => { if (e.target.value) update({ fecha: new Date(e.target.value).toISOString() }); }} /><p className="mt-2 text-xs text-slate-500">La fecha es informativa; se publica al pulsar el botón.</p></div></div>
          <div className="admin-card space-y-3 p-5"><button type="button" className="admin-secondary w-full" onClick={() => setPreview(true)}><Eye className="h-4 w-4" />Vista previa</button><button type="submit" className="admin-button w-full" disabled={busy || uploading}>{busy ? "Guardando…" : form.published ? "Guardar y publicar cambios" : "Publicar noticia"}</button><button type="button" className="admin-secondary w-full" disabled={busy || uploading} onClick={() => save(false)}>{form.published ? "Guardar como borrador y retirar de la web" : "Guardar borrador"}</button><p className="text-center text-xs text-slate-500">{process.env.VERCEL_ENV === "preview" ? "Los cambios se ven solo en preproducción." : "Los cambios publicados se verán en la web."}</p></div>
        </div>
      </form>
    </>}
    {view === "settings" && <div className="mx-auto max-w-2xl"><button className="mb-6 flex items-center gap-2 text-sm text-slate-400" onClick={() => { if (canLeave()) { setView("list"); setDirty(false); } }}><ArrowLeft className="h-4 w-4" />Volver a noticias</button><h1 className="mb-3 text-3xl font-black text-white">Actualidad en portada</h1><p className="mb-8 text-sm text-slate-400">Ajusta el encabezado y cuántas noticias quieres mostrar.</p><form className="admin-card space-y-6 p-6" onSubmit={async e => { e.preventDefault(); setBusy(true); setError(""); try { await mutate({ action: "settings", settings }, "Configuración de portada guardada."); setDirty(false); setView("list"); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } }}><div><label className="admin-label" htmlFor="panel-title">Título de la sección</label><input id="panel-title" className="admin-input w-full" required maxLength={80} value={settings.title} onChange={e => { setSettings({ ...settings, title: e.target.value }); setDirty(true); }} /></div><div><label className="admin-label" htmlFor="panel-description">Descripción de la sección</label><textarea id="panel-description" className="admin-input w-full" maxLength={220} value={settings.subtitle} onChange={e => { setSettings({ ...settings, subtitle: e.target.value }); setDirty(true); }} /></div><div><label className="admin-label" htmlFor="panel-count">Noticias visibles en portada</label><select id="panel-count" className="admin-input w-full" value={settings.homeCount} onChange={e => { setSettings({ ...settings, homeCount: Number(e.target.value) }); setDirty(true); }}><option value={3}>3 noticias</option><option value={6}>6 noticias</option><option value={9}>9 noticias</option></select></div><button disabled={busy} className="admin-button">{busy ? "Guardando…" : "Guardar configuración"}</button></form></div>}
    </div>
    <dialog ref={previewDialog} onCancel={() => setPreview(false)} onClose={() => setPreview(false)} className="admin-dialog w-[calc(100%-2rem)] max-w-2xl rounded-2xl border border-white/15 bg-slate-900 p-0 text-white"><div className="sticky top-0 flex items-center justify-between border-b border-white/10 bg-slate-900 p-4"><p className="text-xs font-bold uppercase tracking-widest text-[#FF6B95]">Vista previa · sin publicar</p><button className="admin-icon" aria-label="Cerrar vista previa" onClick={() => setPreview(false)}><X className="h-5 w-5" /></button></div>{photo && <img src={photo} alt={form.imageAlt || form.titulo} className="max-h-80 w-full object-cover" />}<div className="p-6 md:p-9"><p className="mb-3 text-xs font-bold text-[#FF6B95]">{form.categoria} · {new Date(form.fecha).toLocaleDateString("es-ES")}</p><h2 className="mb-5 text-3xl font-black">{form.titulo || "Título de tu noticia"}</h2>{form.descripcion && <p className="mb-6 text-slate-400">{form.descripcion}</p>}<div className="admin-rich-preview"><PortableText value={form.contenido} /></div></div></dialog>
    <dialog ref={deleteDialog} onCancel={() => setDeleting(null)} onClose={() => setDeleting(null)} className="admin-dialog max-w-md rounded-2xl border border-white/15 bg-slate-900 p-7 text-white"><Trash2 className="mb-4 h-8 w-8 text-[#FF6B95]" /><h2 className="text-xl font-black">¿Mover a la papelera?</h2><p className="my-5 break-words text-sm leading-relaxed text-slate-400">«{deleting?.titulo}» dejará de mostrarse en la web. Podrás recuperarla desde Papelera.</p><div className="flex flex-wrap justify-end gap-3"><button className="admin-secondary" disabled={busy} onClick={() => setDeleting(null)}>Cancelar</button><button className="admin-button" disabled={busy} onClick={async () => { if (!deleting) return; setBusy(true); setError(""); try { await mutate({ action: "trash", id: deleting._id }, "Noticia movida a la papelera."); setDeleting(null); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } }}>{busy ? "Moviendo…" : "Mover a la papelera"}</button></div></dialog>
  </div>;
}
