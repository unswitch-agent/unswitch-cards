import { useEffect, useState } from "react";
import { useCardHost } from "../host/context.js";

export interface ThinkingPillProps {
  /** Current thinking phase text; changing this smoothly cross-fades with blur. */
  label: string;
  /** Optional start timestamp (ms) or boolean to display a live elapsed seconds counter. */
  showElapsed?: boolean;
  /** Optional fixed elapsed label (overrides live timer, useful for deterministic rendering/tests). */
  elapsedLabel?: string;
  className?: string;
}

export function ThinkingPill({
  label,
  showElapsed = true,
  elapsedLabel,
  className,
}: ThinkingPillProps) {
  const { surface, reducedMotion } = useCardHost();
  const [elapsedSec, setElapsedSec] = useState(0);
  const frozen = reducedMotion || surface === "print" || Boolean(elapsedLabel) || !showElapsed;

  useEffect(() => {
    if (frozen) return;
    const start = Date.now();
    const timer = window.setInterval(() => {
      setElapsedSec((Date.now() - start) / 1000);
    }, 200);
    return () => window.clearInterval(timer);
  }, [frozen]);

  const timeText = elapsedLabel ?? (showElapsed && elapsedSec >= 0.4 ? `${elapsedSec.toFixed(1)}s` : null);

  return (
    <div
      className={className ? `uc-thinking-pill ${className}` : "uc-thinking-pill"}
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <span className="uc-thinking-orb" aria-hidden="true">
        <span className="uc-thinking-ring" />
        <span className="uc-thinking-dot" />
      </span>
      <span key={label} className="uc-shimmer-text uc-soft-rise uc-truncate">
        {label}
      </span>
      {timeText && (
        <span className="uc-xs uc-mono uc-tabular uc-faint uc-nowrap" style={{ flexShrink: 0 }}>
          {timeText}
        </span>
      )}
    </div>
  );
}
