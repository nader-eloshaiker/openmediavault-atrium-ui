// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  PluginIndexColumn,
  PluginIndexTableConfig,
} from "@atrium-ui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import { gaugeOf, rowNounOf, rowTitleOf } from "./tableModel.ts";

const out = (...path: string[]) => ({ template: [{ out: { path } }] });

const table = (
  columns: PluginIndexColumn[],
  rowName?: PluginIndexTableConfig["rowName"],
): PluginIndexTableConfig => ({
  store: { call: "Example.getList" },
  columns,
  actions: [],
  ...(rowName === undefined ? {} : { rowName }),
});

// QNAP's overview (openmediavault-qnap 8.0.26): What, Sensor, Level.
const overview = table([
  { prop: "kind", name: "What", cell: "text" },
  { prop: "label", name: "Sensor", cell: "text" },
  { prop: "level", name: "Level", cell: "progressBar" },
]);

describe("rowTitleOf", () => {
  it("takes the plugin's own name for a row first", () => {
    const config = table(
      [{ prop: "comment", name: "Comment", cell: "text" }],
      out("sharedfoldername"),
    );
    expect(
      rowTitleOf(config, { sharedfoldername: "Media", comment: "old" }),
    ).toBe("Media");
  });

  it("takes the first text column with a value, in the plugin's order", () => {
    expect(
      rowTitleOf(overview, { kind: "Case fans", label: "Fan power" }),
    ).toBe("Case fans");
    // A sensor row leaves What empty: its Sensor names it, not "Entry 2".
    expect(rowTitleOf(overview, { kind: "", label: "Processor" })).toBe(
      "Processor",
    );
  });

  it("falls back to a field that names things, then to a short text", () => {
    const bare = table([{ prop: "level", name: "Level", cell: "progressBar" }]);
    expect(rowTitleOf(bare, { level: 3, devicefile: "/dev/sda" })).toBe(
      "/dev/sda",
    );
    expect(rowTitleOf(bare, { level: 3, name: "tank", id: "x1" })).toBe("tank");
    expect(rowTitleOf(bare, { level: 3, state: "online" })).toBe("online");
  });

  it("never names a row by a UUID, a long text or a number alone", () => {
    const bare = table([{ prop: "level", name: "Level", cell: "progressBar" }]);
    expect(
      rowTitleOf(bare, {
        uuid: "00000000-0000-4000-8000-000000000001",
        note: "x".repeat(41),
        level: 4,
      }),
    ).toBe("");
  });
});

describe("rowNounOf", () => {
  it.each([
    ["Disks", "Disk"],
    ["Ban Rules", "Ban Rule"],
    ["Fan sensors", "Fan sensor"],
    ["Repositories", "Repository"],
    ["Boxes", "Box"],
    ["Shares", "Share"],
  ])("%s gives %s", (title, noun) => {
    expect(rowNounOf(title)).toBe(noun);
  });

  it.each(["Overview", "Status", "Scheduled jobs for the pools", "Step 2"])(
    "%s gives none",
    (title) => {
      expect(rowNounOf(title)).toBeNull();
    },
  );
});

describe("gaugeOf", () => {
  const level = overview.columns[2] as PluginIndexColumn;
  const qnapLevel: PluginIndexColumn = {
    ...level,
    cellConfig: { text: out("text"), warningThreshold: out("warn") },
  };

  it("shows the plugin's own words and its threshold, as OMV's bar does", () => {
    expect(
      gaugeOf(qnapLevel, 91.4, {
        text: "64 °C, full speed at 70 °C",
        warn: 85.7,
      }),
    ).toEqual({
      value: 91.4,
      text: "64 °C, full speed at 70 °C",
      warning: true,
    });
    // A threshold of 0 is none (the fan rows): never a warning.
    expect(gaugeOf(qnapLevel, 100, { text: "100 %", warn: 0 })).toEqual({
      value: 100,
      text: "100 %",
      warning: false,
    });
  });

  it("says the level itself when the plugin gives no words, kept within 0 to 100", () => {
    expect(gaugeOf(level, "42.25", {})).toEqual({
      value: 42.25,
      text: "42.3 %",
      warning: false,
    });
    expect(gaugeOf(level, 120, {}).value).toBe(100);
    expect(gaugeOf(level, 7, {}).text).toBe("7 %");
  });

  it("has no level for a value that is not a number", () => {
    expect(gaugeOf(level, "n/a", {})).toEqual({
      value: null,
      text: "",
      warning: false,
    });
  });
});
