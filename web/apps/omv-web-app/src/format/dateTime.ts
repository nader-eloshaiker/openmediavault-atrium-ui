// SPDX-License-Identifier: GPL-3.0-or-later
// Every date and time the interface shows goes through here (GitHub #222). The words follow the
// interface language; the clock follows the time format preference: Automatic is the browser's
// region, so "en" with a British, German or French browser reads 14:05, not 2:05 PM.
import i18n from "i18next";
import {
  useTimeFormatStore,
  type TimeFormat,
} from "../stores/useTimeFormatStore.ts";

/** The browser's own locales, first the one it prefers. */
const browserLocales = (): readonly string[] =>
  typeof navigator === "undefined"
    ? []
    : navigator.languages.length > 0
      ? navigator.languages
      : [navigator.language];

/**
 * The locale to format in: the browser's own when it speaks the interface language ("en-GB" for
 * "en"), so the date order and the clock are the region's; else the interface language.
 */
export function formatLocale(language: string = i18n.language || "en"): string {
  const base = language.split("-")[0]?.toLowerCase() ?? language;
  const regional = browserLocales().find(
    (locale) => locale.split("-")[0]?.toLowerCase() === base,
  );
  return regional ?? language;
}

/** The browser region's clock: true where it has 12 hours. */
function browserTwelveHour(): boolean {
  const [first] = browserLocales();
  try {
    return (
      new Intl.DateTimeFormat(first, { hour: "numeric" }).resolvedOptions()
        .hour12 === true
    );
  } catch {
    return false;
  }
}

/** Whether a time of day is shown on a 12-hour clock, for this preference. */
export function twelveHour(
  timeFormat: TimeFormat = useTimeFormatStore.getState().timeFormat,
): boolean {
  return timeFormat === "auto" ? browserTwelveHour() : timeFormat === "h12";
}

const showsTime = (options: Intl.DateTimeFormatOptions): boolean =>
  options.hour !== undefined || options.timeStyle !== undefined;

/**
 * A formatter in the interface's locale with the chosen clock. Options that show no hour are passed
 * as they are. `hourCycle` is set for both clocks, since `hour12` alone would let "en" keep 12.
 */
export function dateTimeFormat(
  options: Intl.DateTimeFormatOptions = {},
  timeFormat?: TimeFormat,
): Intl.DateTimeFormat {
  const locale = formatLocale();
  if (!showsTime(options)) {
    return new Intl.DateTimeFormat(locale, options);
  }
  const twelve = twelveHour(timeFormat);
  // A 12-hour clock with a 2-digit hour reads "03:00 PM": the hour is numeric there.
  const hour =
    twelve && options.hour === "2-digit" ? { hour: "numeric" as const } : {};
  return new Intl.DateTimeFormat(locale, {
    ...options,
    ...hour,
    hourCycle: twelve ? "h12" : "h23",
  });
}

/** A moment as text, in the chosen clock: `formatDateTime(ms, { hour: "2-digit", minute: "2-digit" })`. */
export const formatDateTime = (
  when: number | Date,
  options: Intl.DateTimeFormatOptions,
): string => dateTimeFormat(options).format(when);

/** The preference, for components: re-renders when it changes. */
export const useTimeFormat = (): TimeFormat =>
  useTimeFormatStore((s) => s.timeFormat);
