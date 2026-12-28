// Content that is valid and hard to draw. The browser check draws all of it at every size, so a tile never breaks on what an assistant sends.
import { TILE_CATALOG } from "../src/tiles/registry.js";
import { validateTile } from "../src/tiles/schemas.js";
import { TASK_STATUSES, type TextRun, TILE_TYPES, type TileContent, type TileType } from "../src/tiles/types.js";

const LONG = "A very long title that goes on and on because whoever wrote it did not think about how little room there is on a tile";
const SOLID = "Donaudampfschifffahrtselektrizitätenhauptbetriebswerkbauunterbeamtengesellschaft";
const rows = <T>(count: number, make: (index: number) => T) => Array.from({ length: count }, (_, index) => make(index));
const measured = [["Nova Score", 81], ["Summit Score", 84], ["Pulse (bpm)", 52], ["Drift (ms)", 31], ["Core (min)", 48], ["Rest (min)", 90], ["Still (min)", 17]].map(([label, value]) => ({ label, value }));

const HARD: Partial<Record<TileType, Record<string, object>>> = {
  list: {
    long: { items: rows(4, index => ({ title: `${index} ${LONG}`, detail: LONG, value: "€1,234,567.89 per night", done: index > 1 })) },
    solid: { items: rows(3, () => ({ title: SOLID, detail: SOLID, value: SOLID })) },
    many: { items: rows(80, index => ({ title: `Row ${index}` })) },
    scripts: { items: [{ title: "مراجعة الإطلاق مع الفريق" }, { title: "リリース前の最終確認と資料の準備を今日中に終わらせる" }, { title: "🧗‍♀️🏔️ Климбинг в Рила с приятели от университета" }] },
    one: { items: [{ title: "Only this" }] },
    none: { items: [] },
  },
  tasks: {
    long: { items: rows(9, index => ({ title: `${index} ${LONG}`, status: ["todo", "doing", "done"][index % 3], due: "2026-12-24", who: "Maximiliane Oberhauser-Fürstenberg", group: LONG })) },
    solid: { items: rows(3, index => ({ title: SOLID, status: ["todo", "doing", "done"][index] })) },
    one: { items: [{ title: "Only this", status: "done" }] },
    none: { items: [] },
  },
  inbox: {
    long: { messages: rows(9, index => ({ from: `Maximiliane Oberhauser-Fürstenberg ${index}`, subject: LONG, preview: LONG, at: "2026-12-20T09:41", unread: true, needsReply: true, starred: true, files: 128, tag: LONG })) },
    solid: { messages: rows(3, () => ({ from: SOLID, subject: SOLID, unread: true })) },
    none: { messages: [] },
  },
  calendar: {
    long: { events: rows(9, index => ({ title: `${index} ${LONG}`, start: `2026-12-23T${11 + index}:00`, end: `2026-12-23T${12 + index}:30`, place: LONG })) },
    solid: { events: [{ title: SOLID, start: "2026-12-23", place: SOLID }] },
    none: { events: [] },
  },
  today: {
    long: { headline: `${LONG}, and then some more about it`, text: rows(12, () => LONG).join("\n"), events: rows(5, index => ({ title: LONG, start: `2026-12-23T${11 + index}:00` })), tasks: rows(5, () => ({ title: LONG, status: "todo" })) },
    solid: { headline: SOLID, text: SOLID },
    short: { headline: "All clear" },
  },
  note: {
    long: { title: LONG, text: rows(20, () => LONG).join("\n") },
    solid: { title: SOLID, text: rows(6, () => SOLID).join("\n") },
    untitled: { text: "18 people, three days in March." },
  },
  file: { long: { kind: "pdf", title: LONG, line: LONG }, solid: { kind: "sheet", title: SOLID, line: SOLID } },
  audio: { long: { seconds: 86_000, title: LONG, transcript: rows(12, () => LONG).join(" ") }, silent: { seconds: 0 } },
  chart: {
    // The tile that showed why this check is needed: a headline meant for one number, and names too long for their bars.
    mixed: { bars: true, value: "81 Nova · 84 Summit", label: "May 3 · Pulse 52 bpm · Drift 31/44 ms · Core 0.9/1.4h · Rest 1.5/1.7h", points: measured },
    long: { value: "€1,234,567.89 in all of the last year", label: LONG, points: rows(14, index => ({ label: `Week ${index} of 2026`, value: 5_000 * index })) },
    solid: { value: SOLID, label: SOLID, unit: SOLID, bars: true, points: rows(3, index => ({ label: SOLID, value: index })) },
    many: { label: "Steps", points: rows(365, index => ({ label: `2026-${index}`, value: Math.sin(index) * 100 })) },
    bars: { label: "Hours per project", bars: true, points: ["Launch", "Lisbon offsite", "Board", "Hiring plan 2027"].map((label, index) => ({ label, value: 12 - 2 * index })) },
    two: { label: "Then and now", bars: true, points: [{ label: "Before the change", value: 4 }, { label: "After the change", value: 9 }] },
    below: { label: "Change against last month", bars: true, unit: "%", points: [{ label: "Oct", value: -12 }, { label: "Nov", value: 4 }, { label: "Dec", value: null }] },
    one: { label: "Only one", points: [{ value: 3 }] },
    flat: { label: "Nothing moved", points: rows(5, () => ({ value: 0 })) },
    bare: { label: "No names", points: rows(9, index => ({ value: index })) },
  },
  number: {
    long: { value: "€1,234,567.89 in all of the last year", label: LONG, change: "+12.4% compared with the same day in 2025", good: false, trend: [1, 2, 3] },
    solid: { value: SOLID, label: SOLID, change: SOLID },
    short: { value: "7", label: "Left" },
    scripts: { value: "七時間十二分", label: "昨夜の睡眠時間", change: "先週より三十四分長い", good: true },
  },
  stats: {
    long: { items: rows(9, index => ({ label: `${index} ${LONG}`, value: "€1,234,567.89 in all of the last year", detail: LONG, change: "+12.4% compared with the same day in 2025", good: false, trend: [1, 2, 3] })) },
    solid: { items: rows(5, () => ({ label: SOLID, value: SOLID })) },
    one: { items: [{ label: "Nova", value: "81", trend: [74, 81] }] },
    two: { items: [{ label: "Nova score", value: "81" }, { label: "Summit score", value: "84", change: "+3", good: true }] },
    three: { items: [{ label: "Nova score", value: "81", trend: [74, 81] }, { label: "Resting heart rate", value: "52 bpm" }, { label: "Deep sleep", value: "48 min" }] },
    six: { items: rows(6, index => ({ label: `Measure ${index}`, value: `${index} h 12 min`, change: "-3", trend: [1, null, 3] })) },
    none: { items: [] },
  },
  progress: {
    long: { items: rows(9, index => ({ title: `${index} ${LONG}`, detail: LONG, progress: index / 9 })) },
    solid: { items: [{ title: SOLID, detail: SOLID }] },
    none: { items: [] },
  },
};

