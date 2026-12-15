import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CARD_CATALOG_META,
  RESPONSE_CARD_NAMES,
  cardToMarkdown,
  cardToSpokenSummary,
  comparisonBarsToSvg,
  compileCardCatalogPrompt,
  radialGaugeToSvg,
  resolveCardName,
  validateCard,
} from "../src/core/index.js";

describe("@unswitch/cards core", () => {
  it("validates every catalog example cleanly", () => {
    for (const name of RESPONSE_CARD_NAMES) {
      const meta = CARD_CATALOG_META[name];
      const validated = validateCard(meta.example);
      assert.equal(validated.type, name);
      const md = cardToMarkdown(validated.type, validated.props);
      assert.ok(md.length > 10, `Markdown output for ${name} should be non-empty`);
      const spoken = cardToSpokenSummary(validated.type, validated.props);
      assert.ok(spoken.length > 10, `Spoken summary for ${name} should be non-empty`);
    }
  });

  it("resolves forgiving LLM card aliases and normalizes prop synonyms", () => {
    assert.equal(resolveCardName("change-summary"), "ChangeSummary");
    assert.equal(resolveCardName("email-draft"), "DraftCard");
    assert.equal(resolveCardName("smart-recommendation"), "RecommendationCard");
    assert.equal(resolveCardName("decision-input"), "DecisionCard");
    assert.equal(resolveCardName("comment-thread"), "ReviewThread");

    const draft = validateCard({
      type: "email-draft",
      props: {
        to: "alex.chen@example.com, finance-team@example.org",
        subject: "Q4 update",
        content: "Hi team, sharing the latest Q4 summary.",
      },
    });
    assert.equal(draft.type, "DraftCard");
    if (draft.type === "DraftCard") {
      assert.deepEqual(draft.props.to, ["alex.chen@example.com", "finance-team@example.org"]);
      assert.equal(draft.props.body, "Hi team, sharing the latest Q4 summary.");
    }

    const decision = validateCard({
      type: "decision-input",
      props: {
        title: "Offsite",
        questions: [
          { type: "select", label: "City", options: ["Austin", "Lisbon"] },
          { type: "toggle", label: "Book flights", defaultValue: true },
        ],
      },
    });
    assert.equal(decision.type, "DecisionCard");
    if (decision.type === "DecisionCard") {
      assert.equal(decision.props.fields[0].kind, "choice");
      assert.equal(decision.props.fields[1].kind, "switch");
    }
  });

  it("rejects unknown cards and unsafe URLs cleanly", () => {
    assert.throws(() => validateCard({ type: "RawHtmlScript", props: {} }), /Unknown card type/);

    const cited = validateCard({
      type: "CitedAnswer",
      props: {
        segments: [{ text: "Test claim", sourceIds: [1] }],
        sources: [{ id: 1, title: "Doc", quote: "Excerpt", url: "javascript:alert(1)" }],
      },
    });
    assert.equal(cited.type, "CitedAnswer");
    if (cited.type === "CitedAnswer") {
      assert.equal(cited.props.sources[0].url, undefined);
    }
  });

  it("compiles filtered LLM prompt instructions", () => {
    const full = compileCardCatalogPrompt();
    assert.match(full, /ChangeSummary/);
    assert.match(full, /DraftCard/);
    assert.match(full, /RESTRAINT RULES/);

    const interactiveOnly = compileCardCatalogPrompt({ categories: ["interactive"], includeExamples: false });
    assert.match(interactiveOnly, /RecommendationCard/);
    assert.doesNotMatch(interactiveOnly, /RadialGauge/);
  });

  it("generates deterministic standalone SVGs for RadialGauge and ComparisonBars", () => {
    const gaugeSvg = radialGaugeToSvg({ title: "Goal", value: 67.1, displayValue: "67.1%" });
    assert.match(gaugeSvg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
    assert.match(gaugeSvg, /67\.1%/);

    const barsSvg = comparisonBarsToSvg({
      title: "Spend",
      items: [
        { label: "Search", value: 98 },
        { label: "Docs", value: 190, highlight: true },
      ],
    });
    assert.match(barsSvg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
    assert.match(barsSvg, /Docs/);
  });
});
