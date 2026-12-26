// SPDX-License-Identifier: GPL-3.0-or-later
// What a row of the Disks list draws beside its words (owner, 2026-12-24: the table was "boring to
// look at"): the disk's kind as a glyph and a word, the icon of each use, and whether its temperature
// is hot. Pure; the words and the drawings are the table's.
import type { DrivePictureKind } from "@atrium-ui/react-ui-components";
import type { DiskUse } from "./diskUse.ts";
import { tempStatus } from "./diskWords.ts";

/** The kinds a row names: from the drive kinds (useDriveKinds), else MMC flash by its kernel name. */
export type DiskRowKind = "hdd" | "ssd" | "nvme" | "emmc" | "other";

/**
 * A disk's kind for its row. An NVMe, SSD, hard disk or MMC flash (an eMMC or an SD card) as
 * useDriveKinds knows it; MMC flash also by its kernel name ("mmcblk0"); anything else, or a sleeping
 * disk whose kind is not known yet, `other`.
 */
export function diskRowKind(
  devicename: string,
  kind: DrivePictureKind | null | undefined,
): DiskRowKind {
  if (kind === "nvme" || kind === "ssd" || kind === "hdd" || kind === "emmc") {
    return kind;
  }
  return /^mmcblk\d/u.test(devicename) ? "emmc" : "other";
}

/** The custom icon of a kind: MMC flash takes the card, an unknown disk the plain disk. */
export const KIND_ICON = {
  hdd: "disk-hdd",
  ssd: "disk-ssd",
  nvme: "disk-nvme",
  emmc: "disk-card",
  other: "disk",
} as const satisfies Record<DiskRowKind, string>;

/** The custom icon of a use, or null for a use that is not a thing (none, not known, creating). */
export function iconOfUse(
  use: DiskUse,
): "nas" | "file-system" | "raid-array" | "zfs-pool" | "wipe" | null {
  switch (use.kind) {
    case "system":
      return "nas";
    case "fsInUse":
    case "fsSetUp":
    case "fsUnused":
      return "file-system";
    case "raid":
      return "raid-array";
    case "zfs":
      return "zfs-pool";
    case "wiping":
    case "wiped":
      return "wipe";
    default:
      return null;
  }
}

/** How hot a disk is against the NAS-wide limit (Smart.getSettings `tempmax`, 0 = none): null is fine. */
export const hotness = (
  celsius: number | null,
  limit: number,
): "warning" | "critical" | null =>
  tempStatus(celsius, 0, limit)?.status ?? null;