/** What an app says beside a name, such as an update that failed. */
export const STATUS = "The last update didn’t finish";
export const NAMES = { plain: "Sleep Performance", long: "Sleep performance and recovery compared with the previous two weeks", solid: SOLID.slice(0, 80), status: "Sleep Performance" } as const;

export interface HardTile { type: TileType; sample: string; content: TileContent }
/** Words with a look come from a host and never from an assistant, so they are not checked like the others. */
const LOOKS: Omit<TextRun, "text">[] = [{ bold: true }, { italic: true, color: "yellow" }, { code: true }, { mark: true, color: "#000080" }, { underline: true, color: "black" }, { strike: true, bold: true }];
const styled = LOOKS.flatMap((look, index): TextRun[] => [{ text: index % 2 ? LONG.slice(0, 40) : SOLID.slice(0, 60), ...look }, { text: " and " }]);

export const HARD_TILES: readonly HardTile[] = TILE_TYPES.flatMap(type => [
  ...(type === "tasks" ? [{ type, sample: "styled", content: { type, items: TASK_STATUSES.map(status => ({ id: status, status, due: "2026-12-20", title: styled.map(run => run.text).join(""), runs: styled })) } }] : []),
  { type, sample: "example", content: TILE_CATALOG[type].example },
  ...Object.entries(HARD[type] ?? {}).map(([sample, fields]) => ({ type, sample, content: validateTile({ type, ...fields }) })),
]);

/** What the numbers count, in words as long as the languages of the apps have for it. */
export const LONG_WORDS = { toReply: "Para responder", unread: "Непрочетени", due: "За поправяне", open: "Незавършени", nothingDue: "Нищо за изпълнение днес", allRead: "Всичко е прочетено" };
