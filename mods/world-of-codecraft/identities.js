import { shared, setShared, machines, checking, panes } from "herdr";
import { allocate, profiles } from "./roster.js";
import { hash } from "./kit.js";

export const KEY = "wocc.heroes";
export function syncHeroes(spaces) {
  if (checking()) return;
  const machine = new Map();
  for (const s of spaces) for (const tab of s.tabs) machine.set(tab.id, s.machine);
  const live = panes().filter(p => machine.has(p.tab)).map(p => ({ ...p, machine: machine.get(p.tab) }));
  const ready = new Set(machines().filter(m => m.layout === "ready").map(m => m.name));
  const old = shared(KEY) ?? {};
  const next = allocate(old, live, ready, hash);
  if (old !== next) setShared(KEY, next);
}

export function chooseHero(tab, pane, id) {
  if (!profiles.has(id) || !panes().some(p => p.tab === tab && p.pane === pane && p.terminal)) return;
  const old = shared(KEY);
  if (old?.[pane]) setShared(KEY, { ...old, [pane]: { ...old[pane], id } });
}
