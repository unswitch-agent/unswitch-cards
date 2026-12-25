import type { CSSProperties, ReactNode } from "react";
import { at, addDays, eventsOn, isDay, tasksInOrder, upcoming, endOf } from "../../tiles/time.js";
import type { CalendarEvent, ChartPoint, InboxMessage, TaskItem, TileContent, TileContentMap, TileSize } from "../../tiles/types.js";
import { useTileHost } from "./host.js";
import { Avatar, DayLine, FileSketch, Icon, iconOf, named, Spark, Ticks, Wave, widthOf } from "./marks.js";

/** How many rows of each type fit at each size. The catalog says the same in words. */
const ROWS = {
  list: { small: 0, medium: 3, wide: 3, large: 6 },
  tasks: { small: 0, medium: 3, wide: 2, large: 5 },
  inbox: { small: 0, medium: 3, wide: 3, large: 6 },
  progress: { small: 0, medium: 2, wide: 2, large: 5 },
  stats: { small: 1, medium: 3, wide: 6, large: 6 },
} as const satisfies Record<string, Record<TileSize, number>>;

export interface TilePlayer {
  playing: boolean;
  /** From 0 to 1. */
  played: number;
  onToggle: () => void;
}

const share = (part: number, whole: number) => whole ? part / whole : 0;
const length = (seconds: number) => {
  const all = Math.round(seconds), two = (part: number) => String(part).padStart(2, "0"), hours = Math.floor(all / 3600), minutes = Math.floor(all / 60) % 60;
  return hours ? `${hours}:${two(minutes)}:${two(all % 60)}` : `${minutes}:${two(all % 60)}`;
};
const average = (items: readonly { progress?: number }[]) => {
  const known = items.flatMap(({ progress }) => progress === undefined ? [] : [progress]);
  return known.length ? known.reduce((sum, progress) => sum + progress, 0) / known.length : undefined;
};

/** The one number a small tile has room for. */
function badge(content: TileContent, now: Date): string | undefined {
  const some = (count: number) => count ? String(count) : undefined;
  switch (content.type) {
    case "list": return some(content.items.filter(item => !item.done).length);
    case "tasks": return some(content.items.filter(item => item.status !== "done").length);
    case "inbox": return some(content.messages.filter(message => message.unread).length);
    case "calendar": return some(eventsOn(content.events, now).filter(event => endOf(event) > now).length);
    case "today": return some(content.tasks?.filter(item => item.status !== "done").length ?? 0);
    case "progress": { const done = average(content.items); return done === undefined ? undefined : `${Math.round(done * 100)}%`; }
    default: return undefined;
  }
}

function PlayButton({ player }: { player?: TilePlayer }) {
  const { strings } = useTileHost();
  if (!player) return <span className="uc-play"><Icon name="play" /></span>;
  return <button type="button" className="uc-play" aria-label={player.playing ? strings.pause : strings.play} onClick={player.onToggle}><Icon name={player.playing ? "pause" : "play"} /></button>;
}

/** The largest words on a tile. They get smaller until they fit, and only then take a second line. */
export function Big({ text, className, room, children }: { text: string; className?: string; room?: number; children?: ReactNode }) {
  return <p className={className ? `uc-big ${className}` : "uc-big"} style={{ "--uc-len": Math.max(1, room ?? widthOf(text)).toFixed(2) } as CSSProperties}>{children ?? text}</p>;
}

/** The arrow says which way it went, the color whether that is welcome. */
export function Change({ change, good }: { change?: string; good?: boolean }) {
  return change ? <p className="uc-change" data-good={good} data-to={/^[+↑▲]/.test(change) ? "up" : /^[-–−↓▼]/.test(change) ? "down" : undefined}>{change}</p> : null;
}

export function Bar({ done }: { done: number }) {
  return <span className="uc-bar" aria-hidden><span style={{ width: `${Math.round(done * 100)}%` }} /></span>;
}

