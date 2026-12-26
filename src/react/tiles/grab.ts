import type { PointerEvent } from "react";

/** A finger rests this long before it takes something, so that moving it earlier still scrolls the page. */
const HOLD = 400, SLACK = 5;

export interface Grip {
  /** It is held from now on. */
  begin: (x: number, y: number) => void;
  move: (x: number, y: number) => void;
  /** Let go where it is. */
  drop: () => void;
  /** Put back: with Escape, or because it was never more than a click or a scroll. */
  leave: () => void;
}

/** Takes hold of what is under the pointer: with a mouse as soon as it moves, with a finger after it has rested. Aborting lets go. */
export function grab(pointer: PointerEvent, { begin, move, drop, leave }: Grip): { stop: AbortController; readonly on: boolean; touch: boolean } {
  const stop = new AbortController(), { signal } = stop, touch = pointer.pointerType === "touch";
  let { clientX: x, clientY: y } = pointer, on = false;
  const from = { x, y };
  const start = () => { on = true; begin(x, y); };
  const end = () => { stop.abort(); leave(); };
  const wait = touch ? setTimeout(start, HOLD) : undefined;
  signal.addEventListener("abort", () => clearTimeout(wait));
  window.addEventListener("pointermove", event => {
    ({ clientX: x, clientY: y } = event);
    if (on) return move(x, y);
    if (Math.hypot(x - from.x, y - from.y) <= SLACK) return;
    if (touch) return end();
    start();
  }, { signal });
  window.addEventListener("pointerup", () => {
    if (!on) return end();
    // Letting go is not a click on what happens to be there.
    const quiet = (click: Event) => { click.stopPropagation(); click.preventDefault(); };
    window.addEventListener("click", quiet, { capture: true, once: true });
    setTimeout(() => window.removeEventListener("click", quiet, { capture: true }));
    stop.abort();
    drop();
  }, { signal });
  window.addEventListener("pointercancel", end, { signal });
  window.addEventListener("keydown", key => { if (key.key === "Escape" && on) { key.stopPropagation(); end(); } }, { signal, capture: true });
  return { stop, touch, get on() { return on; } };
}
