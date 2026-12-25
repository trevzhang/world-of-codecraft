import test from "node:test";
import assert from "node:assert/strict";
import { canMarkUnread, completion, insertion, questStatus, reconcile, unread, STEP } from "../mods/world-of-codecraft/quests.js";

const tabs = ["A", "B", "C"].map((id, i) => ({ id, index: i + 1, status: "idle" }));
const spaces = [{ tabs }];
const ready = new Set([null]);
const marks = { A: { machine: null, manual: true } };

test("only entering the marked tab clears it, including after reordering", () => {
  const saved = JSON.parse(JSON.stringify(marks));
  const reordered = [{ tabs: [...tabs].reverse() }];
  assert.equal(reconcile(saved, spaces, [], ready, "A", null), saved);
  assert.equal(reconcile(saved, spaces, [], ready, "A", "A"), saved);
  assert.equal(reconcile(saved, reordered, [], ready, "B", "A"), saved);
  assert.deepEqual(reconcile(saved, reordered, [], ready, "A", "B"), {});
});

test("close removes a flag, but an unavailable machine retains it", () => {
  assert.equal(reconcile(marks, [], [], new Set(), "B", "A"), marks);
  assert.deepEqual(reconcile(marks, [], [], ready, "B", "A"), {});
});

test("manual and native reminders count once per quest, blocked stays visible", () => {
  const agents = [1, 2].map(n => ({ address: 't' + n, tab: "A", status: "done", since: 1 }));
  assert.deepEqual(tabs.filter(t => unread(t, agents, marks)), [tabs[0]]);
  assert.equal(questStatus("blocked", true), "blocked");
  assert.equal(questStatus("working", true), "done");
  assert.equal(questStatus("working", false), "working");
});

test("Mark as Read only acknowledges this completion", () => {
  const tab = { ...tabs[0], status: "done" };
  const agent = { address: "t1", tab: "A", since: 1, status: "done" };
  const ack = { A: { machine: null, read: completion(tab, [agent]) } };
  assert.equal(unread(tab, [agent], ack), false);
  assert.equal(unread(tab, [{ ...agent, since: 2 }], ack), true);
  assert.deepEqual(reconcile(ack, spaces, [], ready, "B", "B"), {});
});

test("drop moves in either direction, respects hidden tabs and rejects invalid drops", () => {
  const rows = [tabs[0], tabs[2]];
  assert.deepEqual(insertion(rows, 0, STEP * 2 - 2), { id: "C", index: 3, after: true });
  assert.deepEqual(insertion(rows, 1, 1), { id: "A", index: 1, after: false });
  for (const y of [-1, 5, STEP, STEP * 2]) assert.equal(insertion(rows, 0, y), null);
});

test("working or blocked quests lose manual marks without affecting idle siblings", () => {
  const saved = { ...marks, B: { machine: null, manual: true } };
  for (const status of ["working", "blocked"]) {
    const tab = { ...tabs[0], status };
    const list = [{ tabs: [tab, tabs[1]] }];
    const agents = [{ tab: "A", status }];
    assert.equal(canMarkUnread(tab, []), false);
    assert.equal(canMarkUnread(tabs[0], agents), false);
    assert.equal(unread(tab, agents, saved), false);
    assert.equal(canMarkUnread(tabs[1], agents), true);
    assert.equal(canMarkUnread({ id: "shell", status: null }, agents), true);
    const next = reconcile(saved, list, agents, ready, "C", "C");
    assert.deepEqual(next, { B: saved.B });
    assert.equal(unread(tabs[0], [], next), false);
  }
});

test("mixed quests retain native reminders, then show the remaining active state", () => {
  for (const status of ["working", "blocked"]) {
    const tab = { ...tabs[0], status: status === "working" ? "done" : "blocked" };
    const agents = [{ tab: "A", status }, { tab: "A", address: "t2", status: "done", since: 1 }];
    assert.equal(canMarkUnread(tab, agents), false);
    const next = reconcile(marks, [{ tabs: [tab] }], agents, ready, "C", "C");
    assert.deepEqual(next, {});
    assert.equal(unread(tab, agents, next), true);
    const ack = { A: { machine: null, read: completion(tab, agents) } };
    assert.equal(unread(tab, agents, ack), false);
    assert.equal(questStatus(tab.status, false, agents), status);
    assert.equal(reconcile(ack, [{ tabs: [tab] }], agents, ready, "C", "C"), ack);
  }
});
