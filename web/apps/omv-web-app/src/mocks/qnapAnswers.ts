// SPDX-License-Identifier: GPL-3.0-or-later
// The mock backend of openmediavault-qnap 8.0.26, the plugin that runs the fans, lights, buttons and
// front panel of a QNAP NAS (plugin contracts). It answers as the plugin's PHP does, from what its
// daemon (qnapd) reports on a TS-453D: four drive bays, one case fan in one fan group, and a QM2
// card with an NVMe SSD in slot 1 and slot 2 empty. The readings drift a little with each read (a
// read counter, not chance), and Bay 3 runs warm enough to pass its warning level. The settings,
// the fan sensor map and Locate are kept for the session. Every settings write marks the plugin's
// module pending, as its engine module does (QNAP_MODULES, QNAP_DIRTY_METHODS). Example names and
// models only, no serial numbers. Development and test code only (UI-11).
import type { PluginAnswer } from "./pluginScenarios.ts";

type Row = Record<string, unknown>;

export const QNAP_SERVICE = "Qnap";

/** The module that the plugin's engine module marks dirty when conf.service.qnap changes. */
export const QNAP_MODULES = {
  qnap: "QNAP fan, light and front panel control.",
} as const satisfies Record<string, string>;

/** The calls that change conf.service.qnap, and so leave the qnap module pending. */
export const QNAP_DIRTY_METHODS: ReadonlySet<string> = new Set([
  "setFanSettings",
  "setFrontPanelSettings",
  "setPowerSettings",
  "setDriverSettings",
  "setButtonSettings",
  "setFanSensor",
  "removeFanSensor",
  "resetFanMap",
  "importFanMap",
]);

const MODEL = "TS-453D";
const MAINBOARD = "QW580";
const BACKPLANE = "QW581";
/** A locate request stops by itself after this long (Qnap::LOCATE_SECONDS). */
const LOCATE_SECONDS = 600;

const TASK_COPY = "00000000-0000-4000-8000-000000000051";
const TASK_BACKUP = "00000000-0000-4000-8000-000000000052";

type Source = "cpu" | "system" | "disk" | "nvme";
type Range = readonly [number, number];
type Ranges = Readonly<Record<Source | "pwm", Range>>;

/** The reading at which every fan goes to full speed, per source (qnapd's CRITICAL). */
const CRITICAL: Readonly<Record<Source | "qm2", number>> = {
  cpu: 90,
  system: 55,
  disk: 55,
  nvme: 75,
  qm2: 75,
};

/** qnapd's fan presets: (low, high) per source, and the PWM range. */
const PRESETS: Readonly<Partial<Record<string, Ranges>>> = {
  quiet: {
    cpu: [60, 90],
    system: [35, 50],
    disk: [40, 50],
    nvme: [50, 70],
    pwm: [48, 200],
  },
  normal: {
    cpu: [55, 85],
    system: [30, 45],
    disk: [38, 48],
    nvme: [45, 65],
    pwm: [64, 255],
  },
  performance: {
    cpu: [50, 80],
    system: [28, 40],
    disk: [35, 45],
    nvme: [40, 60],
    pwm: [100, 255],
  },
};

/** The NAS's one fan group: a model with one group names it "Fans". */
const GROUPS: readonly { id: string; label: string }[] = [
  { id: "pwm1", label: "Fans" },
];
const GROUP_IDS = GROUPS.map((g) => g.id);

/** A temperature sensor: its source, qnapd's row name, the Status page's label, its map id. */
interface Probe {
  source: Source;
  name: string;
  label: string;
  sensor: string;
  base: number;
  swing: number;
}

const PROBES: readonly Probe[] = [
  {
    source: "cpu",
    name: "cpu",
    label: "Processor",
    sensor: "cpu",
    base: 47,
    swing: 2,
  },
  {
    source: "system",
    name: "temp3",
    label: "Case",
    sensor: "temp3",
    base: 34,
    swing: 1,
  },
  {
    source: "nvme",
    name: "nvme0",
    label: "SSD 1",
    sensor: "m2",
    base: 41,
    swing: 1,
  },
  {
    source: "disk",
    name: "sda",
    label: "Bay 1",
    sensor: "hdd",
    base: 36,
    swing: 1,
  },
  {
    source: "disk",
    name: "sdb",
    label: "Bay 2",
    sensor: "hdd",
    base: 37,
    swing: 1,
  },
  // Bay 3 stays at 46 °C: over its warning level (45 °C, 10 below the full-speed limit).
  {
    source: "disk",
    name: "sdc",
    label: "Bay 3",
    sensor: "hdd",
    base: 46,
    swing: 0.4,
  },
  {
    source: "disk",
    name: "sdd",
    label: "Bay 4",
    sensor: "hdd",
    base: 35,
    swing: 1,
  },
];

/** The QM2 card's slot sensor (slot 2 is empty and reads nothing plausible). */
const QM2_PROBE = {
  name: "qm2.0-slot1",
  label: "QM2 slot 1",
  base: 43,
  swing: 1,
};

/** The fan map's sensors in qnapd's order: the CPU, EC sensors, drive bays, M.2 slots. */
const MAP_SENSORS = ["cpu", "temp3", "hdd", "m2"] as const;

/** The bays and QM2 slots as qnapd's snapshot gives them (labels before the PHP's rename). */
const SLOTS: readonly Row[] = [
  {
    id: "bay1",
    label: "Bay 1",
    device: "sda",
    model: "WDC WD40EFPX-68C6CN0",
    size_gb: 4001,
    state: "active",
  },
  {
    id: "bay2",
    label: "Bay 2",
    device: "sdb",
    model: "ST4000VN006-3CW104",
    size_gb: 4001,
    state: "on",
  },
  {
    id: "bay3",
    label: "Bay 3",
    device: "sdc",
    model: "WDC WD40EFPX-68C6CN0",
    size_gb: 4001,
    state: "on",
  },
  {
    id: "bay4",
    label: "Bay 4",
    device: "sdd",
    model: "ST4000VN006-3CW104",
    size_gb: 4001,
    state: "on",
  },
  {
    id: "qm2.0-slot1",
    label: "qm2.0 slot 1",
    device: "nvme0n1",
    model: "Samsung SSD 970 EVO Plus 1TB",
    size_gb: 1000,
    state: "on",
  },
  {
    id: "qm2.0-slot2",
    label: "qm2.0 slot 2",
    device: "",
    model: "",
    size_gb: null,
    state: "off",
  },
];

