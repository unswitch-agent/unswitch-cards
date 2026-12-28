// What a tile can hold. A tile only shows something: it never fetches, asks or decides, so an approval is never one of these.

/** Places on a wall of tiles. `full` is the same content with a whole page to itself. */
export const TILE_SIZES = ["small", "medium", "wide", "large"] as const;
export type TileSize = (typeof TILE_SIZES)[number];
export type TileView = TileSize | "full";

export const TILE_TONES = ["accent", "deep", "paper", "tint", "hot"] as const;
export type TileTone = (typeof TILE_TONES)[number];

export const TILE_TYPES = ["list", "tasks", "inbox", "calendar", "today", "note", "file", "audio", "chart", "number", "stats", "progress"] as const;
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

/** Some words and how they look. */
export interface TextRun {
  text: string;
  bold?: true;
  italic?: true;
  underline?: true;
  strike?: true;
  code?: true;
  /** Marked with a highlighter. */
  mark?: true;
  /** A CSS color. It is drawn lighter or darker where it would be hard to read. */
  color?: string;
}

export interface TaskItem {
  id: string;
  /** Plain words. Everything that is read aloud or searched uses these. */
  title: string;
  /** The same words in parts, when some of them look different. They only count while they say exactly what `title` says. */
  runs?: TextRun[];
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

/** One of several measures, each with its own unit. */
export interface StatItem {
  id: string;
  label: string;
  /** One short figure with its unit, such as 54 bpm. */
  value: string;
  detail?: string;
  change?: string;
  /** Whether the change is welcome. */
  good?: boolean;
  /** Oldest first. */
  trend?: ChartPoint[];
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
  stats: { type: "stats"; items: StatItem[] };
  progress: { type: "progress"; items: ProgressItem[] };
}
export type TileContent = TileContentMap[TileType];

export const TILE_REPEATS = ["manual", "hourly", "daily", "weekdays", "weekly"] as const;
export type TileRepeat = (typeof TILE_REPEATS)[number];
/** When a tile is brought up to date. The person decides, the host does it. */
export interface TileRefresh {
  /** `manual` means only when the person asks. */
  every: TileRepeat;
  /** The time of day, as 07:00. An hourly tile has none. */
  at?: string;
  /** The weekday of a weekly tile, from 0 for Sunday to 6. */
  on?: number;
}

/** One kind of tile, and exactly what each size of it shows. */
export interface TileSpec<T extends TileType = TileType> {
  type: T;
  label: string;
  summary: string;
  whenToUse: string;
  tone: TileTone;
  sizes: readonly TileSize[];
  startsAt: TileSize;
  /** How often it can be brought up to date, and what a new one starts with. */
  repeats: readonly TileRepeat[];
  refresh: TileRefresh;
  views: Readonly<Record<TileView, string>>;
  /** What the tile turns over to now and then, when it has it. */
  back: string;
  /** The data, in words an assistant can follow. */
  fields: string;
  example: TileContentMap[T];
}

export interface TileStrings {
  addTask: string;
  /** Said of a mailbox or a list of tasks with nothing left to do. */
  allRead: string;
  /** Every task is done. */
  allDone: string;
  allDay: string;
  average: string;
  board: string;
  back: string;
  calendarView: string;
  /** {name} is replaced. */
  choose: string;
  chooseAll: string;
  chooseMessage: string;
  /** {count} is replaced. */
  chosen: string;
  /** Beside a task that has no day yet. */
  chooseDay: string;
  day: string;
  /** {name} is replaced. */
  dayOf: string;
  days: string;
  /** {name} is replaced. */
  details: string;
  done: string;
  doing: string;
  /** Under how many tasks are to be done by today. */
  due: string;
  empty: string;
  highest: string;
  /** {count} is replaced. */
  inAll: string;
  later: string;
  list: string;
  lowest: string;
  month: string;
  /** Said while an event is being moved with the keyboard. */
  moveKeys: string;
  needsReply: string;
  next: string;
  nextWeek: string;
  /** Takes the day off a task. */
  noDay: string;
  /** Over the tasks that have none. */
  noDate: string;
  /** In place of how many tasks are due, when there are none. */
  nothingDue: string;
  nothingPlanned: string;
  numbers: string;
  /** Under how many tasks are still open. */
  open: string;
  /** {done} and {total} are replaced. */
  ofTotal: string;
  overdue: string;
  pause: string;
  play: string;
  previous: string;
  show: string;
  showAs: string;
  select: string;
  /** {name} is replaced. */
  statusOf: string;
  stopChoosing: string;
  tapToChoose: string;
  thisWeek: string;
  todo: string;
  toReply: string;
  today: string;
  tomorrow: string;
  unread: string;
  week: string;
}

export const DEFAULT_TILE_STRINGS: TileStrings = {
  addTask: "Add a task",
  allRead: "All caught up",
  allDone: "All done",
  allDay: "All day",
  average: "Average",
  board: "Board",
  back: "Back to the list",
  calendarView: "Calendar view",
  choose: "Choose {name}",
  chooseAll: "Choose all",
  chooseMessage: "Choose a message",
  chosen: "{count} chosen",
  chooseDay: "Choose a day",
  day: "Day",
  dayOf: "Day for {name}",
  days: "Days",
  details: "Details of {name}",
  done: "Done",
  doing: "Doing",
  due: "Due by today",
  empty: "Nothing here",
  highest: "Highest",
  inAll: "{count} in all",
  later: "Later",
  list: "List",
  lowest: "Lowest",
  month: "Month",
  moveKeys: "Press Enter to move it here, or Escape to leave it",
  needsReply: "Needs a reply",
  next: "Next",
  nextWeek: "Next week",
  noDay: "No day",
  noDate: "No day yet",
  nothingDue: "Nothing due today",
  nothingPlanned: "Nothing planned",
  numbers: "The numbers",
  open: "Open",
  ofTotal: "{done} of {total}",
  overdue: "Overdue",
  pause: "Pause",
  play: "Play",
  previous: "Previous",
  show: "Show",
  showAs: "Show as",
  select: "Select",
  statusOf: "Status of {name}",
  stopChoosing: "Stop choosing",
  tapToChoose: "Tap the messages you want",
  thisWeek: "This week",
  todo: "To do",
  toReply: "To reply",
  today: "Today",
  tomorrow: "Tomorrow",
  unread: "Unread",
  week: "Week",
};
