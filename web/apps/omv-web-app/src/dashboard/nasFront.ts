// SPDX-License-Identifier: GPL-3.0-or-later
// The drawing of the NAS's drives and the scan line under the answer, from the map's own input
// (dashboard/nasModel.ts), so the three never disagree (journal 2026-11-27, the dashboard design).
// Pure: the words come in from the catalogue (hooks/useNasFront.ts), every figure from a read.
import type {
  DriveForm,
  NasDisk,
  NasDiskKind,
  NasFrontGroup,
  NasFrontRun,
  NasHealth,
  NasMapInput,
  NasStorage,
  ScanLineArea,
  ScanLineTone,
} from "@atrium-ui/react-ui-components";
import {
  drivePictureShapeOf,
  nasFrontGroups,
} from "@atrium-ui/react-ui-components";

/** The ids of the parts of the page the scan line lands on. */
export const DASHBOARD_TARGETS = {
  map: "dashboard-map",
  temps: "dashboard-temps",
} as const;

export interface NasFrontWords {
  raid: string;
  unused: string;
  /** The group of the disks that hold a file system found but not mounted: "Not mounted". */
  unmounted: string;
  ready: string;
  /** The group of the disk the system is on: "System". */
  system: string;
  /** A pool's term with its layout: "ZFS pool, RAID-Z1". */
  poolTech: (tech: string, layout: string) => string;
  /** What a drive is: "M.2 SATA SSD", "Hard disk", "Disk". */
  form: (form: DriveForm | NasDiskKind) => string;
}

const STORAGE_RANK = { zfs: "pool", raid: "array", fs: "fs" } as const;

/** What a storage's group says under its name: its term, and a pool's layout. */
const techOf = (s: NasStorage, words: NasFrontWords) =>
  s.layout === undefined ? s.tech : words.poolTech(s.tech, s.layout);

/**
 * The groups of the drawing (owner, 2026-12-26): each disk with what it belongs to, never by its
 * device name, so every member of a pool stands in its one group. A disk the system is on is
 * "System" (DiskMgmt.getList `isroot`, or the root file system on it), whatever else it holds; a disk
 * in a pool, an array or a file system stands with it (a pool first, where it is in more than one);
 * a RAID member stands with the RAID array (the dashboard does not read the arrays); a disk that
 * holds a file system found but not mounted (`unmounted`, its device names) is "Not mounted"; the
 * rest hold no file system, or are ready for storage on a new NAS. The order is `nasFrontGroups`': the pools by name, the
 * arrays, the file systems, the system, the rest, a USB disk last in its group.
 */
export function nasFrontParts(
  input: Pick<NasMapInput, "disks" | "storage">,
  newNas: boolean,
  words: NasFrontWords,
  unmounted: ReadonlySet<string> = new Set(),
): NasFrontGroup[] {
  const system = input.storage.find((s) => s.system === true);
  const runOf = (d: NasDisk): NasFrontRun => {
    if (d.system === true) {
      return {
        id: "system",
        name: words.system,
        ...(system === undefined ? {} : { tech: system.tech }),
        rank: "system",
      };
    }
    const held = input.storage.filter(
      (s) => s.system !== true && d.storage.includes(s.id),
    );
    const storage = held.find((s) => s.kind === "zfs") ?? held[0];
    if (storage) {
      return {
        id: storage.id,
        name: storage.name,
        tech: techOf(storage, words),
        rank: STORAGE_RANK[storage.kind],
      };
    }
    if (d.raidMember === true) {
      return { id: "raid", name: words.raid, rank: "array" };
    }
    if (unmounted.has(d.device)) {
      return { id: "unmounted", name: words.unmounted, rank: "loose" };
    }
    return {
      id: "loose",
      name: newNas ? words.ready : words.unused,
      rank: "loose",
    };
  };
  return nasFrontGroups(
    input.disks,
    runOf,
    (d) => ({
      id: d.id,
      device: d.device,
      // The form where it was read; else the kind's picture, the plain disk when neither is known.
      shape: d.form === undefined ? d.kind : drivePictureShapeOf(d.form),
      kindWords: words.form(d.form ?? d.kind),
      ...(d.size === undefined ? {} : { size: d.size }),
      ...(d.detail === undefined ? {} : { detail: d.detail }),
      busy: d.awake === true,
    }),
    (d) => d.removable === true,
  );
}

/** The disks the drawing counts as free on a new NAS: those in no storage and not the system's. */
export function freeDiskCount(groups: readonly NasFrontGroup[]): number {
  return groups
    .filter((g) => g.rank === "loose")
    .reduce((n, g) => n + g.drives.length, 0);
}

/** How the disks came out of the last check, as the map shows each one. */
export interface DiskTally {
  ok: number;
  /** Warning or critical: the disk reported a problem. */
  problem: number;
  /** No reading for the disk, or a status the check cannot place. */
  unknown: number;
}

/** Counts the disks by the health the map shows for them, so the drawing's name agrees with it. */
export function diskTally(
  disks: readonly Pick<NasDisk, "health">[],
): DiskTally {
  const tally: DiskTally = { ok: 0, problem: 0, unknown: 0 };
  for (const d of disks) {
    if (d.health === "ok") {
      tally.ok += 1;
    } else if (d.health === "unknown") {
      tally.unknown += 1;
    } else {
      tally.problem += 1;
    }
  }
  return tally;
}

