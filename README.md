# @unswitch/cards

Calm, accessible, schema-validated React UI cards and runtime chrome for AI agents.

Built for [Unswitch](https://github.com/unswitch-agent/unswitch) and designed to drop cleanly into any React or TypeScript agent application—with zero Tailwind requirement, zero raw HTML rendering, zero remote assets, pure optical blur-fade motion (zero bounce), and a strict typed `onIntent()` security boundary.

---

## Live Card Showcase

### Thinking Modes & Chat Chrome
`ThinkingPill` (luminous orb + optical shimmer + blur phase crossfade), `RadarMonitor` (conic sweep + blurred upcoming queue), `BlurTextReveal`, `ToolCallRow` (smooth blur accordion trace), and `MessageActionBar`.

![Thinking modes and chat chrome](assets/gifs/thinking-and-chrome.gif)

---

### ChangeSummary
Hairline KPI strip with non-wrapping fluid units + quartic `NumberTicker`, edge-to-edge squared tick-meter goal bar, and filterable before/after deltas.

![ChangeSummary card](assets/gifs/change-summary.gif)

---

### RecommendationCard
Ranked recommendation with confidence rail, switchable alternatives with blur dissolve, strengths/tradeoffs, and active → committed receipt fold.

![RecommendationCard](assets/gifs/recommendation-card.gif)

---

### DecisionCard
Structured multi-field inputs — segmented choices, date ranges, interactive tag input, crisp rounded-square checkboxes, and switch — folding into a clean submitted receipt.

![DecisionCard](assets/gifs/decision-card.gif)

---

### DraftCard
Editable email/message/event composer with live tone tabs, recipient/attachment chips, and a `Review & Send` handoff into your host approval gate.

![DraftCard](assets/gifs/draft-card.gif)

---

### ProgressTracker
Precision segmented linear rail paired with hairline checklist rows and draw-in SVG checkmarks.

![ProgressTracker](assets/gifs/progress-tracker.gif)

---

### CitedAnswer
Editorial prose with inline numbered citations that highlight the linked claim and smoothly unfold the exact supporting quote.

![CitedAnswer](assets/gifs/cited-answer.gif)

---

### ReviewThread
Anchored document or contract clause annotation with foldable source notes, status dissolve, and inline reply.

![ReviewThread](assets/gifs/review-thread.gif)

---

### RadialGauge & ComparisonBars (Light & Dark)
Squared-segment semicircular goal gauge and hatched vertical comparison columns — themed automatically via portable `--uc-*` CSS variables, with standalone vector SVG export.

![RadialGauge and ComparisonBars](assets/gifs/gauges-and-bars.gif)

---

## Design principles

- **Zero raw HTML / zero XSS:** Models emit compact JSON validated by strict Zod schemas (`@unswitch/cards/core`), never HTML or executable JSX.
- **Intent boundary, never direct side effects:** Interactive cards (`RecommendationCard`, `DecisionCard`, `DraftCard`, `ReviewThread`) emit typed `CardIntent` events back to your host app (`reply`, `submit_draft`, `copy`, `open_url`) so external actions stay behind your own approval gates.
- **Active → Committed receipt lifecycle:** Interactive cards fold cleanly into a compact read-only receipt after submission so chat history stays readable.
- **Optical motion, zero bounce:** Pure critically-damped fade and blur-to-sharp transitions that respect `prefers-reduced-motion` and disable cleanly in `print` surface mode.
- **Surface-aware:** Every card adapts to `inline`, `panel`, `voice`, and `print` surfaces via CSS container queries (`@container`) and includes deterministic `cardToMarkdown()` and `cardToSpokenSummary()` serializers.
- **Portable styling:** Self-contained CSS variables (`--uc-*`) in `@unswitch/cards/styles.css` with automatic light/dark support and a 20-line Unswitch adapter (`@unswitch/cards/styles/unswitch.css`).

## Install

```bash
npm install @unswitch/cards zod react react-dom
```

Node-only servers validating specs or compiling LLM prompts only need `@unswitch/cards/core` and `zod` (zero React or DOM imports).

## Quick start

```tsx
import "@unswitch/cards/styles.css";
import {
  AgentCardsProvider,
  ChangeSummary,
  ThinkingPill,
} from "@unswitch/cards";

export function AssistantTurn() {
  return (
    <AgentCardsProvider
      surface="inline"
      onIntent={(intent) => {
        if (intent.kind === "reply") {
          // Send intent.text / intent.values as the next user message
        }
        if (intent.kind === "submit_draft") {
          // Hand edited draft to your tool + approval gate
        }
      }}
    >
      <ThinkingPill label="Comparing 3 vendor quotes…" />
      <ChangeSummary
        title="Weekly Operations Pulse"
        subtitle="Dec 7 → Dec 14"
        metrics={[
          { label: "Active Users", value: "14,820", numericValue: 14820, delta: "+18.4%", trend: "up", tone: "ok" },
          { label: "P95 Latency", value: "218", numericValue: 218, unit: "ms", delta: "−142 ms", trend: "down", tone: "ok" },
        ]}
        goal={{ label: "Revenue progress", current: 17000, target: 25000, currentLabel: "$17.0k", targetLabel: "$25k" }}
      />
    </AgentCardsProvider>
  );
}
```

## Server validation & prompt compilation

```ts
import {
  compileCardCatalogPrompt,
  validateCard,
  cardToMarkdown,
  cardToSpokenSummary,
} from "@unswitch/cards/core";

// 1. Load compact, drift-free catalog instructions on demand (e.g. via a skill)
const instructions = compileCardCatalogPrompt();

// 2. Validate & normalize forgiving model JSON on the server
const validated = validateCard(modelPayload);

// 3. Generate portable Markdown & Voice Mode takeaways
const markdown = cardToMarkdown(validated.type, validated.props);
const spoken = cardToSpokenSummary(validated.type, validated.props);
```

## Components

### Response cards (`@unswitch/cards/response`)

| Card | Purpose | Interactive |
|---|---|---|
| `ChangeSummary` | Hairline KPI strip, squared tick-meter goal bar, filterable before/after deltas | Filter tabs |
| `RecommendationCard` | Ranked pick with confidence rail, switchable alternatives, strengths/tradeoffs | Emits `reply` → receipt |
| `DecisionCard` | Structured choices, date/date range, tags, rounded-square checkboxes, switches | Emits `reply` → receipt |
| `DraftCard` | Editable email/message/event draft with tone switcher and attachment chips | Emits `submit_draft` → receipt |
| `ProgressTracker` | Precision segmented line rail + hairline checklist rows | Toggles / emits `reply` |
| `CitedAnswer` | Inline numbered citations that highlight prose and smoothly unfold quotes | Persistent accordion |
| `ReviewThread` | Anchored excerpt, status dissolve, foldable source notes, inline reply | Emits `reply` |
| `RadialGauge` | Squared-segment semicircular goal/utilization SVG gauge | Static + SVG export |
| `ComparisonBars` | Square-capped vertical comparison bars with subtle hatched peers | Static + SVG export |

### Chat chrome (`@unswitch/cards/chrome`)

`ThinkingPill`, `RadarMonitor`, `BlurTextReveal`, `ToolCallRow`, `MessageActionBar`, `EmptyState`, `CardSkeleton`.

## Development

```bash
npm install
npm run check      # typecheck, build dist/, run tests, build demo
npm run dev:demo   # launch interactive playground (supports ?card=<slug>&theme=light|dark)
```

## License

MIT © 2026 Mat Velloso
