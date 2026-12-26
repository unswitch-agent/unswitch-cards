// Draws every tile, size and page in a real browser and measures the words: nothing may be cut through, cover something else or push past its edge.
// Needs Google Chrome, or the browser that UC_BROWSER points to. With --photos <folder> it also saves what it drew.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TileFace, TileHost, TileView, useSideCount } from "../src/react/tiles/index.js";
import { TILE_CATALOG, TILE_EXAMPLE_NOW } from "../src/tiles/registry.js";
import { TILE_SIZES, type TileContent, type TileSize, type TileType } from "../src/tiles/types.js";
import { HARD_TILES, LONG_WORDS, NAMES, STATUS } from "./hard-tiles.js";

const css = readFileSync(new URL("../src/styles/tiles.css", import.meta.url), "utf8");
/** The font the tiles ask for first, put into the page, so that every computer measures the same words. */
const fonts = new URL("../node_modules/@fontsource-variable/inter/", import.meta.url);
const inter = readFileSync(new URL("index.css", fonts), "utf8")
  .replace(/url\(([^)]+)\)/g, (_all, file: string) => `url(data:font/woff2;base64,${readFileSync(new URL(file, fonts), "base64")})`);
const at = process.argv.indexOf("--photos");
const photos = at > 0 ? process.argv[at + 1] : undefined;
/** While working on one type: `--type tasks` draws only that one, and `--example` only what the catalog shows. */
const typeAt = process.argv.indexOf("--type"), wanted = typeAt > 0 ? process.argv[typeAt + 1] : undefined;
const TILES = HARD_TILES.filter(({ type, sample }) => (!wanted || type === wanted) && (sample === "example" || !process.argv.includes("--example")));
const now = new Date(TILE_EXAMPLE_NOW);
/** The side of a small tile: the narrowest phone, a usual phone, and two computers. */
const UNITS = [66, 83, 98, 118];
const SPAN = { small: [1, 1], medium: [2, 2], wide: [4, 2], large: [4, 4] } as const;
const side = (units: number, unit: number) => units * unit + (units - 1) * 8;

