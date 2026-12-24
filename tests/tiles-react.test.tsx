import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { JSDOM } from "jsdom";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { TileFace, TileHost, TileView } from "../src/react/tiles/index.js";
import { at, TILE_CATALOG, TILE_EXAMPLE_NOW, TILE_SIZES, TILE_TYPES } from "../src/tiles/index.js";

let dom: JSDOM;
let root: Root;
beforeEach(() => {
  dom = new JSDOM("<!doctype html><div id='root'></div>", { url: "http://localhost/" });
  const { window } = dom;
  Object.assign(globalThis, { window, document: window.document, HTMLElement: window.HTMLElement, Element: window.Element, Node: window.Node, requestAnimationFrame: (run: () => void) => { run(); return 0; }, CSS: { escape: (text: string) => text }, DOMRect: class { constructor(public x = 0, public y = 0, public width = 0, public height = 0) {} }, IS_REACT_ACT_ENVIRONMENT: true });
  root = createRoot(window.document.getElementById("root") as HTMLElement);
});
afterEach(() => { act(() => root.unmount()); dom.window.close(); });

const render = (node: ReactNode) => act(() => root.render(<TileHost now={at(TILE_EXAMPLE_NOW)} locale="en-GB">{node}</TileHost>));
const text = () => dom.window.document.body.textContent ?? "";
const all = (query: string) => [...dom.window.document.querySelectorAll<HTMLElement>(query)];
const press = (name: string) => {
  const button = all("button").find(node => (node.getAttribute("aria-label") ?? node.textContent ?? "").startsWith(name));
  assert.ok(button, `Missing ${name}`);
  act(() => button.click());
};
const example = TILE_CATALOG;

describe("tile faces", () => {
  it("draws every type at every size with its name", () => {
    for (const type of TILE_TYPES) for (const size of TILE_SIZES) {
      render(<TileFace content={example[type].example} size={size} name="My tile" />);
      assert.match(text(), /My tile/, `${type} ${size}`);
      assert.equal(all(`.uc-face[data-type="${type}"]`).length, 1, `${type} ${size}`);
    }
  });

  it("keeps the rows the catalog promises", () => {
    const rows = (type: "list" | "tasks" | "inbox" | "progress", size: "medium" | "wide" | "large") => { render(<TileFace content={example[type].example} size={size} name="x" />); return all(".uc-rows li").length; };
    assert.deepEqual([rows("list", "medium"), rows("list", "wide"), rows("list", "large")], [3, 3, 4]);
    assert.match(text(), /^(?!.*in all)/);
    assert.deepEqual([rows("tasks", "medium"), rows("tasks", "large")], [3, 5]);
    assert.deepEqual([rows("inbox", "wide"), rows("inbox", "large")], [3, 4]);
    rows("list", "medium");
    assert.match(text(), /4 in all/);
  });

  it("shows tasks as a small board when it is wide", () => {
    render(<TileFace content={example.tasks.example} size="wide" name="Tasks" />);
    assert.deepEqual(all(".uc-lanes-mini p").map(node => node.textContent), ["To do 4", "Doing 1", "Done 1"]);
  });

  it("says when the next event starts, and what a clear calendar means", () => {
    render(<TileFace content={example.calendar.example} size="medium" name="Calendar" />);
    assert.match(text(), /10:30.*Launch review.*in 24 min.*Room 4B/);
    render(<TileFace content={{ type: "calendar", events: [] }} size="medium" name="Calendar" />);
    assert.match(text(), /Nothing planned/);
  });

  it("says in words what a mark or a bar shows", () => {
    const heard = () => all(".uc-rows .uc-hidden").map(node => node.textContent);
    render(<TileFace content={{ type: "progress", items: [{ id: "a", title: "Venues", progress: 0.4 }, { id: "b", title: "Slides" }] }} size="medium" name="Goals" />);
    assert.deepEqual(heard(), [", 40%"]);
    render(<TileFace content={{ type: "tasks", items: [{ id: "a", title: "Call", status: "todo" }, { id: "b", title: "Book", status: "doing" }, { id: "c", title: "Pay", status: "done" }] }} size="medium" name="Tasks" />);
    assert.deepEqual(heard().toSorted(), [", Doing", ", Done"]);
  });

  it("reads only one of the faces that take turns", () => {
    render(<TileFace content={example.inbox.example} size="medium" name="Inbox" />);
    assert.equal(all(".uc-peek > div").length, 3);
    assert.equal(all(".uc-peek > div:not([aria-hidden])").length, 1);
  });

  it("draws text as text", () => {
    render(<TileFace content={{ type: "note", title: "<b>Hi</b>", text: "<img src=x onerror=alert(1)>" }} size="large" name="Note" />);
    assert.equal(all("img, .uc-face b").length, 0);
  });

  it("plays only when the page gives it a player", () => {
    let pressed = 0;
    render(<TileFace content={example.audio.example} size="wide" name="Brief" />);
    assert.equal(all("button").length, 0);
    render(<TileFace content={example.audio.example} size="wide" name="Brief" player={{ playing: false, played: 0, onToggle: () => pressed++ }} />);
    press("Play");
    assert.equal(pressed, 1);
  });
});