export interface ScanWords {
  disks: string;
  storage: string;
  sharing: string;
  network: string;
  health: (tone: ScanLineTone) => string;
  notChecked: string;
  unread: string;
  reading: string;
  notSetUp: string;
  notConnected: string;
  diskCount: (n: number) => string;
  disksAsleep: (disks: string, asleep: number) => string;
  drivesAll: (n: number) => string;
  drivesSome: (name: string, percent: number) => string;
  drivesNone: string;
  sharingOn: (folders: number, ways: number) => string;
  sharingNone: string;
  networkUp: (name: string, speed: string | undefined) => string;
  goTo: (area: "disks" | "storage" | "sharing" | "network") => string;
  /** The word the map writes under a sleeping disk: such disks are counted asleep. */
  asleep: string;
}

const RANK: Record<NasHealth, number> = {
  ok: 0,
  unknown: 1,
  warning: 2,
  critical: 3,
};
const worst = (tones: readonly NasHealth[]): NasHealth =>
  tones.reduce<NasHealth>((a, b) => (RANK[b] > RANK[a] ? b : a), "ok");

/**
 * One status per area of the NAS (disks, storage, sharing, network), each a link to its part of the
 * page. Fail closed as the answer does: an area whose read failed or has not arrived is never OK.
 */
export function scanAreas(
  input: NasMapInput,
  words: ScanWords,
): ScanLineArea[] {
  const { reads } = input;
  const pending = (
    id: "disks" | "storage" | "sharing" | "network",
    label: string,
    targetId: string,
    state: "loading" | "failed",
  ): ScanLineArea => ({
    id,
    label,
    tone: "unknown",
    status: state === "failed" ? words.unread : words.reading,
    targetId,
    goTo: words.goTo(id),
  });

  // The disks: their health only once it is read (Smart.getListBg, on "Check disk health").
  const disksRead = reads.disks ?? "loading";
  const asleep = input.disks.filter((d) => d.detail === words.asleep).length;
  const diskCount = words.diskCount(input.disks.length);
  const checked = reads.health === "ok";
  const diskTone: ScanLineTone = checked
    ? worst(input.disks.map((d) => d.health))
    : "unknown";
  const disks: ScanLineArea =
    disksRead === "ok"
      ? {
          id: "disks",
          label: words.disks,
          tone: diskTone,
          status: checked ? words.health(diskTone) : words.notChecked,
          value: asleep > 0 ? words.disksAsleep(diskCount, asleep) : diskCount,
          targetId: DASHBOARD_TARGETS.temps,
          goTo: words.goTo("disks"),
        }
      : pending("disks", words.disks, DASHBOARD_TARGETS.temps, disksRead);

  // The storage: the worst one that is not fine names itself, else how many have space.
  const storageRead = reads.storage ?? "loading";
  const drives = input.storage.filter((s) => s.system !== true);
  const trouble = [...input.storage]
    .filter((s) => s.health !== "ok")
    .sort((a, b) => RANK[b.health] - RANK[a.health])[0];
  const storage: ScanLineArea =
    storageRead === "ok"
      ? trouble
        ? {
            id: "storage",
            label: words.storage,
            tone: trouble.health,
            status: trouble.healthLabel,
            value:
              trouble.used === null
                ? trouble.name
                : words.drivesSome(
                    trouble.name,
                    Math.round(trouble.used * 100),
                  ),
            targetId: DASHBOARD_TARGETS.map,
            goTo: words.goTo("storage"),
          }
        : {
            id: "storage",
            label: words.storage,
            tone: drives.length === 0 ? "unknown" : "ok",
            status: drives.length === 0 ? words.notSetUp : words.health("ok"),
            value:
              drives.length === 0
                ? words.drivesNone
                : words.drivesAll(drives.length),
            targetId: DASHBOARD_TARGETS.map,
            goTo: words.goTo("storage"),
          }
      : pending("storage", words.storage, DASHBOARD_TARGETS.map, storageRead);

  // The sharing: the shared folders and the ways in that are on (the shell is not a way to files).
  const sharingRead =
    reads.folders === "failed" || reads.ways === "failed"
      ? "failed"
      : reads.folders === "ok" && reads.ways === "ok"
        ? "ok"
        : "loading";
  const ways = input.ways.filter((w) => w.running && w.id !== "ssh").length;
  const folderTone = worst(input.folders.map((f) => f.health));
  const sharing: ScanLineArea =
    sharingRead === "ok"
      ? {
          id: "sharing",
          label: words.sharing,
          tone: input.folders.length === 0 ? "unknown" : folderTone,
          status:
            input.folders.length === 0
              ? words.notSetUp
              : words.health(folderTone),
          value:
            input.folders.length === 0
              ? words.sharingNone
              : words.sharingOn(input.folders.length, ways),
          targetId: DASHBOARD_TARGETS.map,
          goTo: words.goTo("sharing"),
        }
      : pending("sharing", words.sharing, DASHBOARD_TARGETS.map, sharingRead);

  // The network: the first interface that is up, else the first.
  const networkRead = reads.network ?? "loading";
  const net = input.interfaces.find((i) => i.up) ?? input.interfaces[0];
  const network: ScanLineArea =
    networkRead === "ok"
      ? {
          id: "network",
          label: words.network,
          tone: net?.up === true ? "ok" : "unknown",
          status: net?.up === true ? words.health("ok") : words.notConnected,
          value: net ? words.networkUp(net.name, net.speed) : undefined,
          targetId: DASHBOARD_TARGETS.map,
          goTo: words.goTo("network"),
        }
      : pending("network", words.network, DASHBOARD_TARGETS.map, networkRead);

  return [disks, storage, sharing, network];
}
