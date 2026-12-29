import { heroMenu } from "./hero-menu.js";
// The board (left column): every district (space) of the village at a glance, in a carved
// oak frame with gold corners. Each district is a small iron-framed card (gold when shown,
// red lacquer when a hero needs you) with, without clicking: its banner and name, how many
// sessions (terminals) and heroes (agents) it holds, a count per state (gems: on a quest /
// help / to turn in / resting), then each of its quests (tabs) on one line with its state and
// the portraits of its heroes. Text always sits on flat enamel or parchment, never on texture.
// Click a district: go there; a quest line: show that quest.

import { visibleQuests } from "./quest-nav.js";
import { QuestDrag } from "./quest-drag.js";
import { newQuest, openBoardMenu, questMarks } from "./quest-menu.js";
import { unread, questStatus, ROW } from "./quests.js";
import { div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { spaces, agents, run, props, settings, shared, setShared, checking } from "herdr";
import { district, clip, heroOf } from "./kit.js";
import { standbyUnits } from "./terminal-units.js";
import { gradient } from "./kit.js";
import { focusMode } from "./fronton.js";
import { focusPanel } from "./commande.js";
import { t } from "./i18n.js";
import { DEMO_SPACES, DEMO_AGENTS } from "./demo.js";
import { P, TITRE, frame, frameT, bar, pic, txt, title, button, gem, mark, banner, portrait, well } from "./ui.js";

const ORDER = ["blocked", "working", "idle"];
const COLOR = { blocked: P.blocked, done: P.done, working: P.working, idle: P.idle };
const STATE = new Proxy({}, { get: (_o, k) => ({ mot: t("board")[k], color: COLOR[k] }) });

export default class Tableau {
  init() { this.drag = new QuestDrag(); }

  heading(text, extra) {
    return div().relative().flex_none().h(30)
      .children(bar("bandeau"))
      .child(h_flex().absolute().left(24).right(24).top(0).bottom(0).gap(8).items_center()
        .child(title(text, 17, P.goldHi).flex_1())
        .when(Boolean(extra), (e) => e.child(txt(extra, 14, P.muted, 700))));
  }

  // One state counter: a gem, the number, the word, on a flat enamel well.
  chip(st, n) {
    const s = st === "unread" ? { mot: t("unread") } : STATE[st];
    const b = st === "blocked";
    return well(h_flex().flex_none().h(22).pl(3).pr(7).gap(3).items_center().rounded(2),
      { bg: b ? "#4a1418" : P.night, lit: b ? "#a0303a" : "#3e3040" })
      .child(st === "unread" ? mark("done") : gem(st, true))
      .child(txt(`${n} ${s.mot}`, 14, b ? "#ffd8cc" : P.parch, 700));
  }

  quest(sp, tab, heroes, rows, pending, standby) {
    const portraits = heroes.concat(standby.filter(p => p.tab === tab.id));
    const st = questStatus(tab.status, pending, heroes);
    const on = sp.active && tab.active;
    const sessionTitle = tab.named ? tab.name : heroes.find(a => a.title?.trim() && a.title !== a.program?.name)?.title;
    const name = sessionTitle || t("questN", tab.index);
    const fg = on ? P.ink2 : st === "blocked" ? "#ffd8cc" : P.cream;
    let line = h_flex().id(`quete-${tab.id}`).relative().flex_none().h(ROW).pl(5).pr(4).gap(6).items_center().rounded(2).cursor_pointer()
      .bg(on ? P.parch : st === "blocked" ? "#3a1216" : "#00000000").hover((s) => s.bg(on ? P.parch : "#ffffff10"))
      .when(Boolean(sessionTitle), el => el.tooltip(sessionTitle))
      .child(div().w(16).flex_none().flex().justify_center().child(mark(st) ?? (st ? gem(st, true) : div().size(5).rounded(1).bg(on ? P.inkSoft : P.faint))))
      .child(txt(clip(name, 32), 15, fg, on ? 800 : 700).flex_1().min_w(0).truncate())
      .when(tab.panes > 1, (e) => e.child(txt(`×${tab.panes}`, 14, on ? P.inkSoft : P.dim, 700).flex_none()))
      .child(h_flex().flex_none().gap(2).children(portraits.slice(0, 3).map((a) => heroMenu(portrait(heroOf(a.address, a.program, a.pane), 22).id("hero-" + a.address), a.pane))))
      .when(portraits.length > 3, (e) => e.child(txt(`+${portraits.length - 3}`, 14, on ? P.inkSoft : P.dim, 700).flex_none()));
    if (on) line = line.child(div().absolute().left(0).top(0).bottom(0).w(2).bg(P.wax));
    return this.drag.row(line, sp, tab, rows);
  }

  district(sp, all, marks, standby) {
    const d = district(sp);
    const heroes = all.filter((a) => a.space === sp.id);
    const tabs = visibleQuests(sp);
    const sessions = sp.tabs.reduce((n, t) => n + (t.panes || 0), 0);
    const counts = ORDER.map((st) => [st, heroes.filter((a) => a.status === st).length]).filter(([, n]) => n > 0);
    const pending = new Set(tabs.filter(tab => unread(tab, heroes, marks)).map(tab => tab.id));
    if (pending.size) counts.push(["unread", pending.size]);
    const blocked = heroes.some((a) => a.status === "blocked");
    const kind = blocked ? "fin-rubis" : sp.active ? "fin-or" : "fin";

    // the district's head: banner, name, sessions and heroes, the big counter
    const head = h_flex().id(`quartier-tete-${sp.id}`).h(46).pl(6).pr(4).gap(8).items_center().cursor_pointer()
      .hover((s) => s.bg("#ffffff08"))
      .tooltip(`${d.titre}${sp.machine ? ` @${sp.machine}` : ""} ${t("goThere")}`)
      .on_click(() => run("space.select", { id: sp.id }))
      .child(div().flex_none().mt(-6).child(banner(d)))
      .child(v_flex().flex_1().min_w(0).gap(0)
        .child(txt(`${d.num} · ${d.nom}`, 18, sp.active ? P.goldHi : P.cream, 800).truncate())
        .child(txt(`${t("sessions", sessions)} · ${t("heroes", heroes.length)}`, 14, P.muted, 700).truncate()))
      .child(div().relative().flex_none().size(32).tooltip(t("sessionsHere", t("sessions", sessions)))
        .child(pic("medaillon", 32, 32).absolute().left(0).top(0))
        .child(div().absolute().left(0).top(0).size(32).flex().items_center().justify_center()
          .child(div().font_family(TITRE).font_weight(700).text_size(15).text_color(P.goldHi).child(String(sessions)))));

    let header = v_flex().id(`district-menu-${sp.id}`).gap(2).child(head)
      .on_mouse_down("right", (e, cx) => {
        cx.stop_propagation();
        this.drag.cancel(cx);
        openBoardMenu(e.position, { districtId: sp.id });
      });
    if (counts.length) header = header.child(h_flex().flex_wrap().gap(4).px(2).pb(3).children(counts.map(([st, n]) => this.chip(st, n))));
    const inner = v_flex().relative().gap(2).p(6).child(header)
      .child(v_flex().gap(1).children(tabs.map((t) => this.quest(sp, t, heroes.filter((a) => a.tab === t.id), tabs, pending.has(t.id), standby))));

    let card = div().id(`quartier-${sp.id}`).relative().flex_none().mx(2).mt(6)
      .bg(sp.active ? P.enamelHi : P.enamel)
      .child(inner)
      .children(frame(kind));
    if (blocked) card = card.loop("opacity", { from: 0.86, to: 1, period: 900 });
    return card;
  }

  render(_cx) {
    const demo = Boolean(props()?.demo); // screenshots: generic districts instead of the person's
    const all = demo ? DEMO_AGENTS : agents();
    const standby = demo ? [] : standbyUnits(all);
    const list = demo ? DEMO_SPACES : spaces();
    const marks = demo ? {} : questMarks();
    const sessions = list.reduce((n, sp) => n + sp.tabs.reduce((m, t) => m + (t.panes || 0), 0), 0);
    const T = frameT("cadre");
    const add = (id, label, tip, fn) => button(id, [pic("ic-plus", 11, 11), txt(label, 15, P.cream, 800)], fn, { tip }).flex_1();
    const cards = list.map((sp) => this.district(sp, all, marks, standby));
    const actions = h_flex().mx(2).mt(10).gap(6)
      .child(add("nouvelle-quete", t("newQuest"), t("newQuestTip"), () => newQuest()))
      .child(add("nouveau-quartier", t("newDistrict"), t("newDistrictTip"), () => run("space.new", {})));
    return div().id("tableau").size_full().relative().bg(P.leather)
      .on_size_change(({width}) => {
        if (demo || checking() || !(width > 0)) return;
        const logical = width / (settings()?.zoom || 1);
        if (logical !== shared("wocc.boardWidth")) setShared("wocc.boardWidth", logical);
      })
      .child(gradient("#2b1e16", "#100b0a", 165))
      .child(v_flex().absolute().left(T).right(T).top(T).bottom(T)
        .child(this.heading(t("districts"), t("sessions", sessions)))
        .child(this.drag.bind(v_flex().id("quartiers").flex_1().min_h(0).overflow_y_scrollbar().px(2).pb(10), [...cards, actions]))
        .when(focusMode(), (el) => el.child(focusPanel())))
      .children(frame("cadre"));
  }
}
