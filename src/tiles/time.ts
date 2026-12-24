import type { CalendarEvent, TaskItem } from "./types.js";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
export const isDay = (value: string) => DAY.test(value);

/** A day without a time belongs to the calendar on the wall, so it is never moved by a time zone. */
export function at(value: string): Date {
  const [year = 0, month = 1, day = 1] = value.slice(0, 10).split("-").map(Number);
  return isDay(value) ? new Date(year, month - 1, day) : new Date(value);
}

export function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** Monday first. */
export const weekStart = (date: Date) => addDays(date, -((date.getDay() + 6) % 7));

export const hours = (date: Date) => date.getHours() + date.getMinutes() / 60;

/** Half an hour when an event does not say when it ends. */
export function endOf(event: CalendarEvent): Date {
  const start = at(event.start);
  if (isDay(event.start)) return addDays(event.end && isDay(event.end) ? at(event.end) : start, 1);
  const end = event.end ? at(event.end) : undefined;
  return end && end > start ? end : new Date(start.getTime() + 30 * 60_000);
}

const byStart = (a: CalendarEvent, b: CalendarEvent) => at(a.start).getTime() - at(b.start).getTime();

/** Every event that touches this day, those that last all day first. */
export function eventsOn(events: readonly CalendarEvent[], day: Date): CalendarEvent[] {
  const from = addDays(day, 0);
  const to = addDays(day, 1);
  return events.filter(event => at(event.start) < to && endOf(event) > from).sort((a, b) => Number(isDay(b.start)) - Number(isDay(a.start)) || byStart(a, b));
}

/** What is on now or comes next. An all-day event only counts when nothing has a time. */
export function upcoming(events: readonly CalendarEvent[], now: Date): CalendarEvent[] {
  const ahead = events.filter(event => endOf(event) > now).sort(byStart);
  return [...ahead.filter(event => !isDay(event.start)), ...ahead.filter(event => isDay(event.start))];
}

/** Side by side when they overlap: each event with its column and how many columns there are. */
export function columns(events: readonly CalendarEvent[]): { event: CalendarEvent; column: number; of: number }[] {
  const out: { event: CalendarEvent; column: number; of: number }[] = [];
  let group: { event: CalendarEvent; column: number }[] = [];
  let until = 0;
  const close = () => {
    const of = Math.max(0, ...group.map(item => item.column)) + 1;
    out.push(...group.map(item => ({ ...item, of })));
    group = [];
  };
  for (const event of [...events].sort(byStart)) {
    const start = at(event.start).getTime();
    if (start >= until) close();
    const taken = new Set(group.filter(item => endOf(item.event).getTime() > start).map(item => item.column));
    let column = 0;
    while (taken.has(column)) column++;
    group.push({ event, column });
    until = Math.max(until, endOf(event).getTime());
  }
  close();
  return out;
}

/** Open work first, then by day. Work without a day comes last. */
export function tasksInOrder(items: readonly TaskItem[]): TaskItem[] {
  const rank = { doing: 0, todo: 1, done: 2 };
  return [...items].sort((a, b) => Number(a.status === "done") - Number(b.status === "done") || (a.due ?? "9999").localeCompare(b.due ?? "9999") || rank[a.status] - rank[b.status]);
}
