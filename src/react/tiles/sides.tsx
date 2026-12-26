import { type ReactNode, useEffect, useRef, useState } from "react";
import type { TileSize } from "../../tiles/types.js";
import { Name, OnBack } from "./blocks.js";
import { still, TURN, turnOver } from "./motion.js";

/** One side of a tile. The first one is its front: it is the side that rests, and the only one read aloud. */
export interface TileSide {
  id: string;
  body: ReactNode;
  /** Beside the name, in place of what the front has there. */
  note?: string;
}

/** A front, and at most one back with more about the same thing. With a second one, nobody could know what a tile will show next. */
export type TileFaces = readonly [front: TileSide, back?: TileSide | undefined];

export interface TileSidesProps {
  size: TileSize;
  /** What kind of tile it is, for its styles. */
  type: string;
  name?: ReactNode;
  /** Beside the name on every side, so a tile that has turned over is still known. The front of a small tile has it above the name. */
  icon?: ReactNode;
  /** What the app says beside the name, such as an update that failed. */
  source?: string;
  /** How many there are, when the tile may not have room for all of them. */
  count?: string;
  sides: TileFaces;
  /** Something new, and the side it is on. When the ID changes, the tile turns to it without waiting for its turn. */
  news?: { id: string; side: string };
}

/**
 * A tile with a front and, when there is more to say, a back. It turns over as a whole, shows its back for a moment, and
 * turns to the front again. `useLiveTiles` on the wall says when. Without it, or for someone who asked for less motion, the front stays.
 */
export function TileSides({ size, type, name, icon, source, count, sides: [front, behind], news }: TileSidesProps) {
  const root = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState<{ id: string; turned: boolean }>();
  const sides = behind ? [front, behind] : [front];
  // A side can go away while it is in view, such as a message that was read. Then the front is there again.
  const now = Math.max(0, sides.findIndex(({ id }) => id === shown?.id));
  const latest = useRef({ sides, now });
  latest.current = { sides, now };

  useEffect(() => {
    const box = root.current;
    if (!box) return;
    let stop: (() => void) | undefined;
    const turn = (event: Event) => {
      const { sides, now } = latest.current;
      const asked = event instanceof CustomEvent && typeof event.detail === "string" ? sides.find(({ id }) => id === event.detail) : undefined;
      const next = asked ?? sides[now ? 0 : 1];
      if (!next || next.id === sides[now]?.id) return;
      stop?.();
      stop = turnOver(box, () => setShown({ id: next.id, turned: true }));
    };
    box.addEventListener(TURN, turn);
    return () => { box.removeEventListener(TURN, turn); stop?.(); };
  }, []);

  const known = useRef(news?.id);
  useEffect(() => {
    const before = known.current;
    known.current = news?.id;
    if (!news || !before || before === news.id || still()) return;
    root.current?.dispatchEvent(new CustomEvent(TURN, { detail: news.side }));
  }, [news?.id, news?.side]);

  const small = size === "small";
  return (
    // Whoever reaches something on the front with the keyboard has to see it.
    <div ref={root} className="uc-sides" data-sides={sides.length} data-side={now} onFocus={() => { if (now) setShown(undefined); }}>
      {sides.map(({ id, body, note: own }, index) => {
        const note = small ? undefined : own ?? source ?? count, on = index === now;
        return (
          <div key={id} className="uc-face" data-type={type} data-size={small ? undefined : size} data-back={index > 0 || undefined} data-now={on || undefined} data-turned={on && shown?.turned || undefined} aria-hidden={index > 0 || undefined}>
            <OnBack value={index > 0}>{small ? body : <div className="uc-body">{body}</div>}</OnBack>
            {name && <Name icon={!(small && index === 0) && icon} name={name} note={note} counts={own !== undefined || source === undefined} />}
          </div>
        );
      })}
    </div>
  );
}
