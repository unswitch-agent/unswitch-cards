export const CARD_HUES = ["blue", "emerald", "amber", "rose", "violet", "teal", "slate"] as const;
export type CardHue = (typeof CARD_HUES)[number];

export const CARD_TONES = ["neutral", "accent", "ok", "warn", "bad"] as const;
export type CardTone = (typeof CARD_TONES)[number];

export const CARD_SURFACES = ["inline", "panel", "voice", "print"] as const;
export type CardSurface = (typeof CARD_SURFACES)[number];

export type CardCategory = "quantitative" | "interactive" | "review" | "progress";

export type ResponseCardName =
  | "ChangeSummary"
  | "RecommendationCard"
  | "DecisionCard"
  | "DraftCard"
  | "ProgressTracker"
  | "CitedAnswer"
  | "ReviewThread"
  | "RadialGauge"
  | "ComparisonBars";

export const RESPONSE_CARD_NAMES: readonly ResponseCardName[] = [
  "ChangeSummary",
  "RecommendationCard",
  "DecisionCard",
  "DraftCard",
  "ProgressTracker",
  "CitedAnswer",
  "ReviewThread",
  "RadialGauge",
  "ComparisonBars",
] as const;

export type DraftPreset = "email" | "message" | "event" | "note";

export type CardIntent =
  | {
      kind: "reply";
      cardId?: string;
      text: string;
      values?: Record<string, unknown>;
    }
  | {
      kind: "submit_draft";
      cardId?: string;
      draftKind: DraftPreset;
      payload: {
        to?: string[];
        subject?: string;
        body: string;
        attachments?: string[];
        tone?: string;
      };
    }
  | {
      kind: "copy";
      cardId?: string;
      content: string;
    }
  | {
      kind: "open_url";
      cardId?: string;
      url: string;
    }
  | {
      kind: "feedback";
      messageId?: string;
      rating: "up" | "down";
      reason?: string;
    }
  | {
      kind: "regenerate";
      messageId?: string;
    }
  | {
      kind: "speak";
      messageId?: string;
      active: boolean;
    }
  | {
      kind: "navigate";
      target: string;
    };

export interface CardStrings {
  all: string;
  improved: string;
  watch: string;
  recommended: string;
  strengths: string;
  tradeoff: string;
  fitScore: string;
  selectionSent: string;
  change: string;
  repliesInChat: string;
  useOption: string;
  preferencesSubmitted: string;
  edit: string;
  continueLabel: string;
  addTagPlaceholder: string;
  toLabel: string;
  subjectLabel: string;
  copy: string;
  copied: string;
  reviewAndSend: string;
  sentToApproval: string;
  reEdit: string;
  approvalNote: string;
  completeNext: string;
  reset: string;
  completeCount: string;
  needsReview: string;
  redlineQueued: string;
  dismissed: string;
  acceptRedline: string;
  reopen: string;
  sourceNote: string;
  finding: string;
  addNotePlaceholder: string;
  reply: string;
  readAloud: string;
  stop: string;
  retry: string;
  helpful: string;
  notHelpful: string;
  whatMissed: string;
}

export const DEFAULT_CARD_STRINGS: CardStrings = {
  all: "All",
  improved: "Improved",
  watch: "Watch",
  recommended: "Recommended",
  strengths: "Strengths",
  tradeoff: "Tradeoff",
  fitScore: "fit",
  selectionSent: "Selection sent to assistant",
  change: "Change",
  repliesInChat: "Replies in chat without applying changes directly",
  useOption: "Use",
  preferencesSubmitted: "Preferences submitted",
  edit: "Edit",
  continueLabel: "Continue",
  addTagPlaceholder: "Add item + Enter…",
  toLabel: "To",
  subjectLabel: "Subject",
  copy: "Copy",
  copied: "Copied",
  reviewAndSend: "Review & Send",
  sentToApproval: "Sent to approval review",
  reEdit: "Re-edit",
  approvalNote: "Reviewed by approval gate before sending",
  completeNext: "Complete next",
  reset: "Reset",
  completeCount: "complete",
  needsReview: "Needs review",
  redlineQueued: "Redline queued",
  dismissed: "Dismissed",
  acceptRedline: "Accept redline",
  reopen: "Reopen",
  sourceNote: "Source note",
  finding: "Finding",
  addNotePlaceholder: "Add a note…",
  reply: "Reply",
  readAloud: "Read aloud",
  stop: "Stop",
  retry: "Retry",
  helpful: "Helpful",
  notHelpful: "Not helpful",
  whatMissed: "What missed?",
};
