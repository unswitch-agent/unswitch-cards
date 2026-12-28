import { type CSSProperties, type FormEvent, type HTMLAttributes, useEffect, useRef, useState } from "react";
import { addDays, at, dayKey, tasksInOrder } from "../../tiles/time.js";
import { TASK_STATUSES, type TaskItem, type TaskStatus, type TextRun } from "../../tiles/types.js";
import { Check, Words } from "./blocks.js";
import { useCarrying } from "./carrying.js";
import { DayPicker } from "./day-picker.js";
import { useFinger } from "./finger.js";
import { useTileHost } from "./host.js";
import { Icon, shade, widthOf } from "./marks.js";
import { useFlip } from "./motion.js";
import { type Actions, Choices } from "./parts.js";
import { useNarrow } from "./width.js";

const TASK_VIEWS = ["list", "board", "days"] as const;
type TaskViewName = (typeof TASK_VIEWS)[number];
/** How many days have a lane of their own. A list only names the first two. */
const AHEAD = 7;

export interface TaskChanges {
  onStatus?: (id: string, status: TaskStatus) => void;
  onDue?: (id: string, due: string | null) => void;
  /** Saves a new task. Answer false when it could not be saved, and the words stay in the field. */
  onAdd?: (title: string, due?: string) => unknown;
}

const LABEL = /^\s*\[(?=[^[\]]*\p{L})([^[\]]{2,40})\]\s+(?=\S)/u;
/** “[Bank] Send the form” is about the bank. The label gets a color of its own, and the rest is the name of the task. */
function labelled({ title, runs }: Pick<TaskItem, "title" | "runs">): { label?: string; color?: string; title: string; runs?: TextRun[] } {
  const [start = "", label] = LABEL.exec(title) ?? [];
  if (!label) return { title, runs };
  let left = start.length, color: string | undefined;
  const rest = runs?.flatMap(run => {
    if (left > 0) color ??= run.color;
    const text = run.text.slice(left);
    left = Math.max(0, left - run.text.length);
    return text ? [{ ...run, text }] : [];
  });
  return { label: label.trim(), color, title: title.slice(start.length), runs: rest };
}

/** Two labels only share a color when there are more labels than colors. */
function labelShades(items: readonly TaskItem[]) {
  const shades = new Map<string, number>(), labels = new Set(items.flatMap(item => labelled(item).label ?? []));
  for (const label of [...labels].sort()) {
    const own = shade(label), taken = new Set(shades.values());
    shades.set(label, [0, 1, 2, 3, 4].map(step => (own + step) % 5).find(free => !taken.has(free)) ?? own);
  }
  return shades;
}

interface TaskProps {
  item: TaskItem;
  onStatus?: TaskChanges["onStatus"];
  onOpen?: (id: string, tapped?: true) => void;
  onPick?: () => void;
  /** Asks for its day, beside the button that was pressed. */
  onDay?: (by: HTMLElement) => void;
  picked?: boolean;
  /** In a lane with the name of its day, the card doesn't repeat it. */
  dayless?: boolean;
  /** In a list, everything has its own column. */
  listed?: boolean;
  /** The color of each label, from 0 to 4. */
  shades?: ReadonlyMap<string, number>;
  /** Where all tasks of the lane come from. The lane says it once. */
  from?: string;
  /** In a lane that says it is overdue, the card only says since when. */
  inLate?: boolean;
  leaving?: boolean;
  grip?: HTMLAttributes<HTMLLIElement>;
}

