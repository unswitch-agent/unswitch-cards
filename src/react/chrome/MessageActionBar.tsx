import { useState, type ReactNode } from "react";
import { useCardHost } from "../host/context.js";
import { CheckIcon, CopyIcon, SpeakerIcon, ThumbDownIcon, ThumbUpIcon } from "../host/icons.js";

export interface MessageActionBarProps {
  messageId?: string;
  copyText?: string;
  onCopy?: () => void | Promise<void>;
  showSpeak?: boolean;
  speaking?: boolean;
  onToggleSpeak?: () => void;
  showFeedback?: boolean;
  feedbackReasons?: readonly string[];
  showRetry?: boolean;
  onRetry?: () => void;
  meta?: ReactNode;
  className?: string;
}

export function MessageActionBar({
  messageId,
  copyText,
  onCopy,
  showSpeak = false,
  speaking: controlledSpeaking,
  onToggleSpeak,
  showFeedback = false,
  feedbackReasons = ["Too verbose", "Wrong card", "Missing detail"],
  showRetry = false,
  onRetry,
  meta,
  className,
}: MessageActionBarProps) {
  const { strings, onIntent } = useCardHost();
  const [copied, setCopied] = useState(false);
  const [localSpeaking, setLocalSpeaking] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [rated, setRated] = useState<"up" | "down" | null>(null);

  const isSpeaking = controlledSpeaking ?? localSpeaking;

  const handleCopy = async () => {
    try {
      if (onCopy) {
        await onCopy();
      } else if (copyText && typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(copyText);
      }
      setCopied(true);
      if (copyText) onIntent?.({ kind: "copy", cardId: messageId, content: copyText });
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Host clipboard handler displays any permission toast.
    }
  };

  const handleSpeak = () => {
    const next = !isSpeaking;
    if (controlledSpeaking === undefined) setLocalSpeaking(next);
    onToggleSpeak?.();
    onIntent?.({ kind: "speak", messageId, active: next });
  };

  const handleThumbUp = () => {
    setRated("up");
    setFeedbackOpen(false);
    onIntent?.({ kind: "feedback", messageId, rating: "up" });
  };

  const handleThumbDown = () => {
    setRated("down");
    setFeedbackOpen((v) => !v);
  };

  const handleReason = (reason: string) => {
    setFeedbackOpen(false);
    onIntent?.({ kind: "feedback", messageId, rating: "down", reason });
  };

  const handleRetry = () => {
    onRetry?.();
    onIntent?.({ kind: "regenerate", messageId });
  };

  return (
    <div className={className ? `uc-stack-sm ${className}` : "uc-stack-sm"} style={{ gap: 6 }}>
      <div className="uc-row-center">
        <div className="uc-row" style={{ gap: 2 }}>
          {(copyText || onCopy) && (
            <button
              type="button"
              className="uc-btn uc-btn-ghost"
              aria-label={copied ? strings.copied : strings.copy}
              onClick={() => void handleCopy()}
            >
              {copied ? (
                <span className="uc-tone-ok" style={{ display: "inline-flex" }}>
                  <CheckIcon size={13} animated />
                </span>
              ) : (
                <CopyIcon size={13} />
              )}
              <span>{copied ? strings.copied : strings.copy}</span>
            </button>
          )}

          {showSpeak && (
            <button
              type="button"
              className="uc-btn uc-btn-ghost"
              aria-pressed={isSpeaking}
              onClick={handleSpeak}
            >
              {isSpeaking ? (
                <span className="uc-eq" aria-hidden="true">
                  <span className="uc-eq-bar" style={{ height: 11, animationDelay: "0ms" }} />
                  <span className="uc-eq-bar" style={{ height: 14, animationDelay: "150ms" }} />
                  <span className="uc-eq-bar" style={{ height: 9, animationDelay: "300ms" }} />
                </span>
              ) : (
                <SpeakerIcon size={13} />
              )}
              <span>{isSpeaking ? strings.stop : strings.readAloud}</span>
            </button>
          )}

          {showFeedback && (
            <>
              <button
                type="button"
                className="uc-btn uc-btn-ghost"
                aria-label={strings.helpful}
                aria-pressed={rated === "up"}
                style={rated === "up" ? { color: "var(--uc-ok)" } : undefined}
                onClick={handleThumbUp}
              >
                <ThumbUpIcon size={13} />
              </button>
              <button
                type="button"
                className="uc-btn uc-btn-ghost"
                aria-label={strings.notHelpful}
                aria-pressed={rated === "down"}
                style={rated === "down" ? { color: "var(--uc-warn)" } : undefined}
                onClick={handleThumbDown}
              >
                <ThumbDownIcon size={13} />
              </button>
            </>
          )}

          {showRetry && (
            <button type="button" className="uc-btn uc-btn-ghost" onClick={handleRetry}>
              {strings.retry}
            </button>
          )}
        </div>

        {meta && <div className="uc-xs uc-faint uc-tabular">{meta}</div>}
      </div>

      {showFeedback && (
        <div className="uc-accordion" data-open={feedbackOpen ? "true" : "false"}>
          <div>
            <div className="uc-row uc-xs" style={{ paddingTop: 4 }}>
              <span className="uc-faint">{strings.whatMissed}</span>
              {feedbackReasons.map((reason) => (
                <button
                  key={reason}
                  type="button"
                  className="uc-btn uc-btn-secondary uc-btn-sm"
                  onClick={() => handleReason(reason)}
                >
                  {reason}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
