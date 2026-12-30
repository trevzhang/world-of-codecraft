import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

// Run Place.render with controlled Herdr data, recording the actual GPUI image
// paths and coordinates instead of relying on a second implementation of them.
const ui = `
  export const ScrollHandle = {new: () => ({})}, labels = [], images = [], nodes = new Map();
  function element() {
    const data = {kids:[]};
    return new Proxy(data, { get(obj, key, self) {
      if (key === "raw") return data;
      if (key === "kids" || key === "nodeId") return data[key];
      if (key === "when") return (yes, fn) => yes ? fn(self) : self;
      if (key === "on_mouse_down") return (button, fn) => { data[button + "Down"] = fn; return self; };
      return value => {
        if (key === "id") { data.nodeId = value; nodes.set(value, data); }
        if (key === "child") data.kids.push(value);
        if (key === "children") data.kids.push(...value);
        if (key === "child" && typeof value === "string") labels.push(value);
        data[key] = value;
        return self;
      };
    }});
  }
  export const Input = {new:element}, InputState = {new:({value})=>({
    value:()=>value, set_value:v=>value=v, on(event,fn){this[event]=fn;},
    focus(){this.focused=true;}, set_selected_range(range){this.range=range;}
  })};
  export const div = element, h_flex = element, v_flex = element, svg = path => { images.push(path); return element(); };
  export const image = path => { images.push(path); return element().src(path); };
  export const PathBuilder = element(), Background = element();
`;
const herdr = `
  export const keys = () => [{section:"global",action:"space.rename",keys:"shift-f2"}];
  export const settings = () => ({zoom:state.zoom ?? 1}), nextCommand = null, window = () => state.win ?? null, openOverlay = spec => state.popup = spec, state = {}, checking = () => false, machines = () => [], closeOverlay = id => state.closed = id;
  export const agents = () => state.heroes, focused = () => ({terminal: state.selected, agent: state.agent});
  export const props = () => ({immersion: state.immersion, tabId: "A", ...state.props}), layout = () => state.layout ?? {};
  export const shared = key => state[key], setShared = (key, value) => state[key] = value;
  export const spaces = () => state.spaces ?? [], panes = () => state.panes ?? [], setAgentOrder = () => {}, run = (...args) => state.lastRun = args;
  export const home = () => "/home", appHome = () => "/mock", watchFolder = null,
    exec = (...args) => state.exec(...args), readTextFile = null;
`;
const hooks = registerHooks({
  resolve(name, ctx, next) {
    if (!["gpui-kit", "gpui-base", "herdr"].includes(name)) return next(name, ctx);
    return { shortCircuit: true, url: "data:text/javascript," + encodeURIComponent(name === "herdr" ? herdr : ui) };
  }
});
const { default: Place } = await import("../mods/world-of-codecraft/place.js");
const { HeroPicker } = await import("../mods/world-of-codecraft/hero-picker.js");
const { default: Fronton } = await import("../mods/world-of-codecraft/fronton.js");
const { default: Tableau } = await import("../mods/world-of-codecraft/tableau.js");
const { default: PaneHead } = await import("../mods/world-of-codecraft/pane.js");
const { QuestMenu, syncNewQuest, reminders, openReminder } = await import("../mods/world-of-codecraft/quest-menu.js");
const { selectedUnit, focusPanel } = await import("../mods/world-of-codecraft/commande.js");
const { RenameDistrict } = await import("../mods/world-of-codecraft/rename-district.js");
const { activeTool, node, ToolsHeading } = await import("../mods/world-of-codecraft/tools.js");
const { parseFiles, Inbox } = await import("../mods/world-of-codecraft/inbox.js");
const { heroOf, district, hourName } = await import("../mods/world-of-codecraft/kit.js");
const { state } = await import("herdr");
const { div, images, nodes, labels } = await import("gpui-kit");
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
    const width = immersion ? 1080 : 806;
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
  assert.equal(nodes.get("unite-t9").left + nodes.get("monde").left, 403);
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
  assert.equal(nodes.get("unite-t3").left + nodes.get("monde").left, 403);
  assert.deepEqual([...timers], [60000]);
  state["wocc.anim"] = true;
  assert.ok(render("working").length > 1);
  assert.ok(timers.has(100));
});

