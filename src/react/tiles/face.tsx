import type { CSSProperties, ReactNode } from "react";
import { addDays, at, dayKey, endOf, eventsOn, isDay, tasksInOrder, upcoming } from "../../tiles/time.js";
import type { CalendarEvent, ChartPoint, InboxMessage, TaskItem, TileContent, TileContentMap, TileSize } from "../../tiles/types.js";
import { Bar, Big, Change, Check, Figure, Names, Quiet, Rows, type TileRow } from "./blocks.js";
import { useTileHost } from "./host.js";
import { Avatar, DayLine, EventWeek, FileSketch, Icon, iconOf, named, Spark, TaskWeek, Ticks, Wave, widthOf } from "./marks.js";
import { type TileSide, TileSides, type TileSidesProps } from "./sides.js";

/** How many rows of each type fit at each size. The catalog says the same in words. */
const ROWS = {
  list: { small: 0, medium: 3, wide: 3, large: 6 },
  tasks: { small: 0, medium: 3, wide: 2, large: 5 },
  inbox: { small: 0, medium: 3, wide: 3, large: 6 },
  progress: { small: 0, medium: 2, wide: 2, large: 5 },
  stats: { small: 1, medium: 3, wide: 6, large: 6 },
} as const satisfies Record<string, Record<TileSize, number>>;

type Room = Exclude<TileSize, "small">;
type Host = ReturnType<typeof useTileHost>;

export interface TilePlayer {
  playing: boolean;
  /** From 0 to 1. */
  played: number;
  onToggle: () => void;
}

const share = (part: number, whole: number) => whole ? part / whole : 0;
const percent = (part: number) => `${Math.round(part * 100)}%`;
const length = (seconds: number) => {
  const all = Math.round(seconds), two = (part: number) => String(part).padStart(2, "0"), hours = Math.floor(all / 3600), minutes = Math.floor(all / 60) % 60;
  return hours ? `${hours}:${two(minutes)}:${two(all % 60)}` : `${minutes}:${two(all % 60)}`;
};
const average = (items: readonly { progress?: number }[]) => {
  const known = items.flatMap(({ progress }) => progress === undefined ? [] : [progress]);
  return known.length ? known.reduce((sum, progress) => sum + progress, 0) / known.length : undefined;
};
const open = (items: readonly TaskItem[]) => tasksInOrder(items).filter(item => item.status !== "done");
const dueBy = (items: readonly TaskItem[], day: Date) => { const last = dayKey(day); return open(items).filter(item => item.due && item.due.slice(0, 10) <= last); };

/** The one number a small tile has room for. */
function badge(content: TileContent, now: Date): string | undefined {
  const some = (count: number) => count ? String(count) : undefined;
  switch (content.type) {
    case "list": return some(content.items.filter(item => !item.done).length);
    case "tasks": return some(open(content.items).length);
    case "inbox": return some(content.messages.filter(message => message.unread).length);
    case "calendar": return some(eventsOn(content.events, now).filter(event => endOf(event) > now).length);
    case "today": return some(content.tasks?.filter(item => item.status !== "done").length ?? 0);
    case "progress": { const done = average(content.items); return done === undefined ? undefined : percent(done); }
    default: return undefined;
  }
}

function PlayButton({ player }: { player?: TilePlayer }) {
  const { strings } = useTileHost();
  if (!player) return <span className="uc-play"><Icon name="play" /></span>;
  return <button type="button" className="uc-play" aria-label={player.playing ? strings.pause : strings.play} onClick={player.onToggle}><Icon name={player.playing ? "pause" : "play"} /></button>;
}

/** A time or a day, as large as it fits. AM and PM are smaller than the numbers. */
function When({ value }: { value: string }) {
  const { clockParts, strings } = useTileHost();
  if (isDay(value)) return <Big className="uc-at" text={strings.allDay} />;
  const parts = clockParts(at(value));
  return <Big className="uc-at" text={parts.filter(({ half }) => !half).map(part => part.value).join("") + "0"}>{parts.map(({ half, value: text }, index) => half ? <small key={index}>{text}</small> : text)}</Big>;
}

