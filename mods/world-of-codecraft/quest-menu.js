import { visibleQuests } from "./quest-nav.js";
import { changeHeroRow } from "./hero-menu.js";
import { div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { agents, checking, closeOverlay, focused, machines, panes, props, run, setShared, shared, spaces } from "herdr";
import { P, mark, txt } from "./ui.js";
import { t } from "./i18n.js";
import { canMarkUnread, completion, reconcile, unread } from "./quests.js";

const KEY = "wocc.questMarks";
export const questMarks = () => shared(KEY) ?? {};

export function markRead(tab, machine) {
  const marks = { ...questMarks() };
  const read = completion(tab, agents());
  if (read) marks[tab.id] = { machine, read };
  else delete marks[tab.id];
  setShared(KEY, marks);
}

// The board, header and both villages count tabs, not individual panes.
// Manual reminders stay on a stable representative even when focus moves.
export function reminders(list, heroes, marks = questMarks()) {
  const result = [];
  let terminals;
  for (const space of list) for (const tab of visibleQuests(space)) {
    if (!unread(tab, heroes, marks)) continue;
    const members = heroes.filter(a => a.tab === tab.id);
    let hero = members.filter(a => a.status === "done")
      .sort((a, b) => (b.seq ?? 0) - (a.seq ?? 0) || (b.since ?? 0) - (a.since ?? 0))[0] ?? members[0];
    if (!hero) {
      terminals ??= panes();
      const p = terminals.find(p => p.tab === tab.id && p.terminal);
      if (p) hero = { address:p.terminal, pane:p.pane, program:p.program, guard:true, tab:tab.id, status:"garde" };
    }
    result.push({ tab, hero, machine:space.machine });
  }
  return result;
}

export function openReminder({tab, hero, machine}) {
  const live = spaces().flatMap(s => s.tabs).find(t => t.id === tab.id);
  if (!live) return;
  if (hero) {
    const exists = hero.guard
      ? panes().some(p => p.tab === tab.id && p.terminal === hero.address)
      : agents().some(a => a.tab === tab.id && a.address === hero.address);
    if (!exists) return;
  }
  if (unread(live, agents(), questMarks())) markRead(live, machine);
  if (!hero) return run("tab.select", { id:tab.id });
  return hero.guard ? run("pane.focus", { pane:hero.pane }) : run("agent.focus", { terminal:hero.address });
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
    const { tabId, overlay, paneId } = props() ?? {};
    if (paneId) return changeHeroRow(tabId, overlay, paneId);
    const row = this.markRow();
    if (!panes().some(p => p.tab === tabId && p.terminal)) return row;
    return v_flex().child(row).child(changeHeroRow(tabId, overlay));
  }

  markRow() {
    const { tabId, overlay } = props() ?? {};
    const sp = spaces().find(s => s.tabs.some(tab => tab.id === tabId));
    const tab = sp?.tabs.find(tab => tab.id === tabId);
    const heroes = agents();
    const pending = tab && unread(tab, heroes, questMarks());
    const disabled = !tab || (!pending && !canMarkUnread(tab, heroes));
    const row = h_flex().id("quest-mark").h(36).px(10).gap(8).items_center()
      .bg(P.enamel).border_1().border_color(P.goldLo).rounded(3);
    if (disabled) {
      return row.child(div().w(16).child(txt("?", 16, P.dim)))
        .child(txt(t("markUnread"), 15, P.dim, 700));
    }
    return row.cursor_pointer().hover(s => s.bg(P.enamelHi))
      .child(div().w(16).child(pending ? txt("✓", 16, P.goldHi) : mark("done")))
      .child(txt(t(pending ? "markRead" : "markUnread"), 15, P.cream, 700))
      .on_click(() => {
        const live = spaces().find(s => s.id === sp.id)?.tabs.find(t => t.id === tabId);
        const current = agents();
        if (live && pending) markRead(live, sp.machine);
        else if (live && canMarkUnread(live, current) && !unread(live, current, questMarks())) {
          setShared(KEY, { ...questMarks(), [tabId]: { machine: sp.machine, manual: true } });
        }
        closeOverlay(overlay);
      });
  }
}
