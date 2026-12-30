import { type ReactNode, useRef, useState } from "react";
import type { InboxFilter } from "../../tiles/mail.js";
import { at, eventsOn, isDay, tasksInOrder, upcoming } from "../../tiles/time.js";
import type { CalendarEvent, InboxMessage, TaskStatus, TileContent, TileContentMap } from "../../tiles/types.js";
import { CalendarView } from "./calendar.js";
import { Bar, Big, Change, Check } from "./blocks.js";
import { useTileHost } from "./host.js";
import { InboxView } from "./inbox.js";
import { plot, Spark, Ticks, Wave } from "./marks.js";
import type { NewTime } from "./moving.js";
import type { Actions } from "./parts.js";
import { Task, TasksView } from "./tasks.js";
import { useNarrow } from "./width.js";

export interface TileViewProps extends Actions {
  content: TileContent;
  /** How tasks, a calendar or an inbox are laid out, and in which order. The host can keep it for next time. */
  view?: string;
  onView?: (view: string) => void;
  /** Ticks a row or moves a task. Without it, the page is only for reading. */
  onStatus?: (id: string, status: TaskStatus) => void;
  /** Gives a task a day, such as 2026-12-31, or takes it away with null. With it, tasks can be dragged to a day. */
  onDue?: (id: string, due: string | null) => void;
  /** Saves a new task, on the day it was written in. Answer false when it could not be saved, and the words stay in the field. */
  onAdd?: (title: string, due?: string) => unknown;
  /** An inbox was narrowed to some of its messages, or shows all of them again. A host that holds more than it lists can add the rest. */
  onFilter?: (filter: InboxFilter | undefined) => void;
  /** How many messages each filter finds, where the host knows of more than it lists. Without it, the listed ones are counted. */
  counts?: Partial<Record<InboxFilter, number>>;
  /** The messages with a tick. With `onChosen`, every message gets a box, and Shift ticks all in between. */
  chosen?: readonly string[];
  onChosen?: (ids: string[]) => void;
  /** What can be done with the chosen messages. It stays in view while the list scrolls. */
  chosenActions?: ReactNode;
  /** The few things that can be done with a message without opening it. They show under the mouse. */
  quickActions?: (message: InboxMessage) => ReactNode;
  /** Written under the sender's name, such as the address. */
  messageBy?: (message: InboxMessage) => string | undefined;
  /** The message that is open when the list appears. */
  open?: string;
  /** What can be done with the open message. */
  messageActions?: (message: InboxMessage) => ReactNode;
  /** Shows an open message instead of its preview. It is only asked for the message that is open, because its text may have to be fetched. */
  messageBody?: (message: InboxMessage) => ReactNode;
  /** What can be done with the chosen event. */
  eventActions?: (event: CalendarEvent) => ReactNode;
  /** A double click on a free half hour, or a time drawn with the mouse. */
  onCreate?: (start: Date, end?: Date) => void;
  /** Which events can be taken to another time by dragging, or with Alt and the arrow keys. */
  movable?: (event: CalendarEvent) => boolean;
  /** An event was let go at another time. The host changes it, or puts it back by drawing the tile as it was. */
  onMove?: (event: CalendarEvent, to: NewTime) => void;
  /** The days in view, up to but not including the last. Pass a function that stays the same. */
  onRange?: (from: Date, to: Date) => void;
  /** The real file or recording, drawn by the app that keeps it. */
  children?: ReactNode;
}

function ListView({ content: { items }, onStatus }: { content: TileContentMap["list"]; onStatus?: TileViewProps["onStatus"] }) {
  return (
    <ul className="uc-listing">
      {items.map(({ id, title, detail, value, done }) => (
        <li key={id} data-status={done ? "done" : undefined}>
          {done !== undefined && (onStatus
            ? <button type="button" role="checkbox" aria-checked={done} aria-label={title} onClick={() => onStatus(id, done ? "todo" : "done")}><Check status={done ? "done" : "todo"} /></button>
            : <span className="uc-task-box"><Check status={done ? "done" : "todo"} /></span>)}
          <span className="uc-task-text"><bdi>{title}</bdi>{detail && <small>{detail}</small>}</span>
          {value && <span className="uc-row-value">{value}</span>}
        </li>
      ))}
    </ul>
  );
}

function ChartView({ content: { label, value, unit, points, bars }, trend }: { content: Omit<TileContentMap["chart"], "type">; trend?: boolean }) {
  const { locale, strings } = useTileHost();
  const lastKnown = points.findLastIndex(point => point.value !== null);
  const [at, setAt] = useState<number>();
  const { low, high, x, y } = plot(points, bars);
  const point = points[at ?? lastKnown];
  const say = (number: number | null | undefined) => number === null || number === undefined ? "–" : `${number.toLocaleString(locale, { maximumFractionDigits: 2 })}${unit ? ` ${unit}` : ""}`;
  const root = useRef<HTMLElement>(null);
  const narrow = useNarrow(root, 34);
  const nearest = (event: React.PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const part = Math.min(1, Math.max(0, (event.clientX - box.left) / (box.width || 1)));
    setAt(Math.min(points.length - 1, bars ? Math.floor(part * points.length) : Math.round(part * (points.length - 1))));
  };
  return (
    <figure ref={root} className="uc-chart" aria-label={label}>
      <figcaption>
        {/* A trend sits under a number that already has a name, so it only says what is pointed at. */}
        {trend ? <span className="uc-line">{at === undefined ? "\u00a0" : [point?.label, say(point?.value)].filter(Boolean).join(" · ")}</span> : <>
          <span className="uc-line">{at === undefined ? label : [label, point?.label].filter(Boolean).join(" · ")}</span>
          <Big text={at === undefined && value ? value : say(point?.value)} />
        </>}
      </figcaption>
      <div className="uc-chart-area">
        <div className="uc-axis" aria-hidden><span>{say(high)}</span><span>{say((high + low) / 2)}</span><span>{say(low)}</span></div>
        <div className="uc-canvas" onPointerMove={nearest} onPointerDown={nearest} onPointerLeave={() => setAt(undefined)}>
          <Spark points={points} bars={bars} marked={at} />
          {at !== undefined && !bars && <><i className="uc-cross" style={{ left: `${x(at)}%` }} />{point?.value !== null && point?.value !== undefined && <i className="uc-point" style={{ left: `${x(at)}%`, top: `${y(point.value)}%` }} />}</>}
        </div>
        <Ticks points={points} bars={bars} room={narrow ? 18 : 60} />
      </div>
      <details>
        <summary>{strings.numbers}</summary>
        <table><tbody>{points.map((item, index) => <tr key={index}><th scope="row">{item.label ?? index + 1}</th><td>{say(item.value)}</td></tr>)}</tbody></table>
      </details>
    </figure>
  );
}