function NextEvent({ event }: { event: CalendarEvent }) {
  const { day, soon, now } = useTileHost();
  const today = eventsOn([event], now).length > 0;
  return (
    <div className="uc-next">
      <When value={event.start} />
      <p className="uc-lead"><bdi>{event.title}</bdi></p>
      <p className="uc-line">{[today ? soon(event.start) : day(at(event.start)), event.place].filter(Boolean).join(" · ")}</p>
    </div>
  );
}

function eventRows(events: readonly CalendarEvent[], { now, day, clock, strings }: Host, plain = false): TileRow[] {
  return events.map(event => {
    const start = at(event.start), today = eventsOn([event], now).length > 0;
    return { id: event.id, title: event.title, ...(plain ? {} : { detail: event.place }), value: isDay(event.start) ? (today ? strings.allDay : day(start)) : today ? clock(start) : `${day(start)} ${clock(start)}` };
  });
}

function calendarSides({ events }: TileContentMap["calendar"], size: Room, host: Host): TileSide[] {
  const { now, strings, date } = host;
  const ahead = upcoming(events, now), [next] = ahead;
  const week = { id: "week", note: strings.thisWeek, body: <EventWeek events={events} short={size === "medium"} /> };
  if (!next) return [{ id: "next", body: <div className="uc-next"><Big text={String(now.getDate())} /><p className="uc-lead">{strings.nothingPlanned}</p><p className="uc-line">{date(now, { weekday: "long", month: "long" })}</p></div> }];
  const later = [...ahead].sort((a, b) => at(a.start).getTime() - at(b.start).getTime()).filter(event => event.id !== next.id);
  const then = (count: number) => later.length ? [{ id: "then", note: strings.next, body: <Rows rows={eventRows(later.slice(0, count), host, size === "medium").map(row => size === "medium" ? { id: row.id, title: row.title, detail: row.value } : row)} /> }] : [];
  if (size === "medium") return [{ id: "next", body: <NextEvent event={next} /> }, ...then(3), week];
  // The line shows the day of the event above it, so the two never disagree.
  const shown = isDay(next.start) || eventsOn([next], now).length ? now : at(next.start);
  const line = <DayLine events={events} day={addDays(shown, 0)} />;
  if (size === "wide") return [{ id: "next", body: <div className="uc-split"><NextEvent event={next} />{line}</div> }, week, ...then(3)];
  return [{ id: "next", body: <><NextEvent event={next} />{line}<Rows rows={eventRows(later.slice(0, 4), host)} /></> }, week];
}

function taskRows(items: readonly TaskItem[], { strings, day, daysAway }: Host, size: Room): TileRow[] {
  return items.map(item => {
    const due = item.due && at(item.due), late = !!due && item.status !== "done" && daysAway(due) < 0;
    const when = due ? late ? strings.overdue : day(due) : undefined, more = [item.group, item.who].filter(Boolean).join(" · ");
    return {
      id: item.id, title: item.title, struck: item.status === "done", late, lead: <Check status={item.status} />, ...(item.status === "todo" ? {} : { said: strings[item.status] }),
      ...(size === "medium" ? { detail: when } : { detail: more, value: when }),
    };
  });
}

function tasksSides({ items }: TileContentMap["tasks"], size: Room, host: Host): TileSide[] {
  const { strings, now } = host;
  const sorted = tasksInOrder(items), left = open(items), due = dueBy(items, now), soon = dueBy(items, addDays(now, 6));
  const done = items.length - left.length;
  const said = strings.ofTotal.replace("{done}", String(done)).replace("{total}", String(items.length));
  const sum = <Figure text={String(due.length || left.length)} label={due.length ? strings.due : strings.open} />;
  const week = soon.length > 0 && <TaskWeek items={items} short={size !== "large"} />;
  if (size === "medium") return [
    { id: "next", body: <Rows rows={taskRows(sorted.slice(0, ROWS.tasks.medium), host, size)} /> },
    { id: "sum", note: said, body: <>{sum}{week || <div className="uc-foot-bar"><Bar done={share(done, items.length)} /></div>}</> },
  ];
  if (size === "wide") return [
    { id: "board", body: (
      <div className="uc-lanes-mini">
        {(["todo", "doing", "done"] as const).map(status => {
          const lane = sorted.filter(item => item.status === status);
          return (
            <div key={status} data-status={status}>
              <p><span>{strings[status]}</span> <span>{lane.length}</span></p>
              <ul>{lane.slice(0, ROWS.tasks.wide).map(item => <li key={item.id}><bdi>{item.title}</bdi></li>)}</ul>
            </div>
          );
        })}
      </div>
    ) },
    ...(left.length ? [week ? { id: "week", note: strings.thisWeek, body: <div className="uc-split">{sum}{week}</div> } : { id: "next", note: said, body: <Rows rows={taskRows(left.slice(0, 3), host, size)} /> }] : []),
  ];
  return [
    { id: "next", body: <><Rows rows={taskRows(sorted.slice(0, ROWS.tasks.large), host, size)} /><div className="uc-foot-bar"><Bar done={share(done, items.length)} /><p className="uc-line">{said}</p></div></> },
    ...(week ? [{ id: "week", note: strings.thisWeek, body: <>{sum}{week}<Rows rows={taskRows(soon.slice(0, 3), host, "medium")} /></> }] : []),
  ];
}

