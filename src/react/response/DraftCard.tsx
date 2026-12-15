import { useState } from "react";
import type { DraftCardProps } from "../../core/schemas.js";
import { useCardHost } from "../host/context.js";
import { CheckIcon } from "../host/icons.js";

export interface DraftCardComponentProps extends DraftCardProps {
  frameless?: boolean;
  className?: string;
}

export function DraftCard({
  cardId,
  preset = "email",
  title,
  to,
  subject,
  body,
  tones,
  activeTone,
  attachments,
  securityNote,
  sendLabel,
  committed = false,
  frameless = false,
  className,
}: DraftCardComponentProps) {
  const { strings, onIntent } = useCardHost();
  const [recipients, setRecipients] = useState<string[]>(() => to ?? []);
  const [subjectVal, setSubjectVal] = useState<string>(subject ?? "");
  const [toneId, setToneId] = useState<string | undefined>(() => activeTone ?? tones?.[0]?.id);
  const [bodyVal, setBodyVal] = useState<string>(() => {
    const initialTone = tones?.find((t) => t.id === (activeTone ?? tones[0]?.id));
    return initialTone ? initialTone.body : body;
  });
  const [toneRev, setToneRev] = useState(0);
  const [attachmentList, setAttachmentList] = useState<string[]>(() => attachments ?? []);
  const [sent, setSent] = useState(committed);

  const heading = title ?? (preset === "email" ? "Email Draft" : preset === "event" ? "Event Draft" : "Message Draft");
  const rootClass = [frameless ? "uc-card-flat" : "uc-card", "uc-focus-in", className]
    .filter(Boolean)
    .join(" ");

  if (sent) {
    return (
      <section className={rootClass} aria-label={heading}>
        <div className="uc-row-center uc-focus-in">
          <div className="uc-row" style={{ gap: 12, minWidth: 0, flex: 1 }}>
            <span className="uc-sq-box" data-checked="true" data-tone="ok" aria-hidden="true">
              <CheckIcon size={11} animated />
            </span>
            <div style={{ minWidth: 0 }}>
              <div className="uc-xs uc-tone-ok" style={{ fontWeight: 500 }}>
                {strings.sentToApproval}
              </div>
              <div className="uc-sm uc-truncate" style={{ fontWeight: 600 }}>
                {subjectVal || heading}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="uc-btn uc-btn-secondary uc-btn-sm uc-print-hide"
            onClick={() => setSent(false)}
          >
            {strings.reEdit}
          </button>
        </div>
      </section>
    );
  }

  const handleToneChange = (id: string) => {
    const found = tones?.find((t) => t.id === id);
    setToneId(id);
    if (found) {
      setBodyVal(found.body);
      setToneRev((n) => n + 1);
    }
  };

  const handleCopy = () => {
    const full = [
      recipients.length ? `${strings.toLabel}: ${recipients.join(", ")}` : "",
      subjectVal ? `${strings.subjectLabel}: ${subjectVal}` : "",
      bodyVal,
    ]
      .filter(Boolean)
      .join("\n\n");
    onIntent?.({ kind: "copy", cardId, content: full });
  };

  const handleSend = () => {
    setSent(true);
    onIntent?.({
      kind: "submit_draft",
      cardId,
      draftKind: preset,
      payload: {
        to: recipients.length ? recipients : undefined,
        subject: subjectVal || undefined,
        body: bodyVal,
        attachments: attachmentList.length ? attachmentList : undefined,
        tone: toneId,
      },
    });
  };

  return (
    <section className={`${rootClass} uc-stack-md`} aria-label={heading}>
      <div className="uc-row-between uc-divider-b">
        <h3 className="uc-title">{heading}</h3>
        {tones && tones.length > 1 && (
          <div className="uc-tabs uc-print-hide" role="tablist" aria-label="Tone">
            {tones.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={toneId === t.id}
                data-active={toneId === t.id}
                className="uc-utab"
                onClick={() => handleToneChange(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {(recipients.length > 0 || subject !== undefined) && (
        <div className="uc-divide-y uc-xs">
          {recipients.length > 0 && (
            <div className="uc-row" style={{ paddingBottom: 10 }}>
              <span className="uc-faint" style={{ width: 54, flexShrink: 0 }}>
                {strings.toLabel}
              </span>
              <div className="uc-row" style={{ gap: 6, flex: 1 }}>
                {recipients.map((rcpt, idx) => (
                  <span key={`${rcpt}:${idx}`} className="uc-chip">
                    {rcpt}
                    {recipients.length > 1 && (
                      <button
                        type="button"
                        className="uc-chip-x uc-print-hide"
                        aria-label={`Remove ${rcpt}`}
                        onClick={() => setRecipients((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        ×
                      </button>
                    )}
                  </span>
                ))}
              </div>
            </div>
          )}

          {subject !== undefined && (
            <div className="uc-row" style={{ padding: "10px 0", flexWrap: "nowrap" }}>
              <label htmlFor={`uc-subj-${cardId ?? "draft"}`} className="uc-faint" style={{ width: 54, flexShrink: 0 }}>
                {strings.subjectLabel}
              </label>
              <input
                id={`uc-subj-${cardId ?? "draft"}`}
                type="text"
                className="uc-input-bare uc-xs"
                style={{ flex: 1, fontWeight: 500 }}
                value={subjectVal}
                onChange={(e) => setSubjectVal(e.target.value)}
              />
            </div>
          )}
        </div>
      )}

      <textarea
        key={toneRev}
        rows={5}
        aria-label={heading}
        className={`uc-input-bare uc-sm${toneRev > 0 ? " uc-focus-in" : ""}`}
        style={{ width: "100%", resize: "vertical", lineHeight: 1.6, padding: "2px 0" }}
        value={bodyVal}
        onChange={(e) => setBodyVal(e.target.value)}
      />

      {attachmentList.length > 0 && (
        <div className="uc-row" style={{ gap: 6 }}>
          {attachmentList.map((file, idx) => (
            <span key={`${file}:${idx}`} className="uc-chip">
              {file}
              <button
                type="button"
                className="uc-chip-x uc-print-hide"
                aria-label={`Remove ${file}`}
                onClick={() => setAttachmentList((prev) => prev.filter((_, i) => i !== idx))}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="uc-row-center uc-divider-t uc-print-hide">
        <span className="uc-xs uc-faint">{securityNote ?? strings.approvalNote}</span>
        <div className="uc-row" style={{ gap: 8 }}>
          <button type="button" className="uc-btn uc-btn-secondary uc-btn-sm" onClick={handleCopy}>
            {strings.copy}
          </button>
          <button type="button" className="uc-btn uc-btn-primary uc-btn-sm" onClick={handleSend}>
            {sendLabel ?? strings.reviewAndSend}
          </button>
        </div>
      </div>
    </section>
  );
}
