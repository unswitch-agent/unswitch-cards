import type { RadialGaugeProps } from "../../core/schemas.js";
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

export interface RadialGaugeComponentProps extends RadialGaugeProps {
  frameless?: boolean;
  className?: string;
}

export function RadialGauge({
  title,
  subtitle,
  value,
  displayValue,
  valueLabel,
  summaryBadge,
  minLabel,
  maxLabel,
  segments = 16,
  hue,
  tone,
  frameless = false,
  className,
}: RadialGaugeComponentProps) {
  const clamped = Math.min(100, Math.max(0, value));
  const filled = Math.round((clamped / 100) * segments);
  const cx = 120;
  const cy = 112;
  const rOut = 92;
  const rIn = 66;
  const startDeg = 182;
  const endDeg = -2;
  const step = (endDeg - startDeg) / segments;
  const gap = 2.6;

  const accent =
    tone === "ok"
      ? "var(--uc-ok)"
      : tone === "warn"
        ? "var(--uc-warn)"
        : tone === "bad"
          ? "var(--uc-bad)"
          : hue
            ? HUE_VAR[hue]
            : "var(--uc-accent)";

  const polar = (r: number, deg: number): [number, number] => [
    cx + r * Math.cos((deg * Math.PI) / 180),
    cy - r * Math.sin((deg * Math.PI) / 180),
  ];

  const arcs = Array.from({ length: segments }, (_, i) => {
    const a1 = startDeg + i * step - gap / 2;
    const a2 = startDeg + (i + 1) * step + gap / 2;
    const [x1, y1] = polar(rOut, a1);
    const [x2, y2] = polar(rOut, a2);
    const [x3, y3] = polar(rIn, a2);
    const [x4, y4] = polar(rIn, a1);
    const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${rOut} ${rOut} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)} L ${x3.toFixed(1)} ${y3.toFixed(1)} A ${rIn} ${rIn} 0 0 0 ${x4.toFixed(1)} ${y4.toFixed(1)} Z`;
    const isFilled = i < filled;
    const opacity = isFilled ? 0.56 + ((i + 1) / Math.max(1, filled)) * 0.44 : 1;
    return { d, isFilled, opacity };
  });

  const readout = displayValue ?? `${Math.round(clamped * 10) / 10}%`;
  const rootClass = [frameless ? "uc-card-flat" : "uc-card", "uc-stack-sm uc-focus-in", className]
    .filter(Boolean)
    .join(" ");

  return (
    <section className={rootClass} aria-label={title}>
      <div className="uc-row-between">
        <div>
          <h3 className="uc-title">{title}</h3>
          {subtitle && <p className="uc-subtitle">{subtitle}</p>}
        </div>
        {summaryBadge && <span className="uc-xs uc-faint uc-tabular uc-nowrap">{summaryBadge}</span>}
      </div>

      <div style={{ display: "flex", justifyContent: "center", paddingTop: 4 }}>
        <svg viewBox="0 0 240 130" style={{ width: "100%", maxWidth: 236, height: "auto" }} role="img" aria-label={`${title}: ${readout}`}>
          {arcs.map((arc, idx) => (
            <path
              key={idx}
              d={arc.d}
              fill={arc.isFilled ? accent : "var(--uc-track)"}
              opacity={arc.opacity}
              style={{ transition: "fill 280ms var(--uc-ease), opacity 280ms var(--uc-ease)" }}
            />
          ))}
          <text
            x="120"
            y="96"
            textAnchor="middle"
            fontSize="25"
            fontWeight="600"
            fill="var(--uc-ink)"
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            {readout}
          </text>
          {valueLabel && (
            <text x="120" y="114" textAnchor="middle" fontSize="12" fill="var(--uc-ink-3)">
              {valueLabel}
            </text>
          )}
        </svg>
      </div>

      {(minLabel || maxLabel) && (
        <div className="uc-row-between uc-xs uc-faint uc-tabular">
          <span>{minLabel ?? ""}</span>
          <span>{maxLabel ?? ""}</span>
        </div>
      )}
    </section>
  );
}
