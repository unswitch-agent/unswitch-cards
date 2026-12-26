import { type KeyboardEvent, type MouseEvent, type PointerEvent, type RefObject, useEffect, useRef, useState } from "react";
import { grab } from "./grab.js";
import { still } from "./motion.js";

const EDGE = 56, FASTEST = 14;
/** Near the edge of anything that scrolls, it scrolls on, faster the closer the pointer is. */
function scrollBy(from: Element | null, x: number, y: number): void {
  const push = (value: number, low: number, high: number) => value < low + EDGE ? -Math.min(1, (low + EDGE - value) / EDGE) : value > high - EDGE ? Math.min(1, (value - high + EDGE) / EDGE) : 0;
  for (let node = from; node instanceof HTMLElement; node = node.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(node), box = node.getBoundingClientRect();
    const right = Math.min(box.right, window.innerWidth), bottom = Math.min(box.bottom, window.innerHeight);
    if (/auto|scroll/.test(overflowX) && node.scrollWidth > node.clientWidth) node.scrollLeft += push(x, Math.max(0, box.left), right) * FASTEST;
    if (/auto|scroll/.test(overflowY) && node.scrollHeight > node.clientHeight) node.scrollTop += push(y, Math.max(0, box.top), bottom) * FASTEST;
  }
}

/** A copy that follows the pointer above everything else. It takes the place of the card in hand and is never read aloud. */
function lift(card: HTMLElement, x: number, y: number) {
  const box = card.getBoundingClientRect(), copy = document.createElement("div");
  copy.className = "uc-view uc-carried";
  copy.ariaHidden = "true";
  copy.inert = true;
  copy.popover = "manual";
  copy.style.width = `${box.width}px`;
  copy.append(card.cloneNode(true));
  (card.closest("[data-theme]") ?? document.body).append(copy);
  copy.showPopover?.();
  let last = x, lean = 0;
  const to = (nx: number, ny: number) => {
    // It swings a little behind the hand, as something with weight would.
    lean = still() ? 0 : lean * 0.8 + Math.max(-4, Math.min(4, (nx - last) * 0.3)) * 0.2;
    last = nx;
    copy.style.transform = `translate(${(nx - x + box.left).toFixed(1)}px, ${(ny - y + box.top).toFixed(1)}px) rotate(${lean.toFixed(2)}deg)`;
  };
  to(x, y);
  return { to, place: () => copy.getBoundingClientRect(), remove: () => copy.remove() };
}

/**
 * Carrying a card from one lane to another: with the mouse, with a finger after resting on it, or with Alt and the arrow
 * keys. `takes` says whether a lane accepts it, and `onDrop` is told only about a lane that does.
 */
export function useCarrying(root: RefObject<HTMLElement | null>, { takes, onDrop }: { takes: (id: string, lane: string) => boolean; onDrop: (id: string, lane: string, from: DOMRect | undefined) => void }) {
  const [carried, setCarried] = useState<{ id: string; over?: string }>();
  const held = useRef<ReturnType<typeof grab>>(undefined);
  const latest = useRef({ takes, onDrop });
  latest.current = { takes, onDrop };
  useEffect(() => {
    const node = root.current, hold = (event: TouchEvent) => { if (held.current?.on) event.preventDefault(); };
    node?.addEventListener("touchmove", hold, { passive: false });
    return () => { node?.removeEventListener("touchmove", hold); held.current?.stop.abort(); };
  }, [root]);

  const laneAt = (x: number, y: number) => {
    const lane = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-lane]") ?? undefined;
    return lane && root.current?.contains(lane) ? lane : undefined;
  };
  const take = (pointer: PointerEvent<HTMLElement>, id: string) => {
    if (pointer.button !== 0 || held.current?.on || pointer.target instanceof Element && pointer.target.closest("select, input")) return;
    const card = pointer.currentTarget;
    held.current?.stop.abort();
    let copy: ReturnType<typeof lift> | undefined, over: string | undefined, frame = 0, at = { x: 0, y: 0 };
    const look = () => {
      const lane = laneAt(at.x, at.y), key = lane?.dataset["lane"], next = key && latest.current.takes(id, key) ? key : undefined;
      if (next !== over) setCarried({ id, over: over = next });
      return lane;
    };
    const follow = () => { scrollBy(look()?.firstElementChild?.parentElement ?? root.current, at.x, at.y); frame = requestAnimationFrame(follow); };
    const end = () => { cancelAnimationFrame(frame); copy?.remove(); held.current = undefined; setCarried(undefined); };
    held.current = grab(pointer, {
      begin: (x, y) => { at = { x, y }; copy = lift(card, x, y); setCarried({ id }); follow(); },
      move: (x, y) => { at = { x, y }; copy?.to(x, y); look(); },
      drop: () => { const from = copy?.place(); end(); if (over !== undefined) latest.current.onDrop(id, over, from); },
      leave: end,
    });
    held.current.stop.signal.addEventListener("abort", () => { cancelAnimationFrame(frame); copy?.remove(); });
  };
  const keys = (key: KeyboardEvent, id: string, lane: string) => {
    const by = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[key.key];
    if (!key.altKey || !by) return;
    const lanes = [...root.current?.querySelectorAll<HTMLElement>("[data-lane]") ?? []].map(node => node.dataset["lane"] ?? "");
    for (let index = lanes.indexOf(lane) + by; index >= 0 && index < lanes.length; index += by) {
      const next = lanes[index];
      if (next === undefined || !takes(id, next)) continue;
      key.preventDefault();
      return onDrop(id, next, undefined);
    }
  };
  return {
    carried,
    grip: (id: string, lane: string) => ({
      "data-movable": "",
      onPointerDown: (pointer: PointerEvent<HTMLElement>) => take(pointer, id),
      onKeyDown: (key: KeyboardEvent) => keys(key, id, lane),
      // A long press would open the browser's own menu.
      onContextMenu: (menu: MouseEvent) => { if (held.current?.touch) menu.preventDefault(); },
    }),
  };
}
