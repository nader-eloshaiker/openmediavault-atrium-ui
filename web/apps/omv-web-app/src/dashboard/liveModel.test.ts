// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin's live chart as data: values, rates and ratios from readings, and which entry it shows.
import type { PluginIndexDashboardLive } from "@atrium-ui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import {
  addReading,
  emptyLive,
  entriesOf,
  seriesPoints,
  shownKey,
} from "./liveModel.ts";

const base = {
  window: 300,
  min: null,
  max: null,
  figure: null,
  subtitle: null,
  selection: { fixed: null, window: 300, hysteresis: 1.5 },
  selectable: true,
} as const;

const load: PluginIndexDashboardLive = {
  ...base,
  source: "reply",
  call: "Nut.getVariables",
  params: {},
  series: [
    {
      prop: "ups_load",
      label: "Load",
      kind: "value",
      scale: 1,
      below: false,
      text: null,
    },
  ],
};

const disks: PluginIndexDashboardLive = {
  ...base,
  source: "rows",
  store: { call: "DiskMgmt.getIoStats" },
  key: "devicename",
  series: [
    {
      prop: "read_bytes",
      label: "Read",
      kind: "counter",
      scale: 1,
      below: false,
      text: null,
    },
    {
      prop: "busy",
      label: "Busy",
      kind: "ratio",
      per: "total",
      scale: 100,
      below: true,
      text: null,
    },
  ],
};

const rows = (...r: Record<string, unknown>[]) => ({
  total: r.length,
  data: r,
});

describe("a live chart of one reply", () => {
  it("draws the field as it is, one sample a reading, and takes a reply once", () => {
    const live = emptyLive();
    addReading(live, load, { ups_load: "12" }, 1000);
    addReading(live, load, { ups_load: 15 }, 6000);
    addReading(live, load, { ups_load: 99 }, 6000);
    expect(shownKey(live, load, null)).toBe("");
    expect(seriesPoints(live, "", load)).toEqual([
      [
        { t: 1000, v: 12 },
        { t: 6000, v: 15 },
      ],
    ]);
  });

  it("forgets readings older than the window", () => {
    const live = emptyLive();
    addReading(live, load, { ups_load: 1 }, 1000);
    addReading(live, load, { ups_load: 2 }, 400_000);
    expect(seriesPoints(live, "", load)[0]).toEqual([{ t: 400_000, v: 2 }]);
  });
});

describe("a live chart of a list", () => {
  it("keys each entry, and skips one without a key", () => {
    expect(
      entriesOf(disks, rows({ devicename: "sda" }, { devicename: "" })).map(
        (e) => e.key,
      ),
    ).toEqual(["sda"]);
  });

  it("draws a counter as its rate and a ratio as a share, from the second reading", () => {
    const live = emptyLive();
    addReading(
      live,
      disks,
      rows({ devicename: "sda", read_bytes: "1000", busy: 10, total: 100 }),
      0,
    );
    addReading(
      live,
      disks,
      rows({ devicename: "sda", read_bytes: "11000", busy: 60, total: 200 }),
      5000,
    );
    const [read, busy] = seriesPoints(live, "sda", disks);
    expect(read).toEqual([{ t: 5000, v: 2000 }]);
    expect(busy).toEqual([{ t: 5000, v: 50 }]);
  });

  it("reads no rate when a counter starts again", () => {
    const live = emptyLive();
    addReading(live, disks, rows({ devicename: "sda", read_bytes: 900 }), 0);
    addReading(live, disks, rows({ devicename: "sda", read_bytes: 100 }), 5000);
    expect(seriesPoints(live, "sda", disks)[0]).toEqual([]);
  });

  it("shows the busiest entry, and changes only for one clearly busier", () => {
    const live = emptyLive();
    const reading = (t: number, a: number, b: number) =>
      addReading(
        live,
        disks,
        rows(
          { devicename: "sda", read_bytes: a, busy: 0, total: 0 },
          { devicename: "sdb", read_bytes: b, busy: 0, total: 0 },
        ),
        t,
      );
    reading(0, 0, 0);
    reading(1000, 1000, 500);
    expect(shownKey(live, disks, null)).toBe("sda");
    // sdb is busier now, but not one and a half times the average of sda: sda stays.
    reading(2000, 1500, 1800);
    expect(shownKey(live, disks, null)).toBe("sda");
    reading(3000, 1600, 9800);
    expect(shownKey(live, disks, null)).toBe("sdb");
  });

  it("shows the person's pick while it is read, and the plugin's fixed entry over all", () => {
    const live = emptyLive();
    addReading(
      live,
      disks,
      rows({ devicename: "sda" }, { devicename: "sdb" }),
      0,
    );
    expect(shownKey(live, disks, "sdb")).toBe("sdb");
    expect(shownKey(live, disks, "sdz")).toBe(live.autoKey);
    const fixed = {
      ...disks,
      selection: { ...disks.selection, fixed: "sda" },
    };
    expect(shownKey(live, fixed, "sdb")).toBe("sda");
  });
});
