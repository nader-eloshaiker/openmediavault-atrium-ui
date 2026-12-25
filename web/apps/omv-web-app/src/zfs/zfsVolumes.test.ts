// SPDX-License-Identifier: GPL-3.0-or-later
// The volume rules (slice 23): the address, the size in whole binary units, thin or not by the plugin's
// icon, a new size that only grows, and why a volume cannot be deleted now.
import { CONTRACT_EXAMPLES } from "@atrium-ui/react-api-omv/examples";
import type {
  ZfsObject,
  ZfsSnapshot,
} from "@atrium-ui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import { GIB, TIB } from "./zfsModel.ts";
import {
  isVolumeAddress,
  MIB,
  resizeProblem,
  thinOf,
  volumeDeleteBlockers,
  volumeDevice,
  volumeSizeBytes,
  volumeSizeFields,
  volumeSizeValue,
  volumesOn,
} from "./zfsVolumes.ts";

const row = (patch: Partial<ZfsObject>): ZfsObject =>
  ({
    id: `root/pool-tank/${patch.path ?? "tank/vm-disk"}`,
    parentid: "root/pool-tank",
    name: "vm-disk",
    type: "Volume",
    icon: "images/zfs_thinvol.png",
    path: "tank/vm-disk",
    size: 20 * GIB,
    used: 640 * MIB,
    available: 20 * GIB - 640 * MIB,
    mountpoint: "n/a",
    ...patch,
  }) as ZfsObject;

const snapshot = (fs: string, name: string): ZfsSnapshot =>
  ({
    path: `${fs}@${name}`,
    parent: fs,
    name,
    used: 0,
    refer: 0,
  }) as unknown as ZfsSnapshot;

describe("a volume's address", () => {
  it("takes a pool and at least one part after it", () => {
    expect(isVolumeAddress("tank/vm-disk")).toBe(true);
    expect(isVolumeAddress("tank/vms/disk0")).toBe(true);
    expect(isVolumeAddress("tank")).toBe(false);
    expect(isVolumeAddress("tank/../etc")).toBe(false);
    expect(isVolumeAddress("")).toBe(false);
    expect(isVolumeAddress(7)).toBe(false);
  });

  it("names the device udev makes for it", () => {
    expect(volumeDevice("tank/vm-disk")).toBe("/dev/zvol/tank/vm-disk");
  });
});

describe("a volume's size", () => {
  it("is sent as a whole number and its binary unit", () => {
    expect(volumeSizeValue({ amount: "20", unit: "G" })).toBe("20G");
    expect(volumeSizeValue({ amount: " 512 ", unit: "M" })).toBe("512M");
    expect(volumeSizeValue({ amount: "2", unit: "T" })).toBe("2T");
  });

  it("refuses what is not a whole number from 1 to 9999999", () => {
    for (const amount of [
      "",
      "0",
      "07",
      "1.5",
      "-1",
      "1e3",
      "12345678",
      "20G",
    ]) {
      expect(volumeSizeValue({ amount, unit: "G" })).toBeNull();
      expect(volumeSizeBytes({ amount, unit: "G" })).toBeNull();
    }
  });

  it("counts MiB, GiB and TiB as powers of 1024", () => {
    expect(volumeSizeBytes({ amount: "1", unit: "M" })).toBe(1024 ** 2);
    expect(volumeSizeBytes({ amount: "20", unit: "G" })).toBe(20 * 1024 ** 3);
    expect(volumeSizeBytes({ amount: "3", unit: "T" })).toBe(3 * 1024 ** 4);
  });

  it("shows a size in the largest unit it is a whole number of", () => {
    expect(volumeSizeFields(2 * TIB)).toEqual({ amount: "2", unit: "T" });
    expect(volumeSizeFields(20 * GIB)).toEqual({ amount: "20", unit: "G" });
    expect(volumeSizeFields(1536 * MIB)).toEqual({ amount: "1536", unit: "M" });
    // ZFS rounds a volume to its block size; a part of a MiB shows rounded up.
    expect(volumeSizeFields(MIB + 1)).toEqual({ amount: "2", unit: "M" });
    expect(volumeSizeFields(0)).toEqual({ amount: "", unit: "G" });
  });
});

