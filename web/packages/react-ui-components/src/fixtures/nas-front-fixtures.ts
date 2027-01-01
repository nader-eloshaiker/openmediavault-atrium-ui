// SPDX-License-Identifier: GPL-3.0-or-later
// Stories and tests only: NASes as the drawing of their drives and the scan line take them, with the
// app's words. The library carries no words of its own; these stand in for the app's catalogue.
//
// - The mixed NAS: the shape of a real one (2026-12-26), with neutral names. A RAID-Z1 pool of four
//   hard disks whose names are not neighbours (sda, sdb, sdg, sdh), a mirror of two 2.5" SATA SSDs,
//   the system on an M.2 SATA SSD, a second M.2 SATA SSD not in use and two USB flash drives.
// - The six-disk NAS of the dashboard mock: a data disk, a RAID array, a one-disk pool, an SSD not in
//   use and the system on an NVMe stick.
import type { DrivePictureShape } from "../components/drive-picture/drive-picture-model";
import {
  nasFrontGroups,
  type NasFrontDrive,
  type NasFrontGroup,
  type NasFrontRun,
} from "../components/nas-front/nas-front-model";
import type { ScanLineArea } from "../components/scan-line/scan-line";

const NBSP = String.fromCharCode(160);

export const FRONT_HOST = "nas";

/** The words under a drive: its form and size, as the app's catalogue says them. */
const FORM: Record<DrivePictureShape, string> = {
  hdd: "Hard disk",
  ssd: "SATA SSD",
  "m2-sata": "M.2 SATA SSD",
  nvme: "M.2 NVMe SSD",
  usb: "USB flash drive",
  emmc: "eMMC or SD card",
  disk: "Disk",
};

interface DemoDisk {
  device: string;
  shape: DrivePictureShape;
  size: string;
  /** "36 °C", "Asleep", or none (a USB flash drive reports no temperature). */
  detail?: string;
  run: NasFrontRun;
  usb?: boolean;
}

const driveOf = (d: DemoDisk): NasFrontDrive => ({
  id: d.device,
  device: d.device,
  shape: d.shape,
  kindWords: FORM[d.shape],
  size: d.size.replace(" ", NBSP),
  ...(d.detail === undefined ? {} : { detail: d.detail.replace(" ", NBSP) }),
  busy: d.detail !== undefined && d.detail !== "Asleep",
});

const groupsOf = (disks: readonly DemoDisk[]) =>
  nasFrontGroups(
    disks,
    (d) => d.run,
    driveOf,
    (d) => d.usb === true,
  );

const BULK: NasFrontRun = {
  id: "zfs:bulk",
  name: "bulk",
  tech: "ZFS pool, RAID-Z1",
  rank: "pool",
};
const APPS: NasFrontRun = {
  id: "zfs:apps",
  name: "apps",
  tech: "ZFS pool, mirror",
  rank: "pool",
};
const SYSTEM: NasFrontRun = {
  id: "system",
  name: "System",
  tech: "EXT4",
  rank: "system",
};
const UNUSED: NasFrontRun = {
  id: "loose",
  name: "No file system",
  rank: "loose",
};

/** The mixed NAS's ten disks, in device order, as DiskMgmt.getList gives them. */
export const MIXED_DISKS: readonly DemoDisk[] = [
  { device: "sda", shape: "hdd", size: "10.9 TiB", detail: "34 °C", run: BULK },
  { device: "sdb", shape: "hdd", size: "10.9 TiB", detail: "35 °C", run: BULK },
  {
    device: "sdc",
    shape: "m2-sata",
    size: "465.8 GiB",
    detail: "38 °C",
    run: SYSTEM,
  },
  {
    device: "sdd",
    shape: "m2-sata",
    size: "465.8 GiB",
    detail: "37 °C",
    run: UNUSED,
  },
  {
    device: "sde",
    shape: "ssd",
    size: "931.5 GiB",
    detail: "31 °C",
    run: APPS,
  },
  {
    device: "sdf",
    shape: "ssd",
    size: "931.5 GiB",
    detail: "32 °C",
    run: APPS,
  },
  { device: "sdg", shape: "hdd", size: "10.9 TiB", detail: "36 °C", run: BULK },
  {
    device: "sdh",
    shape: "hdd",
    size: "10.9 TiB",
    detail: "Asleep",
    run: BULK,
  },
  { device: "sdi", shape: "usb", size: "114.6 GiB", run: UNUSED, usb: true },
  { device: "sdj", shape: "usb", size: "114.6 GiB", run: UNUSED, usb: true },
];

