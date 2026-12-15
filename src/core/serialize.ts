import type {
  ChangeSummaryProps,
  CitedAnswerProps,
  ComparisonBarsProps,
  DecisionCardProps,
  DraftCardProps,
  ProgressTrackerProps,
  RadialGaugeProps,
  RecommendationCardProps,
  ResponseCardPropsMap,
  ReviewThreadProps,
} from "./schemas.js";
import type { CardHue, ResponseCardName } from "./types.js";

function cleanLine(value: string): string {
  return value.replace(/[\r\n\u2028\u2029]+/g, " ").trim();
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const LIGHT_HUE_HEX: Record<CardHue, string> = {
  blue: "#1f6feb",
  emerald: "#0a7a56",
  amber: "#9a5b04",
  rose: "#bf2d32",
  violet: "#6d28d9",
  teal: "#0f766e",
  slate: "#475569",
};

/** Deterministic portable Markdown serialization for copy, export, and plain-text bridges. */
export function cardToMarkdown<K extends ResponseCardName>(type: K, props: ResponseCardPropsMap[K]): string {
  switch (type) {
    case "ChangeSummary": {
      const p = props as ChangeSummaryProps;
      const out: string[] = [`### ${cleanLine(p.title)}${p.subtitle ? ` (${cleanLine(p.subtitle)})` : ""}`];
      if (p.metrics?.length) {
        for (const m of p.metrics) {
          const val = `${cleanLine(m.value)}${m.unit ? ` ${cleanLine(m.unit)}` : ""}`;
          out.push(`- **${cleanLine(m.label)}:** ${val}${m.delta ? ` (${cleanLine(m.delta)})` : ""}`);
        }
      }
      if (p.goal) {
        const pct = Math.round(Math.min(100, Math.max(0, (p.goal.current / p.goal.target) * 100)));
        const cur = p.goal.currentLabel ?? String(p.goal.current);
        const tgt = p.goal.targetLabel ?? String(p.goal.target);
        out.push(`- **${cleanLine(p.goal.label)}:** ${cleanLine(cur)} / ${cleanLine(tgt)} (${pct}%)`);
      }
      if (p.rows?.length) {
        out.push("", "| Metric | Before | Now | Delta |", "| --- | --- | --- | --- |");
        for (const r of p.rows) {
          out.push(`| ${cleanLine(r.label)} | ${cleanLine(r.prev ?? "—")} | ${cleanLine(r.curr)} | ${cleanLine(r.delta ?? "—")} |`);
        }
      }
      return out.join("\n");
    }

    case "RecommendationCard": {
      const p = props as RecommendationCardProps;
      const rec = p.options.find((o) => o.id === p.recommendedId) ?? p.options[0];
      const out: string[] = [
        `### ${cleanLine(p.title)}`,
        `**Recommended:** ${cleanLine(rec.label)}${rec.cost ? ` (${cleanLine(rec.cost)})` : ""}${rec.confidence !== undefined ? ` · ${Math.round(rec.confidence)}% fit` : ""}`,
        cleanLine(rec.summary),
      ];
      if (rec.pros?.length) {
        for (const pro of rec.pros) out.push(`- ${cleanLine(pro)}`);
      }
      if (rec.tradeoff) out.push(`- *Tradeoff:* ${cleanLine(rec.tradeoff)}`);
      const others = p.options.filter((o) => o.id !== rec.id);
      if (others.length) {
        out.push(`- *Alternatives:* ${others.map((o) => `${cleanLine(o.label)}${o.cost ? ` (${cleanLine(o.cost)})` : ""}`).join(", ")}`);
      }
      return out.join("\n");
    }

    case "DecisionCard": {
      const p = props as DecisionCardProps;
      const out: string[] = [`### ${cleanLine(p.title)}`];
      if (p.subtitle) out.push(cleanLine(p.subtitle));
      if (p.committedSummary) {
        out.push(`- **Submitted:** ${cleanLine(p.committedSummary)}`);
        return out.join("\n");
      }
      for (const f of p.fields) {
        const opts = f.options?.map((o) => (typeof o === "string" ? cleanLine(o) : cleanLine(o.label))).join(" / ");
        out.push(`- **${cleanLine(f.label)}**${opts ? `: ${opts}` : ""}`);
      }
      return out.join("\n");
    }

    case "DraftCard": {
      const p = props as DraftCardProps;
      const out: string[] = [`### ${cleanLine(p.title ?? "Draft")}`];
      if (p.to?.length) out.push(`- **To:** ${p.to.map(cleanLine).join(", ")}`);
      if (p.subject) out.push(`- **Subject:** ${cleanLine(p.subject)}`);
      if (p.attachments?.length) out.push(`- **Attachments:** ${p.attachments.map(cleanLine).join(", ")}`);
      out.push("", p.body.trim());
      return out.join("\n");
    }

    case "ProgressTracker": {
      const p = props as ProgressTrackerProps;
      const done = p.items.filter((i) => i.done).length;
      const pct = Math.round((done / p.items.length) * 100);
      const out: string[] = [`### ${cleanLine(p.title)} (${done}/${p.items.length} · ${pct}%)`];
      for (const item of p.items) {
        out.push(`- [${item.done ? "x" : " "}] ${cleanLine(item.title)}${item.meta ? ` *(${cleanLine(item.meta)})*` : ""}`);
      }
      return out.join("\n");
    }

    case "CitedAnswer": {
      const p = props as CitedAnswerProps;
      const out: string[] = [];
      if (p.title) out.push(`### ${cleanLine(p.title)}`);
      const body = p.segments
        .map((seg) => {
          const cites = seg.sourceIds?.length ? ` ${seg.sourceIds.map((id) => `[${id}]`).join("")}` : "";
          return `${cleanLine(seg.text)}${cites}`;
        })
        .join(" ");
      out.push(body, "");
      for (const src of p.sources) {
        out.push(`${src.id}. **${cleanLine(src.title)}**${src.meta ? ` (${cleanLine(src.meta)})` : ""} — “${cleanLine(src.quote)}”`);
      }
      return out.join("\n");
    }

    case "ReviewThread": {
      const p = props as ReviewThreadProps;
      const out: string[] = [
        `### ${cleanLine(p.anchor)} (${p.status ?? "open"})`,
        `> ${cleanLine(p.excerpt)}`,
        "",
      ];
      for (const c of p.comments) {
        out.push(`- **${cleanLine(c.author)}:** ${cleanLine(c.text)}`);
      }
      return out.join("\n");
    }

    case "RadialGauge": {
      const p = props as RadialGaugeProps;
      const display = p.displayValue ?? `${Math.round(p.value * 10) / 10}%`;
      return `### ${cleanLine(p.title)}\n- **${cleanLine(display)}**${p.summaryBadge ? ` (${cleanLine(p.summaryBadge)})` : ""}${p.valueLabel ? ` — ${cleanLine(p.valueLabel)}` : ""}`;
    }

    case "ComparisonBars": {
      const p = props as ComparisonBarsProps;
      const out: string[] = [`### ${cleanLine(p.title)}`];
      if (p.headlineValue) {
        out.push(`- **Total:** ${cleanLine(p.headlineValue)}${p.headlineUnit ? ` ${cleanLine(p.headlineUnit)}` : ""}${p.delta ? ` (${cleanLine(p.delta)})` : ""}`);
      }
      for (const item of p.items) {
        out.push(`- ${cleanLine(item.label)}: ${cleanLine(item.displayValue ?? String(item.value))}${item.highlight ? " *(highest)*" : ""}`);
      }
      return out.join("\n");
    }
  }
}

/** Concise 1–2 sentence takeaway suitable for Voice Mode TTS. */
export function cardToSpokenSummary<K extends ResponseCardName>(type: K, props: ResponseCardPropsMap[K]): string {
  switch (type) {
    case "ChangeSummary": {
      const p = props as ChangeSummaryProps;
      if (p.spokenSummary) return cleanLine(p.spokenSummary);
      const top = p.metrics?.[0];
      return top
        ? `${cleanLine(p.title)}: ${cleanLine(top.label)} is ${cleanLine(top.value)}${top.unit ? ` ${cleanLine(top.unit)}` : ""}${top.delta ? ` (${cleanLine(top.delta)})` : ""}.`
        : `${cleanLine(p.title)} is ready on screen.`;
    }
    case "RecommendationCard": {
      const p = props as RecommendationCardProps;
      const rec = p.options.find((o) => o.id === p.recommendedId) ?? p.options[0];
      return `I recommend ${cleanLine(rec.label)}${rec.cost ? ` at ${cleanLine(rec.cost)}` : ""}. ${cleanLine(rec.summary)}`;
    }
    case "DecisionCard": {
      const p = props as DecisionCardProps;
      return `${cleanLine(p.title)} is on screen with ${p.fields.length} quick choices — tell me your preferences or select them on screen.`;
    }
    case "DraftCard": {
      const p = props as DraftCardProps;
      return `Your ${p.preset ?? "email"} draft${p.subject ? ` "${cleanLine(p.subject)}"` : ""} is ready to review on screen.`;
    }
    case "ProgressTracker": {
      const p = props as ProgressTrackerProps;
      const done = p.items.filter((i) => i.done).length;
      return `${cleanLine(p.title)}: ${done} of ${p.items.length} milestones are complete.`;
    }
    case "CitedAnswer": {
      const p = props as CitedAnswerProps;
      return `${cleanLine(p.title ?? "Summary")} is shown on screen with ${p.sources.length} linked sources.`;
    }
    case "ReviewThread": {
      const p = props as ReviewThreadProps;
      return `Flagged ${cleanLine(p.anchor)} on screen with ${p.comments.length} review ${p.comments.length === 1 ? "note" : "notes"}.`;
    }
    case "RadialGauge": {
      const p = props as RadialGaugeProps;
      return `${cleanLine(p.title)} is at ${cleanLine(p.displayValue ?? `${Math.round(p.value)}%`)}.`;
    }
    case "ComparisonBars": {
      const p = props as ComparisonBarsProps;
      const top = [...p.items].sort((a, b) => b.value - a.value)[0];
      return `${cleanLine(p.title)}: ${top ? `${cleanLine(top.label)} leads at ${cleanLine(top.displayValue ?? String(top.value))}.` : "comparison ready on screen."}`;
    }
  }
}

/** Standalone light-theme vector SVG serializer for RadialGauge (Markdown+SVG / PDF export). */
export function radialGaugeToSvg(props: RadialGaugeProps): string {
  const segs = props.segments ?? 16;
  const filled = Math.round((Math.min(100, Math.max(0, props.value)) / 100) * segs);
  const accent = LIGHT_HUE_HEX[props.hue ?? "blue"];
  const cx = 120;
  const cy = 112;
  const rOut = 92;
  const rIn = 66;
  const startDeg = 182;
  const endDeg = -2;
  const step = (endDeg - startDeg) / segs;
  const gap = 2.6;
  const polar = (r: number, deg: number): [number, number] => [
    cx + r * Math.cos((deg * Math.PI) / 180),
    cy - r * Math.sin((deg * Math.PI) / 180),
  ];

  const paths: string[] = [];
  for (let i = 0; i < segs; i++) {
    const a1 = startDeg + i * step - gap / 2;
    const a2 = startDeg + (i + 1) * step + gap / 2;
    const [x1, y1] = polar(rOut, a1);
    const [x2, y2] = polar(rOut, a2);
    const [x3, y3] = polar(rIn, a2);
    const [x4, y4] = polar(rIn, a1);
    const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${rOut} ${rOut} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)} L ${x3.toFixed(1)} ${y3.toFixed(1)} A ${rIn} ${rIn} 0 0 0 ${x4.toFixed(1)} ${y4.toFixed(1)} Z`;
    const fill = i < filled ? accent : "#e2e8f0";
    const op = i < filled ? (0.58 + ((i + 1) / Math.max(1, filled)) * 0.42).toFixed(2) : "1";
    paths.push(`<path d="${d}" fill="${fill}" opacity="${op}"/>`);
  }

  const display = escapeXml(props.displayValue ?? `${Math.round(props.value * 10) / 10}%`);
  const sub = escapeXml(props.valueLabel ?? props.title);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 132" width="240" height="132" style="background:#ffffff;font-family:Inter,-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif">` +
    paths.join("") +
    `<text x="120" y="96" text-anchor="middle" font-size="25" font-weight="600" fill="#10213c">${display}</text>` +
    `<text x="120" y="114" text-anchor="middle" font-size="12" fill="#64748b">${sub}</text>` +
    `</svg>`
  );
}

