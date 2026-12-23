// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { pathOf, segmentsOf } from "./folderPath.ts";

describe("a folder field's path", () => {
  it("reads the folders of a typed path, never a step up", () => {
    expect(segmentsOf("srv/compose/")).toEqual(["srv", "compose"]);
    expect(segmentsOf("/srv//compose")).toEqual(["srv", "compose"]);
    expect(segmentsOf("srv/../etc/./x")).toEqual(["srv", "etc", "x"]);
    expect(segmentsOf("")).toEqual([]);
  });

  it("writes the path as OMV's field does", () => {
    expect(pathOf(["srv", "compose"])).toBe("srv/compose/");
    expect(pathOf([])).toBe("/");
  });
});
