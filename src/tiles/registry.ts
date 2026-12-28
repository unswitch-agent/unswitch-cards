import { TILE_REPEATS, type TileContentMap, type TileSpec, type TileType } from "./types.js";

const EVERY = ["small", "medium", "wide", "large"] as const;
const ANY = TILE_REPEATS;
/** Making a file takes longer than reading a number, so it never happens every hour. */
const SLOW = ["manual", "daily", "weekdays", "weekly"] as const;

/** The moment the examples below are written for. */
export const TILE_EXAMPLE_NOW = "2026-12-23T10:06";

const EVENTS: TileContentMap["calendar"]["events"] = [
  { id: "e1", title: "Launch review", start: "2026-12-23T10:30", end: "2026-12-23T11:30", place: "Room 4B", major: true },
  { id: "e2", title: "Lunch with Devon", start: "2026-12-23T12:30", end: "2026-12-23T13:15" },
  { id: "e3", title: "Board prep", start: "2026-12-23T15:00", end: "2026-12-23T16:00", place: "Online" },
  { id: "e4", title: "Design sync", start: "2026-12-23T15:00", end: "2026-12-23T15:45", place: "Online" },
  { id: "e5", title: "Supplier call", start: "2026-12-24T09:30", end: "2026-12-24T10:00" },
  { id: "e6", title: "Christmas Day", start: "2026-12-25" },
  { id: "e7", title: "Weekly planning", start: "2026-12-28T09:00", end: "2026-12-28T10:00" },
];
const TASKS: TileContentMap["tasks"]["items"] = [
  { id: "t1", title: "Send Maya the runway number", status: "doing", due: "2026-12-23", group: "Launch" },
  { id: "t2", title: "Approve the sensor order", status: "todo", due: "2026-12-24", who: "Devon", group: "Launch" },
  { id: "t3", title: "Hold Casa do Rio until Friday", status: "todo", due: "2026-12-24", group: "Lisbon offsite" },
  { id: "t4", title: "Draft the board pack", status: "todo", due: "2026-12-28", group: "Board" },
  { id: "t5", title: "Ask about trams", status: "todo", group: "Lisbon offsite" },
  { id: "t6", title: "Compare flights", status: "done", due: "2026-12-21", group: "Lisbon offsite" },
];
const RUNWAY = [["Jul", 12.1], ["Aug", 12.4], ["Sep", 12.9], ["Oct", 13.1], ["Nov", 13.6], ["Dec", 14.2]].map(([label, value]) => ({ label: String(label), value: Number(value) }));

