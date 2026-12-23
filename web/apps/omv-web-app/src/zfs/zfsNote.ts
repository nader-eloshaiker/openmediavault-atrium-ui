// SPDX-License-Identifier: GPL-3.0-or-later
// ZFS's own note on a pool: the `status:` and `action:` paragraphs of `zpool status`, which ZFS writes
// for many conditions on a pool that is still ONLINE. The rest of the report (zfsModel.ts) never
// reads them, so without this a pool with such a note looks plainly fine.
//
// The note only adds information. It never changes the pool's state, never makes a pool look better
// and never enables an action. A pool whose tree cannot be read stays Unknown (fail closed).
//
// The match is on the start of ZFS's status text, in one table, NOTE_RULES. The strings are the
// English ones of cmd/zpool/zpool_main.c (status_callback in 2.2, print_status_reason in 2.3 and 2.4),
// whose wording is the same in all three for these cases. Text match is fragile: when the plugin can
// give `zpool status -j`, switch the match to the JSON's msgid and keep the kinds. A status the table
// does not know, or one in another language, falls through to "other": its text is shown as ZFS wrote
// it. The `see:` line is never read: an address from data is never a link (UI-3).
import type { PoolReport, PoolState } from "./zfsModel.ts";

/**
 * What a note means here:
 * - `features`: features the pool does not use yet (FEAT_DISABLED, VERSION_OLDER). Calm, no action.
 * - `blockSize`: a disk set to a block size below its native one (NON_NATIVE_ASHIFT). Calm.
 * - `hostid`: the pool was last imported on another system (HOSTID_MISMATCH). A warning.
 * - `scrub`: a sequential resilver finished and a scrub is recommended (REBUILD_SCRUB).
 * - `shown`: a condition the pool's state already shows (a disk missing, faulted, offline, removed,
 *   being rebuilt, error counts, damaged files, an unusable pool). Not shown again, unless the state
 *   reads fine, and then as `other`.
 * - `other`: anything else. ZFS's own words are shown.
 */
export type ZfsNoteKind =
  "features" | "blockSize" | "hostid" | "scrub" | "shown" | "other";

export interface ZfsNote {
  kind: ZfsNoteKind;
  /** ZFS's status paragraph, its lines joined into one string. */
  status: string;
  /** ZFS's action paragraph, joined; null when ZFS wrote none. */
  action: string | null;
}

/** A note to show on the pool's page: never `shown`. */
export type ShownNote = ZfsNote & { kind: Exclude<ZfsNoteKind, "shown"> };

interface NoteRule {
  /** The OpenZFS reason, for the move to msgid. */
  reason: string;
  kind: Exclude<ZfsNoteKind, "other">;
  /** The start of the status text, whitespace collapsed. */
  starts: string;
}

