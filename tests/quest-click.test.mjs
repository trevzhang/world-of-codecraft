import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

// Exercise the actual release handler and shared mark store without a Herdr window.
// Record event bindings on the menu row without drawing native elements.
const builder = `
  function element() {
    return new Proxy({}, {
      get(target, name, self) {
        if (name === "click") return target.click;
        return arg => {
          if (name === "on_click") target.click = arg;
          return self;
        };
      }
    });
  }
`;
const mocks = {
  "gpui-base": builder + "export const ScrollHandle = {}, v_flex = element, h_flex = element",
  "gpui-kit": builder + "export const div = element, svg = element, image = element",
  herdr: `
    export const keys = () => [], exec = null, openOverlay = null, settings = () => ({zoom: state.zoom}), checking = null, closeOverlay = () => {},
      panes = () => [], focused = null, machines = null, props = () => ({tabId: "A"}), agents = () => state.heroes ?? [];
    export const spaces = () => state.districts ?? [state.space], run = (...args) => state.calls.push(args);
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
const { QuestMenu } = await import("../mods/world-of-codecraft/quest-menu.js");
const { navigateQuest } = await import("../mods/world-of-codecraft/quest-nav.js");
hooks.deregister();

// Exercise the row and window handlers independently, including both dispatch orders.
function gesture({active = true, from = 0, zoom = 1, offset = 0, top = 0, count = 2} = {}) {
  const rows = Array.from({length: count}, (_,i) => ({
    id: String.fromCharCode(65+i), index:i+1, active:i === 0
  }));
  state.zoom = zoom;
  state.space = { id: "S", machine: null, active, tabs: rows };
  state.marks = { A: { manual: true }, B: { manual: true } };
  state.calls = [];
  const drag = Object.create(QuestDrag.prototype);
  const cx = { notify() {}, stop_propagation() {}, timer:{after:()=>({cancel(){}})} };
  const scroll = { y:offset };
  drag.scroll = { offset: () => scroll, viewport_size: () => ({height:352}),
    content_size: () => ({height:700}), scroll_to_item: () => {scroll.requested = true;} };
  const handlers = {};
  const line = {
    on_mouse_down(button,fn) { handlers[button] = fn; return this; },
    on_click(fn) { handlers.click = fn; return this; }
  };
  drag.row(line,state.space,rows[from],rows);
  const start = top + from*29;
  const point = y => ({x:10*zoom,y:(98+y)*zoom});
  handlers.left({position:point(start+10),bounds:{x:0,y:point(start).y,width:180*zoom}},cx);
  function pointer(y,release,localY=y) {
    drag.pointer({position:point(y),local_position:{y:localY*zoom},bounds:{y:98*zoom},
      pressed_button:"left"},cx,release);
  }
  return {scroll,move:y=>pointer(y,false),up:(y,local)=>pointer(y,true,local),
    click:()=>handlers.click?.({},cx)};
}

function release({active,from=0,y=10,moving=false} = {}) {
  const g = gesture({active,from});
  if (moving) g.move(18);
  g.up(y);
  if (y >= from*29 && y < from*29+28) g.click();
}

test("scrolled bottom rows select by ID regardless of list coordinates or release order", () => {
  for (const zoom of [1,1.25,2]) for (const from of [3,4]) for (const first of [true,false]) {
    const g = gesture({from,zoom,offset:112,top:152,count:5});
    const y = 162+from*29;
    if (first) g.click();
    g.up(y,y+112);
    if (!first) g.click();
    assert.deepEqual(state.calls,[["tab.select",{id:from===3?"D":"E"}]]);
  }
});

test("outside releases and drags back to the source never select a row", () => {
  const g = gesture();
  g.up(10);
  assert.deepEqual(state.calls,[]);
  const h = gesture();
  h.move(15);
  h.click();
  h.up(10);
  assert.deepEqual(state.calls,[]);
  assert.ok(state.marks.A);
});

test("drag uses viewport edges and applies the scroll delta only once", () => {
  const g = gesture({offset:112,top:240,count:8,zoom:1.25});
  g.move(340);
  assert.ok(g.scroll.requested);
  g.scroll.y += 29;
  g.up(340);
  assert.deepEqual(state.calls,[["tab.move",{id:"A",index:4}]]);
});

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

test("busy rows have no unread action and stale menu clicks cannot set a mark", () => {
  const menu = new QuestMenu();
  state.space = { id: "S", machine: null, tabs: [{ id: "A", status: "idle" }] };
  state.marks = {};
  for (const status of ["working", "blocked"]) {
    state.heroes = [];
    const open = menu.markRow();
    assert.equal(typeof open.click, "function");
    state.heroes = [{ tab: "A", status }];
    assert.equal(menu.markRow().click, undefined);
    open.click();
    assert.deepEqual(state.marks, {});
  }
  state.heroes.push({ tab: "A", address: "t2", status: "done", since: 1 });
  menu.markRow().click();
  assert.ok(state.marks.A.read);
  assert.equal(menu.markRow().click, undefined);
  state.heroes = [];
  menu.markRow().click();
  assert.equal(state.marks.A.manual, true);
  state.heroes = [];
});

test("Prev and Next follow visible quests across districts, including shells and split tabs", () => {
  const a = { id: "A", active: true, status: "working", panes: 2 };
  const b = { id: "B", status: null };
  const c = { id: "C", active: true, status: "done" };
  const d = { id: "D", status: "blocked" };
  const first = { active: true, tabs: [a, { id: "hidden", settled: true }, b] };
  const last = { active: false, tabs: [c, d] };
  state.districts = [first, { tabs: [] }, last];
  state.calls = [];
  function step(direction, target) {
    navigateQuest(direction);
    assert.deepEqual(state.calls.splice(0), [["tab.select", { id: target.id }]]);
    for (const district of state.districts) {
      district.active = district.tabs.includes(target);
      if (district.active) for (const tab of district.tabs) tab.active = tab === target;
    }
  }
  step(1, b);
  step(1, c);
  c.status = "idle";
  step(1, d);
  step(1, a);
  step(-1, d);
  step(-1, c);
  step(-1, b);
  last.tabs.reverse();
  step(1, d);
  step(1, c);
  step(1, a);
  delete state.districts;
});

test("no selection when the current quest is missing or the only visible row", () => {
  state.calls = [];
  for (const tabs of [[], [{ id: "A" }, { id: "B" }], [{ id: "A", active: true }, { id: "B", settled: true }]]) {
    state.districts = [{ active: true, tabs }];
    navigateQuest(-1);
    navigateQuest(1);
    assert.deepEqual(state.calls, []);
  }
  delete state.districts;
});
