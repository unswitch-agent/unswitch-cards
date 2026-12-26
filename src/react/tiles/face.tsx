import type { CSSProperties, ReactNode } from "react";
import { addDays, at, dayKey, eventsOn, isDay, tasksInOrder, upcoming } from "../../tiles/time.js";
import { type CalendarEvent, type ChartPoint, type InboxMessage, TASK_STATUSES, type TaskItem, type TileContent, type TileContentMap, type TileSize } from "../../tiles/types.js";
import { Bar, Big, Change, Check, Counted, Figure, Quiet, Rows, type TileRow } from "./blocks.js";
import { useTileHost } from "./host.js";
import { Avatar, DateIcon, DayLine, EventWeek, FileSketch, Icon, iconOf, named, Spark, TaskStates, TaskWeek, Ticks, Wave, widthOf } from "./marks.js";
import { type TileFaces, type TileSide, TileSides, type TileSidesProps } from "./sides.js";

/** How many rows of each type fit at each size. The catalog says the same in words. */
const ROWS = {
  list: { small: 0, medium: 3, wide: 3, large: 6 },
  tasks: { small: 0, medium: 3, wide: 3, large: 4 },
  inbox: { small: 0, medium: 3, wide: 3, large: 5 },
  progress: { small: 0, medium: 2, wide: 2, large: 5 },
  stats: { small: 1, medium: 1, wide: 3, large: 6 },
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
const open = (items: readonly TaskItem[]) => tasksInOrder(items).filter(item => item.status !== "done");
const dueBy = (items: readonly TaskItem[], day: Date) => { const last = dayKey(day); return open(items).filter(item => item.due && item.due.slice(0, 10) <= last); };

/** What a list of tasks asks for now: what is due by today, or all that is open when none of it has a day. It is the number of the tile at every size. */
const asked = (items: readonly TaskItem[], now: Date) => { const left = open(items), dated = left.some(({ due }) => due); return { dated, items: dated ? dueBy(items, now) : left }; };
/** The messages that need a reply or, when nobody marks those, the ones not read yet. Their number is the one of the tile at every size. */
const waiting = (messages: readonly InboxMessage[]) => {
  const reply = messages.filter(message => message.needsReply);
  return reply.length ? { reply: true, messages: reply } : { reply: false, messages: messages.filter(message => message.unread) };
};

/** The one number a small tile has room for. It counts what is left to do and never how much there is, so a number always means that someone should look. */
function badge(content: TileContent, now: Date): string | undefined {
  const some = (count: number) => count ? String(count) : undefined;
  switch (content.type) {
    case "list": return some(content.items.filter(item => item.done === false).length);
    case "tasks": return some(asked(content.items, now).items.length);
    case "inbox": return some(waiting(content.messages).messages.length);
    // Several have no figure in common.
    case "progress": { const [only, other] = content.items; return other || only?.progress === undefined ? undefined : percent(only.progress); }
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

function calendarSides({ events }: TileContentMap["calendar"], size: Room, host: Host): TileFaces {
  const { now, strings, date } = host;
  const ahead = upcoming(events, now), [next] = ahead;
  if (!next) return [{ id: "next", body: <div className="uc-next"><Big text={String(now.getDate())} /><p className="uc-lead">{strings.nothingPlanned}</p><p className="uc-line">{date(now, { weekday: "long", month: "long" })}</p></div> }];
  const later = [...ahead].sort((a, b) => at(a.start).getTime() - at(b.start).getTime()).filter(event => event.id !== next.id);
  if (size === "medium") return [{ id: "next", body: <NextEvent event={next} /> }, later.length ? { id: "then", note: strings.next, body: <Rows rows={eventRows(later.slice(0, 3), host, true).map(({ id, title, value }) => ({ id, title, detail: value }))} /> } : undefined];
  // The line shows the day of the event above it, so the two never disagree.
  const shown = isDay(next.start) || eventsOn([next], now).length ? now : at(next.start);
  const line = <DayLine events={events} day={addDays(shown, 0)} />, week = { id: "week", note: strings.thisWeek, body: <EventWeek events={events} /> };
  if (size === "wide") return [{ id: "next", body: <div className="uc-split"><NextEvent event={next} />{line}</div> }, week];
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

/** A board of three columns, with a box for each task. */
function Board({ items }: { items: readonly TaskItem[] }) {
  const { strings } = useTileHost();
  return (
    <div className="uc-board">
      {TASK_STATUSES.map(status => {
        const lane = items.filter(item => item.status === status);
        return (
          <div key={status} data-status={status}>
            <p><span>{strings[status]}</span> <span>{lane.length}</span></p>
            <ul>{lane.slice(0, ROWS.tasks.large).map(item => <li key={item.id}><bdi>{item.title}</bdi></li>)}</ul>
          </div>
        );
      })}
    </div>
  );
}

function tasksSides({ items }: TileContentMap["tasks"], size: Room, host: Host): TileFaces {
  const { strings, now } = host;
  const left = open(items), { dated, items: due } = asked(items, now);
  if (!left.length) return [{ id: "next", body: <Quiet icon={<Icon name="check" />} title={strings.allDone} /> }];
  const counted = { size, count: due.length, label: !due.length ? strings.nothingDue : dated ? strings.due : strings.open };
  const rows = { id: "rows", body: <Rows rows={taskRows((due.length ? due : left).slice(0, ROWS.tasks[size]), host, size)} /> };
  const week = dueBy(items, addDays(now, 6)).length > 0 && <TaskWeek items={items} short={size !== "large"} />;
  if (size === "medium") return [{ id: "next", body: <Counted {...counted} names={(due.length ? due : left).map(({ title }) => title)} /> }, week ? { id: "week", note: strings.thisWeek, body: week } : rows];
  // With more room comes a picture of the work: its days as columns, or its states when it has no days.
  if (size === "wide") return [{ id: "next", body: <Counted {...counted} picture={week || <TaskStates items={items} />} /> }, rows];
  return [{ id: "next", body: <Counted {...counted} picture={<Board items={tasksInOrder(items)} />} /> }, week ? { id: "week", note: strings.thisWeek, body: week } : rows];
}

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

function inboxSides({ messages }: TileContentMap["inbox"], size: Room, host: Host): TileFaces {
  const { strings, moment } = host;
  const need = waiting(messages), count = need.messages.length, said = need.reply ? strings.toReply : strings.unread;
  const letter = need.messages[0] ?? messages[0];
  const back = letter && { id: letter.id, note: count ? said : "", body: <Letter message={letter} size={size} /> };
  if (!count && size === "medium") return [{ id: "count", body: <Quiet icon={<Icon name="check" />} title={strings.allRead} /> }, back];
  // Those that wait come first. The newest of the others fill the room that is left on a large one.
  const shown = (size === "large" || !count ? [...need.messages, ...messages.filter(message => !need.messages.includes(message))] : need.messages).slice(0, ROWS.inbox[size]);
  const rows = shown.map(({ id, from, subject, at: sent, unread }): TileRow => ({ id, title: from, detail: subject, strong: unread, lead: <Avatar name={from} />, ...(size === "large" ? { value: sent && moment(sent) } : {}) }));
  return [{ id: "count", body: <Counted size={size} count={count} label={count ? said : strings.allRead} names={shown.map(({ from }) => from)} rows={rows} /> }, back];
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
function facts(points: readonly ChartPoint[], size: Room, { strings, locale }: Host, unit?: string): TileSide | undefined {
  const known = measured(points);
  if (known.length < 3) return;
  const say = (value: number) => `${value.toLocaleString(locale, { maximumFractionDigits: Math.abs(value) < 100 ? 1 : 0 })}${unit ? ` ${unit}` : ""}`;
  // A large tile has room for the numbers themselves, the latest first.
  if (size === "large") return known.every(({ label }) => label) ? { id: "numbers", note: strings.numbers, body: <Rows rows={known.slice(-9).reverse().map(({ label, value }, index) => ({ id: String(index), title: label ?? "", value: say(value) }))} /> } : undefined;
  const [low, high] = [known.reduce((a, b) => b.value < a.value ? b : a), known.reduce((a, b) => b.value > a.value ? b : a)];
  return low.value === high.value ? undefined : { id: "facts", body: <Rows rows={[
    { id: "high", title: strings.highest, detail: high.label, value: say(high.value) },
    { id: "low", title: strings.lowest, detail: low.label, value: say(low.value) },
    { id: "average", title: strings.average, value: say(known.reduce((sum, { value }) => sum + value, 0) / known.length) },
  ]} /> };
}

function chartSides(content: TileContentMap["chart"], size: Room, host: Host): TileFaces {
  const { locale } = host;
  const { label, value, unit, points, bars } = content;
  const last = points.findLast(point => point.value !== null)?.value;
  const headline = value ?? (bars || last === undefined || last === null ? undefined : `${last.toLocaleString(locale)}${unit ? ` ${unit}` : ""}`);
  const drawn = size !== "medium" && asRows(content, size)
    ? <ul className="uc-bars">{points.map((point, index) => <li key={index}><bdi>{point.label}</bdi><Bar done={share(point.value ?? 0, largest(points))} /><span>{(point.value ?? 0).toLocaleString(locale)}</span></li>)}</ul>
    : <div className="uc-plot"><Spark points={points} bars={bars} />{size !== "medium" && <Ticks points={points} bars={bars} room={NAME_ROOM[size]} />}</div>;
  const words = <div className="uc-figure">{headline && <Big text={headline} />}<p className="uc-line">{label}</p></div>;
  return [{ id: "chart", body: size === "wide" ? <div className="uc-split">{words}{drawn}</div> : <>{words}{drawn}</> }, facts(points, size, host, unit)];
}

function numberSides({ value, label, change, good, trend }: TileContentMap["number"], size: Room, host: Host): TileFaces {
  const words = <Figure text={value} label={label}><Change change={change} good={good} /></Figure>, line = measured(trend).length > 1 && trend;
  if (!line) return [{ id: "number", body: words }];
  const drawn = <div className="uc-plot"><Spark points={line} /></div>;
  if (size === "medium") return [{ id: "number", body: words }, { id: "trend", body: <><p className="uc-line">{label}</p><div className="uc-plot"><Spark points={line} /><Ticks points={line} room={NAME_ROOM.medium} /></div></> }];
  return [{ id: "number", body: size === "wide" ? <div className="uc-split">{words}{drawn}</div> : <>{words}{drawn}</> }, facts(line, size, host)];
}

/** Columns and rows for so many figures. A wide tile has them side by side, a large one has room below. */
const grid = (count: number, size: "wide" | "large") => size === "wide" ? [count, 1] : count <= 3 ? [1, count] : [2, Math.ceil(count / 2)];

function statsSides({ items: [first, ...others] }: TileContentMap["stats"], size: Room): TileFaces {
  if (!first) return [{ id: "none", body: null }];
  const values = (some: typeof others): TileRow[] => some.map(({ id, label, value }) => ({ id, title: label, value }));
  if (size === "medium") return [{ id: "first", body: <Figure text={first.value} label={first.label}><Change change={first.change} good={first.good} /></Figure> }, others.length ? { id: "others", body: <Rows rows={values(others.slice(0, 3))} /> } : undefined];
  const items = [first, ...others], shown = items.slice(0, ROWS.stats[size]), more = items.slice(shown.length);
  const [columns = 1, lines = 1] = grid(shown.length, size);
  // Side by side, all of them are as large as the longest one allows.
  const room = Math.max(...shown.map(({ value }) => widthOf(value)));
  return [{ id: "all", body: (
    <ul className="uc-stats" style={{ "--uc-columns": columns, "--uc-lines": lines } as CSSProperties}>
      {shown.map(({ id, label, value, change, good, trend }) => (
        <li key={id}>
          <div className="uc-figure"><Big text={value} room={room} /><p className="uc-line">{label}</p><Change change={change} good={good} /></div>
          {measured(trend).length > 1 && <div className="uc-plot"><Spark points={trend ?? []} /></div>}
        </li>
      ))}
    </ul>
  ) }, size === "wide" && more.length ? { id: "others", body: <Rows rows={values(more.slice(0, 3))} /> } : undefined];
}

/** About how much of the text two lines hold. What is longer is on the back, whole. */
const TWO_LINES = { medium: 0, wide: 90, large: 80 } as const;
function todaySides({ headline, text, events, tasks }: TileContentMap["today"], size: Room, host: Host): TileFaces {
  const { now, clock, strings } = host;
  const today = events ? upcoming(events, now).filter(event => eventsOn([event], now).length) : [], due = tasks ? open(tasks) : [];
  const most = size === "large" ? 4 : 2;
  const rows: TileRow[] = [
    ...today.slice(0, most).map(event => ({ id: event.id, title: event.title, [size === "medium" ? "detail" : "value"]: isDay(event.start) ? strings.allDay : clock(event.start), lead: <span className="uc-dot" data-major={event.major || undefined} aria-hidden /> })),
    ...due.slice(0, most).map(item => ({ id: item.id, title: item.title, lead: <Check status={item.status} /> })),
  ];
  const longer = text && (text.length > TWO_LINES[size] || text.trim().split("\n").length > 2);
  return [
    { id: "headline", body: size === "medium" ? <p className="uc-lead" data-lines={5}>{headline}</p> : <><p className="uc-lead uc-headline">{headline}</p>{text && <p className="uc-text" data-lines={2}>{text}</p>}{size === "large" && today.length > 0 && <DayLine events={today} day={now} />}</> },
    longer ? { id: "text", body: <p className="uc-text">{text}</p> } : rows.length ? { id: "day", note: strings.today, body: <Rows rows={rows} /> } : undefined,
  ];
}

/** How much of a note the front has room for. What comes after that is on the back. */
const FRONT_TEXT = { medium: 90, wide: 170, large: 460 } as const;
function noteSides({ title, text }: TileContentMap["note"], size: Room): TileFaces {
  const words = title && <p className="uc-lead"><bdi>{title}</bdi></p>;
  const parts = text.split(/\n+/).filter(part => part.trim());
  let taken = 0;
  const from = parts.findIndex(part => (taken += part.length) > FRONT_TEXT[size]);
  const rest = from > 0 ? parts.slice(from).join("\n") : "";
  return [
    { id: "note", body: size === "wide" && words ? <div className="uc-split">{words}<p className="uc-text">{text}</p></div> : <>{words}<p className="uc-text">{text}</p></> },
    rest ? { id: "rest", body: <p className="uc-text">{rest}</p> } : undefined,
  ];
}

function listSides({ items }: TileContentMap["list"], size: Room, { strings }: Host): TileFaces {
  const rows = (some: typeof items) => <Rows rows={some.map(({ id, title, detail, value, done }) => ({
    id, title, value, struck: done, ...(done ? { said: strings.done } : {}), ...(done === undefined ? {} : { lead: <Check status={done ? "done" : "todo"} /> }), ...(size === "medium" ? {} : { detail }),
  }))} />;
  const most = ROWS.list[size], more = items.slice(most, most * 2);
  return [{ id: "first", body: rows(items.slice(0, most)) }, more.length ? { id: "more", body: rows(more) } : undefined];
}

function progressSides({ items }: TileContentMap["progress"], size: Room): TileFaces {
  const shown = items.slice(0, ROWS.progress[size]), known = shown.filter(({ progress }) => progress !== undefined);
  return [
    { id: "all", body: <Rows rows={shown.map(({ id, title, detail, progress }) => ({ id, title, done: progress, ...(progress === undefined ? {} : { said: percent(progress) }), ...(size === "medium" ? {} : { detail }) }))} /> },
    // The same ones in figures.
    known.length ? { id: "figures", body: <Rows rows={known.map(({ id, title, detail, progress = 0 }) => ({ id, title, value: percent(progress), ...(size === "medium" ? {} : { detail }) }))} /> } : undefined,
  ];
}

function sidesOf(content: TileContent, size: Room, host: Host, player?: TilePlayer): TileFaces {
  const none: TileFaces = [{ id: "none", body: <Quiet icon={<Icon name={iconOf(content)} />} title={host.strings.empty} /> }];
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
        size === "medium" && line ? { id: "line", body: <><p className="uc-lead" data-lines={2}><bdi>{title}</bdi></p><p className="uc-text">{line}</p></> } : undefined,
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

/** How many there are, when the tile may not have room for all of them. Long titles leave room for fewer rows. Mail and tasks have a number of their own. */
function total(content: TileContent, size: TileSize): number | undefined {
  switch (content.type) {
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

function smallSides(content: TileContent, { now, date, clock, day, strings }: Host, icon: ReactNode, player?: TilePlayer): TileFaces {
  const back = (figure?: string, words?: string): TileSide | undefined => figure || words ? { id: "back", body: <SmallBack figure={figure} words={words} /> } : undefined;
  const front = (body: ReactNode) => ({ id: "front", body });
  const usual = front(<SmallFront icon={icon} count={badge(content, now)} />);
  switch (content.type) {
    case "number": return [front(<Big text={content.value} />), back(undefined, content.change ? `${content.change} · ${content.label}` : content.label)];
    case "stats": { const [first] = content.items; return first ? [front(<Big text={first.value} />), back(undefined, [first.change, first.label].filter(Boolean).join(" · "))] : [usual]; }
    case "chart": return [front(<div className="uc-plot"><Spark points={content.points} bars={content.bars} /></div>), back(content.value ?? measured(content.points).at(-1)?.value.toLocaleString())];
    case "audio": return [player ? front(<PlayButton player={player} />) : usual];
    case "calendar": {
      const [next] = upcoming(content.events, now);
      return [usual, next ? back(isDay(next.start) || !eventsOn([next], now).length ? day(at(next.start)) : clock(next.start), next.title) : back(undefined, date(now, { weekday: "long" }))];
    }
    case "tasks": return [usual, back(undefined, (asked(content.items, now).items[0] ?? open(content.items)[0])?.title ?? (content.items.length ? strings.allDone : undefined))];
    case "inbox": return [usual, back(undefined, waiting(content.messages).messages[0]?.from)];
    case "today": return [usual, back(undefined, content.headline)];
    case "list": return [usual, back(undefined, (content.items.find(item => !item.done) ?? content.items[0])?.title)];
    case "progress": { const [first] = content.items; return [usual, first && back(first.progress === undefined ? undefined : percent(first.progress), first.title)]; }
    case "note": return [usual, back(undefined, content.title ?? content.text)];
    case "file": return [usual, back(undefined, content.title)];
  }
}

/** Unread mail that came in last. The tile turns to it as it arrives. */
function newsOf(content: TileContent, size: TileSize): TileSidesProps["news"] {
  if (content.type !== "inbox") return;
  const newest = content.messages.find(message => message.unread);
  return newest && waiting(content.messages).messages[0]?.id === newest.id ? { id: newest.id, side: size === "small" ? "back" : newest.id } : { id: size, side: "" };
}

export interface TileFaceProps {
  content: TileContent;
  size: TileSize;
  name?: ReactNode;
  /** The host's own icon for this tile. Without it, a tile has the one of its type. */
  icon?: ReactNode;
  source?: string;
  player?: TilePlayer;
  /** Shows only this side, such as in a preview. The front is 0. */
  only?: number;
}

/** What is on a tile at one size, on its front and its backs. The tile around it, its color and the link over it belong to the page. */
export function TileFace({ content, size, name, icon = <Icon name={iconOf(content)} />, source, player, only }: TileFaceProps) {
  const host = useTileHost();
  const count = total(content, size);
  const all = size === "small" ? smallSides(content, host, content.type === "calendar" ? <DateIcon day={host.now} /> : icon, player) : sidesOf(content, size, host, player);
  const sides: TileFaces = only === undefined ? all : [all[only === 0 ? 0 : 1] ?? all[0]];
  const label = name ?? (size === "small" && content.type === "calendar" ? host.date(host.now, { weekday: "short" }) : undefined);
  return <TileSides type={content.type} size={size} name={label} icon={icon} source={source} count={count ? host.strings.inAll.replace("{count}", String(count)) : undefined} sides={sides} news={only === undefined ? newsOf(content, size) : undefined} />;
}

/** How many sides a tile has at a size: one, or two with its back. */
export function useSideCount(): (content: TileContent, size: TileSize) => number {
  const host = useTileHost();
  return (content, size) => (size === "small" ? smallSides(content, host, null) : sidesOf(content, size, host))[1] ? 2 : 1;
}
