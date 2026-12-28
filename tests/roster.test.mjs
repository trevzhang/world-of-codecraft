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

import { existsSync } from "node:fs";
import { HEROES } from "../mods/world-of-codecraft/heros-data.js";

test("each mapped worker has day and night frames for every pose and direction", () => {
  for (const key of new Set(roster.map(p => p.model))) {
    const model = HEROES[key];
    assert.ok(model, key);
    for (const pose of ["idle","work","rest","walk_dl","walk_dr","walk_ul","walk_ur"]) {
      const anim = model.anims[pose];
      assert.ok(anim?.n > 1, key + " " + pose);
      for (let i=0; i<anim.n; i++) for (const suffix of ["","-n"]) {
        const file = `../mods/world-of-codecraft/art/heros/${key}/${pose}/${String(i).padStart(2,"0")}${suffix}.png`;
        assert.ok(existsSync(new URL(file,import.meta.url)), file);
      }
    }
  }
});
