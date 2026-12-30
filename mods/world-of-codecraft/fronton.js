// The pediment (top bar, window drag): a carved oak beam with iron straps and a gold bead.
// Left, the crest and title in a gold cartouche. Then ornate plaques, strategy-game
// style: Gold = Claude account A, Wood = account B (left this week, the 5-hour window under
// it), Heroes = agents at work / in the village, Fair = the next weekly reset.
// Gold, Wood and Fair are an optional cduo integration: they only appear when the quota
// files exist (see readQuotas in kit.js); without them the header shows Heroes only. In the middle,
// the district's banner and a parchment scroll with the district and quest. On the right,
// the waiting-heroes button (click: go to the next one), then the hour plaque.

import { node, syncTools, toolButtons } from "./tools.js";
import { navigateQuest } from "./quest-nav.js";
import { syncHeroes } from "./identities.js";
import { syncNewQuest, syncMarks, reminders, openReminder } from "./quest-menu.js";
import { div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { spaces, agents, run, props, layout, nextCommand, settings, window as appWindow } from "herdr";
import { VILLAGE, district, clip, heroOf, heroTitle, hourName, hhmm, isNight, readQuotas, left } from "./kit.js";
import { P, DECO, TEXTE, bar, pic, txt, button, mark, banner } from "./ui.js";
import { DEMO_SPACES } from "./demo.js";
import { t, detectLang } from "./i18n.js";

// Immersive mode lives in the one layout: the big village (place-immersion) and the command panel
// (commande) are shown, the bottom village (place) hidden, and the terminal (arene) shrinks to 400 px.
// These are layout clicks, so the mode survives restarts.
function currentMode() {
  const root = layout();
  const upper = node(root, "place-immersion");
  if (upper && !upper.hidden) return "immersion";
  return upper && node(root, "place")?.hidden ? "focus" : "workshop";
}

export function focusMode() {
  return currentMode() === "focus";
}

// Apply the whole layout so the next switch also repairs a saved double village.
function setMode(mode) {
  const immersive = mode === "immersion";
  run(mode === "workshop" ? "layout.show" : "layout.hide", { id: "place" });
  run(immersive ? "layout.show" : "layout.hide", { id: "place-immersion" });
  run(immersive ? "layout.show" : "layout.hide", { id: "commande" });
  run("layout.resize", immersive ? { id: "arene", px: 400 } : { id: "arene", weight: 1 });
}

function toggleMode(target) {
  setMode(currentMode() === target ? "workshop" : target);
}

const CONTROL_WIDTH = 32;
const CONTROL_GAP = 2;
const CONTROL_ROW = 3 * CONTROL_WIDTH + 2 * CONTROL_GAP;

function windowControls(maximized) {
  const control = (action, icon, tip) => {
    const glyph = svg(`mods/world-of-codecraft/art/window-${icon}.svg`).size(16).text_color(P.goldHi);
    const content = action === "close"
      ? div().id("window-danger").w(24).h(20).flex().items_center().justify_center()
          .hover(s => s.bg("#8b2020")).child(glyph)
      : glyph;
    return button("window-" + action, content, () => run("window." + action),
      { w: CONTROL_WIDTH, h: 28, tip: t(tip) }).px(4);
  };
  return h_flex().absolute().right(10).top(8).gap(CONTROL_GAP)
    .child(control("minimize", "minimize", "winMin"))
    .child(control("maximize", maximized ? "restore" : "maximize", maximized ? "winRestore" : "winMax"))
    .child(control("close", "close", "winClose"));
}

const CLOCK_WIDTH = 184; // plaque-l in tools/ui.py, rendered at 2x
const PW = 136; // plaque width

export default class Fronton {
  init(_p, cx) {
    detectLang(cx); // the system language, shared with every copy of the mod
    this.now = new Date();
    this.q = [];
    const tick = (cx) => {
      this.now = new Date();
      cx.spawn(async (cx) => { this.q = await readQuotas(); cx.notify(); });
    };
    tick(cx);
    cx.timer.every(60_000, tick);
    cx.spawn(async (cx) => {
      for (;;) {
        const command = await nextCommand();
        if (command === "mode") toggleMode("immersion");
        else if (command === "focus") toggleMode("focus");
        else if (command === "prevQuest") navigateQuest(-1);
        else if (command === "nextQuest") navigateQuest(1);
        else continue;
        cx.notify();
      }
    });
  }

  /** An ornate plaque: icon in its gold socket, the value, a caption. */
  plaque(id, icon, main, sub, tip, warn) {
    return div().id(id).relative().flex_none().w(PW).h(40).tooltip(tip)
      .child(pic("plaque", PW, 40).absolute().left(0).top(0))
      .child(div().absolute().left(4).top(4).w(32).h(32).flex().items_center().justify_center().child(icon))
      .child(v_flex().absolute().left(42).top(4).bottom(4).right(8).justify_center().gap(0)
        .child(txt(main, 18, warn ? P.blocked : P.cream, 800).line_height(1.05))
        .when(Boolean(sub), (el) => el.child(txt(sub, 13, P.muted, 700).line_height(1.05).truncate())));
  }

  quota(acc, label, icon) {
    const q = this.q.find((x) => x.acc === acc) ?? { missing: true };
    if (q.missing || !q.week) return null; // no quota file: no plaque at all
    const rem = Math.max(0, 100 - q.week.used);
    const five = q.five ? t("five", 100 - q.five.used) : t("account", acc);
    const tip = t("quotaTip", label, acc, rem, left(q.week.resets) || "?", q.five ? 100 - q.five.used : null, q.five?.resets ? left(q.five.resets) : "", q.stale);
    return this.plaque(`res-${acc}`, icon, `${t("pct", rem)}${q.stale ? " ?" : ""}`, five, tip, rem <= 20);
  }

  mode(compact) {
    const mode = currentMode();
    const on = mode === "immersion";
    const label = t(mode === "focus" ? "showVillage" : "focusMode");
    return h_flex().flex_none().gap(2).items_center()
      .child(button("mode", compact ? pic("ic-zoom",13,11) : txt(on ? t("workshop") : t("immersion"), 16, P.cream, 800),
        () => toggleMode("immersion"),
        { h: 28, tip: on ? t("workshopTip") : t("immersionTip") }))
      .child(button("toggle-village", compact ? pic("ic-heros",22,18) : txt(label, 16, P.cream, 800),
        () => toggleMode("focus"),
        { h: 28, tip: `${label} (ctrl-shift-j)` }));
  }

  render(_cx) {
    const list = props()?.demo ? DEMO_SPACES : spaces();
    const sp = list.find((s) => s.active);
    const tab = sp?.tabs.find((t) => t.active);
    const d = sp ? district(sp) : null;
    const all = agents();
    if (!props()?.demo) { syncHeroes(list); syncMarks(this, list, all); syncNewQuest(list); }
    const blocked = all.filter((a) => a.status === "blocked");
    const pending = props()?.demo ? [] : reminders(list, all);
    const busy = all.filter((a) => a.status === "working").length;
    const win = appWindow();
    const mac = (win?.platform ?? "macos") === "macos" && !win?.fullscreen;
    const root = layout();
    // Keep the controls outside the clipped content, even at minimum window width.
    const inset = mac ? 84 : 10;
    const right = 10 + (win?.buttons ? CONTROL_ROW + 8 : 0);
    const width = (this.width ?? 1600) - inset - right;
    if (!props()?.demo) syncTools(this, sp, root);
    const night = isNight(this.now);
    const showQuotas = width >= 1680;
    const resets = this.q.map((q) => q.week?.resets).filter(Boolean);
    const fair = resets.length ? left(Math.min(...resets)) : "";
    const gold = this.quota("A", t("gold"), pic("ic-or", 32, 24));
    const wood = this.quota("B", t("wood"), pic("ic-bois", 36, 28));

    const isB = blocked.length > 0;
    const count = isB ? blocked.length : pending.length;
    let alert = null;
    if (count) {
      const target = isB ? blocked[0] : pending[0].hero;
      const h = target && heroOf(target.address, target.program, target.pane);
      const label = isB
        ? (count > 1 ? t("waitingMany", count, true) : t("waitingOne", h.name, true))
        : t("unreadCount", count);
      alert = button("alerte", [
        mark(isB ? "blocked" : "done"),
        txt(width < 1240 ? String(count) : label, 16, isB ? P.goldHi : P.cream, 800),
      ], () => isB ? run("agent.focus", { terminal: target.address }) : openReminder(pending[0]), {
        face: isB ? "or" : "", h: 28,
        tip: isB ? t("waitingTip", heroTitle(h), true) : (h?.tip ?? pending[0].tab.name),
      });
    }

    // the district's banner and the parchment scroll (flat vellum behind the text)
    const scroll = d && h_flex().id("rouleau").tooltip(`${d.titre}${tab ? `\n${t("questTab", tab.name)}` : ""}`).flex_shrink(1).min_w(0).max_w(620).h(44).gap(4).items_center()
      .child(div().flex_none().h(40).mt(2).child(banner(d)))
      .child(div().relative().flex_shrink(1).min_w(0).h(34).pl(16).pr(16).flex().items_center().overflow_hidden()
        .children(bar("rouleau"))
        .child(h_flex().relative().min_w(0).gap(8).items_center()
          .child(txt(tab ? d.num : `${d.num} · ${d.nom}`, 16, P.ink2, 800).flex_none())
          .when(Boolean(tab), (e) => e
            .child(txt("›", 16, P.inkSoft, 800).flex_none())
            .child(txt(clip(tab.name, 44), 16, P.wax, 800).min_w(0).truncate()))));

    const compactClock = width < 700;
    const hour = compactClock
      ? txt(hhmm(this.now), 18, P.goldHi, 800).flex_none().tooltip(t("hourTip", hourName(this.now), night))
      : div().id("heure").relative().flex_none().w(CLOCK_WIDTH).h(40)
      .tooltip(t("hourTip", hourName(this.now), night))
      .child(pic("plaque-l", CLOCK_WIDTH, 40).absolute().left(0).top(0))
      .child(div().absolute().left(10).top(10).child(pic(night ? "ic-lune" : "ic-soleil", 20, 20)))
      .child(h_flex().absolute().left(44).right(10).top(0).bottom(0).items_center().justify_between()
        .child(txt(hourName(this.now), 16, P.parch, 700))
        .child(txt(hhmm(this.now), 20, P.goldHi, 800)));

    return div().id("fronton").size_full().relative().overflow_hidden().bg(P.well)
      .on_size_change((size, cx) => {
        const width = Math.round(size.width / (settings()?.zoom || 1));
        if (width > 0 && width !== this.width) { this.width = width; cx.notify(); }
      })
      .children(bar("poutre"))
      .child(h_flex().absolute().left(inset).right(right).top(0).h(44).overflow_hidden().gap(8).items_center()
        // crest and title in their cartouche
        .when(width >= 1040, el => el.child(div().relative().flex_none().w(284).h(42)
          .child(pic("cartouche", 284, 42).absolute().left(0).top(0))
          .child(div().absolute().left(10).top(3).child(pic("blason", 30, 36)))
          .child(v_flex().absolute().left(46).top(0).bottom(0).justify_center()
            .child(div().font_family(DECO).font_weight(700).text_size(17).line_height(1.1).text_color(P.goldHi).child("World of Codecraft"))
            .child(txt(t("villageOf", VILLAGE), 13, P.muted, 700).line_height(1.1)))))
        .when(showQuotas && Boolean(gold), (el) => el.child(gold))
        .when(showQuotas && Boolean(wood), (el) => el.child(wood))
        .when(width >= 760, el => el.child(this.plaque("res-heros", pic("ic-heros", 26, 22), `${busy} / ${all.length}`, t("heroesAtWork"), t("heroesTip", busy, all.length))))
        .when(showQuotas && resets.length > 0, (el) => el.child(this.plaque("res-foire", pic("ic-sablier", 22, 28), fair || "—", t("untilFair"), t("fairTip"))))
        .child(div().flex_1().min_w(0).flex().justify_center().when(Boolean(scroll), (el) => el.child(scroll)))
        .when(Boolean(alert), (el) => el.child(alert))
        .when(Boolean(node(root,"tools")), el => el.child(toolButtons(root, width < 1350)))
        .child(this.mode(width < 640))
        .when(width >= 370, el => el.child(hour)))
      .when(Boolean(win?.buttons), el => el.child(windowControls(win.maximized)));
  }
}
