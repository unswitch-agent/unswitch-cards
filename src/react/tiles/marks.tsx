import type { CSSProperties, ReactNode } from "react";
import { addDays, columns, dayKey, endOf, eventsOn, hours, isDay, at } from "../../tiles/time.js";
import { type CalendarEvent, type ChartPoint, TASK_STATUSES, type TaskItem, type TileContent, type TileFileKind } from "../../tiles/types.js";
import { useTileHost } from "./host.js";

const PATHS = {
  list: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01",
  tasks: "M4 6.5l1.5 1.5L8.5 5M4 14.5l1.5 1.5L8.5 13M12 7h8M12 15h8",
  inbox: "M4 13l2.4-7.2A1 1 0 0 1 7.3 5h9.4a1 1 0 0 1 1 .8L20 13v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 13h4.5l1.5 2.5h4l1.5-2.5H20",
  calendar: "M5 6h14v14H5zM5 10.5h14M9 3.5V7M15 3.5V7",
  today: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4",
  note: "M6 4h12v16H6zM9 8.5h6M9 12h6M9 15.5h3.5",
  document: "M6 3.5h8L18.5 8v12.5H6zM14 3.5V8h4.5M9 12h6M9 15.5h6",
  sheet: "M4 5h16v14H4zM4 10h16M4 14.5h16M10 5v14",
  slides: "M4 5h16v11H4zM12 16v4M8.5 20h7",
  pdf: "M6 3.5h8L18.5 8v12.5H6zM14 3.5V8h4.5M9 13h6M9 16.5h4",
  picture: "M4 5h16v14H4zM4 16l4.5-4.5 4 4 2.5-2.5 5 5M15 9h.01",
  video: "M4 6h11v12H4zM15 10.5l5-3v9l-5-3",
  chart: "M5 4v15h15M8.5 15l3.5-4.5 3 2.5 4-6",
  other: "M6 3.5h8L18.5 8v12.5H6zM14 3.5V8h4.5",
  number: "M9 4L7 20M17 4l-2 16M4.5 9h16M3.5 15h16",
  stats: "M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 13h7v6h-7z",
  progress: "M4 7h16M4 12h10M4 17h6",
  play: "M8 5.5v13l10.5-6.5z",
  pause: "M8 5.5v13M16 5.5v13",
  check: "M5 12.5l4.5 4.5L19 7.5",
  back: "M14.5 6l-6 6 6 6",
  plus: "M12 5.5v13M5.5 12h13",
  close: "M6.5 6.5l11 11M17.5 6.5l-11 11",
  next: "M9.5 6l6 6-6 6",
  open: "M14.5 5.5l4 4L9 19H5v-4zM12.5 7.5l4 4",
  down: "M12 5v14M6.5 13.5L12 19l5.5-5.5",
  sort: "M7.5 5v14M4 15.5l3.5 3.5 3.5-3.5M13.5 6.5h7M13.5 12h5M13.5 17.5h3",
  star: "M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1.1 5.9L12 16.8l-5.3 2.9 1.1-5.9L3.5 9.7l5.9-.8z",
  clip: "M19.5 11l-8 8a4.7 4.7 0 0 1-6.6-6.6L13 4.3a3.1 3.1 0 0 1 4.4 4.4l-8.1 8.1a1.6 1.6 0 0 1-2.2-2.2L14.3 7.4",
} as const;

export function Icon({ name, className }: { name: keyof typeof PATHS; className?: string }) {
  return <svg className={className ? `uc-icon ${className}` : "uc-icon"} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={PATHS[name]} /></svg>;
}
/** The day of the month on a page of a calendar. It stands where other tiles have their icon, so it never looks like a count. */
export const DateIcon = ({ day }: { day: Date }) => <span className="uc-date"><b>{day.getDate()}</b></span>;
export const iconOf = (content: TileContent): keyof typeof PATHS => content.type === "file" ? content.kind : content.type === "audio" ? "play" : content.type;

