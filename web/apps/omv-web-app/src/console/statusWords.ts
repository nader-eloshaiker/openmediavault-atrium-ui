// SPDX-License-Identifier: GPL-3.0-or-later
// The state words a command prints (slice 17): ZFS's vdev states, mdadm's array and device states,
// smartctl's verdict. A value or a cell that is exactly one of them is drawn as a status label, its
// icon beside the word as printed, so the state never rests on colour alone (style guide 5.5). Any
// other text stays text. Pure.
import type { Status } from "@atrium-ui/react-ui-components";

const WORDS: ReadonlyMap<string, Status> = new Map<string, Status>([
  // OpenZFS (zpool status): a pool's and a device's state, a spare's.
  ["ONLINE", "ok"],
  ["AVAIL", "ok"],
  ["INUSE", "ok"],
  ["DEGRADED", "warning"],
  ["FAULTED", "critical"],
  ["UNAVAIL", "critical"],
  ["REMOVED", "critical"],
  ["SUSPENDED", "critical"],
  ["OFFLINE", "stopped"],
  // smartctl's overall verdict, and its FAIL column.
  ["PASSED", "ok"],
  ["FAILED", "critical"],
  ["FAILED!", "critical"],
  ["FAILING_NOW", "critical"],
  ["In_the_past", "warning"],
  // mdadm --detail: a device's state, and the array's.
  ["active sync", "ok"],
  ["spare", "unknown"],
  ["spare rebuilding", "warning"],
  ["faulty", "critical"],
  ["removed", "unknown"],
  ["clean", "ok"],
  ["active", "ok"],
  ["clean, degraded", "warning"],
  ["active, degraded", "warning"],
  ["clean, degraded, recovering", "warning"],
  ["active, degraded, recovering", "warning"],
  ["clean, degraded, resyncing", "warning"],
  ["active, degraded, resyncing", "warning"],
  ["clean, FAILED", "critical"],
  ["active, FAILED", "critical"],
  ["inactive", "critical"],
  // Monit, in the diagnostic report.
  ["OK", "ok"],
]);

/** The status a printed state word stands for; null for any other text. */
export function statusOfWord(text: string): Status | null {
  return WORDS.get(text.trim()) ?? null;
}
