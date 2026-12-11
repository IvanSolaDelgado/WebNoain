import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export function BoardDialog({ open, title, onClose, children, wide = false }: { open: boolean; title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!open) { ref.current?.close(); return; }
    ref.current?.showModal(); const previous = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [open]);
  return <dialog ref={ref} className={`board-dialog ${wide ? "wide" : ""}`} aria-label={title} onCancel={e => { e.preventDefault(); onClose(); }}>
    <header className="board-dialog-header"><h2>{title}</h2><button className="board-icon" aria-label={`Cerrar ${title}`} onClick={onClose}><X size={20} /></button></header>
    <div className="board-dialog-body">{children}</div>
  </dialog>;
}