const TOP = 2;
const BOTTOM = 98;
/** Where each value sits in a 100 by 100 box. Bars start at zero, a line fills the height it has. */
export function plot(points: readonly ChartPoint[], bars?: boolean) {
  const known = points.flatMap(({ value }) => value === null ? [] : [value]);
  const low = Math.min(...known, ...(bars ? [0] : []));
  const high = Math.max(...known, ...(bars ? [0] : []));
  const y = (value: number) => high === low ? (TOP + BOTTOM) / 2 : BOTTOM - ((value - low) / (high - low)) * (BOTTOM - TOP);
  const step = 100 / (bars ? points.length : Math.max(1, points.length - 1));
  return { low, high, y, step, x: (index: number) => bars ? (index + 0.5) * step : points.length === 1 ? 50 : index * step };
}

/** About how wide words are, as a share of their own font size. Letters differ, so this errs on the wide side. */
export const widthOf = (text: string) => [...text].reduce((sum, letter) => sum + (/[\s.,:;'’!|·()ijl]/.test(letter) ? 0.32 : /[\d\p{Ll}\p{Sc}+–-]/u.test(letter) ? 0.58 : /[\p{Lu}%&@]/u.test(letter) ? 0.72 : 1.05), 0);

/** Which points are named, so that no two names can touch: all of them, or every second or third one up to the last. `room` is a share of the font size too. */
export function named(points: readonly ChartPoint[], room: number): number[] {
  const all = points.flatMap(({ label }, index) => label ? [index] : []);
  const longest = Math.max(0, ...all.map(index => widthOf(points[index]?.label ?? "") + 0.9));
  const count = Math.floor(room / longest);
  if (all.length <= Math.max(1, count)) return all;
  // Two names always have room, one at each end.
  const step = count < 3 ? all.length - 1 : Math.ceil(all.length / count);
  return all.filter((_, index) => (all.length - 1 - index) % step === 0);
}

/** Names under a chart, each below its own point. A name gets as much room as there is up to the next one, and ends in dots after that. */
export function Ticks({ points, bars, room }: { points: readonly ChartPoint[]; bars?: boolean; room: number }) {
  const { x, step } = plot(points, bars);
  const shown = named(points, room);
  if (!shown.length) return null;
  // Below every bar a name stands in the middle. Otherwise the outer ones line up with the edges, so none can leave the chart.
  const middle = bars && shown.length === points.length;
  const gap = Math.min(...shown.slice(1).map((index, before) => x(index) - x(shown[before] ?? 0))) / 100;
  const width = middle ? step : shown.length < 2 ? 100 : 100 * gap / (1 + gap);
  return (
    <div className="uc-ticks" aria-hidden>
      {shown.map(index => <span key={index} style={{ left: `${x(index)}%`, maxWidth: `calc(${width.toFixed(2)}% - 0.25rem)`, transform: `translateX(-${middle ? 50 : x(index)}%)` }}>{points[index]?.label}</span>)}
    </div>
  );
}

/** The shape of the numbers, with no axis. A tile opens the real chart. */
export function Spark({ points, bars, marked }: { points: readonly ChartPoint[]; bars?: boolean; marked?: number }) {
  const { x, y, step, low } = plot(points, bars);
  // Two bars don't fill a wide tile between them.
  const thick = Math.min(step * 0.72, 16);
  const line = points.map(({ value }, index) => value === null ? "" : `${index && points[index - 1]?.value !== null ? "L" : "M"}${x(index).toFixed(2)} ${y(value).toFixed(2)}`).join("");
  // The space under a line without gaps is tinted, which makes its shape easier to see.
  const area = !bars && points.length > 2 && points.every(({ value }) => value !== null) && `${line}L100 100L0 100Z`;
  const last = points.findLast(({ value }) => value !== null);
  // A point with a gap on both sides has no line, so it is drawn as a dot.
  const alone = points.flatMap(({ value }, index) => value !== null && (points[index - 1]?.value ?? null) === null && (points[index + 1]?.value ?? null) === null ? [{ index, value }] : []);
  return (
    <svg className="uc-spark" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
      {bars && low < 0 && <path d={`M0 ${y(0)}H100`} stroke="currentColor" strokeWidth={1} opacity={0.45} vectorEffect="non-scaling-stroke" />}
      {bars ? points.map(({ value }, index) => value !== null && (
        <rect key={index} x={x(index) - thick / 2} width={thick} y={Math.min(y(value), y(0))} height={Math.max(0.8, Math.abs(y(value) - y(0)))} fill="currentColor" opacity={marked === undefined || marked === index ? 1 : 0.45} />
      )) : <>
        {area && <path d={area} fill="currentColor" opacity={0.1} />}
        <path d={line} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        {last && !alone.length && <path d={`M${x(points.indexOf(last))} ${y(last.value ?? 0)}h0`} stroke="currentColor" strokeWidth={7} strokeLinecap="round" vectorEffect="non-scaling-stroke" />}
        {alone.map(({ index, value }) => <path key={index} d={`M${x(index)} ${y(value)}h0`} stroke="currentColor" strokeWidth={6} strokeLinecap="round" vectorEffect="non-scaling-stroke" />)}
      </>}
    </svg>
  );
}

/** The day as a line, with a mark for each event and one for now. */
export function DayLine({ events, day }: { events: readonly CalendarEvent[]; day: Date }) {
  const { now, hour: named } = useTileHost();
  const timed = eventsOn(events, day).filter(event => !isDay(event.start));
  const onDay = (moment: Date) => dayKey(moment) === dayKey(day) ? hours(moment) : moment < day ? 0 : 24;
  const from = Math.floor(Math.min(8, ...timed.map(event => onDay(at(event.start)))));
  const to = Math.ceil(Math.max(18, ...timed.map(event => onDay(endOf(event)))));
  const place = (hour: number) => `${Math.min(100, Math.max(0, ((hour - from) / (to - from)) * 100))}%`;
  const laid = columns(timed);
  const marks = [from, Math.round((from + to) / 2), to];
  return (
    <div className="uc-dayline" aria-hidden>
      <div>{laid.map(({ event, column, of }) => {
        const start = onDay(at(event.start));
        return <i key={event.id} data-major={event.major || undefined} data-past={endOf(event) <= now || undefined} style={{ left: place(start), width: `max(4px, calc(${place(onDay(endOf(event)))} - ${place(start)} - 2px))`, top: `${(column / of) * 100}%`, height: `calc(${100 / of}% - ${of > 1 ? 1 : 0}px)` }} />;
      })}</div>
      {dayKey(now) === dayKey(day) && hours(now) >= from && hours(now) <= to && <u style={{ left: place(hours(now)) }} />}
      {marks.map((hour, index) => <span key={hour} data-end={["start", undefined, "end"][index]} style={{ left: place(hour) }}>{named(hour)}</span>)}
    </div>
  );
}

/** The next seven days side by side, each with what `mark` draws on it. */
export function Week({ short, kind, mark }: { short?: boolean; kind: "events" | "tasks"; mark: (day: Date) => { drawn: ReactNode; busy: boolean } }) {
  const { now, date } = useTileHost();
  return (
    <div className="uc-week" data-kind={kind} aria-hidden>
      {Array.from({ length: 7 }, (_, index) => addDays(now, index)).map((day, index) => {
        const { drawn, busy } = mark(day);
        return <div key={dayKey(day)} data-today={index === 0 || undefined} data-busy={busy || undefined} data-weekend={[0, 6].includes(day.getDay()) || undefined}><span>{date(day, { weekday: short ? "narrow" : "short" })}</span><b>{day.getDate()}</b><div>{drawn}</div></div>;
      })}
    </div>
  );
}

/** A week of events, each one as long as it lasts. */
export function EventWeek({ events, short }: { events: readonly CalendarEvent[]; short?: boolean }) {
  const { now } = useTileHost();
  const days = Array.from({ length: 7 }, (_, index) => addDays(now, index));
  const timed = (day: Date) => eventsOn(events, day).filter(event => !isDay(event.start));
  const on = (moment: Date, day: Date) => dayKey(moment) === dayKey(day) ? hours(moment) : moment < day ? 0 : 24;
  const all = days.flatMap(day => timed(day).map(event => [on(at(event.start), day), on(endOf(event), day)] as const));
  const from = Math.min(8, ...all.map(([start]) => start)), to = Math.max(19, ...all.map(([, end]) => end));
  const place = (hour: number) => ((hour - from) / (to - from)) * 100;
  return <Week short={short} kind="events" mark={day => {
    const own = timed(day), whole = eventsOn(events, day).length > own.length;
    return { busy: whole || own.length > 0, drawn: <>
      {whole && <em />}
      {columns(own).map(({ event, column, of }) => { const top = place(on(at(event.start), day)); return <i key={event.id} data-major={event.major || undefined} data-past={endOf(event) <= now || undefined} style={{ top: `${top}%`, height: `max(3px, ${(place(on(endOf(event), day)) - top).toFixed(1)}% - 1px)`, left: `${(column / of) * 100}%`, width: `calc(${100 / of}% - ${of > 1 ? 1 : 0}px)` }} />; })}
    </> };
  }} />;
}

/** As many blocks as a column has room for. The number above them counts all. */
const MOST = 5;
/** Tasks without days, one block for each under its state. */
export function TaskStates({ items }: { items: readonly TaskItem[] }) {
  const { strings } = useTileHost();
  return (
    <div className="uc-week" data-kind="tasks" style={{ "--uc-days": TASK_STATUSES.length } as CSSProperties} aria-hidden>
      {TASK_STATUSES.map(status => {
        const own = items.filter(item => item.status === status);
        return <div key={status} data-busy={own.length > 0 || undefined}><span>{strings[status]}</span><b>{own.length}</b><div>{own.slice(0, MOST).map(item => <i key={item.id} data-doing={status === "doing" || undefined} data-past={status === "done" || undefined} />)}</div></div>;
      })}
    </div>
  );
}

/** A week of tasks, one block for each. */
export function TaskWeek({ items, short }: { items: readonly TaskItem[]; short?: boolean }) {
  return <Week short={short} kind="tasks" mark={day => {
    const due = items.filter(item => item.status !== "done" && item.due?.slice(0, 10) === dayKey(day));
    return { busy: due.length > 0, drawn: <>{due.length > 0 && <small>{due.length}</small>}{due.slice(0, MOST).map(item => <i key={item.id} data-doing={item.status === "doing" || undefined} />)}</> };
  }} />;
}

const WAVE = Array.from({ length: 48 }, (_, index) => 0.22 + 0.74 * Math.abs(Math.sin(index * 0.9) * Math.cos(index * 0.37 + 1)));
/** A drawing of sound, filled as far as it has played. It is not measured from the recording. */
export function Wave({ played = 0 }: { played?: number }) {
  return <span className="uc-wave" aria-hidden>{WAVE.map((height, index) => <i key={index} data-on={index / WAVE.length < played || undefined} style={{ height: `${Math.round(height * 100)}%` }} />)}</span>;
}

/** What kind of file it is, at a glance. */
export function FileSketch({ kind }: { kind: TileFileKind }) {
  const lines: Record<TileFileKind, ReactNode> = {
    document: <><b /><u /><u /><u /><u /></>,
    pdf: <><b /><u /><u /><u /></>,
    sheet: Array.from({ length: 12 }, (_, index) => <u key={index} />),
    slides: <><b /><u /></>,
    picture: <><u /><u /></>,
    video: <Icon name="play" />,
    chart: [40, 65, 50, 85, 72].map(height => <u key={height} style={{ height: `${height}%` }} />),
    other: <Icon name="other" />,
  };
  return <span className="uc-sketch" data-kind={kind} aria-hidden>{lines[kind]}</span>;
}

export const initials = (name: string) => name.replace(/[^\p{L}\p{N}\s]/gu, "").split(/\s+/).filter(Boolean).slice(0, 2).map(word => word.charAt(0).toUpperCase()).join("") || "?";
/** One of five colors, always the same one for the same name. */
export const shade = (name: string) => [...name].reduce((sum, letter) => (sum * 31 + (letter.codePointAt(0) ?? 0)) % 997, 7) % 5;
export function Avatar({ name }: { name: string }) {
  return <span className="uc-avatar" data-shade={shade(name)} aria-hidden>{initials(name)}</span>;
}
