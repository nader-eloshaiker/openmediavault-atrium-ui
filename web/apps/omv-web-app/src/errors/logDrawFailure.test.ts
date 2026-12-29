// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it, vi } from "vitest";
import { describeFailure, logDrawFailure } from "./logDrawFailure.ts";

describe("describeFailure", () => {
  it("names an Error by its name and message, never its stack", () => {
    const e = new TypeError("x is undefined");
    expect(describeFailure(e)).toBe("TypeError: x is undefined");
    expect(describeFailure(e)).not.toContain("at ");
  });

  it("reads a plain object's message (issue #186)", () => {
    expect(describeFailure({ message: "No such disk" })).toBe(
      "Object: No such disk",
    );
  });

  it("says when there is no message", () => {
    expect(describeFailure({ code: 3 })).toBe("Object: (no message)");
    expect(describeFailure("boom")).toBe("string: boom");
  });

  it("keeps the line short and on one line", () => {
    const line = describeFailure(new Error(`a\n${"b".repeat(400)}`));
    expect(line).not.toContain("\n");
    expect(line.length).toBeLessThanOrEqual(301);
  });
});

describe("logDrawFailure", () => {
  it("writes one console line with what failed", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    logDrawFailure("the dashboard map", { message: "bad" });
    expect(spy).toHaveBeenCalledWith(
      "Atrium UI could not draw the dashboard map. Object: bad",
    );
    spy.mockRestore();
  });
});