export function Check({ status }: { status: TaskItem["status"] }) {
  return <span className="uc-check" data-status={status} aria-hidden><Icon name="check" /></span>;
}

/** `said` is read aloud where only a mark or a bar shows it. */
function Rows({ rows }: { rows: { id: string; lead?: ReactNode; title: string; detail?: string; value?: string; done?: number; said?: string; strong?: boolean; struck?: boolean }[] }) {
  return (
    <ul className="uc-rows">
      {rows.map(({ id, lead, title, detail, value, done, said, strong, struck }) => (
        <li key={id} data-strong={strong || undefined} data-struck={struck || undefined}>
          {lead}
          <span className="uc-row-text"><bdi>{title}</bdi>{said && <span className="uc-hidden">, {said}</span>}{detail && <span><bdi>{detail}</bdi></span>}{done !== undefined && <Bar done={done} />}</span>
          {value && <span className="uc-row-value"><bdi>{value}</bdi></span>}
        </li>
      ))}
    </ul>
  );
}

/** Several faces that take turns. Only the first is read aloud: the page behind the tile has them all. */
function Peek({ faces }: { faces: { id: string; face: ReactNode }[] }) {
  if (faces.length < 2) return <>{faces[0]?.face}</>;
  return <div className="uc-peek" data-faces={faces.length}>{faces.map(({ id, face }, index) => <div key={id} data-now={index === 0 || undefined} aria-hidden={index > 0 || undefined}>{face}</div>)}</div>;
}

function NextEvent({ event }: { event: CalendarEvent }) {
  const { clockParts, day, strings, soon, now } = useTileHost();
  const start = at(event.start);
  const today = eventsOn([event], now).length > 0;
  return (
    <div className="uc-next">
      {isDay(event.start) ? <Big className="uc-at" text={strings.allDay} />
        : <Big className="uc-at" text={clockParts(start).filter(({ half }) => !half).map(({ value }) => value).join("") + "0"}>{clockParts(start).map(({ half, value }, index) => half ? <small key={index}>{value}</small> : value)}</Big>}
      <p className="uc-lead"><bdi>{event.title}</bdi></p>
      <p className="uc-line">{[today ? soon(event.start) : day(start), event.place].filter(Boolean).join(" · ")}</p>
    </div>
  );
}

function CalendarFace({ content: { events }, size }: { content: TileContentMap["calendar"]; size: Exclude<TileSize, "small"> }) {
  const { now, strings, clock, day } = useTileHost();
  const ahead = upcoming(events, now);
  const [next] = ahead;
  if (!next) return <p className="uc-lead">{strings.nothingPlanned}</p>;
  // The line shows the day of the event above it, so the two never disagree.
  const shown = isDay(next.start) || eventsOn([next], now).length ? now : at(next.start);
  if (size === "medium") return <NextEvent event={next} />;
  const line = <DayLine events={events} day={addDays(shown, 0)} />;
  if (size === "wide") return <div className="uc-split"><NextEvent event={next} />{line}</div>;
  const later = [...ahead].sort((a, b) => at(a.start).getTime() - at(b.start).getTime()).filter(event => event.id !== next.id).slice(0, 4);
  return <>
    <NextEvent event={next} />
    {line}
    <Rows rows={later.map(event => {
      const start = at(event.start);
      const today = eventsOn([event], now).length > 0;
      return { id: event.id, title: event.title, detail: event.place, value: isDay(event.start) ? (today ? strings.allDay : day(start)) : today ? clock(start) : `${day(start)} ${clock(start)}` };
    })} />
  </>;
}

