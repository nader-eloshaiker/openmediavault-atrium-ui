// SPDX-License-Identifier: GPL-3.0-or-later
// Changing a pool's disks (slice 23): add a cache, log, spare or special disk (Zfs.addVdev), add a
// group of disks to its data (Zfs.expandPool), attach a disk to a pool's disk as its mirror
// (Zfs.deviceAttach) and detach a disk from a mirror (Zfs.deviceDetach). The pure rules: when each
// can apply, which disks of the pool each may name, and the requests, built only from the pool's row,
// getPoolDevices' paths and the plugin's candidates (never from the address, UI-4).
//
// Read from the plugin's source (openmediavault-zfs, zfs.inc) and ZFS: addVdev attaches a new log or
// special disk as a mirror of the one the pool has already, and forces ZFS to take a single special
// disk; expandPool and addVdev never force here, so ZFS refuses a data group whose protection differs
// from the pool's; deviceAttach is refused for a disk in a RAID-Z group; deviceDetach for a disk that
// is not in a mirror, and for the last disk with a copy.
import type { ZfsChoices } from "./zfsChoices.ts";
import {
  BY_ID,
  dataGroups,
  diskGate,
  isWorking,
  MIN_DISKS,
  type CreateLayout,
  type DiskBlocker,
  type GroupClass,
  type PoolDisk,
  type PoolDisks,
  type PoolReport,
  type PoolState,
} from "./zfsModel.ts";

export const VDEV_ROLES = ["cache", "log", "spare", "special"] as const;
export type VdevRole = (typeof VDEV_ROLES)[number];

export type ChangeBlocker =
  | DiskBlocker
  /** The candidates are still being read. */
  | { kind: "disksLoading" }
  /** A read the disk choice needs failed. */
  | { kind: "disksUnread" }
  /** No empty disk is offered. */
  | { kind: "noEmptyDisks" }
  /** No disk of the pool can take a mirror: every data group is RAID-Z. */
  | { kind: "noAttachTarget" }
  /** No mirror has a disk to spare. */
  | { kind: "noMirror" }
  /** The pool's groups cannot be read into a layout. */
  | { kind: "layoutUnknown" };

export type ChangeDecision =
  { allowed: true } | { allowed: false; blocker: ChangeBlocker };

const allow: ChangeDecision = { allowed: true };
const refuse = (blocker: ChangeBlocker): ChangeDecision => ({
  allowed: false,
  blocker,
});

/**
 * Whether an empty disk is offered: the stricter of the plugin's list and the disk-use model. Null
 * while the disks are not read yet: the pool's page reads them only once a dialog opens, and the
 * dialog decides again then.
 */
export function newDisksDecision(choices: ZfsChoices | null): ChangeDecision {
  if (choices === null) {
    return allow;
  }
  if (choices.state === "loading") {
    return refuse({ kind: "disksLoading" });
  }
  if (choices.state === "failed") {
    return refuse({ kind: "disksUnread" });
  }
  return choices.empty.length === 0 ? refuse({ kind: "noEmptyDisks" }) : allow;
}

const gateOf = (
  state: PoolState,
  disks: PoolDisks,
  changing: boolean,
): ChangeDecision => {
  const gate = diskGate(state, disks, changing);
  return gate.allowed ? allow : refuse(gate.blocker);
};

/** The classes whose groups take mirrors: data, the log and the special disks. */
const MIRRORED: readonly GroupClass[] = ["data", "logs", "special"];

/** Disks a new disk may be attached to as a mirror: a working single disk, stripe member or mirror. */
export function attachTargets(disks: PoolDisks): PoolDisk[] {
  if (!disks.known) {
    return [];
  }
  return disks.disks.filter(
    (d) =>
      d.pair === null &&
      MIRRORED.includes(d.group.class) &&
      (d.group.layout === "mirror" ||
        d.group.layout === "single" ||
        d.group.layout === "stripe") &&
      isWorking(d.role) &&
      BY_ID.test(d.path),
  );
}

/**
 * Disks that may be detached: a disk of a mirror whose group keeps at least one other working disk,
 * so ZFS's refusal of the last copy is never met.
 */
export function detachTargets(disks: PoolDisks): PoolDisk[] {
  if (!disks.known) {
    return [];
  }
  return disks.disks.filter(
    (d) =>
      d.pair === null &&
      MIRRORED.includes(d.group.class) &&
      d.group.layout === "mirror" &&
      BY_ID.test(d.path) &&
      disks.disks.some(
        (x) =>
          x !== d &&
          x.group === d.group &&
          x.pair === null &&
          isWorking(x.role),
      ),
  );
}

