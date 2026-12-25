import { type KeyboardEvent, type MouseEvent, type PointerEvent, type RefObject, useEffect, useRef, useState } from "react";
import { addDays, at, dayKey, endOf, isDay } from "../../tiles/time.js";
import type { CalendarEvent } from "../../tiles/types.js";

/** Where an event would go, or the time that is being drawn for a new one. */
export interface Ghost { event?: CalendarEvent; start: Date; end: Date }
/** What the host is told. A whole day is a date, and `end` is the last day. Without one the event never said when it ends. */
export interface NewTime { start: string; end?: string }
export interface Moving {
  /** Which events can be moved. Without it, none. */
  movable?: (event: CalendarEvent) => boolean;
  onMove?: (event: CalendarEvent, to: NewTime) => void;
  onCreate?: (start: Date, end?: Date) => void;
}
type How = "move" | "end" | "new";
interface Grab { how: How; event?: CalendarEvent; x: number; y: number; touch: boolean; on: boolean; offset: number; from: Date; ghost?: Ghost; stop: AbortController }

const STEP = 15, MINUTE = 60_000, DAY = 1_440;
/** A finger rests this long before it takes an event, so that moving it earlier still scrolls the page. */
const HOLD = 400, SLACK = 5;
const minutesOf = (date: Date) => date.getHours() * 60 + date.getMinutes();
const onDay = (day: Date, minutes: number) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, minutes);
const snap = (minutes: number) => Math.round(minutes / STEP) * STEP;
const between = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const daysFrom = (a: Date, b: Date) => Math.round((addDays(b, 0).getTime() - addDays(a, 0).getTime()) / (DAY * MINUTE));

function newTime({ event, start, end }: Ghost): NewTime {
  if (event && isDay(event.start)) return { start: dayKey(start), ...(event.end ? { end: dayKey(addDays(end, -1)) } : {}) };
  const sameLength = event && !event.end && end.getTime() - start.getTime() === endOf(event).getTime() - at(event.start).getTime();
  return { start: start.toISOString(), ...(sameLength ? {} : { end: end.toISOString() }) };
}

/** Moves `event` by whole days and minutes. */
function shifted(event: CalendarEvent, start: Date): Ghost {
  const was = at(event.start), until = endOf(event);
  return { event, start, end: isDay(event.start) ? addDays(start, daysFrom(was, until)) : new Date(start.getTime() + until.getTime() - was.getTime()) };
}

/**
 * Taking an event to another time: with the mouse, with a finger after resting on it, or with Alt and the arrow keys. The
 * event stays where it is and a copy shows where it would go. Nothing is changed before the person lets go or presses Enter.
 */
