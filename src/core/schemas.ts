import { z } from "zod";
import { CARD_HUES, CARD_TONES } from "./types.js";

const HueEnum = z.enum(CARD_HUES);
const ToneEnum = z.enum(CARD_TONES);

export const SafeHue = z.preprocess((v) => {
  if (typeof v !== "string") return undefined;
  const k = v.trim().toLowerCase();
  return (CARD_HUES as readonly string[]).includes(k) ? k : undefined;
}, HueEnum.optional());

export const SafeTone = z.preprocess((v) => {
  if (typeof v !== "string") return undefined;
  const k = v.trim().toLowerCase();
  return (CARD_TONES as readonly string[]).includes(k) ? k : undefined;
}, ToneEnum.optional());

const CoercedText = (max: number) =>
  z.preprocess(
    (v) => {
      if (typeof v === "number" && Number.isFinite(v)) return String(v);
      if (typeof v === "string") return v.replace(/\r\n?/g, "\n").trim().slice(0, max);
      return "";
    },
    z.string().min(1).max(max),
  );

const OptText = (max: number) =>
  z.preprocess((v) => {
    if (typeof v === "number" && Number.isFinite(v)) return String(v).slice(0, max);
    if (typeof v === "string") {
      const s = v.replace(/\r\n?/g, "\n").trim().slice(0, max);
      return s || undefined;
    }
    return undefined;
  }, z.string().max(max).optional());

const SafeExternalUrl = z.preprocess((v) => {
  if (typeof v !== "string") return undefined;
  const trimmed = v.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:" || parsed.protocol === "mailto:") {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}, z.string().max(512).optional());

const FiniteNum = z.preprocess((v) => {
  if (typeof v === "number") return Number.isFinite(v) ? v : Number.NaN;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v.trim().replace(/,/g, ""));
    return Number.isFinite(n) ? n : Number.NaN;
  }
  return Number.NaN;
}, z.number().finite());

const OptFiniteNum = z.preprocess((v) => {
  if (v === undefined || v === null || v === "") return undefined;
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v.trim().replace(/,/g, ""));
    return Number.isFinite(n) ? n : undefined;
  }
  return undefined;
}, z.number().finite().optional());

// =========================================================================
// 1. ChangeSummary
// =========================================================================
export const ChangeSummaryMetricSchema = z.object({
  label: CoercedText(60),
  value: CoercedText(40),
  numericValue: OptFiniteNum,
  unit: OptText(16),
  delta: OptText(28),
  trend: z.enum(["up", "down", "flat"]).optional(),
  tone: SafeTone,
});

export const ChangeSummaryGoalSchema = z.object({
  label: CoercedText(80),
  current: FiniteNum,
  target: FiniteNum.refine((n) => n > 0, "Goal target must be > 0"),
  currentLabel: OptText(32),
  targetLabel: OptText(32),
  ticks: z.number().int().min(12).max(60).optional(),
  tone: SafeTone,
});

export const ChangeSummaryRowSchema = z.object({
  label: CoercedText(90),
  prev: OptText(36),
  curr: CoercedText(36),
  delta: OptText(32),
  tone: SafeTone,
  note: OptText(160),
});

export const ChangeSummaryPropsSchema = z.object({
  title: CoercedText(100),
  subtitle: OptText(140),
  spokenSummary: OptText(260),
  metrics: z.array(ChangeSummaryMetricSchema).min(1).max(4).optional(),
  goal: ChangeSummaryGoalSchema.optional(),
  rows: z.array(ChangeSummaryRowSchema).max(16).optional(),
  filterable: z.boolean().optional(),
});

// =========================================================================
// 2. RecommendationCard
// =========================================================================
export const RecommendationOptionSchema = z.object({
  id: CoercedText(48),
  label: CoercedText(60),
  cost: OptText(36),
  confidence: z.number().min(0).max(100).optional(),
  summary: CoercedText(280),
  pros: z.array(CoercedText(120)).max(6).optional(),
  tradeoff: OptText(180),
  ctaLabel: OptText(48),
});

export const RecommendationCardPropsSchema = z.object({
  cardId: OptText(64),
  title: CoercedText(100),
  subtitle: OptText(140),
  recommendedId: CoercedText(48),
  options: z.array(RecommendationOptionSchema).min(1).max(5),
  footerNote: OptText(140),
  committedOptionId: OptText(48),
});

// =========================================================================
// 3. DecisionCard
// =========================================================================
export const DecisionFieldSchema = z.object({
  id: CoercedText(48),
  kind: z.enum(["choice", "date", "date_range", "tags", "checkbox_group", "switch", "text"]),
  label: CoercedText(80),
  description: OptText(140),
  options: z
    .array(
      z.union([
        CoercedText(64),
        z.object({
          id: CoercedText(48),
          label: CoercedText(64),
        }),
      ]),
    )
    .max(12)
    .optional(),
  defaultValue: z
    .union([
      z.string().max(240),
      z.boolean(),
      z.array(z.string().max(64)).max(12),
      z.object({
        start: OptText(32),
        end: OptText(32),
      }),
    ])
    .optional(),
  placeholder: OptText(80),
  startLabel: OptText(40),
  endLabel: OptText(40),
});

export const DecisionCardPropsSchema = z.object({
  cardId: OptText(64),
  title: CoercedText(100),
  subtitle: OptText(160),
  submitLabel: OptText(48),
  fields: z.array(DecisionFieldSchema).min(1).max(10),
  committedSummary: OptText(240),
  committedDetail: OptText(240),
});

// =========================================================================
// 4. DraftCard
// =========================================================================
export const DraftToneSchema = z.object({
  id: CoercedText(32),
  label: CoercedText(32),
  body: CoercedText(4000),
});