const LIGHT_TEXT: Readonly<Record<string, string>> = {
  off: "Off (empty)",
  on: "Green",
  active: "Green, busy",
  sleep: "Green flash (asleep)",
  error: "Red (fault)",
  locate: "Blinking red (Locate)",
};

export interface QnapMockState {
  /** conf.service.qnap. */
  settings: Row;
  /** The user-defined scheduled tasks (conf.system.cron.job) a button can run. */
  cronJobs: Row[];
  /** Locate requests: slot id to the time it stops (Unix seconds), as /run/qnapd/locate.json. */
  locate: Map<string, number>;
  /** How many times the status was read: the readings drift with it. */
  reads: number;
  /** Whether the model has a front LCD (the TS-453D has none). */
  hasLcd: boolean;
}

/** A new mock backend for the QNAP plugin: drivers set up, fan control on, the built-in fan map. */
export function newQnapMockState(): QnapMockState {
  return {
    settings: {
      enable: true,
      interval: 10,
      fanmode: "normal",
      manualpwm: 160,
      minpwm: 64,
      maxpwm: 255,
      hysteresis: 3,
      usecpu: true,
      cpulow: 55,
      cpuhigh: 85,
      usesystem: true,
      syslow: 30,
      syshigh: 45,
      usedisk: true,
      disklow: 38,
      diskhigh: 48,
      diskinterval: 60,
      usenvme: true,
      fanmapmode: "builtin",
      fanmap: "",
      nvmelow: 45,
      nvmehigh: 65,
      useqm2: true,
      ledstatus: true,
      leddisk: true,
      ledsleep: true,
      ledbrightness: 100,
      volumefull: 95,
      lednight: true,
      lednightstart: "22:00",
      lednightend: "07:00",
      lednightbrightness: 10,
      lcd: true,
      lcdtimeout: 60,
      lcdstart: "status",
      lcdschedule: false,
      lcdon: "07:00",
      lcdoff: "23:00",
      lcdcycle: 0,
      lcdtemps: true,
      lcdfans: true,
      lcdcpu: true,
      lcdgpu: true,
      lcdpools: true,
      lcdnetwork: true,
      lcddisks: false,
      lcdclock: false,
      lcduptime: false,
      lcdsystem: false,
      beep: false,
      usbcopytask: TASK_COPY,
      resettask: "",
      powerrecovery: "last",
      eupmode: "unchanged",
      loadmodule: true,
      skiphwcheck: false,
      loadqm2: true,
      rebootefi: true,
    },
    cronJobs: [
      {
        uuid: TASK_COPY,
        type: "userdefined",
        comment: "Copy the camera card to the Photos folder",
        command:
          "rsync -a /srv/usbcopy/DCIM/ /srv/dev-disk-by-label-data/photos/",
        username: "root",
      },
      {
        uuid: TASK_BACKUP,
        type: "userdefined",
        comment: "",
        command:
          "/usr/local/bin/backup-to-usb.sh --verify --keep 14 /srv/dev-disk-by-label-data/a4share",
        username: "admin",
      },
    ],
    locate: new Map(),
    reads: 0,
    hasLcd: false,
  };
}

const ok = (value: unknown): PluginAnswer => ({ status: 200, value });
/** An OMV\Exception: OMV answers 500 with its message. */
const failed = (message: string): PluginAnswer => ({ status: 500, message });
const paramsOf = (params: unknown): Row =>
  typeof params === "object" && params !== null && !Array.isArray(params)
    ? (params as Row)
    : {};
const num = (value: unknown): number =>
  typeof value === "number" ? value : Number(value);
const round1 = (value: number): number => Math.round(value * 10) / 10;
/** PHP's strnatcasecmp, closely enough for sensor and bay names. */
const natural = (a: string, b: string): number =>
  a.localeCompare(b, "en", { numeric: true, sensitivity: "base" });
/** PHP's number_format for a whole number: 1696 is "1,696". */
const thousands = (value: number): string =>
  String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/gu, ",");

// ---- The parameter checks of the plugin's rpc datamodels (OMV answers 400 with these). ----

type Rule =
  | { t: "bool" }
  | { t: "int"; min: number; max: number }
  | { t: "enum"; values: readonly string[] }
  | { t: "text"; pattern?: string; maxLength?: number };

const BOOL: Rule = { t: "bool" };
const int = (min: number, max: number): Rule => ({ t: "int", min, max });
const oneOf = (...values: string[]): Rule => ({ t: "enum", values });
const TIME: Rule = { t: "text", pattern: "^([01][0-9]|2[0-3]):[0-5][0-9]$" };
const UUID = "[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}";

const FAN_RULES: Readonly<Record<string, Rule>> = {
  enable: BOOL,
  interval: int(2, 120),
  fanmode: oneOf("quiet", "normal", "performance", "custom", "manual"),
  manualspeed: int(0, 100),
  minspeed: int(0, 100),
  maxspeed: int(0, 100),
  hysteresis: int(0, 15),
  usecpu: BOOL,
  cpulow: int(0, 110),
  cpuhigh: int(0, 110),
  usesystem: BOOL,
  syslow: int(0, 110),
  syshigh: int(0, 110),
  usedisk: BOOL,
  disklow: int(0, 110),
  diskhigh: int(0, 110),
  diskinterval: int(10, 3600),
  usenvme: BOOL,
  nvmelow: int(0, 110),
  nvmehigh: int(0, 110),
  useqm2: BOOL,
};

const FRONT_PANEL_RULES: Readonly<Record<string, Rule>> = {
  ledstatus: BOOL,
  leddisk: BOOL,
  ledsleep: BOOL,
  ledbrightness: int(0, 100),
  volumefull: int(50, 100),
  lednight: BOOL,
  lednightstart: TIME,
  lednightend: TIME,
  lednightbrightness: int(0, 100),
  lcd: BOOL,
  lcdtimeout: int(0, 3600),
  lcdstart: oneOf(
    "status",
    "temps",
    "fans",
    "cpu",
    "gpu",
    "pools",
    "network",
    "disks",
    "clock",
    "uptime",
    "system",
  ),
  lcdschedule: BOOL,
  lcdon: TIME,
  lcdoff: TIME,
  lcdcycle: int(0, 3600),
  lcdtemps: BOOL,
  lcdfans: BOOL,
  lcdcpu: BOOL,
  lcdgpu: BOOL,
  lcdpools: BOOL,
  lcdnetwork: BOOL,
  lcddisks: BOOL,
  lcdclock: BOOL,
  lcduptime: BOOL,
  lcdsystem: BOOL,
};

