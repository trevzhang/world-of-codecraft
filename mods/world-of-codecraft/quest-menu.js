import { div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { agents, checking, closeOverlay, focused, machines, props, setShared, shared, spaces } from "herdr";
import { P, mark, txt } from "./ui.js";
import { t } from "./i18n.js";
import { completion, reconcile, unread } from "./quests.js";

const KEY = "wocc.questMarks";
export const questMarks = () => shared(KEY) ?? {};

export function markRead(tab, machine) {
  const marks = { ...questMarks() };
  const read = completion(tab, agents());
  if (read) marks[tab.id] = { machine, read };
  else delete marks[tab.id];
  setShared(KEY, marks);
}

// Observe actual navigation (including shortcuts and Prev/Next) in the header,
// which stays mounted even when the district list is hidden.
export function syncMarks(header, list, heroes) {
  const active = focused()?.tab;
  const marks = questMarks();
  if (Object.keys(marks).length && !checking()) {
    const ready = new Set(machines().filter(m => m.layout === "ready").map(m => m.name));
    const next = reconcile(marks, list, heroes, ready, active, header.lastTab);
    if (next !== marks) setShared(KEY, next);
  }
  if (active) header.lastTab = active;
}

export class QuestMenu {
  render() {
    const { tabId, overlay } = props() ?? {};
    const sp = spaces().find(s => s.tabs.some(tab => tab.id === tabId));
    const tab = sp?.tabs.find(tab => tab.id === tabId);
    const pending = tab && unread(tab, agents(), questMarks());
    return h_flex().id("quest-mark").h(36).px(10).gap(8).items_center()
      .bg(P.enamel).border_1().border_color(P.goldLo).rounded(3).cursor_pointer()
      .hover(s => s.bg(P.enamelHi))
      .child(div().w(16).child(pending ? txt("✓", 16, P.goldHi) : mark("done")))
      .child(txt(t(pending ? "markRead" : "markUnread"), 15, P.cream, 700))
      .on_click(() => {
        const live = spaces().find(s => s.id === sp?.id)?.tabs.find(t => t.id === tabId);
        if (live) {
          if (pending) markRead(live, sp.machine);
          else setShared(KEY, { ...questMarks(), [tabId]: { machine: sp.machine, manual: true } });
        }
        closeOverlay(overlay);
      });
  }
}
