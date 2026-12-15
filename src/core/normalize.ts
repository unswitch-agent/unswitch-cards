import { CARD_CATALOG_META } from "./registry.js";
import { RESPONSE_CARD_SCHEMAS, type ResponseCardPropsMap } from "./schemas.js";
import type { ResponseCardName } from "./types.js";

const ALIAS_MAP = new Map<string, ResponseCardName>();
for (const entry of Object.values(CARD_CATALOG_META)) {
  ALIAS_MAP.set(entry.name.toLowerCase(), entry.name);
  for (const alias of entry.aliases) {
    ALIAS_MAP.set(alias.toLowerCase(), entry.name);
  }
}

export function resolveCardName(raw: string): ResponseCardName | null {
  if (Object.hasOwn(RESPONSE_CARD_SCHEMAS, raw)) return raw as ResponseCardName;
  const normalized = raw.trim().toLowerCase();
  return ALIAS_MAP.get(normalized) ?? null;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Coerces common LLM prop naming variations before strict Zod validation. */
export function normalizeCardProps(type: ResponseCardName, raw: Record<string, unknown>): Record<string, unknown> {
  const p: Record<string, unknown> = { ...raw };

  if (type === "ChangeSummary") {
    if (!p.subtitle && typeof p.period === "string") p.subtitle = p.period;
    if (!p.metrics && Array.isArray(p.kpis)) p.metrics = p.kpis;
    if (!p.rows && Array.isArray(p.changes)) p.rows = p.changes;
    if (!p.rows && Array.isArray(p.items)) p.rows = p.items;
  }

  if (type === "RecommendationCard") {
    if (!p.options && Array.isArray(p.alternatives)) p.options = p.alternatives;
    if (!p.recommendedId && Array.isArray(p.options)) {
      const firstRec = p.options.find((o) => isRecord(o) && o.recommended === true && typeof o.id === "string");
      const first = p.options[0];
      if (isRecord(firstRec) && typeof firstRec.id === "string") p.recommendedId = firstRec.id;
      else if (isRecord(first) && typeof first.id === "string") p.recommendedId = first.id;
    }
  }

  if (type === "DecisionCard") {
    if (!p.fields && Array.isArray(p.questions)) p.fields = p.questions;
    if (Array.isArray(p.fields)) {
      p.fields = p.fields.map((f, idx) => {
        if (!isRecord(f)) return f;
        const copy: Record<string, unknown> = { ...f };
        if (!copy.id) copy.id = `field_${idx + 1}`;
        if (!copy.kind && typeof copy.type === "string") copy.kind = copy.type;
        if (copy.kind === "select" || copy.kind === "radio") copy.kind = "choice";
        if (copy.kind === "checkbox" || copy.kind === "checkboxes" || copy.kind === "multi_choice") copy.kind = "checkbox_group";
        if (copy.kind === "toggle" || copy.kind === "boolean") copy.kind = "switch";
        return copy;
      });
    }
  }

  if (type === "DraftCard") {
    if (typeof p.to === "string" && p.to.trim()) p.to = p.to.split(",").map((s) => s.trim()).filter(Boolean);
    if (!p.to && Array.isArray(p.recipients)) p.to = p.recipients;
    if (!p.body && typeof p.content === "string") p.body = p.content;
  }

  if (type === "ProgressTracker") {
    if (!p.items && Array.isArray(p.steps)) p.items = p.steps;
    if (Array.isArray(p.items)) {
      p.items = p.items.map((item, idx) => {
        if (!isRecord(item)) return item;
        const copy: Record<string, unknown> = { ...item };
        if (!copy.id) copy.id = `step_${idx + 1}`;
        if (!copy.title && typeof copy.label === "string") copy.title = copy.label;
        if (typeof copy.done !== "boolean") {
          copy.done = copy.status === "done" || copy.status === "completed" || copy.completed === true;
        }
        return copy;
      });
    }
  }

  if (type === "ReviewThread") {
    if (!p.anchor && typeof p.title === "string") p.anchor = p.title;
    if (!p.excerpt && typeof p.quote === "string") p.excerpt = p.quote;
    if (!p.comments && Array.isArray(p.replies)) p.comments = p.replies;
  }

  if (type === "RadialGauge") {
    if (p.value === undefined && typeof p.percent === "number") p.value = p.percent;
    if (p.value === undefined && typeof p.percentage === "number") p.value = p.percentage;
  }

  if (type === "ComparisonBars") {
    if (!p.items && Array.isArray(p.bars)) p.items = p.bars;
  }

  return p;
}

export type ValidatedCard = {
  [K in ResponseCardName]: {
    type: K;
    props: ResponseCardPropsMap[K];
  };
}[ResponseCardName];

export function validateCard(input: unknown): ValidatedCard {
  if (!isRecord(input) || typeof input.type !== "string") {
    throw new Error('Card spec must be an object with `{ type: "<CardName>", props: { ... } }`.');
  }
  const resolved = resolveCardName(input.type);
  if (!resolved) {
    const allowed = Object.keys(RESPONSE_CARD_SCHEMAS).join(", ");
    throw new Error(`Unknown card type "${input.type}". Allowed cards: ${allowed}.`);
  }
  const rawProps = isRecord(input.props) ? input.props : {};
  const normalized = normalizeCardProps(resolved, rawProps);
  const schema = RESPONSE_CARD_SCHEMAS[resolved];
  const parsed = schema.safeParse(normalized);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .slice(0, 4)
      .map((i) => `${i.path.join(".") || "props"}: ${i.message}`)
      .join("; ");
    throw new Error(`Invalid props for ${resolved}: ${detail}`);
  }
  return { type: resolved, props: parsed.data } as ValidatedCard;
}