function TasksFace({ content: { items }, size }: { content: TileContentMap["tasks"]; size: Exclude<TileSize, "small"> }) {
  const { strings, day } = useTileHost();
  const sorted = tasksInOrder(items);
  if (size === "wide") return (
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
  );
  const done = items.filter(item => item.status === "done").length;
  return <>
    <Rows rows={sorted.slice(0, ROWS.tasks[size]).map(item => ({
      id: item.id, title: item.title, struck: item.status === "done", lead: <Check status={item.status} />, ...(item.status === "todo" ? {} : { said: strings[item.status] }),
      ...(size === "large" ? { detail: [item.group, item.who].filter(Boolean).join(" · "), value: item.due && day(at(item.due)) } : {}),
    }))} />
    {size === "large" && <div className="uc-foot-bar"><Bar done={share(done, items.length)} /><p className="uc-line">{strings.ofTotal.replace("{done}", String(done)).replace("{total}", String(items.length))}</p></div>}
  </>;
}

const waiting = (messages: readonly InboxMessage[]) => {
  const reply = messages.filter(message => message.needsReply);
  return reply.length ? { reply: true, messages: reply } : { reply: false, messages: messages.filter(message => message.unread) };
};

function InboxFace({ content: { messages }, size }: { content: TileContentMap["inbox"]; size: Exclude<TileSize, "small"> }) {
  const { strings, moment } = useTileHost();
  if (size === "medium") {
    const need = waiting(messages);
    return <Peek faces={[
      { id: "count", face: <><Big text={String(need.messages.length)} /><p className="uc-lead">{need.reply ? strings.toReply : strings.unread}</p></> },
      ...need.messages.slice(0, ROWS.inbox.medium).map(({ id, from, subject }) => ({ id, face: <><p className="uc-lead"><bdi>{from}</bdi></p><p className="uc-text">{subject}</p></> })),
    ]} />;
  }
  return <Rows rows={messages.slice(0, ROWS.inbox[size]).map(({ id, from, subject, at: sent, unread, needsReply }) => ({
    id, title: from, detail: size === "large" && needsReply ? `${strings.needsReply} · ${subject}` : subject, value: sent && moment(sent), strong: unread, lead: <Avatar name={from} />,
  }))} />;
}

const largest = (points: readonly ChartPoint[]) => Math.max(0, ...points.map(({ value }) => value ?? 0));
/** How much room the names under a chart have, in widths of a letter, on the narrowest phone. */
const NAME_ROOM = { wide: 14, large: 24 } as const;
/** Bars with names too long to stand under them lie down, one to a row. */
function asRows({ points, bars }: TileContentMap["chart"], size: "wide" | "large"): boolean {
  return !!bars && points.length <= (size === "wide" ? 4 : 8) && points.every(({ label, value }) => label && value !== null && value >= 0) && named(points, NAME_ROOM[size]).length < points.length;
}

function ChartFace({ content, size }: { content: TileContentMap["chart"]; size: Exclude<TileSize, "small"> }) {
  const { locale } = useTileHost();
  const { label, value, unit, points, bars } = content;
  const last = points.findLast(point => point.value !== null)?.value;
  const headline = value ?? (bars || last === undefined || last === null ? undefined : `${last.toLocaleString(locale)}${unit ? ` ${unit}` : ""}`);
  const drawn = size !== "medium" && asRows(content, size)
    ? <ul className="uc-bars">{points.map((point, index) => <li key={index}><bdi>{point.label}</bdi><Bar done={share(point.value ?? 0, largest(points))} /><span>{(point.value ?? 0).toLocaleString(locale)}</span></li>)}</ul>
    : <div className="uc-plot"><Spark points={points} bars={bars} />{size !== "medium" && <Ticks points={points} bars={bars} room={NAME_ROOM[size]} />}</div>;
  const words = <div className="uc-figure">{headline && <Big text={headline} />}<p className="uc-line">{label}</p></div>;
  return size === "wide" ? <div className="uc-split">{words}{drawn}</div> : <>{words}{drawn}</>;
}

function NumberFace({ content: { value, label, change, good, trend }, size }: { content: TileContentMap["number"]; size: Exclude<TileSize, "small"> }) {
  const words = <div className="uc-figure"><Big text={value} /><p className="uc-line">{label}</p><Change change={change} good={good} /></div>;
  if (size === "medium" || !trend?.length) return words;
  const drawn = <div className="uc-plot"><Spark points={trend} /></div>;
  return size === "wide" ? <div className="uc-split">{words}{drawn}</div> : <>{words}{drawn}</>;
}

