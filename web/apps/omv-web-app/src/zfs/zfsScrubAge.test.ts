// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { isScrubOverdue, SCRUB_OVERDUE_DAYS, scrubAge } from "./zfsScrubAge.ts";

/** Sat Nov 21 12:00:00 UTC 2026, as the plugin writes it. */
const ENDED = Date.UTC(2026, 10, 21, 12, 0, 0);
const DAY = 24 * 3600 * 1000;
const after = (days: number, ms = 0) => ENDED + days * DAY + ms;

describe("scrubAge", () => {
  it("allows one missed monthly scrub", () => {
    expect(SCRUB_OVERDUE_DAYS).toBe(35);
  });

  it.each([
    ["the same day", "Sat Nov 21 12:00:00 UTC 2026", after(0), "recent"],
    ["31 days on", "Sat Nov 21 12:00:00 UTC 2026", after(31), "recent"],
    ["exactly 35 days on", "Sat Nov 21 12:00:00 UTC 2026", after(35), "recent"],
    [
      "a second past 35 days",
      "Sat Nov 21 12:00:00 UTC 2026",
      after(35, 1000),
      "overdue",
    ],
    ["48 days on", "Sat Nov 21 12:00:00 UTC 2026", after(48), "overdue"],
    [
      "a date ahead of this clock",
      "Sat Nov 21 12:00:00 UTC 2026",
      after(-2),
      "recent",
    ],
    [
      "a scrub running for 60 days",
      "in progress since Sat Nov 21 12:00:00 UTC 2026",
      after(60),
      "busy",
    ],
    [
      "a scrub paused 60 days ago",
      "paused (started Sat Nov 21 12:00:00 UTC 2026)",
      after(60),
      "busy",
    ],
    [
      "a scrub canceled 60 days ago",
      "canceled on Sat Nov 21 12:00:00 UTC 2026",
      after(60),
      "notKnown",
    ],
    ["never scrubbed", "Never", after(400), "never"],
    ["never, any case", "never", after(400), "never"],
    ["not a pool row", "n/a", after(60), "notKnown"],
    ["empty", "", after(60), "notKnown"],
    ["no time zone", "Sat Nov 21 12:00:00 2026", after(60), "notKnown"],
    ["a named zone", "Sat Nov 21 13:00:00 CET 2026", after(60), "notKnown"],
    ["not a date", "yesterday", after(60), "notKnown"],
  ] as const)("%s: %s", (_name, lastscrub, now, kind) => {
    expect(scrubAge(lastscrub, now).kind).toBe(kind);
  });

  it("counts whole days", () => {
    expect(scrubAge("Sat Nov 21 12:00:00 UTC 2026", after(48))).toEqual({
      kind: "overdue",
      days: 48,
    });
    expect(
      scrubAge("Sat Nov 21 12:00:00 UTC 2026", after(48, DAY - 1)),
    ).toEqual({ kind: "overdue", days: 48 });
  });

  it("reads the date in its own time zone", () => {
    // 12:00 at -01:00 is 13:00 UTC; 13:00 at +01:00 is 12:00 UTC.
    const now = after(35, 30 * 60_000);
    expect(isScrubOverdue("Sat Nov 21 12:00:00 UTC 2026", now)).toBe(true);
    expect(isScrubOverdue("Sat Nov 21 13:00:00 +0100 2026", now)).toBe(true);
    expect(isScrubOverdue("Sat Nov 21 12:00:00 -0100 2026", now)).toBe(false);
    expect(isScrubOverdue("Sat Nov 21 12:00:00 -01:00 2026", now)).toBe(false);
    // Past midnight on the next day at +11:00 is still the 21st in UTC.
    expect(scrubAge("Sun Nov 22 00:30:00 +1100 2026", after(36)).kind).toBe(
      "overdue",
    );
  });
});
