// SPDX-License-Identifier: GPL-3.0-or-later
// Which of the ZFS plugin's scheduled jobs act on a pool or a file system (slice 31), so the pool's
// and the file system's own pages list them. The rows are the plugin's own (getScrubJobList,
// getSnapshotJobList, getReplicationJobList), read through the checked plugin index; the field names
// are openmediavault-zfs 8.1.8's. A name matches whole: tank/media2 is not below tank/media.
import { isOn } from "../plugins/constraint.ts";
import type { Row } from "../plugins/tableModel.ts";

const text = (value: unknown): string =>
  typeof value === "string" ? value : "";

/** Whether `fs` is `dataset` itself, or, when `recursive` is on, a file system below it. */
function coversFs(dataset: string, recursive: unknown, fs: string): boolean {
  if (dataset === "" || fs === "") {
    return false;
  }
  return dataset === fs || (isOn(recursive) && fs.startsWith(`${dataset}/`));
}

/** A scrub job of this pool, or of every pool ("*", the plugin's "All pools"). */
export function scrubJobCovers(row: Row, pool: string): boolean {
  const target = text(row.pool);
  return pool !== "" && (target === pool || target === "*");
}

/** A snapshot job of this file system, or of one above it that takes its children too. */
export function snapshotJobCovers(row: Row, fs: string): boolean {
  return coversFs(text(row.dataset), row.recursive, fs);
}

/**
 * The replication's kind: "local" (to a pool of this NAS), "remote" (sent to another host) or "pull"
 * (fetched from another host, 8.1.8). A row without one is local, as the plugin's form starts.
 */
export function replicationKind(row: Row): "local" | "remote" | "pull" {
  const kind = text(row.type);
  return kind === "remote" || kind === "pull" ? kind : "local";
}

/**
 * A replication job that copies this file system (a local or push job of it, or of one above it
 * that takes its children), or that writes into it (a local or pull job whose destination it is).
 * A pull job's `dataset` is on the other host, so it never names a file system of this NAS.
 */
export function replicationJobCovers(row: Row, fs: string): boolean {
  const kind = replicationKind(row);
  const copies =
    kind !== "pull" && coversFs(text(row.dataset), row.recursive, fs);
  const writesInto = kind !== "remote" && fs !== "" && text(row.dest) === fs;
  return copies || writesInto;
}