const POWER_RULES: Readonly<Record<string, Rule>> = {
  powerrecovery: oneOf("unchanged", "off", "on", "last"),
  eupmode: oneOf("unchanged", "off", "on"),
  rebootefi: BOOL,
};

const DRIVER_RULES: Readonly<Record<string, Rule>> = {
  loadmodule: BOOL,
  skiphwcheck: BOOL,
  loadqm2: BOOL,
};

const BUTTON_RULES: Readonly<Record<string, Rule>> = {
  beep: BOOL,
  usbcopytask: { t: "text", pattern: `^(${UUID})?$` },
  resettask: { t: "text", pattern: `^(shutdown|reboot|${UUID})?$` },
};

const SENSOR_ID: Rule = { t: "text", pattern: "^[a-z0-9]+$" };
const FANS_KEY: Rule = {
  t: "text",
  pattern: "^(none|pwm[0-9]+(\\+pwm[0-9]+)*)$",
};

/** OMV's JSON schema check of the parameters: its first message, or undefined when they pass. */
function badParams(
  p: Row,
  rules: Readonly<Record<string, Rule>>,
): string | undefined {
  for (const [key, rule] of Object.entries(rules)) {
    if (!Object.hasOwn(p, key)) {
      return `: Missing 'required' attribute '${key}'.`;
    }
    const value = p[key];
    if (rule.t === "bool") {
      if (typeof value !== "boolean") {
        return `${key}: The value '${JSON.stringify(value)}' is not a boolean.`;
      }
    } else if (rule.t === "int") {
      if (typeof value !== "number" || !Number.isInteger(value)) {
        return `${key}: The value ${JSON.stringify(value)} is not an integer.`;
      }
      if (value < rule.min) {
        return `${key}: The value '${String(value)}' is less than ${String(rule.min)}.`;
      }
      if (value > rule.max) {
        return `${key}: The value '${String(value)}' is bigger than ${String(rule.max)}.`;
      }
    } else if (typeof value !== "string") {
      return `${key}: The value ${JSON.stringify(value)} is not a string.`;
    } else if (rule.t === "enum") {
      if (!rule.values.includes(value)) {
        return `${key}: Invalid value '${value}', allowed values are '${rule.values.join(",")}'.`;
      }
    } else {
      if (rule.maxLength !== undefined && value.length > rule.maxLength) {
        return `${key}: The value '${value}' is too long, maximum length is ${String(rule.maxLength)}.`;
      }
      if (
        rule.pattern !== undefined &&
        !new RegExp(rule.pattern, "u").test(value)
      ) {
        return `${key}: The value '${value}' doesn't match the pattern '${rule.pattern}' (code=0).`;
      }
    }
  }
  return undefined;
}

const invalid = (message: string): PluginAnswer => ({ status: 400, message });

/** The PHP's setSubset: store the fields, answer the whole stored object. */
function setSubset(state: QnapMockState, values: Row): PluginAnswer {
  state.settings = { ...state.settings, ...structuredClone(values) };
  return ok(structuredClone(state.settings));
}

const pick = (p: Row, rules: Readonly<Record<string, Rule>>): Row =>
  Object.fromEntries(Object.keys(rules).map((k) => [k, p[k]]));

// ---- The fan sensor map: conf.service.qnap's fanmap text, "sensor=fans:offset;...". ----

interface MapEntry {
  fans: string[];
  offset: number;
}
type FanMap = Map<string, MapEntry>;

const fanGroupsKey = (fans: readonly string[]): string =>
  fans.length === 0 ? "none" : [...fans].sort(natural).join("+");

const fanGroupsText = (fans: readonly string[]): string =>
  fans.length === 0
    ? "No fan (critical limit only)"
    : GROUPS.filter((g) => fans.includes(g.id))
        .map((g) => g.label)
        .join(", ");

function decodeFanMap(text: string): FanMap {
  const map: FanMap = new Map();
  for (const item of text.split(";")) {
    const m = /^([a-z0-9]+)=(none|pwm\d+(\+pwm\d+)*):(\d{1,2})$/u.exec(
      item.trim(),
    );
    if (m?.[1] !== undefined && m[2] !== undefined && m[4] !== undefined) {
      map.set(m[1], {
        fans: m[2] === "none" ? [] : m[2].split("+"),
        offset: Number(m[4]),
      });
    }
  }
  return map;
}

const encodeFanMap = (map: FanMap): string =>
  [...map.entries()]
    .sort(([a], [b]) => natural(a, b))
    .map(([id, e]) => `${id}=${fanGroupsKey(e.fans)}:${String(e.offset)}`)
    .join(";");

/** The user's own map, or null while the model's built-in map is used. */
const customMap = (settings: Row): FanMap | null =>
  settings.fanmapmode === "custom"
    ? decodeFanMap(String(settings.fanmap ?? ""))
    : null;

/** A model qnapd has no built-in map for: every sensor drives every fan group, no offset. */
const builtinEntry = (): MapEntry => ({ fans: [...GROUP_IDS], offset: 0 });

/** qnapd's map entry of a sensor: the user's (its known groups) or the built-in one. */
function entryOf(custom: FanMap | null, sensor: string): MapEntry {
  const own = custom?.get(sensor);
  return own === undefined
    ? builtinEntry()
    : {
        fans: own.fans.filter((f) => GROUP_IDS.includes(f)),
        offset: own.offset,
      };
}

// ---- What qnapd reports: the readings, the Status rows, the fan group. ----

interface Temp extends Probe {
  value: number;
  fans: string[];
  offset: number;
}

interface Readings {
  temps: Temp[];
  qm2Temp: number;
  duty: number;
  qm2Duty: number | null;
  fanRpm: number;
  qm2Rpm: number;
  /** The sensor in control of the fan group, or null when none asks for more than the least. */
  now: { sensor: string; name: string; value: number } | null;
}