describe("tile pages", () => {
  it("shows the same tasks as a list, a board and days", () => {
    const seen: string[] = [];
    render(<TileView content={example.tasks.example} onView={view => seen.push(view)} />);
    assert.deepEqual(all(".uc-lane h3").map(node => node.textContent), ["To do 4", "Doing 1", "Done 1"]);
    press("Days");
    assert.deepEqual(all(".uc-lane h3").map(node => node.textContent?.replace(/ \d+$/, "")), ["Today", "Tomorrow", "Fri", "Sat", "Sun", "Later", "No date"]);
    press("List");
    assert.deepEqual(all(".uc-lane").map(node => node.getAttribute("aria-label")), ["Launch", "Lisbon offsite", "Board"]);
    assert.equal(all(".uc-task").length, 6);
    assert.deepEqual(seen, ["days", "list"]);
  });

  it("only offers to change tasks when the page can save them", () => {
    render(<TileView content={example.tasks.example} />);
    assert.equal(all("select, [role=checkbox]").length, 0);
    const changes: string[] = [];
    render(<TileView content={example.tasks.example} onStatus={(id, status) => changes.push(`${id} ${status}`)} />);
    press("Send Maya");
    press("Compare flights");
    assert.deepEqual(changes, ["t1 done", "t6 todo"]);
    assert.equal(all("[role=checkbox]")[4]?.getAttribute("aria-checked"), "mixed");
  });

  it("moves a card to the lane it is dropped on", () => {
    const changes: string[] = [];
    render(<TileView content={example.tasks.example} onStatus={(id, status) => changes.push(`${id} ${status}`)} />);
    const drop = (lane: number, id: string) => { const event = Object.assign(new dom.window.Event("drop", { bubbles: true, cancelable: true }), { dataTransfer: { getData: () => id } }); act(() => { all(".uc-lane")[lane]?.dispatchEvent(event); }); };
    drop(1, "t2");
    drop(0, "t3"); // already there
    drop(2, "from another page");
    assert.deepEqual(changes, ["t2 doing"]);
  });

  it("filters an inbox, opens a message and comes back to it", () => {
    render(<TileView content={example.inbox.example} messageBy={message => `${message.id}@example.test`} messageActions={message => <button type="button">Answer {message.from}</button>} />);
    press("Needs a reply");
    assert.equal(all(".uc-inbox-list li").length, 2);
    act(() => all("[data-message=m2]")[0]?.click());
    assert.equal(all(".uc-inbox[data-reading]").length, 1);
    assert.match(all(".uc-reader")[0]?.textContent ?? "", /Casa do Rio is free.*m2@example\.test · .*Answer Inês Duarte.*They can hold it/, "what can be done comes before a text that may be long");
    press("Back to the list");
    assert.equal(all(".uc-inbox[data-reading]").length, 0);
  });

  it("leaves the text of an open message to the host, and hides filters that find nothing", () => {
    const read: string[] = [];
    const messages = [{ id: "a", from: "Ana", subject: "Dinner", preview: "Eight?" }, { id: "b", from: "Tomás", subject: "Notes" }];
    render(<TileView content={{ type: "inbox", messages }} messageBody={message => { read.push(message.id); return <p>Full text of {message.subject}</p>; }} />);
    assert.deepEqual(read, [], "nothing is read before it is opened");
    assert.ok(!text().includes("Needs a reply") && !text().includes("Unread"));
    act(() => all("[data-message=a]")[0]?.click());
    assert.deepEqual([...new Set(read)], ["a"]);
    assert.match(all(".uc-reader")[0]?.textContent ?? "", /Full text of Dinner/);
  });

  it("colors events by calendar when there are several, and sets apart what is over", () => {
    const events = [
      { id: "a", title: "Standup", start: "2026-12-23T08:00", end: "2026-12-23T08:30", tag: "Work" }, { id: "b", title: "Review", start: "2026-12-23T15:00", tag: "Work" },
      { id: "c", title: "Dentist", start: "2026-12-24T16:00", tag: "Home" },
    ];
    const look = () => all(".uc-event").map(node => [node.textContent?.match(/^[A-Z][a-z]+/)?.[0], node.dataset.shade, node.dataset.over]);
    render(<TileView content={{ type: "calendar", events }} />);
    assert.deepEqual(look(), [["Standup", "1", "true"], ["Review", "1", undefined], ["Dentist", "0", undefined]]);
    assert.deepEqual(all(".uc-calendars li").map(node => node.textContent), ["Home", "Work"]);
    press("Dentist");
    assert.match(all("[role=status]")[0]?.textContent ?? "", /Home$/, "color is never the only sign");
    render(<TileView content={{ type: "calendar", events: events.slice(0, 2) }} />);
    assert.equal(all(".uc-calendars li").length, 0);
    assert.ok(look().every(([, shade]) => shade === undefined));
  });

  it("goes from a month to a day, and says what an event is", () => {
    render(<TileView content={example.calendar.example} />);
    assert.equal(all(".uc-day").length, 7);
    press("Launch review");
    assert.match(all("[role=status]")[0]?.textContent ?? "", /Launch review.*Today · 10:30 – 11:30 · Room 4B/);
    press("Month");
    assert.equal(all(".uc-month > button").length, 35);
    press("Thursday 24 December");
    assert.equal(all(".uc-day").length, 1);
    assert.match(text(), /Supplier call/);
    press("Next");
    assert.match(all(".uc-tools h3")[0]?.textContent ?? "", /Friday 25 December/);
  });

  it("ticks several messages, and opens one without ticking it", () => {
    const messages = ["a", "b", "c", "d"].map(id => ({ id, from: "Ana", subject: `Dinner ${id}` }));
    let chosen: string[] = [];
    const opened: (string | undefined)[] = [];
    const draw = () => render(<TileView content={{ type: "inbox", messages }} chosen={chosen} onChosen={ids => { chosen = ids; }} onPick={id => opened.push(id)} messageBody={() => null} />);
    const click = (query: string, held: object = {}) => { act(() => { all(query)[0]?.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true, ...held })); }); draw(); };
    draw();
    assert.equal(all(".uc-tick")[1]?.getAttribute("aria-label"), "Choose Ana, Dinner b");
    click("li:nth-child(1) .uc-tick");
    click("li:nth-child(3) .uc-tick", { shiftKey: true });
    assert.deepEqual(chosen, ["a", "b", "c"], "Shift ticks everything in between");
    click("[data-message=b]", { metaKey: true });
    assert.deepEqual([chosen, opened], [["a", "c"], []]);
    assert.deepEqual([all(".uc-all")[0]?.textContent, all(".uc-all")[0]?.getAttribute("aria-checked")], ["2 chosen", "mixed"]);
    assert.deepEqual(all(".uc-tick").map(node => node.getAttribute("aria-checked")), ["true", "false", "true", "false"]);
    click("[data-message=d]");
    assert.deepEqual([chosen, opened], [["a", "c"], ["d"]]);
    act(() => { all(".uc-inbox")[0]?.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
    assert.deepEqual(chosen, [], "Escape lets go of the ticks before it closes the message");
    draw();
    click(".uc-all");
    assert.equal(chosen.length, 4);
    click(".uc-all");
    assert.equal(chosen.length, 0);
    render(<TileView content={{ type: "inbox", messages }} />);
    assert.equal(all(".uc-tick").length, 0);
  });

  it("says which event is chosen or opened, which days are in view, and where there is room", () => {
    const said: unknown[] = [], ranges: string[] = [];
    const day = (date: Date) => `${date.getMonth() + 1}/${date.getDate()}`;
    const onRange = (from: Date, to: Date) => ranges.push(`${day(from)}-${day(to)}`);
    const event = { id: "a", title: "Standup", start: "2026-12-23T08:00", end: "2026-12-23T08:30" };
    render(<TileView content={{ type: "calendar", events: [event] }} tools={<button type="button">New event</button>} onRange={onRange} onPick={id => said.push(["pick", id])} onOpen={id => said.push(["open", id])} onCreate={start => said.push(["free", start.getHours(), start.getMinutes()])} eventActions={({ title }) => <button type="button">Change {title}</button>} />);
    const fire = (node: Element | undefined, type: string, detail: number) => act(() => { node?.dispatchEvent(new dom.window.MouseEvent(type, { bubbles: true, detail })); });
    const [button] = all(".uc-event");
    fire(button, "click", 1);
    fire(button, "click", 2);
    fire(button, "dblclick", 2);
    assert.deepEqual(said.splice(0), [["pick", "a"], ["pick", "a"], ["open", "a"]], "the second click of a double click does not let go of the event");
    assert.match(text(), /New event.*Change Standup/);
    fire(all(".uc-day")[0], "dblclick", 2);
    assert.deepEqual(said.splice(0), [["free", 8, 0]]);
    press("Month");
    press("Next");
    assert.deepEqual(ranges, ["12/21-12/28", "11/30-1/4", "12/28-2/1"]);
    assert.deepEqual(said.splice(0), [["pick", undefined]]);
  });

  it("chooses a task by its text and opens its details", () => {
    const said: unknown[] = [];
    render(<TileView content={example.tasks.example} onStatus={() => said.push("status")} onPick={id => said.push(id)} onOpen={id => said.push(`open ${id}`)} />);
    const [first] = all("button.uc-task-text");
    act(() => first?.click());
    assert.equal(all("button.uc-task-text")[0]?.getAttribute("aria-pressed"), "true");
    act(() => first?.click());
    press("Details of ");
    assert.deepEqual(said, [said[0], undefined, said[0], `open ${said[0]}`], "an opened task is chosen too");
  });

  it("gives every chart its numbers in a table", () => {
    render(<TileView content={example.chart.example} />);
    assert.equal(all("tr").length, 6);
    assert.match(all("tr")[5]?.textContent ?? "", /Dec14.2/);
  });
});
