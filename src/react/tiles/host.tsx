import { createContext, useContext, useMemo, type ReactNode } from "react";
import { DEFAULT_TILE_STRINGS, type TileStrings } from "../../tiles/types.js";
import { at, isDay } from "../../tiles/time.js";

interface TileHostValue {
  locale: string;
  now: Date;
  strings: TileStrings;
}

const TileHostContext = createContext<TileHostValue | null>(null);

/** Language, words and the time for every tile inside. `now` is passed in, so a page updates them together. */
export function TileHost({ locale = "en", now, strings, children }: { locale?: string; now: Date | number; strings?: Partial<TileStrings>; children: ReactNode }) {
  const time = Number(now);
  const value = useMemo(() => ({ locale, now: new Date(time), strings: { ...DEFAULT_TILE_STRINGS, ...strings } }), [locale, time, strings]);
  return <TileHostContext.Provider value={value}>{children}</TileHostContext.Provider>;
}

export function useTileHost() {
  const host = useContext(TileHostContext) ?? { locale: "en", now: new Date(), strings: DEFAULT_TILE_STRINGS };
  const { locale, now, strings } = host;
  const clock = (value: string | Date) => (typeof value === "string" ? at(value) : value).toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });
  /** The same time in parts, so AM and PM can be smaller than the numbers. */
  const clockParts = (value: Date) => new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit" }).formatToParts(value).map(({ type, value: text }) => ({ half: type === "dayPeriod", value: text }));
  const hour = (value: number) => new Date(2026, 0, 1, value % 24).toLocaleTimeString(locale, { hour: "numeric" });
  const date = (value: Date, options: Intl.DateTimeFormatOptions) => value.toLocaleDateString(locale, options);
  const daysAway = (value: Date) => Math.round((new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86_400_000);
  /** Today and tomorrow by name, this week by weekday, and anything else by date. */
  const day = (value: Date) => {
    const away = daysAway(value);
    if (away === 0) return strings.today;
    if (away === 1) return strings.tomorrow;
    return date(value, away > 1 && away < 7 ? { weekday: "short" } : { day: "numeric", month: "short" });
  };
  return {
    ...host, clock, clockParts, hour, date, day, daysAway,
    /** A time today, or the day it was. */
    moment: (value: string) => isDay(value) || daysAway(at(value)) !== 0 ? day(at(value)) : clock(value),
    /** Such as “in 24 min”, up to two hours ahead. */
    soon: (value: string) => {
      const minutes = Math.round((at(value).getTime() - now.getTime()) / 60_000);
      return minutes > 0 && minutes <= 120 ? new Intl.RelativeTimeFormat(locale, { style: "short" }).format(minutes < 60 ? minutes : Math.round(minutes / 60), minutes < 60 ? "minute" : "hour") : undefined;
    },
  };
}