const drift = (
  base: number,
  swing: number,
  read: number,
  phase: number,
): number => Math.round(base + swing * Math.sin(read * 0.9 + phase * 1.7));

const demand = (temp: number, low: number, high: number): number =>
  high <= low
    ? temp >= high
      ? 1
      : 0
    : Math.min(1, Math.max(0, (temp - low) / (high - low)));

function rangesOf(s: Row): Ranges {
  return (
    PRESETS[String(s.fanmode)] ?? {
      cpu: [num(s.cpulow), num(s.cpuhigh)],
      system: [num(s.syslow), num(s.syshigh)],
      disk: [num(s.disklow), num(s.diskhigh)],
      nvme: [num(s.nvmelow), num(s.nvmehigh)],
      pwm: [num(s.minpwm), num(s.maxpwm)],
    }
  );
}

/** One status read of qnapd: the temperatures, then the fan power its curve gives. */
function read(state: QnapMockState): Readings {
  const n = state.reads;
  state.reads += 1;
  const s = state.settings;
  const ranges = rangesOf(s);
  const use: Record<Source, boolean> = {
    cpu: s.usecpu === true,
    system: s.usesystem === true,
    disk: s.usedisk === true,
    nvme: s.usenvme === true,
  };
  const custom = customMap(s);
  const temps = PROBES.map((p, i): Temp => {
    const entry = entryOf(custom, p.sensor);
    return { ...p, value: drift(p.base, p.swing, n, i), ...entry };
  });
  let best: Temp | null = null;
  let level = 0;
  for (const t of temps) {
    if (!t.fans.includes("pwm1") || !use[t.source]) {
      continue;
    }
    const [low, high] = ranges[t.source];
    const d = demand(t.value - t.offset, low, high);
    if (d > level) {
      best = t;
      level = d;
    }
  }
  const [least, most] = ranges.pwm;
  const pwm =
    s.fanmode === "manual" ? num(s.manualpwm) : least + level * (most - least);
  const duty = Math.round((pwm * 100) / 255);
  const qm2Temp = drift(QM2_PROBE.base, QM2_PROBE.swing, n, PROBES.length);
  const ssd = temps.find((t) => t.name === "nvme0")?.value ?? qm2Temp;
  const [nvmeLow, nvmeHigh] = ranges.nvme;
  const cardLevel = Math.max(
    demand(qm2Temp, nvmeLow, nvmeHigh),
    demand(ssd, nvmeLow, nvmeHigh),
  );
  const qm2Duty =
    s.useqm2 === true
      ? Math.round(((least + cardLevel * (most - least)) * 100) / 255)
      : null;
  return {
    temps,
    qm2Temp,
    duty,
    qm2Duty,
    fanRpm: Math.round(300 + duty * 16 + 6 * Math.sin(n * 0.9)),
    qm2Rpm: Math.round(
      1500 + (qm2Duty ?? 100) * 45 + 10 * Math.sin(n * 0.9 + 1),
    ),
    now:
      best === null
        ? null
        : { sensor: best.sensor, name: best.name, value: round1(best.value) },
  };
}

const byKindThenLabel = (a: Row, b: Row): number => {
  const ka = String(a.kind);
  const kb = String(b.kind);
  return ka < kb
    ? -1
    : ka > kb
      ? 1
      : natural(String(a.label ?? ""), String(b.label ?? ""));
};

/** The status rows after the PHP's friendlyRows: plain labels, a kind, by kind then label. */
function statusRows(rd: Readings): Row[] {
  const rows: Row[] = [
    {
      type: "fan",
      source: "fan",
      name: "fan1",
      label: "Fan 1",
      value: rd.fanRpm,
      unit: "RPM",
      kind: "Fan",
    },
    {
      type: "pwm",
      source: "fan",
      name: "pwm",
      label: "Fan power",
      unit: "%",
      value: rd.duty,
      kind: "Fan power",
    },
    {
      type: "fan",
      source: "qm2",
      name: "qm2.0-fan1",
      label: "QM2 fan",
      value: rd.qm2Rpm,
      unit: "RPM",
      kind: "Fan",
    },
  ];
  if (rd.qm2Duty !== null) {
    rows.push({
      type: "pwm",
      source: "fan",
      name: "qm2.0-pwm",
      label: "QM2 power",
      unit: "%",
      value: rd.qm2Duty,
      kind: "Fan power",
    });
  }
  for (const t of rd.temps) {
    rows.push({
      type: "temperature",
      source: t.source,
      name: t.name,
      label: t.label,
      value: t.value,
      unit: "°C",
      limit: CRITICAL[t.source] + t.offset,
      sensor: t.sensor,
      fans: [...t.fans],
      offset: t.offset,
      kind: "Temperature",
    });
  }
  rows.push(
    {
      type: "temperature",
      source: "qm2",
      name: QM2_PROBE.name,
      label: QM2_PROBE.label,
      value: rd.qm2Temp,
      unit: "°C",
      limit: CRITICAL.qm2,
      kind: "Temperature",
    },
    {
      type: "storage",
      source: "storage",
      name: "storage",
      label: "Storage",
      unit: "",
      value: "All good",
      kind: "Storage",
    },
  );
  return rows.sort(byKindThenLabel);
}

interface FanGroup {
  id?: string;
  label: string;
  duty: number | null;
  fans: string[];
  now?: Readings["now"];
  nowtext: string;
}

/** The Fan sensors page's warnings for a user's map that no longer fits the NAS (qnapd's). */
function mapWarnings(custom: FanMap | null): string[] {
  if (custom === null) {
    return [];
  }
  const present: readonly string[] = MAP_SENSORS;
  const missing = [...custom.keys()].filter((s) => !present.includes(s)).sort();
  const added = present.filter((s) => !custom.has(s));
  return [
    ...missing.map((s) => `Fan sensor map: sensor ${s} is missing`),
    ...added.map(
      (s) => `Fan sensor map: new sensor ${s} uses the built-in setting`,
    ),
  ];
}

type Head = (group: FanGroup, fanRows: Row[]) => Row;
type Member = (row: Row, note: string) => Row | null;

