import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, ChevronDown, ChevronLeft, ChevronRight, Copy, Download, Eye, EyeOff, HelpCircle, Maximize2, Minimize2, Pencil, Plus, RotateCcw, Share2, Shield, Trash2, Upload, Users, X } from "lucide-react";
import { BoardDialog } from "../components/board/BoardDialog";
import { assignPlayer, createTeam, displayedLineup, initialLibrary, parseLibrary, rotateLineup, STORAGE_KEY, updateRoster, ZONES, type BoardLibrary, type BoardPlayer, type BoardTeam, type Zone } from "../lib/rotationBoard";
import { makeBoardImage } from "../lib/boardImage";
import "./RotationBoard.css";

function restore() {
  try { const saved = localStorage.getItem(STORAGE_KEY); return { data: saved ? parseLibrary(saved) : initialLibrary(), error: "", allowed: true }; }
  catch { return { data: initialLibrary(), error: "No se pudo recuperar la copia guardada. Puedes importar una copia o crear un equipo nuevo; no sobrescribiremos la anterior hasta entonces.", allowed: false }; }
}
function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
function Shirt({ player, small = false }: { player?: BoardPlayer; small?: boolean }) {
  return <span className={`board-shirt ${small ? "small" : ""} ${player?.libero ? "libero" : ""} ${!player ? "empty" : ""}`}>
    <span>{player?.number || <Plus size={small ? 16 : 24} />}</span>{player?.captain && <b className="captain-badge" title="Capitán/a">C</b>}{player?.libero && <b className="libero-badge">L</b>}
  </span>;
}

