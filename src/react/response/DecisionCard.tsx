import { useState, type KeyboardEvent } from "react";
import type { DecisionCardProps } from "../../core/schemas.js";
import { useCardHost } from "../host/context.js";
import { CheckIcon } from "../host/icons.js";

type FieldValue = string | boolean | string[] | { start: string; end: string };

function normalizeOption(opt: string | { id: string; label: string }): { id: string; label: string } {
  return typeof opt === "string" ? { id: opt, label: opt } : opt;
}

function initialFieldValues(fields: DecisionCardProps["fields"]): Record<string, FieldValue> {
  const init: Record<string, FieldValue> = {};
  for (const field of fields) {
    if (field.defaultValue !== undefined) {
      if (field.kind === "date_range" && typeof field.defaultValue === "object" && !Array.isArray(field.defaultValue)) {
        init[field.id] = { start: field.defaultValue.start ?? "", end: field.defaultValue.end ?? "" };
      } else {
        init[field.id] = field.defaultValue as FieldValue;
      }
      continue;
    }
    switch (field.kind) {
      case "choice": {
        const first = field.options?.[0];
        init[field.id] = first ? normalizeOption(first).id : "";
        break;
      }
      case "date_range":
        init[field.id] = { start: "", end: "" };
        break;
      case "tags":
      case "checkbox_group":
        init[field.id] = [];
        break;
      case "switch":
        init[field.id] = false;
        break;
      default:
        init[field.id] = "";
    }
  }
  return init;
}

function summarizeValues(fields: DecisionCardProps["fields"], values: Record<string, FieldValue>): { summary: string; detail: string } {
  const parts: string[] = [];
  for (const field of fields) {
    const val = values[field.id];
    if (typeof val === "string" && val.trim()) {
      parts.push(`${field.label}: ${val.trim()}`);
    } else if (typeof val === "boolean") {
      parts.push(`${field.label}: ${val ? "Yes" : "No"}`);
    } else if (Array.isArray(val) && val.length > 0) {
      parts.push(`${field.label}: ${val.join(", ")}`);
    } else if (val && typeof val === "object" && !Array.isArray(val)) {
      if (val.start || val.end) parts.push(`${field.label}: ${val.start || "—"} → ${val.end || "—"}`);
    }
  }
  return {
    summary: parts.slice(0, 2).join(" · ") || "Confirmed",
    detail: parts.slice(2).join(" · "),
  };
}

export interface DecisionCardComponentProps extends DecisionCardProps {
  frameless?: boolean;
  className?: string;
}

