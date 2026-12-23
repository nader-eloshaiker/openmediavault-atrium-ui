// SPDX-License-Identifier: GPL-3.0-or-later
// What a ZFS file system's space is made of, and what its snapshots hold together (journal,
// 2026-12-23). A snapshot's own `used` counts only the blocks no other snapshot keeps, so the sum of
// them leaves out every block two or more snapshots share. ZFS's `usedbysnapshots` is the real figure.
// The plugin sends it, with the other usedby* fields, from its space breakdown change on; an older
// plugin sends none of them. A field present is used; absent, no total is stated. There is no
// version check.
import type {
  ZfsObject,
  ZfsSnapshot,
} from "@atrium-ui/react-api-omv/generated";

const present = (n: number | undefined): n is number =>
  typeof n === "number" && Number.isFinite(n) && n >= 0;

/** Shared space counts only when it is more than this part of the total, and at least 1 MiB. */
const SHARED_SHARE = 0.05;
const SHARED_FLOOR = 1024 * 1024;

export interface SnapshotSpace {
  count: number;
  /** What all the snapshots hold together (usedbysnapshots), or null when the plugin does not say. */
  total: number | null;
  /**
   * Whether to say that shared space is freed only with every snapshot that keeps it: the total is
   * clearly above the sum of the snapshots' own figures, or, with no total, two or more snapshots.
   */
  shared: boolean;
}

export function snapshotSpace(
  row: Pick<ZfsObject, "usedbysnapshots">,
  snapshots: readonly Pick<ZfsSnapshot, "used">[],
): SnapshotSpace {
  const count = snapshots.length;
  if (!present(row.usedbysnapshots)) {
    return { count, total: null, shared: count >= 2 };
  }
  const total = row.usedbysnapshots;
  const own = snapshots.reduce((n, s) => n + s.used, 0);
  const extra = total - own;
  return {
    count,
    total,
    shared: count >= 2 && extra >= SHARED_FLOOR && extra > total * SHARED_SHARE,
  };
}

export interface SpaceBreakdown {
  /** Its own files (usedbydataset). */
  files: number;
  /** What its snapshots hold together (usedbysnapshots). */
  snapshots: number;
  /** The file systems and volumes inside it (usedbychildren), or null when none to show. */
  inside: number | null;
  /** A reservation beyond the data (usedbyrefreservation), or null when none. */
  reservation: number | null;
}

/**
 * The parts of a file system's `used`, or null when the plugin sends no breakdown (any of the four
 * missing). File systems inside show when they hold space or there are some; a reservation only when
 * it holds space.
 */
export function spaceBreakdown(
  row: Pick<
    ZfsObject,
    | "usedbydataset"
    | "usedbysnapshots"
    | "usedbychildren"
    | "usedbyrefreservation"
  >,
  hasInside: boolean,
): SpaceBreakdown | null {
  const {
    usedbydataset: files,
    usedbysnapshots: snapshots,
    usedbychildren: inside,
    usedbyrefreservation: reservation,
  } = row;
  if (
    !present(files) ||
    !present(snapshots) ||
    !present(inside) ||
    !present(reservation)
  ) {
    return null;
  }
  return {
    files,
    snapshots,
    inside: inside > 0 || hasInside ? inside : null,
    reservation: reservation > 0 ? reservation : null,
  };
}
