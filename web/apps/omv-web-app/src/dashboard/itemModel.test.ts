// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  PluginIndexDashboardGauge,
  PluginIndexDashboardItem,
  PluginIndexDashboardTable,
  PluginIndexDashboardTiles,
  PluginIndexDashboardValue,
} from "@atrium-ui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import { PLUGIN_INDEX } from "../mocks/pluginScenarios.ts";
import {
  gaugeReading,
  tableRowsOf,
  tilesOf,
  toneOf,
  valueReading,
  withTransform,
} from "./itemModel.ts";

const itemOf = (plugin: string, id: string): PluginIndexDashboardItem => {
  const item = PLUGIN_INDEX.plugins
    .find((p) => p.id === plugin)
    ?.dashboard?.items.find((i) => i.id === id);
  if (item === undefined) {
    throw new Error(`no item ${id}`);
  }
  return item;
};

const COMPOSE_TILES = itemOf("compose", "76185fc5-024b-4246-93e7-735ef1331b20")
  .config as PluginIndexDashboardTiles;
const COMPOSE_TABLE = itemOf("compose", "33ebe908-8878-11ec-991b-f356096873ad")
  .config as PluginIndexDashboardTable;
const UPS_GAUGE = itemOf("nut", "16b7007d-1585-4920-8893-073af0e3356c")
  .config as PluginIndexDashboardGauge;
const UPS_TILES = itemOf("nut", "c812d727-6579-4e03-b2c1-756d93786664")
  .config as PluginIndexDashboardTiles;
const QNAP_TILES = itemOf("qnap", "b8d2e95b-2403-47d2-b795-3887b3f4ad96")
  .config as PluginIndexDashboardTiles;

const CONTAINERS = [
  { image: "", name: "Docker", status: "running" },
  { image: "<b>nginx</b>:1.27", name: "web-nginx-1", status: "Up 3 days" },
  { image: "postgres:16", name: "db-1", status: "Exited (0) 2 hours ago" },
];

describe("a gauge", () => {
  it("reads its level and the plugin's words, with its other part beside it", () => {
    const reading = gaugeReading(UPS_GAUGE, {
      battery_charge: 87.4,
      battery_charge_low: "20",
    });
    expect(reading.main).toEqual({
      label: "Charge",
      value: 87.4,
      figure: "87%",
    });
    expect(reading.level).toBe(87.4);
    expect(reading.span).toBe(100);
    expect(reading.others).toEqual([
      { label: "Low", value: 20, figure: "20%" },
    ]);
  });

  it("has no reading when the reply has no number, and keeps the level in its range", () => {
    const none = gaugeReading(UPS_GAUGE, { battery_charge: "n/a" });
    expect(none.level).toBeNull();
    expect(none.main.figure).toBe("");
    expect(gaugeReading(UPS_GAUGE, null).level).toBeNull();
    expect(gaugeReading(UPS_GAUGE, { battery_charge: 140 }).level).toBe(100);
    expect(
      gaugeReading({ ...UPS_GAUGE, min: 20, max: 60 }, { battery_charge: 30 }),
    ).toMatchObject({ level: 10, span: 40 });
  });
});

describe("tiles", () => {
  it("leave out the container service's own row, and say each container's state in the plugin's words", () => {
    const tiles = tilesOf(COMPOSE_TILES, CONTAINERS) ?? [];
    expect(tiles.map((t) => [t.lines, t.state])).toEqual([
      [["db-1"], { tone: "critical", words: "Not running" }],
      [["web-nginx-1"], { tone: "ok", words: "Running" }],
    ]);
  });

  it("make one tile of each of the plugin's rows from one reply", () => {
    const tiles =
      tilesOf(UPS_TILES, {
        device_mfr: "Maker",
        battery_runtime: 725,
      }) ?? [];
    expect(tiles[0]).toMatchObject({
      caption: "Manufacturer",
      lines: ["Maker"],
    });
    // OMV's `notavailable` words, as the plugin's other pages show them.
    expect(tiles.find((t) => t.caption === "Model")?.lines).toEqual(["n/a"]);
    expect(tiles.find((t) => t.caption === "Runtime")?.lines).toEqual([
      "12m05s",
    ]);
    expect(tilesOf(UPS_TILES, [1, 2])).toBeUndefined();
  });

  it("take a name from the first line when there are two", () => {
    const tiles =
      tilesOf(QNAP_TILES, [
        { name: "fan1", label: "Fan 1", value: 1180, unit: "RPM" },
      ]) ?? [];
    expect(tiles).toEqual([
      expect.objectContaining({
        caption: "Fan 1",
        lines: ["1180 RPM"],
        state: null,
      }),
    ]);
  });
});

describe("a table", () => {
  it("orders the rows as the plugin's store does", () => {
    const rows = tableRowsOf(COMPOSE_TABLE, CONTAINERS) ?? [];
    expect(rows).toHaveLength(3);
    expect(tableRowsOf(COMPOSE_TABLE, "x")).toBeUndefined();
  });
});

describe("OMV's colour classes", () => {
  it("name a state only through the fixed table", () => {
    expect(toneOf("omv-text-center omv-background-color-pair-success")).toBe(
      "ok",
    );
    expect(toneOf("omv-background-color-pair-error")).toBe("critical");
    expect(toneOf("omv-color-warning")).toBe("warning");
    expect(toneOf("omv-background-color-muted")).toBeNull();
    expect(toneOf("success danger")).toBeNull();
  });
});

describe("a figure", () => {
  it("fills in its title and value from the reply, after the transform", () => {
    const config: PluginIndexDashboardValue = {
      call: "X.get",
      params: {},
      title: "Jobs",
      value: { template: [{ out: { path: ["count"] } }, { text: " jobs" }] },
      transform: { count: { template: [{ out: { path: ["n"] } }] } },
    };
    expect(valueReading(config, { n: 4 })).toEqual({
      title: "Jobs",
      figure: "4 jobs",
    });
    expect(withTransform([1], config.transform)).toEqual([1]);
  });
});
