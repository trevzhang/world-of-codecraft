// Only user overrides are stored. Herdr owns completion, focus and tab order.
export function completion(tab, heroes) {
  const done = heroes.filter(a => a.tab === tab.id && a.status === "done")
    .map(a => [a.address, a.since ?? a.seq]).sort();
  return done.length ? JSON.stringify(done) : tab.status === "done" ? String(tab.changed_at) : null;
}

// A done hero can mask a working one in Herdr's aggregate tab status.
const busy = status => status === "working" || status === "blocked";

export function canMarkUnread(tab, heroes) {
  return !busy(tab.status) && !heroes.some(a => a.tab === tab.id && busy(a.status));
}

// Focusing one completed split can remove it from the live set. The other
// completions already acknowledged in that same quest remain read.
function acknowledged(read, token) {
  if (typeof read !== "string" || !token) return false;
  if (read === token) return true;
  if (!read.startsWith("[") || !token.startsWith("[")) return false;
  try {
    const seen = new Map(JSON.parse(read));
    return JSON.parse(token).every(([address, stamp]) => seen.get(address) === stamp);
  } catch { return false; }
}

export function unread(tab, heroes, marks) {
  const mark = marks[tab.id];
  if (mark?.manual && canMarkUnread(tab, heroes)) return true;
  const token = completion(tab, heroes);
  return token != null && !acknowledged(mark?.read, token);
}

export function questStatus(status, pending, tabHeroes) {
  if (status === "blocked") return status;
  if (pending) return "done";
  if (status !== "done") return status;
  return tabHeroes.some(a => a.status === "working") ? "working" : "idle";
}

// Navigation clears a manual flag on entry. Explicit clicks are handled by QuestDrag.
// A local acknowledgement only applies to the specific completion we saw.
export function reconcile(marks, spaces, heroes, ready, active, previous) {
  const tabs = new Map(spaces.flatMap(s => s.tabs.map(t => [t.id, t])));
  let next = marks;
  for (const [id, mark] of Object.entries(marks)) {
    const tab = tabs.get(id);
    if (!ready.has(mark.machine)) continue;
    const entered = id === active && previous != null && previous !== id;
    const expired = !tab || (mark.manual
      ? entered || !canMarkUnread(tab, heroes)
      : !acknowledged(mark.read, completion(tab, heroes)));
    if (expired) {
      if (next === marks) next = { ...marks };
      delete next[id];
    }
  }
  return next;
}

export const ROW = 28;
export const STEP = ROW + 1; // includes the gap between quests

// A slot is a boundary between visible rows. tab.move takes a 1-based final
// index in the full tab list, which may also contain settled (hidden) tabs.
export function insertion(rows, from, y) {
  if (y < 0 || y >= rows.length * STEP) return null;
  const slot = Math.round(y / STEP);
  const to = slot > from ? slot - 1 : slot;
  if (to === from) return null;
  return { id: rows[to].id, index: rows[to].index, after: to > from };
}
