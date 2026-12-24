// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  PluginIndexCall,
  PluginIndexColumn,
  PluginIndexTableConfig,
} from "@atrium-ui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import {
  emptyNounOf,
  gaugeOf,
  inRunningText,
  isListRead,
  rowNounOf,
  rowTitleOf,
  storeParams,
} from "./tableModel.ts";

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

const callWith = (request: Record<string, unknown>): PluginIndexCall =>
  ({
    service: "zfs",
    method: "getSnapshotJobList",
    role: "admin",
    readonly: true,
    task: false,
    destructive: null,
    request,
    picker: null,
    usedBy: ["snapshotjobs"],
    from: {},
  }) as PluginIndexCall;

// openmediavault-zfs's getSnapshotJobList checks its parameters against rpc.common.getlist.
const GETLIST = callWith({
  type: "object",
  properties: {
    start: { type: "integer" },
    limit: { type: ["integer", "null"] },
    sortfield: { type: ["string", "null"] },
    sortdir: { type: ["string", "null"] },
    search: { type: ["string", "integer", "null"] },
  },
  required: ["start", "limit"],
  "x-omv-datamodel": "rpc.common.getlist",
});
// A list method that checks nothing: the tool names the paging the classic page sends.
const UNCHECKED = callWith({
  type: "object",
  properties: { start: {}, limit: {} },
  additionalProperties: false,
  "x-omv-datamodel": null,
});
// A read that takes nothing.
const PLAIN = callWith({
  type: "object",
  properties: {},
  additionalProperties: false,
  "x-omv-datamodel": null,
});

describe("isListRead", () => {
  it.each([
    ["rpc.common.getlist", GETLIST, true],
    [
      "a plugin's own getlist datamodel",
      callWith({ properties: {}, "x-omv-datamodel": "rpc.zfs.getlist" }),
      true,
    ],
    ["the paging fields of a method that checks nothing", UNCHECKED, true],
    ["a read that takes nothing", PLAIN, false],
    ["no call", undefined, false],
  ])("%s", (_what, call, expected) => {
    expect(isListRead(call)).toBe(expected);
  });
});

describe("storeParams", () => {
  const store = { call: "zfs.getSnapshotJobList", params: {} };

  it("asks a getlist read for every row from the first, as OMV's datatable page does", () => {
    expect(storeParams(store, GETLIST, undefined)).toEqual({
      start: 0,
      limit: -1,
    });
  });

  it("sends the order only when there is one", () => {
    expect(
      storeParams(store, GETLIST, [{ prop: "dataset", dir: "asc" }]),
    ).toEqual({ start: 0, limit: -1, sortfield: "dataset", sortdir: "asc" });
  });

  it("sends the paging to a list method that checks nothing", () => {
    expect(storeParams(store, UNCHECKED, undefined)).toEqual({
      start: 0,
      limit: -1,
    });
  });

  it("sends nothing the request does not name", () => {
    expect(storeParams(store, PLAIN, undefined)).toEqual({});
    expect(storeParams(store, undefined, undefined)).toEqual({});
  });

  it("keeps the store's own parameters", () => {
    expect(
      storeParams(
        { call: "zfs.getSnapshotJobList", params: { limit: 25 } },
        GETLIST,
        undefined,
      ),
    ).toEqual({ start: 0, limit: 25 });
  });

  it("sends a required order or search as null when there is none", () => {
    const strict = callWith({
      properties: {
        start: {},
        limit: {},
        sortfield: {},
        sortdir: {},
        search: {},
      },
      required: ["start", "limit", "sortfield", "sortdir", "search"],
    });
    expect(storeParams(store, strict, undefined)).toEqual({
      start: 0,
      limit: -1,
      sortfield: null,
      sortdir: null,
      search: null,
    });
  });
});

describe("the empty state's words", () => {
  it.each([
    ["Snapshot Jobs", "snapshot jobs"],
    ["SMB Shares", "SMB shares"],
    ["Ban Rules", "ban rules"],
    ["Settings", "settings"],
    ["Status", null],
    ["Overview", null],
  ])("%s", (title, expected) => {
    expect(emptyNounOf(title)).toBe(expected);
  });

  it("writes a title's words as they read in a sentence", () => {
    expect(inRunningText("Snapshot Job")).toBe("snapshot job");
    expect(inRunningText("UPS Device")).toBe("UPS device");
  });
});
