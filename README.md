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

The package isn't on npm. Install the file attached to a [release](https://github.com/unswitch-agent/unswitch-cards/releases):

```bash
npm install https://github.com/unswitch-agent/unswitch-cards/releases/download/v0.7.0/unswitch-cards-0.7.0.tgz zod react react-dom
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

## Tiles (`@unswitch/cards/tiles`)

Tiles are the other half of the package: typed data that is drawn at four sizes on a wall, and as a full page when it is opened. One set of data serves every size, so an assistant never lays anything out.

| Type | Small | Medium | Wide | Large | Full page |
|---|---|---|---|---|---|
| `list` | Icon, how many are left to tick | Two or three rows | Three rows with details | Six rows with details | Every row, with ticks |
| `tasks` | Icon, how many are due | How many are due, and the first of them | The same, beside the week in boxes | The same, above a board | List, board or days |
| `inbox` | Icon, how many need you | How many need you, and who wrote | The same, beside three rows | The same, above five messages | A list to sort, with previews, and a reader |
| `calendar` | The date | What is next | What is next and a line of the day | The same and what follows | Week, month or day |
| `today` | Icon | The headline | The headline and two lines | The same, and a line of the day | Everything |
| `note` | Icon | Title and first lines | Title beside the text | Title and passage | All of it |
| `file` | Icon of its kind | A sketch and the name | Sketch beside the name | A large sketch | Drawn by the host |
| `audio` | Play | Play and length | Play, wave and length | The same and first words | Player and transcript |
| `chart` | The line | Latest value and line | Value beside the line | Value above the line | Readout and table |
| `number` | The value | Value and change | Value beside its trend | Value above its trend | Value and trend |
| `stats` | The first value | The first value and its change | Three values, with trends | Up to six, with trends | Every value and trend |
| `progress` | Icon, how far when there is one | Two bars | Two bars with details | Five bars | Every bar |

The table is a summary of [`TILE_CATALOG`](src/tiles/registry.ts), which also says when to use each type, its fields and an example.

```tsx
import "@unswitch/cards/styles/tiles.css";
import { validateTile } from "@unswitch/cards/tiles";           // data only, safe on a server
import { TileFace, TileHost, TileView } from "@unswitch/cards/tiles/react";

const content = validateTile(fromTheAssistant); // throws with the field that is wrong

<TileHost now={new Date()} locale="en">
  <div className="uc-tile" data-size="wide" data-tone="tint" style={{ width: 360, height: 176 }}>
    <TileFace content={content} size="wide" name="Launch tasks" />
  </div>
  <TileView content={content} onStatus={(id, status) => save(id, status)} />
</TileHost>;
```

- **Only shows.** A tile never fetches, asks or decides. Ticks and moves are handed to the host through `onStatus`, and message actions are drawn by the host. `messageBy` adds the address under a sender's name. A host that has the whole message can draw it with `messageBody`, which is asked only for the message that is open.
- **Keeps its layout.** `view` and `onView` hold how tasks, a calendar or an inbox are laid out, as one string for the host to keep. For an inbox it names the order and how much of each message shows, such as `sender long`.
- **Filters more than it lists.** `onFilter` says that an inbox was narrowed, such as to `unread`. A host that lists only the newest messages can then add the others, and `counts` puts the whole number on the button from the start.
- **Says what was chosen.** `onPick` names the message, task or event the person is on, `onOpen` asks for its details, `onCreate` gives a free half hour and `onRange` the days in view. With `chosen` and `onChosen`, messages can be ticked, several at a time. `tools` and `eventActions` are places for the host's own buttons. Leave any of them out and the page only shows.
- **Only data.** `validateTile` drops fields it does not know, so markup and links cannot ride along. `compileTilePrompt()` writes the assistant's instructions from the same catalog.
- **Good to read.** `tileAdvice(content)` says what would read badly, such as three figures in the place of one, or bars with different units. Hand it back to an assistant before you save. What is saved is drawn in any case.
- **Up to date.** Each type says how often it can be brought up to date (`repeats`) and what a new one starts with (`refresh`). `validateRefresh(type, input)` checks what a person chose. The host does the work.
- **Words keep their look.** A host that knows how a task was written, such as in a Markdown note, adds `runs` to it: the words of `title` in parts, each bold, italic, underlined, struck, marked, as code or in a color. The page draws them, and a color is made light or dark enough to read. `validateTile` drops them, so an assistant writes plain words.
- **Labels.** A title that begins with a name in brackets, such as `[Bank] Send the form`, shows that name as a label. Each label has a color of its own, up to five.
- **Tasks have days.** With `onDue`, a task can be dragged to a day, moved there with Alt and an arrow key, or given one in a picker. With `onAdd`, each day takes a new task, and answers whether it was saved. `TileDayField` is the same picker for a form of the host.
- **One answer.** The front says one thing, in the same corner on every tile. A number counts what is left to do and never how much there is, and it is the same number at every size. A wide or large tile adds a picture of it, such as a week, a board or a chart, before it adds more words.
- **Always known.** A tile's icon and name stay in the same place on both sides. `TileFace` has the icon of its type, or takes the host's own as `icon`. A small tile has its icon above its name, and one that is too small for its name keeps the icon.
- **Two sides.** A tile has a front and at most one back with more about the same thing: `back` in the catalog says what. `TileFaces` is the type for both, so a second back doesn't compile. Something to decide belongs on the front.
- **Motion.** `useLiveTiles(ref, { lean, turn })` makes tiles lean toward the pointer, and turns one over now and then, which turns back after a while. It leaves alone what someone points at or has focus in. `useFlip(ref, layout)` slides anything marked `data-flip` to its new place. Both do nothing when a person asks for less motion.
- **Your own tiles.** `TileSides` takes sides that a host draws itself, from the same parts: `TileCounted` for a number and the first of what it counts, `TileFigure`, `TileRows`, `TileSpot`, `TileBoxes`, `TileCovers`, `TileIcons`, `TileNames` and `TileQuiet` for when there is nothing yet. They fit any size, and leave out whole what has no room. Rows with an `href` open what they name.

To add a type: add its data to `types.ts` and `schemas.ts`, what each size shows to `registry.ts`, and its drawing to `src/react/tiles/`. The tests fail until every size is described and drawn.

`npm run check:faces` draws every type at every size in Google Chrome, on four sizes of wall and as a page, with content that is hard to draw: very long words, other scripts, one row, eighty rows, gaps, nothing at all. It measures the words and fails when any is cut through, covers another or leaves its tile. Add content that broke to [`scripts/hard-tiles.ts`](scripts/hard-tiles.ts). `-- --photos <folder>` saves what it drew.

## Development

```bash
npm install
npm run check      # typecheck, build dist/, run tests, draw every tile in Google Chrome, build demo
npm run dev:demo   # launch interactive playground (supports ?card=<slug>&theme=light|dark, and ?tiles or ?tiles&type=tasks)
```

## License

MIT © 2026 Mat Velloso
