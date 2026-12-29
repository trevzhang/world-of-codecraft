import { div, image } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { appHome, checking, exec, home, watchFolder, window as appWindow } from "herdr";
import { activeTool } from "./tools.js";
import { P, button, txt } from "./ui.js";
import { t } from "./i18n.js";

const directory = "data/inbox/files";
const format = "%d:%i:%m:%z:%p:%N";

export function parseFiles(output, root) {
  const items = [];
  for (const line of output.split("\n")) {
    const match = /^(\d+:\d+):(\d+):(\d+):100[0-7]{3}:(.+)$/.exec(line);
    if (!match || !match[4].startsWith(root + "/")) continue;
    const name = match[4].slice(root.length + 1);
    if (!name || name.startsWith(".") || name.includes("/")) continue;
    items.push({key:match[1], time:Number(match[2]), size:Number(match[3]), name});
  }
  return items.sort((a,b) => b.time - a.time || a.name.localeCompare(b.name));
}

async function command(program, args) {
  const result = await exec(program,args);
  if (result.code !== 0) throw new Error(result.stderr || program);
  return result.stdout;
}

export class Inbox {
  init(_pr,cx) {
    this.files = [];
    if (checking()) return;
    this.root = appHome() + "/" + directory;
    if (appWindow()?.platform !== "macos") { this.message = "macOnly"; return; }
    this.sync(cx);
    // Hidden stack children stay alive. Stop their folder watches until reopened.
    cx.timer.every(1000, next => this.sync(next));
  }

  sync(cx) {
    if (activeTool() !== "inbox") {
      this.watch?.cancel();
      this.menu = null;
      return;
    }
    if (this.running) return;
    this.running = true;
    cx.spawn(async next => {
      try {
        await command("/bin/mkdir",["-p",this.root]);
        while (activeTool() === "inbox") {
          this.watch = watchFolder(this.root);
          // Exclude line breaks because stat emits one record per line. Never follow links.
          const output = await command("/usr/bin/find",[this.root,"-maxdepth","1","-type","f",
            "!","-name","*\n*","-exec","/usr/bin/stat","-f",format,"{}","+"]);
          this.files = parseFiles(output,this.root);
          if (this.message === "inboxError") this.message = null;
          next.notify();
          const changes = await this.watch;
          if (!changes.length) break;
        }
      } catch {
        this.message = "inboxError";
        next.notify();
      } finally {
        this.watch?.cancel();
        this.watch = null;
        this.running = false;
      }
    });
  }

  act(item, action, cx) {
    if (this.busy) return;
    this.menu = null;
    this.busy = true;
    this.message = null;
    cx.notify();
    cx.spawn(async next => {
      try {
        const path = this.root + "/" + item.name;
        const stat = await command("/usr/bin/stat",["-f",format,path]);
        const [current] = parseFiles(stat,this.root);
        if (!current || current.key !== item.key || current.name !== item.name) throw new Error("stale entry");
        if (action === "open") await command("/usr/bin/open",[path]);
        if (action === "copy") {
          const dest = home() + "/Desktop/" + item.name;
          const existing = await exec("/usr/bin/stat",["-f","%i",dest]);
          if (existing.code === 0) this.message = "alreadyExists";
          else {
            await command("/bin/cp",["-nP",path,dest]);
            this.message = "copied";
          }
        }
        if (action === "trash") {
          await command("/usr/bin/trash",[path]);
          this.message = "trashed";
        }
      } catch { this.message = "actionFailed"; }
      finally { this.busy = false; next.notify(); }
    });
  }

  row(file) {
    const preview = /\.(png|jpe?g|webp|gif)$/i.test(file.name) && file.size <= 4194304;
    const icon = preview ? directory + "/" + file.name : "mods/world-of-codecraft/art/tool-files.svg";
    const size = file.size < 1024 ? file.size + " B" : Math.ceil(file.size/1024) + " KB";
    const option = (id,label,color) => button(id, txt(t(label),14,color),
      (_e,next) => this.act(file,id,next)).px(8);
    return v_flex().flex_none().bg(P.enamel).mb(2)
      .child(h_flex().id("file-"+file.name).h(46).px(9).gap(9).items_center()
        .cursor_pointer().hover(s=>s.bg(P.enamelHi)).tooltip(file.name)
        .on_mouse_down("right",(_e,next)=>{
          next.stop_propagation();
          this.menu = this.menu === file.name ? null : file.name;
          next.notify();
        })
        .on_click((_e,next)=>this.act(file,"open",next))
        .child(image(icon).size(26).flex_none())
        .child(txt(file.name,15).flex_1().min_w(0).truncate())
        .child(txt(size,13,P.muted).flex_none()))
      .when(this.menu === file.name, el=>el.child(h_flex().gap(4).px(5).pb(5)
        .child(option("copy","copyDesktop",P.goldHi))
        .child(option("trash","moveTrash",P.blocked))));
  }

  render() {
    return v_flex().size_full().bg(P.night).p(6).gap(6)
      .when(Boolean(this.root) && this.message !== "macOnly", el=>el.child(
        button("show-inbox",txt(t("openFolder"),15,P.goldHi),(_e,next)=>{
          next.spawn(async c=>{
            try { await command("/usr/bin/open",[this.root]); }
            catch { this.message = "actionFailed"; c.notify(); }
          });
        },{tip:this.root})))
      .when(Boolean(this.message), el=>el.child(txt(t(this.message),14,P.muted)))
      .when(!this.files.length && !this.message, el=>el.child(txt(t("inboxEmpty"),15,P.muted).p(8)))
      .child(v_flex().id("inbox-list").flex_1().min_h(0).overflow_y_scrollbar()
        .children(this.files.map(file=>this.row(file))));
  }
}