test("new shell wins over stale agent focus even beyond the four visible guards", () => {
  const { render } = village(false);
  state.agent = "t3";
  state.selected = "t8";
  state.panes = [4,5,6,7,8].map(i => ({ terminal: "t" + i, pane: "p" + i, program: { shell: true } }));
  state["wocc.heroes"] = { p8: { id: "malfurion" } };
  render("working");
  assert.equal(nodes.get("unite-t8").left + nodes.get("monde").left, 403);
  assert.equal(selectedUnit().h.name, "Malfurion Stormrage");
  assert.equal(selectedUnit().h.cls, "guerrier");
  const codex = heroOf("t8", { key: "codex" }, "p8");
  assert.equal(codex.profile, selectedUnit().h.profile);
  assert.equal(codex.cls, "artificier");
  assert.equal(heroOf("t8", { key: "claude" }, "p8").cls, "mage");
  state.selected = null;
  assert.equal(selectedUnit(), null);
  delete state.panes;
  delete state.agent;
  delete state["wocc.heroes"];
});

test("picker changes only the chosen split pane and ignores a stale click", () => {
  state.panes = [1,2].map(i => ({ tab: "A", terminal: "t"+i, pane: "p"+i, focused: i === 2 }));
  state["wocc.heroes"] = { p1: { id: "jaina" }, p2: { id: "chen" } };
  const picker = new HeroPicker();
  picker.render();
  nodes.get("cycle--1").on_click({}, { notify() {} });
  picker.render();
  nodes.get("pick-sylvanas").on_click();
  state.panes.shift();
  nodes.get("pick-malfurion").on_click();
  assert.deepEqual(state["wocc.heroes"], { p1: { id: "sylvanas" }, p2: { id: "chen" } });
  delete state.panes;
  delete state["wocc.heroes"];
});

test("fixed appearance follows the profile, while the building follows the program", () => {
  const { render, place } = village(false);
  const a = state.heroes[0];
  a.pane = "p3";
  const choice = { id: "li-li" };
  state["wocc.heroes"] = { p3: choice };
  for (const [program, group] of [[{shell:true},"caserne"], [{key:"codex"},"atelier"], [{key:"claude"},"tour"]]) {
    a.program = program;
    assert.match(render("working")[0], /panda-scout\/work\/00.png$/);
    assert.equal(place.mob.get("t3").group, group);
  }
  const goal = place.mob.get("t3").goal;
  choice.id = "chen";
  assert.match(render("working")[0], /panda-monk\/work\/00.png$/);
  assert.deepEqual(place.mob.get("t3").goal, goal);
  place.now.setHours(23);
  assert.match(render("idle")[0], /panda-monk\/rest\/00-n.png$/);
  state["wocc.anim"] = true;
  assert.ok(render("working").every(path => path.includes("panda-monk/walk_")));
  choice.id = "li-li";
  assert.ok(render("working").some(path => path.includes("panda-scout/walk_")));
  delete state["wocc.heroes"];
});

test("right-click targets a specific pane across the board, header, unit panel and map", () => {
  const { render } = village(false);
  state.panes = ["1","3"].map(i => ({ pane: "p"+i, terminal: "t"+i, tab:"A", program:{key:"codex"}, status:"working", focused:i==="3" }));
  state.heroes[0].pane = "p3";
  state["wocc.heroes"] = {p1:{id:"chen"},p3:{id:"jaina"}};
  render("working");
  function right(id, paneId) {
    let stopped = false;
    nodes.get(id).rightDown({position:{x:6,y:7}}, {stop_propagation(){ stopped = true; }});
    assert.ok(stopped);
    assert.deepEqual(state.popup.props, {role:"questMenu",tabId:"A",paneId});
    assert.equal(state.selected,"t3");
  }
  right("clic-t3","p3");
  right("selected-unit","p3");
  focusPanel();
  right("selected-unit","p3");
  state.props = {pane:"p1"};
  new PaneHead().render();
  right("hero-p1","p1");
  const board = new Tableau();
  board.init();
  const tab = {id:"A",panes:2,index:1};
  board.quest({},tab,state.panes.map(p=>({...p,address:p.terminal})),[tab],false,[]);
  right("hero-t3","p3");
  right("hero-t1","p1");
  state.props = state.popup.props;
  new QuestMenu().render();
  nodes.get("change-hero").on_click();
  assert.deepEqual(state.popup.props,{role:"heroPicker",tabId:"A",paneId:"p1"});
  state.props = state.popup.props;
  nodes.clear();
  const picker = new HeroPicker();
  picker.render();
  assert.ok(!nodes.has("cycle-1"));
  nodes.get("pick-li-li").on_click();
  assert.deepEqual(state["wocc.heroes"], {p1:{id:"li-li"},p3:{id:"jaina"}});
  state.panes.shift();
  nodes.clear();
  picker.render();
  assert.ok(!nodes.has("pick-chen"));
  for (const k of ["props","panes","popup","wocc.heroes"]) delete state[k];
});

