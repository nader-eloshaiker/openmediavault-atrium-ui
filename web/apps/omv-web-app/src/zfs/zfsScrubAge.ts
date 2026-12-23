// SPDX-License-Identifier: GPL-3.0-or-later
// Whether a pool's scrub is overdue, from the plugin's `lastscrub` alone (Zfs.listPools), so the ZFS
// list, a pool's page and the dashboard decide it the same way. A pool that is never scrubbed can
// hold damaged data that nobody sees until a second fault makes it lost.
//
// Overdue: the last scan that ended is older than SCRUB_OVERDUE_DAYS. `lastscrub`'s date can be the
// end of a rebuild rather than a scrub (contract, ZfsObject): the last scrub is then older still, so
// the rule holds. It fails quiet, never loud:
// - a running or paused scrub is not overdue;
// - a canceled one gives only the date it was stopped, not the last scrub that ended: not known;
// - "Never" is not overdue: the plugin gives no creation time, so a pool made yesterday reads the
//   same as one never scrubbed in a year;
// - a date or time zone this page cannot read for certain (parseZfsDate) is not known.
import { readLastScrub } from "./zfsModel.ts";

/**
 * Debian's zfsutils-linux cron, which the plugin imports as a scrub job, scrubs every pool on the
 * second Sunday of each month. 35 days allows one missed weekend.
 */
export const SCRUB_OVERDUE_DAYS = 35;

const DAY_MS = 24 * 3600 * 1000;

export type ScrubAge =
  /** The last scrub ended more than SCRUB_OVERDUE_DAYS ago; `days` whole days ago. */
  | { kind: "overdue"; days: number }
  /** The last scrub ended within SCRUB_OVERDUE_DAYS (a date ahead of this clock counts here). */
  | { kind: "recent" }
  /** A scrub or a rebuild is running or paused. */
  | { kind: "busy" }
  | { kind: "never" }
  /** Canceled, unreadable, or not a pool row ("n/a"). */
  | { kind: "notKnown" };

export function scrubAge(lastscrub: string, now: number): ScrubAge {
  const last = readLastScrub(lastscrub);
  switch (last.kind) {
    case "never":
      return { kind: "never" };
    case "running":
    case "paused":
      return { kind: "busy" };
    case "unknown":
    case "stopped":
      return { kind: "notKnown" };
    case "ended": {
      if (last.at === null) {
        return { kind: "notKnown" };
      }
      const age = now - last.at;
      return age > SCRUB_OVERDUE_DAYS * DAY_MS
        ? { kind: "overdue", days: Math.floor(age / DAY_MS) }
        : { kind: "recent" };
    }
  }
}

export const isScrubOverdue = (lastscrub: string, now: number): boolean =>
  scrubAge(lastscrub, now).kind === "overdue";