export const DraftCardPropsSchema = z.object({
  cardId: OptText(64),
  preset: z.enum(["email", "message", "event", "note"]).optional(),
  title: OptText(100),
  to: z.array(CoercedText(120)).max(10).optional(),
  subject: OptText(180),
  body: CoercedText(4000),
  tones: z.array(DraftToneSchema).max(4).optional(),
  activeTone: OptText(32),
  attachments: z.array(CoercedText(120)).max(8).optional(),
  securityNote: OptText(160),
  sendLabel: OptText(48),
  committed: z.boolean().optional(),
});

// =========================================================================
// 5. ProgressTracker
// =========================================================================
export const ProgressItemSchema = z.object({
  id: CoercedText(48),
  title: CoercedText(140),
  meta: OptText(48),
  done: z.boolean(),
});

export const ProgressTrackerPropsSchema = z.object({
  cardId: OptText(64),
  title: CoercedText(100),
  subtitle: OptText(140),
  interactive: z.boolean().optional(),
  items: z.array(ProgressItemSchema).min(1).max(20),
});

// =========================================================================
// 6. CitedAnswer
// =========================================================================
export const CitedSegmentSchema = z.object({
  text: CoercedText(500),
  sourceIds: z.array(z.number().int().min(1).max(20)).max(5).optional(),
});

export const CitedSourceSchema = z.object({
  id: z.number().int().min(1).max(20),
  title: CoercedText(120),
  meta: OptText(60),
  quote: CoercedText(500),
  url: SafeExternalUrl,
});

export const CitedAnswerPropsSchema = z.object({
  title: OptText(100),
  segments: z.array(CitedSegmentSchema).min(1).max(20),
  sources: z.array(CitedSourceSchema).min(1).max(12),
});

// =========================================================================
// 7. ReviewThread
// =========================================================================
export const ReviewCommentSchema = z.object({
  author: CoercedText(64),
  role: z.enum(["assistant", "user"]).optional(),
  text: CoercedText(600),
  detail: OptText(300),
});

export const ReviewThreadPropsSchema = z.object({
  cardId: OptText(64),
  anchor: CoercedText(120),
  excerpt: CoercedText(500),
  status: z.enum(["open", "accepted", "dismissed"]).optional(),
  allowReply: z.boolean().optional(),
  acceptLabel: OptText(48),
  reopenLabel: OptText(48),
  comments: z.array(ReviewCommentSchema).min(1).max(12),
});

// =========================================================================
// 8. RadialGauge
// =========================================================================
export const RadialGaugePropsSchema = z.object({
  title: CoercedText(100),
  subtitle: OptText(120),
  value: FiniteNum.refine((n) => n >= 0 && n <= 100, "Gauge value must be between 0 and 100"),
  displayValue: OptText(24),
  valueLabel: OptText(48),
  summaryBadge: OptText(40),
  minLabel: OptText(24),
  maxLabel: OptText(24),
  segments: z.number().int().min(8).max(24).optional(),
  hue: SafeHue,
  tone: SafeTone,
});

// =========================================================================
// 9. ComparisonBars
// =========================================================================
export const ComparisonBarItemSchema = z.object({
  label: CoercedText(36),
  value: FiniteNum.refine((n) => n >= 0, "Bar value must be >= 0"),
  displayValue: OptText(24),
  highlight: z.boolean().optional(),
});

export const ComparisonBarsPropsSchema = z.object({
  title: CoercedText(100),
  subtitle: OptText(120),
  headlineValue: OptText(32),
  headlineUnit: OptText(16),
  delta: OptText(36),
  deltaTone: SafeTone,
  items: z.array(ComparisonBarItemSchema).min(2).max(8),
  hue: SafeHue,
});

export const RESPONSE_CARD_SCHEMAS = {
  ChangeSummary: ChangeSummaryPropsSchema,
  RecommendationCard: RecommendationCardPropsSchema,
  DecisionCard: DecisionCardPropsSchema,
  DraftCard: DraftCardPropsSchema,
  ProgressTracker: ProgressTrackerPropsSchema,
  CitedAnswer: CitedAnswerPropsSchema,
  ReviewThread: ReviewThreadPropsSchema,
  RadialGauge: RadialGaugePropsSchema,
  ComparisonBars: ComparisonBarsPropsSchema,
} as const;

export type ChangeSummaryProps = z.infer<typeof ChangeSummaryPropsSchema>;
export type RecommendationCardProps = z.infer<typeof RecommendationCardPropsSchema>;
export type DecisionCardProps = z.infer<typeof DecisionCardPropsSchema>;
export type DraftCardProps = z.infer<typeof DraftCardPropsSchema>;
export type ProgressTrackerProps = z.infer<typeof ProgressTrackerPropsSchema>;
export type CitedAnswerProps = z.infer<typeof CitedAnswerPropsSchema>;
export type ReviewThreadProps = z.infer<typeof ReviewThreadPropsSchema>;
export type RadialGaugeProps = z.infer<typeof RadialGaugePropsSchema>;
export type ComparisonBarsProps = z.infer<typeof ComparisonBarsPropsSchema>;

export interface ResponseCardPropsMap {
  ChangeSummary: ChangeSummaryProps;
  RecommendationCard: RecommendationCardProps;
  DecisionCard: DecisionCardProps;
  DraftCard: DraftCardProps;
  ProgressTracker: ProgressTrackerProps;
  CitedAnswer: CitedAnswerProps;
  ReviewThread: ReviewThreadProps;
  RadialGauge: RadialGaugeProps;
  ComparisonBars: ComparisonBarsProps;
}
