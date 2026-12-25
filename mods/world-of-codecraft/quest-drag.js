import { ScrollHandle } from "gpui-base";
import { div } from "gpui-kit";
import { openOverlay, run, settings, spaces } from "herdr";
import { insertion, STEP } from "./quests.js";
import { markRead, questMarks } from "./quest-menu.js";
import { P } from "./ui.js";

const visible = sp => sp.tabs.filter(tab => !tab.settled || tab.active);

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
      openOverlay({ mod: "world-of-codecraft", kind: "popup", frame: "none",
        at: e.position, width: 190, height: 36, props: { role: "questMenu", tabId: tab.id } });
    }).on_mouse_down("left", (e, cx) => {
      cx.stop_propagation();
      this.cancel(cx);
      const from = rows.findIndex(r => r.id === tab.id);
      const zoom = settings().zoom || 1;
      this.drag = { id: tab.id, space: sp.id, from, rows, zoom, start: e.position,
        x: e.bounds.x, width: e.bounds.width,
        top: e.bounds.y / zoom + this.scroll.offset().y - from * STEP };
    });
  }

  cancel(cx) {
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
    if ((!release && e.pressed_button !== "left") || !e.local_position) return this.cancel(cx);
    const p = e.position;
    d.localY = e.local_position.y / d.zoom;
    d.inside = p.x >= d.x && p.x < d.x + d.width && d.localY >= 0 &&
      d.localY < this.scroll.viewport_size().height;
    if (!d.moving && Math.hypot(p.x - d.start.x, p.y - d.start.y) >= 5 * d.zoom) {
      d.moving = true;
      cx.notify();
    }
    d.point = p;
    if (!release) {
      if (d.moving) this.update(cx);
      return;
    }
    this.cancel(cx);
    if (!d.inside) return;
    const sp = spaces().find(s => s.id === d.space);
    if (!sp) return;
    const rows = visible(sp);
    if (rows.length !== d.rows.length || rows.some((r, i) => r.id !== d.rows[i].id)) return;
    const y = p.y / d.zoom + this.scroll.offset().y - d.top;
    if (!d.moving) {
      if (Math.floor(y / STEP) !== d.from) return;
      const tab = rows[d.from];
      // Reselecting the current quest produces no focus transition for syncMarks.
      if (sp.active && tab.active && questMarks()[tab.id]?.manual) markRead(tab, sp.machine);
      // Select directly. Selecting the space first acknowledges its previous quest.
      run("tab.select", { id: d.id });
      return;
    }
    const target = insertion(rows, d.from, y);
    if (target) run("tab.move", { id: d.id, index: target.index });
  }

  bind(list) {
    return list.relative().track_scroll(this.scroll)
      .child(div().absolute().left(0).top(this.drag?.anchor ?? 0).size(1))
      .on_window_mouse_move((e, cx) => this.pointer(e, cx, false))
      .on_window_mouse_up("left", (e, cx) => this.pointer(e, cx, true));
  }
}
