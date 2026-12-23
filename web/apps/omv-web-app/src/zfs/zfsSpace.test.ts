// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { snapshotSpace, spaceBreakdown } from "./zfsSpace.ts";

const MIB = 1024 ** 2;
const GIB = 1024 ** 3;
const snaps = (...mib: number[]) => mib.map((m) => ({ used: m * MIB }));

describe("snapshotSpace", () => {
  it.each([
    {
      case: "no figure from an older plugin, one snapshot",
      row: {},
      list: snaps(40),
      want: { count: 1, total: null, shared: false },
    },
    {
      case: "no figure, two snapshots: the rule, never a sum",
      row: {},
      list: snaps(0, 0),
      want: { count: 2, total: null, shared: true },
    },
    {
      case: "no snapshots",
      row: { usedbysnapshots: 0 },
      list: [],
      want: { count: 0, total: 0, shared: false },
    },
    {
      case: "a folder deleted after two snapshots: far above their own figures",
      row: { usedbysnapshots: 1.5 * GIB + 52 * MIB },
      list: snaps(12, 36, 4),
      want: { count: 3, total: 1.5 * GIB + 52 * MIB, shared: true },
    },
    {
      case: "the total equals the sum: nothing shared",
      row: { usedbysnapshots: 52 * MIB },
      list: snaps(12, 36, 4),
      want: { count: 3, total: 52 * MIB, shared: false },
    },
    {
      case: "a little above the sum, under 1 MiB: not clearly more",
      row: { usedbysnapshots: 52 * MIB + 512 * 1024 },
      list: snaps(12, 36, 4),
      want: { count: 3, total: 52 * MIB + 512 * 1024, shared: false },
    },
    {
      case: "above by 2 MiB of 2 GiB: under 5%, not clearly more",
      row: { usedbysnapshots: 2 * GIB },
      list: snaps(1024, 1022),
      want: { count: 2, total: 2 * GIB, shared: false },
    },
    {
      case: "one snapshot never shares",
      row: { usedbysnapshots: GIB },
      list: snaps(10),
      want: { count: 1, total: GIB, shared: false },
    },
  ])("$case", ({ row, list, want }) => {
    expect(snapshotSpace(row, list)).toEqual(want);
  });
});

describe("spaceBreakdown", () => {
  const full = {
    usedbydataset: 3 * GIB,
    usedbysnapshots: GIB,
    usedbychildren: 0,
    usedbyrefreservation: 0,
  };

  it("is null when the plugin sends no breakdown, or only part of it", () => {
    expect(spaceBreakdown({}, false)).toBeNull();
    expect(
      spaceBreakdown({ ...full, usedbyrefreservation: undefined }, false),
    ).toBeNull();
  });

  it("leaves out an empty reservation and file systems inside when there are none", () => {
    expect(spaceBreakdown(full, false)).toEqual({
      files: 3 * GIB,
      snapshots: GIB,
      inside: null,
      reservation: null,
    });
  });

  it("shows file systems inside when there are some, even empty, and a reservation that holds space", () => {
    expect(
      spaceBreakdown({ ...full, usedbyrefreservation: 2 * GIB }, true),
    ).toEqual({
      files: 3 * GIB,
      snapshots: GIB,
      inside: 0,
      reservation: 2 * GIB,
    });
    expect(
      spaceBreakdown({ ...full, usedbychildren: GIB }, false)?.inside,
    ).toBe(GIB);
  });
});
