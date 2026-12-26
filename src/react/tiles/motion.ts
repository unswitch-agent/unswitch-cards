import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";

const EASE = "cubic-bezier(.16,.84,.24,1)";
/** Asks one tile to turn. With a detail, to the side of that name. */
export const TURN = "uc-turn";
export const still = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Things marked `data-flip` slide from where they were to where they are when `layout` changes. Call what it returns to say that something is at another place now, such as under the pointer. */
export function useFlip(root: RefObject<HTMLElement | null>, layout: string): (key: string, place: DOMRect) => void {
  const seen = useRef<{ layout: string; places: Map<string, DOMRect> }>(null);
  useLayoutEffect(() => {
    const box = root.current;
    if (!box) return;
    const from = box.getBoundingClientRect();
    const places = new Map<string, DOMRect>();
    const moved = seen.current && seen.current.layout !== layout && !still() ? seen.current.places : undefined;
    for (const item of box.querySelectorAll<HTMLElement>("[data-flip]")) {
      const key = item.dataset.flip ?? "";
      const { left, top, width, height } = item.getBoundingClientRect();
      const now = new DOMRect(left - from.left, top - from.top, width, height);
      places.set(key, now);
      if (!moved || !item.animate) continue;
      const was = moved.get(key);
      if (!was) item.animate([{ transform: "scale(.7)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 420, easing: EASE });
      else if (Math.abs(was.x - now.x) + Math.abs(was.y - now.y) + Math.abs(was.width - now.width) > 1) {
        const start = `translate(${was.x - now.x}px, ${was.y - now.y}px) scale(${was.width / (now.width || 1)}, ${was.height / (now.height || 1)})`;
        item.animate([{ transform: start, transformOrigin: "0 0" }, { transform: "none", transformOrigin: "0 0" }], { duration: 520, easing: EASE });
      }
    }
    seen.current = { layout, places };
  });
  return (key, { left, top, width, height }) => {
    const from = root.current?.getBoundingClientRect();
    if (from) seen.current?.places.set(key, new DOMRect(left - from.left, top - from.top, width, height));
  };
}

const FLAT = "perspective(56rem) rotateX(0deg)";
/** How long a turn takes, and the part of it after which the other side is there. */
const TURN_MS = 900, HALF = 0.36;
/** Turns the tile over its own middle. The sides change while it is seen from the edge, so one flat surface is enough. */
export function turnOver(inside: HTMLElement, change: () => void): () => void {
  const tile = inside.closest<HTMLElement>(".uc-tile");
  if (!tile?.animate || still()) { change(); return () => undefined; }
  const turning = tile.animate([
    { transform: FLAT, filter: "brightness(1)", easing: "cubic-bezier(.5,.05,.85,.5)" },
    { offset: HALF, transform: "perspective(56rem) rotateX(-90deg)", filter: "brightness(.72)", easing: "step-end" },
    { offset: HALF + 0.0001, transform: "perspective(56rem) rotateX(90deg)", filter: "brightness(1.18)", easing: EASE },
    { transform: FLAT, filter: "brightness(1)" },
  ], { duration: TURN_MS });
  const half = setTimeout(change, TURN_MS * HALF);
  return () => { clearTimeout(half); turning.cancel(); };
}

/** The front rests, a back is shown long enough to read, and never do two tiles begin at once. Of so many tiles in view, one may show its back, so a wall stays what the person knows. */
const FRONT_MS = 9_000, BACK_MS = 6_500, APART_MS = 1_300, ONE_OF = 5;

/** Tiles lean toward the pointer, and those with a back turn to it now and then. Both stop when a person asks for less motion. */
export function useLiveTiles(root: RefObject<HTMLElement | null>, { lean: leans = true, turn: turns = true }: { lean?: boolean; turn?: boolean } = {}): void {
  useEffect(() => {
    const wall = root.current;
    if (!wall || !leans) return;
    let hot: HTMLElement | null = null;
    const cool = () => {
      for (const name of ["--uc-rx", "--uc-ry", "--uc-sheen", "--uc-press"]) hot?.style.removeProperty(name);
      hot = null;
    };
    const lean = (event: PointerEvent, degrees: number) => {
      const tile = event.target instanceof Element ? event.target.closest<HTMLElement>(".uc-tile") : null;
      if (tile !== hot) cool();
      if (!tile || still()) return;
      hot = tile;
      const box = tile.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width - 0.5;
      const y = (event.clientY - box.top) / box.height - 0.5;
      tile.style.setProperty("--uc-ry", `${(x * degrees).toFixed(2)}deg`);
      tile.style.setProperty("--uc-rx", `${(-y * degrees).toFixed(2)}deg`);
      tile.style.setProperty("--uc-mx", `${((x + 0.5) * 100).toFixed(1)}%`);
      tile.style.setProperty("--uc-my", `${((y + 0.5) * 100).toFixed(1)}%`);
      tile.style.setProperty("--uc-sheen", "1");
      if (degrees > 8) tile.style.setProperty("--uc-press", "0.975");
    };
    const move = (event: PointerEvent) => { if (event.pointerType === "mouse") lean(event, event.buttons ? 13 : 6); };
    const press = (event: PointerEvent) => lean(event, 13);
    wall.addEventListener("pointermove", move);
    wall.addEventListener("pointerdown", press);
    wall.addEventListener("pointerleave", cool);
    window.addEventListener("pointerup", cool);
    window.addEventListener("pointercancel", cool);
    return () => {
      cool();
      wall.removeEventListener("pointermove", move);
      wall.removeEventListener("pointerdown", press);
      wall.removeEventListener("pointerleave", cool);
      window.removeEventListener("pointerup", cool);
      window.removeEventListener("pointercancel", cool);
    };
  }, [root, leans]);

  useEffect(() => {
    const wall = root.current;
    if (!wall || !turns) return;
    /** Since when each tile has shown the side it shows, counting only the time someone could see it. */
    const seen = new WeakMap<Element, { side: string | undefined; time: number }>();
    let first = true, rest = 0;
    const timer = setInterval(() => {
      if (still() || document.hidden || wall.closest("[inert]")) return;
      rest = Math.max(0, rest - 250);
      const next: Partial<Record<"front" | "back", { tile: HTMLElement; over: number }>> = {};
      let inView = 0, onBack = 0;
      const tiles = wall.querySelectorAll<HTMLElement>(".uc-sides:not([data-sides='1'], [data-sides='0'])");
      for (const [index, tile] of tiles.entries()) {
        const { side } = tile.dataset, back = side !== "0";
        let known = seen.get(tile);
        // They start out of step, so the wall never turns in unison.
        if (!known || known.side !== side) seen.set(tile, known = { side, time: first ? FRONT_MS * 0.5 - (index % 7) * 1_100 : back ? 0 : -((index * 37) % 11) * 400 });
        // What someone is pointing at or has reached with the keyboard stays, and what is out of sight waits.
        const box = tile.getBoundingClientRect();
        if (box.bottom < 0 || box.top > window.innerHeight) continue;
        inView++;
        if (back) onBack++;
        if (tile.closest(".uc-tile")?.matches(":hover, :focus-within")) continue;
        known.time += 250;
        const over = known.time - (back ? BACK_MS : FRONT_MS), longest = next[back ? "back" : "front"];
        if (over >= 0 && (!longest || over > longest.over)) next[back ? "back" : "front"] = { tile, over };
      }
      first = false;
      // One that has shown its back goes on first. The tile that rested longest is next, once there is room for it.
      const turn = next.back ?? (onBack < Math.max(1, Math.round(inView / ONE_OF)) ? next.front : undefined);
      if (!turn || rest) return;
      rest = APART_MS;
      turn.tile.dispatchEvent(new CustomEvent(TURN));
    }, 250);
    return () => clearInterval(timer);
  }, [root, turns]);
}
