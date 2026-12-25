import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { at, columns, compileTilePrompt, dayKey, endOf, eventsOn, tasksInOrder, TILE_CATALOG, TILE_EXAMPLE_NOW, TILE_SIZES, TILE_TYPES, tileAdvice, tileToMarkdown, upcoming, validateRefresh, validateTile } from "../src/tiles/index.js";

const now = at(TILE_EXAMPLE_NOW);

describe("tile data", () => {
  it("accepts its own examples unchanged, and says what every size shows", () => {
    for (const type of TILE_TYPES) {
      const spec = TILE_CATALOG[type];
      assert.equal(spec.type, type);
      assert.deepEqual(JSON.parse(JSON.stringify(validateTile(spec.example))), JSON.parse(JSON.stringify(spec.example)), type);
      assert.ok(spec.sizes.includes(spec.startsAt), type);
      for (const view of [...TILE_SIZES, "full"] as const) assert.ok(spec.views[view].length > 5, `${type} ${view}`);
      assert.ok(tileToMarkdown(spec.example).length > 5, type);
    }
  });

  it("repairs what a model often gets slightly wrong", () => {
    const list = validateTile({ type: "list", items: [{ title: " Casa do Rio ", value: 2150, detail: "" }, { id: "a", title: "One" }, { id: "a", title: "Two" }] });
    assert.deepEqual(list, { type: "list", items: [{ id: "row-1", title: "Casa do Rio", value: "2150", detail: undefined }, { id: "a", title: "One" }, { id: "row-3", title: "Two" }] });
    const tasks = validateTile({ type: "tasks", items: [{ title: "Call", due: "2026-12-24T09:00", who: null }] });
    assert.ok(tasks.type === "tasks");
    assert.deepEqual([tasks.items[0]?.status, tasks.items[0]?.due, tasks.items[0]?.who], ["todo", "2026-12-24", undefined]);
    const chart = validateTile({ type: "chart", label: "Steps", points: [1, null, "3,200", { label: "Thu", value: 4 }] });
    assert.ok(chart.type === "chart");
    assert.deepEqual(chart.points.map(point => point.value), [1, null, 3200, 4]);
    const goals = validateTile({ type: "progress", items: [{ title: "Slides", progress: 1.4 }, { title: "Venue" }] });
    assert.ok(goals.type === "progress");
    assert.deepEqual(goals.items.map(item => item.progress), [1, undefined]);
  });

  it("refuses the rest and names the field", () => {
    for (const [input, reason] of [
      [{ type: "page" }, /one of list, tasks/], [null, /one of list, tasks/],
      [{ type: "tasks", items: [{ title: "Call", due: "2026-02-31" }] }, /items\.0\.due: Write a day/],
      [{ type: "calendar", events: [{ title: "Call", start: "tomorrow" }] }, /events\.0\.start: Write a time/],
      [{ type: "chart", label: "Steps", points: [null, null] }, /points: Give at least one number/],
      [{ type: "tasks", items: [{ title: "Call", status: "later" }] }, /items\.0\.status/],
    ] as const) assert.throws(() => validateTile(input), reason);
  });

  it("keeps only the fields it knows, so a link or markup cannot ride along", () => {
    const inbox = validateTile({ type: "inbox", href: "https://example.com", messages: [{ from: "Maya", subject: "Hi", html: "<img>", url: "https://example.com" }] });
    assert.doesNotMatch(JSON.stringify(inbox), /href|html|url|example\.com/);
  });

  it("limits rows and text", () => {
    const list = validateTile({ type: "list", items: Array.from({ length: 500 }, (_, index) => ({ title: `${index} ${"x".repeat(900)}` })) });
    assert.ok(list.type === "list");
    assert.equal(list.items.length, 200);
    assert.equal(list.items[0]?.title.length, 300);
  });
});

