import { type PointerEvent, useRef } from "react";

/**
 * Whether the last press was a finger or a pen. A mouse picks a row with one click and opens it with two. A finger can't
 * be expected to find that out, so one tap opens it.
 */
export function useFinger() {
  const finger = useRef(false);
  return {
    finger,
    onPointerDownCapture: (event: PointerEvent) => { finger.current = event.pointerType === "touch" || event.pointerType === "pen"; },
    onKeyDownCapture: () => { finger.current = false; },
  };
}