const known = (points: readonly ChartPoint[] | undefined) => (points ?? []).filter(point => point.value !== null).length > 1;
/** Columns and rows for so many figures. A wide tile is low, a large one is not. */
const grid = (count: number, size: "wide" | "large") => size === "wide" ? (count <= 3 ? [count, 1] : count === 4 ? [2, 2] : [3, 2]) : count <= 3 ? [1, count] : [2, Math.ceil(count / 2)];

function StatsFace({ content: { items }, size }: { content: TileContentMap["stats"]; size: Exclude<TileSize, "small"> }) {
  const shown = items.slice(0, ROWS.stats[size]);
  if (size === "medium") {
    const [first, ...rest] = shown;
    return first ? <>
      <div className="uc-figure"><Big text={first.value} /><p className="uc-line">{first.label}</p></div>
      {rest.length > 0 && <Rows rows={rest.map(({ id, label, value }) => ({ id, title: label, value }))} />}
    </> : null;
  }
  const [columns = 1, lines = 1] = grid(shown.length, size);
  // Side by side, all of them are as large as the longest one allows.
  const room = Math.max(...shown.map(({ value }) => widthOf(value)));
  return (
    <ul className="uc-stats" style={{ "--uc-columns": columns, "--uc-lines": lines } as CSSProperties}>
      {shown.map(({ id, label, value, change, good, trend }) => (
        <li key={id}>
          <div className="uc-figure"><Big text={value} room={room} /><p className="uc-line">{label}</p><Change change={change} good={good} /></div>
          {size === "large" && known(trend) && <div className="uc-plot"><Spark points={trend ?? []} /></div>}
        </li>
      ))}
    </ul>
  );
}

function TodayFace({ content: { headline, text, events, tasks }, size }: { content: TileContentMap["today"]; size: Exclude<TileSize, "small"> }) {
  const { now, clock, strings } = useTileHost();
  if (size !== "large") return <><p className="uc-lead" data-lines={size === "medium" ? 5 : 2}>{headline}</p>{size === "wide" && text && <p className="uc-text">{text}</p>}</>;
  const next = events ? upcoming(events, now).filter(event => eventsOn([event], now).length).slice(0, 2) : [];
  const due = tasks ? tasksInOrder(tasks).filter(item => item.status !== "done").slice(0, 2) : [];
  return <>
    <p className="uc-lead uc-headline">{headline}</p>
    {text && <p className="uc-text">{text}</p>}
    {next.length + due.length > 0 && <Rows rows={[
      ...next.map(event => ({ id: event.id, title: event.title, value: isDay(event.start) ? strings.allDay : clock(event.start), lead: <span className="uc-dot" data-major={event.major || undefined} aria-hidden /> })),
      ...due.map(item => ({ id: item.id, title: item.title, lead: <Check status={item.status} /> })),
    ]} />}
  </>;
}

