import { div, image } from "gpui-kit";
import { h_flex } from "gpui-base";
import { layout, run, shared, setShared, spaces } from "herdr";
import { P, bar, button, iconButton, title, txt } from "./ui.js";
import { t } from "./i18n.js";

const tools = {files:"Files", changes:"Changes", inbox:"Inbox"};
const storageKey = id => "wocc.tools." + id;
export function node(root, id) {
  if (!root || typeof root !== "object") return null;
  if (root.id === id) return root;
  for (const child of root.children ?? []) {
    const match = node(child, id);
    if (match) return match;
  }
  return null;
}

export function activeTool(root = layout()) {
  const panel = node(root, "tools");
  return panel && !panel.hidden ? node(panel, "tools-body")?.active : null;
}

function show(id) {
  if (!id) return run("layout.hide", {id:"tools"});
  run("layout.select", {stack:"tools-body", child:id});
  run("layout.show", {id:"tools"});
}

// Store only explicit choices, never an intermediate layout while switching districts.
function choose(id) {
  const space = spaces().find(s => s.active);
  if (space) setShared(storageKey(space.id), id ?? "");
  show(id);
}

export function syncTools(header, space, root) {
  if (!space || header.toolsSpace === space.id || !node(root,"tools")) return;
  const first = !header.toolsSpace;
  header.toolsSpace = space.id;
  const saved = shared(storageKey(space.id));
  if (first && saved == null) return;
  const want = Object.keys(tools).includes(saved) ? saved : null;
  if (want !== activeTool(root)) show(want);
}

export function toolButtons(root, compact) {
  const selected = activeTool(root);
  return h_flex().flex_none().gap(2).items_center().children(Object.entries(tools).map(([id,label]) => {
    const on = selected === id;
    const content = [image("mods/world-of-codecraft/art/tool-" + id + ".svg").size(20).flex_none()];
    if (!compact) content.push(txt(label, 15, on ? P.goldHi : P.cream, 800));
    return button("tool-" + id, content, () => choose(on ? null : id),
      {face:on ? "or" : "", tip:label}).px(compact ? 6 : 9);
  }));
}

export class ToolsHeading {
  render() {
    const id = activeTool();
    return div().relative().size_full().children(bar("bandeau"))
      .child(h_flex().absolute().top(0).bottom(0).left(22).right(20).gap(6).items_center()
        .child(title(tools[id] ?? "", 15).flex_1().truncate())
        .when(id === "changes", el => el.child(txt(t("commitAll"), 13, P.gold).truncate()))
        .child(iconButton("tools-close","close",() => choose(null),t("close"),true)));
  }
}
