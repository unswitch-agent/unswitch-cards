import { useEffect, useState } from "react";
import type { ChangeSummaryProps } from "../../core/schemas.js";
import type { CardTone } from "../../core/types.js";
import { useCardHost } from "../host/context.js";

function toneClass(tone?: CardTone): string {
  switch (tone) {
    case "ok":
      return "uc-tone-ok";
    case "warn":
      return "uc-tone-warn";
    case "bad":
      return "uc-tone-bad";
    case "accent":
      return "uc-tone-accent";
    default:
      return "uc-tone-neutral";
  }
}

function trendArrow(trend?: "up" | "down" | "flat"): string {
  if (trend === "up") return "\u00A0↗";
  if (trend === "down") return "\u00A0↘";
  if (trend === "flat") return "\u00A0→";
  return "";
}

function AnimatedNumber({
  target,
  fallback,
  locale,
  disabled,
}: {
  target?: number;
  fallback: string;
  locale: string;
  disabled: boolean;
}) {
  const [display, setDisplay] = useState<string>(() =>
    target !== undefined && !disabled ? "0" : fallback,
  );

  useEffect(() => {
    if (target === undefined || disabled || typeof requestAnimationFrame === "undefined") {
      setDisplay(fallback);
      return;
    }
    const reduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setDisplay(fallback);
      return;
    }

    const decimals = Number.isInteger(target) ? 0 : Math.min(2, String(target).split(".")[1]?.length ?? 1);
    const fmt = new Intl.NumberFormat(locale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });

    let frame = 0;
    const start = performance.now();
    const duration = 740;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 4);
      setDisplay(t >= 1 ? fallback : fmt.format(target * eased));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, fallback, locale, disabled]);

  return <>{display}</>;
}

export interface ChangeSummaryCardProps extends ChangeSummaryProps {
  frameless?: boolean;
  className?: string;
}

export function ChangeSummary({
  title,
  subtitle,
  spokenSummary,
  metrics,
  goal,
  rows,
  filterable = true,
  frameless = false,
  className,
}: ChangeSummaryCardProps) {
  const { surface, locale, strings, reducedMotion } = useCardHost();
  const [filter, setFilter] = useState<"all" | "ok" | "warn">("all");
  const disableMotion = reducedMotion || surface === "print";

  const hasFilterableRows =
    filterable &&
    Boolean(rows && rows.length > 2) &&
    Boolean(rows?.some((r) => r.tone === "ok")) &&
    Boolean(rows?.some((r) => r.tone === "warn" || r.tone === "bad"));

  const visibleRows = (rows ?? []).filter((r) => {
    if (filter === "all") return true;
    if (filter === "ok") return r.tone === "ok";
    return r.tone === "warn" || r.tone === "bad";
  });

  const goalPct = goal ? Math.round(Math.min(100, Math.max(0, (goal.current / goal.target) * 100))) : 0;
  const tickCount = goal?.ticks ?? 44;
  const filledTicks = Math.round((goalPct / 100) * tickCount);

  const rootClass = [frameless ? "uc-card-flat" : "uc-card", "uc-stack-lg uc-focus-in", className]
    .filter(Boolean)
    .join(" ");

  return (
    <section className={rootClass} aria-label={title}>
      <div className="uc-row-between">
        <div style={{ minWidth: 0 }}>
          <h3 className="uc-title">{title}</h3>
          {subtitle && <p className="uc-subtitle">{subtitle}</p>}
        </div>
        {hasFilterableRows && (
          <div className="uc-tabs uc-voice-hide uc-print-hide" role="tablist" aria-label={title}>
            {(["all", "ok", "warn"] as const).map((key) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={filter === key}
                data-active={filter === key}
                className="uc-utab"
                onClick={() => setFilter(key)}
              >
                {key === "all" ? strings.all : key === "ok" ? strings.improved : strings.watch}
              </button>
            ))}
          </div>
        )}
      </div>

      {spokenSummary && (
        <p
          className="uc-voice-only uc-xs uc-muted"
          style={{ borderLeft: "2px solid var(--uc-accent)", paddingLeft: 12, margin: 0 }}
        >
          {spokenSummary}
        </p>
      )}

      {metrics && metrics.length > 0 && (
        <div className="uc-stat-strip" data-cols={Math.min(4, metrics.length)}>
          {metrics.map((m, idx) => (
            <div key={`${idx}:${m.label}`} className="uc-stat-cell">
              <div className="uc-row-between uc-xs" style={{ flexWrap: "nowrap" }}>
                <span className="uc-muted uc-truncate">{m.label}</span>
                {m.delta && (
                  <span className={`uc-nowrap uc-tabular ${toneClass(m.tone)}`} style={{ fontWeight: 500, flexShrink: 0 }}>
                    {m.delta.replace(/ /g, "\u00A0")}
                    {trendArrow(m.trend)}
                  </span>
                )}
              </div>
              <div className="uc-kpi-val">
                <AnimatedNumber target={m.numericValue} fallback={m.value} locale={locale} disabled={disableMotion} />
                {m.unit && <span className="uc-kpi-unit">{m.unit}</span>}
              </div>
            </div>
          ))}
        </div>
      )}

      {goal && (
        <div className="uc-divider-t uc-stack-sm">
          <div className="uc-row-between uc-xs">
            <span style={{ fontWeight: 500 }}>{goal.label}</span>
            <span className="uc-tabular uc-nowrap uc-muted">
              <strong style={{ color: "var(--uc-ink)", fontWeight: 600 }}>
                {goal.currentLabel ?? goal.current.toLocaleString(locale)}
              </strong>
              {" / "}
              {goal.targetLabel ?? goal.target.toLocaleString(locale)} · {goalPct}%
            </span>
          </div>
          <div
            className="uc-tick-meter"
            role="progressbar"
            aria-label={goal.label}
            aria-valuenow={goalPct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            {Array.from({ length: tickCount }, (_, i) => {
              const filled = i < filledTicks;
              return (
                <span
                  key={i}
                  className="uc-tick"
                  data-filled={filled ? "true" : "false"}
                  data-tone={goal.tone ?? (goalPct >= 100 ? "ok" : undefined)}
                  style={filled && !disableMotion ? { animationDelay: `${i * 10}ms` } : undefined}
                />
              );
            })}
          </div>
        </div>
      )}

      {visibleRows.length > 0 && (
        <div className="uc-divider-t uc-divide-y">
          {visibleRows.map((row, idx) => (
            <div
              key={`${idx}:${row.label}`}
              className="uc-row-between uc-xs uc-focus-in"
              style={{
                padding: "10px 0",
                animationDelay: disableMotion ? undefined : `${idx * 32}ms`,
              }}
            >
              <div style={{ minWidth: 0, flex: "1 1 160px" }}>
                <div style={{ fontWeight: 500, color: "var(--uc-ink)" }}>{row.label}</div>
                {row.note && <div className="uc-faint uc-voice-hide" style={{ marginTop: 2 }}>{row.note}</div>}
              </div>
              <div className="uc-row uc-nowrap uc-tabular" style={{ flexShrink: 0, gap: 10 }}>
                {row.prev && <span className="uc-faint">{row.prev.replace(/ /g, "\u00A0")} →</span>}
                <span style={{ fontWeight: 600, color: "var(--uc-ink)" }}>{row.curr.replace(/ /g, "\u00A0")}</span>
                {row.delta && (
                  <span
                    className={toneClass(row.tone)}
                    style={{ fontWeight: 500, minWidth: 68, textAlign: "right" }}
                  >
                    {row.delta.replace(/ /g, "\u00A0")}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