test("one question per visible quest, including a moving hero and a fifth shell", () => {
  const {render, place} = village(false);
  const a = {id:"A",status:"done"}, b = {id:"B",status:"idle"}, c = {id:"C",status:null};
  state.spaces = [{machine:null, tabs:[a,b,c,{id:"hidden",settled:true,status:"done"}]}];
  const hero = (tab,address,status,seq) => ({tab,address,status,seq,program:{key:"codex",name:"Codex"},pane:address});
  state.heroes = [hero("A","t3","done",1),hero("A","t4","done",2),hero("B","t5","idle",3),hero("hidden","t6","done",4)];
  state.panes = Array.from({length:5},(_,i)=>({pane:"p"+i, terminal:"s"+i,tab:i===4?"C":"other",program:{shell:true}}));
  state["wocc.questMarks"] = {B:{manual:true},C:{manual:true}};
  const count = () => images.filter(s=>s.endsWith("/m-done.png")).length;
  render("done");
  assert.equal(count(),3);
  assert.equal(place.mob.get("t5").group,"repos");
  assert.ok(nodes.has("unite-s4"));
  const queue = reminders(state.spaces,state.heroes);
  assert.deepEqual(queue.map(q=>q.hero?.address),["t4","t5","s4"]);
  openReminder(queue[2]);
  assert.deepEqual(state.lastRun,["pane.focus",{pane:"p4"}]);
  assert.ok(!state["wocc.questMarks"].C);
  nodes.get("clic-t5").on_click();
  assert.ok(!state["wocc.questMarks"].B);
  render("done");
  assert.equal(count(),1);
  openReminder(queue[0]);
  assert.deepEqual(state.lastRun,["agent.focus",{terminal:"t4"}]);
  render("done");
  assert.equal(count(),0);
  state.heroes[1].status="idle";
  render("done");
  assert.equal(count(),0);
  state.heroes[0].seq++;
  render("done");
  assert.equal(count(),1);
  state["wocc.anim"]=true;
  render("idle");
  render("done");
  assert.ok(place.mob.get("t3").legs.length);
  assert.equal(count(),1);
  for (const key of ["spaces","panes","wocc.questMarks","lastRun"]) delete state[key];
});

test("selected unit and village tooltips omit quest numbering and instructions", () => {
  const {render} = village(false);
  state["wocc.heroes"]={p3:{id:"jaina"}};
  Object.assign(state.heroes[0],{pane:"p3",tab_name:"2",program:{key:"codex",name:"Codex"}});
  labels.length=0;
  render("working");
  focusPanel();
  assert.equal(nodes.get("selected-unit").h,194);
  assert.ok(!labels.some(s=>s.startsWith("Quest:")));
  const tip=nodes.get("clic-t3").tooltip;
  assert.equal(tip.split("\n").length,3);
  assert.equal(tip.match(/Jaina/g).length,1);
  assert.doesNotMatch(tip,/click|›/i);
  assert.match(tip,/Codex · On a quest/);
  delete state["wocc.heroes"];
});