export function useMoving(root: RefObject<HTMLElement | null>, first: number, rows: number, { movable, onMove, onCreate }: Moving) {
  const [ghost, setGhost] = useState<Ghost>();
  const grab = useRef<Grab>(undefined);
  // The page would scroll under the finger that holds an event. Only a listener that is there from the start may stop it.
  useEffect(() => {
    const node = root.current, hold = (event: TouchEvent) => { if (grab.current?.on) event.preventDefault(); };
    node?.addEventListener("touchmove", hold, { passive: false });
    return () => { node?.removeEventListener("touchmove", hold); grab.current?.stop.abort(); };
  }, [root]);

  /** The day and minute under the pointer. Beyond the edges it is the nearest day. */
  const under = (x: number, y: number): { day: Date; minutes: number } | undefined => {
    const all = [...root.current?.querySelectorAll<HTMLElement>(".uc-day") ?? []].map(node => ({ node, box: node.getBoundingClientRect() })).filter(({ box }) => box.width > 0);
    const away = ({ left, right }: DOMRect) => Math.max(left - x, x - right, 0);
    const nearest = all.reduce<(typeof all)[number] | undefined>((best, item) => best && away(best.box) <= away(item.box) ? best : item, undefined);
    if (!nearest?.node.dataset["day"]) return;
    const { top, height } = nearest.box;
    return { day: at(nearest.node.dataset["day"]), minutes: (first + ((y - top) / (height || 1)) * rows) * 60 };
  };
  const target = ({ how, event, offset, from }: Grab, x: number, y: number): Ghost | undefined => {
    const place = under(x, y);
    if (!place) return;
    const { day, minutes } = place;
    if (how === "move" && event) return shifted(event, isDay(event.start) ? addDays(day, -offset) : onDay(day, between(snap(minutes - offset), 0, DAY - STEP)));
    const now = onDay(how === "new" ? from : day, between(snap(minutes), 0, DAY));
    if (how === "new") return now < from ? { start: now, end: from } : { start: from, end: now > from ? now : new Date(from.getTime() + STEP * MINUTE) };
    return event && { event, start: from, end: new Date(Math.max(from.getTime() + STEP * MINUTE, now.getTime())) };
  };
  const show = (next: Ghost | undefined) => { if (grab.current) grab.current.ghost = next; setGhost(next); };
  const leave = () => { grab.current?.stop.abort(); grab.current = undefined; setGhost(undefined); };
  const done = (last: Ghost | undefined) => {
    leave();
    if (!last) return;
    const { event, start, end } = last;
    if (!event) onCreate?.(start, end);
    else if (start.getTime() !== at(event.start).getTime() || end.getTime() !== endOf(event).getTime()) onMove?.(event, newTime(last));
  };

  const take = (pointer: PointerEvent, how: How, event?: CalendarEvent) => {
    // A new event is drawn with the mouse only. A finger on a free hour scrolls.
    if (pointer.button !== 0 || grab.current?.on || how === "new" && pointer.pointerType !== "mouse") return;
    const { clientX: x, clientY: y } = pointer, place = under(x, y);
    if (!place) return;
    grab.current?.stop.abort();
    const stop = new AbortController(), { signal } = stop, touch = pointer.pointerType === "touch";
    const from = event ? at(event.start) : onDay(place.day, between(Math.floor(place.minutes / STEP) * STEP, 0, DAY - STEP));
    // Held where it was taken, so an event never jumps to the pointer.
    const offset = !event ? 0 : isDay(event.start) ? daysFrom(from, place.day) : place.minutes + daysFrom(from, place.day) * DAY - minutesOf(from);
    const mine: Grab = grab.current = { how, event, x, y, touch, on: false, offset, from, stop };
    const begin = () => { mine.on = true; show(target(mine, mine.x, mine.y)); };
    const wait = touch ? setTimeout(begin, HOLD) : undefined;
    signal.addEventListener("abort", () => clearTimeout(wait));
    window.addEventListener("pointermove", move => {
      const far = Math.hypot(move.clientX - x, move.clientY - y) > SLACK;
      mine.x = move.clientX;
      mine.y = move.clientY;
      if (mine.on) show(target(mine, mine.x, mine.y));
      else if (far && touch) leave();
      else if (far) begin();
    }, { signal });
    window.addEventListener("pointerup", () => {
      if (!mine.on) return leave();
      // Letting go is not a click on what happens to be there.
      const quiet = (click: Event) => { click.stopPropagation(); click.preventDefault(); };
      window.addEventListener("click", quiet, { capture: true, once: true });
      setTimeout(() => window.removeEventListener("click", quiet, { capture: true }));
      done(mine.ghost);
    }, { signal });
    window.addEventListener("pointercancel", leave, { signal });
    window.addEventListener("keydown", key => { if (key.key === "Escape" && mine.on) { key.stopPropagation(); leave(); } }, { signal, capture: true });
  };

  const keys = (key: KeyboardEvent, event: CalendarEvent) => {
    const mine = ghost?.event?.id === event.id && !grab.current ? ghost : undefined;
    const stop = () => { key.preventDefault(); key.stopPropagation(); };
    if (mine && key.key === "Enter") { stop(); return done(mine); }
    if (mine && key.key === "Escape") { stop(); return setGhost(undefined); }
    const by = { ArrowUp: [0, -STEP], ArrowDown: [0, STEP], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[key.key];
    if (!key.altKey || !by || !onMove || !movable?.(event)) return;
    stop();
    const [days = 0, minutes = 0] = by, { start, end } = mine ?? shifted(event, at(event.start)), whole = isDay(event.start);
    if (whole && minutes) return;
    if (key.shiftKey && minutes) return setGhost({ event, start, end: new Date(Math.max(start.getTime() + STEP * MINUTE, end.getTime() + minutes * MINUTE)) });
    const next = onDay(addDays(start, days), minutesOf(start) + minutes);
    setGhost({ event, start: next, end: whole ? addDays(end, days) : new Date(next.getTime() + end.getTime() - start.getTime()) });
  };

  return {
    ghost,
    /** Whether the pointer holds something now. */
    held: !!grab.current?.on,
    grip: (event: CalendarEvent) => movable?.(event) && onMove ? {
      "data-movable": "",
      onPointerDown: (pointer: PointerEvent) => take(pointer, "move", event),
      onKeyDown: (key: KeyboardEvent) => keys(key, event),
      onBlur: () => { if (!grab.current) setGhost(undefined); },
      // A long press would open the browser's own menu.
      onContextMenu: (menu: MouseEvent) => { if (grab.current?.touch) menu.preventDefault(); },
    } : {},
    stretch: (event: CalendarEvent) => movable?.(event) && onMove ? (pointer: PointerEvent) => { pointer.stopPropagation(); take(pointer, "end", event); } : undefined,
    draw: onCreate && ((pointer: PointerEvent) => { if (pointer.target === pointer.currentTarget) take(pointer, "new"); }),
  };
}
