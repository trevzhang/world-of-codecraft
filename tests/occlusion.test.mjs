import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

const hooks = registerHooks({
  resolve(name, ctx, next) {
    if (!["gpui-base", "gpui-kit", "herdr"].includes(name)) return next(name,ctx);
    const stub = "const fn=()=>null;export {" +
      "div image svg PathBuilder Background h_flex v_flex agents spaces run setAgentOrder props focused layout settings shared setShared keys home readTextFile panes exec closeOverlay openOverlay checking machines"
        .split(" ").map(n=>"fn as "+n).join(",") + "}";
    return { shortCircuit:true, url:"data:text/javascript,"+encodeURIComponent(stub) };
  }
});
const { Ambiance, WALKERS, behind } = await import("../mods/world-of-codecraft/ambiance.js");
const { ROAD, SPOTS, REST, LISIERE } = await import("../mods/world-of-codecraft/lieux.js");
const { route } = await import("../mods/world-of-codecraft/place.js");
const { HEROES } = await import("../mods/world-of-codecraft/heros-data.js");
hooks.deregister();

function sample(points, check) {
  for (let i=1; i<points.length; i++) {
    const a=points[i-1], b=points[i];
    const leg={a,b,t0:0,t1:Math.ceil(Math.hypot(b[0]-a[0], b[1]-a[1]))};
    for (let t=0;t<=leg.t1;t++) check(leg,t);
  }
}

for (const [id, building, left, right] of [
  ["paysanne","townhall",1140,1410], ["garde","townhall",1140,1410],
  ["fermier","magetower",510,610]
]) test(id+" stays in front of "+building+" along the road", () => {
  const world=new Ambiance();
  let samples=0;
  sample(WALKERS.find(w=>w.id===id).route, (leg,t)=>{
    const box=world.box(id,{leg},t);
    const x=box.x+box.w/2;
    if (x<left || x>right) return;
    samples++;
    assert.ok(!behind(box).some(f=>f.key===building), JSON.stringify(box));
  });
  assert.ok(samples>0);
});

test("hero road clears the tower and town hall for every walking sprite", () => {
  const path=route(REST[0],SPOTS.grange[0]);
  assert.ok(path.length>2 && ROAD.length>0);
  sample(path,({a,b,t1},t)=>{
    const x=a[0]+(b[0]-a[0])*t/t1, fy=a[1]+(b[1]-a[1])*t/t1;
    const key=x>=510 && x<=610 ? "magetower" : x>=1140 && x<=1410 ? "townhall" : null;
    if (!key) return;
    for (const h of Object.values(HEROES)) {
      const {ax,ay,w,h:height}=h.anims.walk_ul;
      assert.ok(!behind({x:x-ax,y:fy-ay,w,h:height,fy}).some(f=>f.key===key));
    }
  });
  assert.ok(behind({x:1240,y:155,w:46,h:80,fy:235}).some(f=>f.key==="townhall"));
});

test("scouts, resting heroes and workers stay outside known opaque scenery", () => {
  // Opaque cores measured in the baked foreground masks, in world pixels.
  const points=[...REST,...Object.values(SPOTS).flat(),...Object.values(LISIERE).flat()];
  for (const [x,y] of points) {
    for (const [left,right,top,bottom] of [[510,610,305,374],[730,780,335,389],
        [1650,1710,180,245],[1690,1750,360,397],[1430,1510,355,397]]) {
      assert.ok(x<left || x>right || y<top || y>bottom, [x,y].join());
    }
  }
});

test("shortcuts cannot cut across the tower base or the tavern", () => {
  for (const [a,b] of [[SPOTS.grange[2], SPOTS.tour[1]], [SPOTS.tour[3], SPOTS.tour[4]],
                       [REST[7], LISIERE.temple[0]]]) {
    sample(route(a,b), ({a,b,t1},t)=>{
      const x=a[0]+(b[0]-a[0])*t/t1, y=a[1]+(b[1]-a[1])*t/t1;
      assert.ok(!(x>510 && x<610 && y<375 || x>1650 && x<1715 && y<270), [x,y].join());
    });
  }
});