test("the header counts visible unread tabs, keeps blocked priority and opens manual reminders", () => {
  const header = Object.assign(new Fronton(), { now:new Date(), q:[] });
  state.spaces = [{machine:null,tabs:[{id:"A",status:"idle"},{id:"B",status:"done"}]}];
  state.heroes = ["A","B","B"].map((tab,i)=>({address:"t"+i,tab,status:i?"done":"idle",seq:i}));
  state["wocc.questMarks"] = {A:{manual:true}};
  labels.length=0;
  header.render();
  assert.ok(labels.includes("2 unread quests"));
  nodes.get("alerte").on_click();
  assert.deepEqual(state.lastRun,["agent.focus",{terminal:"t0"}]);
  assert.deepEqual(state["wocc.questMarks"],{});
  labels.length=0;
  header.render();
  assert.ok(labels.includes("1 unread quest"));
  state.heroes[0].status="blocked";
  labels.length=0;
  header.render();
  assert.ok(labels.some(label=>label.endsWith("is waiting")));
  for (const key of ["spaces","wocc.questMarks","lastRun"]) delete state[key];
});

for (const immersion of [false, true]) {
  test(`terminal identity survives agent startup and exit (immersion=${immersion})`, () => {
    const {render} = village(immersion);
    const board = new Tableau();
    board.init();
    state.selected = "t22";
    state.props = {pane:"p22"};
    state["wocc.heroes"] = {p22:{id:"jaina"},p3:{id:"malfurion"}};
    const tab = {id:"A",panes:2,index:1,active:true};
    state.spaces = [{id:"S",index:1,name:"GPT",active:true,tabs:[tab]}];
    const other = {address:"t3",pane:"p3",space:"S",tab:"A",program:{key:"codex"}};
    const shell = {key:"zsh",shell:true}, codex = {key:"codex",agent:true,name:"Codex"};
    for (const [program,status,word] of [
      [shell,null,"On guard"], [{key:"node"},null,"On guard"],
      [codex,null,"Starting…"], [codex,"idle","Resting"], [codex,"working","On a quest"],
      [shell,null,"On guard"], [{key:"claude",agent:true},null,"Starting…"], [shell,null,"On guard"]
    ]) {
      const p = {pane:"p22",terminal:"t22",space:"S",tab:"A",focused:true,program,status};
      state.panes = [p];
      state.heroes = status ? [other,{...p,address:p.terminal}] : [other];
      labels.length = 0;
      render("idle");
      assert.ok(nodes.has("unite-t22"), program.key);
      assert.ok(!labels.includes("No unit selected"));
      assert.equal(reminders(state.spaces,state.heroes).length,0);
      board.render();
      assert.ok(nodes.has("hero-t22"));
      new PaneHead().render();
      assert.ok(nodes.has("hero-p22"));
      labels.length = 0;
      focusPanel();
      assert.ok(labels.includes("Jaina Proudmoore"));
      assert.ok(labels.includes(word), word);
      state.selected = "t3";
      assert.equal(selectedUnit().h.name,"Malfurion Stormrage");
      state.selected = "t22";
    }
    state.panes = [{pane:"p22",terminal:null}];
    assert.equal(selectedUnit(), null);
    for (const key of ["spaces","panes","props","wocc.heroes"]) delete state[key];
  });
}

test("Workshop tracks the board width, minimap clicks and camera across resizes", () => {
  const board = new Tableau();
  board.init();
  const {render,place} = village(false);
  state["wocc.anim"] = true;
  board.render();
  const measure = nodes.get("tableau").on_size_change;
  const cx = {notify() {}, stop_propagation() {}};
  for (const width of [200,262,323,420]) {
    measure({width,height:590},cx);
    render("idle");
    const row = nodes.get("place"), map = nodes.get("minicarte");
    assert.equal(row.pl,6);
    assert.equal(row.gap,6);
    assert.equal(nodes.get("commande").w,width);
    assert.equal(map.w,width-38);
    const vw = 1080-width-12;
    assert.equal(nodes.get("unite-t3").left + nodes.get("monde").left,vw/2);
    map.leftDown({local_position:{x:map.w/2}},cx);
    assert.equal(place.camX,1500-vw/2);
    place.manual = false;
  }
  state.zoom = 1.25;
  measure({width:525,height:740},cx);
  nodes.get("place").on_size_change({width:1350,height:500},cx);
  assert.equal(place.w,1080);
  render("idle");
  assert.equal(nodes.get("commande").w,420);
  const map = nodes.get("minicarte");
  map.leftDown({local_position:{x:map.w*state.zoom/2}},cx);
  assert.equal(place.camX,1500-(1080-420-12)/2);
  delete state.zoom;
  measure({width:0,height:0},cx);
  render("idle");
  assert.equal(nodes.get("commande").w,420);
  state.immersion = true;
  render("idle");
  assert.equal(nodes.get("place").pl,undefined);
  assert.ok(!nodes.has("commande"));
  assert.equal(state["wocc.view"].vw,1080);
  state.layout = {children:[{id:"place",hidden:true},{id:"place-immersion",hidden:true}]};
  nodes.clear();
  board.render();
  assert.equal(nodes.get("selected-unit").h,194);
  measure({width:323,height:590},cx);
  delete state.layout;
  state.immersion = false;
  render("idle");
  assert.equal(nodes.get("commande").w,323);
  delete state["wocc.boardWidth"];
});

