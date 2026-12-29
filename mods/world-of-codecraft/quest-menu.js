import { terminalUnit } from "./terminal-units.js";
import { visibleQuests } from "./quest-nav.js";
import { changeHeroRow } from "./hero-menu.js";
import { div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { agents, checking, closeOverlay, openOverlay, keys, focused, machines, panes, props, run, setShared, shared, spaces } from "herdr";
import { P, mark, pic, txt } from "./ui.js";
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
      hero = terminalUnit(p);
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

export function openBoardMenu(at, target) {
  const district = target.districtId != null;
  const hasTerminal = !district && panes().some(p => p.tab === target.tabId && p.terminal);
  openOverlay({ mod: "world-of-codecraft", kind: "popup", frame: "none", at,
    width: 208, height: 36 * (hasTerminal ? 3 : 2),
    props: { role: "questMenu", ...target, hasTerminal } });
}

function actionRow(id, icon, label, action, danger = false, shortcut = "") {
  return h_flex().id(id).h(36).px(10).gap(8).items_center()
    .bg(P.enamel).border_1().border_color(P.goldLo).rounded(3).cursor_pointer()
    .hover(s => s.bg(danger ? "#551b21" : P.enamelHi))
    .child(div().w(16).child(typeof icon === "string" ? pic(icon, 13, 11) : icon))
    .child(txt(t(label), 15, danger ? "#ffaaaa" : P.cream, 700).flex_1())
    .when(Boolean(shortcut), el => el.child(txt(shortcut, 14, P.muted)))
    .on_click(action);
}

// Only background creation appends. The popup disappears before Herdr publishes
// the new tab, so the persistent header completes the selection by ID.
const NEW_QUEST = "wocc.newQuest";
const activeTab = list => list.find(s => s.active)?.tabs.find(t => t.active)?.id ?? null;

export function newQuest(spaceId) {
  const list = spaces();
  const space = list.find(s => spaceId == null ? s.active : s.id === spaceId);
  if (!space) {
    if (spaceId == null && !list.length) run("tab.new", {});
    return;
  }
  const active = space.tabs.find(tab => tab.active);
  const terminals = active ? panes().filter(p => p.tab === active.id && p.terminal) : [];
  const folder = terminals.find(p => p.focused)?.cwd || terminals.find(p => p.cwd)?.cwd;
  const now = Date.now();
  const origin = activeTab(list);
  const prev = shared(NEW_QUEST);
  const batch = prev?.space === space.id && prev.origin === origin && prev.expires > now;
  setShared(NEW_QUEST, {
    space: space.id, origin, expires: now + 5000,
    before: batch ? prev.before : space.tabs.map(t => t.id),
    count: batch ? prev.count + 1 : 1,
  });
  const args = { space: space.id, focus: false };
  if (folder) args.folder = folder;
  run("tab.new", args);
}

export function syncNewQuest(list) {
  const request = shared(NEW_QUEST);
  if (!request) return;
  const target = list.find(s => s.id === request.space);
  if (!target || activeTab(list) !== request.origin || Date.now() >= request.expires) {
    setShared(NEW_QUEST, null);
    return;
  }
  const known = new Set(request.before);
  const added = target.tabs.filter(t => !known.has(t.id));
  if (added.length < request.count) return;
  setShared(NEW_QUEST, null);
  // Don't guess if other tabs appeared concurrently or the last tab was moved.
  const last = target.tabs[target.tabs.length - 1];
  if (added.length === request.count && last === added[added.length - 1] && !last.named && !last.settled) {
    run("tab.select", { id: last.id });
  }
}

export class QuestMenu {
  render() {
    const { tabId, overlay, paneId, districtId, hasTerminal } = props() ?? {};
    if (paneId) return changeHeroRow(tabId, overlay, paneId);
    if (districtId != null) {
      const shortcut = keys().find(k => k.section === "global" && k.action === "space.rename")?.keys;
      const quill = svg("mods/world-of-codecraft/art/ic-quill.svg").size(16).text_color(P.goldHi);
      return v_flex()
        .child(actionRow("district-new", "ic-plus", "newQuestAction", () => {
          closeOverlay(overlay);
          newQuest(districtId);
        }))
        .child(actionRow("district-rename", quill, "rename", () => {
          closeOverlay(overlay);
          if (!spaces().some(s => s.id === districtId)) return;
          openOverlay({ mod: "world-of-codecraft", kind: "dialog", frame: "none",
            width: 420, height: 228, props: { role: "renameDistrict", districtId } });
        }, false, shortcut === "shift-f2" ? "⇧ F2" : shortcut));
    }
    const menu = v_flex().child(this.markRow());
    if (hasTerminal) menu.child(changeHeroRow(tabId, overlay));
    return menu.child(actionRow("quest-close", "ic-close", "close", () => {
      closeOverlay(overlay);
      // Let Herdr handle confirmation and focus. Never fall back to the current tab.
      if (tabId && spaces().some(s => s.tabs.some(tab => tab.id === tabId))) {
        run("tab.close", { id: tabId });
      }
    }, true));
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