/** The one place that says which tiles exist and what each size shows. Change a view here and in its renderer together. */
export const TILE_CATALOG: { readonly [T in TileType]: TileSpec<T> } = {
  list: {
    type: "list", label: "List", tone: "tint", sizes: EVERY, startsAt: "medium", repeats: ANY, refresh: { every: "daily", at: "07:00" },
    summary: "Any set of rows: places, prices, people, ideas.",
    whenToUse: "Things worth keeping in view that are not dated work, mail or events.",
    views: {
      small: "An icon and how many rows are left to tick",
      medium: "The first two or three rows, and how many there are",
      wide: "Three rows with their details and values",
      large: "Six rows with their details and values",
      full: "Every row, with ticks when the rows can be ticked",
    },
    back: "The next rows, or the first one on a small tile",
    fields: "items: [{ title, detail?, value?, done? }]. Set done only when a row can be ticked.",
    example: { type: "list", items: [
      { id: "l1", title: "Casa do Rio", detail: "18 beds, by the river", value: "€2,150" },
      { id: "l2", title: "Quinta da Serra", detail: "Pool, 40 minutes out", value: "€1,780" },
      { id: "l3", title: "LX Loft", detail: "In the center, no garden", value: "€1,420" },
      { id: "l4", title: "Palácio Verde", detail: "Needs two nights", value: "€2,900" },
    ] },
  },
  tasks: {
    type: "tasks", label: "Tasks", tone: "tint", sizes: EVERY, startsAt: "wide", repeats: ANY, refresh: { every: "daily", at: "07:00" },
    summary: "Work with a state and, when it has one, a day.",
    whenToUse: "To-dos, project work, or anything that moves from to do to done.",
    views: {
      small: "An icon and how many are due by today",
      medium: "How many are due by today, and the first of them",
      wide: "How many are due by today, beside the week as columns with a box for each task",
      large: "How many are due by today, above a board: to do, doing and done",
      full: "A list, a board, or days to drag tasks to",
    },
    back: "The week with its tasks, or the tasks by name on a wide one. When no task has a day, every size counts the open ones instead",
    fields: "items: [{ title, status: todo | doing | done, due?: 2026-12-24, who?, group? }].",
    example: { type: "tasks", items: TASKS },
  },
  inbox: {
    type: "inbox", label: "Inbox", tone: "accent", sizes: EVERY, startsAt: "medium", repeats: ANY, refresh: { every: "hourly" },
    summary: "Messages, from one mailbox or picked by a rule.",
    whenToUse: "Unread mail, mail that needs a reply, or everything about one subject across accounts.",
    views: {
      small: "An icon and how many need you",
      medium: "How many need you, and who wrote",
      wide: "How many need you, beside the first three: who and what",
      large: "How many need you, and five messages with what and when",
      full: "The whole list with the start of each message, in any order, beside the message that is open",
    },
    back: "The first message that needs you, open to read",
    fields: "messages: [{ from, subject, preview?, at?: 2026-12-23T09:41, unread?, needsReply?, starred?, files?: 2, tag? }], newest first. files is how many came with it. preview is a short summary, never the whole message.",
    example: { type: "inbox", messages: [
      { id: "m1", from: "Maya Okafor", subject: "Runway number before the review", preview: "Can you confirm the number before 10:30? I need it for the second slide.", at: "2026-12-23T09:41", unread: true, needsReply: true },
      { id: "m2", from: "Inês Duarte", subject: "Casa do Rio is free in March", preview: "They can hold it for 18 people until Friday.", at: "2026-12-23T08:55", unread: true, needsReply: true, tag: "Lisbon" },
      { id: "m3", from: "Northstar", subject: "New lead time for the sensor", preview: "It is four weeks now. Paying €8,400 brings it back to three.", at: "2026-12-23T08:10", unread: true, tag: "Launch" },
      { id: "m4", from: "Devon Reyes", subject: "Photos from the ferry", at: "2026-12-22T18:20" },
    ] },
  },
  calendar: {
    type: "calendar", label: "Calendar", tone: "deep", sizes: EVERY, startsAt: "large", repeats: ANY, refresh: { every: "hourly" },
    summary: "Events, from one calendar or several.",
    whenToUse: "Anything with a start time or a day.",
    views: {
      small: "The date",
      medium: "What is next, when and where",
      wide: "What is next, beside a line of the day",
      large: "What is next, the rest of the day, and a line of the day",
      full: "A week, a month or one day",
    },
    back: "The week with its events, or what comes after the next one on a medium one",
    fields: "events: [{ title, start: 2026-12-23T10:30 or 2026-12-23 for all day, end?, place?, major?, tag? }] in local time. tag names the calendar when there are several.",
    example: { type: "calendar", events: EVENTS },
  },
  today: {
    type: "today", label: "Today", tone: "deep", sizes: EVERY, startsAt: "wide", repeats: ["manual", "daily", "weekdays"], refresh: { every: "daily", at: "07:00" },
    summary: "The day in one sentence, then what matters.",
    whenToUse: "A morning brief or a daily plan.",
    views: {
      small: "An icon",
      medium: "The headline",
      wide: "The headline and two lines of the text",
      large: "The headline, two lines of the text and a line of the day",
      full: "Everything, with the day's events and tasks side by side",
    },
    back: "The whole text when it is longer, or else the day's events and tasks",
    fields: "headline, text?, events? as in calendar, tasks? as in tasks.",
    example: { type: "today", headline: "Two decisions, one clash, and the number Maya wants", text: "Northstar now needs four weeks. Paying €8,400 brings it back to three.\nBoard prep and the design sync are both at 15:00.", events: EVENTS.slice(0, 4), tasks: TASKS.slice(0, 3) },
  },
  note: {
    type: "note", label: "Note", tone: "paper", sizes: EVERY, startsAt: "medium", repeats: ANY, refresh: { every: "manual" },
    summary: "A title and a passage of plain text.",
    whenToUse: "An answer, a summary or a note worth rereading.",
    views: {
      small: "An icon",
      medium: "The title and the first lines",
      wide: "The title beside more of the text",
      large: "The title and the passage",
      full: "All of it",
    },
    back: "The rest of the text",
    fields: "title?, text. Plain words with line breaks, no Markdown.",
    example: { type: "note", title: "Lisbon offsite", text: "18 people, three days in March.\nCasa do Rio is the only place with a room for the whole group.\nFlights are cheapest on Tuesday." },
  },
  file: {
    type: "file", label: "File", tone: "paper", sizes: EVERY, startsAt: "medium", repeats: SLOW, refresh: { every: "manual" },
    summary: "A saved document, spreadsheet, presentation, picture or PDF.",
    whenToUse: "Something made in a chat or uploaded that should be one press away.",
    views: {
      small: "An icon for the kind of file",
      medium: "A sketch of the file and its name",
      wide: "A sketch beside the name and one line about it",
      large: "A large sketch, the name and one line about it",
      full: "The file itself, drawn by the app that keeps it",
    },
    back: "The line about it",
    fields: "kind: document | sheet | slides | pdf | picture | video | chart | other, title, line?.",
    example: { type: "file", kind: "slides", title: "Launch review", line: "What has to be true by Friday" },
  },
  audio: {
    type: "audio", label: "Audio", tone: "deep", sizes: EVERY, startsAt: "wide", repeats: SLOW, refresh: { every: "manual" },
    summary: "A recording that plays from the tile.",
    whenToUse: "A podcast, a spoken brief or a voice note.",
    views: {
      small: "A play button",
      medium: "A play button and how long it is",
      wide: "A play button, the sound as a wave, and how long it is",
      large: "The same, with the first words spoken",
      full: "The same, with the whole transcript",
    },
    back: "Nothing. It stays still, so its button never moves",
    fields: "seconds, title?, transcript?.",
    example: { type: "audio", seconds: 160, title: "Morning brief", transcript: "Good morning. Two decisions are waiting for you, and two meetings clash at three." },
  },
  chart: {
    type: "chart", label: "Chart", tone: "paper", sizes: EVERY, startsAt: "wide", repeats: ANY, refresh: { every: "daily", at: "07:00" },
    summary: "One series over time or across groups.",
    whenToUse: "A trend or a comparison where the shape matters more than each number, all in one unit.",
    views: {
      small: "The line on its own",
      medium: "The latest value and the line",
      wide: "The latest value beside the line and its ends, or up to four named bars",
      large: "The latest value above the line, with as many names as fit",
      full: "The chart with a readout for each point, and a table",
    },
    back: "The highest, the lowest and the average, or the numbers themselves on a large one",
    fields: "label: a few words, unit?, bars?: true for groups, points: [{ label, value }] that all share one unit, with short labels. Use null for a missing value. value? is one short figure for the headline when it is not the last point.",
    example: { type: "chart", label: "Runway in months", value: "14.2", points: RUNWAY },
  },
  number: {
    type: "number", label: "Number", tone: "paper", sizes: EVERY, startsAt: "medium", repeats: ANY, refresh: { every: "daily", at: "07:00" },
    summary: "One value that matters.",
    whenToUse: "A balance, a score, a count or a goal.",
    views: {
      small: "The value",
      medium: "The value, what it is, and how it changed",
      wide: "The same, beside its trend",
      large: "The same, above its trend",
      full: "The value, its change and its trend",
    },
    back: "Its trend, or the highest, the lowest and the average",
    fields: "value: one short figure with its unit, such as 7 h 12, label: a few words, change?, good?: whether the change is welcome, trend?: numbers, oldest first.",
    example: { type: "number", value: "7 h 12", label: "Asleep last night", change: "+34 min", good: true, trend: [6.4, 7.1, 8, 7.6, 6.8, 6.5, 7.2].map(value => ({ value })) },
  },
  stats: {
    type: "stats", label: "Stats", tone: "paper", sizes: EVERY, startsAt: "wide", repeats: ANY, refresh: { every: "daily", at: "07:00" },
    summary: "Several measures side by side, each with its own unit.",
    whenToUse: "Two or more figures about one subject, such as sleep, health, money or a project. Never put different units in one chart.",
    views: {
      small: "The first value",
      medium: "The first value and how it changed",
      wide: "Three values side by side, with their trends",
      large: "Up to six values, with how each changed and its trend",
      full: "Every value with its details, change and trend",
    },
    back: "The next values, or what the first one is on a small tile",
    fields: "items: [{ label: two or three words, value: one short figure with its unit, such as 54 bpm, detail?, change?, good?: whether the change is welcome, trend?: numbers, oldest first }], the most important first.",
    example: { type: "stats", items: [
      { id: "s1", label: "Sleep score", value: "82", detail: "Better than most nights this month", change: "+6", good: true, trend: [77, 74, 80, 76, 75, 76, 82].map(value => ({ value })) },
      { id: "s2", label: "Pulse", value: "54 bpm", change: "+2 bpm", good: false, trend: [51, 52, 52, 53, 51, 52, 54].map(value => ({ value })) },
      { id: "s3", label: "Deep sleep", value: "48 min", detail: "The goal is 1 h", trend: [58, 55, 66, 50, 57, 52, 48].map(value => ({ value })) },
      { id: "s4", label: "REM sleep", value: "1 h 34", trend: [88, 92, 96, 83, 101, 97, 94].map(value => ({ value })) },
    ] },
  },
  progress: {
    type: "progress", label: "Progress", tone: "paper", sizes: EVERY, startsAt: "wide", repeats: ANY, refresh: { every: "daily", at: "07:00" },
    summary: "How far along a few things are.",
    whenToUse: "Goals, long jobs, budgets or habits.",
    views: {
      small: "An icon, and how far it is when there is only one",
      medium: "Two bars with their names",
      wide: "Two bars with their names and details",
      large: "Five bars with their names and details",
      full: "Every bar",
    },
    back: "The same ones in figures",
    fields: "items: [{ title, detail?, progress?: 0 to 1 }].",
    example: { type: "progress", items: [
      { id: "p1", title: "Slides for Friday", detail: "1 of 3 steps", progress: 1 / 3 },
      { id: "p2", title: "Compare venues", detail: "2 of 4 steps", progress: 0.5 },
      { id: "p3", title: "Hiring budget", detail: "€62k of €100k", progress: 0.62 },
    ] },
  },
};
