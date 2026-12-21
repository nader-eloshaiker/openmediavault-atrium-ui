// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { keyed } from "./keyed.ts";

describe("keyed", () => {
  it("keys each item by its label", () => {
    expect(keyed(["a", "b"], (s) => s).map((k) => k.key)).toEqual(["a", "b"]);
  });

  it("numbers a repeated label", () => {
    expect(keyed(["a", "b", "a", "a"], (s) => s).map((k) => k.key)).toEqual([
      "a",
      "b",
      "a#2",
      "a#3",
    ]);
  });

  it("keeps the items in order", () => {
    const items = [{ n: 1 }, { n: 2 }];
    expect(keyed(items, () => "x").map((k) => k.item)).toEqual(items);
  });
});
