import type { CardCategory, ResponseCardName } from "./types.js";

export interface CardCatalogEntry {
  name: ResponseCardName;
  category: CardCategory;
  interactive: boolean;
  description: string;
  whenToUse: string;
  whenNotToUse: string;
  aliases: readonly string[];
  example: Record<string, unknown>;
}

export const CARD_CATALOG_META: Record<ResponseCardName, CardCatalogEntry> = {
  ChangeSummary: {
    name: "ChangeSummary",
    category: "quantitative",
    interactive: false,
    description:
      "Period-over-period or since-last-run change briefing with a hairline KPI strip, optional squared tick-meter goal bar, and filterable before/after delta rows.",
    whenToUse:
      "Reporting what moved since last week, last run, or a baseline (ops pulses, weekly reviews, spend deltas, metric changes).",
    whenNotToUse: "Static prose summaries or lists with no meaningful before/after change.",
    aliases: ["changesummary", "change-summary", "change_summary", "delta-summary", "diff-summary"],
    example: {
      type: "ChangeSummary",
      props: {
        title: "Weekly Operations Pulse",
        subtitle: "Dec 7 → Dec 14",
        metrics: [
          { label: "Active Users", value: "14,820", numericValue: 14820, delta: "+18.4%", trend: "up", tone: "ok" },
          { label: "P95 Latency", value: "218", numericValue: 218, unit: "ms", delta: "−142 ms", trend: "down", tone: "ok" },
        ],
        goal: { label: "Revenue progress", current: 17000, target: 25000, currentLabel: "$17.0k", targetLabel: "$25k" },
        rows: [
          { label: "Trial → Paid", prev: "6.1%", curr: "7.4%", delta: "+1.3 pts", tone: "ok", note: "Day-3 onboarding lift" },
        ],
      },
    },
  },

  RecommendationCard: {
    name: "RecommendationCard",
    category: "interactive",
    interactive: true,
    description:
      "Ranked recommendation with confidence fit bar, switchable alternatives, strengths/tradeoffs, and a one-click selection button that replies in chat.",
    whenToUse:
      "Recommending one primary option among 2–4 concrete alternatives (plans, vendors, architectures, schedules) where comparing tradeoffs helps the user decide.",
    whenNotToUse: "Simple factual answers or single-option confirmations where a sentence is faster.",
    aliases: ["recommendationcard", "recommendation-card", "smart-recommendation", "smartrecommendation", "recommendation"],
    example: {
      type: "RecommendationCard",
      props: {
        title: "Database Tier Upgrade",
        recommendedId: "dedicated-m20",
        options: [
          {
            id: "dedicated-m20",
            label: "Dedicated M20",
            cost: "$195 / mo",
            confidence: 92,
            summary: "Eliminates noisy-neighbor latency spikes while staying under budget.",
            pros: ["Predictable P95 under 180 ms", "Zero-downtime migration"],
            tradeoff: "+$75/mo over shared tier",
          },
          {
            id: "stay-shared",
            label: "Stay on Shared",
            cost: "$120 / mo",
            confidence: 58,
            summary: "Lowest bill, but IOPS throttling continues during Monday jobs.",
            pros: ["No migration effort"],
            tradeoff: "P95 spikes above 650 ms",
          },
        ],
      },
    },
  },

  DecisionCard: {
    name: "DecisionCard",
    category: "interactive",
    interactive: true,
    description:
      "Structured multi-field input card supporting segmented choices, dates/date ranges, tag lists, rounded-square checkboxes, switches, and text inputs.",
    whenToUse:
      "Collecting 2+ structured inputs at once (dates, city/option picks, tags, toggles) before running a plan, booking, or multi-step workflow.",
    whenNotToUse: "A quick single yes/no question or open-ended brainstorming — ask in one line of plain text instead.",
    aliases: ["decisioncard", "decision-card", "decision-input", "decision-inbox", "form-card", "formcard", "input-card"],
    example: {
      type: "DecisionCard",
      props: {
        title: "Q1 Team Offsite Details",
        subtitle: "Confirm dates and scope to pull flights.",
        fields: [
          { id: "city", kind: "choice", label: "Location", options: ["Austin", "Lisbon", "Montreal"], defaultValue: "Lisbon" },
          { id: "dates", kind: "date_range", label: "Dates", defaultValue: { start: "2027-02-08", end: "2027-02-11" } },
          { id: "prep", kind: "checkbox_group", label: "Preparation", options: ["Hold flights", "Dietary needs"], defaultValue: ["Hold flights"] },
        ],
      },
    },
  },

  DraftCard: {
    name: "DraftCard",
    category: "interactive",
    interactive: true,
    description:
      "Reviewable email, message, or event draft with inline editing, tone switcher, recipient/attachment chips, and a Review & Send handoff into the host approval gate.",
    whenToUse:
      "Collaboratively drafting an email or message the user wants to tweak (recipients, subject, tone, wording) before handing off to send.",
    whenNotToUse: "When the user asked to send immediately with complete details (call the mail tool directly to show the approval gate) or for plain text snippets.",
    aliases: ["draftcard", "draft-card", "email-draft", "emaildraft", "message-draft"],
    example: {
      type: "DraftCard",
      props: {
        preset: "email",
        title: "Email Draft",
        to: ["alex.chen@example.com"],
        subject: "Re: Q4 Forecast Sign-Off",
        body: "Hi Alex,\n\nEverything looks solid on the Q4 forecast. Does Thursday at 10 AM PT work to finalize rollout?\n\nBest,\nJordan",
        tones: [
          { id: "warm", label: "Warm", body: "Hi Alex,\n\nThanks for sending the Q4 forecast — everything looks solid. Does Thursday at 10 AM PT work?\n\nBest,\nJordan" },
          { id: "direct", label: "Direct", body: "Hi Alex,\n\nQ4 forecast looks good. Can we lock rollout Thursday at 10 AM PT?\n\n— Jordan" },
        ],
      },
    },
  },

  ProgressTracker: {
    name: "ProgressTracker",
    category: "progress",
    interactive: true,
    description:
      "Precision segmented milestone rail paired with hairline checklist rows and draw-in check indicators.",
    whenToUse:
      "Showing multi-step project readiness, onboarding checklists, launch gates, or milestone completion.",
    whenNotToUse: "Short 2-item bulleted reminders that read faster in plain Markdown.",
    aliases: ["progresstracker", "progress-tracker", "checklist-card", "milestone-tracker"],
    example: {
      type: "ProgressTracker",
      props: {
        title: "Release v2.4 Readiness",
        items: [
          { id: "1", title: "Freeze schema & dry-run migration", meta: "Infra", done: true },
          { id: "2", title: "Sign off customer release notes", meta: "Product", done: false },
        ],
      },
    },
  },

  CitedAnswer: {
    name: "CitedAnswer",
    category: "review",
    interactive: false,
    description:
      "Source-linked findings prose where hovering or clicking inline numbered citations highlights the claim and expands the exact supporting quote.",
    whenToUse:
      "Research syntheses, compliance checks, or document Q&A where traceability to exact source quotes matters.",
    whenNotToUse: "General conversational replies without document or source citations.",
    aliases: ["citedanswer", "cited-answer", "source-answer", "citations-card"],
    example: {
      type: "CitedAnswer",
      props: {
        title: "Vendor Compliance Summary",
        segments: [
          { text: "Regional data residency is contractually guaranteed in EU-Central or US-West", sourceIds: [1] },
          { text: "and the latest SOC 2 Type II audit closed with zero exceptions.", sourceIds: [2] },
        ],
        sources: [
          { id: 1, title: "Security Addendum §4.1", meta: "PDF · p. 6", quote: "Workspace data is stored exclusively in the selected region." },
          { id: 2, title: "SOC 2 Bridge Letter", meta: "PDF · p. 2", quote: "Zero exceptions noted during the 12-month observation period." },
        ],
      },
    },
  },

  ReviewThread: {
    name: "ReviewThread",
    category: "review",
    interactive: true,
    description:
      "Anchored document or contract clause annotation with status state, foldable source notes, accept/reopen control, and inline reply.",
    whenToUse:
      "Reviewing a specific clause, spec paragraph, or draft excerpt with concrete findings and suggested redlines.",
    whenNotToUse: "General feedback that is not anchored to a specific excerpt.",
    aliases: ["reviewthread", "review-thread", "comment-thread", "commentthread", "clause-review"],
    example: {
      type: "ReviewThread",
      props: {
        anchor: "MSA §8.2 · Limitation of Liability",
        excerpt: "Aggregate liability under this Agreement shall not exceed fees paid in the preceding three (3) months.",
        status: "open",
        comments: [
          { author: "Legal Review", role: "assistant", text: "Cap is below your 12-month floor.", detail: "Playbook Rule #4" },
        ],
      },
    },
  },

  RadialGauge: {
    name: "RadialGauge",
    category: "quantitative",
    interactive: false,
    description: "Crisp squared-segment semicircular goal/utilization gauge (0–100%) with bold center readout.",
    whenToUse: "Highlighting one headline attainment, capacity, or goal percentage alongside other visuals.",
    whenNotToUse: "Comparing multiple series over time (use LineChart or BarChart instead).",
    aliases: ["radialgauge", "radial-gauge", "goal-gauge", "arc-gauge"],
    example: {
      type: "RadialGauge",
      props: {
        title: "Monthly Run Goal",
        value: 67.1,
        displayValue: "67.1%",
        valueLabel: "Monthly goal",
        summaryBadge: "312 of 465",
      },
    },
  },

  ComparisonBars: {
    name: "ComparisonBars",
    category: "quantitative",
    interactive: false,
    description: "Clean square-capped vertical comparison columns with subtle hatched peers and one highlighted focal category.",
    whenToUse: "Compact 3–6 bucket breakdown (e.g. spend or usage by capability) where one standout bucket tells the story.",
    whenNotToUse: "Large multi-series datasets or long category names (use BarChart instead).",
    aliases: ["comparisonbars", "comparison-bars", "bucket-bars", "metric-bars"],
    example: {
      type: "ComparisonBars",
      props: {
        title: "Credits by capability",
        headlineValue: "443",
        headlineUnit: "cr",
        delta: "−12% vs last mo",
        deltaTone: "ok",
        items: [
          { label: "Search", value: 98 },
          { label: "Mail", value: 80 },
          { label: "Docs", value: 190, highlight: true },
          { label: "Voice", value: 44 },
        ],
      },
    },
  },
};
