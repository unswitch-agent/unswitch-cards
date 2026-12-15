import { useState, type FormEvent } from "react";
import type { ReviewThreadProps } from "../../core/schemas.js";
import { useCardHost } from "../host/context.js";

export interface ReviewThreadComponentProps extends ReviewThreadProps {
  frameless?: boolean;
  className?: string;
}

export function ReviewThread({
  cardId,
  anchor,
  excerpt,
  status: initialStatus = "open",
  allowReply = true,
  acceptLabel,
  reopenLabel,
  comments: initialComments,
  frameless = false,
  className,
}: ReviewThreadComponentProps) {
  const { strings, onIntent } = useCardHost();
  const [status, setStatus] = useState<"open" | "accepted" | "dismissed">(initialStatus);
  const [comments, setComments] = useState(initialComments);
  const [openNotes, setOpenNotes] = useState<Record<number, boolean>>({});
  const [replyDraft, setReplyDraft] = useState("");
  const [statusRev, setStatusRev] = useState(0);

  const isAccepted = status === "accepted";
  const statusColor = isAccepted ? "var(--uc-ok)" : status === "dismissed" ? "var(--uc-ink-3)" : "var(--uc-warn)";
  const statusText = isAccepted
    ? strings.redlineQueued
    : status === "dismissed"
      ? strings.dismissed
      : strings.needsReview;

  const toggleStatus = () => {
    const next = isAccepted ? "open" : "accepted";
    setStatus(next);
    setStatusRev((n) => n + 1);
    onIntent?.({
      kind: "reply",
      cardId,
      text: next === "accepted" ? `Accepted review item for ${anchor}.` : `Reopened review item for ${anchor}.`,
      values: { anchor, status: next },
    });
  };

  const handleReply = (e: FormEvent) => {
    e.preventDefault();
    const text = replyDraft.trim();
    if (!text) return;
    setComments((prev) => [...prev, { author: "You", role: "user", text }]);
    setReplyDraft("");
    onIntent?.({
      kind: "reply",
      cardId,
      text: `Comment on ${anchor}: ${text}`,
      values: { anchor, comment: text },
    });
  };

  const rootClass = [frameless ? "uc-card-flat" : "uc-card", "uc-stack-md uc-focus-in", className]
    .filter(Boolean)
    .join(" ");

  return (
    <section className={rootClass} aria-label={anchor}>
      <div className="uc-row-center">
        <div className="uc-row uc-xs" style={{ gap: 10 }}>
          <span style={{ fontWeight: 600, color: "var(--uc-ink)" }}>{anchor}</span>
          <span
            key={statusRev}
            className="uc-row uc-focus-in"
            style={{ gap: 6, fontWeight: 500, color: statusColor }}
          >
            <span
              style={{ width: 6, height: 6, borderRadius: 1.5, background: "currentColor", display: "inline-block" }}
              aria-hidden="true"
            />
            {statusText}
          </span>
        </div>
        <button type="button" className="uc-btn uc-btn-secondary uc-btn-sm uc-print-hide" onClick={toggleStatus}>
          {isAccepted ? (reopenLabel ?? strings.reopen) : (acceptLabel ?? strings.acceptRedline)}
        </button>
      </div>

      <blockquote
        className="uc-xs uc-mono uc-muted"
        style={{
          margin: 0,
          paddingLeft: 14,
          borderLeft: `2px solid ${statusColor}`,
          lineHeight: 1.6,
          transition: "border-color 280ms var(--uc-ease)",
        }}
      >
        “{excerpt}”
      </blockquote>

      <div className="uc-divider-t uc-divide-y">
        {comments.map((c, idx) => {
          const noteOpen = Boolean(openNotes[idx]);
          return (
            <div key={idx} className="uc-xs uc-soft-rise" style={{ padding: "10px 0" }}>
              <div className="uc-row" style={{ gap: 6, marginBottom: 4 }}>
                <span style={{ fontWeight: 600, color: "var(--uc-ink)" }}>{c.author}</span>
                {c.role === "assistant" && <span className="uc-faint">· {strings.finding}</span>}
              </div>
              <p className="uc-muted" style={{ margin: 0, lineHeight: 1.55 }}>
                {c.text}
              </p>
              {c.detail && (
                <div style={{ marginTop: 6 }}>
                  <button
                    type="button"
                    className="uc-btn uc-btn-ghost uc-btn-sm"
                    style={{ padding: "2px 0", color: "var(--uc-accent)" }}
                    aria-expanded={noteOpen}
                    onClick={() => setOpenNotes((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                  >
                    <span
                      style={{
                        display: "inline-block",
                        transform: noteOpen ? "rotate(90deg)" : "none",
                        transition: "transform 200ms var(--uc-ease)",
                      }}
                    >
                      ▸
                    </span>
                    {strings.sourceNote}
                  </button>
                  <div className="uc-accordion" data-open={noteOpen ? "true" : "false"}>
                    <div>
                      <p className="uc-faint" style={{ margin: "6px 0 0", lineHeight: 1.5 }}>
                        {c.detail}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {allowReply && (
        <form onSubmit={handleReply} className="uc-row uc-print-hide" style={{ flexWrap: "nowrap" }}>
          <input
            type="text"
            className="uc-input"
            placeholder={strings.addNotePlaceholder}
            aria-label={strings.addNotePlaceholder}
            value={replyDraft}
            onChange={(e) => setReplyDraft(e.target.value)}
          />
          <button type="submit" className="uc-btn uc-btn-secondary">
            {strings.reply}
          </button>
        </form>
      )}
    </section>
  );
}