/** The PHP's groupRows: each fan group and its sensors, sensors with no fan, then QM2 and storage. */
function groupRows(
  rd: Readings,
  rows: Row[],
  head: Head,
  member: Member,
  warnings: string[],
): Row[] {
  const groups: FanGroup[] = [
    {
      id: "pwm1",
      label: "Fans",
      duty: rd.duty,
      fans: ["fan1"],
      now: rd.now,
      nowtext: "",
    },
  ];
  const labels = new Map(GROUPS.map((g) => [g.id, g.label]));
  const temps = rows.filter(
    (r) => r.type === "temperature" && Array.isArray(r.fans),
  );
  const byName = new Map(temps.map((r) => [String(r.name), r]));
  const result: Row[] = [];
  for (const group of groups) {
    const now = group.now ?? null;
    const control = now === null ? undefined : byName.get(now.name);
    group.nowtext =
      now !== null && control !== undefined
        ? `Set by ${String(control.label)} at ${String(now.value)} °C`
        : "Lowest power: no sensor is hot enough to make the fans go faster";
    const fanRows = rows.filter(
      (r) => r.type === "fan" && group.fans.includes(String(r.name)),
    );
    result.push({ ...head(group, fanRows), heading: true });
    for (const row of temps) {
      const fans = row.fans as string[];
      if (group.id === undefined || !fans.includes(group.id)) {
        continue;
      }
      const notes: string[] = [];
      const others = fans.filter((f) => f !== group.id);
      if (others.length > 0) {
        notes.push(
          `Also ${others.map((id) => labels.get(id) ?? id).join(", ")}`,
        );
      }
      if (num(row.offset) > 0) {
        notes.push(`Counts ${String(row.offset)} °C cooler`);
      }
      const entry = member(row, notes.join("; "));
      if (entry !== null) {
        result.push({ ...entry, heading: false });
      }
    }
  }
  const orphans = temps.filter((r) => (r.fans as string[]).length === 0);
  if (orphans.length > 0) {
    const none: FanGroup = {
      label: "No fan",
      duty: null,
      fans: [],
      nowtext:
        "These sensors change no fan speed. At their critical limit, all fans go to full speed.",
    };
    result.push({ ...head(none, []), heading: true });
    for (const row of orphans) {
      const entry = member(row, "");
      if (entry !== null) {
        result.push({ ...entry, heading: false });
      }
    }
  }
  for (const row of rows) {
    if (row.type === "storage" || row.source === "qm2") {
      const entry = member(row, "");
      if (entry !== null) {
        result.push({
          ...entry,
          heading: true,
          group: row.kind,
          ...(row.type === "storage" ? { label: "" } : {}),
        });
      }
    }
  }
  for (const warning of warnings) {
    result.push({
      group: "Warning",
      label: "",
      value: warning,
      note: "",
      heading: true,
    });
  }
  return result;
}

const dutyRow = (kind: unknown, label: unknown, value: unknown): Row => {
  const known = typeof value === "number";
  return {
    kind,
    label,
    level: known ? Math.max(0, Math.min(100, value)) : 0,
    text: known ? `${String(Math.trunc(value))} %` : "No reading",
    warn: 0,
  };
};

/** The Overview page's bars: fan power per group, each temperature as a share of its limit. */
function overview(state: QnapMockState): Row[] {
  const rd = read(state);
  return groupRows(
    rd,
    statusRows(rd),
    (group) =>
      group.duty === null && group.fans.length === 0
        ? { kind: group.label, label: "", level: 0, text: "", warn: 0 }
        : dutyRow(group.label, "Fan power", group.duty),
    (row) => {
      if (row.type === "pwm") {
        return dutyRow(row.kind, row.label, row.value);
      }
      if (
        row.type !== "temperature" ||
        typeof row.value !== "number" ||
        typeof row.limit !== "number" ||
        row.limit <= 10
      ) {
        return null;
      }
      const { value, limit } = row;
      return {
        kind: "",
        label: row.label,
        level: Math.max(0, Math.min(100, round1((100 * value) / limit))),
        text: `${String(round1(value))} °C, full speed at ${String(Math.trunc(limit))} °C`,
        warn: round1((100 * (limit - 10)) / limit),
      };
    },
    [],
  );
}

/** The Status page's rows: a heading per fan group, its sensors, then QM2, storage and warnings. */
function statusGroups(state: QnapMockState): Row[] {
  const rd = read(state);
  return groupRows(
    rd,
    statusRows(rd),
    (group, fanRows) => {
      const rpm = fanRows
        .filter((f) => typeof f.value === "number")
        .map((f) => num(f.value));
      return {
        group: group.label,
        label: "",
        value:
          (group.duty === null ? "-" : `${String(Math.trunc(group.duty))} %`) +
          (rpm.length === 0 ? "" : `, ${rpm.map(thousands).join(" / ")} RPM`),
        note: group.nowtext,
      };
    },
    (row, note) => ({
      group: "",
      label: row.label,
      value:
        typeof row.value === "number"
          ? `${String(row.value)} ${String(row.unit)}`
          : String(row.value),
      note,
    }),
    mapWarnings(customMap(state.settings)),
  );
}

/** The dashboard gauges: fan power, and the hottest temperature per source. */
function gauges(state: QnapMockState): Row {
  const rd = read(state);
  const hottest = (source: Source) =>
    Math.max(
      ...rd.temps.filter((t) => t.source === source).map((t) => t.value),
    );
  return {
    fanduty: rd.duty,
    qm2duty: rd.qm2Duty,
    cpu: hottest("cpu"),
    system: hottest("system"),
    disk: hottest("disk"),
    nvme: hottest("nvme"),
    qm2: rd.qm2Temp,
  };
}

// ---- The Disks page: bays and QM2 slots, and Locate. ----

const nowSeconds = (): number => Math.floor(Date.now() / 1000);

function slots(state: QnapMockState): Row[] {
  const now = nowSeconds();
  return SLOTS.map((slot) => {
    const until = state.locate.get(String(slot.id));
    const locating = until !== undefined && until > now;
    const shown = locating ? "locate" : String(slot.state);
    return {
      ...slot,
      label: String(slot.label).replace(/^qm2\.(\d+) slot/u, "QM2 slot"),
      state: shown,
      locate: locating,
      locate_until: locating ? until : null,
      statetext: LIGHT_TEXT[shown] ?? shown,
    };
  });
}