describe("tile time", () => {
  const { events } = TILE_CATALOG.calendar.example;

  it("keeps a day without a time on that day", () => {
    assert.equal(dayKey(at("2026-12-25")), "2026-12-25");
    assert.deepEqual(eventsOn(events, at("2026-12-25")).map(event => event.title), ["Christmas Day"]);
    assert.equal(eventsOn(events, at("2026-12-26")).length, 0);
  });

  it("shows an event on every day it touches", () => {
    const night = [{ id: "n", title: "Night train", start: "2026-12-23T22:00", end: "2026-12-24T07:00" }, { id: "w", title: "Offsite", start: "2026-12-23", end: "2026-12-25" }];
    assert.deepEqual(["2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26"].map(day => eventsOn(night, at(day)).map(event => event.id).join()), ["w,n", "w,n", "w", ""]);
  });

  it("finds what is next, and an all-day event only when nothing has a time", () => {
    assert.equal(upcoming(events, now)[0]?.title, "Launch review");
    assert.equal(upcoming(events, at("2026-12-23T11:00"))[0]?.title, "Launch review");
    assert.equal(upcoming([{ id: "d", title: "Holiday", start: "2026-12-23" }, { id: "t", title: "Call", start: "2026-12-24T09:00" }], now)[0]?.title, "Call");
  });

  it("puts events that overlap side by side and lets the next one have the full width", () => {
    const laid = columns(eventsOn(events, now));
    assert.deepEqual(laid.map(({ event, column, of }) => `${event.title} ${column}/${of}`), ["Launch review 0/1", "Lunch with Devon 0/1", "Board prep 0/2", "Design sync 1/2"]);
  });

  it("gives an event without an end half an hour", () => {
    const start = "2026-12-23T10:00";
    assert.equal(endOf({ id: "a", title: "a", start }).getTime() - at(start).getTime(), 30 * 60_000);
    assert.equal(endOf({ id: "a", title: "a", start, end: "2026-12-23T09:00" }).getTime() - at(start).getTime(), 30 * 60_000);
  });

  it("orders open work by day and puts finished work last", () => {
    assert.deepEqual(tasksInOrder(TILE_CATALOG.tasks.example.items).map(item => item.id), ["t1", "t2", "t3", "t4", "t5", "t6"]);
  });
});

it("says what would read badly before it is saved, and has nothing to say about its own examples", () => {
  for (const type of TILE_TYPES) assert.deepEqual(tileAdvice(TILE_CATALOG[type].example), [], type);
  const bars = (labels: string[], more = {}) => tileAdvice(validateTile({ type: "chart", label: "Last night", bars: true, points: labels.map(label => ({ label, value: 5 })), ...more }));
  assert.match(bars(["Nova score", "Pulse (bpm)", "Drift (ms)"]).join(), /different units.*stats tile/);
  assert.match(bars(["Score", "Pulse (bpm)"]).join(), /different units/);
  assert.deepEqual(bars(["Mon (min)", "Tue (min)"]), []);
  assert.match(bars(["Mon", "Tue"], { value: "81 Nova · 84 Summit" }).join(), /value .*one short figure/);
  assert.match(bars(["Mon"], { label: "May 3 · Pulse 52 bpm · Drift 31/44 ms · Core 0.9/1.4h · Rest 1.5/1.7h" }).join(), /label .*a few words/);
  assert.match(tileAdvice({ type: "stats", items: [{ id: "a", label: "Sleep", value: "7 h 12" }, { id: "b", label: "Scores", value: "81 in Nova and 84 in Summit" }] }).join(), /items\.1\.value/);
});

it("knows how often each type can be brought up to date", () => {
  for (const type of TILE_TYPES) {
    const { repeats, refresh } = TILE_CATALOG[type];
    assert.ok(repeats.includes("manual"), `${type} can be left alone`);
    assert.deepEqual(validateRefresh(type, refresh), refresh, type);
  }
  assert.deepEqual(validateRefresh("stats", { every: "daily", more: 1 }), { every: "daily", at: "07:00" });
  assert.deepEqual(validateRefresh("chart", { every: "weekly", at: "18:30", on: 5 }), { every: "weekly", at: "18:30", on: 5 });
  assert.deepEqual(validateRefresh("list", { every: "hourly", at: "18:30" }), { every: "hourly" });
  for (const [type, input, reason] of [["file", { every: "hourly" }, /manual, daily/], ["list", null, /manual, hourly/], ["list", { every: "daily", at: "25:00" }, /07:00/], ["list", { every: "weekly", on: 7 }, /weekday/]] as const) assert.throws(() => validateRefresh(type, input), reason);
});

it("writes the assistant's instructions from the catalog", () => {
  const all = compileTilePrompt();
  for (const type of TILE_TYPES) assert.match(all, new RegExp(`^- ${type}: `, "m"));
  assert.doesNotMatch(compileTilePrompt(["tasks"]), /^- inbox/m);
});
