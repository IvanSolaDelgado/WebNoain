import { displayedLineup, type BoardTeam, ZONES } from "./rotationBoard";

const escape = (text: string) => text.replace(/[<>&"']/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" }[c]!));
export async function makeBoardImage(team: BoardTeam): Promise<Blob> {
  const { visible, regular } = displayedLineup(team);
  const players = ZONES.map((zone, i) => {
    const player = team.players.find(p => p.id === visible[zone]);
    const x = 200 + (i % 3) * 400, y = i < 3 ? 430 : 960;
    const color = player?.libero ? "#56e0cb" : "#ff6b95";
    return `<text x="${x}" y="${y - 122}" text-anchor="middle" fill="#8794ac" font-size="24">ZONA ${zone}</text><circle cx="${x}" cy="${y}" r="82" fill="${player ? color : "#192336"}"/><text x="${x}" y="${y + 22}" text-anchor="middle" fill="${player ? "#07101d" : "#8c99ae"}" font-weight="800" font-size="66">${escape(player?.number ?? "—")}</text>${player?.captain ? `<circle cx="${x + 69}" cy="${y - 60}" r="23" fill="#fcd68a"/><text x="${x + 69}" y="${y - 52}" text-anchor="middle" fill="#07101d" font-size="24" font-weight="800">C</text>` : ""}<text x="${x}" y="${y + 136}" text-anchor="middle" fill="${player?.libero ? color : "#e4e9f2"}" font-size="25">${escape(team.showNames ? (player?.name ?? "").slice(0, 22) : "")}</text>${player?.libero ? `<text x="${x}" y="${y + 175}" text-anchor="middle" fill="#56e0cb" font-size="22">LÍBERO · POR ${escape(team.players.find(p => p.id === regular[zone])?.number ?? "")}</text>` : ""}`;
  }).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1480"><rect width="1200" height="1480" fill="#080e1a"/><g font-family="Arial,sans-serif"><text x="70" y="72" fill="#ff6b95" font-size="22" font-weight="700">CV NOÁIN · PIZARRA</text><text x="70" y="145" fill="white" font-size="50" font-weight="800">${escape(team.name.slice(0, 32))}</text><text x="70" y="205" fill="#a2afc5" font-size="26">ROTACIÓN ${team.rotation + 1} · ${team.serving ? "SAQUE" : "RECEPCIÓN"}</text><rect x="30" y="260" width="1140" height="1000" rx="8" fill="#121e31" stroke="#d7dfeb" stroke-width="4"/><rect x="32" y="262" width="1136" height="330" fill="#ff6b950a"/><path d="M30 592H1170" stroke="#c5d3e2" stroke-width="3" stroke-dasharray="14 13"/><path d="M30 260H1170" stroke="#ff6b95" stroke-width="10"/><text x="1110" y="242" fill="#ff6b95" font-size="20" text-anchor="end">RED</text>${players}<text x="70" y="1340" fill="#a2afc5" font-size="24">Zonas: 4 · 3 · 2 / 5 · 6 · 1</text><text x="70" y="1395" fill="#7d8ba2" font-size="22">L · Líbero      C · Capitán/a</text><text x="1130" y="1395" text-anchor="end" fill="#7d8ba2" font-size="22">cvnoain.com</text></g></svg>`;
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const image = new Image(); await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error("No se pudo crear la imagen.")); image.src = url; });
    const canvas = document.createElement("canvas"); canvas.width = 1200; canvas.height = 1480;
    const ctx = canvas.getContext("2d"); if (!ctx) throw new Error("No se pudo crear la imagen."); ctx.drawImage(image, 0, 0);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/png")); if (!blob) throw new Error("No se pudo guardar la imagen."); return blob;
  } finally { URL.revokeObjectURL(url); }
}
