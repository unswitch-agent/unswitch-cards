import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { JSDOM } from "jsdom";
import { act, type ReactNode, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { TileDayField, type TileFaces, TileFace, TileHost, TileSides, TileView, useLiveTiles } from "../src/react/tiles/index.js";
import { at, type InboxMessage, TILE_CATALOG, TILE_EXAMPLE_NOW, TILE_SIZES, TILE_TYPES } from "../src/tiles/index.js";

let dom: JSDOM;
let root: Root;
beforeEach(() => {
  dom = new JSDOM("<!doctype html><div id='root'></div>", { url: "http://localhost/" });
  const { window } = dom;
  Object.assign(globalThis, { window, document: window.document, AbortController: window.AbortController, CustomEvent: window.CustomEvent, HTMLElement: window.HTMLElement, Element: window.Element, Node: window.Node, requestAnimationFrame: (run: () => void) => { run(); return 0; }, CSS: { escape: (text: string) => text }, DOMRect: class { constructor(public x = 0, public y = 0, public width = 0, public height = 0) {} }, IS_REACT_ACT_ENVIRONMENT: true });
  root = createRoot(window.document.getElementById("root") as HTMLElement);
});
afterEach(() => { act(() => root.unmount()); dom.window.close(); });

const render = (node: ReactNode) => act(() => root.render(<TileHost now={at(TILE_EXAMPLE_NOW)} locale="en-GB">{node}</TileHost>));
const text = () => dom.window.document.body.textContent ?? "";
const all = <T extends HTMLElement = HTMLElement>(query: string) => [...dom.window.document.querySelectorAll<T>(query)];
/** The side that is in view and read aloud. */
const front = () => all(".uc-face[data-now]")[0]?.textContent ?? "";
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
      assert.equal(all(`.uc-face[data-type="${type}"][data-now]:not([aria-hidden])`).length, 1, `${type} ${size}`);
      assert.equal(all(".uc-face").length, all(".uc-face[data-back][aria-hidden=true]").length + 1, "a back is never read aloud");
      // A recording keeps its button where it is, and a short note or a file with room for its line has nothing more to say.
      if (!["audio", "note", "file"].includes(type)) assert.ok(all(".uc-face").length > 1 || size === "large", `${type} ${size} has a back`);
      assert.ok(all(".uc-face").length <= 2, `${type} ${size} has one back at most`);
    }
  });

  it("shows what it is on both sides, at every size", () => {
    for (const type of TILE_TYPES) for (const size of TILE_SIZES) {
      render(<TileFace content={example[type].example} size={size} name="My tile" />);
      for (const face of all(".uc-face")) {
        assert.equal(face.querySelector(".uc-called > span")?.textContent, "My tile", `${type} ${size}`);
        assert.equal(face.querySelectorAll(".uc-called > i svg").length, size === "small" && !face.dataset.back ? 0 : 1, `${type} ${size}: a small front has its icon above the name`);
      }
    }
    render(<TileFace content={example.today.example} size="wide" name="Brief" icon={<b>own</b>} />);
    assert.deepEqual(all(".uc-called > i").map(node => node.textContent), ["own", "own"], "a host can bring its own");
  });

  it("counts the same thing at every size, and only what is left to do", () => {
    // A tile of its own each time. One that got new mail would turn to it.
    let drawn = 0;
    const number = (content: Parameters<typeof TileFace>[0]["content"]) => TILE_SIZES.map(size => { render(<TileFace key={drawn++} content={content} size={size} name="x" />); return all("[data-now] :is(.uc-count, .uc-big)")[0]?.textContent; });
    const task = (id: string, status: "todo" | "doing" | "done", due?: string) => ({ id, title: id, status, ...(due ? { due } : {}) });
    const mail = (id: string, more: object = {}) => ({ id, from: id, subject: "Hi", ...more });
    assert.deepEqual(number(example.tasks.example), ["1", "1", "1", "1"]);
    assert.deepEqual(number({ type: "tasks", items: [task("a", "todo", "2026-12-20"), task("b", "doing", "2026-12-23"), task("c", "todo", "2026-12-30"), task("d", "done", "2026-12-23")] }), ["2", "2", "2", "2"], "what is late counts too");
    assert.deepEqual(number({ type: "tasks", items: [task("a", "todo"), task("b", "todo"), task("c", "done")] }), ["2", "2", "2", "2"], "without days it is what is open");
    assert.deepEqual(number({ type: "tasks", items: [task("a", "todo", "2026-12-30")] }), [undefined, undefined, undefined, undefined]);
    assert.match(front(), /Nothing due today/);
    assert.deepEqual(number(example.inbox.example), ["2", "2", "2", "2"], "needs a reply");
    assert.deepEqual(number({ type: "inbox", messages: [mail("a", { unread: true }), mail("b", { unread: true }), mail("c")] }), ["2", "2", "2", "2"], "or not read yet");
    assert.deepEqual(number({ type: "inbox", messages: [mail("a")] }), [undefined, undefined, undefined, undefined]);
    for (const type of ["list", "calendar", "progress"] as const) {
      render(<TileFace content={example[type].example} size="small" name="x" />);
      assert.equal(all(".uc-count").length, 0, `${type}: how much there is of it is nothing to do`);
    }
    render(<TileFace content={{ type: "progress", items: [{ id: "a", title: "Venues", progress: 0.4 }] }} size="small" name="x" />);
    assert.equal(all(".uc-count")[0]?.textContent, "40%", "one goal has one figure");
    render(<TileFace content={{ type: "list", items: [{ id: "a", title: "Milk", done: false }, { id: "b", title: "Rice", done: true }] }} size="small" name="x" />);
    assert.equal(all(".uc-count")[0]?.textContent, "1");
  });

  it("keeps the rows the catalog promises", () => {
    const rows = (type: "list" | "tasks" | "inbox" | "progress", size: "medium" | "wide" | "large") => { render(<TileFace content={example[type].example} size={size} name="x" />); return all("[data-now] .uc-rows li").length; };
    assert.deepEqual([rows("list", "medium"), rows("list", "wide"), rows("list", "large")], [3, 3, 4]);
    assert.match(front(), /^(?!.*in all)/);
    assert.deepEqual([rows("inbox", "wide"), rows("inbox", "large")], [2, 4]);
    assert.match(front(), /^2To reply.*Maya Okafor.*Inês Duarte.*Northstar.*Devon Reyes/, "those that wait come first");
    assert.match(all(".uc-face[data-back]")[0]?.textContent ?? "", /Maya Okafor.*Runway number before the review.*Can you confirm/, "the first of them is open on the back");
    rows("list", "medium");
    assert.match(front(), /4 in all/);
  });

  it("shows several measures, each with its own unit", () => {
    render(<TileFace content={example.stats.example} size="medium" name="Sleep" />);
    assert.match(front(), /^82Sleep score\+6Sleep4 in all$/);
    assert.match(all(".uc-face[data-back]")[0]?.textContent ?? "", /^Pulse54 bpm.*Deep sleep48 min/);
    render(<TileFace content={example.stats.example} size="wide" name="Sleep" />);
    assert.deepEqual([all(".uc-stats li").length, all("[data-back] .uc-rows li").length], [3, 1]);
    render(<TileFace content={example.stats.example} size="large" name="Sleep" />);
    assert.deepEqual([all(".uc-stats li").length, all(".uc-stats .uc-spark").length], [4, 4]);
    assert.deepEqual(all("[data-now] .uc-change").map(node => [node.textContent, node.dataset.to, node.dataset.good]), [["+6", "up", "true"], ["+2 bpm", "up", "false"]], "the arrow follows the number, the color says if it is welcome");
    render(<TileView content={example.stats.example} />);
    assert.match(text(), /Deep sleep48 minThe goal is 1 h/);
  });

  it("names bars beside them when the names are long, and never names two points that could touch", () => {
    const bars = (labels: string[]) => ({ type: "chart" as const, label: "Hours", bars: true, points: labels.map((label, value) => ({ label, value })) });
    render(<TileFace content={bars(["Launch", "Lisbon offsite", "Hiring plan"])} size="wide" name="x" />);
    assert.deepEqual(all(".uc-bars li").map(node => node.textContent), ["Launch0", "Lisbon offsite1", "Hiring plan2"]);
    render(<TileFace content={bars(["Mon", "Tue", "Wed"])} size="wide" name="x" />);
    assert.deepEqual(all(".uc-ticks span").map(node => node.textContent), ["Mon", "Tue", "Wed"]);
    render(<TileFace content={{ ...bars(Array.from({ length: 30 }, (_, day) => `Day ${day}`)), bars: false }} size="large" name="x" />);
    const at = all(".uc-ticks span").map(node => Number(/\d+/.exec(node.textContent ?? "")));
    assert.ok(at.length > 2 && at.length < 8 && at.at(-1) === 29, String(at));
    assert.equal(new Set(at.slice(1).map((day, index) => day - (at[index] ?? 0))).size, 1, "evenly spread");
  });

  it("makes a long figure smaller, so its label and name keep their place", () => {
    const room = (value: string) => { render(<TileFace content={{ type: "number", value, label: "Sleep" }} size="medium" name="x" />); return Number(all(".uc-big")[0]?.style.getPropertyValue("--uc-len")); };
    assert.ok(room("81 Nova · 84 Summit") > 3 * room("84"));
    assert.equal(all(".uc-body .uc-name").length, 0, "the name is outside what can be cut off");
  });

  it("draws the work beside its number where there is room", () => {
    const boxes = () => all("[data-now] .uc-week > div").map(node => node.querySelectorAll("i").length);
    render(<TileFace content={example.tasks.example} size="wide" name="Tasks" />);
    assert.deepEqual(boxes(), [1, 2, 0, 0, 0, 1, 0], "a column for each day, a box for each task");
    assert.match(all(".uc-face[data-back]")[0]?.textContent ?? "", /^Send Maya the runway number/);
    render(<TileFace content={{ type: "tasks", items: [{ id: "a", title: "Call", status: "todo" }, { id: "b", title: "Pay", status: "done" }] }} size="wide" name="Tasks" />);
    assert.deepEqual(all("[data-now] .uc-week > div").map(node => node.textContent), ["To do1", "Doing0", "Done1"]);
    render(<TileFace content={example.tasks.example} size="large" name="Tasks" />);
    assert.deepEqual(all("[data-now] .uc-board p").map(node => node.textContent), ["To do 4", "Doing 1", "Done 1"]);
    render(<TileFace content={example.today.example} size="large" name="Brief" />);
    assert.equal(all("[data-now] .uc-dayline i").length, 4);
  });

  it("keeps a brief to its headline and two lines, with the rest on the back", () => {
    const brief = (more: object) => { render(<TileFace content={{ type: "today", headline: "Two answers", ...more }} size="wide" name="Brief" />); return all(".uc-face").map(node => node.querySelector(".uc-body")?.textContent); };
    const long = "Maya is waiting. ".repeat(12).trim();
    assert.deepEqual(brief({ text: "Maya is waiting." }), ["Two answersMaya is waiting."]);
    assert.deepEqual(brief({ text: long }), [`Two answers${long}`, long]);
    assert.equal(all("[data-now] .uc-text[data-lines='2']").length, 1);
    assert.deepEqual(brief({ text: "Short.", tasks: [{ id: "a", title: "Call", status: "todo" }] }), ["Two answersShort.", "Call"]);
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
    render(<TileFace content={{ type: "tasks", items: [{ id: "a", title: "Call", status: "todo" }, { id: "b", title: "Book", status: "doing" }, { id: "c", title: "Pay", status: "done" }] }} size="wide" name="Tasks" />);
    assert.deepEqual(heard(), [", Doing"]);
  });

  it("says that nothing is left, and that there is nothing to show", () => {
    render(<TileFace content={{ type: "inbox", messages: [{ id: "a", from: "Maya", subject: "Hi" }] }} size="medium" name="Inbox" />);
    assert.match(front(), /All caught up/);
    render(<TileFace content={{ type: "tasks", items: [{ id: "a", title: "Pay", status: "done" }] }} size="wide" name="Tasks" />);
    assert.match(front(), /All done/);
    render(<TileFace content={{ type: "tasks", items: [] }} size="wide" name="Tasks" />);
    assert.match(front(), /Nothing here/);
  });

  describe("turning over", () => {
    const rest = { id: "a", body: "Front" }, sides: TileFaces = [rest, { id: "b", body: "Back" }];
    function Wall({ sides, news }: { sides: TileFaces; news?: { id: string; side: string } }) {
      const wall = useRef<HTMLDivElement>(null);
      useLiveTiles(wall);
      return <div ref={wall}><div className="uc-tile"><TileSides size="medium" type="note" sides={sides} news={news} /></div></div>;
    }
    const motion = (reduced: boolean) => {
      Object.assign(globalThis, { matchMedia: () => ({ matches: reduced }) });
      Object.defineProperty(dom.window.document, "hidden", { configurable: true, value: false });
    };

    it("shows its back for a while, and always the same one", context => {
      motion(false);
      context.mock.timers.enable({ apis: ["setInterval", "setTimeout"] });
      render(<Wall sides={sides} />);
      const seen = [front()];
      for (let second = 0; second < 60; second++) { act(() => context.mock.timers.tick(1_000)); if (front() !== seen.at(-1)) seen.push(front()); }
      assert.deepEqual(seen.slice(0, 5), ["Front", "Back", "Front", "Back", "Front"]);
      assert.equal(all("[aria-hidden]:not([data-back])").length, 0, "the front is read aloud whatever is in view");
      render(<Wall sides={[rest]} />);
      assert.equal(front(), "Front", "a side that is gone leaves the front");
    });

    it("lets a few tiles of a wall turn at a time, and every one of them in the end", context => {
      motion(false);
      context.mock.timers.enable({ apis: ["setInterval", "setTimeout"] });
      function Many() {
        const wall = useRef<HTMLDivElement>(null);
        useLiveTiles(wall);
        return <div ref={wall}>{Array.from({ length: 15 }, (_, index) => <div key={index} className="uc-tile"><TileSides size="medium" type="note" sides={sides} /></div>)}</div>;
      }
      render(<Many />);
      const turned = new Set<number>();
      let most = 0;
      for (let second = 0; second < 75; second++) {
        act(() => context.mock.timers.tick(1_000));
        const backs = all(".uc-tile").flatMap((tile, index) => tile.querySelector("[data-now]")?.textContent === "Back" ? [index] : []);
        most = Math.max(most, backs.length);
        for (const index of backs) turned.add(index);
      }
      assert.deepEqual([most, turned.size], [3, 15]);
    });

    it("turns at once to what is new, and not at all for someone who wants less motion", context => {
      motion(false);
      context.mock.timers.enable({ apis: ["setInterval", "setTimeout"] });
      render(<Wall sides={sides} news={{ id: "1", side: "b" }} />);
      assert.equal(front(), "Front", "what was there at the start is not new");
      render(<Wall sides={sides} news={{ id: "2", side: "b" }} />);
      act(() => context.mock.timers.tick(400));
      assert.equal(front(), "Back");
      motion(true);
      render(<Wall key="calm" sides={sides} news={{ id: "2", side: "b" }} />);
      act(() => context.mock.timers.tick(120_000));
      render(<Wall key="calm" sides={sides} news={{ id: "3", side: "b" }} />);
      act(() => context.mock.timers.tick(1_000));
      assert.equal(front(), "Front");
    });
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
    assert.deepEqual(all(".uc-lane h3").map(node => node.textContent?.replace(/ \d+$/, "")), ["No day yet", "23Today", "24Tomorrow", "25Friday", "26Saturday", "27Sunday", "28Monday", "29Tuesday", "Done"]);
    press("List");
    assert.deepEqual(all(".uc-lane").map(node => node.getAttribute("aria-label")), ["Today", "Tomorrow", "Later", "No day yet", "Done"], "one list, with what comes first on top");
    assert.equal(all(".uc-task").length, 6);
    assert.deepEqual(seen, ["days", "list"]);
  });

  it("keeps the look a task's words were written in, as long as they are the same words", () => {
    const runs = [{ text: "Ana", bold: true, italic: true }, { text: ": sign " }, { text: "a <b>", code: true }, { text: " " }, { text: "today", underline: true, color: "red", mark: true }, { text: "!", strike: true }] as const;
    const item = { id: "a", title: "Ana: sign a <b> today!", status: "todo" as const, due: "2026-12-23" };
    const words = () => all(".uc-task-name")[0]?.innerHTML;
    for (const view of ["list", "board", "days"]) {
      render(<TileView view={view} content={{ type: "tasks", items: [{ ...item, runs: [...runs] }] }} onStatus={() => undefined} />);
      assert.equal(words(), '<strong><em>Ana</em></strong>: sign <code>a &lt;b&gt;</code> <mark><span class="uc-dyed" style="--uc-dye: red;"><u>today</u></span></mark><s>!</s>', view);
      assert.equal(all("[role=checkbox]")[0]?.getAttribute("aria-label"), item.title, "it is read aloud as plain words");
    }
    render(<TileView content={{ type: "tasks", items: [{ ...item, title: "Ana: sign it", runs: [...runs] }] }} />);
    assert.equal(words(), "Ana: sign it", "the look of other words is left out");
  });

  it("shows what a task belongs to as a label, and says where a whole section comes from once", () => {
    const items = [
      { id: "a", title: "[Bank] Send the form", runs: [{ text: "[Ba", bold: true as const, color: "teal" }, { text: "nk] Send " }, { text: "the form", italic: true as const }], group: "Home" },
      { id: "b", title: "[Studio] Pick a color", group: "Home", who: "Ana" },
      { id: "c", title: "Read [the plan](notes) [draft]", due: "2026-12-23", group: "Home" },
      { id: "d", title: "[link](https://example.com) to read", due: "2026-12-23", group: "Work" },
      { id: "e", title: "[2026]  ", due: "2026-12-24" },
    ].map(item => ({ ...item, status: "todo" as const }));
    const parts = () => all(".uc-task").map(task => ["label", "task-name"].map(name => task.querySelector(`.uc-${name}`)?.innerHTML).concat(task.querySelector("small")?.textContent ?? ""));
    render(<TileView content={{ type: "tasks", items }} onStatus={() => undefined} />);
    press("List");
    const labelled = [["<bdi>Bank</bdi>", "Send <em>the form</em>"], ["<bdi>Studio</bdi>", "Pick a color"]];
    const plain = [[undefined, "Read [the plan](notes) [draft]", "Home"], [undefined, "[link](https://example.com) to read", "Work"], [undefined, "[2026]  ", ""]];
    assert.deepEqual(parts(), [...plain, [...labelled[0] ?? [], ""], [...labelled[1] ?? [], "Ana"]]);
    assert.deepEqual(all(".uc-lane-head").map(node => [node.textContent, node.dataset.tone]), [["Today 2", "today"], ["Tomorrow 1", undefined], ["No day yet 2Home", undefined]]);
    const shades = all(".uc-label").map(node => node.dataset.shade);
    assert.notEqual(shades[0], shades[1], "two labels have two colors");
    assert.equal(all(".uc-label")[0]?.getAttribute("style"), "--uc-hue: teal;", "a color of someone's own stays");
    assert.equal(all("[role=checkbox]")[3]?.getAttribute("aria-label"), "[Bank] Send the form");
    assert.match(all(".uc-task-text")[3]?.textContent ?? "", /^Bank Send/, "read aloud as two words");
    press("Board");
    assert.deepEqual(parts().filter(([label]) => label), [[...labelled[0] ?? [], "Home"], [...labelled[1] ?? [], "Ana · Home"]]);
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

  describe("dragging a task", () => {
    const changes: string[] = [];
    const draw = (view: string) => {
      changes.length = 0;
      Object.assign(globalThis, { requestAnimationFrame: () => 1, cancelAnimationFrame: () => undefined, getComputedStyle: dom.window.getComputedStyle.bind(dom.window) });
      render(<TileView key={view} view={view} content={example.tasks.example} onStatus={(id, status) => changes.push(`${id} ${status}`)} onDue={(id, due) => changes.push(`${id} ${due}`)} onPick={() => changes.push("pick")} />);
    };
    const lane = (key: string) => all(`[data-lane="${key}"]`)[0];
    const card = (id: string) => all(`[data-flip="${id}"]`)[0];
    const point = (node: EventTarget | undefined, type: string, x: number, more: object = {}) => act(() => { node?.dispatchEvent(Object.assign(new dom.window.MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: 20, button: 0 }), { pointerType: "mouse", ...more })); });
    /** The pointer is over this lane from now on. */
    const over = (key: string) => { dom.window.document.elementFromPoint = () => lane(key) ?? null; };
    const drag = (id: string, to: string) => {
      point(card(id)?.querySelector(".uc-task-text") ?? undefined, "pointerdown", 10);
      over(to);
      point(dom.window as unknown as EventTarget, "pointermove", 90);
    };
    const drop = () => point(dom.window as unknown as EventTarget, "pointerup", 90);

    it("gives it the day or the state of the lane where it is let go", () => {
      draw("days");
      drag("t5", "2026-12-26");
      assert.ok(lane("2026-12-26")?.hasAttribute("data-over") && card("t5")?.hasAttribute("data-leaving"));
      assert.equal(all(".uc-carried").length, 1, "a copy follows the pointer");
      assert.deepEqual(changes, [], "nothing changes before it is let go");
      drop();
      act(() => card("t5")?.querySelector<HTMLElement>("button.uc-task-text")?.click());
      assert.deepEqual(changes, ["t5 2026-12-26"], "letting go is not a click");
      assert.equal(all(".uc-carried").length, 0);
      drag("t2", "none"); drop();
      drag("t1", "done"); drop();
      assert.deepEqual(changes, ["t5 2026-12-26", "t2 null", "t1 done"]);
      draw("board");
      drag("t2", "doing"); drop();
      assert.deepEqual(changes, ["t2 doing"]);
    });

    it("leaves it alone where it can't go, and on Escape", () => {
      draw("days");
      drag("t1", "2026-12-23");
      assert.equal(all("[data-over]").length, 0, "it is there already");
      drop();
      drag("t6", "2026-12-24"); drop();
      drag("t5", "2026-12-24");
      act(() => { dom.window.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Escape" })); });
      drop();
      assert.deepEqual(changes, [], "a finished task gets no new day");
      assert.equal(all(".uc-carried").length, 0);
    });

    it("waits for a finger to rest", context => {
      context.mock.timers.enable({ apis: ["setTimeout"] });
      draw("days");
      const text = card("t5")?.querySelector(".uc-task-text") ?? undefined, touch = { pointerType: "touch" };
      over("2026-12-24");
      point(text, "pointerdown", 10, touch);
      point(dom.window as unknown as EventTarget, "pointermove", 60);
      act(() => context.mock.timers.tick(500));
      drop();
      assert.deepEqual(changes, [], "that was a scroll");
      point(text, "pointerdown", 10, touch);
      act(() => context.mock.timers.tick(500));
      drop();
      assert.deepEqual(changes, ["t5 2026-12-24"]);
    });

    it("moves with Alt and the arrows, and says where to", () => {
      draw("days");
      const key = (id: string, name: string, altKey = true) => act(() => { card(id)?.querySelector(".uc-task-text")?.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: name, altKey, bubbles: true, cancelable: true })); });
      key("t5", "ArrowRight", false);
      key("t5", "ArrowRight");
      key("t1", "ArrowRight");
      key("t2", "ArrowLeft");
      assert.deepEqual(changes, ["t5 2026-12-23", "t1 2026-12-24", "t2 2026-12-23"]);
      assert.match(all("[aria-live]").map(node => node.textContent).join(" "), /Approve the sensor order: Today/);
    });
  });

  it("asks for the day of a task, by name or in a month", () => {
    const changes: string[] = [];
    render(<TileView view="list" content={example.tasks.example} onDue={(id, due) => changes.push(`${id} ${due}`)} />);
    assert.deepEqual(all(".uc-due").map(node => node.textContent), ["Today", "Tomorrow", "Tomorrow", "Mon", "Choose a day", "21 Dec"]);
    press("Day for Ask about trams");
    assert.equal(all("[role=dialog]")[0]?.getAttribute("aria-label"), "Day for Ask about trams");
    assert.equal(all(".uc-usual").length, 3, "there is no day to take off yet");
    press("Next week");
    press("Day for Draft the board pack");
    press("No day");
    press("Day for Approve");
    act(() => all(".uc-picker-month button")[1]?.click());
    press("Friday 15 January");
    press("Day for Approve");
    act(() => { dom.window.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Escape" })); });
    assert.equal(all("[role=dialog]").length, 0);
    assert.deepEqual(changes, ["t5 2026-12-28", "t4 null", "t2 2027-01-15"]);
  });

  it("writes a task in the lane of its day, and keeps the words when it can't be saved", async () => {
    const added: unknown[] = [];
    let saved = true;
    render(<TileView view="days" content={example.tasks.example} onAdd={async (title, due) => { added.push([title, due]); return saved; }} />);
    const field = () => all<HTMLInputElement>(".uc-add-here input")[0];
    const write = async (words: string) => {
      const input = field();
      assert.ok(input && dom.window.document.activeElement === input, "the field is ready to type in");
      input.value = words;
      await act(async () => { input.form?.dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true })); });
    };
    press("Add a task: Friday");
    await write(" Buy stamps ");
    assert.equal(field()?.value, "", "it is ready for the next one");
    saved = false;
    await write("Call Ana");
    assert.equal(field()?.value, "Call Ana");
    act(() => { field()?.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
    assert.equal(field(), undefined);
    press("Add a task: No day yet");
    await write("Someday");
    await write("  ");
    assert.deepEqual(added, [["Buy stamps", "2026-12-25"], ["Call Ana", "2026-12-25"], ["Someday", undefined]]);
  });

  it("chooses a day in a field", () => {
    const days: unknown[] = [];
    render(<TileDayField name="the new task" onChoose={due => days.push(due)} />);
    press("Day for the new task: No day");
    press("Tomorrow");
    assert.equal(all("[role=dialog]").length, 0);
    render(<TileDayField name="the new task" due="2026-12-24" onChoose={due => days.push(due)} />);
    press("Day for the new task: Tomorrow");
    press("No day");
    assert.deepEqual(days, ["2026-12-24", null]);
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

  it("tells the host about a filter, so it can add what it had not listed", () => {
    const asked: unknown[] = [], old = { id: "old", from: "Theo", subject: "From March", unread: true };
    const draw = (messages: object[], unread?: number) => render(<TileView content={{ type: "inbox", messages: [{ id: "new", from: "Ana", subject: "Read already" }, ...messages] as InboxMessage[] }} counts={unread === undefined ? undefined : { unread }} onFilter={filter => asked.push(filter)} />);
    draw([], 120);
    assert.match(text(), /Unread120/, "the button is there although no listed message is unread");
    press("Unread120");
    assert.deepEqual([asked, all("[data-message]").length], [["unread"], 0]);
    draw([old], 120);
    assert.deepEqual(all("[data-message]").map(node => node.dataset.message), ["old"], "what the host adds shows under the filter");
    press("Unread120");
    assert.deepEqual([asked, all("[data-message]").length], [["unread", undefined], 2]);
    draw([], 0);
    assert.ok(!text().includes("Unread"), "a filter that would show nothing stays away");
  });

  const MAIL = [
    { id: "a", from: "Priya Raman", subject: "Re: Kitchen quote", preview: "The new total is on page 3.", at: "2026-12-23T08:00", unread: true, starred: true, files: 2 },
    { id: "b", from: "Ana Duarte", subject: "Agenda", preview: "Two half days.", at: "2026-12-22T10:00" },
    { id: "c", from: "Ana Duarte", subject: "Venue", at: "2026-12-21T10:00", files: true as const },
    { id: "d", from: "Theo Marsh", subject: "Kitchen quote", at: "2026-11-03T10:00", unread: true },
    { id: "e", from: "City Library", subject: "Two books", at: "2025-11-03T10:00" },
  ];
  const listed = () => all("[data-message]").map(node => node.dataset.message).join("");
  const headings = () => all(".uc-inbox-group h3").map(node => node.textContent);

  it("puts messages in the order someone chose, under headings that say why they are together", () => {
    const views: string[] = [];
    render(<TileView content={{ type: "inbox", messages: MAIL }} onView={view => views.push(view)} />);
    assert.deepEqual([listed(), headings()], ["abcde", ["Today 1", "Yesterday 1", "This week 1", "November 1", "November 2025 1"]]);
    const first = () => all(".uc-inbox-group").flatMap(node => node.dataset.tone ? [node.textContent] : []);
    assert.deepEqual(first(), ["Today 1"], "what comes first stands out");
    assert.deepEqual(all(".uc-message .uc-avatar").map(node => [node.textContent, node.getAttribute("aria-hidden")]), ["PR", "AD", "AD", "TM", "CL"].map(letters => [letters, "true"]));
    const sort = (to: string) => { press("Sort by"); press(to); assert.equal(all(".uc-picker").length, 0, "one choice is enough"); };
    sort("Oldest first");
    assert.deepEqual([listed(), headings()[0]], ["edcba", "November 2025 1"]);
    sort("Sender");
    assert.deepEqual([listed(), headings()], ["bcead", ["Ana Duarte 2", "City Library 1", "Priya Raman 1", "Theo Marsh 1"]]);
    sort("Subject");
    assert.deepEqual([listed(), headings()], ["badec", []], "an answer stands beside what it answers");
    sort("Unread first");
    assert.deepEqual([listed(), headings()], ["adbce", ["Unread 2", "Read 3"]]);
    sort("Starred first");
    assert.deepEqual([listed(), headings()], ["abcde", ["Starred 1", "Not starred 4"]]);
    sort("With files first");
    assert.deepEqual([listed(), headings()], ["acbde", ["With files 2", "Without files 3"]]);
    assert.deepEqual(views, ["oldest short", "sender short", "subject short", "unread short", "starred short", "files short"]);
    const column = (name: string) => act(() => all(".uc-inbox-head button").find(node => node.textContent?.startsWith(name))?.click());
    column("Date");
    column("Date");
    assert.equal(listed(), "edcba", "the same column again turns the order around");
    column("From");
    assert.equal(all(".uc-inbox-head [aria-pressed=true]")[0]?.textContent, "From");
    render(<TileView key="kept" content={{ type: "inbox", messages: MAIL }} view="subject off" />);
    assert.deepEqual([listed(), all(".uc-preview").length], ["badec", 0], "a host can bring back the last choice");
    render(<TileView key="odd" content={{ type: "inbox", messages: MAIL }} view="by color" />);
    assert.equal(listed(), "abcde");
  });

  it("shows how a message starts, its star and its files, and offers no order that changes nothing", () => {
    render(<TileView content={{ type: "inbox", messages: MAIL }} />);
    assert.match(all("[data-message=a]")[0]?.textContent ?? "", /Priya Raman, Unread.*Re: Kitchen quote The new total is on page 3\..*Starred.*Files: 2/);
    assert.match(all("[data-message=c]")[0]?.textContent ?? "", /With files/);
    press("Sort by");
    press("Long");
    assert.deepEqual([all(".uc-picker").length, all("[data-preview=long]").length], [1, 1], "the window stays, so the effect can be seen");
    press("Off");
    assert.equal(all(".uc-preview").length, 0);
    act(() => { dom.window.document.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
    assert.equal(all(".uc-picker").length, 0);
    render(<TileView key="plain" content={{ type: "inbox", messages: [{ id: "x", from: "Ana", subject: "Hello" }] }} />);
    press("Sort by");
    assert.deepEqual(all(".uc-usual").map(node => node.textContent), ["Newest first", "Oldest first", "Sender", "Subject"]);
    assert.equal(headings().length, 0, "nothing says when it came");
  });

  it("ticks everything under one heading, and Shift goes by the order on screen", () => {
    let chosen: string[] = [];
    const draw = () => render(<TileView content={{ type: "inbox", messages: MAIL }} view="sender short" chosen={chosen} onChosen={ids => { chosen = ids; }} messageBody={() => null} />);
    const click = (query: string, held: object = {}) => { act(() => { all(query)[0]?.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true, ...held })); }); draw(); };
    const group = '[aria-label="Choose all: Ana Duarte"]';
    draw();
    click(group);
    assert.deepEqual([chosen, all(group)[0]?.getAttribute("aria-checked")], [["b", "c"], "true"]);
    click('[aria-label="Choose Ana Duarte, Venue"]');
    assert.equal(all(group)[0]?.getAttribute("aria-checked"), "mixed");
    click(group);
    click(group);
    assert.deepEqual(chosen, []);
    click('[aria-label="Choose Ana Duarte, Venue"]');
    click('[aria-label="Choose Priya Raman, Re: Kitchen quote"]', { shiftKey: true });
    assert.deepEqual(chosen, ["a", "c", "e"], "from Ana over the library to Priya");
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
    assert.deepEqual([all(".uc-chosen p")[0]?.textContent, all(".uc-chosen .uc-all")[0]?.getAttribute("aria-checked")], ["2 chosen", "mixed"]);
    assert.deepEqual(all(".uc-tick").map(node => node.getAttribute("aria-checked")), ["true", "false", "true", "false"]);
    click("[data-message=d]");
    assert.deepEqual([chosen, opened], [["a", "c"], ["d"]]);
    act(() => { all(".uc-inbox")[0]?.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
    assert.deepEqual(chosen, [], "Escape lets go of the ticks before it closes the message");
    draw();
    click(".uc-inbox-head .uc-all");
    assert.equal(chosen.length, 4);
    click(".uc-chosen .uc-all");
    assert.equal(chosen.length, 0);
    render(<TileView content={{ type: "inbox", messages }} />);
    assert.equal(all(".uc-tick, .uc-all, .uc-select").length, 0);
  });

  it("chooses messages by finger with Select or by resting on one, and keeps what to do with them in one bar", context => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    const messages = ["a", "b", "c"].map(id => ({ id, from: "Ana", subject: `Dinner ${id}` }));
    let chosen: string[] = [];
    const opened: (string | undefined)[] = [], done: string[] = [];
    const draw = () => render(<TileView content={{ type: "inbox", messages }} tools={<input />} chosen={chosen} onChosen={ids => { chosen = ids; }} onPick={id => opened.push(id)} messageBody={() => null}
      chosenActions={<button type="button" onClick={() => { done.push(chosen.join()); chosen = []; }}>Archive</button>} quickActions={({ id }) => <button type="button">Delete {id}</button>} />);
    const point = (id: string, type: string, more: object = {}) => act(() => { all(`[data-message=${id}]`)[0]?.dispatchEvent(Object.assign(new dom.window.MouseEvent(type, { bubbles: true, cancelable: true, ...more }), { pointerType: "touch" })); });
    const tap = (id: string) => { point(id, "pointerdown"); point(id, "pointerup"); point(id, "click"); draw(); };
    draw();
    assert.equal(all(".uc-quick").length, 3);
    press("Select");
    assert.match(all(".uc-chosen")[0]?.textContent ?? "", /0 chosen.*Tap the messages you want/);
    assert.equal(all(".uc-inbox-tools[hidden]").length, 1, "the bar takes the place of the search and the folders");
    assert.equal(all(".uc-quick").length, 0);
    tap("a");
    tap("b");
    assert.deepEqual([chosen, opened], [["a", "b"], []], "a tap ticks while choosing");
    tap("b");
    tap("a");
    assert.equal(all(".uc-chosen").length, 1, "taking out the last one is not the end of choosing");
    tap("c");
    press("Archive");
    draw();
    assert.deepEqual([done, all(".uc-chosen").length], [["c"], 0], "it ends once something was done");
    tap("a");
    assert.deepEqual(opened.splice(0), ["a"]);
    press("Back to the list");
    opened.length = 0;
    point("b", "pointerdown");
    act(() => context.mock.timers.tick(500));
    draw();
    point("b", "pointerup");
    point("b", "click");
    draw();
    assert.deepEqual([chosen, opened], [["b"], []], "the click that ends the hold neither opens nor unticks it");
    press("Stop choosing");
    draw();
    assert.deepEqual([chosen, all(".uc-chosen").length], [[], 0]);
    point("c", "pointerdown", { clientX: 0, clientY: 0 });
    point("c", "pointermove", { clientX: 0, clientY: 40 });
    act(() => context.mock.timers.tick(500));
    assert.deepEqual(chosen, [], "a finger that scrolls chooses nothing");
  });

  it("goes through messages with the arrow keys, and chooses all of them with the usual shortcut", () => {
    const messages = ["a", "b", "c"].map(id => ({ id, from: "Ana", subject: `Dinner ${id}` }));
    let chosen: string[] = [];
    render(<TileView content={{ type: "inbox", messages }} onChosen={ids => { chosen = ids; }} />);
    const key = (name: string, more: object = {}) => act(() => { dom.window.document.activeElement?.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true, ...more })); });
    const on = () => (dom.window.document.activeElement as HTMLElement | null)?.dataset.message;
    act(() => all("[data-message=a]")[0]?.focus());
    key("ArrowDown");
    key("ArrowDown");
    key("ArrowDown");
    assert.equal(on(), "c");
    key("ArrowUp");
    assert.equal(on(), "b");
    key("a", { metaKey: true });
    assert.deepEqual(chosen, ["a", "b", "c"]);
    render(<TileView content={{ type: "inbox", messages: messages.filter(({ id }) => id !== "b") }} onChosen={ids => { chosen = ids; }} />);
    assert.equal(on(), "c", "once a message is gone, the keyboard is on the one that took its place");
    render(<TileView content={{ type: "inbox", messages }} chosen={["a"]} onChosen={ids => { chosen = ids; }} />);
    chosen = ["a"];
    act(() => { (dom.window.document.activeElement as HTMLElement).blur(); dom.window.document.body.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
    assert.deepEqual(chosen, [], "Escape works wherever the focus is");
  });

  it("starts tasks as one list by date and leaves out the single day where there is little room", () => {
    const wide = Object.getOwnPropertyDescriptor(dom.window.Element.prototype, "clientWidth");
    Object.defineProperty(dom.window.HTMLElement.prototype, "clientWidth", { configurable: true, get: () => 360 });
    try {
      const views: string[] = [], opened: string[] = [];
      const items = [{ id: "a", title: "Late", status: "todo" as const, due: "2026-12-20", group: "Home" }, { id: "b", title: "Now", status: "todo" as const, due: "2026-12-23" }, { id: "c", title: "Soon", status: "doing" as const, due: "2026-12-30" }, { id: "d", title: "Some time", status: "todo" as const }, { id: "e", title: "Over", status: "done" as const }];
      render(<TileView key="tasks" content={{ type: "tasks", items }} onView={view => views.push(view)} onPick={() => assert.fail("a tap opens the task at once")} onOpen={id => opened.push(id)} />);
      assert.deepEqual(all(".uc-lane h3").map(node => node.textContent), ["Overdue 1", "Today 1", "Later 1", "No day yet 1", "Done 1"]);
      assert.match(text(), /Overdue 1HomeLate20 Dec/, "its section says that it is overdue, and where all of it comes from");
      act(() => { for (const type of ["pointerdown", "click"]) all(".uc-task-text")[1]?.dispatchEvent(Object.assign(new dom.window.MouseEvent(type, { bubbles: true }), { pointerType: "touch" })); });
      assert.deepEqual([opened, views], [["b"], []]);
      press("Board");
      assert.deepEqual([views, all(".uc-lane").length], [["board"], 3], "a board is still there for who wants it");
      render(<TileView key="calendar" content={example.calendar.example} view="day" />);
      assert.equal(all(".uc-days button").length, 7, "the day comes with the strip of its week");
      assert.deepEqual(all(".uc-calendar .uc-choices button").map(node => [node.textContent, node.getAttribute("aria-pressed")]), [["Week", "true"], ["Month", "false"]]);
    } finally {
      delete (dom.window.HTMLElement.prototype as { clientWidth?: number }).clientWidth;
      assert.ok(wide);
    }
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

  describe("moving an event", () => {
    const events = [{ id: "a", title: "Standup", start: "2026-12-23T09:00", end: "2026-12-23T10:00" }, { id: "b", title: "Fair", start: "2026-12-22", end: "2026-12-23" }, { id: "c", title: "Fixed", start: "2026-12-24T09:00" }];
    const moved: unknown[] = [];
    const clock = (value?: string) => value && (value.length === 10 ? value.slice(5) : `${new Date(value).getDate()} ${new Date(value).getHours()}:${String(new Date(value).getMinutes()).padStart(2, "0")}`);
    // Seven days of 100 by 1000, from eight to six.
    const draw = () => {
      moved.length = 0;
      render(<TileView content={{ type: "calendar", events }} movable={({ id }) => id !== "c"} onMove={({ id }, { start, end }) => moved.push([id, clock(start), clock(end)])} onCreate={(start, end) => moved.push(["new", clock(start.toISOString()), clock(end?.toISOString())])} onPick={id => moved.push(["pick", id])} />);
      for (const [index, node] of all(".uc-day").entries()) node.getBoundingClientRect = () => ({ left: index * 100, right: index * 100 + 100, width: 100, top: 0, height: 1000 }) as DOMRect;
    };
    const point = (node: Element | Window | undefined, type: string, x: number, y: number, more: object = {}) => act(() => {
      const event = new dom.window.MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 });
      node?.dispatchEvent(Object.assign(event, { pointerType: "mouse", ...more }));
    });
    const named = (name: string) => all(".uc-event").find(node => node.textContent?.startsWith(name));
    const drag = (node: Element | undefined, from: [number, number], to: [number, number], more?: object) => {
      point(node, "pointerdown", ...from, more);
      point(dom.window as unknown as Window, "pointermove", ...to);
    };
    const drop = () => point(dom.window as unknown as Window, "pointerup", 0, 0);

    it("follows the mouse in steps of a quarter of an hour, and changes nothing before it is let go", () => {
      draw();
      drag(named("Standup"), [250, 130], [450, 244]);
      assert.match(all(".uc-ghost")[0]?.textContent ?? "", /Standup.*10:15 – 11:15/, "held where it was taken");
      assert.ok(named("Standup")?.hasAttribute("data-leaving"));
      assert.deepEqual(moved, []);
      drop();
      act(() => named("Standup")?.click());
      assert.deepEqual(moved, [["a", "25 10:15", "25 11:15"]], "letting go is not a click");
      assert.equal(all(".uc-ghost").length, 0);
      draw();
      point(named("Standup"), "pointerdown", 250, 130);
      point(dom.window as unknown as Window, "pointermove", 252, 131);
      drop();
      act(() => named("Standup")?.click());
      assert.deepEqual(moved, [["pick", "a"]], "a click that shakes is a click");
    });

    it("stretches the end, moves whole days, and draws a new one", () => {
      draw();
      drag(named("Standup")?.parentElement?.querySelector(".uc-stretch") ?? undefined, [250, 198], [250, 351]);
      drop();
      drag(named("Standup")?.parentElement?.querySelector(".uc-stretch") ?? undefined, [250, 198], [250, 20]);
      drop();
      drag(named("Fair"), [250, -30], [350, -30]);
      drop();
      drag(all(".uc-day")[4], [450, 512], [450, 640]);
      drop();
      assert.deepEqual(moved, [["a", "23 9:00", "23 11:30"], ["a", "23 9:00", "23 9:15"], ["b", "12-23", "12-24"], ["new", "25 13:00", "25 14:30"]]);
    });

    it("leaves alone what can't be moved, and lets go on Escape", () => {
      draw();
      drag(named("Fixed"), [350, 110], [350, 400]);
      drop();
      drag(named("Standup"), [250, 130], [450, 244]);
      act(() => { dom.window.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Escape" })); });
      drop();
      assert.deepEqual(moved, []);
      assert.equal(all(".uc-ghost").length, 0);
    });

    it("waits for a finger to rest, so the page can still be scrolled", context => {
      context.mock.timers.enable({ apis: ["setTimeout"] });
      draw();
      const touch = { pointerType: "touch" };
      drag(named("Standup"), [250, 130], [250, 230], touch);
      act(() => context.mock.timers.tick(500));
      drop();
      assert.deepEqual(moved, []);
      point(named("Standup"), "pointerdown", 250, 130, touch);
      act(() => context.mock.timers.tick(500));
      assert.equal(all(".uc-ghost").length, 1, "it shows that it is held");
      const scroll = new dom.window.Event("touchmove", { bubbles: true, cancelable: true });
      named("Standup")?.dispatchEvent(scroll);
      assert.ok(scroll.defaultPrevented);
      point(dom.window as unknown as Window, "pointermove", 250, 230);
      drop();
      assert.deepEqual(moved, [["a", "23 10:00", "23 11:00"]]);
    });

    it("moves with Alt and the arrows, and says where to", () => {
      draw();
      const key = (name: string, more: object = {}) => act(() => { named("Standup")?.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true, ...more })); });
      key("ArrowDown");
      assert.equal(all(".uc-ghost").length, 0, "the arrows alone scroll the page");
      key("ArrowDown", { altKey: true });
      key("ArrowRight", { altKey: true });
      key("ArrowDown", { altKey: true, shiftKey: true });
      assert.match(all("[aria-live]").map(node => node.textContent).join(" "), /Thursday 24 December, 9:15 – 10:30, Press Enter/);
      key("Enter");
      assert.deepEqual(moved, [["a", "24 9:15", "24 10:30"]]);
      key("ArrowUp", { altKey: true });
      key("Escape");
      key("Enter");
      assert.equal(moved.length, 1);
    });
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
