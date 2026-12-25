import { type ReactNode, useEffect, useRef, useState } from "react";
import { addDays, at, columns, dayKey, endOf, eventsOn, hours, isDay, weekStart } from "../../tiles/time.js";
import type { CalendarEvent, TileContentMap } from "../../tiles/types.js";
import { useFinger } from "./finger.js";
import { useTileHost } from "./host.js";
import { Icon } from "./marks.js";
import { type Ghost, type Moving, useMoving } from "./moving.js";
import { type Actions, Choices } from "./parts.js";
import { useNarrow } from "./width.js";

export type CalendarViewName = "week" | "month" | "day";
const NAMES = ["week", "month", "day"] as const;
const SPAN = ["month", "week", "day"];

/** The names of the calendars, in an order that stays the same. An event takes its color from its place here. */
const tagsOf = (events: CalendarEvent[]) => [...new Set(events.flatMap(({ tag }) => tag ?? []))].sort((a, b) => a.localeCompare(b));
const shadeOf = (tags: string[], tag?: string) => tags.length > 1 && tag ? tags.indexOf(tag) % 5 : undefined;

/** What a click and a double click on an event do. A tap opens it at once. */
interface Clicks { onPick: (id: string, keep?: boolean) => void; onOpen?: (id: string) => void }
type Grip = ReturnType<ReturnType<typeof useMoving>["grip"]>;

function EventButton({ event, day, onPick, onOpen, picked, tags, grip, leaving }: { event: CalendarEvent; day: Date; picked: boolean; tags: string[]; grip?: Grip; leaving?: boolean } & Clicks) {
  const { clock, date, now, strings } = useTileHost();
  const { finger, ...presses } = useFinger();
  const when = isDay(event.start) ? strings.allDay : `${clock(event.start)} – ${clock(endOf(event))}`;
  return (
    <button type="button" className="uc-event" data-major={event.major || undefined} data-shade={shadeOf(tags, event.tag)} data-over={endOf(event) <= now || undefined} data-leaving={leaving || undefined} aria-pressed={picked} {...presses} {...grip} aria-keyshortcuts={grip && "data-movable" in grip ? "Alt+ArrowUp Alt+ArrowDown Alt+ArrowLeft Alt+ArrowRight" : undefined}
      onClick={click => { if (finger.current && onOpen) onOpen(event.id); else if (click.detail < 2) onPick(event.id); }} onDoubleClick={() => { if (finger.current) return; onPick(event.id, true); onOpen?.(event.id); }}
      aria-label={[event.title, date(day, { weekday: "long", day: "numeric", month: "long" }), when, event.place, tags.length > 1 && event.tag].filter(Boolean).join(", ")}>
      <span><bdi>{event.title}</bdi></span><small>{when}</small>
    </button>
  );
}

/** Where the event would go, over everything else. */
function GhostEvent({ ghost: { event, start, end } }: { ghost: Ghost }) {
  const { clock, strings } = useTileHost();
  return <div className="uc-event" aria-hidden>{event && <span><bdi>{event.title}</bdi></span>}<small>{event && isDay(event.start) ? strings.allDay : `${clock(start)} – ${clock(end)}`}</small></div>;
}

