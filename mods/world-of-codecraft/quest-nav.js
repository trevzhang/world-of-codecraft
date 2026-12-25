import { run, spaces } from "herdr";

// The board, drag targets and navigation must agree on which rows exist.
export const visibleQuests = space => space.tabs.filter(tab => !tab.settled || tab.active);

export function navigateQuest(step) {
  const districts = spaces();
  const current = districts.find(space => space.active)?.tabs.find(tab => tab.active);
  if (!current) return;
  const rows = districts.flatMap(visibleQuests);
  const index = rows.findIndex(tab => tab.id === current.id);
  if (index < 0 || rows.length < 2) return;

  // Selecting the district first would read its previously active quest.
  const target = rows[(index + step + rows.length) % rows.length];
  run("tab.select", { id: target.id });
}
