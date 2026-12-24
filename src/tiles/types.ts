// What a tile can hold. A tile only shows something: it never fetches, asks or decides, so an approval is never one of these.

/** Places on a wall of tiles. `full` is the same content with a whole page to itself. */
export const TILE_SIZES = ["small", "medium", "wide", "large"] as const;
export type TileSize = (typeof TILE_SIZES)[number];
export type TileView = TileSize | "full";

export const TILE_TONES = ["accent", "deep", "paper", "tint", "hot"] as const;
export type TileTone = (typeof TILE_TONES)[number];

export const TILE_TYPES = ["list", "tasks", "inbox", "calendar", "today", "note", "file", "audio", "chart", "number", "progress"] as const;
export type TileType = (typeof TILE_TYPES)[number];

export const TASK_STATUSES = ["todo", "doing", "done"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const FILE_KINDS = ["document", "sheet", "slides", "pdf", "picture", "video", "chart", "other"] as const;
export type TileFileKind = (typeof FILE_KINDS)[number];

export interface ListItem {
  id: string;
  title: string;
  detail?: string;
  /** Shown at the end of the row, such as a price. */
  value?: string;
  /** Present only when the item can be ticked. */
  done?: boolean;
}

export interface TaskItem {
  id: string;
  title: string;
  status: TaskStatus;
  /** A day, as 2026-12-24. */
  due?: string;
  who?: string;
  /** Where it comes from, such as the name of a note. */
  group?: string;
}

export interface InboxMessage {
  id: string;
  from: string;
  subject: string;
  preview?: string;
  /** Day and time, as 2026-12-23T09:41, with or without a time zone. */
  at?: string;
  unread?: boolean;
  needsReply?: boolean;
  /** Why a custom rule kept it, such as Lisbon or Invoice. */
  tag?: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  /** 2026-12-23T10:30, or 2026-12-23 when it lasts all day. */
  start: string;
  end?: string;
  place?: string;
  /** Stands out, such as the most important meeting of the day. */
  major?: boolean;
  /** The calendar it is in, such as Work. With several, each has its own color. */
  tag?: string;
}

/** A missing value is a gap in the line, never a zero. */
export interface ChartPoint {
  label?: string;
  value: number | null;
}

export interface ProgressItem {
  id: string;
  title: string;
  detail?: string;
  /** From 0 to 1. Left out when there is nothing to measure yet. */
  progress?: number;
}

export interface TileContentMap {
  list: { type: "list"; items: ListItem[] };
  tasks: { type: "tasks"; items: TaskItem[] };
  inbox: { type: "inbox"; messages: InboxMessage[] };
  calendar: { type: "calendar"; events: CalendarEvent[] };
  today: { type: "today"; headline: string; text?: string; events?: CalendarEvent[]; tasks?: TaskItem[] };
  note: { type: "note"; title?: string; text: string };
  file: { type: "file"; kind: TileFileKind; title: string; line?: string };
  audio: { type: "audio"; seconds: number; title?: string; transcript?: string };
  chart: { type: "chart"; label: string; value?: string; unit?: string; bars?: boolean; points: ChartPoint[] };
  number: { type: "number"; value: string; label: string; change?: string; good?: boolean; trend?: ChartPoint[] };
  progress: { type: "progress"; items: ProgressItem[] };
}
export type TileContent = TileContentMap[TileType];

/** One kind of tile, and exactly what each size of it shows. */
export interface TileSpec<T extends TileType = TileType> {
  type: T;
  label: string;
  summary: string;
  whenToUse: string;
  tone: TileTone;
  sizes: readonly TileSize[];
  startsAt: TileSize;
  views: Readonly<Record<TileView, string>>;
  /** The data, in words an assistant can follow. */
  fields: string;
  example: TileContentMap[T];
}

export interface TileStrings {
  all: string;
  allDay: string;
  board: string;
  back: string;
  calendarView: string;
  /** {name} is replaced. */
  choose: string;
  chooseAll: string;
  chooseMessage: string;
  /** {count} is replaced. */
  chosen: string;
  day: string;
  days: string;
  /** {name} is replaced. */
  details: string;
  done: string;
  doing: string;
  empty: string;
  /** {count} is replaced. */
  inAll: string;
  later: string;
  list: string;
  month: string;
  needsReply: string;
  next: string;
  noDate: string;
  nothingPlanned: string;
  numbers: string;
  /** {done} and {total} are replaced. */
  ofTotal: string;
  overdue: string;
  pause: string;
  play: string;
  previous: string;
  show: string;
  showAs: string;
  /** {name} is replaced. */
  statusOf: string;
  thisWeek: string;
  todo: string;
  toReply: string;
  today: string;
  tomorrow: string;
  unread: string;
  week: string;
}

export const DEFAULT_TILE_STRINGS: TileStrings = {
  all: "All",
  allDay: "All day",
  board: "Board",
  back: "Back to the list",
  calendarView: "Calendar view",
  choose: "Choose {name}",
  chooseAll: "Choose all",
  chooseMessage: "Choose a message",
  chosen: "{count} chosen",
  day: "Day",
  days: "Days",
  details: "Details of {name}",
  done: "Done",
  doing: "Doing",
  empty: "Nothing here",
  inAll: "{count} in all",
  later: "Later",
  list: "List",
  month: "Month",
  needsReply: "Needs a reply",
  next: "Next",
  noDate: "No date",
  nothingPlanned: "Nothing planned",
  numbers: "The numbers",
  ofTotal: "{done} of {total}",
  overdue: "Overdue",
  pause: "Pause",
  play: "Play",
  previous: "Previous",
  show: "Show",
  showAs: "Show as",
  statusOf: "Status of {name}",
  thisWeek: "This week",
  todo: "To do",
  toReply: "To reply",
  today: "Today",
  tomorrow: "Tomorrow",
  unread: "Unread",
  week: "Week",
};
