import { ScrollHandle } from "gpui-base";
import { div } from "gpui-kit";
import { run, settings, spaces } from "herdr";
import { insertion, STEP } from "./quests.js";
import { markRead, openBoardMenu, questMarks } from "./quest-menu.js";
import { P } from "./ui.js";
import { visibleQuests } from "./quest-nav.js";

export class QuestDrag {
  constructor() {
    this.scroll = ScrollHandle.new();
  }

  row(line, sp, tab, rows) {
    const d = this.drag;
    if (d?.moving && d.id === tab.id) line = line.opacity(0.5);
    if (d?.target?.id === tab.id) {
      const rule = div().absolute().left(0).right(0).h(2).bg(P.goldHi);
      line = line.child(d.target.after ? rule.bottom(0) : rule.top(0));
    }
    return line.on_mouse_down("right", (e, cx) => {
      cx.stop_propagation();
      this.cancel(cx);
      openBoardMenu(e.position, { tabId: tab.id });
    }).on_mouse_down("left", (e, cx) => {
      cx.stop_propagation();
      this.cancel(cx);
      this.clickId = tab.id;
      const from = rows.findIndex(r => r.id === tab.id);
      const zoom = settings().zoom || 1;
      this.drag = { id: tab.id, space: sp.id, from, rows, zoom, start: e.position,
        x: e.bounds.x, width: e.bounds.width,
        top: e.bounds.y / zoom + this.scroll.offset().y - from * STEP };
    }).on_click((_e, cx) => {
      // Native row hit-testing handles clipping and releases outside the row.
      if (this.clickId !== tab.id) return;
      this.cancel(cx);
      const live = spaces().find(s => s.id === sp.id);
      const current = live && visibleQuests(live).find(t => t.id === tab.id);
      if (!current) return;
      // Reselecting the open tab produces no focus transition for syncMarks.
      if (live.active && current.active && questMarks()[current.id]?.manual) markRead(current, live.machine);
      run("tab.select", { id: current.id });
    });
  }

  cancel(cx) {
    this.clickId = null;
    this.timer?.cancel();
    this.timer = null;
    const redraw = this.drag?.moving;
    this.drag = null;
    if (redraw) cx.notify();
  }

  update(cx) {
    const d = this.drag;
    const offset = this.scroll.offset().y;
    const y = d.point.y / d.zoom + offset - d.top;
    const hit = d.inside && insertion(d.rows, d.from, y);
    if (hit?.id !== d.target?.id) {
      d.target = hit;
      cx.notify();
    }
    const height = this.scroll.viewport_size().height;
    const dir = d.localY < 18 ? -1 : d.localY > height - 18 ? 1 : 0;
    if (!dir || !d.inside || y < 0 || y >= d.rows.length * STEP || this.timer) return;
    const goal = dir < 0 ? offset - STEP : offset + height + STEP - 1;
    d.anchor = Math.max(0, Math.min(this.scroll.content_size().height - 1, goal));
    if (d.anchor >= offset && d.anchor < offset + height) return;
    // The scroll area contains whole districts. A direct, invisible child
    // reveals just one more row, including inside a very long district.
    this.scroll.scroll_to_item(0);
    cx.notify();
    this.timer = cx.timer.after(95, next => {
      this.timer = null;
      if (this.drag === d && this.scroll.offset().y !== offset) this.update(next);
    });
  }

  pointer(e, cx, release) {
    const d = this.drag;
    if (!d) return;
    if (!release && e.pressed_button !== "left") return this.cancel(cx);
    const p = e.position;
    if (!d.moving) {
      if (Math.hypot(p.x - d.start.x, p.y - d.start.y) < 5 * d.zoom) {
        // The passive window release may precede the native row click.
        if (release) this.drag = null;
        return;
      }
      this.clickId = null;
      d.moving = true;
      cx.notify();
    }
    if (!e.local_position) return this.cancel(cx);
    d.localY = e.local_position.y / d.zoom;
    d.inside = p.x >= d.x && p.x < d.x + d.width && d.localY >= 0 &&
      d.localY < this.scroll.viewport_size().height;
    d.point = p;
    if (!release) return this.update(cx);
    this.cancel(cx);
    if (!d.inside) return;
    const sp = spaces().find(s => s.id === d.space);
    if (!sp) return;
    const rows = visibleQuests(sp);
    if (rows.length !== d.rows.length || rows.some((r, i) => r.id !== d.rows[i].id)) return;
    const y = p.y / d.zoom + this.scroll.offset().y - d.top;
    const target = insertion(rows, d.from, y);
    if (target) run("tab.move", { id: d.id, index: target.index });
  }

  bind(list, content) {
    // Observe window drags on a stationary wrapper, not the scrolling content.
    const scroll = list.relative().track_scroll(this.scroll)
      .child(div().absolute().left(0).top(this.drag?.anchor ?? 0).size(1))
      .children(content);
    return div().id("quest-viewport").flex().flex_col().flex_1().min_h(0).child(scroll)
      .on_window_mouse_move((e, cx) => this.pointer(e, cx, false))
      .on_window_mouse_up("left", (e, cx) => this.pointer(e, cx, true));
  }
}