function locate(state: QnapMockState, p: Row): PluginAnswer {
  const bad = badParams(p, {
    id: { t: "text", pattern: "^[A-Za-z0-9._-]+$" },
    enable: BOOL,
  });
  if (bad !== undefined) {
    return invalid(bad);
  }
  const id = String(p.id);
  if (!SLOTS.some((s) => s.id === id)) {
    return failed(`Unknown slot '${id}'.`);
  }
  const now = nowSeconds();
  for (const [slot, until] of state.locate) {
    if (until <= now) {
      state.locate.delete(slot);
    }
  }
  if (p.enable === true) {
    state.locate.set(id, now + LOCATE_SECONDS);
  } else {
    state.locate.delete(id);
  }
  return ok(null);
}

// ---- The Fan sensors page. ----

interface FanContext {
  /** The sensors of this NAS, in qnapd's order: the reading and the built-in entry. */
  present: Map<string, { value: number | null; builtin: MapEntry }>;
  custom: FanMap | null;
}

function fanContext(state: QnapMockState): FanContext {
  const rd = read(state);
  const present = new Map<
    string,
    { value: number | null; builtin: MapEntry }
  >();
  for (const sensor of MAP_SENSORS) {
    const values = rd.temps
      .filter((t) => t.sensor === sensor)
      .map((t) => t.value);
    present.set(sensor, {
      value: values.length > 0 ? round1(Math.max(...values)) : null,
      builtin: builtinEntry(),
    });
  }
  return { present, custom: customMap(state.settings) };
}

/** The map the saved settings give: the built-in entry of each sensor, then the user's entries. */
function effectiveFanMap(ctx: FanContext): FanMap {
  const map: FanMap = new Map();
  for (const [id, entry] of ctx.present) {
    map.set(id, {
      fans: [...entry.builtin.fans],
      offset: entry.builtin.offset,
    });
  }
  for (const [id, entry] of ctx.custom ?? []) {
    map.set(id, { fans: [...entry.fans], offset: entry.offset });
  }
  return map;
}

function sensorLabel(id: string): string {
  switch (id) {
    case "cpu":
      return "Processor";
    case "hdd":
      return "Disk bays";
    case "ssd":
      return "SSD bays (2.5-inch)";
    case "m2":
      return "M.2 slots";
    default: {
      // EC sensors are "Case N" in the order of the Status page; this NAS has one.
      const ec = PROBES.filter((p) => p.source === "system");
      const at = ec.findIndex((p) => p.name === id);
      return at >= 0 ? `Case ${String(at + 1)} (${id})` : `Sensor ${id}`;
    }
  }
}

function fanSensors(state: QnapMockState): Row[] {
  const ctx = fanContext(state);
  const rows: Row[] = [];
  for (const [id, entry] of effectiveFanMap(ctx)) {
    const present = ctx.present.get(id);
    let text: string;
    let order: number;
    if (present === undefined) {
      text = "Missing: not on this NAS";
      order = 0;
    } else if (ctx.custom === null) {
      text = "Built-in";
      order = 2;
    } else if (!ctx.custom.has(id)) {
      text = "New: uses the built-in setting";
      order = 1;
    } else if (
      fanGroupsKey(entry.fans) === fanGroupsKey(present.builtin.fans) &&
      entry.offset === present.builtin.offset
    ) {
      text = "Built-in";
      order = 2;
    } else {
      text = "Changed";
      order = 2;
    }
    const value = present?.value ?? null;
    rows.push({
      id,
      label: sensorLabel(id),
      now:
        value !== null
          ? `${String(value)} °C`
          : present !== undefined
            ? "No reading (asleep)"
            : "-",
      fans: fanGroupsText(entry.fans),
      fanskey: fanGroupsKey(entry.fans),
      offset: entry.offset,
      offsettext: entry.offset > 0 ? `${String(entry.offset)} °C cooler` : "-",
      state: text,
      missing: present === undefined,
      order,
    });
  }
  return rows.sort((a, b) => num(a.order) - num(b.order));
}

function fanChoices(): Row[] {
  const result: { key: string; text: string }[] = [];
  for (let mask = 1; mask < 1 << GROUP_IDS.length; mask += 1) {
    const fans = GROUP_IDS.filter((_, i) => (mask & (1 << i)) !== 0);
    result.push({ key: fanGroupsKey(fans), text: fanGroupsText(fans) });
  }
  result.sort(
    (a, b) =>
      a.key.split("+").length - b.key.split("+").length ||
      (a.text < b.text ? -1 : a.text > b.text ? 1 : 0),
  );
  return [...result, { key: "none", text: fanGroupsText([]) }];
}

/** The fans of a choice key, or the PHP's message for a group this NAS does not have. */
function parseFanGroups(key: string): string[] | string {
  if (key === "none") {
    return [];
  }
  const fans = key.split("+");
  const unknown = fans.find((f) => !GROUP_IDS.includes(f));
  return unknown === undefined ? fans : `This NAS has no fan group ${unknown}.`;
}

/** Save a map as the user's own, after a check that every fan group keeps a sensor of this NAS. */
function saveFanMap(
  state: QnapMockState,
  map: FanMap,
  ctx: FanContext,
): PluginAnswer {
  for (const group of GROUPS) {
    const used = [...map].some(
      ([sensor, entry]) =>
        ctx.present.has(sensor) && entry.fans.includes(group.id),
    );
    if (!used) {
      return failed(
        `The ${group.label} must have one sensor or more. Give a sensor to the ${group.label}, then try again.`,
      );
    }
  }
  return setSubset(state, { fanmapmode: "custom", fanmap: encodeFanMap(map) });
}

function setFanSensor(state: QnapMockState, p: Row): PluginAnswer {
  const bad = badParams(p, { id: SENSOR_ID, fans: FANS_KEY });
  if (bad !== undefined) {
    return invalid(bad);
  }
  if (!Object.hasOwn(p, "offset")) {
    return invalid(": Missing 'required' attribute 'offset'.");
  }
  const ctx = fanContext(state);
  const map = effectiveFanMap(ctx);
  const id = String(p.id);
  if (!map.has(id)) {
    return failed(`This NAS has no sensor ${id}.`);
  }
  const offset = String(p.offset);
  if (!/^\d{1,2}$/u.test(offset) || Number(offset) > 30) {
    return failed("Counts cooler must be a whole number from 0 to 30.");
  }
  const fans = parseFanGroups(String(p.fans));
  if (typeof fans === "string") {
    return failed(fans);
  }
  map.set(id, { fans, offset: Number(offset) });
  return saveFanMap(state, map, ctx);
}

