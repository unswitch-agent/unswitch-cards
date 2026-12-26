import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { addDays, at, dayKey, weekStart } from "../../tiles/time.js";
import { useTileHost } from "./host.js";
import { Icon } from "./marks.js";

export interface DayPickerProps {
  /** What the day is for, such as the name of a task. */
  name: string;
  due?: string;
  /** What was pressed. The picker opens beside it, and the focus goes back to it. */
  by: HTMLElement;
  onChoose: (due: string | null) => void;
  onClose: () => void;
}

/** The day of a task: the usual ones by name, and any other in a month. It lies above everything, so no lane can cut it off. */
export function DayPicker({ name, due, by, onChoose, onClose }: DayPickerProps) {
  const { now, date, strings } = useTileHost();
  const root = useRef<HTMLDivElement>(null);
  const [month, setMonth] = useState(() => { const from = due ? at(due) : now; return new Date(from.getFullYear(), from.getMonth(), 1); });
  const close = useRef(onClose);
  close.current = onClose;
  useLayoutEffect(() => {
    const box = root.current;
    if (!box) return;
    box.showPopover?.();
    const from = by.getBoundingClientRect(), { offsetWidth: width, offsetHeight: height } = box, gap = 8;
    box.style.left = `${Math.max(gap, Math.min(from.left, window.innerWidth - width - gap))}px`;
    box.style.top = `${from.bottom + gap + height <= window.innerHeight ? from.bottom + 4 : Math.max(gap, from.top - height - 4)}px`;
    box.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
    return () => { if (box.contains(document.activeElement) || document.activeElement === document.body) by.focus({ preventScroll: true }); };
  }, [by]);
  useEffect(() => {
    const press = (event: Event) => { if (event.target instanceof Node && !root.current?.contains(event.target) && !by.contains(event.target)) close.current(); };
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") { event.stopPropagation(); close.current(); } };
    window.addEventListener("pointerdown", press, true);
    window.addEventListener("keydown", key, true);
    return () => { window.removeEventListener("pointerdown", press, true); window.removeEventListener("keydown", key, true); };
  }, [by]);
  const today = dayKey(now), chosen = due?.slice(0, 10), first = weekStart(month);
  const usual = [
    { label: strings.today, day: now },
    { label: strings.tomorrow, day: addDays(now, 1) },
    { label: strings.nextWeek, day: addDays(weekStart(now), 7) },
  ];
  const step = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1));
  return (
    <div ref={root} className="uc-picker" role="dialog" aria-label={strings.dayOf.replace("{name}", name)} popover="manual">
      {usual.map(({ label, day }) => <button key={label} type="button" className="uc-usual" aria-pressed={dayKey(day) === chosen} onClick={() => onChoose(dayKey(day))}><span>{label}</span><span>{date(day, { day: "numeric", month: "short" })}</span></button>)}
      {chosen && <button type="button" className="uc-usual" onClick={() => onChoose(null)}><span>{strings.noDay}</span></button>}
      <div className="uc-picker-month">
        <button type="button" className="uc-step" aria-label={strings.previous} onClick={() => step(-1)}><Icon name="back" /></button>
        <p aria-live="polite">{date(month, { month: "long", year: "numeric" })}</p>
        <button type="button" className="uc-step" aria-label={strings.next} onClick={() => step(1)}><Icon name="next" /></button>
      </div>
      <div className="uc-picker-days">
        {Array.from({ length: 7 }, (_, index) => <span key={index} aria-hidden>{date(addDays(first, index), { weekday: "narrow" })}</span>)}
        {Array.from({ length: 42 }, (_, index) => addDays(first, index)).map(day => {
          const key = dayKey(day);
          return <button key={key} type="button" aria-label={date(day, { weekday: "long", day: "numeric", month: "long" })} aria-pressed={key === chosen} aria-current={key === today ? "date" : undefined} data-out={day.getMonth() !== month.getMonth() || undefined} data-past={key < today || undefined} onClick={() => onChoose(key)}>{day.getDate()}</button>;
        })}
      </div>
    </div>
  );
}

/** A field for a day: the one that was chosen, and the picker when it is pressed. */
export function DayField({ name, due, onChoose, disabled }: Pick<DayPickerProps, "name" | "due" | "onChoose"> & { disabled?: boolean }) {
  const { day, strings } = useTileHost();
  const [by, setBy] = useState<HTMLElement>();
  const chosen = due ? day(at(due)) : strings.noDay;
  return (
    <span className="uc-day-field">
      <button type="button" disabled={disabled} aria-haspopup="dialog" aria-expanded={!!by} aria-label={`${strings.dayOf.replace("{name}", name)}: ${chosen}`} data-none={!due || undefined} onClick={event => setBy(by ? undefined : event.currentTarget)}><Icon name="calendar" /><span>{due ? chosen : strings.chooseDay}</span></button>
      {by && <DayPicker name={name} due={due} by={by} onClose={() => setBy(undefined)} onChoose={next => { setBy(undefined); onChoose(next); }} />}
    </span>
  );
}