export function Task({ item, onStatus, onOpen, onPick, onDay, picked, dayless, listed, shades, from, inLate, leaving, grip }: TaskProps) {
  const { finger, ...presses } = useFinger();
  const { strings, day, daysAway, date } = useTileHost();
  const due = item.due ? at(item.due) : undefined, late = !!due && item.status !== "done" && daysAway(due) < 0;
  const since = due && late && date(due, { day: "numeric", month: "short" });
  const when = since ? inLate ? since : `${strings.overdue} · ${since}` : due && day(due);
  const detail = [item.who, item.group !== from && item.group].filter(Boolean).join(" · ");
  const { label, color, title, runs } = labelled(item);
  const text = <>
    {label && <><span className="uc-label" data-shade={shades?.get(label) ?? shade(label)} style={color ? { "--uc-hue": color } as CSSProperties : undefined}><bdi>{label}</bdi></span> </>}
    <bdi className="uc-task-name"><Words text={title} runs={runs} /></bdi>{detail && <small>{detail}</small>}
  </>;
  const tone = late ? "late" : due && item.status !== "done" && daysAway(due) === 0 ? "today" : undefined;
  return (
    <li className="uc-task" data-flip={item.id} data-status={item.status} data-picked={picked || undefined} data-leaving={leaving || undefined} data-dayless={dayless && !listed || undefined} data-labelled={label ? "" : undefined} {...grip}>
      {onStatus
        ? <button type="button" role="checkbox" aria-checked={item.status === "done" ? true : item.status === "doing" ? "mixed" : false} aria-label={item.title} onClick={() => onStatus(item.id, item.status === "done" ? "todo" : "done")}><Check status={item.status} /></button>
        : <span className="uc-task-box"><Check status={item.status} /></span>}
      {onPick
        ? <button type="button" className="uc-task-text" aria-pressed={picked} {...presses} onClick={event => { if (finger.current && onOpen) onOpen(item.id, true); else if (event.detail < 2) onPick(); }} onDoubleClick={() => { if (!finger.current) onOpen?.(item.id); }}>{text}</button>
        : <span className="uc-task-text">{text}</span>}
      <div className="uc-task-foot">
        {onDay && item.status !== "done"
          ? <button type="button" className="uc-due" data-tone={tone} data-none={!when || undefined} data-quiet={dayless || undefined} aria-label={`${strings.dayOf.replace("{name}", item.title)}: ${when ?? strings.noDay}`} aria-haspopup="dialog" onClick={event => onDay(event.currentTarget)}><Icon name="calendar" /><span>{when ?? strings.chooseDay}</span></button>
          : when && !dayless && <span className="uc-due" data-tone={tone}><Icon name="calendar" /><span>{when}</span></span>}
        {(onOpen || onStatus) && <span className="uc-task-more">
          {onOpen && <button type="button" className="uc-step uc-details" aria-label={strings.details.replace("{name}", item.title)} onClick={() => onOpen(item.id)}><Icon name="open" /></button>}
          {onStatus && (
            <select aria-label={strings.statusOf.replace("{name}", item.title)} value={item.status} onChange={event => { const next = TASK_STATUSES.find(status => status === event.target.value); if (next) onStatus(item.id, next); }}>
              {TASK_STATUSES.map(status => <option key={status} value={status}>{strings[status]}</option>)}
            </select>
          )}
        </span>}
      </div>
    </li>
  );
}