function removeFanSensor(state: QnapMockState, p: Row): PluginAnswer {
  const bad = badParams(p, { id: SENSOR_ID });
  if (bad !== undefined) {
    return invalid(bad);
  }
  const ctx = fanContext(state);
  if (ctx.present.has(String(p.id))) {
    return failed(
      "You can only remove a sensor that is missing. To stop a sensor from changing the fan speed, set its fans to 'No fan'.",
    );
  }
  const map = effectiveFanMap(ctx);
  map.delete(String(p.id));
  return saveFanMap(state, map, ctx);
}

/** The map as JSON text to share, one line per sensor, as the PHP writes it. */
function exportFanMap(state: QnapMockState): Row {
  const ctx = fanContext(state);
  const head: [string, unknown][] = [
    ["plugin", "openmediavault-qnap"],
    ["model", MODEL],
    ["mainboard", MAINBOARD],
    ["backplane", BACKPLANE],
    ["fans", Object.fromEntries(GROUPS.map((g) => [g.id, g.label]))],
  ];
  const lines = head.map(
    ([key, value]) => `  ${JSON.stringify(key)}: ${JSON.stringify(value)}`,
  );
  const entries = [...effectiveFanMap(ctx)].map(
    ([id, e]) =>
      `    ${JSON.stringify(id)}: ${JSON.stringify({ fans: e.fans, offset: e.offset })}`,
  );
  lines.push(`  "sensors": {\n${entries.join(",\n")}\n  }`);
  return { text: `{\n${lines.join(",\n")}\n}` };
}

const decodeEntities = (text: string): string =>
  text
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&apos;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
};

const isPhpArray = (value: unknown): value is Row | unknown[] =>
  typeof value === "object" && value !== null;

function importFanMap(state: QnapMockState, p: Row): PluginAnswer {
  const bad = badParams(p, {
    text: { t: "text", maxLength: 20000 },
    othermodel: BOOL,
  });
  if (bad !== undefined) {
    return invalid(bad);
  }
  const ctx = fanContext(state);
  const text = String(p.text);
  let data = parseJson(text);
  if (!isPhpArray(data)) {
    // Text copied with an older page can have HTML entities.
    data = parseJson(decodeEntities(text));
  }
  const sensors =
    isPhpArray(data) && !Array.isArray(data) ? data.sensors : undefined;
  if (!isPhpArray(sensors)) {
    return failed(
      "This text is not a fan sensor map. Paste the full text that 'Copy map' gives.",
    );
  }
  const model = (data as Row).model ?? null;
  if (model !== MODEL && p.othermodel !== true) {
    return failed(
      `This map is for a ${typeof model === "string" ? model : "unknown model"}. This NAS is a ${MODEL}. To use the map, select 'Use a map from a different model'.`,
    );
  }
  const map: FanMap = new Map();
  for (const [id, entry] of Object.entries(sensors)) {
    // PHP reads a key such as "12" as a number, which is not a sensor id.
    if (
      Array.isArray(sensors) ||
      /^(0|[1-9]\d*)$/u.test(id) ||
      !/^[a-z0-9]+$/u.test(id) ||
      !isPhpArray(entry)
    ) {
      return failed(`The map has an incorrect sensor: ${id}.`);
    }
    const listed: unknown = Array.isArray(entry)
      ? undefined
      : ((entry as Row).fans ?? []);
    if (!isPhpArray(listed)) {
      return failed(`The map has incorrect fans for sensor ${id}.`);
    }
    const fans = Object.values(listed).filter(
      (f): f is string => typeof f === "string",
    );
    const parsed = parseFanGroups(fanGroupsKey(fans));
    if (typeof parsed === "string") {
      return failed(parsed);
    }
    const raw = Array.isArray(entry)
      ? 0
      : Math.trunc(Number((entry as Row).offset ?? 0));
    map.set(id, {
      fans,
      offset: Math.max(0, Math.min(30, Number.isFinite(raw) ? raw : 0)),
    });
  }
  return saveFanMap(state, map, ctx);
}

// ---- Settings pages. ----

function fanSettings(state: QnapMockState): Row {
  const result = structuredClone(state.settings);
  for (const key of ["manual", "min", "max"]) {
    result[`${key}speed`] = Math.round((num(result[`${key}pwm`]) * 100) / 255);
  }
  return result;
}

function setFanSettings(state: QnapMockState, p: Row): PluginAnswer {
  const bad = badParams(p, FAN_RULES);
  if (bad !== undefined) {
    return invalid(bad);
  }
  const titles: [string, string][] = [
    ["cpu", "processor"],
    ["sys", "case"],
    ["disk", "hard disk"],
    ["nvme", "SSD"],
  ];
  for (const [prefix, title] of titles) {
    if (num(p[`${prefix}low`]) >= num(p[`${prefix}high`])) {
      return failed(
        `The ${title} temperature where the fans go faster must be lower than the full-speed temperature.`,
      );
    }
  }
  if (num(p.minspeed) > num(p.maxspeed)) {
    return failed(
      "The lowest fan power must not be more than the highest fan power.",
    );
  }
  // The page shows percent; the config (and qnapd) use PWM 0-255.
  const speeds = pick(p, FAN_RULES);
  const values = Object.fromEntries(
    Object.entries(speeds).filter(([key]) => !key.endsWith("speed")),
  );
  for (const key of ["manual", "min", "max"]) {
    values[`${key}pwm`] = Math.round((num(speeds[`${key}speed`]) * 255) / 100);
  }
  return setSubset(state, values);
}

function hardwareSettings(state: QnapMockState): Row {
  return {
    ...structuredClone(state.settings),
    driverstatus: "Ready ✓",
    leds: "hdd1, hdd2, hdd3, hdd4, status, usb",
    haslcd: state.hasLcd,
    rebootefiactive: "Yes",
    needssetup: false,
    headersstatus: "Ready ✓",
    qm2cards: "QM2-2P-244A (qm2.0, PIC 1.06)",
  };
}

