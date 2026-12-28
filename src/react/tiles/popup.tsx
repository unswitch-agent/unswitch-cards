import { type ReactNode, useEffect, useLayoutEffect, useRef } from "react";

/** A small window beside what was pressed. It lies above everything, so nothing around it can cut it off, and the focus goes back when it closes. */
export function Popup({ label, by, onClose, children }: { label: string; by: HTMLElement; onClose: () => void; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useLayoutEffect(() => {
    const box = root.current;
    if (!box) return;
    box.showPopover?.();
    const from = by.getBoundingClientRect(), { offsetWidth: width, offsetHeight: height } = box, gap = 8;
    box.style.left = `${Math.max(gap, Math.min(from.left, window.innerWidth - width - gap))}px`;
    box.style.top = `${from.bottom + gap + height <= window.innerHeight ? from.bottom + 4 : Math.max(gap, from.top - height - 4)}px`;
    box.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
    return () => { if (box.contains(document.activeElement) || document.activeElement === document.body) by.focus({ preventScroll: true }); };
  }, [by]);
  useEffect(() => {
    const press = (event: Event) => { if (event.target instanceof Node && !root.current?.contains(event.target) && !by.contains(event.target)) close.current(); };
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") { event.stopPropagation(); close.current(); } };
    window.addEventListener("pointerdown", press, true);
    window.addEventListener("keydown", key, true);
    return () => { window.removeEventListener("pointerdown", press, true); window.removeEventListener("keydown", key, true); };
  }, [by]);
  return <div ref={root} className="uc-picker" role="dialog" aria-label={label} popover="manual">{children}</div>;
}
