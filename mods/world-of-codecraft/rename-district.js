import { div } from "gpui-kit";
import { h_flex, v_flex, Input, InputState } from "gpui-base";
import { closeOverlay, props, run, spaces } from "herdr";
import { t } from "./i18n.js";
import { P, bar, button, frame, title, txt } from "./ui.js";

export class RenameDistrict {
  init(pr, cx) {
    this.id = pr.districtId;
    this.handle = cx.focus_handle();
    const space = spaces().find(s => s.id === this.id);
    const value = space?.name ?? "";
    this.input = InputState.new({ value });
    this.input.on("submit", () => this.finish(true));
    if (space) {
      this.input.set_selected_range({ start: 0, end: value.length });
      this.input.focus();
      // As in Herdr's prompt, restore focus if the popup teardown took it.
      cx.timer.after(600, () => { if (!this.closed) this.input.focus(); });
    }
  }

  finish(save) {
    if (this.closed) return;
    this.closed = true;
    const name = save ? this.input.value() : null;
    closeOverlay(props().overlay);
    if (save && this.id && spaces().some(s => s.id === this.id)) {
      run("space.rename", { id: this.id, name });
    }
  }

  render() {
    return v_flex().id("rename-district").relative().size_full().bg(P.leather)
      .track_focus(this.handle).on_key_down((e, cx) => {
        if (e.key === "escape") {
          cx.stop_propagation();
          this.finish(false);
        }
      })
      .child(v_flex().absolute().top(14).bottom(14).left(14).right(14)
        .child(div().relative().h(30).flex_none().children(bar("bandeau"))
          .child(h_flex().absolute().left(24).right(24).top(0).bottom(0).items_center().justify_center()
            .child(title(t("renameDistrict"), 17))))
        .child(v_flex().px(16).pt(12).gap(6)
          .child(txt(t("districtName"), 15, P.goldHi))
          .child(Input.new(this.input).h(36).px(10).bg(P.night).text_color(P.cream)
            .border_1().border_color(P.gold).rounded(2).text_size(15))
          .child(txt(t("renameHint"), 14, P.muted)))
        .child(h_flex().absolute().right(16).bottom(12).gap(8)
          .child(button("rename-cancel", txt(t("cancel")), () => this.finish(false), { w: 108 }))
          .child(button("rename-save", txt(t("save"), 16, P.goldHi), () => this.finish(true), { w: 108 }))))
      .children(frame("cadre"));
  }
}