/** A new task, written in the lane of its day. The field stays for the next one until it is left empty. */
function AddHere({ name, due, onAdd }: { name: string; due?: string; onAdd: NonNullable<TaskChanges["onAdd"]> }) {
  const { strings } = useTileHost();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const field = useRef<HTMLInputElement>(null), button = useRef<HTMLButtonElement>(null), leaving = useRef(false);
  const label = `${strings.addTask}: ${name}`;
  useEffect(() => {
    if (open) field.current?.focus();
    else if (leaving.current) { leaving.current = false; button.current?.focus(); }
  }, [open]);
  const add = async (event: FormEvent) => {
    event.preventDefault();
    const title = field.current?.value.trim();
    if (!title || busy) return;
    setBusy(true);
    const saved = await onAdd(title, due);
    setBusy(false);
    if (saved !== false && field.current) field.current.value = "";
  };
  if (!open) return <button ref={button} type="button" className="uc-add" aria-label={label} onClick={() => setOpen(true)}><Icon name="plus" /><span>{strings.addTask}</span></button>;
  return (
    <form className="uc-add-here" aria-busy={busy || undefined} onSubmit={event => void add(event)} onBlur={event => { if (!field.current?.value.trim() && !event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
      onKeyDown={event => { if (event.key === "Escape") { event.stopPropagation(); leaving.current = true; setOpen(false); } }}>
      <input ref={field} maxLength={300} aria-label={label} placeholder={strings.addTask} enterKeyHint="done" />
      <button type="submit" className="uc-step" aria-label={strings.addTask}><Icon name="plus" /></button>
    </form>
  );
}

interface Lane {
  key: string;
  name: string;
  items: TaskItem[];
  /** What a card dropped here becomes. Without either, nothing can be dropped. */
  status?: TaskStatus;
  /** A day such as 2026-12-31, or null for none. */
  due?: string | null;
  /** The day it stands for, written large. */
  date?: Date;
}

/** The same tasks as one list by date, a board or days. Each card slides to its place when the layout changes. */
export function TasksView({ items, view: wanted, onView, onStatus, onDue, onAdd, tools, onPick, onOpen }: { items: TaskItem[]; view?: string; onView?: (view: string) => void } & TaskChanges & Actions) {
  const { now, strings, day, daysAway, date } = useTileHost();
  const [own, setOwn] = useState<TaskViewName>();
  const [picked, setPicked] = useState<string>();
  const [asking, setAsking] = useState<{ id: string; by: HTMLElement }>();
  const [said, setSaid] = useState("");
  const pick = (id: string | undefined) => { setPicked(id); onPick?.(id); };
  const root = useRef<HTMLDivElement>(null);
  // A board needs room for its columns. Where there is none, the tasks start as one list.
  const narrow = useNarrow(root, 34);
  const view = TASK_VIEWS.find(name => name === wanted) ?? own ?? (narrow ? "list" : "board");
  const place = useFlip(root, `${view} ${items.map(item => `${item.id}:${item.status}:${item.due ?? ""}`).join(" ")}`);
  const sorted = tasksInOrder(items);
  const away = (item: TaskItem) => item.due ? daysAway(at(item.due)) : undefined;
  const lanes = ((): Lane[] => {
    if (view === "board") return TASK_STATUSES.map(status => ({ key: status, name: strings[status], status, items: sorted.filter(item => item.status === status) }));
    const open = sorted.filter(item => item.status !== "done"), ahead = view === "days" ? AHEAD : 2;
    const days = Array.from({ length: ahead }, (_, index) => addDays(now, index)).map((on, index): Lane => ({ key: dayKey(on), name: index < 2 ? day(on) : date(on, { weekday: "long" }), due: dayKey(on), date: on, items: open.filter(item => away(item) === index) }));
    const late: Lane = { key: "late", name: strings.overdue, items: open.filter(item => (away(item) ?? 0) < 0) };
    const later: Lane = { key: "later", name: strings.later, items: open.filter(item => (away(item) ?? 0) >= ahead) };
    const none: Lane = { key: "none", name: strings.noDate, due: null, items: open.filter(item => !item.due) };
    const done: Lane = { key: "done", name: strings.done, status: "done", items: sorted.filter(item => item.status === "done") };
    // Days begin with what has none yet, next to the days it can be dragged to. A list only has what there is.
    return view === "days"
      ? [none, late, ...days, later, done].filter(lane => lane.date || lane.items.length || lane === none && onDue)
      : [late, ...days, later, none, done].filter(lane => lane.items.length);
  })();

  const laneOf = (id: string) => lanes.find(lane => lane.items.some(item => item.id === id))?.key;
  const returning = useRef<string>(undefined);
  const { carried, grip } = useCarrying(root, {
    takes: (id, key) => {
      const lane = lanes.find(lane => lane.key === key), item = items.find(item => item.id === id);
      if (!lane || !item || laneOf(id) === key) return false;
      return lane.status ? !!onStatus : lane.due !== undefined && !!onDue && item.status !== "done";
    },
    onDrop: (id, key, from) => {
      const lane = lanes.find(lane => lane.key === key), item = items.find(item => item.id === id);
      if (!lane || !item) return;
      // The card slides on from where it was let go. Moved with the keyboard, it keeps the focus.
      if (from) place(id, from); else returning.current = id;
      setSaid(`${item.title}: ${lane.name}`);
      if (lane.status) onStatus?.(id, lane.status);
      else if (lane.due !== undefined) onDue?.(id, lane.due);
    },
  });
  useEffect(() => {
    const id = returning.current;
    if (!id) return;
    const card = [...root.current?.querySelectorAll<HTMLElement>("[data-flip]") ?? []].find(node => node.dataset["flip"] === id);
    if (!card || card.contains(document.activeElement)) return;
    returning.current = undefined;
    (card.querySelector<HTMLElement>("button.uc-task-text") ?? card.querySelector("button"))?.focus();
  });

  const asked = asking && items.find(item => item.id === asking.id);
  // As wide as the longest label, up to a point, so that every name in a list begins at the same place.
  const shades = labelShades(items), widest = Math.min(9, Math.max(0, ...[...shades.keys()].map(label => widthOf(label) * 0.8125 + 1.125)));
  return (
    <div ref={root} onKeyDown={event => { if (event.key === "Escape" && picked) pick(undefined); }}>
      <div className="uc-tools"><Choices label={strings.showAs} value={view} options={TASK_VIEWS.map(name => ({ value: name, label: strings[name] }))} onChange={next => { setOwn(next); onView?.(next); }} />{tools}</div>
      <p className="uc-hidden" aria-live="polite">{said}</p>
      <div className="uc-lanes" data-view={view} data-labels={widest ? "" : undefined} data-carrying={carried ? "" : undefined} style={{ "--uc-label": `${widest.toFixed(2)}rem` } as CSSProperties}>
        {lanes.map(({ key, name, date: on, due, items: rows }) => {
          const list = view === "list", today = on && dayKey(on) === dayKey(now) || undefined;
          const source = list && rows.every(item => item.group === rows[0]?.group) ? rows[0]?.group : undefined;
          const heading = <h3>{on && view === "days" && <b aria-hidden>{on.getDate()}</b>}{name} <span>{rows.length}</span></h3>;
          return <section key={key} className="uc-lane" aria-label={on && view === "days" ? date(on, { weekday: "long", day: "numeric", month: "long" }) : name} data-lane={key} data-day={on && view === "days" ? on.getDay() : undefined} data-today={today} data-over={carried?.over === key || undefined}>
            {list ? <div className="uc-lane-head" data-tone={key === "late" ? "late" : today && "today"}>{heading}{source && <p><bdi>{source}</bdi></p>}</div> : heading}
            <ul>{rows.map(item => (
              <Task key={item.id} item={item} onStatus={onStatus} picked={picked === item.id} leaving={carried?.id === item.id} dayless={due !== undefined} listed={list} shades={shades} from={source} inLate={key === "late"}
                onOpen={onOpen && ((id, tapped) => { if (!tapped) pick(id); onOpen(id); })} onPick={onPick && (() => pick(picked === item.id ? undefined : item.id))}
                onDay={onDue && (by => setAsking(asking?.id === item.id ? undefined : { id: item.id, by }))}
                grip={view === "board" ? onStatus && grip(item.id, key) : (onDue || onStatus) && grip(item.id, key)} />
            ))}</ul>
            {onAdd && view === "days" && (on || key === "none") && <AddHere name={name} due={due ?? undefined} onAdd={onAdd} />}
          </section>;
        })}
      </div>
      {asking && asked && onDue && <DayPicker name={asked.title} due={asked.due} by={asking.by} onClose={() => setAsking(undefined)} onChoose={next => { setAsking(undefined); if (next !== (asked.due?.slice(0, 10) ?? null)) onDue(asked.id, next); }} />}
    </div>
  );
}
