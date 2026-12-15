import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { JSDOM } from "jsdom";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import type { CardIntent } from "../src/core/types.js";
import {
  AgentCardsProvider,
  BlurTextReveal,
  ChangeSummary,
  CitedAnswer,
  DecisionCard,
  DraftCard,
  MessageActionBar,
  ProgressTracker,
  RadarMonitor,
  RecommendationCard,
  ReviewThread,
  ThinkingPill,
  ToolCallRow,
} from "../src/react/index.js";

let dom: JSDOM;
let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "http://localhost/" });
  (globalThis as unknown as Record<string, unknown>).window = dom.window;
  (globalThis as unknown as Record<string, unknown>).document = dom.window.document;
  (globalThis as unknown as Record<string, unknown>).HTMLElement = dom.window.HTMLElement;
  (globalThis as unknown as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
  container = dom.window.document.getElementById("root") as HTMLDivElement;
  root = createRoot(container);
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  dom.window.close();
});

describe("@unswitch/cards React components", () => {
  it("emits reply intent and folds RecommendationCard into committed receipt", () => {
    const intents: CardIntent[] = [];
    act(() => {
      root.render(
        <AgentCardsProvider reducedMotion onIntent={(i) => intents.push(i)}>
          <RecommendationCard
            cardId="rec-1"
            title="Database Tier"
            recommendedId="m20"
            options={[
              { id: "m20", label: "Dedicated M20", cost: "$195/mo", confidence: 92, summary: "Predictable latency." },
              { id: "shared", label: "Shared", cost: "$120/mo", confidence: 55, summary: "Lowest cost." },
            ]}
          />
        </AgentCardsProvider>,
      );
    });

    const acceptBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Use Dedicated M20"),
    );
    assert.ok(acceptBtn, "Expected primary accept button");
    act(() => {
      acceptBtn.click();
    });

    assert.equal(intents.length, 1);
    assert.equal(intents[0].kind, "reply");
    assert.match(container.textContent ?? "", /Selection sent to assistant/);
  });

  it("submits DecisionCard values via reply intent and supports rounded-square checkboxes", () => {
    const intents: CardIntent[] = [];
    act(() => {
      root.render(
        <AgentCardsProvider reducedMotion onIntent={(i) => intents.push(i)}>
          <DecisionCard
            cardId="dec-1"
            title="Offsite Plan"
            fields={[
              { id: "city", kind: "choice", label: "Location", options: ["Austin", "Lisbon"], defaultValue: "Lisbon" },
              { id: "prep", kind: "checkbox_group", label: "Prep", options: ["Flights", "AV"], defaultValue: ["Flights"] },
              { id: "share", kind: "switch", label: "Share note", defaultValue: false },
            ]}
          />
        </AgentCardsProvider>,
      );
    });

    const avBox = Array.from(container.querySelectorAll('[role="checkbox"]')).find((b) =>
      b.textContent?.includes("AV"),
    ) as HTMLButtonElement | undefined;
    assert.ok(avBox);
    act(() => {
      avBox.click();
    });
    assert.equal(avBox.getAttribute("aria-checked"), "true");

    const submitBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Continue"),
    );
    assert.ok(submitBtn);
    act(() => {
      submitBtn.click();
    });

    assert.equal(intents.length, 1);
    assert.equal(intents[0].kind, "reply");
    assert.match(container.textContent ?? "", /Preferences submitted/);
  });

  it("emits submit_draft intent on DraftCard without direct sending", () => {
    const intents: CardIntent[] = [];
    act(() => {
      root.render(
        <AgentCardsProvider reducedMotion onIntent={(i) => intents.push(i)}>
          <DraftCard
            cardId="draft-1"
            preset="email"
            to={["alex.chen@example.com"]}
            subject="Q4 Review"
            body="Warm version"
            tones={[
              { id: "warm", label: "Warm", body: "Warm version" },
              { id: "direct", label: "Direct", body: "Direct version" },
            ]}
          />
        </AgentCardsProvider>,
      );
    });

    const directTab = Array.from(container.querySelectorAll('[role="tab"]')).find((b) =>
      b.textContent?.includes("Direct"),
    ) as HTMLButtonElement | undefined;
    assert.ok(directTab);
    act(() => {
      directTab.click();
    });

    const sendBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Review & Send"),
    );
    assert.ok(sendBtn);
    act(() => {
      sendBtn.click();
    });

    assert.equal(intents.length, 1);
    assert.equal(intents[0].kind, "submit_draft");
    if (intents[0].kind === "submit_draft") {
      assert.equal(intents[0].payload.body, "Direct version");
    }
  });

  it("renders ChangeSummary, ProgressTracker, CitedAnswer, ReviewThread, and chrome controls", () => {
    act(() => {
      root.render(
        <AgentCardsProvider reducedMotion>
          <ChangeSummary
            title="Pulse"
            metrics={[{ label: "P95 Latency", value: "218", unit: "ms", delta: "−142 ms", tone: "ok" }]}
            goal={{ label: "Revenue", current: 17, target: 25 }}
          />
          <ProgressTracker
            title="Launch"
            items={[
              { id: "1", title: "Step 1", done: true },
              { id: "2", title: "Step 2", done: false },
            ]}
          />
          <CitedAnswer
            title="Compliance"
            segments={[{ text: "Claim A", sourceIds: [1] }]}
            sources={[{ id: 1, title: "Doc 1", quote: "Exact quote." }]}
          />
          <ReviewThread
            anchor="MSA §8.2"
            excerpt="Cap is 3 months."
            comments={[{ author: "Reviewer", role: "assistant", text: "Too low.", detail: "Rule #4" }]}
          />
          <ThinkingPill label="Checking sources…" elapsedLabel="1.2s" />
          <RadarMonitor items={[{ id: "a", label: "Scanning MSA", status: "active" }]} />
          <BlurTextReveal text="Clear answer ready." />
          <ToolCallRow label="Search" toolName="web_search" status="done" durationMs={310} />
          <MessageActionBar copyText="Hello" showSpeak showFeedback showRetry />
        </AgentCardsProvider>,
      );
    });

    assert.equal(container.querySelectorAll(".uc-tick").length, 44);
    assert.equal(container.querySelectorAll(".uc-step-seg").length, 2);
    assert.match(container.textContent ?? "", /Exact quote\./);
    assert.match(container.textContent ?? "", /Checking sources…/);
  });
});
