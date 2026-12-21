// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin graph's picture address (UI-10, second exception): only /download.php for Rrd.getGraph,
// with a checked name, a period of the fixed list and a time; anything else gives no address.
import { describe, expect, it } from "vitest";
import {
  GRAPH_PERIODS,
  graphImageAddress,
  type GraphPeriod,
} from "./graphs.ts";

describe("graphImageAddress (UI-10)", () => {
  it("builds the classic interface's address for each period", () => {
    for (const period of GRAPH_PERIODS) {
      const address = graphImageAddress("nut-charge", period, 1766300000);
      expect(address).toBe(
        `/download.php?service=Rrd&method=getGraph&params=${encodeURIComponent(
          JSON.stringify({ kind: "nut-charge", period }),
        )}&time=1766300000`,
      );
      const url = new URL(address ?? "", "https://nas.example.org");
      expect(url.origin).toBe("https://nas.example.org");
      expect(url.pathname).toBe("/download.php");
      expect([...url.searchParams.keys()]).toEqual([
        "service",
        "method",
        "params",
        "time",
      ]);
      expect(JSON.parse(url.searchParams.get("params") ?? "")).toEqual({
        kind: "nut-charge",
        period,
      });
    }
  });

  it("takes letters, digits, - and _ in a name", () => {
    expect(graphImageAddress("disk_ops-SDA1", "day", 1)).not.toBeNull();
  });

  it.each([
    "",
    "nut/../charge",
    "nut charge",
    "nut.charge",
    'nut","period":"year',
    "nut&method=other",
    "nut%2F",
    "a".repeat(65),
  ])("refuses the name %j", (name) => {
    expect(graphImageAddress(name, "day", 1)).toBeNull();
  });

  it("refuses a period outside the fixed list", () => {
    for (const period of ["minute", "", "day&x=1", "DAY"]) {
      expect(
        graphImageAddress("nut-charge", period as GraphPeriod, 1),
      ).toBeNull();
    }
  });

  it("refuses a time that is not a whole number of seconds", () => {
    for (const time of [Number.NaN, 1.5, -1, Number.POSITIVE_INFINITY]) {
      expect(graphImageAddress("nut-charge", "day", time)).toBeNull();
    }
  });
});
