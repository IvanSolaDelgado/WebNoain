export const ZONES = [4, 3, 2, 5, 6, 1] as const;
export type Zone = typeof ZONES[number];
export type Lineup = Record<Zone, string | null>;
export interface BoardPlayer { id: string; number: string; name: string; libero: boolean; captain: boolean }
export interface BoardTeam {
  id: string; name: string; players: BoardPlayer[]; initial: Lineup; rotation: number;
  libero: { playerId: string; replacesId: string } | null; showNames: boolean; serving: boolean;
}
export interface BoardLibrary { version: 1; activeId: string; teams: BoardTeam[] }
export const STORAGE_KEY = "cvnoain-rotation-board-v1";
const next: Record<Zone, Zone> = { 1: 6, 6: 5, 5: 4, 4: 3, 3: 2, 2: 1 };
export const emptyLineup = (): Lineup => ({ 1: null, 2: null, 3: null, 4: null, 5: null, 6: null });
export function rotateLineup(lineup: Lineup, turns: number): Lineup {
  let result = { ...lineup };
  for (let n = 0; n < ((turns % 6) + 6) % 6; n++) {
    const rotated = emptyLineup(); for (const zone of ZONES) rotated[next[zone]] = result[zone]; result = rotated;
  }
  return result;
}
export function createTeam(name = "Mi equipo"): BoardTeam {
  const players = Array.from({ length: 7 }, (_, index) => ({ id: crypto.randomUUID(), number: String(index + 1), name: "", libero: index === 6, captain: index === 0 }));
  return { id: crypto.randomUUID(), name, players, initial: Object.fromEntries(ZONES.map(z => [z, players[z - 1].id])) as Lineup,
    rotation: 0, libero: null, showNames: true, serving: false };
}
export function assignPlayer(team: BoardTeam, zone: Zone, playerId: string | null): BoardTeam {
  const current = rotateLineup(team.initial, team.rotation);
  const player = team.players.find(p => p.id === playerId);
  if (player?.libero) {
    if (![1, 5, 6].includes(zone) || !current[zone]) throw new Error("El líbero entra por un titular en zona 1, 5 o 6.");
    return { ...team, libero: { playerId: player.id, replacesId: current[zone]! } };
  }
  if (playerId && !player) throw new Error("Jugador no encontrado.");
  const other = ZONES.find(z => current[z] === playerId);
  if (other !== undefined && other !== zone && playerId) current[other] = current[zone];
  current[zone] = playerId;
  const initial = rotateLineup(current, -team.rotation);
  const libero = team.libero && Object.values(initial).includes(team.libero.replacesId) ? team.libero : null;
  return { ...team, initial, libero };
}
export function displayedLineup(team: BoardTeam) {
  const regular = rotateLineup(team.initial, team.rotation);
  const zone = team.libero ? ZONES.find(z => regular[z] === team.libero!.replacesId) : undefined;
  const active = zone !== undefined && [1, 5, 6].includes(zone) && !(team.serving && zone === 1);
  const visible = { ...regular };
  if (active && team.libero) visible[zone!] = team.libero.playerId;
  return { regular, visible, liberoZone: active ? zone : undefined };
}
export function validatePlayers(players: BoardPlayer[]) {
  if (!players.length || players.length > 24) throw new Error("Añade entre 1 y 24 jugadores.");
  if (players.some(p => !/^(?:[1-9]|[1-9][0-9])$/.test(p.number))) throw new Error("Los dorsales deben ser números del 1 al 99.");
  if (new Set(players.map(p => p.number)).size !== players.length) throw new Error("Hay dorsales repetidos. Cada jugador necesita uno distinto.");
  if (players.filter(p => p.captain).length > 1) throw new Error("Marca solo una capitana o capitán por equipo.");
}
export function updateRoster(team: BoardTeam, name: string, players: BoardPlayer[]): BoardTeam {
  if (!name.trim() || name.trim().length > 60) throw new Error("Pon un nombre al equipo, de hasta 60 caracteres.");
  validatePlayers(players);
  const initial = { ...team.initial };
  for (const zone of ZONES) if (!players.some(p => p.id === initial[zone] && !p.libero)) initial[zone] = null;
  const libero = team.libero && players.some(p => p.id === team.libero!.playerId && p.libero) && Object.values(initial).includes(team.libero.replacesId) ? team.libero : null;
  return { ...team, name: name.trim(), players: players.map(p => ({ ...p, name: p.name.trim().slice(0, 40) })), initial, libero };
}
export function parseLibrary(raw: string): BoardLibrary {
  if (raw.length > 300_000) throw new Error("El archivo de equipos es demasiado grande.");
  const value = JSON.parse(raw);
  if (value?.version !== 1 || !Array.isArray(value.teams) || !value.teams.length || value.teams.length > 30) throw new Error("Este archivo no contiene equipos compatibles.");
  const id = (v: unknown): v is string => typeof v === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(v);
  const teams: BoardTeam[] = value.teams.map((team: any) => {
    if (!id(team.id) || typeof team.name !== "string" || !team.name.trim() || team.name.length > 60 || !Array.isArray(team.players) || !team.initial) throw new Error("Equipo no válido.");
    const players = team.players.map((p: any) => {
      if (!id(p.id) || typeof p.number !== "string" || typeof p.name !== "string" || p.name.length > 40 || typeof p.libero !== "boolean" || typeof p.captain !== "boolean") throw new Error("Plantilla no válida.");
      return { id: p.id, number: p.number, name: p.name, libero: p.libero, captain: p.captain };
    });
    validatePlayers(players);
    if (new Set(players.map(p => p.id)).size !== players.length || !Number.isInteger(team.rotation) || team.rotation < 0 || team.rotation > 5) throw new Error("Rotación no válida.");
    const initial = emptyLineup();
    for (const zone of ZONES) { const assigned = team.initial[zone]; if (assigned !== null && !players.some(p => p.id === assigned && !p.libero)) throw new Error("Alineación no válida."); initial[zone] = assigned; }
    const assigned = Object.values(initial).filter(Boolean); if (new Set(assigned).size !== assigned.length) throw new Error("La alineación tiene un jugador repetido.");
    const libero = team.libero;
    if (libero !== null && (!libero || !players.some(p => p.id === libero.playerId && p.libero) || !assigned.includes(libero.replacesId))) throw new Error("Cambio de líbero no válido.");
    return { id: team.id, name: team.name, players, initial, rotation: team.rotation, libero: libero ? { playerId: libero.playerId, replacesId: libero.replacesId } : null, showNames: team.showNames !== false, serving: team.serving === true };
  });
  if (new Set(teams.map(t => t.id)).size !== teams.length) throw new Error("Hay equipos repetidos.");
  return { version: 1, activeId: teams.some(t => t.id === value.activeId) ? value.activeId : teams[0].id, teams };
}
export function initialLibrary(): BoardLibrary { const team = createTeam(); return { version: 1, activeId: team.id, teams: [team] }; }