function openBoardMenu(id) {
  delete state.lastRun;
  delete state.props;
  const board = new Tableau();
  board.init();
  board.render();
  let stopped = false;
  nodes.get(id).rightDown({position:{x:21,y:45}}, {stop_propagation(){ stopped = true; }});
  assert.ok(stopped);
  assert.equal(state.lastRun,undefined);
  assert.equal(board.drag.drag,null);
  state.props = state.popup.props;
  nodes.clear();
  new QuestMenu().render();
}

function menuFixture(t) {
  state.heroes = [{address:"t1",tab:"A",space:"S",status:"working",program:{key:"codex"}}];
  state.spaces = [
    {id:"S",name:"GPT",index:1,active:true,tabs:[{id:"A",index:1,active:true,panes:1}]},
    {id:"T",name:"GPT",index:2,tabs:[{id:"B",index:1,panes:1},{id:"C",index:2,active:true,panes:2}]}
  ];
  state.panes = [
    {tab:"A",terminal:"t1",focused:true,cwd:"/wrong"},
    {tab:"B",terminal:"t2",cwd:"/other"},
    {tab:"C",terminal:"t3",cwd:"/first"},
    {tab:"C",terminal:"t4",focused:true,cwd:"/target"}
  ];
  t.after(() => {
    for (const k of ["props","panes","spaces","popup","closed","lastRun","heroes","wocc.questMarks","wocc.newQuest"]) delete state[k];
  });
}

test("district menu creates one tab in the target's selected folder and ignores stale targets", t => {
  menuFixture(t);
  openBoardMenu("district-menu-T");
  assert.equal(state.popup.height,72);
  assert.ok(!nodes.has("quest-close"));
  const create = nodes.get("district-new").on_click;
  create();
  assert.deepEqual(state.lastRun,["tab.new",{space:"T",focus:false,folder:"/target"}]);
  state.panes = state.panes.filter(p => p.tab !== "C");
  create();
  assert.deepEqual(state.lastRun,["tab.new",{space:"T",focus:false}]);
  delete state.lastRun;
  state.spaces.pop();
  create();
  assert.equal(state.lastRun,undefined);
});

test("Close targets the entire background quest without selection, mark changes or confirmation bypass", t => {
  menuFixture(t);
  state["wocc.questMarks"] = {C:{manual:true}};
  openBoardMenu("quete-C");
  assert.equal(state.popup.height,108);
  assert.ok(nodes.has("change-hero"));
  assert.ok(!nodes.has("district-new"));
  const close = nodes.get("quest-close").on_click;
  close();
  assert.deepEqual(state.lastRun,["tab.close",{id:"C"}]);
  assert.deepEqual(state["wocc.questMarks"],{C:{manual:true}});
  delete state.lastRun;
  state.spaces[1].tabs.pop();
  close();
  assert.equal(state.lastRun,undefined);
});

test("Close remains available on working and mod-only tabs, never on a portrait", t => {
  menuFixture(t);
  openBoardMenu("quete-A");
  assert.equal(nodes.get("quest-mark").on_click,undefined);
  nodes.get("quest-close").on_click();
  assert.deepEqual(state.lastRun,["tab.close",{id:"A"}]);
  state.panes = state.panes.filter(p => p.tab !== "B");
  openBoardMenu("quete-B");
  assert.equal(state.popup.height,72);
  assert.ok(nodes.has("quest-close"));
  assert.ok(!nodes.has("change-hero"));
  nodes.clear();
  state.props = {tabId:"A",paneId:"p1"};
  new QuestMenu().render();
  assert.ok(nodes.has("change-hero"));
  assert.ok(!nodes.has("quest-close"));
});