const waiting = (messages: readonly InboxMessage[]) => {
  const reply = messages.filter(message => message.needsReply);
  return reply.length ? { reply: true, messages: reply } : { reply: false, messages: messages.filter(message => message.unread) };
};

function Letter({ message: { from, subject, preview, at: sent }, size }: { message: InboxMessage; size: Room }) {
  const { moment } = useTileHost();
  return (
    <div className="uc-letter">
      <p className="uc-from-line"><Avatar name={from} /><span><bdi>{from}</bdi></span>{sent && size !== "medium" && <span className="uc-row-value">{moment(sent)}</span>}</p>
      <p className={size === "large" ? "uc-lead uc-headline" : "uc-lead"} data-lines={size === "wide" ? 1 : undefined}><bdi>{subject}</bdi></p>
      {preview && <p className="uc-text">{preview}</p>}
    </div>
  );
}

function inboxSides({ messages }: TileContentMap["inbox"], size: Room, host: Host): TileSide[] {
  const { strings, moment } = host;
  const need = waiting(messages), letters = (need.messages.length ? need.messages : messages).slice(0, 3);
  const said = need.reply ? strings.toReply : strings.unread;
  const backs = letters.map(message => ({ id: message.id, note: need.messages.length ? said : "", body: <Letter message={message} size={size} /> }));
  if (size === "medium") return [
    { id: "count", body: need.messages.length ? <><Figure text={String(need.messages.length)}><p className="uc-lead">{said}</p></Figure><Names names={need.messages.map(({ from }) => from)} /></> : <Quiet icon={<Icon name="check" />} title={strings.allRead} /> },
    ...backs,
  ];
  const rows = (some: readonly InboxMessage[]) => <Rows rows={some.map(({ id, from, subject, at: sent, unread, needsReply }) => ({
    id, title: from, detail: size === "large" && needsReply ? `${strings.needsReply} · ${subject}` : subject, value: sent && moment(sent), strong: unread, lead: <Avatar name={from} />,
  }))} />;
  if (size === "wide") return [{ id: "newest", body: rows(messages.slice(0, ROWS.inbox.wide)) }, ...backs];
  // A large one opens the message that matters most and lists the others below it.
  const [first] = letters;
  return first ? [{ id: "newest", body: <><Letter message={first} size={size} />{messages.length > 1 && rows(messages.filter(message => message !== first).slice(0, ROWS.inbox.large - 1))}</> }, ...backs.slice(1)] : [];
}

const largest = (points: readonly ChartPoint[]) => Math.max(0, ...points.map(({ value }) => value ?? 0));
/** How much room the names under a chart have, in widths of a letter, on the narrowest phone. */
const NAME_ROOM = { medium: 9, wide: 14, large: 24 } as const;
/** Bars with names too long to stand under them lie down, one to a row. */
function asRows({ points, bars }: TileContentMap["chart"], size: "wide" | "large"): boolean {
  return !!bars && points.length <= (size === "wide" ? 4 : 8) && points.every(({ label, value }) => label && value !== null && value >= 0) && named(points, NAME_ROOM[size]).length < points.length;
}

