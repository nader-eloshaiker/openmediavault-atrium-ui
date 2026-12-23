// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import {
  arrayOrder,
  glyphDiskCount,
  levelBlocks,
  levelWidth,
  needsAttention,
  type PictureMember,
  ROW_GLYPH,
  rowGlyphDisks,
  rowSubset,
} from "./arrayPicture.ts";

const letters = (rows: ReturnType<typeof levelBlocks>) =>
  rows.map((row) => row.map((b) => (b ? b.letter : "-")).join(""));

describe("levelBlocks", () => {
  it("keeps a copy of every block on every disk of a mirror", () => {
    expect(letters(levelBlocks("raid1", 3))).toEqual(["AAA", "BBB", "CCC"]);
  });

  it("moves parity one disk to the left each row", () => {
    expect(letters(levelBlocks("raid5", 3))).toEqual(["ABP", "CPD", "PEF"]);
  });

  it("keeps two parity blocks per row with double parity", () => {
    const rows = levelBlocks("raid6", 4);
    for (const row of rows) {
      expect(row.filter((b) => b?.parity)).toHaveLength(2);
    }
  });

  it("mirrors pairs and stripes across them", () => {
    expect(letters(levelBlocks("raid10", 4))).toEqual(["AABB", "CCDD", "EEFF"]);
  });

  it("spreads a stripe with no copy", () => {
    expect(letters(levelBlocks("raid0", 2))).toEqual(["AB", "CD", "EF"]);
  });

  it("fills the first disk of a join before the next", () => {
    expect(letters(levelBlocks("linear", 2))).toEqual(["AD", "B-", "C-"]);
  });
});

describe("the glyph's size", () => {
  it("draws at least the disks a level needs, and at most five", () => {
    expect(glyphDiskCount("raid6", 2)).toBe(4);
    expect(glyphDiskCount("raid5", 0)).toBe(3);
    expect(glyphDiskCount("raid1", 8)).toBe(5);
  });

  it("is as wide as its columns and the gaps between them", () => {
    expect(levelWidth(2)).toBe(32);
  });
});

describe("arrayOrder", () => {
  it("stands the spares apart, after the disks in the array", () => {
    const members: PictureMember[] = [
      { id: "sdd", role: "spare", shape: "hdd" },
      { id: "sdb", role: "failed", shape: "hdd" },
      { id: "", role: "missing", shape: "disk" },
    ];
    const { inside, spares } = arrayOrder(members);
    expect(inside.map((m) => m.role)).toEqual(["failed", "missing"]);
    expect(spares.map((m) => m.id)).toEqual(["sdd"]);
  });
});

describe("a list row's pictures (owner, 2026-12-23: large enough to read)", () => {
  it("draws the row glyph 40px tall with two rows, at most four disks unless the layout needs more", () => {
    expect(ROW_GLYPH.tall).toBe(40);
    expect(ROW_GLYPH.rows).toBe(2);
    expect(rowGlyphDisks(5, 2)).toBe(4);
    expect(rowGlyphDisks(2, 2)).toBe(2);
    // RAID-Z3 needs five disks to show its three parity blocks.
    expect(rowGlyphDisks(5, 5)).toBe(5);
  });

  it("draws up to five disks, past that four and the count of the rest", () => {
    const disks = (n: number): PictureMember[] =>
      Array.from({ length: n }, (_, i) => ({
        id: `sd${String.fromCharCode(98 + i)}`,
        role: "working",
        shape: "hdd",
      }));
    expect(rowSubset(disks(5), needsAttention)).toEqual({
      shown: disks(5),
      more: 0,
    });
    const many = rowSubset(disks(8), needsAttention);
    expect(many.shown.map((m) => m.id)).toEqual(["sdb", "sdc", "sdd", "sde"]);
    expect(many.more).toBe(4);
  });

  it("never leaves out a disk in trouble, and keeps the order", () => {
    const members: PictureMember[] = [
      ...["sdb", "sdc", "sdd", "sde", "sdf", "sdg"].map(
        (id): PictureMember => ({ id, role: "working", shape: "hdd" }),
      ),
      { id: "sdh", role: "failed", shape: "hdd" },
      { id: "sdi", role: "spare", shape: "hdd" },
    ];
    const { shown, more } = rowSubset(members, needsAttention);
    expect(shown.map((m) => m.id)).toEqual(["sdb", "sdc", "sdd", "sdh"]);
    expect(more).toBe(4);
  });
});
