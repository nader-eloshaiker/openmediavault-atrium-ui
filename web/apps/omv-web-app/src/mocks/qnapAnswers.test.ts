// SPDX-License-Identifier: GPL-3.0-or-later
// The mock backend of the QNAP plugin (qnapAnswers.ts): each call its pages read answers with the
// fields their columns and form fields read, Locate turns a bay's light on and off, a settings write
// reads back, the fan sensor map keeps an edit and a pasted map, and an unknown method is not
// answered.
import { describe, expect, it } from "vitest";
import index from "./plugins/pluginIndex.json" with { type: "json" };
import {
  newQnapMockState,
  QNAP_DIRTY_METHODS,
  QNAP_SERVICE,
  qnapAnswer,
} from "./qnapAnswers.ts";

type Row = Record<string, unknown>;

const valueOf = (answer: ReturnType<typeof qnapAnswer>): unknown => {
  expect(answer?.status).toBe(200);
  return (answer as { value: unknown }).value;
};
const rowsOf = (answer: ReturnType<typeof qnapAnswer>): Row[] => {
  const value = valueOf(answer);
  expect(Array.isArray(value)).toBe(true);
  return value as Row[];
};
const messageOf = (answer: ReturnType<typeof qnapAnswer>): string => {
  expect(answer?.status).not.toBe(200);
  return (answer as { message: string }).message;
};

interface Page {
  slug: string;
  kind: string;
  config: Row;
}
const plugin = (
  index as { plugins: { id: string; pages: Page[]; calls: Row }[] }
).plugins.find((p) => p.id === "qnap");
const pageOf = (slug: string): Page => {
  const page = plugin?.pages.find((p) => p.slug === slug);
  if (page === undefined) {
    throw new Error(`No page ${slug}`);
  }
  return page;
};
const columnsOf = (config: Row): string[] =>
  (config.columns as { prop: string }[]).map((c) => c.prop);
/** The names of the form's fields, nested fieldsets included. */
function fieldNames(fields: unknown): string[] {
  if (!Array.isArray(fields)) {
    return [];
  }
  return (fields as Row[]).flatMap((f) => [
    ...(typeof f.name === "string" ? [f.name] : []),
    ...fieldNames(f.fields),
  ]);
}
const callOf = (request: unknown): string =>
  String((request as { call: string }).call);
const method = (call: string): string => call.replace(`${QNAP_SERVICE}.`, "");