const measured = (points: readonly ChartPoint[] | undefined) => (points ?? []).flatMap(({ label, value }) => value === null ? [] : [{ label, value }]);
/** What a line of numbers comes to. */
function facts(points: readonly ChartPoint[], size: Room, { strings, locale }: Host, unit?: string): TileSide[] {
  const known = measured(points);
  if (known.length < 3) return [];
  const say = (value: number) => `${value.toLocaleString(locale, { maximumFractionDigits: Math.abs(value) < 100 ? 1 : 0 })}${unit ? ` ${unit}` : ""}`;
  // A large tile has room for the numbers themselves, the latest first.
  if (size === "large") return known.every(({ label }) => label) ? [{ id: "numbers", note: strings.numbers, body: <Rows rows={known.slice(-9).reverse().map(({ label, value }, index) => ({ id: String(index), title: label ?? "", value: say(value) }))} /> }] : [];
  const [low, high] = [known.reduce((a, b) => b.value < a.value ? b : a), known.reduce((a, b) => b.value > a.value ? b : a)];
  return low.value === high.value ? [] : [{ id: "facts", body: <Rows rows={[
    { id: "high", title: strings.highest, detail: high.label, value: say(high.value) },
    { id: "low", title: strings.lowest, detail: low.label, value: say(low.value) },
    { id: "average", title: strings.average, value: say(known.reduce((sum, { value }) => sum + value, 0) / known.length) },
  ]} /> }];
}

function chartSides(content: TileContentMap["chart"], size: Room, host: Host): TileSide[] {
  const { locale } = host;
  const { label, value, unit, points, bars } = content;
  const last = points.findLast(point => point.value !== null)?.value;
  const headline = value ?? (bars || last === undefined || last === null ? undefined : `${last.toLocaleString(locale)}${unit ? ` ${unit}` : ""}`);
  const drawn = size !== "medium" && asRows(content, size)
    ? <ul className="uc-bars">{points.map((point, index) => <li key={index}><bdi>{point.label}</bdi><Bar done={share(point.value ?? 0, largest(points))} /><span>{(point.value ?? 0).toLocaleString(locale)}</span></li>)}</ul>
    : <div className="uc-plot"><Spark points={points} bars={bars} />{size !== "medium" && <Ticks points={points} bars={bars} room={NAME_ROOM[size]} />}</div>;
  const words = <div className="uc-figure">{headline && <Big text={headline} />}<p className="uc-line">{label}</p></div>;
  return [{ id: "chart", body: size === "wide" ? <div className="uc-split">{words}{drawn}</div> : <>{words}{drawn}</> }, ...facts(points, size, host, unit)];
}

function numberSides({ value, label, change, good, trend }: TileContentMap["number"], size: Room, host: Host): TileSide[] {
  const words = <Figure text={value} label={label}><Change change={change} good={good} /></Figure>, line = measured(trend).length > 1 && trend;
  if (!line) return [{ id: "number", body: words }];
  const drawn = <div className="uc-plot"><Spark points={line} /></div>;
  if (size === "medium") return [{ id: "number", body: words }, { id: "trend", body: <><p className="uc-line">{label}</p><div className="uc-plot"><Spark points={line} /><Ticks points={line} room={NAME_ROOM.medium} /></div></> }];
  return [{ id: "number", body: size === "wide" ? <div className="uc-split">{words}{drawn}</div> : <>{words}{drawn}</> }, ...facts(line, size, host)];
}

/** Columns and rows for so many figures. A wide tile is low, a large one is not. */
const grid = (count: number, size: "wide" | "large") => size === "wide" ? (count <= 3 ? [count, 1] : count === 4 ? [2, 2] : [3, 2]) : count <= 3 ? [1, count] : [2, Math.ceil(count / 2)];

