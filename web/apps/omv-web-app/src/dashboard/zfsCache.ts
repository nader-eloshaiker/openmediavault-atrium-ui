// SPDX-License-Identifier: GPL-3.0-or-later
// ZFS's cache (the ARC) on the dashboard (owner, 2026-12-30: memory at 80 % and no program to show
// for it; "we should also show it in the memory chart"). The ARC is kernel memory, not a program, and
// Linux counts it as used; on a NAS with ZFS it is often most of the memory used, and ZFS gives it
// back when programs need it. So the memory chart draws it as a band inside the memory line, and the
// memory list says how much of the memory used it is. Pure, so each rule is tested.
import type { LivePoint } from "@atrium-ui/react-ui-components";

/** How often the dashboard reads the ARC report while it is shown: the ARC changes slowly. */
export const ZFS_CACHE_POLL_MS = 10_000;

/** One reading of the ARC's size this tab took. */
export interface ZfsCacheReading {
  t: number;
  bytes: number;
}

const UNIT: Readonly<Record<string, number>> = {
  Bytes: 1,
  KiB: 1024,
  MiB: 1024 ** 2,
  GiB: 1024 ** 3,
  TiB: 1024 ** 4,
  PiB: 1024 ** 5,
};

const CURRENT =
  /^[^\S\r\n]*(?:ARC size \(current\)|Current size):[^\S\r\n]+(?:<?[^\S\r\n]*[\d.]+[^\S\r\n]*%[^\S\r\n]+)?([\d.]+)[^\S\r\n]*(Bytes|[KMGTP]iB)[^\S\r\n]*$/m;

/**
 * The ARC's current size in bytes, from the ZFS plugin's report: "Current size:" under "ARC status:"
 * (OpenZFS 2.4's zarcsummary) or "ARC size (current):" (arc_summary before it). Null when the report
 * has neither, as when the kernel module is not loaded and the plugin answers with a sentence.
 */
export function zfsCacheSize(report: string): number | null {
  const line = CURRENT.exec(report);
  if (line === null) {
    return null;
  }
  const value = Number(line[1]);
  const unit = UNIT[line[2] ?? ""];
  return Number.isFinite(value) && unit !== undefined
    ? Math.round(value * unit)
    : null;
}

/**
 * The cache's share of the memory, in percent, at each of the memory line's times: the newest ARC
 * reading taken at or before that time. Before the first reading there is none (the chart never fills
 * backwards), and the share is never more than the memory used at that time.
 */
export function zfsCacheShares(
  memory: readonly LivePoint[],
  readings: readonly ZfsCacheReading[],
  memTotal: number | null,
): LivePoint[] {
  if (memTotal === null || memTotal <= 0 || readings.length === 0) {
    return [];
  }
  const sorted = [...readings].sort((a, b) => a.t - b.t);
  let i = -1;
  return memory.map((p) => {
    while (i + 1 < sorted.length && (sorted[i + 1]?.t ?? Infinity) <= p.t) {
      i += 1;
    }
    const reading = sorted[i];
    if (reading === undefined || p.v === null) {
      return { t: p.t, v: null };
    }
    return { t: p.t, v: Math.min(p.v, (reading.bytes / memTotal) * 100) };
  });
}
