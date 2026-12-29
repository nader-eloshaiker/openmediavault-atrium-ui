// SPDX-License-Identifier: GPL-3.0-or-later
import type { IconName } from "../icon/icon";

/**
 * Each kind of drive's icon: the same drawing the Disks list shows in its rows, so the dashboard's
 * map and Storage show a disk the same way (owner, 2026-12-29). An eMMC or SD card is the flash
 * card; `disk`, the plain drive, claims no kind.
 */
export const DRIVE_ICON = {
  hdd: "disk-hdd",
  ssd: "disk-ssd",
  nvme: "disk-nvme",
  usb: "disk-usb",
  emmc: "disk-card",
  disk: "disk",
} as const satisfies Record<
  "hdd" | "ssd" | "nvme" | "usb" | "emmc" | "disk",
  IconName
>;