/** One or seven days as columns of hours. On a narrow page the days above become a strip, and only the chosen one is drawn. */
function Hours({ days, chosen, events, picked, onDay, movable, onMove, onCreate, ...clicks }: { days: Date[]; chosen: Date; events: CalendarEvent[]; picked?: string; onDay: (day: Date) => void } & Clicks & Moving) {
  const { now, clock, date, hour: named, strings } = useTileHost();
  const root = useRef<HTMLDivElement>(null);
  const tags = tagsOf(events);
  const parts = days.map(day => {
    const start = addDays(day, 0).getTime();
    const on = eventsOn(events, day);
    const clip = (moment: Date) => moment.getTime() <= start ? 0 : moment >= addDays(day, 1) ? 24 : hours(moment);
    return { day, whole: on.filter(event => isDay(event.start)), timed: columns(on.filter(event => !isDay(event.start))).map(item => ({ ...item, from: clip(at(item.event.start)), to: clip(endOf(item.event)) })) };
  });
  const spans = parts.flatMap(part => part.timed);
  const first = Math.floor(Math.min(8, ...spans.map(({ from }) => from)));
  const last = Math.ceil(Math.max(18, ...spans.map(({ to }) => to)));
  const rows = last - first;
  const { ghost, held, grip, stretch, draw } = useMoving(root, first, rows, { movable, onMove, onCreate });
  const whole = !!ghost?.event && isDay(ghost.event.start);
  const isOn = (day: Date) => !!ghost && ghost.start < addDays(day, 1) && ghost.end > addDays(day, 0);
  const inDay = (moment: Date, day: Date) => moment <= addDays(day, 0) ? 0 : moment >= addDays(day, 1) ? 24 : hours(moment);
  const leaving = (event: CalendarEvent) => ghost?.event?.id === event.id;
  const free = (event: React.MouseEvent<HTMLElement>, day: Date) => {
    if (event.target !== event.currentTarget) return;
    const box = event.currentTarget.getBoundingClientRect();
    const half = Math.floor((first + ((event.clientY - box.top) / (box.height || 1)) * rows) * 2);
    onCreate?.(new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, Math.min(47, Math.max(0, half)) * 30));
  };
  return (
    <div ref={root} className="uc-hours" data-days={days.length} data-held={held || undefined} style={{ "--uc-rows": rows } as React.CSSProperties}>
      <div className="uc-days">
        {days.map(day => (
          <button key={dayKey(day)} type="button" data-today={dayKey(day) === dayKey(now) || undefined} aria-pressed={dayKey(day) === dayKey(chosen)} onClick={() => onDay(day)}
            aria-label={date(day, { weekday: "long", day: "numeric", month: "long" })}>
            <b>{day.getDate()}</b><span>{date(day, { weekday: "short" })}</span>{eventsOn(events, day).length > 0 && <i aria-hidden />}
          </button>
        ))}
      </div>
      {(parts.some(part => part.whole.length) || whole) && (
        <div className="uc-allday">
          <span>{strings.allDay}</span>
          {parts.map(({ day, whole: own }) => <div key={dayKey(day)} data-chosen={dayKey(day) === dayKey(chosen) || undefined}>{own.map(event => <EventButton key={event.id} event={event} day={day} picked={picked === event.id} tags={tags} grip={grip(event)} leaving={leaving(event)} {...clicks} />)}{ghost && whole && isOn(day) && <div className="uc-ghost"><GhostEvent ghost={ghost} /></div>}</div>)}
        </div>
      )}
      <div className="uc-grid">
        <div className="uc-clock" aria-hidden>{Array.from({ length: rows }, (_, index) => <span key={index} style={{ top: `${(index / rows) * 100}%` }}>{named(first + index)}</span>)}</div>
        {parts.map(({ day, timed }) => (
          <div key={dayKey(day)} className="uc-day" data-day={dayKey(day)} data-today={dayKey(day) === dayKey(now) || undefined} data-chosen={dayKey(day) === dayKey(chosen) || undefined} onPointerDown={draw} onDoubleClick={onCreate && (event => free(event, day))}>
            {timed.map(({ event, column, of, from, to }) => (
              <div key={event.id} className="uc-slot" data-short={to - from <= 0.75 || undefined} style={{ top: `${((from - first) / rows) * 100}%`, height: `${((to - from) / rows) * 100}%`, left: `${(column / of) * 100}%`, width: `${100 / of}%` }}>
                <EventButton event={event} day={day} picked={picked === event.id} tags={tags} grip={grip(event)} leaving={leaving(event)} {...clicks} />
                {stretch(event) && endOf(event) <= addDays(day, 1) && <i className="uc-stretch" aria-hidden onPointerDown={stretch(event)} />}
              </div>
            ))}
            {ghost && !whole && isOn(day) && <div className="uc-slot uc-ghost" style={{ top: `${((inDay(ghost.start, day) - first) / rows) * 100}%`, height: `${((inDay(ghost.end, day) - inDay(ghost.start, day)) / rows) * 100}%` }}><GhostEvent ghost={ghost} /></div>}
            {dayKey(day) === dayKey(now) && hours(now) >= first && hours(now) <= last && <u aria-hidden style={{ top: `${((hours(now) - first) / rows) * 100}%` }} />}
          </div>
        ))}
      </div>
      <p className="uc-hidden" aria-live="polite">{ghost?.event && !held && [date(ghost.start, { weekday: "long", day: "numeric", month: "long" }), whole ? strings.allDay : `${clock(ghost.start)} – ${clock(ghost.end)}`, strings.moveKeys].join(", ")}</p>
    </div>
  );
}

function Month({ shown, events, onDay }: { shown: Date; events: CalendarEvent[]; onDay: (day: Date) => void }) {
  const { now, date, strings } = useTileHost();
  const { start, weeks } = monthOf(shown);
  const days = Array.from({ length: weeks * 7 }, (_, index) => addDays(start, index));
  return (
    <div className="uc-month">
      {days.slice(0, 7).map(day => <span key={dayKey(day)} className="uc-weekday" aria-hidden>{date(day, { weekday: "short" })}</span>)}
      {days.map(day => {
        const on = eventsOn(events, day);
        return (
          <button key={dayKey(day)} type="button" data-out={day.getMonth() !== shown.getMonth() || undefined} data-today={dayKey(day) === dayKey(now) || undefined} onClick={() => onDay(day)}
            aria-label={[date(day, { weekday: "long", day: "numeric", month: "long" }), ...(on.length ? on.map(event => event.title) : [strings.nothingPlanned])].join(", ")}>
            <b>{day.getDate()}</b>
            {on.slice(0, 2).map(event => <small key={event.id} data-major={event.major || undefined}><bdi>{event.title}</bdi></small>)}
            {on.length > 2 && <small data-rest>+{on.length - 2}</small>}
            {on.length > 0 && <i aria-hidden>{on.slice(0, 4).map(event => <span key={event.id} />)}</i>}
          </button>
        );
      })}
    </div>
  );
}