function StatsView({ content: { items } }: { content: TileContentMap["stats"] }) {
  return (
    <ul className="uc-stat-page">
      {items.map(({ id, label, value, detail, change, good, trend }) => (
        <li key={id}>
          <p className="uc-stat-name"><bdi>{label}</bdi></p>
          <Big text={value} />
          <Change change={change} good={good} />
          {detail && <p className="uc-line">{detail}</p>}
          {trend && trend.some(point => point.value !== null) && <ChartView trend content={{ label, points: trend }} />}
        </li>
      ))}
    </ul>
  );
}

function TodayView({ content: { headline, text, events, tasks }, onStatus }: { content: TileContentMap["today"]; onStatus?: TileViewProps["onStatus"] }) {
  const { now, strings, clock, day } = useTileHost();
  const on = events ? [...eventsOn(events, now), ...upcoming(events, now).filter(event => !eventsOn([event], now).length)] : [];
  return (
    <div className="uc-today">
      <p className="uc-statement">{headline}</p>
      {text && <p className="uc-prose">{text}</p>}
      <div className="uc-columns">
        {on.length > 0 && <section><h3>{strings.today}</h3><ul className="uc-listing">{on.map(event => <li key={event.id}><span className="uc-when">{[eventsOn([event], now).length ? undefined : day(at(event.start)), isDay(event.start) ? strings.allDay : clock(event.start)].filter(Boolean).join(" ")}</span><span className="uc-task-text"><bdi>{event.title}</bdi>{event.place && <small>{event.place}</small>}</span></li>)}</ul></section>}
        {tasks && tasks.length > 0 && <section><h3>{strings.todo}</h3><ul>{tasksInOrder(tasks).map(item => <Task key={item.id} item={item} onStatus={onStatus} />)}</ul></section>}
      </div>
    </div>
  );
}

function View({ content, view, onView, onStatus, onDue, onAdd, onFilter, counts, chosen, onChosen, chosenActions, quickActions, open, messageBy, messageActions, messageBody, eventActions, onCreate, movable, onMove, onRange, children, ...actions }: TileViewProps) {
  const { strings } = useTileHost();
  switch (content.type) {
    case "tasks": return content.items.length ? <TasksView items={content.items} view={view} onView={onView} onStatus={onStatus} onDue={onDue} onAdd={onAdd} {...actions} /> : <p className="uc-none">{strings.empty}</p>;
    case "list": return content.items.length ? <ListView content={content} onStatus={onStatus} /> : <p className="uc-none">{strings.empty}</p>;
    case "inbox": return <InboxView content={content} view={view} onView={onView} onFilter={onFilter} counts={counts} open={open} messageBy={messageBy} messageActions={messageActions} messageBody={messageBody} chosen={chosen} onChosen={onChosen} chosenActions={chosenActions} quickActions={quickActions} {...actions} />;
    case "calendar": return <CalendarView content={content} view={view} onView={onView} eventActions={eventActions} onCreate={onCreate} movable={movable} onMove={onMove} onRange={onRange} {...actions} />;
    case "today": return <TodayView content={content} onStatus={onStatus} />;
    case "note": return <div className="uc-page">{content.title && <h3>{content.title}</h3>}<p className="uc-prose">{content.text}</p>{children}</div>;
    case "audio": return <div className="uc-page">{children ?? <Wave />}{content.transcript && <p className="uc-prose">{content.transcript}</p>}</div>;
    case "file": return <div className="uc-page"><h3><bdi>{content.title}</bdi></h3>{content.line && <p className="uc-prose">{content.line}</p>}{children}</div>;
    case "chart": return <ChartView content={content} />;
    case "number": return <div className="uc-page"><Big text={content.value} /><p className="uc-prose">{content.label}</p><Change change={content.change} good={content.good} />{content.trend && content.trend.some(point => point.value !== null) && <ChartView trend content={{ label: content.label, points: content.trend }} />}</div>;
    case "stats": return content.items.length ? <StatsView content={content} /> : <p className="uc-none">{strings.empty}</p>;
    case "progress": return content.items.length ? <ul className="uc-listing">{content.items.map(({ id, title, detail, progress }) => <li key={id}><span className="uc-task-text"><bdi>{title}</bdi>{detail && <small>{detail}</small>}{progress !== undefined && <Bar done={progress} />}</span>{progress !== undefined && <span className="uc-row-value">{Math.round(progress * 100)}%</span>}</li>)}</ul> : <p className="uc-none">{strings.empty}</p>;
  }
}

/** The whole tile, with a page to itself. */
export function TileView(props: TileViewProps) {
  return <div className="uc-view" data-type={props.content.type}><View {...props} /></div>;
}
