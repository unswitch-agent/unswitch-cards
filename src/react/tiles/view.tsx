import { type CSSProperties, type ReactNode, useRef, useState } from "react";
import { addDays, at, dayKey, eventsOn, isDay, tasksInOrder, upcoming } from "../../tiles/time.js";
import { TASK_STATUSES, type CalendarEvent, type InboxMessage, type TaskItem, type TaskStatus, type TileContent, type TileContentMap } from "../../tiles/types.js";
import { CalendarView } from "./calendar.js";
import { Bar, Big, Change, Check } from "./face.js";
import { useFinger } from "./finger.js";
import { useTileHost } from "./host.js";
import { InboxView } from "./inbox.js";
import { Icon, plot, Spark, Ticks, Wave } from "./marks.js";
import { useFlip } from "./motion.js";
import type { NewTime } from "./moving.js";
import { type Actions, Choices } from "./parts.js";
import { useNarrow } from "./width.js";

export interface TileViewProps extends Actions {
  content: TileContent;
  /** How tasks or a calendar are laid out. The host can keep it for next time. */
  view?: string;
  onView?: (view: string) => void;
  /** Ticks a row or moves a task. Without it, the page is only for reading. */
  onStatus?: (id: string, status: TaskStatus) => void;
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
  /** Shows an open message instead of its preview. No message opens by itself then, because its text may have to be fetched. */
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

const TASK_VIEWS = ["list", "board", "days"] as const;
type TaskViewName = (typeof TASK_VIEWS)[number];

type TaskProps = Pick<TileViewProps, "onStatus" | "onOpen">;

function Task({ item, onStatus, onOpen, onPick, picked, drag }: Pick<TaskProps, "onStatus"> & { item: TaskItem; onOpen?: (id: string, tapped?: true) => void; onPick?: () => void; picked?: boolean; drag: boolean }) {
  const { finger, ...presses } = useFinger();
  const { strings, day, daysAway } = useTileHost();
  const late = item.due && item.status !== "done" && daysAway(at(item.due)) < 0;
  const detail = [late ? strings.overdue : undefined, item.due && day(at(item.due)), item.who, item.group].filter(Boolean).join(" · ");
  const text = <><bdi>{item.title}</bdi>{detail && <small data-late={late || undefined}>{detail}</small>}</>;
  return (
    <li className="uc-task" data-flip={item.id} data-status={item.status} data-picked={picked || undefined} draggable={drag || undefined}
      onDragStart={event => { event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", item.id); }}>
      {onStatus
        ? <button type="button" role="checkbox" aria-checked={item.status === "done" ? true : item.status === "doing" ? "mixed" : false} aria-label={item.title} onClick={() => onStatus(item.id, item.status === "done" ? "todo" : "done")}><Check status={item.status} /></button>
        : <span className="uc-task-box"><Check status={item.status} /></span>}
      {onPick
        ? <button type="button" className="uc-task-text" aria-pressed={picked} {...presses} onClick={event => { if (finger.current && onOpen) onOpen(item.id, true); else if (event.detail < 2) onPick(); }} onDoubleClick={() => { if (!finger.current) onOpen?.(item.id); }}>{text}</button>
        : <span className="uc-task-text">{text}</span>}
      {onOpen && <button type="button" className="uc-step uc-details" aria-label={strings.details.replace("{name}", item.title)} onClick={() => onOpen(item.id)}><Icon name="open" /></button>}
      {onStatus && (
        <select aria-label={strings.statusOf.replace("{name}", item.title)} value={item.status} onChange={event => { const next = TASK_STATUSES.find(status => status === event.target.value); if (next) onStatus(item.id, next); }}>
          {TASK_STATUSES.map(status => <option key={status} value={status}>{strings[status]}</option>)}
        </select>
      )}
    </li>
  );
}

/** The same tasks as one list by date, a board or days. Each card slides to its place when the layout changes. */
export function TasksView({ items, view: wanted, onView, onStatus, tools, onPick, onOpen }: { items: TaskItem[]; view?: string; onView?: (view: string) => void } & TaskProps & Actions) {
  const { now, strings, day, daysAway } = useTileHost();
  const [own, setOwn] = useState<TaskViewName>();
  const [over, setOver] = useState<string>();
  const [picked, setPicked] = useState<string>();
  const pick = (id: string | undefined) => { setPicked(id); onPick?.(id); };
  const root = useRef<HTMLDivElement>(null);
  // A board needs room for its columns. Where there is none, the tasks start as one list.
  const narrow = useNarrow(root, 34);
  const view = TASK_VIEWS.find(name => name === wanted) ?? own ?? (narrow ? "list" : "board");
  useFlip(root, `${view} ${items.map(item => `${item.id}:${item.status}`).join(" ")}`);
  const sorted = tasksInOrder(items);
  const lanes: { key: string; name: string; status?: TaskStatus; items: TaskItem[] }[] = view === "board"
    ? TASK_STATUSES.map(status => ({ key: status, name: strings[status], status, items: sorted.filter(item => item.status === status) }))
    : (() => {
      const open = sorted.filter(item => item.status !== "done");
      const away = (item: TaskItem) => item.due ? daysAway(at(item.due)) : undefined;
      // Days show the next five even when they are free. A list only has what there is.
      const ahead = view === "days" ? 5 : 2;
      const days = Array.from({ length: ahead }, (_, index) => addDays(now, index)).map((date, index) => ({ key: dayKey(date), name: day(date), items: open.filter(item => away(item) === index) }));
      return [
        { key: "late", name: strings.overdue, items: open.filter(item => (away(item) ?? 0) < 0) },
        ...days,
        { key: "later", name: strings.later, items: open.filter(item => (away(item) ?? 0) >= ahead) },
        { key: "none", name: strings.noDate, items: open.filter(item => !item.due) },
        { key: "done", name: strings.done, items: sorted.filter(item => item.status === "done") },
      ].filter((lane, index) => lane.items.length || view === "days" && index > 0 && index < 6);
    })();
  return (
    <div ref={root} onKeyDown={event => { if (event.key === "Escape" && picked) pick(undefined); }}>
      <div className="uc-tools"><Choices label={strings.showAs} value={view} options={TASK_VIEWS.map(name => ({ value: name, label: strings[name] }))} onChange={next => { setOwn(next); onView?.(next); }} />{tools}</div>
      <div className="uc-lanes" data-view={view} style={{ "--uc-lanes": lanes.length } as CSSProperties}>
        {lanes.map(({ key, name, status, items: rows }) => {
          const drop = status && onStatus ? {
            onDragOver: (event: React.DragEvent) => { event.preventDefault(); setOver(key); },
            onDragLeave: (event: React.DragEvent) => { if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setOver(undefined); },
            onDrop: (event: React.DragEvent) => {
              event.preventDefault();
              setOver(undefined);
              const id = event.dataTransfer.getData("text/plain");
              if (items.some(item => item.id === id && item.status !== status)) onStatus(id, status);
            },
          } : {};
          return (
            <section key={key} className="uc-lane" aria-label={name} data-over={over === key || undefined} {...drop}>
              {(view !== "list" || key !== "none" || lanes[0]?.key !== "none") && <h3>{name} <span>{rows.length}</span></h3>}
              <ul>{rows.map(item => <Task key={item.id} item={item} onStatus={onStatus} onOpen={onOpen && ((id, tapped) => { if (!tapped) pick(id); onOpen(id); })} onPick={onPick && (() => pick(picked === item.id ? undefined : item.id))} picked={picked === item.id} drag={view === "board" && !!onStatus} />)}</ul>
            </section>
          );
        })}
      </div>
    </div>
  );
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
        {tasks && tasks.length > 0 && <section><h3>{strings.todo}</h3><ul>{tasksInOrder(tasks).map(item => <Task key={item.id} item={item} onStatus={onStatus} drag={false} />)}</ul></section>}
      </div>
    </div>
  );
}

function View({ content, view, onView, onStatus, chosen, onChosen, chosenActions, quickActions, open, messageBy, messageActions, messageBody, eventActions, onCreate, movable, onMove, onRange, children, ...actions }: TileViewProps) {
  const { strings } = useTileHost();
  switch (content.type) {
    case "tasks": return content.items.length ? <TasksView items={content.items} view={view} onView={onView} onStatus={onStatus} {...actions} /> : <p className="uc-none">{strings.empty}</p>;
    case "list": return content.items.length ? <ListView content={content} onStatus={onStatus} /> : <p className="uc-none">{strings.empty}</p>;
    case "inbox": return <InboxView content={content} open={open} messageBy={messageBy} messageActions={messageActions} messageBody={messageBody} chosen={chosen} onChosen={onChosen} chosenActions={chosenActions} quickActions={quickActions} {...actions} />;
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