export function DecisionCard({
  cardId,
  title,
  subtitle,
  submitLabel,
  fields,
  committedSummary,
  committedDetail,
  frameless = false,
  className,
}: DecisionCardComponentProps) {
  const { strings, onIntent } = useCardHost();
  const [values, setValues] = useState<Record<string, FieldValue>>(() => initialFieldValues(fields));
  const [tagDrafts, setTagDrafts] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState<{ summary: string; detail: string } | null>(() =>
    committedSummary ? { summary: committedSummary, detail: committedDetail ?? "" } : null,
  );

  const rootClass = [frameless ? "uc-card-flat" : "uc-card", "uc-focus-in", className]
    .filter(Boolean)
    .join(" ");

  if (submitted) {
    return (
      <section className={rootClass} aria-label={title}>
        <div className="uc-row-center uc-focus-in">
          <div className="uc-row" style={{ gap: 12, alignItems: "flex-start", minWidth: 0, flex: 1 }}>
            <span className="uc-sq-box" data-checked="true" style={{ marginTop: 2 }} aria-hidden="true">
              <CheckIcon size={11} animated />
            </span>
            <div style={{ minWidth: 0 }}>
              <div className="uc-xs uc-tone-accent" style={{ fontWeight: 500 }}>
                {strings.preferencesSubmitted}
              </div>
              <div className="uc-sm" style={{ fontWeight: 600 }}>
                {submitted.summary}
              </div>
              {submitted.detail && <div className="uc-xs uc-muted">{submitted.detail}</div>}
            </div>
          </div>
          <button
            type="button"
            className="uc-btn uc-btn-secondary uc-btn-sm uc-print-hide"
            onClick={() => setSubmitted(null)}
          >
            {strings.edit}
          </button>
        </div>
      </section>
    );
  }

  const updateValue = (id: string, next: FieldValue) => {
    setValues((prev) => ({ ...prev, [id]: next }));
  };

  const handleTagKeyDown = (fieldId: string, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const raw = (tagDrafts[fieldId] ?? "").trim().slice(0, 32);
    if (!raw) return;
    const current = Array.isArray(values[fieldId]) ? (values[fieldId] as string[]) : [];
    if (!current.includes(raw) && current.length < 12) {
      updateValue(fieldId, [...current, raw]);
    }
    setTagDrafts((prev) => ({ ...prev, [fieldId]: "" }));
  };

  const handleSubmit = () => {
    const info = summarizeValues(fields, values);
    setSubmitted(info);
    const lines = [info.summary, info.detail].filter(Boolean).join(" · ");
    onIntent?.({
      kind: "reply",
      cardId,
      text: `${title} — ${lines}`,
      values: { ...values },
    });
  };

  return (
    <section className={`${rootClass} uc-stack-lg`} aria-label={title}>
      <div>
        <h3 className="uc-title">{title}</h3>
        {subtitle && <p className="uc-subtitle">{subtitle}</p>}
      </div>

      <div className="uc-stack-md">
        {fields.map((field) => {
          const val = values[field.id];

          if (field.kind === "choice") {
            const opts = (field.options ?? []).map(normalizeOption);
            return (
              <div key={field.id} className="uc-stack-sm" style={{ gap: 6 }}>
                <span className="uc-xs uc-muted" style={{ fontWeight: 500 }}>
                  {field.label}
                </span>
                <div className="uc-segmented" role="radiogroup" aria-label={field.label}>
                  {opts.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={val === opt.id}
                      data-active={val === opt.id}
                      className="uc-segmented-btn"
                      onClick={() => updateValue(field.id, opt.id)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            );
          }

          if (field.kind === "date") {
            return (
              <label key={field.id} className="uc-stack-sm" style={{ gap: 5 }}>
                <span className="uc-xs uc-muted" style={{ fontWeight: 500 }}>
                  {field.label}
                </span>
                <input
                  type="date"
                  className="uc-input"
                  value={typeof val === "string" ? val : ""}
                  onChange={(e) => updateValue(field.id, e.target.value)}
                />
              </label>
            );
          }

          if (field.kind === "date_range") {
            const range = val && typeof val === "object" && !Array.isArray(val) ? val : { start: "", end: "" };
            return (
              <div key={field.id} className="uc-two-col">
                <label className="uc-stack-sm" style={{ gap: 5 }}>
                  <span className="uc-xs uc-muted" style={{ fontWeight: 500 }}>
                    {field.startLabel ?? `${field.label} (start)`}
                  </span>
                  <input
                    type="date"
                    className="uc-input"
                    value={range.start}
                    onChange={(e) => updateValue(field.id, { ...range, start: e.target.value })}
                  />
                </label>
                <label className="uc-stack-sm" style={{ gap: 5 }}>
                  <span className="uc-xs uc-muted" style={{ fontWeight: 500 }}>
                    {field.endLabel ?? `${field.label} (end)`}
                  </span>
                  <input
                    type="date"
                    className="uc-input"
                    value={range.end}
                    onChange={(e) => updateValue(field.id, { ...range, end: e.target.value })}
                  />
                </label>
              </div>
            );
          }

          if (field.kind === "tags") {
            const list = Array.isArray(val) ? val : [];
            return (
              <div key={field.id} className="uc-stack-sm" style={{ gap: 5 }}>
                <label htmlFor={`uc-tag-${field.id}`} className="uc-xs uc-muted" style={{ fontWeight: 500 }}>
                  {field.label}
                </label>
                <div className="uc-input-wrap">
                  {list.map((tag, idx) => (
                    <span key={`${tag}:${idx}`} className="uc-chip uc-focus-in">
                      {tag}
                      <button
                        type="button"
                        className="uc-chip-x"
                        aria-label={`Remove ${tag}`}
                        onClick={() => updateValue(field.id, list.filter((_, i) => i !== idx))}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  <input
                    id={`uc-tag-${field.id}`}
                    type="text"
                    className="uc-input-bare uc-xs"
                    style={{ flex: "1 1 110px", padding: "2px 4px" }}
                    placeholder={field.placeholder ?? strings.addTagPlaceholder}
                    value={tagDrafts[field.id] ?? ""}
                    onChange={(e) => setTagDrafts((prev) => ({ ...prev, [field.id]: e.target.value }))}
                    onKeyDown={(e) => handleTagKeyDown(field.id, e)}
                  />
                </div>
              </div>
            );
          }

          if (field.kind === "checkbox_group") {
            const opts = (field.options ?? []).map(normalizeOption);
            const selected = Array.isArray(val) ? val : [];
            return (
              <div key={field.id} className="uc-stack-sm" style={{ gap: 6 }}>
                <span className="uc-xs uc-muted" style={{ fontWeight: 500 }}>
                  {field.label}
                </span>
                <div className="uc-row" style={{ marginLeft: -6, gap: 4 }}>
                  {opts.map((opt) => {
                    const checked = selected.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="checkbox"
                        aria-checked={checked}
                        className="uc-sq-check"
                        onClick={() =>
                          updateValue(
                            field.id,
                            checked ? selected.filter((x) => x !== opt.id) : [...selected, opt.id],
                          )
                        }
                      >
                        <span className="uc-sq-box" aria-hidden="true">
                          {checked && <CheckIcon size={11} animated />}
                        </span>
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          }

          if (field.kind === "switch") {
            const checked = Boolean(val);
            return (
              <div key={field.id} className="uc-row-center uc-divider-t">
                <div className="uc-xs" style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 500, color: "var(--uc-ink)" }}>{field.label}</div>
                  {field.description && <div className="uc-faint">{field.description}</div>}
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={checked}
                  aria-label={field.label}
                  className="uc-switch"
                  onClick={() => updateValue(field.id, !checked)}
                >
                  <span className="uc-switch-thumb" />
                </button>
              </div>
            );
          }

          return (
            <label key={field.id} className="uc-stack-sm" style={{ gap: 5 }}>
              <span className="uc-xs uc-muted" style={{ fontWeight: 500 }}>
                {field.label}
              </span>
              <input
                type="text"
                className="uc-input"
                placeholder={field.placeholder}
                value={typeof val === "string" ? val : ""}
                onChange={(e) => updateValue(field.id, e.target.value)}
              />
            </label>
          );
        })}
      </div>

      <div className="uc-row uc-print-hide" style={{ justifyContent: "flex-end" }}>
        <button type="button" className="uc-btn uc-btn-primary" onClick={handleSubmit}>
          {submitLabel ?? strings.continueLabel}
        </button>
      </div>
    </section>
  );
}
