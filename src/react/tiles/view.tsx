import { type CSSProperties, type ReactNode, useRef, useState } from "react";
import { addDays, at, dayKey, eventsOn, isDay, tasksInOrder, upcoming } from "../../tiles/time.js";
import { TASK_STATUSES, type CalendarEvent, type InboxMessage, type TaskItem, type TaskStatus, type TileContent, type TileContentMap } from "../../tiles/types.js";
import { CalendarView } from "./calendar.js";
import { Bar, Check } from "./face.js";
import { useTileHost } from "./host.js";
import { Avatar, Icon, plot, Spark, Wave } from "./marks.js";
import { useFlip } from "./motion.js";
import { type Actions, Choices } from "./parts.js";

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
  /** Written under the sender's name, such as the address. */
  messageBy?: (message: InboxMessage) => string | undefined;
  /** What can be done with the open message. */
  messageActions?: (message: InboxMessage) => ReactNode;
  /** Shows an open message instead of its preview. No message opens by itself then, because its text may have to be fetched. */
  messageBody?: (message: InboxMessage) => ReactNode;
  /** What can be done with the chosen event. */
  eventActions?: (event: CalendarEvent) => ReactNode;
  /** A double click on a free half hour. */
  onCreate?: (start: Date) => void;
  /** The days in view, up to but not including the last. Pass a function that stays the same. */
  onRange?: (from: Date, to: Date) => void;
  /** The real file or recording, drawn by the app that keeps it. */
  children?: ReactNode;
}

const TASK_VIEWS = ["list", "board", "days"] as const;
type TaskViewName = (typeof TASK_VIEWS)[number];

type TaskProps = Pick<TileViewProps, "onStatus" | "onOpen">;

function Task({ item, onStatus, onOpen, onPick, picked, drag }: TaskProps & { item: TaskItem; onPick?: () => void; picked?: boolean; drag: boolean }) {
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
        ? <button type="button" className="uc-task-text" aria-pressed={picked} onClick={event => { if (event.detail < 2) onPick(); }} onDoubleClick={() => onOpen?.(item.id)}>{text}</button>
        : <span className="uc-task-text">{text}</span>}
      {onOpen && <button type="button" className="uc-step" aria-label={strings.details.replace("{name}", item.title)} onClick={() => onOpen(item.id)}><Icon name="open" /></button>}
      {onStatus && (
        <select aria-label={strings.statusOf.replace("{name}", item.title)} value={item.status} onChange={event => { const next = TASK_STATUSES.find(status => status === event.target.value); if (next) onStatus(item.id, next); }}>
          {TASK_STATUSES.map(status => <option key={status} value={status}>{strings[status]}</option>)}
        </select>
      )}
    </li>
  );
}