describe("the QNAP mock", () => {
  it("answers every call the plugin index lists but the driver setup task", () => {
    const state = newQnapMockState();
    const calls = Object.keys(plugin?.calls ?? {}).map(method);
    expect(calls.length).toBeGreaterThan(20);
    for (const call of calls.filter((c) => c !== "setupDrivers")) {
      expect(qnapAnswer(state, call, {}), call).toBeDefined();
    }
  });

  it("answers each table page's store with the fields its columns read", () => {
    const state = newQnapMockState();
    for (const slug of ["overview", "status", "disks", "fansensors"]) {
      const config = pageOf(slug).config;
      const rows = rowsOf(qnapAnswer(state, method(callOf(config.store)), {}));
      expect(rows.length, slug).toBeGreaterThan(0);
      for (const prop of columnsOf(config)) {
        for (const row of rows) {
          expect(Object.hasOwn(row, prop), `${slug}.${prop}`).toBe(true);
        }
      }
    }
    const tabs = pageOf("system").config.tabs as { config: Row }[];
    for (const tab of tabs) {
      const rows = rowsOf(
        qnapAnswer(state, method(callOf(tab.config.store)), {}),
      );
      expect(rows.length).toBeGreaterThan(0);
      for (const prop of columnsOf(tab.config)) {
        expect(rows.every((r) => typeof r[prop] === "string")).toBe(true);
      }
    }
  });

  it("answers each form page's get with every field it shows", () => {
    const state = newQnapMockState();
    for (const slug of ["fan", "frontpanel", "power", "drivers", "buttons"]) {
      const config = pageOf(slug).config;
      const value = valueOf(
        qnapAnswer(state, method(callOf(config.get)), {}),
      ) as Row;
      for (const name of fieldNames(config.fields)) {
        expect(Object.hasOwn(value, name), `${slug}.${name}`).toBe(true);
      }
    }
  });

  it("shows fan power, then each temperature as a share of its full-speed limit", () => {
    const rows = rowsOf(qnapAnswer(newQnapMockState(), "getOverview", {}));
    expect(rows[0]).toMatchObject({
      kind: "Fans",
      label: "Fan power",
      warn: 0,
      heading: true,
    });
    expect(rows[0]?.text).toMatch(/^\d+ %$/u);
    const labels = rows.map((r) => r.label);
    expect(labels).toEqual([
      "Fan power",
      "Bay 1",
      "Bay 2",
      "Bay 3",
      "Bay 4",
      "Case",
      "Processor",
      "SSD 1",
      "QM2 slot 1",
    ]);
    const bay3 = rows.find((r) => r.label === "Bay 3");
    expect(bay3).toMatchObject({
      kind: "",
      text: "46 °C, full speed at 55 °C",
      level: 83.6,
      warn: 81.8,
    });
    const bay1 = rows.find((r) => r.label === "Bay 1");
    expect(Number(bay1?.level)).toBeLessThan(Number(bay1?.warn));
    expect(rows.at(-1)).toMatchObject({
      kind: "",
      group: "Temperature",
      heading: true,
    });
    expect(String(rows.at(-1)?.text)).toMatch(/full speed at 75 °C$/u);
  });

  it("drifts its readings with each read, the same way each session", () => {
    const a = newQnapMockState();
    const b = newQnapMockState();
    const first = rowsOf(qnapAnswer(a, "getOverview", {}));
    expect(rowsOf(qnapAnswer(b, "getOverview", {}))).toEqual(first);
    const reads = [
      first,
      ...[1, 2, 3].map(() => rowsOf(qnapAnswer(a, "getOverview", {}))),
    ];
    const processor = reads.map(
      (rows) => rows.find((r) => r.label === "Processor")?.text,
    );
    expect(new Set(processor).size).toBeGreaterThan(1);
    // Bay 3 stays over its warning level.
    for (const rows of reads) {
      const bay3 = rows.find((r) => r.label === "Bay 3");
      expect(Number(bay3?.level)).toBeGreaterThan(Number(bay3?.warn));
    }
  });

  it("groups the Status page by fan group, with the sensor in control", () => {
    const rows = rowsOf(qnapAnswer(newQnapMockState(), "getStatusGroups", {}));
    expect(rows[0]).toMatchObject({ group: "Fans", label: "", heading: true });
    expect(rows[0]?.value).toMatch(/^\d+ %, [\d,]+ RPM$/u);
    expect(rows[0]?.note).toBe("Set by Bay 3 at 46 °C");
    expect(rows.find((r) => r.label === "Bay 3")).toMatchObject({
      group: "",
      value: "46 °C",
      heading: false,
    });
    expect(rows.find((r) => r.group === "Storage")).toMatchObject({
      label: "",
      value: "All good",
    });
  });

  it("lists the bays and QM2 slots with their lights, and Locate blinks one", () => {
    const state = newQnapMockState();
    const before = rowsOf(qnapAnswer(state, "getSlots", {}));
    expect(before.map((s) => s.label)).toEqual([
      "Bay 1",
      "Bay 2",
      "Bay 3",
      "Bay 4",
      "QM2 slot 1",
      "QM2 slot 2",
    ]);
    expect(before.find((s) => s.id === "bay2")).toMatchObject({
      device: "sdb",
      statetext: "Green",
      locate: false,
    });
    expect(before.at(-1)).toMatchObject({
      device: "",
      size_gb: null,
      statetext: "Off (empty)",
    });

    expect(
      valueOf(qnapAnswer(state, "locate", { id: "bay2", enable: true })),
    ).toBeNull();
    const on = rowsOf(qnapAnswer(state, "getSlots", {})).find(
      (s) => s.id === "bay2",
    );
    expect(on).toMatchObject({
      locate: true,
      state: "locate",
      statetext: "Blinking red (Locate)",
    });

    qnapAnswer(state, "locate", { id: "bay2", enable: false });
    const off = rowsOf(qnapAnswer(state, "getSlots", {})).find(
      (s) => s.id === "bay2",
    );
    expect(off).toMatchObject({ locate: false, statetext: "Green" });

    expect(
      messageOf(qnapAnswer(state, "locate", { id: "bay9", enable: true })),
    ).toBe("Unknown slot 'bay9'.");
    expect(qnapAnswer(state, "locate", { id: "bay1" })?.status).toBe(400);
  });

  it("stores a settings write and reads it back, fan power in percent", () => {
    const state = newQnapMockState();
    const fan = valueOf(qnapAnswer(state, "getFanSettings", {})) as Row;
    expect(fan).toMatchObject({
      fanmode: "normal",
      minspeed: 25,
      maxspeed: 100,
    });
    const saved = valueOf(
      qnapAnswer(state, "setFanSettings", {
        ...fan,
        fanmode: "quiet",
        minspeed: 30,
      }),
    ) as Row;
    expect(saved).toMatchObject({ fanmode: "quiet", minpwm: 77 });
    expect(saved).not.toHaveProperty("minspeed");
    expect(valueOf(qnapAnswer(state, "getFanSettings", {}))).toMatchObject({
      fanmode: "quiet",
      minspeed: 30,
    });
    expect(QNAP_DIRTY_METHODS.has("setFanSettings")).toBe(true);

    expect(
      messageOf(
        qnapAnswer(state, "setFanSettings", {
          ...fan,
          disklow: 50,
          diskhigh: 48,
        }),
      ),
    ).toBe(
      "The hard disk temperature where the fans go faster must be lower than the full-speed temperature.",
    );

    const power = valueOf(qnapAnswer(state, "getHardwareSettings", {})) as Row;
    qnapAnswer(state, "setPowerSettings", {
      powerrecovery: "off",
      eupmode: "on",
      rebootefi: false,
    });
    expect(valueOf(qnapAnswer(state, "getHardwareSettings", {}))).toMatchObject(
      {
        ...power,
        powerrecovery: "off",
        eupmode: "on",
        rebootefi: false,
      },
    );
  });

  it("offers the scheduled tasks to the buttons and refuses one that is gone", () => {
    const state = newQnapMockState();
    const tasks = rowsOf(qnapAnswer(state, "getTasks", {}));
    expect(tasks[0]).toEqual({ uuid: "", description: "None" });
    expect(tasks.every((t) => String(t.description).length <= 60 + 20)).toBe(
      true,
    );
    const actions = rowsOf(qnapAnswer(state, "getResetActions", {}));
    expect(actions.slice(0, 3).map((a) => a.uuid)).toEqual([
      "",
      "shutdown",
      "reboot",
    ]);
    expect(
      valueOf(
        qnapAnswer(state, "setButtonSettings", {
          beep: true,
          usbcopytask: "",
          resettask: "reboot",
        }),
      ),
    ).toMatchObject({ beep: true, usbcopytask: "", resettask: "reboot" });
    expect(
      messageOf(
        qnapAnswer(state, "setButtonSettings", {
          beep: true,
          usbcopytask: "00000000-0000-4000-8000-000000000099",
          resettask: "",
        }),
      ),
    ).toBe("The selected scheduled task no longer exists.");
  });

  it("keeps a fan sensor edit, copies the map and takes a pasted one", () => {
    const state = newQnapMockState();
    const sensors = rowsOf(qnapAnswer(state, "getFanSensors", {}));
    expect(sensors.map((s) => s.label)).toEqual([
      "Processor",
      "Case 1 (temp3)",
      "Disk bays",
      "M.2 slots",
    ]);
    expect(
      sensors.every((s) => s.state === "Built-in" && s.fanskey === "pwm1"),
    ).toBe(true);
    expect(rowsOf(qnapAnswer(state, "getFanChoices", {}))).toEqual([
      { key: "pwm1", text: "Fans" },
      { key: "none", text: "No fan (critical limit only)" },
    ]);

    qnapAnswer(state, "setFanSensor", { id: "m2", fans: "pwm1", offset: 5 });
    const m2 = rowsOf(qnapAnswer(state, "getFanSensors", {})).find(
      (s) => s.id === "m2",
    );
    expect(m2).toMatchObject({
      state: "Changed",
      offset: 5,
      offsettext: "5 °C cooler",
    });

    const text = String(
      (valueOf(qnapAnswer(state, "exportFanMap", {})) as Row).text,
    );
    expect(JSON.parse(text)).toMatchObject({
      model: "TS-453D",
      fans: { pwm1: "Fans" },
    });
    expect(text).toContain('    "m2": {"fans":["pwm1"],"offset":5}');

    const other = JSON.stringify({
      model: "TS-877",
      sensors: {
        cpu: { fans: ["pwm1"], offset: 0 },
        temp7: { fans: ["pwm1"], offset: 15 },
      },
    });
    expect(
      messageOf(
        qnapAnswer(state, "importFanMap", { text: other, othermodel: false }),
      ),
    ).toMatch(/^This map is for a TS-877\. This NAS is a TS-453D\./u);
    valueOf(
      qnapAnswer(state, "importFanMap", { text: other, othermodel: true }),
    );
    const pasted = rowsOf(qnapAnswer(state, "getFanSensors", {}));
    expect(pasted[0]).toMatchObject({
      id: "temp7",
      missing: true,
      state: "Missing: not on this NAS",
    });
    expect(pasted.find((s) => s.id === "hdd")?.state).toBe(
      "New: uses the built-in setting",
    );
    expect(
      rowsOf(qnapAnswer(state, "getStatusGroups", {})).filter(
        (r) => r.group === "Warning",
      ),
    ).toHaveLength(4);

    valueOf(qnapAnswer(state, "removeFanSensor", { id: "temp7" }));
    expect(
      rowsOf(qnapAnswer(state, "getFanSensors", {})).some(
        (s) => s.id === "temp7",
      ),
    ).toBe(false);
    expect(
      messageOf(qnapAnswer(state, "removeFanSensor", { id: "cpu" })),
    ).toMatch(/^You can only remove/u);

    valueOf(qnapAnswer(state, "resetFanMap", {}));
    expect(
      rowsOf(qnapAnswer(state, "getFanSensors", {})).every(
        (s) => s.state === "Built-in",
      ),
    ).toBe(true);
  });

  it("answers the dashboard gauges with the hottest reading per source", () => {
    const value = valueOf(
      qnapAnswer(newQnapMockState(), "getGauges", {}),
    ) as Row;
    expect(Object.keys(value)).toEqual([
      "fanduty",
      "qm2duty",
      "cpu",
      "system",
      "disk",
      "nvme",
      "qm2",
    ]);
    expect(value.disk).toBe(46);
  });

  it("does not answer a method the plugin does not have", () => {
    expect(qnapAnswer(newQnapMockState(), "getNothing", {})).toBeUndefined();
  });
});