export default function RotationBoard() {
  const [restored] = useState(restore);
  const [library, setLibrary] = useState<BoardLibrary>(restored.data);
  const [persist, setPersist] = useState(restored.allowed);
  const [notice, setNotice] = useState(restored.error);
  const [storageError, setStorageError] = useState("");
  const [teamsOpen, setTeamsOpen] = useState(false);
  const [editor, setEditor] = useState<BoardTeam | null>(null);
  const [editorError, setEditorError] = useState("");
  const [editorNew, setEditorNew] = useState(false);
  const [selectedZone, setSelectedZone] = useState<Zone | null>(null);
  const [enterLibero, setEnterLibero] = useState<BoardPlayer | null>(null);
  const [enterPlayer, setEnterPlayer] = useState<BoardPlayer | null>(null);
  const [help, setHelp] = useState(false);
  const [presenting, setPresenting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState<{ zone: Zone; x: number; y: number; moved: boolean } | null>(null);
  const dragRef = useRef<{ zone: Zone; startX: number; startY: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const team = library.teams.find(t => t.id === library.activeId) ?? library.teams[0];
  const { regular, visible, liberoZone } = displayedLineup(team);
  const byId = (id: string | null | undefined) => team.players.find(p => p.id === id);
  const starters = Object.values(team.initial).filter(Boolean);
  const bench = team.players.filter(p => !p.libero && !starters.includes(p.id));
  const liberos = team.players.filter(p => p.libero);
  const count = Object.values(regular).filter(Boolean).length;
  const currentLibero = byId(team.libero?.playerId);
  const replaced = byId(team.libero?.replacesId);
  const servingPlayer = byId(regular[1]);

  useEffect(() => {
    const title = document.title; document.title = "Pizarra de rotaciones | CV Noáin";
    const meta = document.createElement("meta"); meta.name = "robots"; meta.content = "noindex, nofollow"; document.head.appendChild(meta);
    return () => { document.title = title; meta.remove(); };
  }, []);
  useEffect(() => {
    if (!persist) return;
    const timer = window.setTimeout(() => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(library)); setStorageError(""); } catch { setStorageError("No se pueden guardar los cambios en este navegador. Exporta una copia desde Mis equipos para conservarlos."); } }, 250);
    return () => clearTimeout(timer);
  }, [library, persist]);
  useEffect(() => {
    if (!presenting) return;
    const listener = (e: KeyboardEvent) => { if (e.key === "Escape") setPresenting(false); };
    window.addEventListener("keydown", listener); return () => window.removeEventListener("keydown", listener);
  }, [presenting]);
  const changeTeam = (fn: (value: BoardTeam) => BoardTeam) => setLibrary(previous => ({ ...previous, teams: previous.teams.map(t => t.id === previous.activeId ? fn(t) : t) }));
  function setRotation(rotation: number) { changeTeam(t => ({ ...t, rotation: ((rotation % 6) + 6) % 6 })); }
  function assign(zone: Zone, playerId: string | null) {
    try { const updated = assignPlayer(team, zone, playerId); changeTeam(() => updated); setSelectedZone(null); setEnterLibero(null); setEnterPlayer(null); setNotice(""); }
    catch (e) { setNotice((e as Error).message); }
  }
  function openEditor(value?: BoardTeam) {
    if (!value && library.teams.length >= 30) { setNotice("Puedes guardar hasta 30 equipos. Exporta una copia antes de retirar alguno."); return; }
    setEditor(structuredClone(value ?? createTeam(""))); setEditorNew(!value); setEditorError(""); setTeamsOpen(false);
  }
  function saveTeam() {
    if (!editor) return;
    try {
      const saved = updateRoster(editor, editor.name, editor.players);
      setLibrary(previous => ({ ...previous, activeId: saved.id, teams: editorNew ? [...previous.teams, saved] : previous.teams.map(t => t.id === saved.id ? saved : t) }));
      setPersist(true); setEditor(null); setNotice(`Equipo «${saved.name}» guardado en este dispositivo.`);
    } catch (e) { setEditorError((e as Error).message); }
  }
  function updatePlayer(id: string, patch: Partial<BoardPlayer>) {
    setEditor(previous => previous ? { ...previous, players: previous.players.map(p => p.id === id ? { ...p, ...patch } : patch.captain ? { ...p, captain: false } : p) } : null);
  }
  async function importTeams(file?: File) {
    if (!file) return;
    try {
      if (file.size > 300_000) throw new Error("El archivo es demasiado grande.");
      const incoming = parseLibrary(await file.text());
      if (incoming.teams.length + library.teams.length > 30) throw new Error("El máximo es de 30 equipos. Importa una copia con menos equipos.");
      const imported = incoming.teams.map(t => ({ ...t, id: crypto.randomUUID(), name: library.teams.some(old => old.name === t.name) ? `${t.name.slice(0, 51)} (copia)` : t.name }));
      setLibrary(previous => ({ version: 1, activeId: imported[0].id, teams: [...previous.teams, ...imported] }));
      setPersist(true); setTeamsOpen(false); setNotice(`${imported.length} equipo${imported.length === 1 ? "" : "s"} importado${imported.length === 1 ? "" : "s"}. Los anteriores se conservan.`);
    } catch (e) { setNotice((e as Error).message); }
  }
  async function exportImage() {
    setExporting(true);
    try {
      const blob = await makeBoardImage(team); const file = new File([blob], `rotacion-${team.rotation + 1}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file], title: `${team.name} · Rotación ${team.rotation + 1}` }); return; }
        catch (e) { if ((e as Error).name === "AbortError") return; }
      }
      saveFile(blob, `${team.name.replace(/[^\p{L}\p{N}-]/gu, "-")}-R${team.rotation + 1}.png`); setNotice("Imagen de la rotación descargada.");
    } catch (e) { console.warn("No se pudo generar la pizarra", e); setNotice("No se pudo compartir la imagen. Puedes usar Mostrar y hacer una captura."); }
    finally { setExporting(false); }
  }
  function finishDrag(e: React.PointerEvent<HTMLButtonElement>, cancelled = false) {
    const current = dragRef.current; dragRef.current = null; setDrag(null);
    if (!current?.moved) return;
    suppressClick.current = true; setTimeout(() => { suppressClick.current = false; }, 0);
    if (cancelled) return;
    const target = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-board-zone]");
    const zone = Number(target?.dataset.boardZone) as Zone;
    if (!ZONES.includes(zone) || zone === current.zone) return;
    // Dragging swaps starting players; libero replacements remain attached to their starter.
    const from = current.zone;
    changeTeam(t => { const lineup = rotateLineup(t.initial, t.rotation); [lineup[from], lineup[zone]] = [lineup[zone], lineup[from]]; return { ...t, initial: rotateLineup(lineup, -t.rotation) }; });
  }

  return <div className={`rotation-app ${presenting ? "presenting" : ""}`}>
    <header className="rotation-header"><div className="rotation-brand"><img src="/logo-noain.png" alt="CV Noáin" /><div><strong>PIZARRA<span> DEL RAYO</span></strong><small>Rotaciones · Vista desde tu campo</small></div></div><div className="rotation-header-actions"><button className="board-icon" aria-label="Cómo usar la pizarra" onClick={() => setHelp(true)}><HelpCircle size={19} /></button><button className="board-secondary" onClick={() => setTeamsOpen(true)}><Users size={17} /><span>Mis equipos</span><ChevronDown size={14} /></button></div></header>
    {(notice || storageError) && !presenting && <div className={`board-notice ${storageError ? "error" : ""}`} role="status"><span>{storageError || notice}</span>{!storageError && <button aria-label="Cerrar aviso" onClick={() => setNotice("")}><X size={15} /></button>}</div>}
    <div className="rotation-workspace">
      <section className="rotation-stage" aria-label={`Campo de ${team.name}`}>
        <div className="board-heading"><div><p className="board-eyebrow">{presenting ? "ALINEACIÓN" : "TU EQUIPO EN PISTA"}</p><button className="board-team-name" onClick={() => !presenting && setTeamsOpen(true)} disabled={presenting}>{team.name}{!presenting && <ChevronDown size={17} />}</button></div><div className="board-rotation-mark"><small>ROTACIÓN</small><strong>{String(team.rotation + 1).padStart(2, "0")}</strong></div></div>
        <div className="board-court-wrap"><div className="board-net-label"><span>CAMPO RIVAL</span><strong>RED</strong><span>CAMPO RIVAL</span></div>
          <div className="board-court" role="group" aria-label="Zonas de rotación: delanteras 4, 3, 2; zagueras 5, 6, 1">
            <div className="board-attack-line" aria-hidden="true"><span>3 m</span></div><div className="board-court-watermark" aria-hidden="true">N</div>
            {ZONES.map(zone => { const player = byId(visible[zone]); const original = byId(regular[zone]); const activeDrag = drag?.zone === zone && drag.moved; return <div key={zone} className={`board-zone z${zone} ${activeDrag ? "dragging" : ""}`} data-board-zone={zone}>
              <span className="board-zone-label">ZONA {zone}</span>
              <button className="board-player" disabled={presenting} aria-label={`Zona ${zone}: ${player ? `dorsal ${player.number}${player.name ? `, ${player.name}` : ""}${player.libero ? ", líbero" : ""}${player.captain ? ", capitán o capitana" : ""}` : "vacía"}. Cambiar jugador`} onClick={() => { if (!suppressClick.current) setSelectedZone(zone); }}
                onPointerDown={e => { if (presenting || !player || e.button !== 0 || e.pointerType === "touch") return; dragRef.current = { zone, startX: e.clientX, startY: e.clientY, moved: false }; e.currentTarget.setPointerCapture(e.pointerId); }}
                onPointerMove={e => { const d = dragRef.current; if (!d || d.zone !== zone) return; if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 10) d.moved = true; if (d.moved) setDrag({ zone, x: e.clientX, y: e.clientY, moved: true }); }} onPointerUp={finishDrag} onPointerCancel={e => finishDrag(e, true)}>
                <Shirt player={player} />{team.showNames && <span className="board-player-name">{player?.name || (player ? `Dorsal ${player.number}` : "Asignar")}</span>}{player?.libero && <span className="board-replacement">POR #{original?.number}</span>}
              </button>
            </div>; })}
          </div>
          <div className="board-court-caption"><span><i className="pink-dot" />Jugadores <i className="teal-dot" />Líbero <b>C</b> Capitán/a</span><span>{count}/6 titulares</span></div>
        </div>
        {drag?.moved && <div className="board-drag-ghost" style={{ left: drag.x, top: drag.y }}><Shirt player={byId(visible[drag.zone])} /></div>}
      </section>

      <aside className="rotation-controls" aria-label="Controles de la pizarra">
        <div className="board-card rotation-card"><div className="board-control-title"><span>ROTACIÓN</span><span className="board-tag">{team.rotation === 0 ? "INICIAL" : `${team.rotation + 1} DE 6`}</span></div>
          <div className="board-rotation-tabs" role="group" aria-label="Elegir rotación">{Array.from({ length: 6 }, (_, index) => <button key={index} aria-label={`Ver rotación ${index + 1}`} aria-pressed={team.rotation === index} onClick={() => setRotation(index)}><small>R</small>{index + 1}</button>)}</div>
          <div className="board-rotate-actions"><button className="board-secondary" aria-label="Rotación anterior" onClick={() => setRotation(team.rotation - 1)}><ChevronLeft size={23} /></button><button className="board-primary" onClick={() => setRotation(team.rotation + 1)}>Rotar <ArrowRight size={19} /></button></div>
          <div className="board-phase" role="group" aria-label="Fase de juego"><button aria-pressed={!team.serving} onClick={() => changeTeam(t => ({ ...t, serving: false }))}>Recepción</button><button aria-pressed={team.serving} onClick={() => changeTeam(t => ({ ...t, serving: true }))}>Saque</button></div>
          <p className="board-service-note">{team.serving ? `Saca ${servingPlayer ? `el dorsal ${servingPlayer.number}${servingPlayer.name ? ` · ${servingPlayer.name}` : ""}` : "quien ocupe la zona 1"}` : "Recibimos · la red está arriba"}</p>
        </div>
        {!presenting && <div className="board-card libero-card"><div className="board-control-title"><span>LÍBERO</span><span className="board-libero-key">L</span></div>
          {!liberos.length ? <button className="board-empty-bench" onClick={() => openEditor(team)}>Añadir un líbero a la plantilla <Plus size={16} /></button> : liberos.map(player => <div key={player.id} className="board-libero-row"><Shirt player={player} small /><div><strong>{player.name || `Dorsal ${player.number}`}</strong><small>{team.libero?.playerId === player.id ? liberoZone ? `En pista · zona ${liberoZone} · por #${replaced?.number}` : "En banquillo · el titular está delante o saca" : "Disponible"}</small></div><button className="board-secondary" onClick={() => team.libero?.playerId === player.id ? changeTeam(t => ({ ...t, libero: null })) : setEnterLibero(player)}>{team.libero?.playerId === player.id ? "Retirar" : "Entrar"}</button></div>)}
          {currentLibero && <p className="board-tiny">El cambio sigue al titular. El líbero sale si el titular rota delante o debe sacar.</p>}
        </div>}
        {!presenting && bench.length > 0 && <div className="board-card bench-card"><div className="board-control-title"><span>BANQUILLO</span><span>{bench.length}</span></div><div className="board-bench-list">{bench.map(p => <button key={p.id} onClick={() => setEnterPlayer(p)} aria-label={`Asignar dorsal ${p.number}, ${p.name || "sin nombre"}`}><Shirt player={p} small /><span>{p.name || `Dorsal ${p.number}`}</span></button>)}</div></div>}
        <div className="board-card board-tools"><button className="board-tool" onClick={() => setPresenting(!presenting)}>{presenting ? <Minimize2 size={20} /> : <Maximize2 size={20} />}<span>{presenting ? "Salir de mostrar" : "Mostrar al equipo"}</span><ChevronRight size={16} /></button>
          {!presenting && <><button className="board-tool" onClick={exportImage} disabled={exporting}><Share2 size={19} /><span>{exporting ? "Preparando imagen…" : "Compartir imagen"}</span><ChevronRight size={16} /></button><button className="board-tool" aria-pressed={team.showNames} onClick={() => changeTeam(t => ({ ...t, showNames: !t.showNames }))}>{team.showNames ? <Eye size={19} /> : <EyeOff size={19} />}<span>{team.showNames ? "Ocultar nombres" : "Mostrar nombres"}</span><span className={`board-switch ${team.showNames ? "on" : ""}`} /></button><button className="board-tool" onClick={() => openEditor(team)}><Pencil size={18} /><span>Editar equipo</span><ChevronRight size={16} /></button></>}
        </div>
        {!presenting && <p className="board-save-note"><Shield size={12} /> Equipos guardados en este dispositivo</p>}
      </aside>
    </div>
    {!presenting && <footer className="rotation-footer"><span>Toca para asignar o intercambiar. Arrastra con el ratón.</span><button onClick={() => setRotation(0)}><RotateCcw size={12} />Volver a R1</button></footer>}

    <BoardDialog open={teamsOpen} title="Mis equipos" onClose={() => setTeamsOpen(false)}>
      <p className="board-dialog-intro">Una plantilla para cada equipo. Recupera sus dorsales, nombres y rotaciones cuando vuelvas.</p>
      <div className="board-teams-list">{library.teams.map(item => <div className={`board-team-row ${item.id === team.id ? "active" : ""}`} key={item.id}><button className="board-select-team" onClick={() => { setLibrary(p => ({ ...p, activeId: item.id })); setTeamsOpen(false); }}><span className="board-team-initial">{item.name.charAt(0).toUpperCase()}</span><span><strong>{item.name}</strong><small>{item.players.length} jugadores · R{item.rotation + 1}</small></span>{item.id === team.id && <Check size={18} />}</button><button className="board-icon" aria-label={`Editar ${item.name}`} onClick={() => openEditor(item)}><Pencil size={16} /></button><button className="board-icon" aria-label={`Duplicar ${item.name}`} onClick={() => { if (library.teams.length >= 30) { setNotice("Límite de 30 equipos."); return; } const duplicate = { ...structuredClone(item), id: crypto.randomUUID(), name: `${item.name.slice(0, 51)} (copia)` }; setLibrary(p => ({ ...p, activeId: duplicate.id, teams: [...p.teams, duplicate] })); setTeamsOpen(false); }}><Copy size={16} /></button><button className="board-icon danger" aria-label={`Eliminar ${item.name}`} disabled={library.teams.length === 1} onClick={() => { setTeamsOpen(false); setDeleteId(item.id); }}><Trash2 size={16} /></button></div>)}</div>
      <button className="board-primary full" onClick={() => openEditor()}><Plus size={18} />Crear equipo</button>
      <div className="board-backup"><p><strong>Llévatelos a otro dispositivo</strong><br />Exporta una copia e impórtala en el otro móvil, tablet u ordenador. No se sincronizan automáticamente.</p><div><button className="board-secondary" onClick={() => saveFile(new Blob([JSON.stringify(library, null, 2)], { type: "application/json" }), "equipos-cvnoain.json")}><Download size={16} />Exportar equipos</button><button className="board-secondary" onClick={() => importRef.current?.click()}><Upload size={16} />Importar</button></div><input ref={importRef} className="sr-only" type="file" accept=".json,application/json" aria-label="Importar archivo de equipos" onChange={e => { void importTeams(e.target.files?.[0]); e.target.value = ""; }} /></div>
    </BoardDialog>

    <BoardDialog open={!!editor} title={editorNew ? "Crear equipo" : "Editar equipo"} wide onClose={() => setEditor(null)}>
      {editor && <form onSubmit={e => { e.preventDefault(); saveTeam(); }}>
        <label className="board-label" htmlFor="board-team-name">Nombre del equipo</label><input id="board-team-name" className="board-input" value={editor.name} maxLength={60} required placeholder="Ej. Juvenil femenino" onChange={e => setEditor({ ...editor, name: e.target.value })} />
        <div className="board-roster-title"><strong>Plantilla</strong><span><b className="libero-text">L</b> Líbero <b className="captain-text">C</b> Capitán/a</span></div><p className="board-tiny">Los nombres son opcionales. Marca L y C en las personas que corresponda.</p>
        <div className="board-roster-labels"><span>Dorsal</span><span>Nombre</span><span>L</span><span>C</span><span /></div>
        <div className="board-roster-rows">{editor.players.map(p => <div className="board-roster-row" key={p.id}><input className="board-input number" aria-label={`Dorsal de ${p.name || `jugador ${p.number || "nuevo"}`}`} inputMode="numeric" pattern="[0-9]*" maxLength={2} value={p.number} onChange={e => updatePlayer(p.id, { number: e.target.value.replace(/\D/g, "").slice(0, 2) })} /><input className="board-input" aria-label={`Nombre del dorsal ${p.number || "nuevo"}`} value={p.name} placeholder="Nombre" maxLength={40} onChange={e => updatePlayer(p.id, { name: e.target.value })} /><button type="button" className={`board-role-button ${p.libero ? "libero" : ""}`} aria-label={`Dorsal ${p.number}: líbero`} aria-pressed={p.libero} onClick={() => updatePlayer(p.id, { libero: !p.libero })}>L</button><button type="button" className={`board-role-button ${p.captain ? "captain" : ""}`} aria-label={`Dorsal ${p.number}: capitán o capitana`} aria-pressed={p.captain} onClick={() => updatePlayer(p.id, { captain: !p.captain })}>C</button><button type="button" className="board-icon danger" aria-label={`Quitar dorsal ${p.number}`} onClick={() => setEditor({ ...editor, players: editor.players.filter(x => x.id !== p.id) })}><X size={17} /></button></div>)}</div>
        <button type="button" className="board-add-player" disabled={editor.players.length >= 24} onClick={() => { const number = Array.from({ length: 99 }, (_, i) => String(i + 1)).find(n => !editor.players.some(p => p.number === n)) ?? ""; setEditor({ ...editor, players: [...editor.players, { id: crypto.randomUUID(), number, name: "", libero: false, captain: false }] }); }}><Plus size={17} />Añadir jugador/a</button>
        {editorError && <p className="board-form-error" role="alert">{editorError}</p>}
        <div className="board-dialog-actions"><button className="board-secondary" type="button" onClick={() => setEditor(null)}>Cancelar</button><button className="board-primary" type="submit"><Check size={17} />Guardar equipo</button></div>
      </form>}
    </BoardDialog>

    <BoardDialog open={selectedZone !== null} title={`Zona ${selectedZone ?? ""} · ${selectedZone && [2, 3, 4].includes(selectedZone) ? "Delantera" : "Zaguera"}`} onClose={() => setSelectedZone(null)}>
      <p className="board-dialog-intro">Elige el dorsal. Si ya está en pista, intercambiará su zona con el titular de aquí.</p>
      <div className="board-pick-grid">{[...team.players].sort((a, b) => Number(a.libero) - Number(b.libero) || Number(a.number) - Number(b.number)).map(p => { const zone = ZONES.find(z => regular[z] === p.id); const disabled = p.libero && (selectedZone === null || ![1, 5, 6].includes(selectedZone) || !regular[selectedZone] || (team.serving && selectedZone === 1)); return <button key={p.id} disabled={disabled} className={`board-pick ${p.id === visible[selectedZone ?? 1] ? "selected" : ""}`} onClick={() => selectedZone && assign(selectedZone, p.id)}><Shirt player={p} small /><strong>{p.name || `Dorsal ${p.number}`}</strong><small>{p.libero ? "Líbero" : zone ? `Zona ${zone}` : "Banquillo"}</small></button>; })}</div>
      {selectedZone && regular[selectedZone] && <button className="board-secondary full" onClick={() => assign(selectedZone, null)}>Vaciar zona {selectedZone}</button>}
      {selectedZone && liberoZone === selectedZone && <button className="board-secondary full" onClick={() => { changeTeam(t => ({ ...t, libero: null })); setSelectedZone(null); }}>Retirar líbero y recuperar titular</button>}
    </BoardDialog>
    <BoardDialog open={!!enterPlayer} title={`Colocar dorsal #${enterPlayer?.number ?? ""}`} onClose={() => setEnterPlayer(null)}><p className="board-dialog-intro">Elige la zona que ocupará {enterPlayer?.name || `el dorsal ${enterPlayer?.number}`}. El titular de esa zona pasará al banquillo.</p><div className="board-pick-grid">{ZONES.map(zone => <button key={zone} className="board-pick" onClick={() => enterPlayer && assign(zone, enterPlayer.id)}><small>ZONA {zone}</small><Shirt player={byId(regular[zone])} small /><strong>{byId(regular[zone]) ? `Por #${byId(regular[zone])?.number}` : "Vacía"}</strong></button>)}</div></BoardDialog>
    <BoardDialog open={!!enterLibero} title={`Entrada del líbero #${enterLibero?.number ?? ""}`} onClose={() => setEnterLibero(null)}>
      <p className="board-dialog-intro">¿Por qué titular entra? El líbero se mantendrá asociado a esa persona al cambiar de rotación.</p><div className="board-libero-zones">{([5, 6, 1] as Zone[]).map(zone => <button key={zone} className="board-pick" disabled={!regular[zone] || (team.serving && zone === 1)} onClick={() => enterLibero && assign(zone, enterLibero.id)}><small>ZONA {zone}</small><Shirt player={byId(regular[zone])} small /><strong>Por #{byId(regular[zone])?.number ?? "—"}</strong><small>{byId(regular[zone])?.name || (zone === 1 && team.serving ? "Turno de saque" : "Titular")}</small></button>)}</div>
    </BoardDialog>
    <BoardDialog open={help} title="Tu pizarra, en un minuto" onClose={() => setHelp(false)}><ol className="board-help"><li><strong>Guarda tus equipos.</strong> En «Mis equipos» puedes crear plantillas con dorsales, nombres, líberos y capitán/a.</li><li><strong>Prepara el seis inicial.</strong> Toca una zona para asignar o intercambiar titulares. En móvil, desliza para subir o bajar. Con ratón también puedes arrastrar dorsales.</li><li><strong>Recorre las seis rotaciones.</strong> «Rotar» avanza en sentido horario. R1 siempre recupera la alineación inicial; editar una zona actualiza esa misma alineación.</li><li><strong>Introduce al líbero.</strong> Elige el titular zaguero por el que entra. No se mostrará en delantera ni sacando.</li><li><strong>Enséñala o compártela.</strong> «Mostrar al equipo» amplía la pizarra. «Compartir imagen» prepara una imagen de la rotación actual.</li></ol><p className="board-tiny">Los equipos se guardan en este navegador. Exporta una copia para conservarlos si cambias de dispositivo o borras sus datos. Es una ayuda visual; no sustituye la ficha o acta del partido.</p></BoardDialog>
    <BoardDialog open={!!deleteId} title="Eliminar equipo" onClose={() => setDeleteId(null)}><p className="board-dialog-intro">Se eliminará «{library.teams.find(t => t.id === deleteId)?.name}» de este dispositivo. Exporta una copia si quieres conservarlo.</p><div className="board-dialog-actions"><button className="board-secondary" onClick={() => setDeleteId(null)}>Cancelar</button><button className="board-primary" onClick={() => { setLibrary(p => { const teams = p.teams.filter(t => t.id !== deleteId); return { ...p, teams, activeId: p.activeId === deleteId ? teams[0].id : p.activeId }; }); setDeleteId(null); }}>Eliminar equipo</button></div></BoardDialog>
  </div>;
}
