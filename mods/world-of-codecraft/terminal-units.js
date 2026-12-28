import { panes } from "herdr";

// A pane owns its hero even before an agent reports its first status.
// These display units never enter the agent counts, activity log or quest state.
export function terminalUnit(p) {
  if (!p?.terminal) return null;
  const starting = p.program?.agent && !p.program.shell;
  return { address: p.terminal, pane: p.pane, tab: p.tab, guard: !p.status,
    status: p.status ?? (starting ? "starting" : "garde"), program: p.program, focused: p.focused };
}

export function standbyUnits(agents) {
  const reported = new Set(agents.map(a => a.address));
  return panes().filter(p => p.terminal && !reported.has(p.terminal)).map(terminalUnit);
}

// Keep the village's four-guard limit, always including the focused terminal and reminders.
export function guards(want, pending, agents) {
  const standby = standbyUnits(agents);
  const result = standby.slice(0, 4);
  const active = standby.find(a => a.address === want);
  if (active && !result.includes(active)) result[3] = active;
  for (const {hero} of pending) {
    if (hero?.guard && !result.some(a => a.address === hero.address)) result.push(hero);
  }
  return result;
}
