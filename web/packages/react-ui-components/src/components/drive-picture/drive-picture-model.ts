// SPDX-License-Identifier: GPL-3.0-or-later
// The drive pictures' kinds and sizes, and how a disk's kind is read from the contract's rows, apart
// from the drawing so the temperatures can lay out a tile without drawing one.

/**
 * What a disk is, for its picture and its group only: never a colour and never a figure. `emmc` is
 * flash on an MMC bus (`mmcblk0`): the mainboard's eMMC or an SD card, which OMV does not tell apart;
 * `usb` a USB flash drive (its form, `driveFormOf`).
 */
export type DrivePictureKind = "hdd" | "ssd" | "nvme" | "emmc" | "usb";

/**
 * What a drive is, as far as its form can be told (owner, 2026-12-26: "identify the difference
 * between an M.2 SSD and a SATA SSD"), for its picture and its words:
 * - `hdd`: a hard disk (Smart.getInformation `rotationrate` in rpm);
 * - `sata-ssd`: an SSD in a 2.5" (or other inch) case on a SATA cable (`formfactor` "2.5 inches");
 * - `m2-sata`: a SATA SSD on an M.2 stick (`formfactor` "M.2"), a `sdX` disk;
 * - `ssd`: an SSD whose form smartctl does not report;
 * - `nvme`: an NVMe SSD, known by its kernel name, drawn as the M.2 stick it is on a NAS;
 * - `usb`: a USB flash drive: a disk on USB (its by-id or by-path link) that reports no kind;
 * - `emmc`: flash on the MMC bus, known by its kernel name (`mmcblk0`): an eMMC soldered to the
 *   mainboard or an SD card in a slot. OMV reads neither a model nor a type for it (its MMC backend
 *   has only the name), so the two cannot be told apart and the words say both.
 */
export type DriveForm =
  "hdd" | "ssd" | "sata-ssd" | "m2-sata" | "nvme" | "usb" | "emmc";

/**
 * What a picture draws: a kind, the M.2 SATA stick (`m2-sata`), the USB flash drive (`usb`), or
 * `disk`, a plain drive that claims no kind (never guess), for a disk whose kind was not read, as the
 * drive bay's and the NAS map's `disk`. `emmc` is drawn as a flash card.
 */
export type DrivePictureShape = DrivePictureKind | "m2-sata" | "usb" | "disk";

/** `marker` for a key or a line of text, `tile` in the temperatures, `large` on a disk's own page. */
export type DrivePictureSize = "marker" | "tile" | "large";

/**
 * Each picture's size in pixels, the stick lying flat. Every kind is as tall as the others at its size
 * and as wide as its own device's proportions (owner, 2026-11-27): a 3.5" hard disk is 101.6 by 147mm
 * and a 2.5" SSD 69.85 by 100mm, the same proportion to a hundredth, so they share one box; an M.2
 * 2280 stick is 22 by 80mm, so standing upright it is as tall as they are and about a quarter as wide.
 * The plain `disk` has the hard disk's box. At `marker` the stick keeps a box of its own, as it is only
 * ever drawn lying, beside a word. The M.2 SATA stick is the NVMe stick's size (both are 2280). A USB
 * flash drive is about 20 by 58mm with its plug, upright: as tall as the others and a third as wide.
 * The flash card is an SD card's 24 by 32mm, upright: as tall as the others and three quarters as wide.
 */
export const DRIVE_PICTURE_BOX: Readonly<
  Record<DrivePictureSize, Record<DrivePictureShape, { w: number; h: number }>>
> = {
  marker: {
    hdd: { w: 12, h: 15 },
    ssd: { w: 12, h: 15 },
    nvme: { w: 16, h: 6 },
    "m2-sata": { w: 16, h: 6 },
    usb: { w: 6, h: 15 },
    emmc: { w: 11, h: 15 },
    disk: { w: 12, h: 15 },
  },
  tile: {
    hdd: { w: 40, h: 56 },
    ssd: { w: 40, h: 56 },
    nvme: { w: 56, h: 16 },
    "m2-sata": { w: 56, h: 16 },
    usb: { w: 20, h: 56 },
    emmc: { w: 42, h: 56 },
    disk: { w: 40, h: 56 },
  },
  large: {
    hdd: { w: 52, h: 72 },
    ssd: { w: 52, h: 72 },
    nvme: { w: 72, h: 20 },
    "m2-sata": { w: 72, h: 20 },
    usb: { w: 26, h: 72 },
    emmc: { w: 54, h: 72 },
    disk: { w: 52, h: 72 },
  },
};

