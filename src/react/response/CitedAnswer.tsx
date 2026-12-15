import { useState } from "react";
import type { CitedAnswerProps } from "../../core/schemas.js";
import { useCardHost } from "../host/context.js";

export interface CitedAnswerComponentProps extends CitedAnswerProps {
  frameless?: boolean;
  className?: string;
}

export function CitedAnswer({
  title,
  segments,
  sources,
  frameless = false,
  className,
}: CitedAnswerComponentProps) {
  const { onIntent } = useCardHost();
  const [activeId, setActiveId] = useState<number>(() => sources[0]?.id ?? 1);

  const rootClass = [frameless ? "uc-card-flat" : "uc-card", "uc-stack-lg uc-focus-in", className]
    .filter(Boolean)
    .join(" ");

  return (
    <section className={rootClass} aria-label={title ?? "Cited answer"}>
      {title && <h3 className="uc-title">{title}</h3>}

      <p className="uc-sm" style={{ margin: 0, lineHeight: 1.65 }}>
        {segments.map((seg, idx) => {
          const ids = seg.sourceIds ?? [];
          const isLit = ids.includes(activeId);
          return (
            <span key={idx}>
              <span className="uc-cite-seg" data-active={isLit ? "true" : "false"}>
                {seg.text}
              </span>
              {ids.map((id) => (
                <button
                  key={id}
                  type="button"
                  className="uc-cite-num"
                  data-active={activeId === id ? "true" : "false"}
                  aria-pressed={activeId === id}
                  aria-label={`Citation ${id}`}
                  onClick={() => setActiveId(id)}
                  onMouseEnter={() => setActiveId(id)}
                >
                  {id}
                </button>
              ))}
              {idx < segments.length - 1 ? " " : ""}
            </span>
          );
        })}
      </p>

      <div className="uc-divider-t uc-divide-y">
        {sources.map((src) => {
          const isOpen = activeId === src.id;
          return (
            <div
              key={src.id}
              className="uc-cite-row uc-xs"
              data-active={isOpen ? "true" : "false"}
              role="button"
              tabIndex={0}
              aria-expanded={isOpen}
              onClick={() => setActiveId(src.id)}
              onMouseEnter={() => setActiveId(src.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setActiveId(src.id);
                }
              }}
            >
              <div className="uc-row-between" style={{ flexWrap: "nowrap" }}>
                <div className="uc-row" style={{ gap: 8, minWidth: 0, flexWrap: "nowrap" }}>
                  <span className="uc-mono uc-tone-accent" style={{ fontWeight: 600, flexShrink: 0 }}>
                    {src.id}
                  </span>
                  <span className="uc-truncate" style={{ fontWeight: 500, color: "var(--uc-ink)" }}>
                    {src.title}
                  </span>
                </div>
                {src.meta && (
                  <span className="uc-faint uc-nowrap" style={{ flexShrink: 0 }}>
                    {src.meta}
                  </span>
                )}
              </div>

              <div className="uc-accordion" data-open={isOpen ? "true" : "false"}>
                <div>
                  <p className="uc-muted" style={{ margin: "8px 0 0", lineHeight: 1.55 }}>
                    “{src.quote}”
                  </p>
                  {src.url && onIntent && (
                    <button
                      type="button"
                      className="uc-btn uc-btn-ghost uc-btn-sm uc-print-hide"
                      style={{ marginTop: 6, paddingLeft: 0, color: "var(--uc-accent)" }}
                      onClick={(e) => {
                        e.stopPropagation();
                        onIntent({ kind: "open_url", url: src.url! });
                      }}
                    >
                      Open source ↗
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
