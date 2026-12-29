// SPDX-License-Identifier: GPL-3.0-or-later
import type { MdArray, ZfsObject } from "@atrium-ui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import { arrayHere, arrayNames, poolHere, poolNames } from "./areaObjects.ts";

const row = (path: string, type: string) => ({ path, type }) as ZfsObject;
const md = (devicefile: string) => ({ devicefile }) as MdArray;

describe("poolNames", () => {
  it("lists the pools only, by name, and leaves out a name with no page", () => {
    expect(
      poolNames([
        row("tank", "Pool"),
        row("tank/media", "Filesystem"),
        row("backup", "Pool"),
        row("tank/vm1", "Volume"),
        row("9bad", "Pool"),
        row("my pool", "Pool"),
      ]),
    ).toEqual(["backup", "my pool", "tank"]);
  });

  it("is empty before the list is read", () => {
    expect(poolNames(undefined)).toEqual([]);
  });
});

describe("arrayNames", () => {
  it("lists the arrays with a page, a number read as a number", () => {
    expect(
      arrayNames([
        md("/dev/md10"),
        md("/dev/md2"),
        md("/dev/md/data"),
        md("/dev/md0"),
      ]),
    ).toEqual(["md0", "md2", "md10"]);
    expect(arrayNames(undefined)).toEqual([]);
  });
});

describe("poolHere", () => {
  it.each([
    ["/storage/zfs/pools/tank", { pool: "tank" }, "tank"],
    ["/storage/zfs/pools/tank/add", { pool: "tank" }, "tank"],
    ["/storage/zfs/pools/tank/replace", { pool: "tank" }, "tank"],
    ["/storage/zfs/fs/tank/media", { _splat: "tank/media" }, "tank"],
    [
      "/storage/zfs/fs/tank/media/photos",
      { _splat: "tank/media/photos" },
      "tank",
    ],
    ["/storage/zfs/volumes/tank/vm1", { _splat: "tank/vm1" }, "tank"],
    ["/storage/zfs/pools/9bad", { pool: null }, null],
    ["/storage/zfs/fs/", { _splat: "" }, null],
    ["/storage/zfs", {}, null],
    ["/storage/zfs/create", {}, null],
    ["/add-ons/zfs/snapshotjobs", {}, null],
    ["/storage/disks/sda", { _splat: "tank" }, null],
  ])("%s is on %s", (pathname, params, pool) => {
    expect(poolHere(pathname, params)).toBe(pool);
  });
});

describe("arrayHere", () => {
  it.each([
    ["/storage/md/md0", { array: "md0" }, "md0"],
    ["/storage/md/md0/add", { array: "md0" }, "md0"],
    ["/storage/md/create", {}, null],
    ["/storage/md", {}, null],
    ["/storage/md/bad", { array: null }, null],
    ["/storage/disks/sda", { array: "md0" }, null],
  ])("%s is on %s", (pathname, params, array) => {
    expect(arrayHere(pathname, params)).toBe(array);
  });
});
