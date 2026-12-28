import { z } from "zod";
import { isDay } from "./time.js";
import { FILE_KINDS, TASK_STATUSES, TILE_TYPES, type TileContent, type TileType } from "./types.js";

const words = (max: number) => z.preprocess(
  value => typeof value === "number" && Number.isFinite(value) ? String(value) : typeof value === "string" ? value.replace(/\r\n?/g, "\n").trim().slice(0, max) : value,
  z.string().min(1).max(max),
);
/** Empty text counts as left out, so a tile never reserves room for nothing. */
const maybe = (max: number) => z.preprocess(
  value => typeof value === "number" && Number.isFinite(value) ? String(value) : typeof value === "string" ? value.replace(/\r\n?/g, "\n").trim().slice(0, max) || undefined : value ?? undefined,
  z.string().max(max).optional(),
);
const flag = z.preprocess(value => value ?? undefined, z.boolean().optional());
const real = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}/.test(value)) return false;
  const [year = 0, month = 0, day = 0] = value.slice(0, 10).split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day && (isDay(value) || !Number.isNaN(new Date(value).getTime()));
};
const DAY = "Write a day as 2026-12-24.";
const MOMENT = "Write a time as 2026-12-24T10:30, or only the day when it lasts all day.";
const day = z.preprocess(value => typeof value === "string" ? value.trim().slice(0, 10) || undefined : value ?? undefined, z.string().refine(value => isDay(value) && real(value), DAY).optional());
const moment = z.string().trim().max(40).refine(real, MOMENT);
const amount = z.preprocess(value => typeof value === "string" && value.trim() ? Number(value.replace(/,/g, "")) : value ?? null, z.number().finite().nullable());

/** Rows keep the ID they were given, so a tick lands on the same row after an update. */
function rows<T extends z.ZodRawShape>(shape: T, max: number) {
  return z.preprocess(value => {
    if (!Array.isArray(value)) return value;
    const seen = new Set<string>();
    return value.slice(0, max).map((row: unknown, index) => {
      if (!row || typeof row !== "object") return row;
      const given = "id" in row && (typeof row.id === "string" || typeof row.id === "number") ? String(row.id).trim().slice(0, 200) : "";
      const id = given && !seen.has(given) ? given : `row-${index + 1}`;
      seen.add(id);
      return { ...row, id };
    });
  }, z.array(z.object({ id: z.string().min(1).max(200), ...shape })).max(max));
}
const points = z.preprocess(
  value => Array.isArray(value) ? value.slice(0, 400).map((point: unknown) => typeof point !== "object" || point === null ? { value: point } : point) : value,
  z.array(z.object({ label: maybe(40), value: amount })).max(400),
);

const events = rows({ title: words(200), start: moment, end: z.preprocess(value => value || undefined, moment.optional()), place: maybe(160), major: flag, tag: maybe(40) }, 300);
const tasks = rows({ title: words(300), status: z.preprocess(value => value ?? "todo", z.enum(TASK_STATUSES)), due: day, who: maybe(60), group: maybe(120) }, 300);

export const TILE_SCHEMAS = {
  list: z.object({ type: z.literal("list"), items: rows({ title: words(300), detail: maybe(300), value: maybe(40), done: flag }, 200) }),
  tasks: z.object({ type: z.literal("tasks"), items: tasks }),
  inbox: z.object({ type: z.literal("inbox"), messages: rows({ from: words(120), subject: words(300), preview: maybe(1_200), at: z.preprocess(value => value || undefined, moment.optional()), unread: flag, needsReply: flag, starred: flag, files: z.preprocess(value => value || undefined, z.union([z.literal(true), z.number().int().min(1).max(999)]).optional()), tag: maybe(40) }, 100) }),
  calendar: z.object({ type: z.literal("calendar"), events }),
  today: z.object({ type: z.literal("today"), headline: words(200), text: maybe(2_000), events: events.optional(), tasks: tasks.optional() }),
  note: z.object({ type: z.literal("note"), title: maybe(200), text: words(8_000) }),
  file: z.object({ type: z.literal("file"), kind: z.enum(FILE_KINDS), title: words(200), line: maybe(300) }),
  audio: z.object({ type: z.literal("audio"), seconds: z.number().finite().min(0).max(86_400), title: maybe(200), transcript: maybe(2_000) }),
  chart: z.object({ type: z.literal("chart"), label: words(120), value: maybe(40), unit: maybe(24), bars: flag, points: points.refine(list => list.some(point => point.value !== null), "Give at least one number to draw.") }),
  number: z.object({ type: z.literal("number"), value: words(40), label: words(120), change: maybe(60), good: flag, trend: points.optional() }),
  stats: z.object({ type: z.literal("stats"), items: rows({ label: words(120), value: words(40), detail: maybe(200), change: maybe(60), good: flag, trend: points.optional() }, 24) }),
  progress: z.object({ type: z.literal("progress"), items: rows({ title: words(300), detail: maybe(200), progress: z.preprocess(value => typeof value === "number" ? Math.min(1, Math.max(0, value)) : value ?? undefined, z.number().optional()) }, 100) }),
} as const satisfies Record<TileType, z.ZodType<TileContent>>;

const isTileType = (value: unknown): value is TileType => TILE_TYPES.some(type => type === value);

/** Checks what a model or a file supplied. The error names the field, so whoever wrote it can put it right. */
export function validateTile(input: unknown): TileContent {
  const type = input && typeof input === "object" && "type" in input ? input.type : undefined;
  if (!isTileType(type)) throw new Error(`A tile's type is one of ${TILE_TYPES.join(", ")}.`);
  const read = TILE_SCHEMAS[type].safeParse(input);
  if (read.success) return read.data;
  const [issue] = read.error.issues;
  throw new Error(`${type} tile: ${[issue?.path.join("."), issue?.message].filter(Boolean).join(": ")}`);
}
