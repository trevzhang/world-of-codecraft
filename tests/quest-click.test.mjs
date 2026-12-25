import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

// Exercise the actual release handler and shared mark store without a Herdr window.
const mocks = {
  "gpui-base": "export const ScrollHandle = {}, h_flex = null",
  "gpui-kit": "export const div = null, image = null",
  herdr: `
    export const exec = null, openOverlay = null, settings = null, checking = null, closeOverlay = null,
      focused = null, machines = null, props = null, agents = () => [];
    export const spaces = () => [state.space], run = (...args) => state.calls.push(args);
    export const shared = () => state.marks, setShared = (_, marks) => state.marks = marks;
    export const state = {};
  `
};
const hooks = registerHooks({
  resolve(id, ctx, next) {
    if (!Object.hasOwn(mocks, id)) return next(id, ctx);
    return { shortCircuit: true, url: "data:text/javascript," + encodeURIComponent(mocks[id]) };
  }
});
const { state } = await import("herdr");
const { QuestDrag } = await import("../mods/world-of-codecraft/quest-drag.js");
hooks.deregister();

function release({ active = true, from = 0, y = 10, moving = false } = {}) {
  const rows = [{ id: "A", index: 1, active: true }, { id: "B", index: 2 }];
  state.space = { id: "S", machine: null, active, tabs: rows };
  state.marks = { A: { manual: true }, B: { manual: true } };
  state.calls = [];
  const drag = Object.create(QuestDrag.prototype);
  drag.scroll = { offset: () => ({ y: 0 }), viewport_size: () => ({ height: 200 }) };
  drag.drag = { id: rows[from].id, space: "S", rows, from, moving, zoom: 1,
    top: 0, start: { x: 10, y: 10 + from * 29 }, x: 0, width: 180 };
  drag.pointer({ position: { x: 10, y }, local_position: { y } }, { notify() {} }, true);
}

test("clicking the open quest clears only its own manual unread mark", () => {
  release();
  assert.deepEqual(state.marks, { B: { manual: true } });
  assert.deepEqual(state.calls, [["tab.select", { id: "A" }]]);
});

test("moving, cancelling and dragging back to the starting row never read it", () => {
  release({ y: 54 });
  assert.deepEqual(state.calls, [["tab.move", { id: "A", index: 2 }]]);
  assert.ok(state.marks.A);
  for (const y of [-1, 10, 110]) {
    release({ moving: true, y });
    assert.deepEqual(state.calls, []);
    assert.ok(state.marks.A);
  }
});

test("other quests wait for actual focus and never select the district first", () => {
  for (const active of [true, false]) {
    release({ active, from: 1, y: 39 });
    assert.deepEqual(state.calls, [["tab.select", { id: "B" }]]);
    assert.ok(state.marks.A && state.marks.B);
  }
  release({ active: false });
  assert.ok(state.marks.A);
});
