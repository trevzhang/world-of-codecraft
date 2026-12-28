import { h_flex, v_flex } from "gpui-base";
import { closeOverlay, panes, props, shared } from "herdr";
import { chooseHero, KEY } from "./identities.js";
import { roster } from "./roster.js";
import { P, profilePortrait, txt } from "./ui.js";
import { t } from "./i18n.js";

export class HeroPicker {
  render() {
    const { tabId, overlay, paneId } = props() ?? {};
    const targets = panes().filter(p => p.tab === tabId && p.terminal && (!paneId || p.pane === paneId));
    const target = targets.find(p => p.pane === this.pane)
      ?? targets.find(p => p.focused) ?? targets[0];
    const assignments = shared(KEY) ?? {};
    const selected = assignments[target?.pane]?.id;
    const used = new Set(Object.values(assignments).map(v => v.id));
    const root = v_flex().size_full().bg(P.enamel).border_1().border_color(P.goldLo).p(10).gap(6);
    if (!target) return root.child(txt(t("noUnit")));
    const header = h_flex().h(28).gap(8).items_center()
      .child(txt(t("changeHero"), 17, P.goldHi).flex_none())
      .child(txt(target.title || target.terminal, 14, P.muted).flex_1().truncate());
    if (targets.length > 1) {
      const i = targets.indexOf(target);
      const step = (delta, label) => txt(label, 18).px(5).id("cycle-" + delta).cursor_pointer()
        .on_click((_e, cx) => { this.pane = targets[(i + delta + targets.length) % targets.length].pane; cx.notify(); });
      header.child(step(-1, "‹")).child(txt(`${i+1} / ${targets.length}`)).child(step(1, "›"));
    }
    root.child(header.child(txt("×", 20).id("exit-picker").cursor_pointer().on_click(() => closeOverlay(overlay))));
    for (let i = 0; i < roster.length; i += 3) {
      const row = h_flex().h(44).gap(5);
      for (const hero of roster.slice(i, i + 3)) {
        const active = hero.id === selected;
        row.child(h_flex().id("pick-" + hero.id).flex_1().min_w(0).gap(6).px(4).items_center()
          .rounded(3).bg(active ? P.enamelHi : P.night).border_1().border_color(active ? P.goldHi : P.goldLo)
          .cursor_pointer().hover(s => s.bg(P.enamelHi)).tooltip(hero.tip)
          .child(profilePortrait(hero, 34))
          .child(v_flex().flex_1().min_w(0)
            .child(txt(hero.name, 15, active ? P.goldHi : P.cream).truncate())
            .child(txt(hero.zh, 12, P.muted).truncate()))
          .child(txt(active ? "✓" : used.has(hero.id) ? "•" : "", 15, P.goldHi))
          .on_click(() => { chooseHero(tabId, target.pane, hero.id); closeOverlay(overlay); }));
      }
      root.child(row);
    }
    return root;
  }
}
