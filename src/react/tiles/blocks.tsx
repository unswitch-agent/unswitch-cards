import { createContext, type CSSProperties, type ReactNode, useContext } from "react";
import type { TaskItem, TileFileKind } from "../../tiles/types.js";
import { FileSketch, Icon, widthOf } from "./marks.js";

/** True on the back of a tile. It isn't read aloud, so the keyboard can't reach what is on it either. */
export const OnBack = createContext(false);

/** Opens one thing on a tile. It lies above the link that opens the whole tile, and the host decides where a press goes. */
function Open({ href, name }: { href?: string; name: string }) {
  const back = useContext(OnBack);
  return href ? <a className="uc-row-link" href={href} aria-label={name} tabIndex={back ? -1 : undefined} draggable={false} /> : null;
}

/** The largest words on a tile. They get smaller until they fit, and only then take a second line. */
export function Big({ text, className, room, children }: { text: string; className?: string; room?: number; children?: ReactNode }) {
  return <p className={className ? `uc-big ${className}` : "uc-big"} style={{ "--uc-len": Math.max(1, room ?? widthOf(text)).toFixed(2) } as CSSProperties}>{children ?? text}</p>;
}

/** One number or word and what it is. */
export function Figure({ text, label, children }: { text: string; label?: ReactNode; children?: ReactNode }) {
  return <div className="uc-figure"><Big text={text} />{label && <p className="uc-line">{label}</p>}{children}</div>;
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

export interface TileRow {
  id: string;
  /** A mark before the words, such as an icon. It is never read aloud. */
  lead?: ReactNode;
  title: string;
  detail?: string;
  value?: string;
  /** From 0 to 1, drawn as a bar. */
  done?: number;
  /** Read aloud where only a mark or a bar shows it. */
  said?: string;
  strong?: boolean;
  struck?: boolean;
  /** Needs attention, such as something overdue. */
  late?: boolean;
  /** Opens this row instead of the page of the whole tile. */
  href?: string;
}

/** Rows that fit are whole, and the others are left out. */
export function Rows({ rows }: { rows: readonly TileRow[] }) {
  return (
    <ul className="uc-rows">
      {rows.map(({ id, lead, title, detail, value, done, said, strong, struck, late, href }) => (
        <li key={id} data-strong={strong || undefined} data-struck={struck || undefined} data-late={late || undefined}>
          {lead}
          <span className="uc-row-text"><bdi>{title}</bdi>{said && <span className="uc-hidden">, {said}</span>}{detail && <span><bdi>{detail}</bdi></span>}{done !== undefined && <Bar done={done} />}</span>
          {value && <span className="uc-row-value"><bdi>{value}</bdi></span>}
          <Open href={href} name={title} />
        </li>
      ))}
    </ul>
  );
}

/** What a tile says when there is nothing to list: a quiet drawing, a few words and what to do about it. */
export function Quiet({ icon, title, text }: { icon?: ReactNode; title: string; text?: string }) {
  return <div className="uc-quiet">{icon && <span aria-hidden>{icon}</span>}<div><p className="uc-lead">{title}</p>{text && <p className="uc-text">{text}</p>}</div></div>;
}

export interface TileCover { id: string; kind: TileFileKind; title: string; line?: string; href?: string }
/** Files side by side, each as a sketch with its name below. */
export function Covers({ covers, columns = covers.length }: { covers: readonly TileCover[]; columns?: number }) {
  return (
    <ul className="uc-covers" style={{ "--uc-columns": Math.max(1, columns), "--uc-lines": Math.ceil(covers.length / Math.max(1, columns)) } as CSSProperties}>
      {covers.map(({ id, kind, title, line, href }) => <li key={id}><FileSketch kind={kind} /><p><bdi>{title}</bdi>{line && <span>{line}</span>}</p><Open href={href} name={title} /></li>)}
    </ul>
  );
}

/** Small pictures in rows, such as the apps that are connected. What doesn't fit is left out. */
export function Icons({ icons }: { icons: readonly { id: string; icon: ReactNode }[] }) {
  return <ul className="uc-icons" aria-hidden>{icons.map(({ id, icon }) => <li key={id}>{icon}</li>)}</ul>;
}

/** One thing with room to read it: a large title, and what there is to say about it. */
export function Spot({ title, line, text, large, href }: { title: string; line?: string; text?: string; large?: boolean; href?: string }) {
  return <div className="uc-spot"><p className={large ? "uc-lead uc-headline" : "uc-lead"}><bdi>{title}</bdi></p>{line && <p className="uc-line">{line}</p>}{text && <p className="uc-text">{text}</p>}<Open href={href} name={title} /></div>;
}

/** A few names under a count. One that has no room for its whole line is left out. */
export const Names = ({ names }: { names: readonly string[] }) => <ul className="uc-names">{[...new Set(names)].slice(0, 4).map(name => <li key={name}><bdi>{name}</bdi></li>)}</ul>;
