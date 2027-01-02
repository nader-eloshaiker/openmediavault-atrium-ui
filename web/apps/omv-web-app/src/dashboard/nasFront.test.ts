// SPDX-License-Identifier: GPL-3.0-or-later
// The drawing of the NAS's drives: its groups, by what each disk belongs to and in a stable order;
// and the count behind the name of the small drawing beside the answer, the disks by the health the
// map shows for each, so the name never says more than the map.
import type {
  NasDisk,
  NasHealth,
  NasStorage,
} from "@atrium-ui/react-ui-components";
import { describe, expect, it } from "vitest";
import { diskTally, freeDiskCount, nasFrontParts } from "./nasFront.ts";

const disks = (...health: NasHealth[]) => health.map((h) => ({ health: h }));

describe("diskTally", () => {
  it("counts every disk OK when each is", () => {
    expect(diskTally(disks("ok", "ok", "ok"))).toEqual({
      ok: 3,
      problem: 0,
      unknown: 0,
    });
  });

  it("counts a warning and a critical disk as problems, and a disk with no reading as unknown", () => {
    expect(
      diskTally(disks("ok", "warning", "unknown", "critical", "unknown")),
    ).toEqual({ ok: 1, problem: 2, unknown: 2 });
  });

  it("counts nothing for no disks", () => {
    expect(diskTally([])).toEqual({ ok: 0, problem: 0, unknown: 0 });
  });
});

// The drawing's groups (owner, 2026-12-26): by what each disk belongs to, never by its name.
const WORDS = {
  raid: "RAID array",
  unused: "No file system",
  unmounted: "Not mounted",
  ready: "Ready for storage",
  system: "System",
  poolTech: (tech: string, layout: string) => `${tech}, ${layout}`,
  form: (form: string) => `form ${form}`,
};

const nasDisk = (
  id: string,
  storage: string[],
  over: Partial<NasDisk> = {},
): NasDisk => ({
  id,
  device: id,
  kind: "hdd",
  health: "unknown",
  healthLabel: "Not checked",
  storage,
  ...over,
});

const store = (over: Partial<NasStorage> & Pick<NasStorage, "id" | "name">) =>
  ({
    tech: "EXT4",
    kind: "fs",
    used: 0.1,
    health: "ok",
    healthLabel: "OK",
    folders: [],
    ...over,
  }) satisfies NasStorage;

describe("nasFrontParts", () => {
  // The real shape: a RAID-Z1 pool on sda, sdb, sdg and sdh, an SSD mirror on sde and sdf, the
  // system on the M.2 SATA SSD sdc, sdd with nothing mounted, two USB flash drives.
  const storage: NasStorage[] = [
    store({ id: "fs:root", name: "System disk", system: true }),
    store({
      id: "zfs:bulk",
      name: "bulk",
      kind: "zfs",
      tech: "ZFS pool",
      layout: "RAID-Z1",
    }),
    store({
      id: "zfs:apps",
      name: "apps",
      kind: "zfs",
      tech: "ZFS pool",
      layout: "mirror",
    }),
  ];
  const disks: NasDisk[] = [
    nasDisk("sda", ["zfs:bulk"]),
    nasDisk("sdb", ["zfs:bulk"]),
    nasDisk("sdc", ["fs:root"], {
      kind: "ssd",
      form: "m2-sata",
      system: true,
      size: "465.8 GiB",
    }),
    nasDisk("sdd", [], { kind: "ssd", form: "m2-sata" }),
    nasDisk("sde", ["zfs:apps"], { kind: "ssd", form: "sata-ssd" }),
    nasDisk("sdf", ["zfs:apps"], { kind: "ssd", form: "sata-ssd" }),
    nasDisk("sdg", ["zfs:bulk"]),
    nasDisk("sdh", ["zfs:bulk"], { kind: "disk" }),
    nasDisk("sdi", [], { kind: "usb", form: "usb", removable: true }),
    nasDisk("sdj", [], { kind: "usb", form: "usb", removable: true }),
  ];

  it("keeps a pool's disks in one group, in a stable order, and names the system disk", () => {
    const groups = nasFrontParts({ disks, storage }, false, WORDS);
    expect(
      groups.map((g) => [g.name, g.tech, g.drives.map((d) => d.device)]),
    ).toEqual([
      ["apps", "ZFS pool, mirror", ["sde", "sdf"]],
      ["bulk", "ZFS pool, RAID-Z1", ["sda", "sdb", "sdg", "sdh"]],
      ["System", "EXT4", ["sdc"]],
      ["No file system", undefined, ["sdd", "sdi", "sdj"]],
    ]);
  });

  it("groups the disks that hold a file system found but not mounted as Not mounted", () => {
    const groups = nasFrontParts(
      { disks, storage },
      false,
      WORDS,
      new Set(["sdd", "sdi"]),
    );
    expect(groups.map((g) => [g.name, g.drives.map((d) => d.device)])).toEqual([
      ["apps", ["sde", "sdf"]],
      ["bulk", ["sda", "sdb", "sdg", "sdh"]],
      ["System", ["sdc"]],
      ["No file system", ["sdj"]],
      ["Not mounted", ["sdd", "sdi"]],
    ]);
  });

  it("says what each drive is in words, and its size", () => {
    const sdc = nasFrontParts({ disks, storage }, false, WORDS)
      .flatMap((g) => g.drives)
      .find((d) => d.device === "sdc");
    expect(sdc).toMatchObject({ kindWords: "form m2-sata", size: "465.8 GiB" });
  });

  it("draws each disk as its form, else its kind, else the plain disk", () => {
    const shapes = Object.fromEntries(
      nasFrontParts({ disks, storage }, false, WORDS)
        .flatMap((g) => g.drives)
        .map((d) => [d.device, d.shape]),
    );
    expect(shapes).toMatchObject({
      sda: "hdd",
      sdc: "m2-sata",
      sde: "ssd",
      sdh: "disk",
      sdi: "usb",
    });
  });

  it("calls the disk the system is on System by DiskMgmt.getList isroot, with no file system read", () => {
    const [group] = nasFrontParts(
      { disks: [nasDisk("sdc", [], { system: true })], storage: [] },
      false,
      WORDS,
    );
    expect(group).toMatchObject({ name: "System", rank: "system" });
    expect(group?.tech).toBeUndefined();
  });

  it("stands a RAID member with the array, and a new NAS's free disks ready for storage", () => {
    const groups = nasFrontParts(
      {
        disks: [
          nasDisk("sdb", [], { raidMember: true }),
          nasDisk("sda", []),
          nasDisk("sdc", [], { raidMember: true }),
        ],
        storage: [],
      },
      true,
      WORDS,
    );
    expect(groups.map((g) => [g.name, g.drives.map((d) => d.device)])).toEqual([
      ["RAID array", ["sdb", "sdc"]],
      ["Ready for storage", ["sda"]],
    ]);
    expect(freeDiskCount(groups)).toBe(1);
  });

  it("puts a disk in a pool and a file system with the pool", () => {
    const [group] = nasFrontParts(
      {
        disks: [nasDisk("sda", ["fs:data", "zfs:bulk"])],
        storage: [store({ id: "fs:data", name: "Data" }), ...storage.slice(1)],
      },
      false,
      WORDS,
    );
    expect(group?.name).toBe("bulk");
  });
});