/** Standalone light-theme vector SVG serializer for ComparisonBars (Markdown+SVG / PDF export). */
export function comparisonBarsToSvg(props: ComparisonBarsProps): string {
  const accent = LIGHT_HUE_HEX[props.hue ?? "blue"];
  const max = Math.max(...props.items.map((i) => i.value), 1);
  const colW = 72;
  const gap = 16;
  const padX = 20;
  const width = padX * 2 + props.items.length * colW + Math.max(0, props.items.length - 1) * gap;
  const height = 168;
  const baseBottom = 136;
  const maxBarH = 88;

  const cols = props.items
    .map((item, idx) => {
      const x = padX + idx * (colW + gap);
      const h = Math.max(12, Math.round((item.value / max) * maxBarH));
      const y = baseBottom - h;
      const valText = escapeXml(item.displayValue ?? String(item.value));
      const labelText = escapeXml(item.label.slice(0, 12));
      const fill = item.highlight ? accent : "url(#uc-hatch)";
      const stroke = item.highlight ? accent : "#cbd5e1";
      return (
        `<text x="${x + colW / 2}" y="${y - 8}" text-anchor="middle" font-size="12" font-weight="${item.highlight ? "600" : "500"}" fill="${item.highlight ? accent : "#64748b"}">${valText}</text>` +
        `<rect x="${x}" y="${y}" width="${colW}" height="${h}" rx="3" fill="${fill}" stroke="${stroke}" stroke-width="1"/>` +
        `<text x="${x + colW / 2}" y="${baseBottom + 18}" text-anchor="middle" font-size="12" font-weight="${item.highlight ? "600" : "500"}" fill="#10213c">${labelText}</text>`
      );
    })
    .join("");

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" style="background:#ffffff;font-family:Inter,-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif">` +
    `<defs><pattern id="uc-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect width="7" height="7" fill="#f8fafc"/><line x1="0" y1="0" x2="0" y2="7" stroke="#cbd5e1" stroke-width="2.5"/></pattern></defs>` +
    cols +
    `</svg>`
  );
}
