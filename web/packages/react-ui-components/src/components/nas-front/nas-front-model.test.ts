// SPDX-License-Identifier: GPL-3.0-or-later
// The groups of the NAS's drives: by what each drive belongs to, never by its device name, so a pool
// whose disks are not neighbours is one group (owner, 2026-12-26); in a stable order.
import { describe, expect, it } from "vitest";
import {
  compareDevices,
  nasFrontDrives,
  nasFrontGroups,
  type NasFrontRun,
} from "./nas-front-model";

interface Disk {
  device: string;
  run: NasFrontRun;
  usb?: boolean;
}

const pool = (name: string): NasFrontRun => ({
  id: `zfs:${name}`,
  name,
  tech: "ZFS pool",
  rank: "pool",
});
const SYSTEM: NasFrontRun = { id: "system", name: "System", rank: "system" };
const LOOSE: NasFrontRun = {
  id: "loose",
  name: "No file system",
  rank: "loose",
};
const DATA: NasFrontRun = { id: "fs:a", name: "Data", rank: "fs" };
const RAID: NasFrontRun = { id: "raid", name: "RAID array", rank: "array" };

const groupsOf = (disks: readonly Disk[]) =>
  nasFrontGroups(
    disks,
    (d) => d.run,
    (d) => ({ id: d.device, device: d.device, shape: "hdd" }),
    (d) => d.usb === true,
  );

const shape = (disks: readonly Disk[]) =>
  groupsOf(disks).map((g) => [g.name, g.drives.map((d) => d.device)]);

describe("nasFrontGroups", () => {
  it("keeps every member of a pool in one group, however its names fall", () => {
    // The real shape: bulk on sda, sdb, sdg and sdh, with other disks between them.
    const bulk = pool("bulk");
    const apps = pool("apps");
    expect(
      shape([
        { device: "sda", run: bulk },
        { device: "sdb", run: bulk },
        { device: "sdc", run: SYSTEM },
        { device: "sdd", run: LOOSE },
        { device: "sde", run: apps },
        { device: "sdf", run: apps },
        { device: "sdg", run: bulk },
        { device: "sdh", run: bulk },
        { device: "sdi", run: LOOSE, usb: true },
        { device: "sdj", run: LOOSE, usb: true },
      ]),
    ).toEqual([
      ["apps", ["sde", "sdf"]],
      ["bulk", ["sda", "sdb", "sdg", "sdh"]],
      ["System", ["sdc"]],
      ["No file system", ["sdd", "sdi", "sdj"]],
    ]);
  });

  it("orders the pools by name, then the arrays, the file systems, the system and the rest", () => {
    expect(
      shape([
        { device: "sda", run: LOOSE },
        { device: "sdb", run: SYSTEM },
        { device: "sdc", run: DATA },
        { device: "sdd", run: RAID },
        { device: "sde", run: pool("tank") },
        { device: "sdf", run: pool("archive") },
      ]).map(([name]) => name),
    ).toEqual([
      "archive",
      "tank",
      "RAID array",
      "Data",
      "System",
      "No file system",
    ]);
  });

  it("puts a removable drive after the others in its group, then by device name", () => {
    expect(
      shape([
        { device: "sdi", run: LOOSE, usb: true },
        { device: "sdaa", run: LOOSE },
        { device: "sdb", run: LOOSE },
        { device: "sdc", run: LOOSE, usb: true },
      ]),
    ).toEqual([["No file system", ["sdb", "sdaa", "sdc", "sdi"]]]);
  });

  it("gives the same groups whatever order the disks come in", () => {
    const disks: Disk[] = [
      { device: "sdh", run: pool("bulk") },
      { device: "nvme0n1", run: SYSTEM },
      { device: "sda", run: pool("bulk") },
      { device: "sdd", run: LOOSE },
    ];
    expect(shape(disks)).toEqual(shape([...disks].reverse()));
  });

  it("keeps the run's words on its group", () => {
    const [group] = groupsOf([
      {
        device: "sda",
        run: { ...pool("bulk"), tech: "ZFS pool, RAID-Z1" },
      },
    ]);
    expect(group).toMatchObject({
      id: "zfs:bulk",
      name: "bulk",
      tech: "ZFS pool, RAID-Z1",
      rank: "pool",
    });
  });

  it("lists every drive in the drawing's order", () => {
    const groups = groupsOf([
      { device: "sdb", run: LOOSE },
      { device: "sda", run: pool("tank") },
    ]);
    expect(nasFrontDrives(groups).map((d) => d.device)).toEqual(["sda", "sdb"]);
  });

  it("orders device names as the kernel gives them", () => {
    expect(
      ["sdaa", "nvme10n1", "sdb", "sdz", "nvme2n1", "sda"].sort(compareDevices),
    ).toEqual(["nvme2n1", "nvme10n1", "sda", "sdb", "sdz", "sdaa"]);
  });

  it("has no group for no disks", () => {
    expect(groupsOf([])).toEqual([]);
  });
});
