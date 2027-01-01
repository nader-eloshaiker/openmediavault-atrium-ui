// SPDX-License-Identifier: GPL-3.0-or-later
// The drawing of the NAS's drives, apart from its pictures: which drives stand together, and in what
// order. Pure, so the caller's reads decide every name and the drawing only places them.
//
// The drives are grouped by what they belong to, never by their device names (owner, 2026-12-26: a
// pool of sda, sdb, sdg and sdh was drawn as two groups with other disks between them). Every member
// of a pool, an array or a file system stands in its one group, whatever its name.

import type * as React from "react";
import type { DrivePictureShape } from "../drive-picture/drive-picture-model";

/** One drive in the drawing. */
export interface NasFrontDrive {
  id: string;
  /** Its kernel name, under it: "sda". */
  device: string;
  /** What it is drawn as; `disk` when its form was not read (never guess). */
  shape: DrivePictureShape;
  /** Large size only: what it is in words, "M.2 SATA SSD", so the form is never said by shape alone. */
  kindWords?: React.ReactNode;
  /** Large size only: its size, "465.8 GiB". */
  size?: React.ReactNode;
  /** Large size only: its temperature or why there is none, "36 °C", "Asleep". */
  detail?: React.ReactNode;
  /** Awake: drawn at work (`DrivePicture busy`). Asleep or not read: still. */
  busy?: boolean;
}

/**
 * What a group is, for its place in the order and its look: a ZFS pool, a RAID array, a file system,
 * the disk the system is on, or the drives in none of them (`loose`).
 */
export type NasFrontRank = "pool" | "array" | "fs" | "system" | "loose";

const RANK_ORDER: Readonly<Record<NasFrontRank, number>> = {
  pool: 0,
  array: 1,
  fs: 2,
  system: 3,
  loose: 4,
};

/** What a drive belongs to, as the caller reads it. */
export interface NasFrontRun {
  /** The same id for every drive of one group, wherever its drives are in the caller's order. */
  id: string;
  /** The group's name: the pool's ("bulk"), "System", "No file system". */
  name: string;
  /** What it is made as, under its name: "ZFS pool, RAID-Z1", "EXT4". */
  tech?: string;
  rank: NasFrontRank;
}

/** A group of drives: one storage on one shared base, or the drives in none, each on its own. */
export interface NasFrontGroup extends NasFrontRun {
  drives: readonly NasFrontDrive[];
}

const collator = new Intl.Collator("en", { numeric: true });

/** A disk named by letters after its driver's prefix: "sda", "sdaa", "vdb", "xvdc". */
const LETTERED = /^(sd|hd|vd|xvd)([a-z]+)$/u;

/**
 * Device names in the kernel's order: "sdz" before "sdaa" (more letters come later), "nvme2n1"
 * before "nvme10n1".
 */
export function compareDevices(a: string, b: string): number {
  const x = LETTERED.exec(a);
  const y = LETTERED.exec(b);
  if (x && y && x[1] === y[1]) {
    return (
      (x[2]?.length ?? 0) - (y[2]?.length ?? 0) ||
      collator.compare(x[2] ?? "", y[2] ?? "")
    );
  }
  return collator.compare(a, b);
}

/**
 * The drives grouped by what they belong to, in a stable order: the pools by name, the arrays, the
 * file systems by name, the system disk, then the drives in none. In a group, the drives by device
 * name ("sdb" before "sdg", "sdj" before "sdaa"), a removable one after the rest, so the USB sticks
 * come last.
 */
export function nasFrontGroups<T>(
  disks: readonly T[],
  runOf: (disk: T) => NasFrontRun,
  driveOf: (disk: T) => NasFrontDrive,
  removable: (disk: T) => boolean = () => false,
): NasFrontGroup[] {
  const groups = new Map<string, { run: NasFrontRun; disks: T[] }>();
  for (const disk of disks) {
    const run = runOf(disk);
    const group = groups.get(run.id);
    if (group) {
      group.disks.push(disk);
    } else {
      groups.set(run.id, { run, disks: [disk] });
    }
  }
  const byDrive = (a: T, b: T) =>
    Number(removable(a)) - Number(removable(b)) ||
    compareDevices(driveOf(a).device, driveOf(b).device);
  return [...groups.values()]
    .sort(
      (a, b) =>
        RANK_ORDER[a.run.rank] - RANK_ORDER[b.run.rank] ||
        collator.compare(a.run.name, b.run.name) ||
        collator.compare(a.run.id, b.run.id),
    )
    .map(({ run, disks: members }) => ({
      ...run,
      drives: [...members].sort(byDrive).map(driveOf),
    }));
}

/** Every drive of the drawing, in its order, for a count or an index. */
export function nasFrontDrives(
  groups: readonly NasFrontGroup[],
): NasFrontDrive[] {
  return groups.flatMap((g) => g.drives);
}