function statsSides({ items }: TileContentMap["stats"], size: Room): TileSide[] {
  const shown = items.slice(0, ROWS.stats[size]);
  /** One measure with room for how it went. */
  const alone = items.filter(({ trend, detail }) => measured(trend).length > 1 || detail).slice(0, 3).map(({ id, label, value, change, good, trend, detail }) => ({
    id: `one-${id}`, body: (() => {
      const words = <Figure text={value} label={label}><Change change={change} good={good} />{detail && size !== "medium" && <p className="uc-line">{detail}</p>}</Figure>;
      const drawn = measured(trend).length > 1 && <div className="uc-plot"><Spark points={trend ?? []} /></div>;
      return drawn && size === "wide" ? <div className="uc-split">{words}{drawn}</div> : <>{words}{drawn}</>;
    })(),
  }));
  if (size === "medium") {
    const [first, ...rest] = shown;
    return first ? [{ id: "first", body: <>
      <Figure text={first.value} label={first.label} />
      {rest.length > 0 && <Rows rows={rest.map(({ id, label, value }) => ({ id, title: label, value }))} />}
    </> }, ...alone] : [];
  }
  const [columns = 1, lines = 1] = grid(shown.length, size);
  // Side by side, all of them are as large as the longest one allows.
  const room = Math.max(...shown.map(({ value }) => widthOf(value)));
  return [{ id: "all", body: (
    <ul className="uc-stats" style={{ "--uc-columns": columns, "--uc-lines": lines } as CSSProperties}>
      {shown.map(({ id, label, value, change, good, trend }) => (
        <li key={id}>
          <div className="uc-figure"><Big text={value} room={room} /><p className="uc-line">{label}</p><Change change={change} good={good} /></div>
          {size === "large" && measured(trend).length > 1 && <div className="uc-plot"><Spark points={trend ?? []} /></div>}
        </li>
      ))}
    </ul>
  ) }, ...(items.length > 1 && size === "wide" ? alone : [])];
}

function todaySides({ headline, text, events, tasks }: TileContentMap["today"], size: Room, host: Host): TileSide[] {
  const { now, clock, strings } = host;
  const today = events ? upcoming(events, now).filter(event => eventsOn([event], now).length) : [], due = tasks ? open(tasks) : [];
  const rows = (most: number): TileRow[] => [
    ...today.slice(0, most).map(event => ({ id: event.id, title: event.title, [size === "medium" ? "detail" : "value"]: isDay(event.start) ? strings.allDay : clock(event.start), lead: <span className="uc-dot" data-major={event.major || undefined} aria-hidden /> })),
    ...due.slice(0, most).map(item => ({ id: item.id, title: item.title, lead: <Check status={item.status} /> })),
  ];
  const day = (most: number) => today.length + due.length ? [{ id: "day", note: strings.today, body: <Rows rows={rows(most)} /> }] : [];
  if (size === "medium") return [{ id: "headline", body: <p className="uc-lead" data-lines={5}>{headline}</p> }, ...(text ? [{ id: "text", body: <p className="uc-text">{text}</p> }] : []), ...day(2)];
  if (size === "wide") return [{ id: "headline", body: <><p className="uc-lead" data-lines={2}>{headline}</p>{text && <p className="uc-text">{text}</p>}</> }, ...day(2)];
  return [
    { id: "headline", body: <><p className="uc-lead uc-headline">{headline}</p>{text && <p className="uc-text">{text}</p>}{today.length + due.length > 0 && <Rows rows={rows(2)} />}</> },
    ...(today.length > 2 || due.length > 2 ? day(4) : []),
  ];
}

/** How much of a note the front has room for. What comes after that is on the back. */
const FRONT_TEXT = { medium: 90, wide: 170, large: 460 } as const;
function noteSides({ title, text }: TileContentMap["note"], size: Room): TileSide[] {
  const words = title && <p className="uc-lead"><bdi>{title}</bdi></p>;
  const parts = text.split(/\n+/).filter(part => part.trim());
  let taken = 0;
  const from = parts.findIndex(part => (taken += part.length) > FRONT_TEXT[size]);
  const rest = from > 0 ? parts.slice(from).join("\n") : "";
  return [
    { id: "note", body: size === "wide" && words ? <div className="uc-split">{words}<p className="uc-text">{text}</p></div> : <>{words}<p className="uc-text">{text}</p></> },
    ...(rest ? [{ id: "rest", body: <p className="uc-text">{rest}</p> }] : []),
  ];
}