test("New Quest selects only the appended tab in the chosen district", t => {
  menuFixture(t);
  const target = state.spaces[1];
  target.tabs.reverse();
  openBoardMenu("district-menu-T");
  nodes.get("district-new").on_click();
  assert.equal(state.lastRun[1].focus,false);
  delete state.lastRun;
  state.spaces[0].tabs.push({id:"unrelated"});
  syncNewQuest(state.spaces);
  assert.equal(state.lastRun,undefined);
  target.tabs.push({id:"new"});
  Object.assign(new Fronton(), {now:new Date(), q:[]}).render();
  assert.deepEqual(state.lastRun,["tab.select",{id:"new"}]);
  delete state.lastRun;
  syncNewQuest(state.spaces);
  assert.equal(state.lastRun,undefined);
});

test("bottom + Quest appends in the active district and follows the latest rapid creation", t => {
  menuFixture(t);
  const board = new Tableau();
  board.init();
  board.render();
  const add = nodes.get("nouvelle-quete").on_click;
  add();
  assert.deepEqual(state.lastRun,["tab.new",{space:"S",folder:"/wrong",focus:false}]);
  add();
  const tabs = state.spaces[0].tabs;
  tabs.push({id:"first"});
  syncNewQuest(state.spaces);
  assert.equal(state.lastRun[0],"tab.new");
  tabs.push({id:"second"});
  syncNewQuest(state.spaces);
  assert.deepEqual(state.lastRun,["tab.select",{id:"second"}]);
});

test("abandoned or expired creates never take focus", t => {
  menuFixture(t);
  for (const reason of ["switch","timeout","removed","ambiguous"]) {
    openBoardMenu("district-menu-T");
    nodes.get("district-new").on_click();
    delete state.lastRun;
    const list = structuredClone(state.spaces);
    list[1].tabs.push({id:"new"});
    if (reason === "switch") list[0].tabs[0].id = "elsewhere";
    if (reason === "timeout") state["wocc.newQuest"].expires = 0;
    if (reason === "removed") list.pop();
    if (reason === "ambiguous") list[1].tabs.push({id:"other"});
    syncNewQuest(list);
    assert.equal(state.lastRun,undefined);
    assert.ok(!state["wocc.newQuest"]);
  }
});

test("districts and actions scroll together below the heading, outside the fixed hero panel", t => {
  menuFixture(t);
  t.after(() => delete state.layout);
  const board = new Tableau();
  board.init();
  for (const mode of ["focus", "workshop", "immersion"]) {
    state.layout = {children:[
      {id:"place",hidden:mode !== "workshop"},
      {id:"place-immersion",hidden:mode !== "immersion"}
    ]};
    for (const count of [1,30]) {
      state.spaces[1].tabs = Array.from({length:count}, (_,i) => ({id:"T"+i,index:i+1,panes:1}));
      nodes.clear();
      board.render();
      const viewport = nodes.get("quest-viewport");
      assert.deepEqual(viewport.kids.map(k=>k.nodeId),["quartiers"]);
      const [anchor, first, second, actions] = nodes.get("quartiers").kids;
      assert.equal(anchor.nodeId,undefined);
      assert.equal(first.nodeId,"quartier-S");
      assert.equal(second.nodeId,"quartier-T");
      assert.deepEqual(actions.kids.map(k=>k.nodeId),["nouvelle-quete","nouveau-quartier"]);
      assert.equal(nodes.has("selected-unit"),mode === "focus");
    }
  }
});

function renameDialog() {
  labels.length = 0;
  openBoardMenu("district-menu-T");
  assert.ok(labels.includes("⇧ F2"));
  nodes.get("district-rename").on_click();
  assert.deepEqual(state.popup.props,{role:"renameDistrict",districtId:"T"});
  assert.equal(state.lastRun,undefined);
  state.props = {...state.popup.props,overlay:"dialog"};
  const dialog = new RenameDistrict();
  dialog.init(state.props,{focus_handle:()=>({}),timer:{after(){}}});
  dialog.render();
  return dialog;
}