/** The first day of the month's grid and how many weeks it has. */
function monthOf(shown: Date) {
  const first = new Date(shown.getFullYear(), shown.getMonth(), 1);
  return { start: weekStart(first), weeks: Math.ceil((new Date(shown.getFullYear(), shown.getMonth() + 1, 0).getDate() + ((first.getDay() + 6) % 7)) / 7) };
}

interface CalendarViewProps extends Actions, Moving {
  content: TileContentMap["calendar"];
  view?: string;
  onView?: (view: string) => void;
  eventActions?: (event: CalendarEvent) => ReactNode;
  onRange?: (from: Date, to: Date) => void;
}

export function CalendarView({ content: { events }, view: wanted, onView, tools, onPick, onOpen, eventActions, onCreate, movable, onMove, onRange }: CalendarViewProps) {
  const { now, strings, date, day: named, clock } = useTileHost();
  const [own, setOwn] = useState<CalendarViewName>("week");
  const [chosen, setChosen] = useState(() => addDays(now, 0));
  const [picked, setPicks] = useState<string>();
  const setPicked = (id: string | undefined) => { setPicks(id); onPick?.(id); };
  /** How the days come in: closer, further away, or from the side they were on. */
  const [move, setMove] = useState<"in" | "out" | "next" | "previous">();
  const root = useRef<HTMLDivElement>(null);
  // A narrow page draws one day of the week under a strip of all seven, so a day by itself has nothing to add there.
  const narrow = useNarrow(root, 44);
  const asked = NAMES.find(name => name === wanted) ?? own, view = narrow && asked === "day" ? "week" : asked;
  const show = (next: CalendarViewName) => { if (next !== view) setMove(SPAN.indexOf(next) > SPAN.indexOf(view) ? "in" : "out"); setOwn(next); onView?.(next); };
  const step = (by: number) => { setPicked(undefined); setMove(by > 0 ? "next" : "previous"); setChosen(view === "month" ? new Date(chosen.getFullYear(), chosen.getMonth() + by, 1) : addDays(chosen, by * (view === "week" ? 7 : 1))); };
  const monday = weekStart(chosen);
  const days = view === "week" ? Array.from({ length: 7 }, (_, index) => addDays(monday, index)) : [chosen];
  const title = view === "month" ? date(chosen, { month: "long", year: "numeric" })
    : view === "day" ? date(chosen, { weekday: "long", day: "numeric", month: "long" })
      : `${date(monday, { day: "numeric", month: "short" })} – ${date(addDays(monday, 6), { day: "numeric", month: "short" })}`;
  const tags = tagsOf(events);
  const event = events.find(item => item.id === picked);
  const pick = (id: string, keep?: boolean) => setPicked(id === picked && !keep ? undefined : id);
  const month = monthOf(chosen);
  const from = Number(view === "month" ? month.start : days[0]), span = view === "month" ? month.weeks * 7 : days.length;
  useEffect(() => { onRange?.(new Date(from), addDays(new Date(from), span)); }, [from, span, onRange]);
  return (
    <div ref={root} className="uc-calendar" onKeyDown={key => { if (key.key === "Escape" && picked) setPicked(undefined); }}>
      <div className="uc-tools">
        <h3 aria-live="polite">{title}</h3>
        <div className="uc-steps">
          <button type="button" className="uc-step" aria-label={strings.previous} onClick={() => step(-1)}><Icon name="back" /></button>
          <button type="button" className="uc-choice" onClick={() => { setPicked(undefined); setChosen(addDays(now, 0)); }}>{strings.today}</button>
          <button type="button" className="uc-step" aria-label={strings.next} onClick={() => step(1)}><Icon name="next" /></button>
        </div>
        <Choices label={strings.calendarView} value={view} options={NAMES.filter(name => !narrow || name !== "day").map(name => ({ value: name, label: strings[name] }))} onChange={show} />
        {tools}
      </div>
      {tags.length > 1 && <ul className="uc-calendars">{tags.map(tag => <li key={tag} data-shade={shadeOf(tags, tag)}><bdi>{tag}</bdi></li>)}</ul>}
      <div key={view + title} className="uc-span" data-move={move}>
        {view === "month" ? <Month shown={chosen} events={events} onDay={day => { setPicked(undefined); setChosen(day); show("day"); }} />
          : <Hours days={days} chosen={chosen} events={events} picked={picked} onPick={pick} onOpen={onOpen} onCreate={onCreate} movable={movable} onMove={onMove} onDay={setChosen} />}
      </div>
      <div role="status" className="uc-below">
        {event && view !== "month" && (
          <div className="uc-picked" data-major={event.major || undefined}>
            <div><p><bdi>{event.title}</bdi></p>
            <p>{[named(at(event.start)), isDay(event.start) ? strings.allDay : `${clock(event.start)} – ${clock(endOf(event))}`, event.place, tags.length > 1 && event.tag].filter(Boolean).join(" · ")}</p></div>
            {eventActions && <div className="uc-actions">{eventActions(event)}</div>}
          </div>
        )}
      </div>
    </div>
  );
}
