import { createContext, type CSSProperties, Fragment, type ReactNode, useContext } from "react";
import type { TaskItem, TextRun, TileFileKind, TileSize } from "../../tiles/types.js";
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

/** The words of a title, with the look they were written in. Without runs that match, they are plain. */
export function Words({ text, runs }: { text: string; runs?: readonly TextRun[] }): ReactNode {
  if (!runs || runs.map(run => run.text).join("") !== text) return text;
  return runs.map(({ text: words, bold, italic, underline, strike, code, mark, color }, index) => {
    let drawn: ReactNode = words;
    if (code) drawn = <code>{drawn}</code>;
    if (strike) drawn = <s>{drawn}</s>;
    if (underline) drawn = <u>{drawn}</u>;
    if (italic) drawn = <em>{drawn}</em>;
    if (bold) drawn = <strong>{drawn}</strong>;
    if (color) drawn = <span className="uc-dyed" style={{ "--uc-dye": color } as CSSProperties}>{drawn}</span>;
    if (mark) drawn = <mark>{drawn}</mark>;
    return <Fragment key={index}>{drawn}</Fragment>;
  });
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

export interface TileBox { id: string; /** A mark in its corner. It is never read aloud. */ lead?: ReactNode; title: string; line?: string; href?: string }
/** Things side by side, each in a box of its own, such as projects. For a wide or a large tile. */
export function Boxes({ boxes, columns = boxes.length, lines = 1 }: { boxes: readonly TileBox[]; columns?: number; /** The fewest rows there is room for, so that one box never fills a large tile. */ lines?: number }) {
  return (
    <ul className="uc-boxes" style={{ "--uc-columns": Math.max(1, columns), "--uc-lines": Math.max(lines, Math.ceil(boxes.length / Math.max(1, columns))) } as CSSProperties}>
      {boxes.map(({ id, lead, title, line, href }) => <li key={id}>{lead}<p><bdi>{title}</bdi>{line && <span>{line}</span>}</p><Open href={href} name={title} /></li>)}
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

/** What a tile is, on the line at its foot: its icon, its name, and what there is to say beside it. */
export function Name({ icon, name, note, counts }: { icon?: ReactNode; name: ReactNode; note?: string; counts?: boolean }) {
  return <p className="uc-name"><span className="uc-called">{icon && <i aria-hidden>{icon}</i>}<span>{name}</span></span>{note && <span data-count={counts || undefined}>{note}</span>}</p>;
}

export interface CountedProps {
  size: Exclude<TileSize, "small">;
  /** How many need the person. Zero leaves the label alone, so it says that there is nothing to do. */
  count: number;
  label: string;
  /** The first of them by name, for a medium tile. */
  names?: readonly string[];
  /** The same ones as rows, for a tile with more room. */
  rows?: readonly TileRow[];
  /** A drawing of them in place of the names or the rows, such as a week. */
  picture?: ReactNode;
}
/** What every tile with a number looks like, so the number and what it counts are always in the same place: what to do first, then the first of it. */
export function Counted({ size, count, label, names = [], rows = [], picture }: CountedProps) {
  const lead = <p className="uc-lead">{label}</p>, figure = count ? <Figure text={String(count)}>{lead}</Figure> : <div className="uc-figure">{lead}</div>;
  const rest = picture ?? (size === "medium" ? <Names names={names} /> : <Rows rows={rows} />);
  return size === "wide" ? <div className="uc-split" data-lean="">{figure}{rest}</div> : <>{figure}{rest}</>;
}

/** A few names under a count. One that has no room for its whole line is left out. */
export const Names = ({ names }: { names: readonly string[] }) => <ul className="uc-names">{[...new Set(names)].slice(0, 4).map(name => <li key={name}><bdi>{name}</bdi></li>)}</ul>;
