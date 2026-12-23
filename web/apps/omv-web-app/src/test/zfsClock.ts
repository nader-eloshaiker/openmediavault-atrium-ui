// SPDX-License-Identifier: GPL-3.0-or-later
// The ZFS stories' clock. The captured stories (zfsDegraded, zfsReplaced and the contract's examples
// they replay) keep the captures' time, 2026-11-21 12:00 UTC, and the pages compare `lastscrub` with
// this computer's clock (zfs/zfsScrubAge.ts): from 2026-12-26 on, their last scrub reads as overdue.
// A test file that renders them pins the clock two days after the captures, so each test means the
// same on any day. Only Date is faked, and it keeps moving from there; timers stay real.
import { afterEach, beforeEach, vi } from "vitest";

/** Two days after the captures: their last scrub is recent. */
export const ZFS_TEST_NOW = new Date("2026-11-23T12:00:00Z");

export function pinZfsClock(): void {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], shouldAdvanceTime: true });
    vi.setSystemTime(ZFS_TEST_NOW);
  });
  afterEach(() => {
    vi.useRealTimers();
  });
}