function Body({ content, size, player }: { content: TileContent; size: Exclude<TileSize, "small">; player?: TilePlayer }) {
  const { strings } = useTileHost();
  switch (content.type) {
    case "list":
      return content.items.length ? <Rows rows={content.items.slice(0, ROWS.list[size]).map(({ id, title, detail, value, done }) => ({
        id, title, value, struck: done, ...(done ? { said: strings.done } : {}), ...(done === undefined ? {} : { lead: <Check status={done ? "done" : "todo"} /> }), ...(size === "medium" ? {} : { detail }),
      }))} /> : <p className="uc-lead">{strings.empty}</p>;
    case "tasks": return content.items.length ? <TasksFace content={content} size={size} /> : <p className="uc-lead">{strings.empty}</p>;
    case "inbox": return content.messages.length ? <InboxFace content={content} size={size} /> : <p className="uc-lead">{strings.empty}</p>;
    case "calendar": return <CalendarFace content={content} size={size} />;
    case "today": return <TodayFace content={content} size={size} />;
    case "note": {
      const title = content.title && <p className="uc-lead"><bdi>{content.title}</bdi></p>;
      return size === "wide" && title ? <div className="uc-split">{title}<p className="uc-text">{content.text}</p></div> : <>{title}<p className="uc-text">{content.text}</p></>;
    }
    case "file": {
      const words = <div className="uc-figure"><p className="uc-lead"><bdi>{content.title}</bdi></p>{size !== "medium" && content.line && <p className="uc-line">{content.line}</p>}</div>;
      return size === "wide" ? <div className="uc-split"><FileSketch kind={content.kind} />{words}</div> : <><FileSketch kind={content.kind} />{words}</>;
    }
    case "audio": {
      const button = <PlayButton player={player} />;
      const time = <span className="uc-time">{length(content.seconds)}</span>;
      if (size === "medium") return <div className="uc-sound">{button}{time}</div>;
      return <><div className="uc-sound">{button}<Wave played={player?.played} />{time}</div>{size === "large" && content.transcript && <p className="uc-text">{content.transcript}</p>}</>;
    }
    case "chart": return <ChartFace content={content} size={size} />;
    case "number": return <NumberFace content={content} size={size} />;
    case "stats": return content.items.length ? <StatsFace content={content} size={size} /> : <p className="uc-lead">{strings.empty}</p>;
    case "progress":
      return content.items.length ? <Rows rows={content.items.slice(0, ROWS.progress[size]).map(({ id, title, detail, progress }) => ({ id, title, done: progress, ...(progress === undefined ? {} : { said: `${Math.round(progress * 100)}%` }), ...(size === "medium" ? {} : { detail }) }))} /> : <p className="uc-lead">{strings.empty}</p>;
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

function SmallFace({ content, name, player }: { content: TileContent; name?: ReactNode; player?: TilePlayer }) {
  const { now, date } = useTileHost();
  const count = badge(content, now);
  const label = name && <p className="uc-name"><span>{name}</span></p>;
  if (content.type === "number") return <div className="uc-face" data-type="number"><Big text={content.value} />{label}</div>;
  if (content.type === "stats" && content.items[0]) return <div className="uc-face" data-type="stats"><Big text={content.items[0].value} />{label}</div>;
  if (content.type === "chart") return <div className="uc-face" data-type="chart"><div className="uc-plot"><Spark points={content.points} bars={content.bars} /></div>{label}</div>;
  if (content.type === "audio" && player) return <div className="uc-face" data-type="audio"><PlayButton player={player} />{label}</div>;
  return (
    <div className="uc-face" data-type={content.type}>
      <p className="uc-top">
        {content.type === "calendar" ? <span className="uc-date"><b>{now.getDate()}</b></span> : <Icon name={iconOf(content)} />}
        {count && <span className="uc-count" data-long={count.length > 2 || undefined}>{count}</span>}
      </p>
      {label ?? (content.type === "calendar" && <p className="uc-name"><span>{date(now, { weekday: "short" })}</span></p>)}
    </div>
  );
}

/** What is on a tile at one size. The tile around it, its color and the link over it belong to the page. */
export function TileFace({ content, size, name, source, player }: { content: TileContent; size: TileSize; name?: ReactNode; source?: string; player?: TilePlayer }) {
  const { strings } = useTileHost();
  if (size === "small") return <SmallFace content={content} name={name} player={player} />;
  const count = total(content, size);
  const note = source ?? (count ? strings.inAll.replace("{count}", String(count)) : undefined);
  return (
    <div className="uc-face" data-type={content.type} data-size={size}>
      <div className="uc-body"><Body content={content} size={size} player={player} /></div>
      {name && <p className="uc-name"><span>{name}</span>{note && <span data-count={source === undefined || undefined}>{note}</span>}</p>}
    </div>
  );
}
