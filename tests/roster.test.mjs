import test from "node:test";
import assert from "node:assert/strict";
import { allocate, roster, profiles } from "../mods/world-of-codecraft/roster.js";

const local = new Set([null]);
const panes = Array.from({ length: 25 }, (_, i) => ({ pane: "p" + i, terminal: "t" + i, machine: null }));
const choose = (old, list) => allocate(old, list, local, () => 0);

test("all portrait slots have distinct bilingual profiles and fill before reuse", () => {
  assert.equal(profiles.size, 24);
  for (const hero of roster) {
    assert.match(hero.zh, /\p{Script=Han}/u);
    assert.ok(hero.tip.includes(hero.zh) && hero.tip.includes(hero.role));
  }
  const list = Object.values(choose({}, panes)).map(v => v.id);
  assert.deepEqual(list.slice(0,24), roster.map(h => h.id));
  assert.equal(list[24], list[0]);
});

test("manual assignments survive reorder, replacement terminals and offline machines", () => {
  const old = { p0: { id: "sylvanas", machine: null }, remote: { id: "malfurion", machine: "remote" } };
  const next = choose(old, [panes[1], { ...panes[0], terminal: "new" }]);
  assert.equal(next.p0.id, "sylvanas");
  assert.equal(next.p1.id, "jaina");
  assert.equal(choose(next, panes.slice(0,2)), next);
  assert.deepEqual(choose(next, []), { remote: old.remote });
  assert.deepEqual(allocate(next, [], new Set([null, "remote"]), () => 0), {});
});