/** Runs in the page. It gets one box at a time and says what is wrong with the words in it. */
const measure = () => {
  const problems: string[] = [];
  interface Line { node: Text; left: number; right: number; top: number; bottom: number; seen: number; words: string }
  for (const box of document.querySelectorAll<HTMLElement>("[data-box]")) {
    const say = (what: string) => problems.push(`${box.dataset.box}: ${what}`);
    const lines: Line[] = [];
    const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (!(node instanceof Text) || !node.data.trim() || !parent || parent.closest(".uc-hidden, select, details:not([open]) > :not(summary)")) continue;
      const style = getComputedStyle(parent);
      if (style.visibility === "hidden") continue;
      const size = parseFloat(style.fontSize), words = node.data.trim().slice(0, 28);
      // What cuts it off, and whether that is on purpose: an ellipsis, a line limit or a fade.
      let left = -Infinity, right = Infinity, top = -Infinity, bottom = Infinity, sideways = false, fades = false;
      for (let up: HTMLElement | null = parent; up && box.contains(up); up = up.parentElement) {
        const own = getComputedStyle(up), rect = up.getBoundingClientRect();
        // What fades out, or can be scrolled to, may end in the middle of a line.
        if (own.maskImage !== "none" || own.overflowY === "auto") fades = true;
        if (own.textOverflow === "ellipsis" && own.overflowX !== "visible" || own.webkitLineClamp !== "none") sideways = true;
        if (own.overflowX !== "visible") { left = Math.max(left, rect.left); right = Math.min(right, rect.right); top = Math.max(top, rect.top); bottom = Math.min(bottom, rect.bottom); }
        if (own.overflowX === "auto") sideways = true;
      }
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) {
        // The letters themselves, without the empty space above and below them.
        const middle = (rect.top + rect.bottom) / 2, high = middle - size * 0.34, low = middle + size * 0.34;
        const seen = Math.max(0, Math.min(low, bottom) - Math.max(high, top)) / (low - high);
        if (rect.width < 1 || rect.left >= right || rect.right <= left) continue;
        if (seen > 0.08 && seen < 0.93 && !fades) say(`“${words}” is cut through (${Math.round(seen * 100)}%)`);
        if (seen > 0.08 && !sideways && (rect.right > right + 1.5 || rect.left < left - 1.5)) say(`“${words}” runs past the side`);
        if (seen > 0.08) lines.push({ node, words, left: Math.max(rect.left, left), right: Math.min(rect.right, right), top: Math.max(high, top), bottom: Math.min(low, bottom), seen });
      }
    }
    lines.forEach((line, index) => lines.slice(index + 1).forEach(other => {
      if (other.node !== line.node && Math.min(line.right, other.right) - Math.max(line.left, other.left) > 2 && Math.min(line.bottom, other.bottom) - Math.max(line.top, other.top) > 1) say(`“${line.words}” and “${other.words}” cover each other`);
    }));
    const edge = box.getBoundingClientRect();
    if (box.scrollWidth > box.clientWidth + 1 && box.dataset.page !== undefined) say(`the page is ${box.scrollWidth - box.clientWidth}px too wide`);
    if (lines.some(line => line.right > edge.right + 1 || line.left < edge.left - 1)) say("words outside the edge");
    const name = box.querySelector(".uc-name");
    if (name && getComputedStyle(name).display !== "none" && !lines.some(line => name.contains(line.node))) say("the name is not visible");
    const called = name?.querySelector(".uc-called > span"), status = name?.querySelector(".uc-called + span:not([data-count])");
    if (called && status && called.scrollHeight > called.clientHeight + 2 && status.getBoundingClientRect().top < called.getBoundingClientRect().bottom - 2) say("the status leaves no room for the name");
    for (const drawing of box.querySelectorAll(".uc-spark")) {
      // Left out on purpose, where there is only room for the figure.
      if (!drawing.getClientRects().length) continue;
      const { width, height } = drawing.getBoundingClientRect();
      if (width < 24 || height < 16) say(`the drawing is ${Math.round(width)} by ${Math.round(height)}`);
    }
    // A line limit only hides the lines after it when the element is no taller than those lines.
    for (const limited of box.querySelectorAll<HTMLElement>("*")) {
      const style = getComputedStyle(limited), most = Number(style.webkitLineClamp) * parseFloat(style.lineHeight) + 3;
      if (!(most > 3) || limited.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) <= most) continue;
      const words = document.createRange();
      words.selectNodeContents(limited);
      if (words.getBoundingClientRect().height > most) say(`“${limited.textContent?.trim().slice(0, 28)}” goes on after its last line`);
    }
    // Several numbers mean nothing without what each one counts. A single one has the name of the tile.
    for (const label of box.querySelectorAll("[data-type='stats'] .uc-big + .uc-line")) if (label.textContent?.trim() && !lines.some(line => label.contains(line.node) && line.seen > 0.93)) say(`“${label.previousElementSibling?.textContent?.slice(0, 28)}” has lost its name`);
    for (const label of box.querySelectorAll(".uc-body .uc-figure > .uc-lead")) if (label.textContent?.trim() && !lines.some(line => label.contains(line.node) && line.seen > 0.93)) say(`“${label.textContent.slice(0, 28)}” beside the number is not visible`);
    const body = box.querySelector(".uc-body, .uc-face");
    if (body && box.dataset.size !== "small" && !body.querySelector("svg, .uc-sketch, .uc-wave") && !lines.some(line => body.contains(line.node) && !name?.contains(line.node))) say("nothing is left of what it shows");
  }
  return { boxes: document.querySelectorAll("[data-box]").length, problems: [...new Set(problems)] };
};

