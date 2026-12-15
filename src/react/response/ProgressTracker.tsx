import { useState } from "react";
import type { ProgressTrackerProps } from "../../core/schemas.js";
import { useCardHost } from "../host/context.js";
import { CheckIcon } from "../host/icons.js";

export interface ProgressTrackerComponentProps extends ProgressTrackerProps {
  frameless?: boolean;
  className?: string;
}

export function ProgressTracker({
  cardId,
  title,
  subtitle,
  interactive = true,
  items: initialItems,
  frameless = false,
  className,
}: ProgressTrackerComponentProps) {
  const { strings, onIntent } = useCardHost();
  const [items, setItems] = useState(initialItems);

  const doneCount = items.filter((i) => i.done).length;
  const allDone = doneCount === items.length;
  const pct = Math.round((doneCount / Math.max(1, items.length)) * 100);

  const toggleItem = (id: string) => {
    if (!interactive) return;
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, done: !it.done } : it)));
  };

  const advanceNext = () => {
    if (!interactive) return;
    if (allDone) {
      setItems(initialItems);
      return;
    }
    const next = items.find((i) => !i.done);
    if (!next) return;
    setItems((prev) => prev.map((it) => (it.id === next.id ? { ...it, done: true } : it)));
    onIntent?.({
      kind: "reply",
      cardId,
      text: `Marked "${next.title}" complete.`,
      values: { itemId: next.id, done: true },
    });
  };

  const rootClass = [frameless ? "uc-card-flat" : "uc-card", "uc-stack-md uc-focus-in", className]
    .filter(Boolean)
    .join(" ");

  return (
    <section className={rootClass} aria-label={title}>
      <div className="uc-row-between">
        <div style={{ minWidth: 0 }}>
          <h3 className="uc-title">{title}</h3>
          <p className="uc-subtitle uc-tabular">
            {subtitle ? `${subtitle} · ` : ""}
            {doneCount} / {items.length} {strings.completeCount} · {pct}%
          </p>
        </div>
        {interactive && (
          <button type="button" className="uc-btn uc-btn-secondary uc-btn-sm uc-print-hide" onClick={advanceNext}>
            {allDone ? strings.reset : strings.completeNext}
          </button>
        )}
      </div>

      {/* Precision segmented line rail (squares & lines — zero rounded dots) */}
      <div
        className="uc-step-rail"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={title}
      >
        {items.map((item) => (
          <span
            key={item.id}
            className="uc-step-seg"
            data-done={item.done ? "true" : "false"}
            data-complete={allDone ? "true" : "false"}
          />
        ))}
      </div>

      <ul className="uc-divide-y" style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              disabled={!interactive}
              onClick={() => toggleItem(item.id)}
              style={{
                width: "100%",
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: "10px 0",
                border: "none",
                background: "transparent",
                textAlign: "left",
                cursor: interactive ? "pointer" : "default",
                opacity: item.done ? 0.62 : 1,
                transition: "opacity 220ms var(--uc-ease)",
                fontFamily: "inherit",
              }}
            >
              <span
                className="uc-sq-box"
                data-checked={item.done ? "true" : "false"}
                data-tone="ok"
                aria-hidden="true"
              >
                {item.done && <CheckIcon size={11} animated />}
              </span>
              <span
                className="uc-xs"
                style={{
                  flex: 1,
                  minWidth: 0,
                  fontWeight: 500,
                  color: "var(--uc-ink)",
                  textDecoration: item.done ? "line-through" : "none",
                }}
              >
                {item.title}
              </span>
              {item.meta && (
                <span className="uc-xs uc-faint uc-voice-hide uc-nowrap" style={{ flexShrink: 0 }}>
                  {item.meta}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
