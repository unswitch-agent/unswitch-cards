import { useState } from "react";
import type { RecommendationCardProps } from "../../core/schemas.js";
import { useCardHost } from "../host/context.js";
import { CheckIcon } from "../host/icons.js";

export interface RecommendationCardComponentProps extends RecommendationCardProps {
  frameless?: boolean;
  className?: string;
}

export function RecommendationCard({
  cardId,
  title,
  subtitle,
  recommendedId,
  options,
  footerNote,
  committedOptionId,
  frameless = false,
  className,
}: RecommendationCardComponentProps) {
  const { strings, onIntent } = useCardHost();
  const [selectedId, setSelectedId] = useState<string>(() =>
    options.some((o) => o.id === recommendedId) ? recommendedId : options[0].id,
  );
  const [committedId, setCommittedId] = useState<string | undefined>(committedOptionId);

  const rootClass = [frameless ? "uc-card-flat" : "uc-card", "uc-focus-in", className]
    .filter(Boolean)
    .join(" ");

  if (committedId) {
    const chosen = options.find((o) => o.id === committedId) ?? options[0];
    return (
      <section className={rootClass} aria-label={title}>
        <div className="uc-row-center uc-focus-in">
          <div className="uc-row" style={{ gap: 12, minWidth: 0, flex: 1 }}>
            <span className="uc-sq-box" data-checked="true" data-tone="ok" aria-hidden="true">
              <CheckIcon size={11} animated />
            </span>
            <div style={{ minWidth: 0 }}>
              <div className="uc-xs uc-tone-ok" style={{ fontWeight: 500 }}>
                {strings.selectionSent}
              </div>
              <div className="uc-sm uc-truncate" style={{ fontWeight: 600 }}>
                {chosen.label}
                {chosen.cost ? ` · ${chosen.cost}` : ""}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="uc-btn uc-btn-secondary uc-btn-sm uc-print-hide"
            onClick={() => setCommittedId(undefined)}
          >
            {strings.change}
          </button>
        </div>
      </section>
    );
  }

  const active = options.find((o) => o.id === selectedId) ?? options[0];
  const isRecommended = active.id === recommendedId;

  const handleChoose = () => {
    setCommittedId(active.id);
    onIntent?.({
      kind: "reply",
      cardId,
      text: `Let's go with ${active.label}${active.cost ? ` (${active.cost})` : ""}.`,
      values: { optionId: active.id, label: active.label, cost: active.cost },
    });
  };

  return (
    <section className={`${rootClass} uc-stack-lg`} aria-label={title}>
      <div className="uc-row-between uc-divider-b">
        <div className="uc-row" style={{ gap: 8 }}>
          <h3 className="uc-title">{title}</h3>
          {isRecommended && (
            <span className="uc-xs uc-tone-ok" style={{ fontWeight: 500 }}>
              · {strings.recommended}
            </span>
          )}
        </div>
        {options.length > 1 && (
          <div className="uc-tabs" role="tablist" aria-label={title}>
            {options.map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={opt.id === active.id}
                data-active={opt.id === active.id}
                className="uc-utab"
                onClick={() => setSelectedId(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div key={active.id} className="uc-stack-md uc-focus-in">
        <div className="uc-row-between">
          <div style={{ minWidth: 0, flex: "1 1 240px" }}>
            {subtitle && <p className="uc-subtitle" style={{ marginBottom: 4 }}>{subtitle}</p>}
            <p className="uc-xs uc-muted" style={{ margin: 0, lineHeight: 1.55 }}>
              {active.summary}
            </p>
          </div>
          {(active.cost || active.confidence !== undefined) && (
            <div className="uc-nowrap uc-tabular" style={{ textAlign: "right", flexShrink: 0 }}>
              {active.cost && (
                <div style={{ fontSize: "0.9375rem", fontWeight: 600, color: "var(--uc-ink)" }}>
                  {active.cost}
                </div>
              )}
              {active.confidence !== undefined && (
                <div className="uc-xs uc-faint">
                  {Math.round(active.confidence)}% {strings.fitScore}
                </div>
              )}
            </div>
          )}
        </div>

        {active.confidence !== undefined && (
          <div
            style={{
              height: 3,
              width: "100%",
              borderRadius: 1,
              background: "var(--uc-track)",
              overflow: "hidden",
            }}
            aria-hidden="true"
          >
            <div
              style={{
                height: "100%",
                width: `${Math.min(100, Math.max(0, active.confidence))}%`,
                background: isRecommended ? "var(--uc-ok)" : "var(--uc-accent)",
                transition: "width 460ms var(--uc-ease), background-color 280ms var(--uc-ease)",
              }}
            />
          </div>
        )}

        {((active.pros && active.pros.length > 0) || active.tradeoff) && (
          <div className="uc-two-col uc-two-col-divided uc-xs" style={{ paddingTop: 2 }}>
            {active.pros && active.pros.length > 0 && (
              <div className="uc-stack-sm" style={{ gap: 6 }}>
                <div className="uc-faint" style={{ fontWeight: 500 }}>
                  {strings.strengths}
                </div>
                {active.pros.map((pro, idx) => (
                  <div key={idx} className="uc-row" style={{ alignItems: "baseline", gap: 8, flexWrap: "nowrap" }}>
                    <span className="uc-tone-ok" aria-hidden="true">—</span>
                    <span className="uc-muted">{pro}</span>
                  </div>
                ))}
              </div>
            )}
            {active.tradeoff && (
              <div className="uc-stack-sm" style={{ gap: 6 }}>
                <div className="uc-faint" style={{ fontWeight: 500 }}>
                  {strings.tradeoff}
                </div>
                <div className="uc-row" style={{ alignItems: "baseline", gap: 8, flexWrap: "nowrap" }}>
                  <span className="uc-tone-warn" aria-hidden="true">—</span>
                  <span className="uc-muted">{active.tradeoff}</span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="uc-row-center uc-divider-t uc-print-hide">
        <span className="uc-xs uc-faint">{footerNote ?? strings.repliesInChat}</span>
        <button type="button" className="uc-btn uc-btn-primary" onClick={handleChoose}>
          {active.ctaLabel ?? `${strings.useOption} ${active.label}`}
        </button>
      </div>
    </section>
  );
}
