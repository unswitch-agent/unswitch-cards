import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";

const EASE = "cubic-bezier(.16,.84,.24,1)";
const still = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Things marked `data-flip` slide from where they were to where they are when `layout` changes. */
export function useFlip(root: RefObject<HTMLElement | null>, layout: string): void {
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
}

/** Tiles lean toward the pointer, and those with several faces take turns. Both stop when a person asks for less motion. */
export function useLiveTiles(root: RefObject<HTMLElement | null>, on = true): void {
  useEffect(() => {
    const wall = root.current;
    if (!wall || !on) return;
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
    let turn = 0;
    const timer = setInterval(() => {
      if (still() || document.hidden || wall.closest("[inert]")) return;
      const peeks = wall.querySelectorAll<HTMLElement>(".uc-peek");
      const peek = peeks[turn++ % (peeks.length || 1)];
      // Never change what someone is pointing at or has reached with the keyboard.
      if (!peek || peek.closest(".uc-tile")?.matches(":hover, :focus-within")) return;
      const faces = [...peek.children];
      const now = faces.findIndex(face => face.hasAttribute("data-now"));
      faces.forEach((face, index) => {
        face.toggleAttribute("data-now", index === (now + 1) % faces.length);
        face.toggleAttribute("data-gone", index === now);
      });
    }, 3_400);
    return () => {
      clearInterval(timer);
      cool();
      wall.removeEventListener("pointermove", move);
      wall.removeEventListener("pointerdown", press);
      wall.removeEventListener("pointerleave", cool);
      window.removeEventListener("pointerup", cool);
      window.removeEventListener("pointercancel", cool);
    };
  }, [root, on]);
}
