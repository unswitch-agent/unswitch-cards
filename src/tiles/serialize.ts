import { TILE_CATALOG } from "./registry.js";
import { TILE_TYPES, type TileContent, type TileType } from "./types.js";

const line = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(" · ");
const box = (done: boolean) => done ? "- [x] " : "- [ ] ";

/** The tile in words, to export, to read aloud from, or to show an assistant what is there now. */
export function tileToMarkdown(content: TileContent): string {
  switch (content.type) {
    case "list": return content.items.map(({ title, detail, value, done }) => (done === undefined ? "- " : box(done)) + line(title, detail, value)).join("\n");
    case "tasks": return content.items.map(({ title, status, due, who, group }) => box(status === "done") + line(title, status === "doing" ? "doing" : undefined, due && `due ${due}`, who, group)).join("\n");
    case "inbox": return content.messages.map(({ from, subject, at, unread, needsReply, starred, files, tag, preview }) => `- **${from}**: ${line(subject, at, unread ? "unread" : undefined, needsReply ? "needs a reply" : undefined, starred ? "starred" : undefined, files === true ? "with files" : files ? `files: ${files}` : undefined, tag)}${preview ? `\n  ${preview.replace(/\n/g, "\n  ")}` : ""}`).join("\n");
    case "calendar": return content.events.map(({ title, start, end, place }) => `- ${line(end ? `${start} to ${end}` : start, title, place)}`).join("\n");
    case "today": return [`# ${content.headline}`, content.text, content.events?.length ? tileToMarkdown({ type: "calendar", events: content.events }) : undefined, content.tasks?.length ? tileToMarkdown({ type: "tasks", items: content.tasks }) : undefined].filter(Boolean).join("\n\n");
    case "note": return [content.title && `# ${content.title}`, content.text].filter(Boolean).join("\n\n");
    case "file": return line(`**${content.title}**`, content.kind, content.line);
    case "audio": return [line(content.title, `${Math.round(content.seconds)} seconds`), content.transcript].filter(Boolean).join("\n\n");
    case "chart": return [line(`**${content.label}**`, content.value, content.unit), ...content.points.map(({ label, value }, index) => `- ${label ?? index + 1}: ${value ?? "no value"}`)].join("\n");
    case "number": return line(`**${content.value}**`, content.label, content.change);
    case "stats": return content.items.map(({ label, value, detail, change }) => `- ${line(`**${value}**`, label, change, detail)}`).join("\n");
    case "progress": return content.items.map(({ title, detail, progress }) => `- ${line(title, detail, progress === undefined ? undefined : `${Math.round(progress * 100)}%`)}`).join("\n");
  }
}

/** Instructions for an assistant that fills tiles, written from the catalog so the two can't drift apart. */
export function compileTilePrompt(types: readonly TileType[] = TILE_TYPES): string {
  return [
    "Tiles hold typed data, never HTML, code or links. The app draws each one at every size from the same data, so send all of it and never write for one size.",
    "Give rows a stable id from the source when there is one. Leave a field out when you don't know it.",
    ...types.map(type => { const { whenToUse, fields } = TILE_CATALOG[type]; return `- ${type}: ${whenToUse} Fields: ${fields}`; }),
  ].join("\n");
}