/** The scheduled tasks a button can run, "None" first, as the PHP words them. */
function tasks(state: QnapMockState): Row[] {
  return [
    { uuid: "", description: "None" },
    ...state.cronJobs
      .filter((job) => job.type === "userdefined")
      .map((job) => {
        const comment = String(job.comment ?? "");
        let text = comment !== "" ? comment : String(job.command ?? "");
        if ([...text].length > 60) {
          text = `${[...text].slice(0, 57).join("")}...`;
        }
        return {
          uuid: job.uuid,
          description: `${text} (${String(job.username)})`,
        };
      }),
  ];
}

function resetActions(state: QnapMockState): Row[] {
  const [none, ...rest] = tasks(state);
  return [
    ...(none === undefined ? [] : [none]),
    { uuid: "shutdown", description: "Shut down the NAS" },
    { uuid: "reboot", description: "Restart the NAS" },
    ...rest,
  ];
}

function setWith(
  state: QnapMockState,
  p: Row,
  rules: Readonly<Record<string, Rule>>,
): PluginAnswer {
  const bad = badParams(p, rules);
  return bad !== undefined ? invalid(bad) : setSubset(state, pick(p, rules));
}

function setButtonSettings(state: QnapMockState, p: Row): PluginAnswer {
  const bad = badParams(p, BUTTON_RULES);
  if (bad !== undefined) {
    return invalid(bad);
  }
  const choices: [string, Row[]][] = [
    ["usbcopytask", tasks(state)],
    ["resettask", resetActions(state)],
  ];
  for (const [key, list] of choices) {
    if (!list.some((t) => t.uuid === p[key])) {
      return failed("The selected scheduled task no longer exists.");
    }
  }
  return setSubset(state, pick(p, BUTTON_RULES));
}

// ---- The System page's tabs. ----

const property = (name: string, value: string): Row => ({
  property: name,
  value,
});

const DEVICE: readonly Row[] = [
  property("Model", MODEL),
  property("Name", "nas"),
  property("BIOS", "Q0D2AR16 (03/14/2025)"),
  property("Controller firmware", "QW580R13"),
  property("Manufactured", "2023-06"),
  property("Mainboard", MAINBOARD),
  property("Backplane", BACKPLANE),
  property("QM2 card", "QM2-2P-244A (S/N ?, PIC 1.06)"),
];

const PROCESSOR_MEMORY: readonly Row[] = [
  property("Processor", "Intel(R) Celeron(R) J4125 CPU @ 2.00GHz"),
  property("Cores", "4 cores"),
  property("Clock speed", "0.8 to 2.7 GHz"),
  property("Memory", "8 GB installed, 2 of 2 slots used"),
  property("Maximum memory (BIOS)", "8 GB"),
  property("Error correction (ECC)", "No"),
  property(
    "Memory slot 1",
    "4 GB DDR4 2666 MT/s (runs at 2400 MT/s), Samsung M471A5244CB0-CTD",
  ),
  property(
    "Memory slot 2",
    "4 GB DDR4 2666 MT/s (runs at 2400 MT/s), Samsung M471A5244CB0-CTD",
  ),
];

const expansionRow = (
  device: string,
  type: string,
  link: string,
  capable = "",
): Row => ({
  device,
  type,
  link,
  capable,
});

const EXPANSION: readonly Row[] = [
  expansionRow("QM2-2P-244A", "Expansion card", "PCIe 2.0 x2", "PCIe 2.0 x4"),
  expansionRow(
    "Samsung NVMe SSD Controller SM981/PM981/PM983 (QM2 slot 1)",
    "NVMe SSD",
    "PCIe 2.0 x2",
    "PCIe 3.0 x4",
  ),
  expansionRow("Intel Ethernet Controller I225-V", "Network", "PCIe 2.0 x1"),
  expansionRow("Intel Ethernet Controller I225-V", "Network", "PCIe 2.0 x1"),
  expansionRow(
    "Intel Celeron/Pentium Silver Processor SATA Controller",
    "SATA controller",
    "",
  ),
  expansionRow(
    "Intel Celeron/Pentium Silver Processor USB 3.0 xHCI Controller",
    "USB controller",
    "",
  ),
  expansionRow("Intel UHD Graphics 600", "Graphics", ""),
  expansionRow(
    "American Power Conversion Back-UPS ES 700G",
    "USB keyboard, mouse or UPS",
    "USB 1 (12 Mb/s)",
  ),
];

/** The QNAP plugin's answer, or undefined for a method the plugin does not have. */
export function qnapAnswer(
  state: QnapMockState,
  method: string,
  params: unknown,
): PluginAnswer | undefined {
  const p = paramsOf(params);
  switch (method) {
    case "getSettings":
      return ok(structuredClone(state.settings));
    case "getFanSettings":
      return ok(fanSettings(state));
    case "setFanSettings":
      return setFanSettings(state, p);
    case "getHardwareSettings":
      return ok(hardwareSettings(state));
    case "setFrontPanelSettings":
      return setWith(state, p, FRONT_PANEL_RULES);
    case "setPowerSettings":
      return setWith(state, p, POWER_RULES);
    case "setDriverSettings":
      return setWith(state, p, DRIVER_RULES);
    case "setButtonSettings":
      return setButtonSettings(state, p);
    case "getTasks":
      return ok(tasks(state));
    case "getResetActions":
      return ok(resetActions(state));
    case "getStatus":
      return ok(statusRows(read(state)));
    case "getOverview":
      return ok(overview(state));
    case "getStatusGroups":
      return ok(statusGroups(state));
    case "getGauges":
      return ok(gauges(state));
    case "getDevice":
      return ok(structuredClone(DEVICE));
    case "getProcessorMemory":
      return ok(structuredClone(PROCESSOR_MEMORY));
    case "getExpansion":
      return ok(structuredClone(EXPANSION));
    case "getSlots":
      return ok(slots(state));
    case "locate":
      return locate(state, p);
    case "getFanSensors":
      return ok(fanSensors(state));
    case "getFanChoices":
      return ok(fanChoices());
    case "setFanSensor":
      return setFanSensor(state, p);
    case "removeFanSensor":
      return removeFanSensor(state, p);
    case "resetFanMap":
      return setSubset(state, { fanmapmode: "builtin", fanmap: "" });
    case "exportFanMap":
      return ok(exportFanMap(state));
    case "importFanMap":
      return importFanMap(state, p);
    default:
      return undefined;
  }
}
