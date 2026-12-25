// SPDX-License-Identifier: GPL-3.0-or-later
// ZFS volumes (slice 23): a block device of a fixed size on a pool, for a virtual machine's disk or an
// iSCSI target. The pure rules behind the volume's page, its create form and its settings: the
// address, the size in whole MiB, GiB or TiB (ZFS reads M, G and T as binary units), whether it is
// thin, a new size that only grows, and why it cannot be deleted now.
//
// Read from the plugin's source (openmediavault-zfs, zfs.inc): a volume row of Zfs.listPools has
// type "Volume", size = volsize, used = logicalused and mountpoint "n/a". The plugin means its icon
// to be "images/zfs_thinvol.png" for a thin volume, but it compares the parsable refreservation
// ("0") with "none", so on the test VM (plugin 8.1.7) a thin volume has "images/save.png" like any
// other; its usedbyrefreservation of 0 is what tells it (zfsListPools.withVolumes). Its
// `haschildren` counts file systems and volumes only: listPools lists no snapshots. Deleting a
// volume runs "zfs destroy" without -r: the plugin refuses one with anything inside it, and ZFS one
// that has snapshots, so both are checked here first (design phase-5-zfs 0.10).
import type {
  ZfsObject,
  ZfsSnapshot,
} from "@atrium-ui/react-api-omv/generated";
import {
  fsNameProblem,
  GIB,
  inside,
  isFsAddress,
  isVolumeRow,
  snapshotsOf,
  TIB,
  type DeleteBlocker,
  type FsNameProblem,
} from "./zfsModel.ts";

export const MIB = 1024 ** 2;

/** A volume's full name as an address: a file system's form, with at least one part after the pool. */
export const isVolumeAddress = (value: unknown): value is string =>
  isFsAddress(value) && value.includes("/");

export type VolumeUnit = "M" | "G" | "T";

export const VOLUME_UNITS: readonly VolumeUnit[] = ["M", "G", "T"];

const UNIT_BYTES: Readonly<Record<VolumeUnit, number>> = {
  M: MIB,
  G: GIB,
  T: TIB,
};

/** What the size field holds: a whole number and its unit. */
export interface VolumeSize {
  amount: string;
  unit: VolumeUnit;
}

const AMOUNT = /^[1-9][0-9]{0,6}$/;

/** The size to send ("20G"), the contract's form; null for an amount that is not a whole number. */
export function volumeSizeValue(size: VolumeSize): string | null {
  const text = size.amount.trim();
  return AMOUNT.test(text) ? `${text}${size.unit}` : null;
}

/** The size in bytes; null for an amount that is not a whole number. */
export function volumeSizeBytes(size: VolumeSize): number | null {
  const text = size.amount.trim();
  return AMOUNT.test(text) ? Number(text) * UNIT_BYTES[size.unit] : null;
}

/** A size in bytes as the field shows it: the largest unit it is a whole number of, else MiB rounded up. */
export function volumeSizeFields(bytes: number): VolumeSize {
  if (bytes <= 0) {
    return { amount: "", unit: "G" };
  }
  if (bytes % TIB === 0) {
    return { amount: String(bytes / TIB), unit: "T" };
  }
  if (bytes % GIB === 0) {
    return { amount: String(bytes / GIB), unit: "G" };
  }
  return { amount: String(Math.ceil(bytes / MIB)), unit: "M" };
}

export type Thin = "thin" | "full" | "unknown";

/**
 * Whether a volume is thin. The space breakdown says it: a volume that is not thin sets aside space
 * beyond its data (usedbyrefreservation above 0), a thin one sets aside none. The plugin's thin icon
 * counts too, should a later plugin send it; its other icon says nothing, because the plugin gives it
 * to thin volumes as well. Without the breakdown (an older plugin) it is not known.
 */
export function thinOf(
  row: Pick<ZfsObject, "icon" | "usedbyrefreservation">,
): Thin {
  if (row.icon === "images/zfs_thinvol.png") {
    return "thin";
  }
  if (row.usedbyrefreservation === undefined) {
    return "unknown";
  }
  return row.usedbyrefreservation > 0 ? "full" : "thin";
}

export type VolumeSizeProblem = "invalid" | "notLarger";

/**
 * Why a new size cannot be set; null when it may. A volume only grows here: ZFS would take a smaller
 * size too and cut off whatever is written past it, which a virtual machine or an iSCSI client reads
 * as a damaged disk.
 */
export function resizeProblem(
  size: VolumeSize,
  current: number,
): VolumeSizeProblem | null {
  const bytes = volumeSizeBytes(size);
  if (bytes === null) {
    return "invalid";
  }
  return bytes <= current ? "notLarger" : null;
}

/** Why a new volume at the top of `pool` cannot have this name; the file systems' rule. */
export const volumeNameProblem = (
  name: string,
  rows: readonly ZfsObject[],
  pool: string,
): FsNameProblem | null => fsNameProblem(name, rows, pool);

/** The pool's volumes, in the server's order. */
export const volumesOn = (
  rows: readonly ZfsObject[],
  pool: string,
): ZfsObject[] =>
  rows.filter((r) => isVolumeRow(r) && r.path.startsWith(`${pool}/`));

/** The device a volume is reached by on the NAS, as udev names it for every ZFS volume. */
export const volumeDevice = (path: string): string => `/dev/zvol/${path}`;

/**
 * Why a volume cannot be deleted now; null while the snapshot list is read. Anything inside it (the
 * plugin's refusal), its snapshots (ZFS's refusal), a failed read, the pool's state not known, or
 * another change to the pool running.
 */
export function volumeDeleteBlockers(
  row: ZfsObject,
  rows: readonly ZfsObject[],
  snapshots: {
    data?: readonly ZfsSnapshot[];
    failed: boolean;
    error?: unknown;
  },
  poolUnknown: boolean,
  changing: boolean,
): DeleteBlocker[] | null {
  const blockers: DeleteBlocker[] = [];
  if (snapshots.failed) {
    blockers.push({ kind: "unread", error: snapshots.error });
  } else if (snapshots.data === undefined) {
    return null;
  }
  const within = inside(rows, row.path);
  if (within.length > 0) {
    blockers.push({ kind: "inside", rows: within });
  }
  const own = snapshotsOf(snapshots.data ?? [], row.path);
  if (own.length > 0) {
    blockers.push({ kind: "snapshots", count: own.length });
  }
  if (poolUnknown) {
    blockers.push({ kind: "unknown" });
  }
  if (changing) {
    blockers.push({ kind: "changing" });
  }
  return blockers;
}