test("rename targets the right-clicked district, preserves custom paths and resets automatic names", t => {
  menuFixture(t);
  const space = state.spaces[1];
  Object.assign(space,{named:true,name:"服务 / SDK 🔧"});
  const dialog = renameDialog();
  assert.equal(dialog.input.value(),space.name);
  assert.equal(dialog.input.focused,true);
  assert.deepEqual(dialog.input.range,{start:0,end:space.name.length});
  dialog.input.set_value("登录 / API");
  dialog.input.submit();
  assert.deepEqual(state.lastRun,["space.rename",{id:"T",name:"登录 / API"}]);
  assert.equal(state.closed,"dialog");
  assert.equal(district(space).nom,space.name);
  assert.equal(district({...space,named:false,name:"~/Code/SDK"}).nom,"SDK");
  renameDialog().input.set_value("");
  nodes.get("rename-save").on_click();
  assert.deepEqual(state.lastRun,["space.rename",{id:"T",name:""}]);
});

test("cancel, escape and stale district actions leave all names unchanged", t => {
  menuFixture(t);
  renameDialog();
  nodes.get("rename-cancel").on_click();
  assert.equal(state.closed,"dialog");
  assert.equal(state.lastRun,undefined);
  renameDialog();
  nodes.get("rename-district").on_key_down({key:"escape"},{stop_propagation(){}});
  assert.equal(state.closed,"dialog");
  assert.equal(state.lastRun,undefined);
  const stale = renameDialog();
  state.spaces.pop();
  stale.input.submit();
  assert.equal(state.lastRun,undefined);
});

test("local English clock switches at all seven boundaries and labels 17:02 Daylight", () => {
  for (const [hour,name] of [[0,"Deep Night"],[5,"Daybreak"],[8,"Morning"],[12,"High Noon"],[14,"Daylight"],[18,"Twilight"],[21,"Nightfall"]]) {
    assert.equal(hourName(new Date(2026,11,29,hour)),name);
    assert.notEqual(hourName(new Date(2026,11,29,hour,-1)),name);
  }
  assert.equal(hourName(new Date(2026,11,29,17,2)),"Daylight");
});

test("clock artwork fits its frame and centers both icons in the gold socket", async t => {
  menuFixture(t);
  const {readFile} = await import("node:fs/promises");
  const header = Object.assign(new Fronton(), {q:[], width:1440});
  for (const [hour, icon] of [[14,"ic-soleil"],[1,"ic-lune"]]) {
    header.now = new Date(2026,11,30,hour);
    header.render();
    const frame = nodes.get("heure");
    const snapshot = el => el.raw;
    const [plate, slot, text] = frame.kids.map(snapshot);
    const glyph = snapshot(slot.kids[0]);
    assert.equal(glyph.src, "mods/world-of-codecraft/art/ui/" + icon + ".png");
    const png = await readFile(new URL("../" + plate.src, import.meta.url));
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)], [frame.w*2,frame.h*2]);
    assert.deepEqual([plate.w,plate.h], [frame.w,frame.h]);
    assert.deepEqual([slot.left + glyph.w/2,slot.top + glyph.h/2], [20,20]);
    assert.deepEqual([text.left,text.right], [44,10]);
  }
});

test("custom chrome follows the host across modes and dispatches window actions", async t => {
  menuFixture(t);
  const {readFile} = await import("node:fs/promises");
  const root = state.layout = JSON.parse(await readFile(new URL("../layouts/World-of-Codecraft.json",import.meta.url)));
  t.after(() => { delete state.win; delete state.layout; });
  const header = Object.assign(new Fronton(), {now:new Date(2026,11,30,1),q:[],width:540});
  for (const mode of ["workshop","focus","immersion"]) {
    node(root,"place").hidden = mode !== "workshop";
    node(root,"place-immersion").hidden = mode !== "immersion";
    for (const maximized of [false,true]) {
      state.win = {platform:"windows",buttons:true,maximized};
      nodes.clear();
      images.length = 0;
      header.render();
      for (const action of ["minimize","maximize","close"]) {
        const control = nodes.get("window-"+action);
        assert.ok(control, action);
        let stopped = false;
        control.leftDown({}, {stop_propagation(){stopped=true;}});
        assert.ok(stopped);
        control.on_click();
        assert.deepEqual(state.lastRun,["window."+action]);
        const icon = maximized && action === "maximize" ? "restore" : action;
        assert.ok(images.includes("mods/world-of-codecraft/art/window-"+icon+".svg"));
      }
    }
  }
  for (const [platform,buttons] of [["macos",false],["windows",false],["linux",true]]) {
    state.win = {platform,buttons};
    nodes.clear();
    header.render();
    assert.equal(nodes.has("window-close"),buttons);
  }
});

