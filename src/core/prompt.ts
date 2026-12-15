import { CARD_CATALOG_META } from "./registry.js";
import type { CardCategory, ResponseCardName } from "./types.js";

export interface PromptCompileOptions {
  categories?: readonly CardCategory[];
  cards?: readonly ResponseCardName[];
  includeExamples?: boolean;
  includeAntiOveruse?: boolean;
}

/**
 * Generates compact, drift-free LLM instructions directly from the canonical card registry.
 * Suitable for progressive skill loading (`load_skill`) or compact system prompt snippets.
 */
export function compileCardCatalogPrompt(options: PromptCompileOptions = {}): string {
  const { categories, cards, includeExamples = true, includeAntiOveruse = true } = options;
  const entries = Object.values(CARD_CATALOG_META).filter((entry) => {
    if (cards && !cards.includes(entry.name)) return false;
    if (categories && !categories.includes(entry.category)) return false;
    return true;
  });

  const lines: string[] = [
    "Response Cards (`@unswitch/cards`): emit validated JSON objects `{ type, props }` inside your visual/card tool only when a structured card makes the reply noticeably clearer or faster to act on than plain Markdown.",
  ];

  if (includeAntiOveruse) {
    lines.push(
      "RESTRAINT RULES:",
      "- Default to clean Markdown prose for routine Q&A, short lists, and simple single-question clarifications.",
      "- Interactive cards (`RecommendationCard`, `DecisionCard`, `DraftCard`, `ReviewThread`) never execute external writes directly — user clicks reply back in chat so host approvals still govern any real action.",
      "- Keep your surrounding written or spoken reply to a concise 1–3 sentence takeaway instead of repeating everything shown on the card.",
    );
  }

  lines.push("WHEN TO USE EACH CARD:");
  for (const entry of entries) {
    lines.push(`- \`${entry.name}\` (${entry.category}${entry.interactive ? ", interactive" : ""}): ${entry.whenToUse} Avoid for: ${entry.whenNotToUse}`);
  }

  if (includeExamples && entries.length > 0) {
    lines.push("", "MINIMAL EXAMPLES:");
    for (const entry of entries) {
      lines.push(`- ${entry.name}: ${JSON.stringify(entry.example)}`);
    }
  }

  return lines.join("\n");
}