/** The same tasks as a list, a board or days. Each card slides to its place when the layout changes. */
export function TasksView({ items, view: wanted, onView, onStatus, tools, onPick, onOpen }: { items: TaskItem[]; view?: string; onView?: (view: string) => void } & TaskProps & Actions) {
  const { now, strings, day, daysAway } = useTileHost();
  const [own, setOwn] = useState<TaskViewName>("board");
  const [over, setOver] = useState<string>();
  const [picked, setPicked] = useState<string>();
  const pick = (id: string | undefined) => { setPicked(id); onPick?.(id); };
  const view = TASK_VIEWS.find(name => name === wanted) ?? own;
  const root = useRef<HTMLDivElement>(null);
  useFlip(root, `${view} ${items.map(item => `${item.id}:${item.status}`).join(" ")}`);
  const sorted = tasksInOrder(items);
  const lanes: { key: string; name: string; status?: TaskStatus; items: TaskItem[] }[] = view === "board"
    ? TASK_STATUSES.map(status => ({ key: status, name: strings[status], status, items: sorted.filter(item => item.status === status) }))
    : view === "days" ? (() => {
      const open = sorted.filter(item => item.status !== "done");
      const away = (item: TaskItem) => item.due ? daysAway(at(item.due)) : undefined;
      const days = Array.from({ length: 5 }, (_, index) => addDays(now, index)).map((date, index) => ({ key: dayKey(date), name: day(date), items: open.filter(item => away(item) === index) }));
      return [
        { key: "late", name: strings.overdue, items: open.filter(item => (away(item) ?? 0) < 0) },
        ...days,
        { key: "later", name: strings.later, items: open.filter(item => (away(item) ?? 0) > 4) },
        { key: "none", name: strings.noDate, items: open.filter(item => !item.due) },
      ].filter((lane, index) => lane.items.length || (index > 0 && index < 6));
    })()
      : [...new Set(sorted.map(item => item.group ?? ""))].map(group => ({ key: `group ${group}`, name: group, items: sorted.filter(item => (item.group ?? "") === group) }));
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
            <section key={key} className="uc-lane" aria-label={name || strings.list} data-over={over === key || undefined} {...drop}>
              {(name || lanes.length > 1) && <h3>{name || strings.later} <span>{rows.length}</span></h3>}
              <ul>{rows.map(item => <Task key={item.id} item={item} onStatus={onStatus} onOpen={onOpen && (id => { pick(id); onOpen(id); })} onPick={onPick && (() => pick(picked === item.id ? undefined : item.id))} picked={picked === item.id} drag={view === "board" && !!onStatus} />)}</ul>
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

function InboxView({ content: { messages }, messageBy, messageActions, messageBody, chosen, onChosen, onPick, tools, empty }: { content: TileContentMap["inbox"] } & Pick<TileViewProps, "messageBy" | "messageActions" | "messageBody" | "chosen" | "onChosen"> & Actions) {
  const { strings, moment } = useTileHost();
  const [filter, setFilter] = useState<"all" | "needsReply" | "unread">("all");
  const [open, setOpened] = useState<string>();
  const setOpen = (id: string | undefined) => { setOpened(id); onPick?.(id); };
  /** Where the last tick was, for Shift. */
  const from = useRef<string>(undefined);
  const root = useRef<HTMLDivElement>(null);
  const counts = { all: messages.length, needsReply: messages.filter(message => message.needsReply).length, unread: messages.filter(message => message.unread).length };
  const shown = messages.filter(message => filter === "all" || message[filter]);
  const message = messages.find(item => item.id === open);
  // The first message is open where there is room for it, but a narrow page starts at the list.
  const reading = message ?? (messageBody ? undefined : shown[0]);
  // A filter that would show nothing is only in the way.
  const filters = (["all", "needsReply", "unread"] as const).filter(value => value === "all" || value === filter || counts[value]);
  const tick = (id: string, through: boolean) => {
    const was = new Set(chosen), ids = shown.map(message => message.id), start = through ? ids.indexOf(from.current ?? "") : -1, end = ids.indexOf(id);
    const add = !was.has(id);
    for (const item of start < 0 ? [id] : ids.slice(Math.min(start, end), Math.max(start, end) + 1)) if (add) was.add(item); else was.delete(item);
    from.current = id;
    onChosen?.(messages.flatMap(message => was.has(message.id) ? [message.id] : []));
  };
  const back = () => { setOpen(undefined); requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(`[data-message="${CSS.escape(open ?? "")}"]`)?.focus()); };
  return (
    <div ref={root} className="uc-inbox" data-reading={message ? "" : undefined} onKeyDown={event => { if (event.key !== "Escape") return; if (chosen?.length) onChosen?.([]); else if (message) back(); }}>
      <div className="uc-inbox-list" data-choosing={chosen?.length ? "" : undefined}>
        {(onChosen || tools) && <div className="uc-inbox-tools">
          {/* Only what the filter shows, so nothing out of sight is ever ticked. */}
          {onChosen && shown.length > 0 && <button type="button" className="uc-choice uc-all" role="checkbox" aria-checked={!chosen?.length ? false : shown.every(({ id }) => chosen.includes(id)) ? true : "mixed"} aria-label={strings.chooseAll}
            onClick={() => onChosen(chosen?.length ? [] : shown.map(({ id }) => id))}><Check status={!chosen?.length ? "todo" : shown.every(({ id }) => chosen.includes(id)) ? "done" : "doing"} />{chosen?.length ? strings.chosen.replace("{count}", String(chosen.length)) : strings.chooseAll}</button>}
          {tools}
        </div>}
        {filters.length > 1 && <Choices label={strings.show} value={filter} onChange={next => { setFilter(next); setOpen(undefined); onChosen?.([]); }} options={filters.map(value => ({ value, label: strings[value], count: counts[value] }))} />}
        {shown.length ? <ul>
          {shown.map(({ id, from: sender, subject, at: sent, unread, needsReply, tag }) => (
            <li key={id} data-chosen={chosen?.includes(id) || undefined}>
              {onChosen && <button type="button" className="uc-tick" role="checkbox" aria-checked={!!chosen?.includes(id)} aria-label={strings.choose.replace("{name}", `${sender}, ${subject}`)} onClick={event => tick(id, event.shiftKey)}><Check status={chosen?.includes(id) ? "done" : "todo"} /></button>}
              <button type="button" className="uc-message" data-message={id} data-unread={unread || undefined} aria-current={reading?.id === id || undefined} onClick={event => { if (onChosen && (event.metaKey || event.ctrlKey || event.shiftKey)) tick(id, event.shiftKey); else setOpen(id); }}>
                <Avatar name={sender} />
                <span className="uc-from"><bdi>{sender}</bdi>{unread && <span className="uc-hidden">, {strings.unread}</span>}</span>
                {sent && <time>{moment(sent)}</time>}
                <span className="uc-subject"><bdi>{subject}</bdi></span>
                {(needsReply || tag) && <span className="uc-flags">{needsReply && <b>{strings.needsReply}</b>}{tag && <span>{tag}</span>}</span>}
              </button>
            </li>
          ))}
        </ul> : <div className="uc-none">{empty ?? strings.empty}</div>}
      </div>
      <article className="uc-reader" aria-label={reading?.subject ?? strings.chooseMessage}>
        {reading ? <>
          <button type="button" className="uc-choice uc-reader-back" onClick={back}><Icon name="back" />{strings.back}</button>
          <h3><bdi>{reading.subject}</bdi></h3>
          <p className="uc-reader-from"><Avatar name={reading.from} /><span><bdi>{reading.from}</bdi><small>{[messageBy?.(reading), reading.at && moment(reading.at)].filter(Boolean).join(" · ")}</small></span></p>
          {messageActions && <div className="uc-actions">{messageActions(reading)}</div>}
          {messageBody ? messageBody(reading) : reading.preview && <p className="uc-prose">{reading.preview}</p>}
        </> : <p className="uc-none">{strings.chooseMessage}</p>}
      </article>
    </div>
  );
}