test("workspace tools share the terminal row and remember choices per district", async t => {
  menuFixture(t);
  const {readFile} = await import("node:fs/promises");
  const root = state.layout = JSON.parse(await readFile(new URL("../layouts/World-of-Codecraft.json",import.meta.url)));
  t.after(()=>{ for (const k of ["layout","wocc.tools.S","wocc.tools.T"]) delete state[k]; });
  const header = Object.assign(new Fronton(),{now:new Date(),q:[],width:1080});
  const panel = node(root,"tools"), stack = node(panel,"tools-body");
  assert.deepEqual(node(node(root,"arene"),"workbench").children.map(n=>n.id),["main","tools"]);
  assert.deepEqual(stack.children.map(n=>n.content.mod),["files","changes","world-of-codecraft"]);
  assert.equal(activeTool(),null);
  for (const mode of ["workshop","focus","immersion"]) {
    node(root,"place").hidden = mode !== "workshop";
    node(root,"place-immersion").hidden = mode !== "immersion";
    labels.length = 0;
    header.render();
    assert.equal(nodes.get("tool-files").tooltip,"Files");
    assert.ok(!labels.includes("Files"));
  }
  header.width=1920;
  header.render();
  assert.ok(labels.includes("Files"));
  nodes.get("tool-changes").on_click();
  assert.deepEqual(state.lastRun,["layout.show",{id:"tools"}]);
  assert.equal(state["wocc.tools.S"],"changes");
  panel.hidden=false;
  stack.active="changes";
  const switchTo = id => {
    for (const s of state.spaces) s.active = s.id === id;
    header.render();
  };
  switchTo("T");
  assert.deepEqual(state.lastRun,["layout.hide",{id:"tools"}]);
  panel.hidden=true;
  header.render();
  nodes.get("tool-inbox").on_click();
  assert.equal(state["wocc.tools.T"],"inbox");
  stack.active="inbox";
  panel.hidden=false;
  new ToolsHeading().render();
  nodes.get("tools-close").on_click();
  assert.equal(state["wocc.tools.T"],"");
  panel.hidden=true;
  switchTo("S");
  assert.deepEqual(state.lastRun,["layout.show",{id:"tools"}]);
  assert.equal(state["wocc.tools.S"],"changes");
});

test("inbox excludes links and unsafe entries, rejects replacements and never overwrites", async t => {
  const root = "/mock/data/inbox/files";
  const record = (name,mode="100644") => "4:9:123:12:"+mode+":"+root+"/"+name;
  const name = "测试: $file.txt";
  const rows = parseFiles([record(name),record("link","120777"),record("../other"),record(".hidden")].join("\n"),root);
  assert.deepEqual(rows.map(r=>r.name),[name]);
  const inbox = Object.assign(new Inbox(),{root});
  const calls = [];
  t.after(()=>delete state.exec);
  let job;
  const cx = {notify(){},spawn:fn=>{job=fn(cx);}};
  state.exec = async (cmd,args) => {
    calls.push([cmd,args]);
    return {code:0,stdout:record(name)};
  };
  inbox.act(rows[0],"copy",cx);
  await job;
  assert.equal(inbox.message,"alreadyExists");
  assert.ok(calls.every(([cmd])=>cmd==="/usr/bin/stat"));
  inbox.act({...rows[0],key:"old"},"trash",cx);
  await job;
  assert.equal(inbox.message,"actionFailed");
  assert.ok(calls.every(([cmd])=>cmd==="/usr/bin/stat"));
  inbox.act(rows[0],"open",cx);
  await job;
  assert.deepEqual(calls.at(-1),["/usr/bin/open",[root+"/"+name]]);
});
