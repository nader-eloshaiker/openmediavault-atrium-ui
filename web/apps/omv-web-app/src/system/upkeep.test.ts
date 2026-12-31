// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import {
  installProgress,
  isSecurityUpdate,
  upkeepOrder,
  upkeepStage,
} from "./upkeep.ts";

const none = {
  updates: 0,
  restartNeeded: false,
  installing: false,
  restarting: false,
};

describe("upkeepStage", () => {
  it("is nothing when nothing is to do", () => {
    expect(upkeepStage(none)).toBeNull();
  });

  it("puts waiting updates before a restart: install them, then restart once", () => {
    expect(upkeepStage({ ...none, updates: 3, restartNeeded: true })).toBe(
      "updates",
    );
    expect(upkeepStage({ ...none, restartNeeded: true })).toBe("restart");
  });

  it("puts work under way first", () => {
    expect(upkeepStage({ ...none, updates: 3, installing: true })).toBe(
      "installing",
    );
    expect(
      upkeepStage({ ...none, restartNeeded: true, restarting: true }),
    ).toBe("restarting");
  });
});

describe("isSecurityUpdate", () => {
  it("is a package from a security archive", () => {
    expect(isSecurityUpdate({ repository: "Debian/stable-security" })).toBe(
      true,
    );
    expect(
      isSecurityUpdate({ repository: "Debian-Security/trixie-security" }),
    ).toBe(true);
    expect(isSecurityUpdate({ repository: "Debian/stable" })).toBe(false);
    expect(
      isSecurityUpdate({ repository: "openmediavault.org archive/synchrony" }),
    ).toBe(false);
    expect(isSecurityUpdate({ repository: "" })).toBe(false);
  });
});

describe("upkeepOrder", () => {
  it("lists security updates first, then by name", () => {
    const order = upkeepOrder([
      { name: "tzdata", repository: "Debian/stable" },
      { name: "openssl", repository: "Debian/stable-security" },
      { name: "base-files", repository: "Debian/stable" },
      { name: "libssl3t64", repository: "Debian/stable-security" },
    ]).map((p) => p.name);
    expect(order).toEqual(["libssl3t64", "openssl", "base-files", "tzdata"]);
  });
});

describe("installProgress", () => {
  it("starts above nothing and counts fetched, unpacked and set-up packages", () => {
    expect(installProgress("", 2)).toBeCloseTo(0.05);
    const half = "Get:1 x\nGet:2 x\nUnpacking a (1) ...\n";
    expect(installProgress(half, 2)).toBeCloseTo(0.05 + 0.5 * 0.87);
  });

  it("stays short of the end until the task ends", () => {
    const all =
      "Get:1 a\nUnpacking a\nSetting up a\nGet:2 b\nUnpacking b\nSetting up b\nGet:3 c\n";
    expect(installProgress(all, 2)).toBe(0.92);
  });
});
