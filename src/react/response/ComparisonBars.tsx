import type { ComparisonBarsProps } from "../../core/schemas.js";
import type { CardHue } from "../../core/types.js";

const HUE_VAR: Record<CardHue, string> = {
  blue: "var(--uc-accent)",
  emerald: "var(--uc-ok)",
  amber: "var(--uc-warn)",
  rose: "var(--uc-bad)",
  violet: "#6d28d9",
  teal: "#0f766e",
  slate: "var(--uc-ink-2)",
};

export interface ComparisonBarsComponentProps extends ComparisonBarsProps {
  frameless?: boolean;
  className?: string;
}

export function ComparisonBars({
  title,
  subtitle,
  headlineValue,
  headlineUnit,
  delta,
  deltaTone = "ok",
  items,
  hue,
  frameless = false,
  className,
}: ComparisonBarsComponentProps) {
  const max = Math.max(...items.map((i) => i.value), 1);
  const accent = hue ? HUE_VAR[hue] : "var(--uc-accent)";
  const deltaClass =
    deltaTone === "ok"
      ? "uc-tone-ok"
      : deltaTone === "warn"
        ? "uc-tone-warn"
        : deltaTone === "bad"
          ? "uc-tone-bad"
          : "uc-tone-neutral";

  const rootClass = [frameless ? "uc-card-flat" : "uc-card", "uc-stack-md uc-focus-in", className]
    .filter(Boolean)
    .join(" ");

  return (
    <section className={rootClass} aria-label={title}>
      <div className="uc-row-between">
        <div>
          <h3 className="uc-title">{title}</h3>
          {subtitle && <p className="uc-subtitle">{subtitle}</p>}
          {headlineValue && (
            <div className="uc-kpi-val" style={{ marginTop: 4 }}>
              {headlineValue}
              {headlineUnit && <span className="uc-kpi-unit">{headlineUnit}</span>}
            </div>
          )}
        </div>
        {delta && (
          <span className={`uc-xs uc-nowrap uc-tabular ${deltaClass}`} style={{ fontWeight: 500 }}>
            {delta.replace(/ /g, "\u00A0")}
          </span>
        )}
      </div>

      <div
        className="uc-bar-grid"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
        role="list"
        aria-label={title}
      >
        {items.map((item, idx) => {
          const pct = Math.max(12, Math.round((item.value / max) * 100));
          const display = item.displayValue ?? String(item.value);
          return (
            <div key={`${idx}:${item.label}`} className="uc-bar-col" role="listitem">
              <div className="uc-bar-track">
                <span
                  className="uc-xs uc-tabular uc-nowrap"
                  style={{
                    fontWeight: item.highlight ? 600 : 400,
                    color: item.highlight ? accent : "var(--uc-ink-3)",
                    flexShrink: 0,
                  }}
                >
                  {display}
                </span>
                <div
                  className="uc-bar-rect"
                  data-highlight={item.highlight ? "true" : "false"}
                  style={{
                    height: `${Math.round(pct * 0.78)}%`,
                    ...(item.highlight ? { background: accent, borderColor: accent } : undefined),
                  }}
                  aria-hidden="true"
                />
              </div>
              <span
                className="uc-xs uc-truncate"
                style={{
                  maxWidth: "100%",
                  flexShrink: 0,
                  fontWeight: item.highlight ? 500 : 400,
                  color: item.highlight ? "var(--uc-ink)" : "var(--uc-ink-2)",
                }}
              >
                {item.label}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