export const NOTE_RULES: readonly NoteRule[] = [
  {
    reason: "ZPOOL_STATUS_FEAT_DISABLED",
    kind: "features",
    starts: "Some supported and requested features are not enabled",
  },
  // The same reason as `zpool import` words it.
  {
    reason: "ZPOOL_STATUS_FEAT_DISABLED",
    kind: "features",
    starts: "Some supported features are not enabled",
  },
  {
    reason: "ZPOOL_STATUS_VERSION_OLDER",
    kind: "features",
    starts: "The pool is formatted using a legacy on-disk format",
  },
  {
    reason: "ZPOOL_STATUS_NON_NATIVE_ASHIFT",
    kind: "blockSize",
    starts: "One or more devices are configured to use a non-native block size",
  },
  {
    reason: "ZPOOL_STATUS_HOSTID_MISMATCH",
    kind: "hostid",
    starts: "Mismatch between pool hostid and system hostid",
  },
  {
    reason: "ZPOOL_STATUS_REBUILD_SCRUB",
    kind: "scrub",
    starts: "One or more devices have been sequentially resilvered",
  },
  {
    reason: "ZPOOL_STATUS_MISSING_DEV_R, ZPOOL_STATUS_MISSING_DEV_NR",
    kind: "shown",
    starts: "One or more devices could not be opened",
  },
  {
    reason: "ZPOOL_STATUS_CORRUPT_LABEL_R, ZPOOL_STATUS_CORRUPT_LABEL_NR",
    kind: "shown",
    starts:
      "One or more devices could not be used because the label is missing",
  },
  {
    reason: "ZPOOL_STATUS_FAILING_DEV",
    kind: "shown",
    starts: "One or more devices has experienced an unrecoverable error",
  },
  {
    reason: "ZPOOL_STATUS_OFFLINE_DEV",
    kind: "shown",
    starts: "One or more devices has been taken offline",
  },
  // 2.2: "has been removed by the administrator"; 2.3 and 2.4: "have been removed".
  {
    reason: "ZPOOL_STATUS_REMOVED_DEV",
    kind: "shown",
    starts: "One or more devices has been removed",
  },
  {
    reason: "ZPOOL_STATUS_REMOVED_DEV",
    kind: "shown",
    starts: "One or more devices have been removed",
  },
  {
    reason: "ZPOOL_STATUS_RESILVERING, ZPOOL_STATUS_REBUILDING",
    kind: "shown",
    starts: "One or more devices is currently being resilvered",
  },
  {
    reason: "ZPOOL_STATUS_CORRUPT_DATA",
    kind: "shown",
    starts:
      "One or more devices has experienced an error resulting in data corruption",
  },
  {
    reason: "ZPOOL_STATUS_CORRUPT_POOL",
    kind: "shown",
    starts: "The pool metadata is corrupted",
  },
  {
    reason: "ZPOOL_STATUS_FAULTED_DEV_R, ZPOOL_STATUS_FAULTED_DEV_NR",
    kind: "shown",
    starts: "One or more devices are faulted in response to persistent errors",
  },
  {
    reason: "ZPOOL_STATUS_IO_FAILURE_WAIT, ZPOOL_STATUS_IO_FAILURE_CONTINUE",
    kind: "shown",
    starts: "One or more devices are faulted in response to IO failures",
  },
  {
    reason: "ZPOOL_STATUS_IO_FAILURE_MMP",
    kind: "shown",
    starts: "The pool is suspended because multihost writes failed",
  },
];

/** A terminal colour code, as zpool prints them when told to colour its output: ESC [ … m. */
const COLOUR_CODE = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, "g");

/** A paragraph's lines as one string: terminal colour codes out, each run of white space one space. */
function joined(lines: readonly string[] | undefined): string {
  return (lines ?? [])
    .join(" ")
    .replace(COLOUR_CODE, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** The note in a report's `status:` and `action:` paragraphs; null when ZFS wrote no status. */
export function readZfsNote(
  status: readonly string[] | undefined,
  action: readonly string[] | undefined,
): ZfsNote | null {
  const text = joined(status);
  if (text === "") {
    return null;
  }
  const said = joined(action);
  const rule = NOTE_RULES.find((r) => text.startsWith(r.starts));
  return {
    kind: rule?.kind ?? "other",
    status: text,
    action: said === "" ? null : said,
  };
}

/** The states in which the pool reads fine: a condition ZFS notes is not shown by them. */
const READS_FINE = new Set<PoolState["kind"]>([
  "ok",
  "checking",
  "checkPaused",
  "removing",
]);

/**
 * The note to show for a pool, or null. A condition the state already shows is not repeated. If ZFS
 * notes such a condition while the state reads fine, ZFS's words are shown, since they add something.
 */
export function noteToShow(
  report: PoolReport,
  state: PoolState,
): ShownNote | null {
  if (!report.known || report.zfsNote === null) {
    return null;
  }
  const note = report.zfsNote;
  if (note.kind !== "shown") {
    return { ...note, kind: note.kind };
  }
  return READS_FINE.has(state.kind) ? { ...note, kind: "other" } : null;
}

/** How a note marks the pool's row: a warning only where something can be at risk. */
export const noteTone = (kind: ShownNote["kind"]): "warning" | "neutral" =>
  kind === "hostid" || kind === "other" ? "warning" : "neutral";
