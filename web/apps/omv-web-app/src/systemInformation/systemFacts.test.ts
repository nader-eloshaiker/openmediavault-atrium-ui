// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import {
  factsAsText,
  loadFigures,
  positiveNumber,
  presentText,
  processorReported,
} from "./systemFacts.ts";

describe("loadFigures", () => {
  it("gives the three averages with two decimals", () => {
    expect(loadFigures({ "1min": 0.04, "5min": 1.5, "15min": 0 })).toEqual({
      one: "0.04",
      five: "1.50",
      fifteen: "0.00",
    });
  });

  it.each([undefined, {}, { "1min": 0.1, "5min": 0.2 }])(
    "is null when an average is missing (%o)",
    (load) => {
      expect(loadFigures(load)).toBeNull();
    },
  );
});

describe("positiveNumber and presentText", () => {
  it.each([
    [4, 4],
    [3914.5, 3914.5],
    [0, null],
    [-1, null],
    [null, null],
    [undefined, null],
    [Number.NaN, null],
  ])("positiveNumber(%o) is %o", (value, expected) => {
    expect(positiveNumber(value)).toBe(expected);
  });

  it.each([
    ["Linux 6.12", "Linux 6.12"],
    ["", null],
    ["  ", null],
    [null, null],
    [undefined, null],
  ])("presentText(%o) is %o", (value, expected) => {
    expect(presentText(value)).toBe(expected);
  });
});

describe("processorReported", () => {
  it.each([
    [{ cpuModelName: null, cpuCores: null, cpuMhz: null }, false],
    [{}, false],
    [{ cpuModelName: "", cpuCores: 0 }, false],
    [{ cpuModelName: "Cortex-A72" }, true],
    [{ cpuCores: 4 }, true],
    [{ cpuMhz: 1500 }, true],
  ])("%o is %o", (info, expected) => {
    expect(processorReported(info)).toBe(expected);
  });
});

describe("factsAsText", () => {
  it("writes one line per fact, Label: value, and says what was not reported", () => {
    expect(
      factsAsText(
        [
          { label: "Name", value: "nas" },
          { label: "Processor", value: null },
          { label: "Memory", value: "3.8\u00a0GiB" },
        ],
        "Not reported",
      ),
    ).toBe("Name: nas\nProcessor: Not reported\nMemory: 3.8 GiB");
  });

  it("keeps a value with a line break on its own line", () => {
    expect(
      factsAsText(
        [{ label: "Version", value: "8.6.1\nName: forged" }],
        "Not reported",
      ),
    ).toBe("Version: 8.6.1 Name: forged");
  });
});
