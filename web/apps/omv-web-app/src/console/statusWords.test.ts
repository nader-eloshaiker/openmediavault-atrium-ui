// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { statusOfWord } from "./statusWords.ts";

describe("statusOfWord", () => {
  it.each([
    ["ONLINE", "ok"],
    ["DEGRADED", "warning"],
    ["FAULTED", "critical"],
    ["OFFLINE", "stopped"],
    ["PASSED", "ok"],
    ["FAILED!", "critical"],
    ["active sync", "ok"],
    ["clean, degraded", "warning"],
    ["removed", "unknown"],
    [" ONLINE ", "ok"],
  ])("reads %j as %s", (word, status) => {
    expect(statusOfWord(word)).toBe(status);
  });

  it.each(["online", "No known data errors", "", "clean, checking"])(
    "leaves %j as text",
    (word) => {
      expect(statusOfWord(word)).toBeNull();
    },
  );
});
