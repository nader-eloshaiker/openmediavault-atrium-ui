// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { diskRowKind, hotness, iconOfUse, KIND_ICON } from "./diskRowLook.ts";

describe("diskRowKind", () => {
  it.each([
    ["nvme0n1", "nvme", "nvme"],
    ["sda", "ssd", "ssd"],
    ["sdb", "hdd", "hdd"],
    ["mmcblk0", "emmc", "emmc"],
    ["mmcblk0", null, "emmc"],
    ["sdc", null, "other"],
    ["sde", undefined, "other"],
  ] as const)("%s known as %s is %s", (name, kind, expected) => {
    expect(diskRowKind(name, kind)).toBe(expected);
  });

  it("draws an eMMC or SD card as the card, and an unknown disk as the plain disk", () => {
    expect(KIND_ICON.emmc).toBe("disk-card");
    expect(KIND_ICON.other).toBe("disk");
    expect(KIND_ICON.nvme).toBe("disk-nvme");
  });
});

describe("iconOfUse", () => {
  const fs = {
    label: "data",
    type: "ext4",
    device: "/dev/sdb1",
    address: null,
  };
  it.each([
    [{ kind: "system" }, "nas"],
    [{ kind: "fsInUse", fs, used: true }, "file-system"],
    [{ kind: "fsSetUp", fs }, "file-system"],
    [{ kind: "raid", array: { devicefile: "/dev/md0" } }, "raid-array"],
    [{ kind: "zfs", pool: "tank" }, "zfs-pool"],
    [{ kind: "wiping" }, "wipe"],
    [{ kind: "none" }, null],
    [{ kind: "unknown" }, null],
    [{ kind: "swap" }, null],
  ])("%o", (use, expected) => {
    expect(iconOfUse(use as Parameters<typeof iconOfUse>[0])).toBe(expected);
  });
});

describe("hotness", () => {
  it.each([
    [39, 50, null],
    [50, 50, "warning"],
    [55, 50, "critical"],
    [70, 0, null],
    [null, 50, null],
  ] as const)("%s °C with a limit of %s", (c, limit, expected) => {
    expect(hotness(c, limit)).toBe(expected);
  });
});
