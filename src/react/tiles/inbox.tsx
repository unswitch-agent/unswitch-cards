import { type FocusEvent, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { InboxMessage, TileContentMap } from "../../tiles/types.js";
import { Check } from "./blocks.js";
import { useFinger } from "./finger.js";
import { useTileHost } from "./host.js";
import { Avatar, Icon } from "./marks.js";
import type { Actions } from "./parts.js";

export interface InboxViewProps extends Actions {
  content: TileContentMap["inbox"];
  open?: string;
  messageBy?: (message: InboxMessage) => string | undefined;
  messageActions?: (message: InboxMessage) => ReactNode;
  messageBody?: (message: InboxMessage) => ReactNode;
  chosen?: readonly string[];
  onChosen?: (ids: string[]) => void;
  chosenActions?: ReactNode;
  quickActions?: (message: InboxMessage) => ReactNode;
}

/** How long a finger rests on a message to choose it, and how far it may slip meanwhile. */
const HOLD = 450, SLACK = 8;

/** Resting a finger on a message. What follows the hold is not a tap on the message. */
function useHold(onHold: (id: string) => void) {
  const held = useRef<{ wait: ReturnType<typeof setTimeout>; x: number; y: number }>(undefined);
  const done = useRef(false);
  const drop = () => { clearTimeout(held.current?.wait); held.current = undefined; };
  return {
    /** True once for the click that ends a hold. */
    was: () => { const was = done.current; done.current = false; return was; },
    on: (id: string) => ({
      onPointerDown: (event: PointerEvent) => {
        done.current = false;
        drop();
        if (event.pointerType !== "touch") return;
        held.current = { x: event.clientX, y: event.clientY, wait: setTimeout(() => { done.current = true; onHold(id); }, HOLD) };
      },
      onPointerMove: (event: PointerEvent) => { const at = held.current; if (at && Math.hypot(event.clientX - at.x, event.clientY - at.y) > SLACK) drop(); },
      onPointerUp: drop,
      onPointerCancel: drop,
    }),
  };
}

const rowIn = (root: HTMLElement | null, id: string) => [...root?.querySelectorAll<HTMLElement>("[data-message]") ?? []].find(row => row.dataset["message"] === id);

/** Keeps the keyboard in the list: when the message or the bar it was on goes away, it lands on the message that is there now. */
function useKeptFocus(root: RefObject<HTMLElement | null>, ids: readonly string[], choosing: boolean) {
  const last = useRef<{ id: string; index: number }>(undefined);
  const order = ids.join("\n");
  useLayoutEffect(() => {
    const page = root.current?.ownerDocument, at = last.current;
    if (!at || !page || page.activeElement !== page.body) return;
    const now = order.split("\n"), next = now.includes(at.id) ? at.id : now[Math.min(at.index, now.length - 1)];
    if (next) rowIn(root.current, next)?.focus({ preventScroll: true });
  }, [root, order, choosing]);
  return {
    onFocus: ({ target }: FocusEvent) => {
      const id = target.closest("li")?.querySelector<HTMLElement>("[data-message]")?.dataset["message"];
      if (id) last.current = { id, index: ids.indexOf(id) };
    },
    onBlur: ({ target, relatedTarget }: FocusEvent) => {
      if (relatedTarget instanceof Node && root.current?.contains(relatedTarget)) return;
      // Someone who clicks elsewhere has left. An element that is gone was taken away from them.
      queueMicrotask(() => { if (target.isConnected) last.current = undefined; });
    },
  };
}

/** A list of mail beside the open message. A narrow page shows one at a time. */
export function InboxView({ content: { messages }, messageBy, messageActions, messageBody, open: first, chosen = [], onChosen, chosenActions, quickActions, onPick, tools, empty }: InboxViewProps) {
  const { strings, moment } = useTileHost();
  const [filter, setFilter] = useState<"needsReply" | "unread">();
  const [open, setOpened] = useState(first);
  const setOpen = (id: string | undefined) => { setOpened(id); onPick?.(id); };
  /** On a touch screen the boxes only show while choosing. A mouse always has them. */
  const [started, setStarted] = useState(false);
  const { finger, ...presses } = useFinger();
  /** Where the last tick was, for Shift. */
  const from = useRef<string>(undefined);
  const root = useRef<HTMLDivElement>(null);
  const shown = messages.filter(message => !filter || message[filter]);
  const message = messages.find(item => item.id === open);
  // The first message is open where there is room for it, but a narrow page starts at the list.
  const reading = message ?? (messageBody ? undefined : shown[0]);
  // A filter that would show nothing is only in the way.
  const filters = (["needsReply", "unread"] as const).map(value => ({ value, count: messages.filter(item => item[value]).length })).filter(({ value, count }) => count || value === filter);
  const choosing = !!onChosen && (started || chosen.length > 0);
  const every = shown.length > 0 && shown.every(({ id }) => chosen.includes(id));
  const tick = (id: string, through = false) => {
    const was = new Set(chosen), ids = shown.map(item => item.id), start = through ? ids.indexOf(from.current ?? "") : -1, end = ids.indexOf(id);
    const add = !was.has(id);
    for (const item of start < 0 ? [id] : ids.slice(Math.min(start, end), Math.max(start, end) + 1)) if (add) was.add(item); else was.delete(item);
    from.current = id;
    onChosen?.(messages.flatMap(item => was.has(item.id) ? [item.id] : []));
  };
  const stop = () => { setStarted(false); if (chosen.length) onChosen?.([]); };
  // Only what the filter shows, so nothing out of sight is ever ticked.
  const all = () => onChosen?.(every ? [] : shown.map(({ id }) => id));
  const kept = useKeptFocus(root, shown.map(({ id }) => id), choosing);
  /** The controls and the bar take each other's place, so the keyboard goes along. */
  const land = (query: string) => requestAnimationFrame(() => { for (const node of root.current?.querySelectorAll<HTMLElement>(query) ?? []) node.focus({ preventScroll: true }); });
  // Not every browser gives a pressed button the focus, and Escape has to work there too.
  const halt = useRef(stop);
  useLayoutEffect(() => { halt.current = stop; });
  useEffect(() => {
    const page = root.current?.ownerDocument;
    if (!choosing || !page) return;
    const escape = (event: globalThis.KeyboardEvent) => { if (event.key === "Escape" && event.target === page.body) halt.current(); };
    page.addEventListener("keydown", escape);
    return () => page.removeEventListener("keydown", escape);
  }, [choosing]);
  const hold = useHold(id => { if (!onChosen) return; setStarted(true); if (!chosen.includes(id)) tick(id); });
  const rowOf = (id: string) => rowIn(root.current, id);
  const back = () => { setOpen(undefined); requestAnimationFrame(() => rowOf(open ?? "")?.focus()); };
  const keys = (event: KeyboardEvent<HTMLElement>) => {
    const id = event.target instanceof HTMLElement ? event.target.dataset["message"] : undefined;
    if (event.key === "Escape") { if (choosing) stop(); else if (message) back(); return; }
    if (!id) return;
    if (onChosen && (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "a") { event.preventDefault(); onChosen(shown.map(item => item.id)); }
    const by = { ArrowDown: 1, ArrowUp: -1 }[event.key], next = by && shown[shown.findIndex(item => item.id === id) + by];
    if (next) { event.preventDefault(); rowOf(next.id)?.focus(); }
  };
  return (
    <div ref={root} className="uc-inbox" data-reading={message ? "" : undefined} onKeyDown={keys} {...kept} {...presses}>
      <div className="uc-inbox-list" data-boxes={onChosen ? "" : undefined} data-choosing={choosing ? "" : undefined}>
        <div className="uc-inbox-tools" hidden={choosing}>
          {tools}
          {filters.length > 0 && <div className="uc-choices" role="group" aria-label={strings.show}>{filters.map(({ value, count }) => (
            <button key={value} type="button" className="uc-choice" aria-pressed={filter === value} onClick={() => { setFilter(filter === value ? undefined : value); setOpen(undefined); }}>{strings[value]}<span>{count}</span></button>
          ))}</div>}
          {onChosen && shown.length > 0 && <>
            <button type="button" className="uc-choice uc-select" onClick={() => { setStarted(true); land(".uc-chosen .uc-all"); }}>{strings.select}</button>
            <button type="button" className="uc-choice uc-all" role="checkbox" aria-checked={false} onClick={() => { all(); land(".uc-chosen .uc-all"); }}><Check status="todo" />{strings.chooseAll}</button>
          </>}
        </div>
        {choosing && <div className="uc-chosen">
          <div>
            <button type="button" className="uc-step" aria-label={strings.stopChoosing} onClick={() => { stop(); land(".uc-inbox-tools > :is(.uc-select, .uc-all)"); }}><Icon name="close" /></button>
            <p role="status">{strings.chosen.replace("{count}", String(chosen.length))}</p>
            <button type="button" className="uc-choice uc-all" role="checkbox" aria-checked={every || (chosen.length > 0 && "mixed")} onClick={all}><Check status={every ? "done" : chosen.length ? "doing" : "todo"} />{strings.chooseAll}</button>
          </div>
          {/* The row is there from the start, so the first tick doesn't push the messages away from the finger. */}
          {chosenActions !== undefined && <div className="uc-chosen-actions" onClick={() => setStarted(false)}>{chosen.length ? chosenActions : <p>{strings.tapToChoose}</p>}</div>}
        </div>}
        {shown.length ? <ul>
          {shown.map(item => {
            const { id, from: sender, subject, at: sent, unread, needsReply, tag } = item, own = chosen.includes(id);
            return (
              <li key={id} data-chosen={own || undefined} data-unread={unread || undefined}>
                {onChosen && <button type="button" className="uc-tick" role="checkbox" aria-checked={own} aria-label={strings.choose.replace("{name}", `${sender}, ${subject}`)} onClick={event => tick(id, event.shiftKey)}><Check status={own ? "done" : "todo"} /></button>}
                <button type="button" className="uc-message" data-message={id} aria-current={reading?.id === id || undefined} {...hold.on(id)} onContextMenu={event => { if (finger.current && onChosen) event.preventDefault(); }}
                  onClick={event => { if (hold.was()) return; if (onChosen && (event.metaKey || event.ctrlKey || event.shiftKey || choosing && finger.current)) tick(id, event.shiftKey); else setOpen(id); }}>
                  <Avatar name={sender} />
                  <span className="uc-from"><bdi>{sender}</bdi>{unread && <span className="uc-hidden">, {strings.unread}</span>}</span>
                  {sent && <time>{moment(sent)}</time>}
                  <span className="uc-subject"><bdi>{subject}</bdi></span>
                  {(needsReply || tag) && <span className="uc-flags">{needsReply && <b>{strings.needsReply}</b>}{tag && <span>{tag}</span>}</span>}
                </button>
                {quickActions && !choosing && <div className="uc-quick">{quickActions(item)}</div>}
              </li>
            );
          })}
        </ul> : <div className="uc-none">{empty ?? strings.empty}</div>}
      </div>
      <article className="uc-reader" aria-label={reading?.subject ?? strings.chooseMessage}>
        {reading ? <>
          <button type="button" className="uc-choice uc-reader-back" onClick={back}><Icon name="back" />{strings.back}</button>
          <h3><bdi>{reading.subject}</bdi></h3>
          <p className="uc-reader-from"><Avatar name={reading.from} /><span><bdi>{reading.from}</bdi><small>{[messageBy?.(reading), reading.at && moment(reading.at)].filter(Boolean).join(" · ")}</small></span></p>
          {messageActions && <div className="uc-actions">{messageActions(reading)}</div>}
          {messageBody ? messageBody(reading) : reading.preview && <p className="uc-prose">{reading.preview}</p>}
        </> : <p className="uc-none uc-waits"><Icon name="inbox" /><span>{strings.chooseMessage}</span></p>}
      </article>
    </div>
  );
}
