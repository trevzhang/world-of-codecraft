import { heroMenu } from "./hero-menu.js";
// The command panel (left part of the bottom strip), drawn for place.js: a carved oak frame,
// "Map of Valbrume" (the minimap from place.js, in a small iron frame), the « Animations »
// toggle, and "Selected unit": the focused hero full-length in a gold portrait frame, name, class,
// state gem, quest, and the Prev / Next buttons. The isometric world itself stays in place.js.

import { div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { navigateQuest } from "./quest-nav.js";
import { CLASSES, RACE_FR, QUEST, heroDesc } from "./kit.js";
import { gradient } from "./kit.js";
import { t } from "./i18n.js";
import { P, frame, frameT, bar, txt, title, button, gem, mark, portraitCard, well } from "./ui.js";

const TONE = { blocked: P.blocked, done: P.done, working: P.working, idle: P.idle, garde: P.guard };
export const MINI_INSET = 38; // the minimap is PANEL - 38 wide (frame 14 x 2 + iron frame 5 x 2)

function heading(text) {
  return div().relative().flex_none().h(30).children(bar("bandeau"))
    .child(div().absolute().left(24).right(24).top(0).bottom(0).flex().items_center().child(title(text, 16, P.goldHi)));
}

function card(sel, compact = false) {
  const actions = h_flex().gap(6).pt(4)
    .child(button("precedent", txt(`« ${t("prev")}`, 15, P.cream, 800), () => navigateQuest(-1), { tip: t("prevTip") }).px(6))
    .child(button("suivant", txt(`${t("next")} »`, 15, P.cream, 800), () => navigateQuest(1), { tip: t("nextTip") }).px(6));
  if (!sel) {
    return v_flex().flex_1().items_center().justify_center().gap(4)
      .child(txt(t("noUnit"), 16, P.muted, 700))
      .when(!compact, (el) => el.child(txt(t("clickHero"), 14, P.dim, 700)))
      .child(actions);
  }
  const { a, h } = sel;
  const st = a.status;
  const word = QUEST[st]?.mot ?? t("onGuard");
  const quest = a.tab_name && well(div().px(5).py(1).rounded(2), {}).child(txt(t("questTab", a.tab_name), 14, P.parch, 700).truncate());
  const details = v_flex().flex_1().min_w(0).gap(3)
    .when(!h.profile, el => el.child(title(h.name, 19, P.goldHi).truncate()))
    .child(txt(heroDesc(h), compact ? 14 : 15, P.cream, 700).truncate().tooltip(h.tip ?? heroDesc(h)))
    .child(txt(h.prog, 14, P.muted, 700).truncate())
    .child(h_flex().gap(4).items_center().child(mark(st) ?? gem(st, true)).child(txt(word, compact ? 13 : 15, TONE[st] ?? P.idle, 800).truncate().tooltip(word)));
  if (!compact && !h.profile) details.when(Boolean(quest), (el) => el.child(quest)).child(actions);
  const row = h_flex().min_h(0).gap(8).px(2).pt(h.profile ? 0 : 8).items_start()
    .child(portraitCard(h, compact)).child(details);
  // Keep both buttons and the quest readable even in a 200px sidebar.
  if (compact || h.profile) {
    return v_flex().gap(5)
      .when(Boolean(h.profile), el => el.child(txt(h.name, 17, P.goldHi, 800).truncate().tooltip(h.tip)))
      .child(row)
      .when(Boolean(quest), (el) => el.child(quest))
      .child(actions.justify_center());
  }
  return row.flex_1();
}

/** The whole panel, `width` wide; `minimap` is place.js's minimap element. */
/** The « Animations » toggle: on = animated heroes, walks, activity scenes and enemies; off = still images. */
function toggle(anim) {
  return button("animations", [gem(anim.on ? "working" : "idle", true), txt(t("animations"), 15, P.cream, 800), txt(anim.on ? t("yes") : t("no"), 15, anim.on ? P.working : P.muted, 800)],
    anim.toggle, { tip: anim.on ? t("animOnTip") : t("animOffTip") }).w_full();
}

export function commandPanel(width, minimap, sel, anim = null) {
  const T = frameT("cadre");
  return div().id("commande").relative().flex_none().w(width).h_full().bg(P.leather)
      .child(gradient("#2b1e16", "#100b0a", 165))
    .child(v_flex().absolute().left(T).right(T).top(T).bottom(T).gap(6)
      .child(heading(t("map")))
      .child(div().relative().flex_none().self_start().p(5).bg("#0c0a0e").child(minimap).children(frame("fin")))
      .when(Boolean(anim), (el) => el.child(toggle(anim)))
      .child(selectedPanel(sel)))
    .children(frame("cadre"));
}

// ------------------------------------------------------------------ the panel as its own block

import { image } from "gpui-kit";
import { agents, focused, shared, setShared, props } from "herdr";
import { heroOf, guards, C as KC } from "./kit.js";
import { DEMO_SELECTED } from "./demo.js";
import { WORLD } from "./monde-data.js";

const MONDE = "mods/world-of-codecraft/art/monde";
const DOT = { blocked: KC.quest, done: KC.gold, working: "#7dff6a", idle: "#cfc8da", garde: "#9aa4b1" };

/** The selected unit, as place.js picks it: the focused agent, else the focused shell. */
export function selectedUnit() {
  if (props()?.demo) return { a: DEMO_SELECTED, h: heroOf(DEMO_SELECTED.address, DEMO_SELECTED.program) };
  const want = focused()?.terminal;
  if (!want) return null;
  const a = agents().find((x) => x.address === want)
    ?? guards(want).find((x) => x.address === want);
  return a ? { a, h: heroOf(a.address, a.program, a.pane) } : null;
}

function selectedPanel(sel, compact = false) {
  const panel = v_flex().id("selected-unit").gap(6)
    .when(compact, el => el.flex_none().h(224))
    .when(!compact, el => el.flex_1().min_h(0))
    .child(heading(t("selected")))
    .child(card(sel, compact));
  return heroMenu(panel, sel?.a.pane);
}

export function focusPanel() {
  return selectedPanel(selectedUnit(), true);
}

/** Role "commande" (immersive layout): the command panel beside the terminal, under the board. The village
 *  is another block, so the minimap reads its camera and units from the store (wocc.view, written by
 *  place.js) and a click asks it to move there (wocc.goto). */
export class Commande {
  init() { this.w = 262; }

  minimap() {
    const v = shared("wocc.view") ?? { cam: 0, vw: 1200, dots: [] };
    const mw = this.w - MINI_INSET, k = mw / WORLD.w, mh = Math.round(WORLD.h * k);
    return div().id("minicarte").relative().w(mw).h(mh).flex_none().cursor_pointer()
      .tooltip(t("mapTip"))
      .on_mouse_down("left", (e, cx) => {
        const lx = e.local_position?.x;
        if (typeof lx === "number") setShared("wocc.goto", { x: (lx / mw) * WORLD.w, at: Date.now() });
        cx.stop_propagation();
      })
      .child(image(`${MONDE}/minicarte.png`).absolute().left(0).top(0).w(mw).h(mh))
      .children((v.dots ?? []).map(([x, y, st]) => div().absolute().left(x * k - 2).top(Math.min(WORLD.h, Math.max(0, y)) * k - 3).size(4)
        .bg(DOT[st] ?? "#ffffff").border_1().border_color("#000000")))
      .child(div().absolute().left((v.cam / WORLD.w) * mw).top(0).w((v.vw / WORLD.w) * mw).h(mh).border_1().border_color("#ffffff"));
  }

  render() {
    const on = shared("wocc.anim") !== false;
    return div().id("commande-bloc").size_full()
      .on_size_change((s, cx) => { if (Math.abs(s.width - this.w) > 2) { this.w = s.width; cx.notify(); } })
      .child(commandPanel(this.w, this.minimap(), selectedUnit(), { on, toggle: () => setShared("wocc.anim", !on) }));
  }
}
