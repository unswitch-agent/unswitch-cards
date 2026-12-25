import { TILE_CATALOG } from "./registry.js";
import type { TileRefresh, TileType } from "./types.js";

const TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

/** Checks when a tile of this type is to be brought up to date, and fills in what was left out from the catalog. */
export function validateRefresh(type: TileType, input: unknown): TileRefresh {
  const { repeats, refresh } = TILE_CATALOG[type];
  const given = input && typeof input === "object" ? input : {};
  const every = repeats.find(repeat => "every" in given && given.every === repeat);
  if (!every) throw new Error(`A ${type} tile can be brought up to date: ${repeats.join(", ")}.`);
  if (every === "manual" || every === "hourly") return { every };
  const at = "at" in given && given.at !== undefined ? given.at : refresh.at ?? "07:00";
  if (typeof at !== "string" || !TIME.test(at)) throw new Error("Write the time as 07:00.");
  if (every !== "weekly") return { every, at };
  const on = "on" in given && given.on !== undefined ? given.on : refresh.on ?? 1;
  if (typeof on !== "number" || !Number.isInteger(on) || on < 0 || on > 6) throw new Error("The weekday is a number from 0 for Sunday to 6.");
  return { every, at, on };
}
