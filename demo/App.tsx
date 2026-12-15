import { useState } from "react";
import type { CardIntent, CardSurface } from "../src/core/types.js";
import {
  AgentCardsProvider,
  BlurTextReveal,
  CardSkeleton,
  ChangeSummary,
  CitedAnswer,
  ComparisonBars,
  DecisionCard,
  DraftCard,
  EmptyState,
  MessageActionBar,
  ProgressTracker,
  RadarMonitor,
  RadialGauge,
  RecommendationCard,
  ReviewThread,
  ThinkingPill,
  ToolCallRow,
} from "../src/react/index.js";

const PHASES = [
  "Comparing 3 vendor quotes…",
  "Checking privacy boundary…",
  "Cross-referencing Q4 budget…",
  "Synthesizing recommendation…",
];

export function App() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [surface, setSurface] = useState<CardSurface>("inline");
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [revealKey, setRevealKey] = useState(0);
  const [intents, setIntents] = useState<CardIntent[]>([]);

  const handleIntent = (intent: CardIntent) => {
    setIntents((prev) => [intent, ...prev.slice(0, 9)]);
  };

  const maxWidth =
    surface === "panel" ? 900 : surface === "voice" ? 540 : surface === "print" ? 700 : 660;

  return (
    <div
      data-theme={theme}
      style={{
        minHeight: "100vh",
        background: theme === "dark" ? "#0b1220" : "#f1f4fa",
        color: theme === "dark" ? "#e9effb" : "#10213c",
        fontFamily: '"Inter Variable", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        padding: "24px 16px 88px",
      }}
    >
      <div style={{ maxWidth, margin: "0 auto", display: "flex", flexDirection: "column", gap: 20 }}>
        <header style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <div>
            <h1 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 600 }}>@unswitch/cards Playground</h1>
            <p style={{ margin: "2px 0 0", fontSize: "0.75rem", opacity: 0.72 }}>
              Open-source MIT response cards &amp; agent chrome
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button
              type="button"
              onClick={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
              style={{ padding: "6px 12px", borderRadius: 8, border: "1px solid currentColor", background: "transparent", color: "inherit", fontSize: "0.75rem", cursor: "pointer" }}
            >
              Theme: {theme}
            </button>
            <select
              aria-label="Surface"
              value={surface}
              onChange={(e) => setSurface(e.target.value as CardSurface)}
              style={{ padding: "6px 10px", borderRadius: 8, fontSize: "0.75rem" }}
            >
              <option value="inline">Inline</option>
              <option value="panel">Panel</option>
              <option value="voice">Voice</option>
              <option value="print">Print</option>
            </select>
          </div>
        </header>

        <AgentCardsProvider theme={theme} surface={surface} onIntent={handleIntent}>
          <div className="uc-stack-lg">
            <ChangeSummary
              title="Weekly Operations Pulse"
              subtitle="Dec 7 → Dec 14"
              spokenSummary="Weekly active users climbed 18.4% and P95 latency improved by 142 milliseconds."
              metrics={[
                { label: "Active Users", value: "14,820", numericValue: 14820, delta: "+18.4%", trend: "up", tone: "ok" },
                { label: "P95 Latency", value: "218", numericValue: 218, unit: "ms", delta: "−142 ms", trend: "down", tone: "ok" },
                { label: "Escalations", value: "23", numericValue: 23, unit: "open", delta: "+9", trend: "up", tone: "warn" },
              ]}
              goal={{ label: "Revenue progress", current: 17000, target: 25000, currentLabel: "$17.0k", targetLabel: "$25k" }}
              rows={[
                { label: "Trial → Paid Conversion", prev: "6.1%", curr: "7.4%", delta: "+1.3 pts", tone: "ok", note: "Day-3 onboarding activation lift" },
                { label: "Median First-Reply Time", prev: "2h 15m", curr: "3h 40m", delta: "+1h 25m", tone: "warn", note: "EU morning shift gap" },
              ]}
            />

            <RecommendationCard
              cardId="demo-rec"
              title="Database Tier Upgrade"
              recommendedId="dedicated-m20"
              options={[
                {
                  id: "dedicated-m20",
                  label: "Dedicated M20",
                  cost: "$195 / mo",
                  confidence: 92,
                  summary: "Eliminates noisy-neighbor latency spikes while staying under budget.",
                  pros: ["Predictable P95 under 180 ms", "Zero-downtime migration"],
                  tradeoff: "+$75/mo above current shared tier",
                },
                {
                  id: "stay-shared",
                  label: "Stay on Shared",
                  cost: "$120 / mo",
                  confidence: 58,
                  summary: "Lowest monthly bill, but IOPS throttling continues on Mondays.",
                  pros: ["Zero migration effort"],
                  tradeoff: "P95 spikes above 650 ms during analytics jobs",
                },
              ]}
            />

            <DecisionCard
              cardId="demo-decision"
              title="Q1 Team Offsite Details"
              subtitle="Confirm dates and scope to pull flight options."
              fields={[
                { id: "city", kind: "choice", label: "Location", options: ["Austin", "Lisbon", "Montreal"], defaultValue: "Lisbon" },
                { id: "dates", kind: "date_range", label: "Dates", startLabel: "Arrival", endLabel: "Departure", defaultValue: { start: "2027-02-08", end: "2027-02-11" } },
                { id: "teams", kind: "tags", label: "Teams", defaultValue: ["engineering", "design"] },
                { id: "prep", kind: "checkbox_group", label: "Preparation", options: ["Hold group flights", "Dietary needs", "Conference AV"], defaultValue: ["Hold group flights"] },
                { id: "note", kind: "switch", label: "Draft shared itinerary note", description: "Saves to your local Markdown workspace", defaultValue: true },
              ]}
            />

            <DraftCard
              cardId="demo-draft"
              preset="email"
              title="Email Draft"
              to={["alex.chen@example.com", "finance-team@example.org"]}
              subject="Re: Q4 Forecast & Database Upgrade Sign-Off"
              body="Hi Alex,\n\nEverything looks solid on the Q4 forecast. Does Thursday at 10 AM PT work to finalize rollout?\n\nBest,\nJordan"
              tones={[
                { id: "warm", label: "Warm", body: "Hi Alex,\n\nThanks for sending the Q4 forecast — everything looks solid. Does Thursday at 10 AM PT work?\n\nBest,\nJordan" },
                { id: "direct", label: "Direct", body: "Hi Alex,\n\nQ4 forecast looks good. Can we lock rollout Thursday at 10 AM PT?\n\n— Jordan" },
              ]}
              attachments={["Q4-Forecast.xlsx"]}
            />

            <ProgressTracker
              cardId="demo-progress"
              title="Release v2.4 Readiness"
              items={[
                { id: "1", title: "Freeze schema & run migration dry-run", meta: "Infra", done: true },
                { id: "2", title: "Pass security & PII invariants", meta: "CI", done: true },
                { id: "3", title: "Sign off customer release notes", meta: "Product", done: false },
              ]}
            />

            <CitedAnswer
              title="Vendor Compliance Summary"
              segments={[
                { text: "Northstar guarantees regional residency in EU-Central or US-West", sourceIds: [1] },
                { text: "and closed its SOC 2 Type II audit with zero exceptions.", sourceIds: [2] },
              ]}
              sources={[
                { id: 1, title: "Security Addendum §4.1", meta: "PDF · p. 6", quote: "Workspace data is stored exclusively in the selected region." },
                { id: 2, title: "SOC 2 Bridge Letter", meta: "PDF · p. 2", quote: "Zero exceptions were noted across all three trust criteria." },
              ]}
            />

            <ReviewThread
              cardId="demo-thread"
              anchor="MSA §8.2 · Limitation of Liability"
              excerpt="Aggregate liability under this Agreement shall not exceed fees paid in the preceding three (3) months."
              comments={[
                { author: "Legal Review", role: "assistant", text: "Cap is below your 12-month floor.", detail: "Playbook Rule #4" },
              ]}
            />

            <div className="uc-two-col">
              <RadialGauge title="Monthly Run Goal" value={67.1} displayValue="67.1%" valueLabel="Monthly goal" summaryBadge="312 of 465" />
              <ComparisonBars
                title="Credits by capability"
                headlineValue="443"
                headlineUnit="cr"
                delta="−12% vs last mo"
                items={[
                  { label: "Search", value: 98 },
                  { label: "Mail", value: 80 },
                  { label: "Docs", value: 190, highlight: true },
                  { label: "Voice", value: 44 },
                ]}
              />
            </div>

            <div className="uc-card uc-stack-lg">
              <div className="uc-row-center">
                <ThinkingPill label={PHASES[phaseIdx]} />
                <button
                  type="button"
                  className="uc-btn uc-btn-secondary uc-btn-sm"
                  onClick={() => setPhaseIdx((i) => (i + 1) % PHASES.length)}
                >
                  Next phase
                </button>
              </div>
              <div className="uc-divider-t">
                <RadarMonitor
                  title="Deep Research Scan"
                  items={[
                    { id: "1", label: "Verifying liability cap in MSA", status: "active" },
                    { id: "2", label: "Cross-checking Q4 budget ceiling", status: "queued" },
                    { id: "3", label: "Drafting Finance summary", status: "queued", badge: "Next" },
                  ]}
                />
              </div>
              <div className="uc-divider-t uc-stack-sm">
                <BlurTextReveal
                  key={revealKey}
                  text="Weekly active users rose 18.4% while P95 latency improved by 142 ms."
                />
                <div>
                  <button
                    type="button"
                    className="uc-btn uc-btn-secondary uc-btn-sm"
                    onClick={() => setRevealKey((k) => k + 1)}
                  >
                    Replay reveal
                  </button>
                </div>
              </div>
              <div className="uc-divider-t uc-divide-y">
                <ToolCallRow
                  label="Searched Gmail"
                  toolName="gmail_search"
                  summary="3 threads"
                  status="done"
                  durationMs={420}
                  args={{ query: "from:northstar.example" }}
                  result="Matched 3 threads."
                />
                <ToolCallRow
                  label="Reading MSA"
                  toolName="read_chat_file"
                  summary="pages 6–9"
                  status="running"
                />
              </div>
              <div className="uc-divider-t">
                <MessageActionBar
                  messageId="demo-msg"
                  copyText="Compared three quotes and flagged MSA §8.2."
                  showSpeak
                  showFeedback
                  showRetry
                  meta="Claude Sonnet · 2.4k tokens"
                />
              </div>
            </div>

            <div className="uc-two-col">
              <EmptyState title="No briefings yet" description="Receive a quiet ChangeSummary when metrics shift." actionLabel="Create briefing" actionTarget="/schedules/new" />
              <CardSkeleton />
            </div>
          </div>
        </AgentCardsProvider>

        {intents.length > 0 && (
          <pre
            style={{
              fontSize: "0.75rem",
              padding: 12,
              borderRadius: 10,
              border: "1px solid currentColor",
              opacity: 0.85,
              overflowX: "auto",
            }}
          >
            {JSON.stringify(intents[0], null, 2)}
          </pre>
        )}
      </div>
    </div>
  );
}