/** Every side of a tile on its own, because only one of them is in view on a real one. */
function Sides({ content, size, children }: { content: TileContent; size: TileSize; children: (only: number) => ReactNode }) {
  return Array.from({ length: useSideCount()(content, size) }, (_, only) => children(only));
}
const faces = (unit: number) => TILES.flatMap(({ type, sample, content }) => TILE_SIZES.flatMap(size => Object.entries(NAMES).filter(([kind]) => kind === "plain" || kind === "status" || sample === "example").map(([kind, name]) => {
  const [wide, high] = SPAN[size];
  return <Sides key={`${type}-${sample}-${size}-${kind}`} content={content} size={size}>{only => (
    <div key={only} className="uc-tile" data-size={size} data-tone={TILE_CATALOG[type].tone} data-box={`${type} ${sample}, ${size} at ${unit}${kind === "plain" ? "" : `, ${kind} name`}${only ? `, back ${only}` : ""}`} style={{ width: side(wide, unit), height: side(high, unit) }}>
      <TileFace content={content} size={size} name={name} source={kind === "status" ? STATUS : undefined} only={only} />
    </div>
  )}</Sides>;
})));
/** The tiles with a number once more, with what it counts in the longest words that a language has for it. */
const counts = (unit: number) => TILES.filter(({ type }) => type === "tasks" || type === "inbox").flatMap(({ type, sample, content }) => (["medium", "wide", "large"] as const).map(size => {
  const [wide, high] = SPAN[size];
  return (
    <div key={`${type}-${sample}-${size}`} className="uc-tile" data-size={size} data-tone={TILE_CATALOG[type].tone} data-box={`${type} ${sample}, ${size} at ${unit}, long words`} style={{ width: side(wide, unit), height: side(high, unit) }}>
      <TileHost now={now} locale="bg" strings={LONG_WORDS}><TileFace content={content} size={size} name={type} only={0} /></TileHost>
    </div>
  );
}));
const LAYOUTS: Partial<Record<TileType, readonly string[]>> = { tasks: ["list", "board", "days"], calendar: ["week", "month", "day"] };
const pages = (width: number) => TILES.flatMap(({ type, sample, content }) => (LAYOUTS[type] ?? [undefined]).map(view => (
  <div key={`${type}-${sample}-${view}`} data-page="" data-box={`${type} ${sample}, ${view ?? "page"} at ${width}`} style={{ width }}><TileView content={content} view={view} /></div>
)));

const browser = await chromium.launch(process.env.UC_BROWSER ? { executablePath: process.env.UC_BROWSER } : { channel: "chrome" });
let boxes = 0;
const found: string[] = [];
try {
  await Promise.all([
    ...UNITS.map(unit => ({ name: `faces-${unit}`, body: [...faces(unit), ...counts(unit)] })),
    ...[288, 358, 1_100].map(width => ({ name: `pages-${width}`, body: pages(width) })),
  ].map(async ({ name, body }) => {
    const page = await browser.newPage({ viewport: { width: 1_300, height: 900 }, reducedMotion: "reduce" });
    const html = renderToStaticMarkup(<TileHost now={now} locale="en">{body}</TileHost>);
    const written = `<!doctype html><meta charset="utf-8"><style>${inter} ${css} body { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 12px; margin: 12px; background: #dfe8f5; font-family: "Inter Variable", system-ui, sans-serif; }</style>${html}`;
    await page.setContent(written);
    // The tool that runs this file wraps named functions in a helper the page does not have.
    await page.evaluate("globalThis.__name = value => value");
    if (!await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check("16px 'Inter Variable'"); })) throw new Error("The font did not load.");
    const result = await page.evaluate(measure);
    boxes += result.boxes;
    found.push(...result.problems);
    if (photos) {
      mkdirSync(photos, { recursive: true });
      writeFileSync(`${photos}/${name}.html`, written);
      await page.screenshot({ path: `${photos}/${name}.png`, fullPage: true });
    }
  }));
} finally {
  await browser.close();
}
for (const problem of found.sort()) console.log(`- ${problem}`);
console.log(`${boxes} drawings, ${found.length} problems`);
if (found.length || !boxes) process.exitCode = 1;
