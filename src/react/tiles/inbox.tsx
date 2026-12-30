import { type FocusEvent, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";
import { type InboxFilter, inboxInOrder, inboxLook, INBOX_FILTERS, INBOX_PREVIEWS, type InboxPreview, INBOX_SORTS, type InboxSort, mailAge } from "../../tiles/mail.js";
import type { InboxMessage, TileContentMap, TileStrings } from "../../tiles/types.js";
import { Check } from "./blocks.js";
import { useFinger } from "./finger.js";
import { useTileHost } from "./host.js";
import { Avatar, Icon } from "./marks.js";
import { type Actions, Choices } from "./parts.js";
import { Popup } from "./popup.js";

export interface InboxViewProps extends Actions {
  content: TileContentMap["inbox"];
  open?: string;
  view?: string;
  onView?: (view: string) => void;
  onFilter?: (filter: InboxFilter | undefined) => void;
  counts?: Partial<Record<InboxFilter, number>>;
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

const SORT_NAMES = { newest: "newest", oldest: "oldest", sender: "sender", subject: "subject", unread: "unreadFirst", starred: "starredFirst", files: "filesFirst" } as const satisfies Record<InboxSort, keyof TileStrings>;
const PREVIEW_NAMES = { off: "previewOff", short: "previewShort", long: "previewLong" } as const satisfies Record<InboxPreview, keyof TileStrings>;

/** What is put in order, and how much of each message shows. */
function SortMenu({ messages, sort, preview, onChange }: { messages: readonly InboxMessage[]; sort: InboxSort; preview: InboxPreview; onChange: (sort: InboxSort, preview: InboxPreview) => void }) {
  const { strings } = useTileHost();
  const [by, setBy] = useState<HTMLElement>();
  const close = () => setBy(undefined);
  // An order that would change nothing is only in the way.
  const useful = INBOX_SORTS.filter(value => value === sort || (value !== "unread" && value !== "starred" && value !== "files") || messages.some(message => message[value]));
  return <>
    <button type="button" className="uc-choice uc-sort" aria-haspopup="dialog" aria-expanded={!!by} aria-label={`${strings.sort}: ${strings[SORT_NAMES[sort]]}`} onClick={event => setBy(by ? undefined : event.currentTarget)}><Icon name="sort" /><span>{strings[SORT_NAMES[sort]]}</span></button>
    {by && <Popup label={strings.sort} by={by} onClose={close}>
      <p className="uc-picker-name" aria-hidden>{strings.sort}</p>
      <div role="group" aria-label={strings.sort}>{useful.map(value => (
        <button key={value} type="button" className="uc-usual" aria-pressed={value === sort} onClick={() => { close(); onChange(value, preview); }}><span>{strings[SORT_NAMES[value]]}</span></button>
      ))}</div>
      <p className="uc-picker-name" aria-hidden>{strings.preview}</p>
      <Choices label={strings.preview} value={preview} options={INBOX_PREVIEWS.map(value => ({ value, label: strings[PREVIEW_NAMES[value]] }))} onChange={next => onChange(sort, next)} />
    </Popup>}
  </>;
}

interface Group {
  name?: string;
  /** The one to look at first, such as today. */
  first?: boolean;
  messages: InboxMessage[];
}

/** The messages under headings that say why they are together. */
function useGroups(messages: readonly InboxMessage[], sort: InboxSort): Group[] {
  const { strings, now, date, locale } = useTileHost();
  const age = (value: string) => {
    const found = mailAge(value, now);
    if (typeof found === "string") return strings[found];
    const month = date(found, { month: "long", ...(found.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) });
    return month.charAt(0).toLocaleUpperCase(locale) + month.slice(1);
  };
  const dated = messages.some(message => message.at);
  const nameOf = (message: InboxMessage) => {
    switch (sort) {
      case "newest": case "oldest": return dated ? message.at ? age(message.at) : strings.noDay : undefined;
      case "sender": return message.from;
      case "subject": return undefined;
      case "unread": return message.unread ? strings.unread : strings.read;
      case "starred": return message.starred ? strings.starred : strings.notStarred;
      case "files": return message.files ? strings.withFiles : strings.withoutFiles;
    }
  };
  const comesFirst = (message: InboxMessage) => {
    switch (sort) {
      case "newest": case "oldest": return !!message.at && mailAge(message.at, now) === "today";
      case "unread": case "starred": case "files": return !!message[sort];
      default: return false;
    }
  };
  const groups: Group[] = [];
  for (const message of inboxInOrder(messages, sort, locale)) {
    const name = nameOf(message), last = groups.at(-1);
    if (last && last.name === name) last.messages.push(message);
    else groups.push({ name, first: comesFirst(message), messages: [message] });
  }
  return groups;
}

/** A list of mail. An open message stands beside it, and on a narrow page takes its place. */
export function InboxView({ content: { messages }, view, onView, onFilter, counts, messageBy, messageActions, messageBody, open: first, chosen = [], onChosen, chosenActions, quickActions, onPick, tools, empty }: InboxViewProps) {
  const { strings, moment } = useTileHost();
  const [own, setOwn] = useState<string>();
  const { sort, preview } = inboxLook(view ?? own);
  const arrange = (sort: InboxSort, preview: InboxPreview) => { const next = `${sort} ${preview}`; setOwn(next); onView?.(next); };
  const [filter, setFilter] = useState<InboxFilter>();
  const narrow = (to: InboxFilter | undefined) => { setFilter(to); onFilter?.(to); };
  const [open, setOpened] = useState(first);
  const setOpen = (id: string | undefined) => { setOpened(id); onPick?.(id); };
  /** On a touch screen the boxes only show while choosing. A mouse always has them. */
  const [started, setStarted] = useState(false);
  const { finger, ...presses } = useFinger();
  /** Where the last tick was, for Shift. */
  const from = useRef<string>(undefined);
  const root = useRef<HTMLDivElement>(null);
  const groups = useGroups(messages.filter(message => !filter || message[filter]), sort);
  const shown = groups.flatMap(group => group.messages);
  const message = messages.find(item => item.id === open);
  // A filter that would show nothing is only in the way.
  const filters = INBOX_FILTERS.map(value => ({ value, count: counts?.[value] ?? messages.filter(item => item[value]).length })).filter(({ value, count }) => count || value === filter);
  const choosing = !!onChosen && (started || chosen.length > 0);
  const every = shown.length > 0 && shown.every(({ id }) => chosen.includes(id));
  const tick = (id: string, through = false) => {
    const was = new Set(chosen), ids = shown.map(item => item.id), start = through ? ids.indexOf(from.current ?? "") : -1, end = ids.indexOf(id);
    const add = !was.has(id);
    for (const item of start < 0 ? [id] : ids.slice(Math.min(start, end), Math.max(start, end) + 1)) if (add) was.add(item); else was.delete(item);
    from.current = id;
    onChosen?.(messages.flatMap(item => was.has(item.id) ? [item.id] : []));
  };
  /** All the messages under one heading, or none of them. */
  const tickAll = (ids: readonly string[], on: boolean) => onChosen?.(messages.flatMap(({ id }) => (ids.includes(id) ? on : chosen.includes(id)) ? [id] : []));
  const stop = () => { setStarted(false); if (chosen.length) onChosen?.([]); };
  // Only what the filter shows, so nothing out of sight is ever ticked.
  const all = () => onChosen?.(every ? [] : shown.map(({ id }) => id));
  const kept = useKeptFocus(root, shown.map(({ id }) => id), choosing);
  /** The controls and the bar take each other's place, so the keyboard goes along. */
  const land = (query: string) => requestAnimationFrame(() => {
    // The first one that is on screen takes it. The others can't.
    for (const node of root.current?.querySelectorAll<HTMLElement>(query) ?? []) { node.focus({ preventScroll: true }); if (node.ownerDocument.activeElement === node) return; }
  });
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
  // The rows change their height when a message opens beside them, so the one that was pressed may have moved out of view.
  useEffect(() => { if (open) rowIn(root.current, open)?.scrollIntoView?.({ block: "nearest" }); }, [open]);
  const back = () => { setOpen(undefined); requestAnimationFrame(() => rowOf(open ?? "")?.focus()); };
  const keys = (event: KeyboardEvent<HTMLElement>) => {
    const id = event.target instanceof HTMLElement ? event.target.dataset["message"] : undefined;
    if (event.key === "Escape") { if (choosing) stop(); else if (message) back(); return; }
    if (!id) return;
    if (onChosen && (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "a") { event.preventDefault(); onChosen(shown.map(item => item.id)); }
    const by = { ArrowDown: 1, ArrowUp: -1 }[event.key], next = by && shown[shown.findIndex(item => item.id === id) + by];
    if (next) { event.preventDefault(); rowOf(next.id)?.focus(); }
  };
  const box = (ids: readonly string[]) => { const count = ids.filter(id => chosen.includes(id)).length; return count && count === ids.length ? "done" : count ? "doing" : "todo"; };
  const checked = { done: true, doing: "mixed", todo: false } as const;
  const head = (name: string, to: InboxSort, second?: InboxSort) => {
    const on = sort === to || sort === second;
    return <button type="button" data-column={to} data-up={on && sort === second || undefined} aria-pressed={on} onClick={() => arrange(second && sort === to ? second : to, preview)}>{name}{second && on && <span className="uc-hidden">, {strings[SORT_NAMES[sort]]}</span>}{on && <Icon name="down" />}</button>;
  };
  const listed = box(shown.map(({ id }) => id));
  return (
    <div ref={root} className="uc-inbox" data-reading={message ? "" : undefined} data-boxes={onChosen ? "" : undefined} data-choosing={choosing ? "" : undefined} onKeyDown={keys} {...kept} {...presses}>
      <div className="uc-inbox-tools" hidden={choosing}>
        {tools}
        {filters.length > 0 && <div className="uc-choices" role="group" aria-label={strings.show}>{filters.map(({ value, count }) => (
          <button key={value} type="button" className="uc-choice" aria-pressed={filter === value} onClick={() => { narrow(filter === value ? undefined : value); setOpen(undefined); }}>{strings[value]}<span>{count}</span></button>
        ))}</div>}
        {onChosen && shown.length > 0 && <button type="button" className="uc-choice uc-select" onClick={() => { setStarted(true); land(".uc-chosen .uc-all, .uc-inbox-head .uc-all"); }}>{strings.select}</button>}
        <SortMenu messages={messages} sort={sort} preview={preview} onChange={arrange} />
      </div>
      {choosing && <div className="uc-chosen">
        <div>
          <button type="button" className="uc-step" aria-label={strings.stopChoosing} onClick={() => { stop(); land(".uc-inbox-tools > .uc-select, .uc-inbox-list .uc-all, [data-message]"); }}><Icon name="close" /></button>
          <p role="status">{strings.chosen.replace("{count}", String(chosen.length))}</p>
          <button type="button" className="uc-choice uc-all" role="checkbox" aria-checked={every || (chosen.length > 0 && "mixed")} onClick={all}><Check status={every ? "done" : chosen.length ? "doing" : "todo"} />{strings.chooseAll}</button>
        </div>
        {/* The row is there from the start, so the first tick doesn't push the messages away from the finger. */}
        {chosenActions !== undefined && <div className="uc-chosen-actions" onClick={() => setStarted(false)}>{chosen.length ? chosenActions : <p>{strings.tapToChoose}</p>}</div>}
      </div>}
      <div className="uc-inbox-panes">
        <div className="uc-inbox-list" data-sort={sort} data-preview={preview} data-marks={messages.some(item => item.starred || item.files) || undefined}>
          {shown.length ? <>
            <div className="uc-inbox-head" role="group" aria-label={strings.sort}>
              {onChosen && <button type="button" className="uc-all" role="checkbox" aria-checked={checked[listed]} aria-label={strings.chooseAll} title={strings.chooseAll} onClick={all}><Check status={listed} /></button>}
              {head(strings.from, "sender")}{head(strings.subject, "subject")}{head(strings.date, "newest", "oldest")}
            </div>
            {groups.map(({ name, first, messages: together }, index) => {
              const ids = together.map(({ id }) => id), state = box(ids);
              return (
                <div key={name ?? index} role={name === undefined ? undefined : "group"} aria-label={name}>
                  {name !== undefined && <div className="uc-inbox-group" data-tone={first ? "today" : undefined}>
                    {onChosen && <button type="button" className="uc-tick" role="checkbox" aria-checked={checked[state]} aria-label={strings.chooseGroup.replace("{name}", name)} onClick={() => tickAll(ids, state !== "done")}><Check status={state} /></button>}
                    <h3><bdi>{name}</bdi> <span>{ids.length}</span></h3>
                  </div>}
                  <ul>
                    {together.map(item => {
                      const { id, from: sender, subject, preview: start, at: sent, unread, needsReply, tag, starred, files } = item, own = chosen.includes(id);
                      return (
                        <li key={id} data-chosen={own || undefined} data-unread={unread || undefined}>
                          {onChosen && <button type="button" className="uc-tick" role="checkbox" aria-checked={own} aria-label={strings.choose.replace("{name}", `${sender}, ${subject}`)} onClick={event => tick(id, event.shiftKey)}><Check status={own ? "done" : "todo"} /></button>}
                          <button type="button" className="uc-message" data-message={id} aria-current={open === id || undefined} {...hold.on(id)} onContextMenu={event => { if (finger.current && onChosen) event.preventDefault(); }}
                            onClick={event => { if (hold.was()) return; if (onChosen && (event.metaKey || event.ctrlKey || event.shiftKey || choosing && finger.current)) tick(id, event.shiftKey); else setOpen(id); }}>
                            <Avatar name={sender} />
                            <span className="uc-from"><bdi>{sender}</bdi>{unread && <span className="uc-hidden">, {strings.unread}</span>}</span>
                            <span className="uc-about">
                              <span className="uc-subject"><bdi>{subject}</bdi></span>
                              {(needsReply || tag || preview !== "off" && start) && <> <span className="uc-rest">
                                {(needsReply || tag) && <span className="uc-flags">{needsReply && <b>{strings.needsReply}</b>}{needsReply && tag && " "}{tag && <span>{tag}</span>} </span>}
                                {preview !== "off" && start && <bdi className="uc-preview">{start}</bdi>}
                              </span></>}
                            </span>
                            {(starred || files) && <span className="uc-marks">
                              {starred && <span className="uc-star"><Icon name="star" /><span className="uc-hidden">{strings.starred}</span></span>}
                              {files && <span><Icon name="clip" /><span className="uc-hidden">{files === true ? strings.withFiles : strings.files.replace("{count}", String(files))}</span>{files !== true && <span aria-hidden>{files}</span>}</span>}
                            </span>}
                            {sent && <time>{moment(sent)}</time>}
                          </button>
                          {quickActions && !choosing && <div className="uc-quick">{quickActions(item)}</div>}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </> : <div className="uc-none">{empty ?? strings.empty}</div>}
        </div>
        {message && <article className="uc-reader" aria-label={message.subject}>
          <div className="uc-reader-head">
            <h3><bdi>{message.subject}</bdi></h3>
            <button type="button" className="uc-step uc-reader-back" aria-label={strings.back} title={strings.back} onClick={back}><Icon name="close" /></button>
          </div>
          <p className="uc-reader-from"><Avatar name={message.from} /><span><bdi>{message.from}</bdi><small>{[messageBy?.(message), message.at && moment(message.at)].filter(Boolean).join(" · ")}</small></span></p>
          {messageActions && <div className="uc-actions">{messageActions(message)}</div>}
          {messageBody ? messageBody(message) : message.preview && <p className="uc-prose">{message.preview}</p>}
        </article>}
      </div>
    </div>
  );
}