function listSides({ items }: TileContentMap["list"], size: Room, { strings }: Host): TileSide[] {
  const rows = (some: typeof items) => <Rows rows={some.map(({ id, title, detail, value, done }) => ({
    id, title, value, struck: done, ...(done ? { said: strings.done } : {}), ...(done === undefined ? {} : { lead: <Check status={done ? "done" : "todo"} /> }), ...(size === "medium" ? {} : { detail }),
  }))} />;
  const most = ROWS.list[size], more = items.slice(most, most * 2);
  return [{ id: "first", body: rows(items.slice(0, most)) }, ...(more.length ? [{ id: "more", body: rows(more) }] : [])];
}

function progressSides({ items }: TileContentMap["progress"], size: Room): TileSide[] {
  return [
    { id: "all", body: <Rows rows={items.slice(0, ROWS.progress[size]).map(({ id, title, detail, progress }) => ({ id, title, done: progress, ...(progress === undefined ? {} : { said: percent(progress) }), ...(size === "medium" ? {} : { detail }) }))} /> },
    ...(size === "large" ? [] : items).filter(({ progress }) => progress !== undefined).slice(0, 3).map(({ id, title, detail, progress = 0 }) => ({
      id: `one-${id}`, body: <><Figure text={percent(progress)}><p className="uc-lead"><bdi>{title}</bdi></p>{detail && <p className="uc-line">{detail}</p>}</Figure><div className="uc-foot-bar"><Bar done={progress} /></div></>,
    })),
  ];
}

function sidesOf(content: TileContent, size: Room, host: Host, player?: TilePlayer): TileSide[] {
  const none = [{ id: "none", body: <Quiet icon={<Icon name={iconOf(content)} />} title={host.strings.empty} /> }];
  switch (content.type) {
    case "list": return content.items.length ? listSides(content, size, host) : none;
    case "tasks": return content.items.length ? tasksSides(content, size, host) : none;
    case "inbox": return content.messages.length ? inboxSides(content, size, host) : none;
    case "calendar": return calendarSides(content, size, host);
    case "today": return todaySides(content, size, host);
    case "note": return noteSides(content, size);
    case "file": {
      const { title, line, kind } = content;
      const words = <div className="uc-figure"><p className="uc-lead"><bdi>{title}</bdi></p>{size !== "medium" && line && <p className="uc-line">{line}</p>}</div>;
      return [
        { id: "file", body: size === "wide" ? <div className="uc-split"><FileSketch kind={kind} />{words}</div> : <><FileSketch kind={kind} />{words}</> },
        ...(size === "medium" && line ? [{ id: "line", body: <><p className="uc-lead" data-lines={2}><bdi>{title}</bdi></p><p className="uc-text">{line}</p></> }] : []),
      ];
    }
    case "audio": {
      const button = <PlayButton player={player} />;
      const time = <span className="uc-time">{length(content.seconds)}</span>;
      // Its button has to stay where it is, so this one never turns.
      return [{ id: "audio", body: size === "medium" ? <div className="uc-sound">{button}{time}</div>
        : <><div className="uc-sound">{button}<Wave played={player?.played} />{time}</div>{size === "large" && content.transcript && <p className="uc-text">{content.transcript}</p>}</> }];
    }
    case "chart": return chartSides(content, size, host);
    case "number": return numberSides(content, size, host);
    case "stats": return content.items.length ? statsSides(content, size) : none;
    case "progress": return content.items.length ? progressSides(content, size) : none;
  }
}

/** How many there are, when the tile may not have room for all of them. Long titles leave room for fewer rows. */
function total(content: TileContent, size: TileSize): number | undefined {
  switch (content.type) {
    case "inbox": return content.messages.length > ROWS.inbox[size] ? content.messages.length : undefined;
    case "tasks": return size === "medium" && content.items.length > 1 ? content.items.length : undefined;
    case "stats": return content.items.length > ROWS.stats[size] ? content.items.length : undefined;
    case "list": case "progress": return content.items.length > (size === "medium" ? 1 : ROWS[content.type][size]) ? content.items.length : undefined;
    default: return undefined;
  }
}

/** A small tile's front: what it is, and one number. */
export function SmallFront({ icon, count }: { icon: ReactNode; count?: string }) {
  return <p className="uc-top">{icon}{count && <span className="uc-count" data-long={count.length > 2 || undefined}>{count}</span>}</p>;
}
/** A small tile's back: a few words, or one figure and what it is. */
export function SmallBack({ figure, words }: { figure?: string; words?: string }) {
  return <div className="uc-tiny">{figure && <Big text={figure} />}{words && <p data-lines={figure ? 1 : undefined}><bdi>{words}</bdi></p>}</div>;
}

