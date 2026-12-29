// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { zfsParentOf, zfsTrail } from "./zfsTrail.ts";

describe("zfsTrail", () => {
  it("is ZFS alone right under the ZFS page", () => {
    expect(zfsTrail(null)).toEqual([{ kind: "zfs" }]);
    expect(zfsTrail("")).toEqual([{ kind: "zfs" }]);
  });

  it("runs down through the pool and each file system to the one given", () => {
    expect(zfsTrail("tank")).toEqual([
      { kind: "zfs" },
      { kind: "pool", pool: "tank" },
    ]);
    expect(zfsTrail("tank/media/photos")).toEqual([
      { kind: "zfs" },
      { kind: "pool", pool: "tank" },
      { kind: "fs", path: "tank/media" },
      { kind: "fs", path: "tank/media/photos" },
    ]);
  });
});

describe("zfsParentOf", () => {
  it.each([
    ["tank/media/photos", "tank/media"],
    ["tank/media", "tank"],
    ["tank/vm1", "tank"],
    // A pool's own folder is under its pool.
    ["tank", "tank"],
  ])("%s is under %s", (path, parent) => {
    expect(zfsParentOf(path)).toBe(parent);
  });
});
