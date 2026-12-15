import { useEffect, useState, type ReactNode } from "react";
import { useCardHost } from "../host/context.js";

export type ToolCallStatus = "running" | "waiting" | "done" | "error" | "blocked";

export interface ToolCallRowProps {
  label: string;
  toolName: string;
  summary?: string;
  status: ToolCallStatus;
  durationMs?: number;
  args?: unknown;
  result?: string;
  icon?: ReactNode;
  defaultExpanded?: boolean;
  forceExpanded?: boolean;
  className?: string;
}

export function ToolCallRow({
  label,
  toolName,
  summary,
  status,
  durationMs,
  args,
  result,
  icon,
  defaultExpanded = false,
  forceExpanded = false,
  className,
}: ToolCallRowProps) {
  const { surface, reducedMotion } = useCardHost();
  const [open, setOpen] = useState(defaultExpanded);
  const [liveMs, setLiveMs] = useState(0);
  const expanded = open || forceExpanded;
  const isRunning = status === "running";

  useEffect(() => {
    if (!isRunning || durationMs !== undefined || reducedMotion || surface === "print") {
      setLiveMs(0);
      return;
    }
    const start = Date.now();
    const timer = window.setInterval(() => {
      setLiveMs(Date.now() - start);
    }, 150);
    return () => window.clearInterval(timer);
  }, [isRunning, durationMs, reducedMotion, surface]);

  const dotColor =
    status === "done"
      ? "var(--uc-ok)"
      : status === "running"
        ? "var(--uc-accent)"
        : status === "waiting"
          ? "var(--uc-warn)"
          : status === "error"
            ? "var(--uc-bad)"
            : "var(--uc-ink-3)";

  const shownMs = durationMs ?? (isRunning && liveMs > 0 ? liveMs : undefined);
  const durLabel =
    shownMs !== undefined
      ? shownMs >= 1000
        ? `${(shownMs / 1000).toFixed(1)}\u00A0s`
        : `${Math.round(shownMs)}\u00A0ms`
      : null;

  const hasTrace = Boolean(toolName || args !== undefined || result);

  return (
    <div className={className} style={{ minWidth: 0 }}>
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setOpen((v) => !v)}
        style={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "7px 4px",
          border: "none",
          borderRadius: 8,
          background: "transparent",
          textAlign: "left",
          cursor: "pointer",
          fontFamily: "inherit",
          transition: "background-color 180ms var(--uc-ease)",
        }}
      >
        {icon ?? (
          <span
            className={isRunning ? "uc-breathe" : undefined}
            style={{
              width: 7,
              height: 7,
              borderRadius: 1.5,
              background: dotColor,
              flexShrink: 0,
            }}
            aria-hidden="true"
          />
        )}
        <span className="uc-xs uc-truncate" style={{ flex: 1 }}>
          <span style={{ fontWeight: 500, color: isRunning ? "var(--uc-ink)" : "var(--uc-ink-2)" }}>
            {label}
          </span>
          {summary && <span className="uc-faint"> · {summary}</span>}
        </span>
        {durLabel && (
          <span className="uc-xs uc-mono uc-tabular uc-faint uc-nowrap" style={{ flexShrink: 0 }}>
            {durLabel}
          </span>
        )}
        {hasTrace && (
          <span
            className="uc-xs uc-faint"
            style={{
              flexShrink: 0,
              display: "inline-block",
              transform: expanded ? "rotate(90deg)" : "none",
              transition: "transform 200ms var(--uc-ease)",
            }}
            aria-hidden="true"
          >
            ›
          </span>
        )}
      </button>

      {hasTrace && (
        <div className="uc-accordion" data-open={expanded ? "true" : "false"}>
          <div>
            <div
              className="uc-xs uc-mono uc-muted"
              style={{
                margin: "2px 0 8px 10px",
                paddingLeft: 14,
                borderLeft: "1.5px solid var(--uc-line-strong)",
                display: "flex",
                flexDirection: "column",
                gap: 6,
              }}
            >
              <div className="uc-faint">
                {toolName}
                {durLabel ? ` · ${durLabel}` : ""}
              </div>
              {args !== undefined && (
                <pre style={{ margin: 0, maxHeight: 160, overflow: "auto", whiteSpace: "pre-wrap", lineHeight: 1.5 }}>
                  {JSON.stringify(args, null, 2)}
                </pre>
              )}
              {result && (
                <pre
                  style={{
                    margin: 0,
                    maxHeight: 190,
                    overflow: "auto",
                    whiteSpace: "pre-wrap",
                    lineHeight: 1.5,
                    borderTop: "1px solid var(--uc-line)",
                    paddingTop: 6,
                  }}
                >
                  {result}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
