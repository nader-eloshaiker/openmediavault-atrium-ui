// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import {
  replicationJobCovers,
  replicationKind,
  scrubJobCovers,
  snapshotJobCovers,
} from "./zfsJobs.ts";

describe("scrubJobCovers", () => {
  it.each([
    [{ pool: "tank" }, "tank", true],
    [{ pool: "*" }, "tank", true],
    [{ pool: "backup" }, "tank", false],
    [{ pool: "tank2" }, "tank", false],
    [{ pool: "tank" }, "", false],
    [{}, "tank", false],
    [{ pool: 7 }, "tank", false],
  ])("%j on %s is %s", (row, pool, covered) => {
    expect(scrubJobCovers(row, pool)).toBe(covered);
  });
});

describe("snapshotJobCovers", () => {
  it.each([
    // The file system itself, recursive or not.
    [{ dataset: "tank/media", recursive: false }, "tank/media", true],
    [{ dataset: "tank/media", recursive: true }, "tank/media", true],
    // Below the job's file system only when the job takes its children.
    [{ dataset: "tank", recursive: true }, "tank/media", true],
    [{ dataset: "tank", recursive: true }, "tank/media/photos", true],
    [{ dataset: "tank", recursive: "1" }, "tank/media", true],
    [{ dataset: "tank", recursive: false }, "tank/media", false],
    [{ dataset: "tank" }, "tank/media", false],
    // A sibling with a shared name prefix is not below.
    [{ dataset: "tank/media", recursive: true }, "tank/media2", false],
    [{ dataset: "tank/media2", recursive: false }, "tank/media", false],
    // Above is not covered.
    [{ dataset: "tank/media", recursive: true }, "tank", false],
    [{ dataset: "", recursive: true }, "tank/media", false],
  ])("%j on %s is %s", (row, fs, covered) => {
    expect(snapshotJobCovers(row, fs)).toBe(covered);
  });
});

describe("replicationKind", () => {
  it.each([
    [{ type: "local" }, "local"],
    [{ type: "remote" }, "remote"],
    [{ type: "pull" }, "pull"],
    [{}, "local"],
    [{ type: "other" }, "local"],
  ] as const)("%j is %s", (row, kind) => {
    expect(replicationKind(row)).toBe(kind);
  });
});

describe("replicationJobCovers", () => {
  const local = { type: "local", dataset: "tank/media", dest: "backup/media" };
  const push = {
    type: "remote",
    remotehost: "nas2.example.org",
    dataset: "tank/media",
    dest: "tank/media",
  };
  const pull = {
    type: "pull",
    remotehost: "nas2.example.org",
    dataset: "tank/media",
    dest: "backup/archive",
  };

  it("takes a local job on its source and on its destination", () => {
    expect(replicationJobCovers(local, "tank/media")).toBe(true);
    expect(replicationJobCovers(local, "backup/media")).toBe(true);
    expect(replicationJobCovers(local, "backup")).toBe(false);
  });

  it("takes a push job on its source only: its destination is on the other host", () => {
    expect(replicationJobCovers(push, "tank/media")).toBe(true);
    expect(
      replicationJobCovers({ ...push, dataset: "tank/x" }, "tank/media"),
    ).toBe(false);
  });

  it("takes a pull job on its destination only: its dataset is on the other host", () => {
    expect(replicationJobCovers(pull, "backup/archive")).toBe(true);
    expect(replicationJobCovers(pull, "tank/media")).toBe(false);
  });

  it("takes a recursive job below its source, never a sibling with a shared prefix", () => {
    const tree = {
      type: "local",
      dataset: "tank",
      dest: "backup/tank",
      recursive: true,
    };
    expect(replicationJobCovers(tree, "tank/media")).toBe(true);
    expect(
      replicationJobCovers({ ...tree, recursive: false }, "tank/media"),
    ).toBe(false);
    expect(
      replicationJobCovers({ ...local, recursive: true }, "tank/media2"),
    ).toBe(false);
  });

  it("matches a destination whole", () => {
    expect(replicationJobCovers(local, "backup/media2")).toBe(false);
    expect(
      replicationJobCovers({ type: "local", dataset: "", dest: "" }, ""),
    ).toBe(false);
  });
});