/** The M.2 sticks, which lie flat or stand upright. */
export const isStickShape = (shape: DrivePictureShape): boolean =>
  shape === "nvme" || shape === "m2-sata";

/**
 * How an M.2 stick (NVMe or SATA) is drawn: `lying` flat, as it sits on the mainboard (the NAS map's drive bay and
 * the drawing of the NAS), or `upright`, its contact fingers at the foot, standing at the height of
 * the other drives (the temperatures). The other kinds are always drawn upright and ignore it.
 */
export type DrivePictureOrientation = "lying" | "upright";

/** A picture's box in pixels: the stick standing upright has its lying box turned on its side. */
export function drivePictureBox(
  kind: DrivePictureShape,
  size: DrivePictureSize,
  orientation: DrivePictureOrientation = "lying",
): { w: number; h: number } {
  const box = DRIVE_PICTURE_BOX[size][kind];
  return isStickShape(kind) && orientation === "upright"
    ? { w: box.h, h: box.w }
    : box;
}

/**
 * A disk's kind from what the contract gives: an NVMe SSD or MMC flash by its kernel name
 * (DiskMgmt.getList or Smart.getList `devicename`, "nvme0n1", "mmcblk0"); otherwise Smart.getInformation's `rotationrate`, "Solid
 * State Device" for an SSD or a speed such as "7200 rpm" for a hard disk. Null when neither says,
 * so the caller decides rather than the picture guessing.
 */
export function driveKindOf(
  disk: { devicename: string },
  information?: { rotationrate?: unknown } | null,
): DrivePictureKind | null {
  if (/^nvme\d/u.test(disk.devicename)) {
    return "nvme";
  }
  if (/^mmcblk\d/u.test(disk.devicename)) {
    return "emmc";
  }
  const rate = information?.rotationrate;
  if (typeof rate === "string") {
    if (/solid state/iu.test(rate)) {
      return "ssd";
    }
    if (/\d\s*rpm/iu.test(rate)) {
      return "hdd";
    }
  }
  if (typeof rate === "number") {
    return rate === 0 ? "ssd" : "hdd";
  }
  return null;
}

/**
 * Whether a disk is on USB, from DiskMgmt.getList: a `/dev/disk/by-id/usb-` link or a
 * `/dev/disk/by-path/…-usb-…` link (udev names both after the bus). Not `hotpluggable`, which OMV
 * also sets for SAS disks and SATA disks on a hot-plug port.
 */
export function isUsbDisk(disk: {
  devicefile?: string;
  devicelinks?: readonly string[];
}): boolean {
  return [disk.devicefile ?? "", ...(disk.devicelinks ?? [])].some(
    (link) =>
      /^\/dev\/disk\/by-id\/usb-/u.test(link) ||
      /^\/dev\/disk\/by-path\/[^/]*-usb-/u.test(link),
  );
}

/**
 * A drive's form from what the contract gives. An NVMe SSD by its kernel name; a hard disk or an SSD
 * by Smart.getInformation `rotationrate` (`driveKindOf`), and an SSD's form by its `formfactor`
 * ("M.2", "2.5 inches"); a disk on USB that reports neither is a USB flash drive. Null when nothing
 * says, so the caller draws the plain `disk` rather than a guess.
 */
export function driveFormOf(
  disk: {
    devicename: string;
    devicefile?: string;
    devicelinks?: readonly string[];
  },
  information?: { rotationrate?: unknown; formfactor?: unknown } | null,
): DriveForm | null {
  const kind = driveKindOf(disk, information);
  if (kind === "nvme" || kind === "hdd" || kind === "emmc") {
    return kind;
  }
  if (kind === "ssd") {
    const form = information?.formfactor;
    if (typeof form === "string") {
      if (/\bm\.?2\b/iu.test(form)) {
        return "m2-sata";
      }
      if (/inch|msata/iu.test(form)) {
        return "sata-ssd";
      }
    }
    return "ssd";
  }
  return isUsbDisk(disk) ? "usb" : null;
}

/** The kind a form is of, for the temperatures' groups. */
export function driveKindOfForm(
  form: DriveForm | null | undefined,
): DrivePictureKind | null {
  switch (form) {
    case "hdd":
    case "nvme":
    case "emmc":
    case "usb":
      return form;
    case "ssd":
    case "sata-ssd":
    case "m2-sata":
      return "ssd";
    default:
      return null;
  }
}

/** The picture a form is drawn as; the plain `disk` when it is not known. */
export function drivePictureShapeOf(
  form: DriveForm | null | undefined,
): DrivePictureShape {
  switch (form) {
    case "sata-ssd":
    case "ssd":
      return "ssd";
    case undefined:
    case null:
      return "disk";
    default:
      return form;
  }
}
