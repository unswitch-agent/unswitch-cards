import { addDays, at, weekStart } from "./time.js";
import type { InboxMessage } from "./types.js";

export const INBOX_SORTS = ["newest", "oldest", "sender", "subject", "unread", "starred", "files"] as const;
export type InboxSort = (typeof INBOX_SORTS)[number];
export const INBOX_PREVIEWS = ["off", "short", "long"] as const;
export type InboxPreview = (typeof INBOX_PREVIEWS)[number];

/** What an inbox can be narrowed to. */
export const INBOX_FILTERS = ["needsReply", "unread"] as const;
export type InboxFilter = (typeof INBOX_FILTERS)[number];

const one = <T extends string>(names: readonly T[], value: string | undefined, usual: T) => names.find(name => name === value) ?? usual;

/** How an inbox is laid out, as one value a host can keep: the order, then how much of each message shows. */
export const inboxLook = (view = ""): { sort: InboxSort; preview: InboxPreview } => {
  const [sort, preview] = view.split(" ");
  return { sort: one(INBOX_SORTS, sort, "newest"), preview: one(INBOX_PREVIEWS, preview, "short") };
};

/** What mail apps put before the subject of an answer, in the languages they do it in. It says nothing about the subject. */
const ANSWER = /^(?:(?:re|fwd?|fw|aw|wg|tr|rv|enc|res|sv|vs|ref|отг|пр)(?:\[\d+\])?\s*:\s*)+/iu;

/** Messages in the order someone chose. Within a sender, a subject or a mark, the newest comes first. */
export function inboxInOrder(messages: readonly InboxMessage[], sort: InboxSort, locale: string): InboxMessage[] {
  const times = new Map(messages.map(message => [message, message.at ? at(message.at).getTime() : Number.NaN]));
  /** One without a day stays behind the others in either direction. */
  const dated = (by: 1 | -1) => (a: InboxMessage, b: InboxMessage) => {
    const first = times.get(a) ?? Number.NaN, second = times.get(b) ?? Number.NaN, missing = Number(Number.isNaN(first)) - Number(Number.isNaN(second));
    return missing || (Number.isNaN(first) ? 0 : by * (first - second));
  };
  const words = new Intl.Collator(locale, { sensitivity: "base", numeric: true });
  const marked = (has: (message: InboxMessage) => unknown) => (a: InboxMessage, b: InboxMessage) => Number(!!has(b)) - Number(!!has(a)) || newest(a, b);
  const newest = dated(-1);
  const order: Record<InboxSort, (a: InboxMessage, b: InboxMessage) => number> = {
    newest,
    oldest: dated(1),
    sender: (a, b) => words.compare(a.from, b.from) || newest(a, b),
    subject: (a, b) => words.compare(a.subject.replace(ANSWER, ""), b.subject.replace(ANSWER, "")) || newest(a, b),
    unread: marked(message => message.unread),
    starred: marked(message => message.starred),
    files: marked(message => message.files),
  };
  return [...messages].sort(order[sort]);
}

/** Which stretch of time a message belongs to. Older ones go by month. */
export function mailAge(value: string, now: Date): "later" | "today" | "yesterday" | "thisWeek" | "lastWeek" | Date {
  const day = at(value), midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()), week = weekStart(midnight);
  if (day >= addDays(midnight, 1)) return "later";
  if (day >= midnight) return "today";
  if (day >= addDays(midnight, -1)) return "yesterday";
  if (day >= week) return "thisWeek";
  if (day >= addDays(week, -7)) return "lastWeek";
  return day;
}
