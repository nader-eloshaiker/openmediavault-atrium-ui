// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { zfsCacheShares, zfsCacheSize } from "./zfsCache.ts";

const GIB = 1024 ** 3;

describe("zfsCacheSize", () => {
  it("reads the current size from OpenZFS 2.4's zarcsummary", () => {
    const report = [
      "ARC status:",
      "        Total memory size:                                      62.7 GiB",
      "        Target size (adaptive):                        65.7 %   43.0 GiB",
      "        Current size:                                  65.7 %   40.6 GiB",
      "        Free memory size:                                       11.2 GiB",
    ].join("\n\r");
    expect(zfsCacheSize(report)).toBe(Math.round(40.6 * GIB));
  });

  it("reads it from arc_summary before 2.4", () => {
    const report =
      "ARC status:                                                      HEALTHY\n\r" +
      "ARC size (current):                                    48.2 %    7.5 GiB\n\r" +
      "        Target size (adaptive):                        50.0 %    7.8 GiB";
    expect(zfsCacheSize(report)).toBe(Math.round(7.5 * GIB));
  });

  it("reads a size under one per cent, and in MiB", () => {
    expect(
      zfsCacheSize(
        "        Current size:                                < 0.1 %   24.0 MiB",
      ),
    ).toBe(24 * 1024 ** 2);
  });

  it("is null for the plugin's sentence when ZFS's counters are missing", () => {
    expect(
      zfsCacheSize(
        "ARC statistics unavailable (/proc/spl/kstat/zfs/arcstats not found).",
      ),
    ).toBeNull();
    expect(zfsCacheSize("")).toBeNull();
  });
});

describe("zfsCacheShares", () => {
  const memory = [
    { t: 1000, v: 80 },
    { t: 3000, v: 81 },
    { t: 5000, v: null },
    { t: 7000, v: 79 },
  ];

  it("takes the newest reading at or before each time, as a share of the memory", () => {
    expect(
      zfsCacheShares(
        memory,
        [
          { t: 2000, bytes: 50 },
          { t: 6000, bytes: 60 },
        ],
        100,
      ),
    ).toEqual([
      { t: 1000, v: null },
      { t: 3000, v: 50 },
      { t: 5000, v: null },
      { t: 7000, v: 60 },
    ]);
  });

  it("is never more than the memory used", () => {
    expect(
      zfsCacheShares([{ t: 1000, v: 20 }], [{ t: 0, bytes: 90 }], 100),
    ).toEqual([{ t: 1000, v: 20 }]);
  });

  it("is empty without readings or without the memory's total", () => {
    expect(zfsCacheShares(memory, [], 100)).toEqual([]);
    expect(zfsCacheShares(memory, [{ t: 0, bytes: 1 }], null)).toEqual([]);
  });
});
