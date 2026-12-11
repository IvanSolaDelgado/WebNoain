import assert from "node:assert/strict";
import test from "node:test";
import { assignPlayer, createTeam, displayedLineup, parseLibrary, rotateLineup, updateRoster, validatePlayers, ZONES } from "../src/lib/rotationBoard.ts";

test("rotación oficial: 1 a 6 a 5 a 4 a 3 a 2; seis vueltas recuperan la inicial", () => {
  const team = createTeam(); let lineup = team.initial;
  const one = lineup[1];
  for (const zone of [6, 5, 4, 3, 2, 1] as const) { lineup = rotateLineup(lineup, 1); assert.equal(lineup[zone], one); }
  assert.deepEqual(lineup, team.initial);
  assert.deepEqual(rotateLineup(rotateLineup(lineup, 4), -4), lineup);
});
test("editar una rotación intercambia dorsales sin duplicarlos y conserva el seis inicial", () => {
  const team = { ...createTeam(), rotation: 3 };
  const current = rotateLineup(team.initial, 3);
  const edited = assignPlayer(team, 4, current[6]);
  assert.equal(rotateLineup(edited.initial, 3)[4], current[6]);
  assert.equal(rotateLineup(edited.initial, 3)[6], current[4]);
  assert.equal(new Set(Object.values(edited.initial)).size, 6);
  assert.deepEqual(rotateLineup(edited.initial, 6), edited.initial);
});
test("el líbero sigue al titular zaguero y vuelve al banquillo delante o al sacar", () => {
  const team = createTeam(); const libero = team.players.find(p => p.libero)!;
  const entered = assignPlayer(team, 1, libero.id);
  assert.equal(displayedLineup(entered).liberoZone, 1);
  assert.equal(displayedLineup({ ...entered, serving: true }).visible[1], team.initial[1]);
  assert.equal(displayedLineup({ ...entered, rotation: 1 }).liberoZone, 6);
  assert.equal(displayedLineup({ ...entered, rotation: 2 }).liberoZone, 5);
  for (const rotation of [3, 4, 5]) assert.equal(displayedLineup({ ...entered, rotation }).liberoZone, undefined);
  assert.equal(displayedLineup({ ...entered, rotation: 0 }).visible[1], libero.id);
  assert.throws(() => assignPlayer(team, 4, libero.id));
});
test("retirar al titular o convertirlo en líbero limpia la alineación y su reemplazo", () => {
  const team = createTeam(); const entered = assignPlayer(team, 5, team.players[6].id);
  const removed = assignPlayer(entered, 5, null); assert.equal(removed.libero, null);
  const edited = updateRoster(entered, "Juvenil", entered.players.map(p => p.id === team.initial[5] ? { ...p, libero: true } : p));
  assert.equal(edited.initial[5], null); assert.equal(edited.libero, null);
});
test("plantillas: dorsales únicos, una capitana, nombres y roles sobreviven al archivo", () => {
  const team = createTeam("Juvenil femenino"); team.players[0].name = "Ángela";
  const raw = JSON.stringify({ version: 1, activeId: team.id, teams: [team, createTeam("Cadete")] });
  const restored = parseLibrary(raw); assert.equal(restored.teams.length, 2);
  assert.deepEqual(restored.teams[0], team);
  assert.throws(() => validatePlayers(team.players.map(p => ({ ...p, number: "1" }))));
  assert.throws(() => validatePlayers(team.players.map(p => ({ ...p, captain: true }))));
  assert.throws(() => validatePlayers([{ ...team.players[0], number: "0" }]));
});
test("importación rechaza duplicados, referencias inválidas y rotaciones alteradas", () => {
  const team = createTeam(); const lib = () => ({ version: 1, activeId: team.id, teams: [structuredClone(team)] });
  let value = lib(); value.teams[0].initial[4] = team.initial[1]; assert.throws(() => parseLibrary(JSON.stringify(value)));
  value = lib(); value.teams[0].rotation = 7; assert.throws(() => parseLibrary(JSON.stringify(value)));
  value = lib(); value.teams[0].initial[4] = team.players[6].id; assert.throws(() => parseLibrary(JSON.stringify(value)));
  value = lib(); value.teams[0].libero = { playerId: team.players[0].id, replacesId: team.initial[1]! }; assert.throws(() => parseLibrary(JSON.stringify(value)));
  assert.throws(() => parseLibrary("{}")); assert.throws(() => parseLibrary("x".repeat(300001)));
});