function ChartView({ content: { label, value, unit, points, bars }, trend }: { content: Omit<TileContentMap["chart"], "type">; trend?: boolean }) {
  const { locale, strings } = useTileHost();
  const lastKnown = points.findLastIndex(point => point.value !== null);
  const [at, setAt] = useState<number>();
  const { low, high, x, y } = plot(points, bars);
  const point = points[at ?? lastKnown];
  const say = (number: number | null | undefined) => number === null || number === undefined ? "–" : `${number.toLocaleString(locale, { maximumFractionDigits: 2 })}${unit ? ` ${unit}` : ""}`;
  const every = Math.max(1, Math.ceil(points.length / 8));
  const nearest = (event: React.PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const part = Math.min(1, Math.max(0, (event.clientX - box.left) / (box.width || 1)));
    setAt(Math.min(points.length - 1, bars ? Math.floor(part * points.length) : Math.round(part * (points.length - 1))));
  };
  return (
    <figure className="uc-chart" aria-label={label}>
      <figcaption>
        {/* A trend sits under a number that already has a name, so it only says what is pointed at. */}
        {trend ? <span className="uc-line">{at === undefined ? "\u00a0" : [point?.label, say(point?.value)].filter(Boolean).join(" · ")}</span> : <>
          <span className="uc-line">{at === undefined ? label : [label, point?.label].filter(Boolean).join(" · ")}</span>
          <b>{at === undefined && value ? value : say(point?.value)}</b>
        </>}
      </figcaption>
      <div className="uc-chart-area">
        <div className="uc-axis" aria-hidden><span>{say(high)}</span><span>{say((high + low) / 2)}</span><span>{say(low)}</span></div>
        <div className="uc-canvas" onPointerMove={nearest} onPointerDown={nearest} onPointerLeave={() => setAt(undefined)}>
          <Spark points={points} bars={bars} marked={at} />
          {at !== undefined && !bars && <><i className="uc-cross" style={{ left: `${x(at)}%` }} />{point?.value !== null && point?.value !== undefined && <i className="uc-point" style={{ left: `${x(at)}%`, top: `${y(point.value)}%` }} />}</>}
        </div>
        <div className="uc-ticks" data-bars={bars || undefined} aria-hidden>{points.map((item, index) => index % every === 0 && item.label ? <span key={index} style={{ left: `${x(index)}%` }}>{item.label}</span> : null)}</div>
      </div>
      <details>
        <summary>{strings.numbers}</summary>
        <table><tbody>{points.map((item, index) => <tr key={index}><th scope="row">{item.label ?? index + 1}</th><td>{say(item.value)}</td></tr>)}</tbody></table>
      </details>
    </figure>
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

function View({ content, view, onView, onStatus, chosen, onChosen, messageBy, messageActions, messageBody, eventActions, onCreate, onRange, children, ...actions }: TileViewProps) {
  const { strings } = useTileHost();
  switch (content.type) {
    case "tasks": return content.items.length ? <TasksView items={content.items} view={view} onView={onView} onStatus={onStatus} {...actions} /> : <p className="uc-none">{strings.empty}</p>;
    case "list": return content.items.length ? <ListView content={content} onStatus={onStatus} /> : <p className="uc-none">{strings.empty}</p>;
    case "inbox": return <InboxView content={content} messageBy={messageBy} messageActions={messageActions} messageBody={messageBody} chosen={chosen} onChosen={onChosen} {...actions} />;
    case "calendar": return <CalendarView content={content} view={view} onView={onView} eventActions={eventActions} onCreate={onCreate} onRange={onRange} {...actions} />;
    case "today": return <TodayView content={content} onStatus={onStatus} />;
    case "note": return <div className="uc-page">{content.title && <h3>{content.title}</h3>}<p className="uc-prose">{content.text}</p>{children}</div>;
    case "audio": return <div className="uc-page">{children ?? <Wave />}{content.transcript && <p className="uc-prose">{content.transcript}</p>}</div>;
    case "file": return <div className="uc-page"><h3><bdi>{content.title}</bdi></h3>{content.line && <p className="uc-prose">{content.line}</p>}{children}</div>;
    case "chart": return <ChartView content={content} />;
    case "number": return <div className="uc-page"><p className="uc-statement">{content.value}</p><p className="uc-prose">{content.label}</p>{content.change && <p className="uc-change" data-good={content.good}>{content.change}</p>}{content.trend && content.trend.some(point => point.value !== null) && <ChartView trend content={{ label: content.label, points: content.trend }} />}</div>;
    case "progress": return content.items.length ? <ul className="uc-listing">{content.items.map(({ id, title, detail, progress }) => <li key={id}><span className="uc-task-text"><bdi>{title}</bdi>{detail && <small>{detail}</small>}{progress !== undefined && <Bar done={progress} />}</span>{progress !== undefined && <span className="uc-row-value">{Math.round(progress * 100)}%</span>}</li>)}</ul> : <p className="uc-none">{strings.empty}</p>;
  }
}

/** The whole tile, with a page to itself. */
export function TileView(props: TileViewProps) {
  return <div className="uc-view" data-type={props.content.type}><View {...props} /></div>;
}
