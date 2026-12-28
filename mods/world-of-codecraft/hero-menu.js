import { div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { closeOverlay, openOverlay, panes } from "herdr";
import { P, txt } from "./ui.js";
import { t } from "./i18n.js";

// Only handle right presses. Left presses still belong to the row, pane or map.
export function heroMenu(element, paneId) {
  if (!paneId) return element;
  return element.on_mouse_down("right", (event, cx) => {
    cx.stop_propagation();
    const pane = panes().find(p => p.pane === paneId && p.terminal);
    if (!pane) return;
    openOverlay({ mod: "world-of-codecraft", kind: "popup", frame: "none",
      at: event.position, width: 184, height: 36,
      props: { role: "questMenu", tabId: pane.tab, paneId } });
  });
}

export function changeHeroRow(tabId, overlay, paneId) {
  return h_flex().id("change-hero").h(36).px(10).gap(8).items_center()
    .bg(P.enamel).border_1().border_color(P.goldLo).rounded(3).cursor_pointer().hover(s => s.bg(P.enamelHi))
    .child(div().w(16).child(txt("♛", 16, P.goldHi))).child(txt(t("changeHero"), 15, P.cream))
    .on_click(() => {
      closeOverlay(overlay);
      if (!panes().some(p => p.tab === tabId && p.terminal && (!paneId || p.pane === paneId))) return;
      openOverlay({ mod: "world-of-codecraft", kind: "dialog", frame: "none", width: 690, height: 456,
        props: { role: "heroPicker", tabId, paneId } });
    });
}