/** Add a cache, log, spare or special disk: a pool this page can change, and an empty disk. */
export function addVdevDecision(
  state: PoolState,
  disks: PoolDisks,
  choices: ZfsChoices | null,
  changing: boolean,
): ChangeDecision {
  const gate = gateOf(state, disks, changing);
  return gate.allowed ? newDisksDecision(choices) : gate;
}

/** Add a data group: as addVdevDecision, with the pool's groups read into a layout. */
export function expandDecision(
  state: PoolState,
  disks: PoolDisks,
  report: PoolReport,
  choices: ZfsChoices | null,
  changing: boolean,
): ChangeDecision {
  const gate = gateOf(state, disks, changing);
  if (!gate.allowed) {
    return gate;
  }
  if (poolDataLayout(report) === null) {
    return refuse({ kind: "layoutUnknown" });
  }
  return newDisksDecision(choices);
}

/** Attach a mirror disk: a disk of the pool that can take one, and an empty disk. */
export function attachDecision(
  state: PoolState,
  disks: PoolDisks,
  choices: ZfsChoices | null,
  changing: boolean,
): ChangeDecision {
  const gate = gateOf(state, disks, changing);
  if (!gate.allowed) {
    return gate;
  }
  if (attachTargets(disks).length === 0) {
    return refuse({ kind: "noAttachTarget" });
  }
  return newDisksDecision(choices);
}

/** Detach a mirror disk: a mirror with a disk to spare. */
export function detachDecision(
  state: PoolState,
  disks: PoolDisks,
  changing: boolean,
): ChangeDecision {
  const gate = gateOf(state, disks, changing);
  if (!gate.allowed) {
    return gate;
  }
  return detachTargets(disks).length === 0
    ? refuse({ kind: "noMirror" })
    : allow;
}

/**
 * The layout the pool's data groups have, as the expand request names it, and the disks in each
 * group; null when the report was not read, has no data group, or its groups differ.
 */
export function poolDataLayout(
  report: PoolReport,
): { layout: CreateLayout; width: number } | null {
  const groups = dataGroups(report);
  const first = groups[0];
  if (first === undefined) {
    return null;
  }
  const layoutOf = (layout: string): CreateLayout | null =>
    layout === "mirror" ||
    layout === "raidz1" ||
    layout === "raidz2" ||
    layout === "raidz3"
      ? layout
      : layout === "single" || layout === "stripe"
        ? "basic"
        : null;
  const layout = layoutOf(first.layout);
  if (layout === null || groups.some((g) => layoutOf(g.layout) !== layout)) {
    return null;
  }
  return { layout, width: layout === "basic" ? 1 : first.entries.length };
}

export type ExpandProblem = "noDisks" | "tooFew";

/** Why a new group of `count` disks cannot be added in this layout; null when it may. */
export function expandProblem(
  layout: CreateLayout,
  count: number,
): ExpandProblem | null {
  if (count === 0) {
    return "noDisks";
  }
  return count < MIN_DISKS[layout] ? "tooFew" : null;
}

/** Whether the pool has a disk of this kind already, so addVdev attaches the new one as its mirror. */
export function joinsExisting(role: VdevRole, report: PoolReport): boolean {
  if (!report.known || (role !== "log" && role !== "special")) {
    return false;
  }
  const cls: GroupClass = role === "log" ? "logs" : "special";
  return report.groups.some((g) => g.class === cls && g.entries.length > 0);
}

/** How many copies the disk's mirror keeps once it is detached (1: a single disk, no protection). */
export const copiesAfterDetach = (disk: PoolDisk): number =>
  Math.max(1, disk.group.entries.length - 1);

/** How many copies the disk's group holds once a mirror disk is attached to it. */
export const copiesAfterAttach = (disk: PoolDisk): number =>
  disk.group.layout === "mirror" ? disk.group.entries.length + 1 : 2;

export const addVdevRequest = (
  pool: string,
  role: VdevRole,
  device: string,
) => ({ pool, vdevtype: role, device, devalias: "id" as const });

export const expandRequest = (
  pool: string,
  layout: CreateLayout,
  devices: readonly string[],
) => ({
  name: pool,
  vdevtype: layout,
  devices: [...devices],
  force: false as const,
  devalias: "id" as const,
});

export const attachRequest = (
  pool: string,
  olddevice: string,
  newdevice: string,
) => ({ pool, olddevice, newdevice });

export const detachRequest = (pool: string, device: string) => ({
  pool,
  device,
});