/** The mixed NAS drawn: apps, bulk, System, then sdd and the two USB sticks not in use. */
export const MIXED_GROUPS: readonly NasFrontGroup[] = groupsOf(MIXED_DISKS);

const DATA: NasFrontRun = {
  id: "fs:data",
  name: "Data drive",
  tech: "EXT4",
  rank: "fs",
};
const RAID: NasFrontRun = { id: "raid", name: "RAID array", rank: "array" };
const TANK: NasFrontRun = {
  id: "zfs:tank",
  name: "tank",
  tech: "ZFS pool, single disk",
  rank: "pool",
};
const NVME_SYSTEM: NasFrontRun = { ...SYSTEM };

/** The six-disk NAS of the dashboard mock, in device order. */
export const SIX_DISKS: readonly DemoDisk[] = [
  {
    device: "nvme0n1",
    shape: "nvme",
    size: "238.5 GiB",
    detail: "34 °C",
    run: NVME_SYSTEM,
  },
  { device: "sda", shape: "hdd", size: "3.6 TiB", detail: "36 °C", run: DATA },
  { device: "sdb", shape: "hdd", size: "3.6 TiB", detail: "35 °C", run: RAID },
  { device: "sdc", shape: "hdd", size: "3.6 TiB", detail: "37 °C", run: RAID },
  {
    device: "sdd",
    shape: "disk",
    size: "3.6 TiB",
    detail: "Asleep",
    run: TANK,
  },
  {
    device: "sde",
    shape: "ssd",
    size: "931.5 GiB",
    detail: "31 °C",
    run: UNUSED,
  },
];

/** The six-disk NAS drawn: tank, the RAID array, Data drive, System, and sde not in use. */
export const FRONT_GROUPS: readonly NasFrontGroup[] = groupsOf(SIX_DISKS);

/** A new NAS: every disk but the system's ready for storage, each on its own base. */
export const NEW_FRONT_GROUPS: readonly NasFrontGroup[] = groupsOf(
  SIX_DISKS.map((d) =>
    d.run === NVME_SYSTEM
      ? d
      : {
          ...d,
          run: { id: "loose", name: "Ready for storage", rank: "loose" },
        },
  ),
);

export const FRONT_LABELS = {
  large: `The disks in ${FRONT_HOST} and their file systems`,
  before: `The disks in ${FRONT_HOST}: not checked since you signed in`,
  after: `The disks in ${FRONT_HOST}: all reported no problem`,
};

/** A pool, its name long, with a name that looks like markup on one disk's words. */
export const LONG_GROUPS: readonly NasFrontGroup[] = groupsOf(
  MIXED_DISKS.map((d) =>
    d.run === BULK
      ? {
          ...d,
          run: { ...BULK, name: "Family photos and home videos" },
          ...(d.device === "sda" ? { detail: "<b>Not read</b>" } : {}),
        }
      : d,
  ),
);

/** The scan line's areas on the NAS in use, before or after the disk health check. */
export function scanAreas({
  checked,
  almostFull = false,
  newNas = false,
}: {
  checked: boolean;
  almostFull?: boolean;
  newNas?: boolean;
}): ScanLineArea[] {
  return [
    {
      id: "disks",
      label: "Disks",
      tone: checked ? "ok" : "unknown",
      status: checked ? "OK" : "Not checked",
      value: `6${NBSP}disks, 1 asleep`,
      targetId: "scan-story-disks",
      goTo: "Go to the disk temperatures",
    },
    {
      id: "storage",
      label: "Storage",
      tone: almostFull ? "warning" : "ok",
      status: almostFull ? "Almost full" : "OK",
      value: newNas
        ? "Only the system drive"
        : almostFull
          ? `Data drive, 92${NBSP}% used`
          : `4${NBSP}drives, all with space`,
      targetId: "scan-story-map",
      goTo: "Go to the map of your NAS",
    },
    {
      id: "sharing",
      label: "Sharing",
      tone: newNas ? "unknown" : "ok",
      status: newNas ? "Not set up" : "OK",
      value: newNas
        ? "No shared folders yet"
        : `6${NBSP}folders, 2${NBSP}ways in on`,
      targetId: "scan-story-map",
      goTo: "Go to the ways in",
    },
    {
      id: "network",
      label: "Network",
      tone: "ok",
      status: "OK",
      value: "enp2s0 at 1 Gbit/s",
      targetId: "scan-story-map",
      goTo: "Go to the network",
    },
  ];
}
