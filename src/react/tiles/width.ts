import { type RefObject, useLayoutEffect, useState } from "react";

/** True while the element is narrower than so many rem. For what the page shows, not for how it looks: that is for the styles. */
export function useNarrow(root: RefObject<HTMLElement | null>, rem: number): boolean {
  const [narrow, setNarrow] = useState(false);
  useLayoutEffect(() => {
    const node = root.current;
    if (!node) return;
    const measure = () => {
      const { clientWidth: width, ownerDocument: page } = node;
      const size = page.defaultView?.getComputedStyle(page.documentElement).fontSize;
      if (width) setNarrow(width < rem * (Number.parseFloat(size ?? "") || 16));
    };
    measure();
    if (typeof ResizeObserver !== "function") return;
    const watch = new ResizeObserver(measure);
    watch.observe(node);
    return () => watch.disconnect();
  }, [root, rem]);
  return narrow;
}
