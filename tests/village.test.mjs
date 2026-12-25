import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

// Run Place.render with controlled Herdr data, recording the actual GPUI image
// paths and coordinates instead of relying on a second implementation of them.
const ui = `
  export const images = [], nodes = new Map();
  function element() {
    const data = {};
    return new Proxy(data, { get(obj, key, self) {
      if (key === "when") return (yes, fn) => yes ? fn(self) : self;
      return value => {
        if (key === "id") nodes.set(value, data);
        data[key] = value;
        return self;
      };
    }});
  }
  export const div = element, h_flex = element, v_flex = element, svg = element;
  export const image = path => { images.push(path); return element(); };
  export const PathBuilder = element(), Background = element();
`;
const herdr = `
  export const state = {};
  export const agents = () => state.heroes, focused = () => ({agent: state.selected});
  export const props = () => ({immersion: state.immersion}), layout = () => ({});
  export const shared = key => state[key], setShared = (key, value) => state[key] = value;
  export const spaces = () => [], panes = () => [], setAgentOrder = () => {}, run = () => {};
  export const home = () => "", exec = null, readTextFile = null;
`;
const hooks = registerHooks({
  resolve(name, ctx, next) {
    if (!["gpui-kit", "gpui-base", "herdr"].includes(name)) return next(name, ctx);
    return { shortCircuit: true, url: "data:text/javascript," + encodeURIComponent(name === "herdr" ? herdr : ui) };
  }
});
const { default: Place } = await import("../mods/world-of-codecraft/place.js");
const { state } = await import("herdr");
const { div, images, nodes } = await import("gpui-kit");
hooks.deregister();
globalThis.window = { paint_path: div };
Object.defineProperty(globalThis, "localStorage", { value: { getItem: () => null, setItem() {} } });

function village(immersion) {
  state.immersion = immersion;
  state.selected = "t3";
  state.heroes = [{ address: "t3", program: { key: "codex" } }];
  state["wocc.anim"] = false;
  const timers = new Set();
  const cx = { spawn() {}, timer: { every(ms) {
    timers.add(ms);
    return { cancel: () => timers.delete(ms) };
  } } };
  const place = new Place();
  place.init({}, cx);
  place.w = 1080;
  place.h = 400;
  place.now.setHours(12);
  function render(status) {
    state.heroes[0].status = status;
    images.length = 0;
    nodes.clear();
    place.render(cx);
    return images.filter(path => path.includes("/art/heros/"));
  }
  return { place, timers, render };
}

for (const immersion of [false, true]) {
  test((immersion ? "Immersion" : "Workshop") + " follows static heroes without a frame timer", () => {
    const { render, timers } = village(immersion);
    const width = immersion ? 1080 : 818;
    for (const [status, pose] of [["idle","rest"], ["working","work"], ["blocked","idle"], ["done","idle"], ["idle","rest"]]) {
      const sprites = render(status);
      const world = nodes.get("monde"), hero = nodes.get("unite-t3");
      assert.equal(hero.left + world.left, width / 2);
      assert.equal(world.transition, undefined);
      assert.equal(hero.transition, undefined);
      assert.equal(sprites.length, 1);
      assert.ok(sprites[0].endsWith("/" + pose + "/00.png"));
      if (immersion) {
        assert.equal(hero.top + world.top, 260);
        assert.equal(state["wocc.view"].cam, -world.left);
        assert.equal(state["wocc.view"].dots[0][2], status);
      }
      assert.deepEqual([...timers], [60000]);
    }
  });
}

test("manual pan survives a status change until another hero is selected", () => {
  const { render, place } = village(false);
  render("idle");
  place.manual = true;
  place.camX = 120;
  render("working");
  assert.equal(nodes.get("monde").left, -120);
  state.heroes.push({ address: "t9", status: "idle", program: { key: "codex" } });
  state.selected = "t9";
  render("working");
  assert.equal(nodes.get("unite-t9").left + nodes.get("monde").left, 409);
});

test("switching off mid-walk snaps to the night sprite and stops animation timers", () => {
  const { render, timers, place } = village(false);
  place.now.setHours(23);
  state["wocc.anim"] = true;
  render("idle");
  render("working");
  assert.ok(place.mob.get("t3").legs.length);
  assert.ok(timers.has(100));
  state["wocc.anim"] = false;
  const sprites = render("working");
  assert.equal(place.mob.get("t3").legs.length, 0);
  assert.ok(sprites[0].endsWith("/work/00-n.png"));
  assert.equal(nodes.get("unite-t3").left + nodes.get("monde").left, 409);
  assert.deepEqual([...timers], [60000]);
  state["wocc.anim"] = true;
  assert.ok(render("working").length > 1);
  assert.ok(timers.has(100));
});
