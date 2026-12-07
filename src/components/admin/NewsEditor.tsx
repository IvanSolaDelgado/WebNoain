import { useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { portableToEditor, editorToPortable } from "../../lib/newsEditor";

export function NewsEditor({ content, onChange }: { content: any[]; onChange: (content: any[]) => void }) {
  const [linkOpen, setLinkOpen] = useState(false);
  const [href, setHref] = useState("");
  const [error, setError] = useState("");
  const editor = useEditor({ extensions: [StarterKit.configure({ link: { openOnClick: false, protocols: ["http", "https", "mailto", "tel"] }, heading: { levels: [1, 2, 3, 4, 5, 6] } })],
    content: portableToEditor(content), immediatelyRender: false, shouldRerenderOnTransaction: true, onUpdate: ({ editor }) => onChange(editorToPortable(editor.getJSON())),
    editorProps: { attributes: { class: "admin-rich-editor", role: "textbox", "aria-label": "Contenido de la noticia", "aria-multiline": "true" } } });
  if (!editor) return <p>Cargando editor…</p>;
  const button = (label: string, active: boolean, action: () => void) => <button key={label} type="button" aria-pressed={active} onClick={action} className={`rounded-lg px-3 py-2 text-sm font-bold transition ${active ? "bg-[#FF6B95] text-slate-950" : "text-slate-300 hover:bg-white/10"}`}>{label}</button>;
  return <div className="rounded-xl border border-white/15 bg-slate-950/60 focus-within:border-[#FF6B95]">
    <div className="flex flex-wrap gap-1 border-b border-white/10 p-2" role="toolbar" aria-label="Formato del contenido">
      {button("Negrita", editor.isActive("bold"), () => editor.chain().focus().toggleBold().run())}
      {button("Cursiva", editor.isActive("italic"), () => editor.chain().focus().toggleItalic().run())}
      {button("Subrayado", editor.isActive("underline"), () => editor.chain().focus().toggleUnderline().run())}
      {button("Título", editor.isActive("heading", { level: 2 }), () => editor.chain().focus().toggleHeading({ level: 2 }).run())}
      {button("Lista", editor.isActive("bulletList"), () => editor.chain().focus().toggleBulletList().run())}
      {button("Numerada", editor.isActive("orderedList"), () => editor.chain().focus().toggleOrderedList().run())}
      {button("Enlace", editor.isActive("link"), () => { setHref(editor.getAttributes("link").href ?? "https://"); setLinkOpen(true); setError(""); })}
      {button("Deshacer", false, () => editor.chain().focus().undo().run())}
    </div>
    {linkOpen && <div className="flex flex-wrap items-center gap-2 border-b border-white/10 p-3"><label className="sr-only" htmlFor="editor-link">Dirección del enlace</label><input id="editor-link" className="admin-input min-w-48 flex-1" value={href} onChange={e => setHref(e.target.value)} placeholder="https://…" /><button type="button" className="admin-button" onClick={() => {
      if (!/^(https?:\/\/|mailto:|tel:)/i.test(href)) { setError("Introduce un enlace completo, por ejemplo https://…"); return; }
      editor.chain().focus().extendMarkRange("link").setLink({ href }).run(); setLinkOpen(false);
    }}>Aplicar</button><button type="button" className="admin-secondary" onClick={() => { editor.chain().focus().unsetLink().run(); setLinkOpen(false); }}>Quitar enlace</button><button type="button" className="admin-secondary" onClick={() => setLinkOpen(false)}>Cancelar</button>{error && <p role="alert" className="w-full text-sm text-rose-300">{error}</p>}</div>}
    <EditorContent editor={editor} />
  </div>;
}