function smallSides(content: TileContent, { now, date, clock, day, strings }: Host, player?: TilePlayer): TileSide[] {
  const back = (figure?: string, words?: string): TileSide[] => figure || words ? [{ id: "back", body: <SmallBack figure={figure} words={words} /> }] : [];
  const front = (body: ReactNode) => ({ id: "front", body });
  const usual = front(<SmallFront icon={content.type === "calendar" ? <span className="uc-date"><b>{now.getDate()}</b></span> : <Icon name={iconOf(content)} />} count={badge(content, now)} />);
  switch (content.type) {
    case "number": return [front(<Big text={content.value} />), ...back(undefined, content.change && `${content.change} · ${content.label}`)];
    case "stats": { const [first, ...rest] = content.items; return first ? [front(<Big text={first.value} />), ...rest.slice(0, 3).map(({ id, label, value }) => ({ id, body: <SmallBack figure={value} words={label} /> }))] : [usual]; }
    case "chart": { const last = content.value ?? measured(content.points).at(-1)?.value.toLocaleString(); return [front(<div className="uc-plot"><Spark points={content.points} bars={content.bars} /></div>), ...back(last)]; }
    case "audio": return [player ? front(<PlayButton player={player} />) : usual];
    case "calendar": {
      const [next] = upcoming(content.events, now);
      return [usual, ...(next ? back(isDay(next.start) || !eventsOn([next], now).length ? day(at(next.start)) : clock(next.start), next.title) : back(undefined, date(now, { weekday: "long" })))];
    }
    case "tasks": { const due = dueBy(content.items, now), [next] = due.length ? due : open(content.items); return [usual, ...(due.length ? back(String(due.length), strings.due) : []), ...(next ? [{ id: next.id, body: <SmallBack words={next.title} /> }] : [])]; }
    case "inbox": return [usual, ...waiting(content.messages).messages.slice(0, 3).map(({ id, from }) => ({ id, body: <SmallBack words={from} /> }))];
    case "today": return [usual, ...back(undefined, content.headline)];
    case "list": case "progress": return [usual, ...content.items.slice(0, 3).map(({ id, title }) => ({ id, body: <SmallBack words={title} /> }))];
    case "note": return [usual, ...back(undefined, content.title ?? content.text)];
    case "file": return [usual, ...back(undefined, content.title)];
  }
}

/** Unread mail that came in last. The tile turns to it as it arrives. */
function newsOf(content: TileContent, size: TileSize): TileSidesProps["news"] {
  if (content.type !== "inbox") return;
  const newest = content.messages.find(message => message.unread);
  return newest && waiting(content.messages).messages.slice(0, 3).some(({ id }) => id === newest.id) ? { id: newest.id, side: newest.id } : { id: size, side: "" };
}

export interface TileFaceProps {
  content: TileContent;
  size: TileSize;
  name?: ReactNode;
  source?: string;
  player?: TilePlayer;
  /** Shows only this side, such as in a preview. The front is 0. */
  only?: number;
}

/** What is on a tile at one size, on its front and its backs. The tile around it, its color and the link over it belong to the page. */
export function TileFace({ content, size, name, source, player, only }: TileFaceProps) {
  const host = useTileHost();
  const count = total(content, size);
  const all = size === "small" ? smallSides(content, host, player) : sidesOf(content, size, host, player);
  const sides = only === undefined ? all : all.slice(only, only + 1);
  const label = name ?? (size === "small" && content.type === "calendar" ? host.date(host.now, { weekday: "short" }) : undefined);
  return <TileSides type={content.type} size={size} name={label} source={source} count={count ? host.strings.inAll.replace("{count}", String(count)) : undefined} sides={sides} news={only === undefined ? newsOf(content, size) : undefined} />;
}

/** How many sides a tile has at a size. */
export function useSideCount(): (content: TileContent, size: TileSize) => number {
  const host = useTileHost();
  return (content, size) => (size === "small" ? smallSides(content, host) : sidesOf(content, size, host)).length;
}
