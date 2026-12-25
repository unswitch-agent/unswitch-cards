import type { TileContent } from "./types.js";

/** Longer than this, a figure can't be the largest thing on a tile. */
const FIGURE = 16;
const LABEL = 60;

/** The unit a name ends with, such as bpm in “Resting heart rate (bpm)”. */
const unitIn = (label: string | undefined) => /\(([^()]{1,12})\)\s*$/.exec(label ?? "")?.[1]?.trim().toLowerCase();

/**
 * What would read badly, in words for whoever wrote it. A tile draws any valid content without breaking, so nothing here is
 * needed to show it. A host asks before it saves something new, while the writer can still put it right.
 */
export function tileAdvice(content: TileContent): string[] {
  const advice: string[] = [];
  const figure = (value: string | undefined, where: string) => {
    if (value && [...value].length > FIGURE) advice.push(`${where} is the largest thing on the tile, so it holds one short figure, such as 76 or 7 h 12. “${value}” is too long. For several figures, use a stats tile with one item for each.`);
  };
  const label = (value: string, where: string) => {
    if ([...value].length > LABEL) advice.push(`${where} is a few words that say what the figure is. Put other figures in a stats tile, one item for each.`);
  };
  switch (content.type) {
    case "chart": {
      figure(content.value, "value");
      label(content.label, "label");
      const units = new Set(content.points.map(point => unitIn(point.label)));
      if (content.bars && units.size > 1 && [...units].filter(Boolean).length > (units.has(undefined) ? 0 : 1)) advice.push("These bars have different units, so their heights can't be compared. Use a stats tile, or a chart with only one of the measures.");
      break;
    }
    case "number":
      figure(content.value, "value");
      label(content.label, "label");
      break;
    case "stats":
      content.items.forEach((item, index) => { figure(item.value, `items.${index}.value`); label(item.label, `items.${index}.label`); });
      break;
    default:
  }
  return advice;
}