describe("thin or not", () => {
  it.each([
    ["the plugin's thin icon", { icon: "images/zfs_thinvol.png" }, "thin"],
    [
      "space set aside beyond the data",
      { icon: "images/save.png", usedbyrefreservation: GIB },
      "full",
    ],
    [
      "no space set aside, with the icon every volume gets",
      { icon: "images/save.png", usedbyrefreservation: 0 },
      "thin",
    ],
    ["the plugin's other icon alone", { icon: "images/save.png" }, "unknown"],
    ["an icon it does not know alone", { icon: "images/other.png" }, "unknown"],
  ] as const)("%s", (_what, patch, want) => {
    expect(thinOf(row(patch))).toBe(want);
  });

  it("tells the captured volumes apart (plugin 8.1.7)", () => {
    // The example's rows are deeply read-only; thinOf reads two of their fields.
    const rows = CONTRACT_EXAMPLES.zfsListPools.withVolumes.value.data.filter(
      (r) => r.type === "Volume",
    );
    expect(rows.map((r) => [r.path, thinOf(r)])).toEqual([
      ["tank/vm-disk", "full"],
      ["tank/vm-thin", "thin"],
    ]);
  });
});

describe("a new size (grow only)", () => {
  it("takes only a larger whole size", () => {
    expect(resizeProblem({ amount: "30", unit: "G" }, 20 * GIB)).toBeNull();
    expect(resizeProblem({ amount: "20", unit: "G" }, 20 * GIB)).toBe(
      "notLarger",
    );
    expect(resizeProblem({ amount: "10240", unit: "M" }, 20 * GIB)).toBe(
      "notLarger",
    );
    expect(resizeProblem({ amount: "1.5", unit: "T" }, 20 * GIB)).toBe(
      "invalid",
    );
  });
});

describe("a pool's volumes", () => {
  it("are its rows of type Volume, in the server's order", () => {
    const rows = [
      row({ path: "tank/vm-disk" }),
      row({ path: "tank/media", type: "Filesystem" }),
      row({ path: "backup/vm2" }),
      row({ path: "tank/vm3" }),
    ];
    expect(volumesOn(rows, "tank").map((r) => r.path)).toEqual([
      "tank/vm-disk",
      "tank/vm3",
    ]);
  });
});

describe("deleting a volume", () => {
  const vm = row({});
  const rows = [vm];

  it("waits for the snapshot list", () => {
    expect(
      volumeDeleteBlockers(vm, rows, { failed: false }, false, false),
    ).toBe(null);
  });

  it("is free when nothing holds it", () => {
    expect(
      volumeDeleteBlockers(vm, rows, { data: [], failed: false }, false, false),
    ).toEqual([]);
  });

  it("is refused with its snapshots, counting only its own", () => {
    const data = [
      snapshot("tank/vm-disk", "a"),
      snapshot("tank/vm-disk", "b"),
      snapshot("tank/vm-disk-old", "c"),
    ];
    expect(
      volumeDeleteBlockers(vm, rows, { data, failed: false }, false, false),
    ).toEqual([{ kind: "snapshots", count: 2 }]);
  });

  it("is refused with anything inside it, an unknown pool or another change", () => {
    const inner = row({ path: "tank/vm-disk/part" });
    const found = volumeDeleteBlockers(
      vm,
      [vm, inner],
      { data: [], failed: false },
      true,
      true,
    );
    expect(found?.map((b) => b.kind)).toEqual([
      "inside",
      "unknown",
      "changing",
    ]);
  });

  it("is refused when the snapshots cannot be read", () => {
    const error = new Error("down");
    expect(
      volumeDeleteBlockers(vm, rows, { failed: true, error }, false, false),
    ).toEqual([{ kind: "unread", error }]);
  });
});
