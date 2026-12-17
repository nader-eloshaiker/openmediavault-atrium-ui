// SPDX-License-Identifier: GPL-3.0-or-later
// What the System pages' mock answers remember between calls (docs/design/redesign-system.md), in every
// scenario: the settings as last saved this session, so a page reads back what it wrote. Each write
// marks the modules OMV marks (read from source, OMV 8.x), which System.getInformation then reports.
import { CONTRACT_EXAMPLES } from "@atrium-ui/react-api-omv/examples";
import type {
  ObjectUuidRequest,
  PowerMgmtGetScheduleListRequest,
  PowerMgmtSetRequest,
  PowerMgmtSetScheduledJobRequest,
  PowerScheduledJobStored,
  SystemSetTimeSettingsRequest,
  WebGuiSetSettingsRequest,
} from "@atrium-ui/react-api-omv/generated";
import type { FixedAnswer } from "@atrium-ui/react-api-omv/mocks";

/** The modules each System write marks pending, with OMV's descriptions of them. */
export const SYSTEM_MODULES = {
  timezone: "Time zone.",
  chrony: "Chrony, an implementation of the Network Time Protocol (NTP).",
  cron: "Cron, the job scheduler.",
  collectd: "Collectd, the collector of performance statistics.",
  rrdcached: "Rrdcached, the cache of the statistics files.",
  monit: "Monit, the process and service monitor.",
  cpupower: "Management of CPU frequency scaling.",
  // OMV gives this module no description of its own (engined/module/systemdlogind.inc).
  "systemd-logind": "",
  nginx: "Nginx, the web server.",
} as const;

export const SYSTEM_DIRTY = {
  time: ["timezone", "chrony", "cron"],
  perfstats: ["collectd", "rrdcached", "monit"],
  // PowerMgmt.set: the three modules that listen to conf.system.powermngmnt.
  power: ["cpupower", "systemd-logind", "cron"],
  // PowerMgmt.setScheduledJob and deleteScheduledJob: cron listens to conf.system.cron.job.
  powerJobs: ["cron"],
  webgui: ["nginx", "monit"],
} as const satisfies Record<string, readonly (keyof typeof SYSTEM_MODULES)[]>;

export interface SystemMockState {
  time: SystemSetTimeSettingsRequest;
  /** Whether performance statistics are collected (PerfStats). */
  perfstats: boolean;
  /** The power settings (PowerMgmt), the standby mode with them. */
  power: PowerMgmtSetRequest;
  /** Every scheduled job of the power kinds, as stored (comma-separated fields). */
  powerJobs: PowerScheduledJobStored[];
  /** The next number of a new job's UUID. */
  nextJob: number;
  /** When System.reboot was called (this computer's clock), until the mock session ends with it. */
  restartAt: number | null;
  /** The web interface's settings (WebGui). */
  webgui: WebGuiSetSettingsRequest;
}

/**
 * The System answers' first state. `https`: the web interface as in the httpsOn story (HTTPS on with
 * the one certificate); else the captured plain-HTTP settings, on port 80 like the mock's address.
 */
export function newSystemMockState(
  options: { https?: boolean } = {},
): SystemMockState {
  const { timezone, ntpenable, ntptimeservers, ntpclients } =
    CONTRACT_EXAMPLES.systemGetTimeSettings.defaults.value;
  return {
    time: { timezone, ntpenable, ntptimeservers, ntpclients },
    perfstats: CONTRACT_EXAMPLES.perfStatsGet.enabled.value.enable,
    power: {
      ...(CONTRACT_EXAMPLES.powerMgmtGet.default.value as PowerMgmtSetRequest),
    },
    powerJobs:
      CONTRACT_EXAMPLES.powerMgmtGetScheduleList.scheduled.value.data.map(
        (job) => ({ ...job }),
      ),
    nextJob: 31,
    restartAt: null,
    webgui: {
      ...(options.https === true
        ? CONTRACT_EXAMPLES.webGuiGetSettings.https.value
        : CONTRACT_EXAMPLES.webGuiGetSettings.http.value),
    },
  };
}

/** The NAS's date in OMV's two forms, as getTimeSettings adds it (`%c` and ISO 8601), in UTC. */
function dateNow(now: Date) {
  const iso = `${now.toISOString().slice(0, 19)}+00:00`;
  return {
    local: now.toUTCString().replace(" GMT", ""),
    ISO8601: iso,
  };
}

/** System.getTimeSettings: the stored settings with the date now. */
export const timeSettingsAnswer = (
  state: SystemMockState,
  now: Date = new Date(),
): FixedAnswer => ({
  status: 200,
  value: { date: dateNow(now), ...state.time },
});

/** System.setTimeSettings: OMV refuses a zone it does not list; else stores it, in its stored shape. */
export function setTimeSettingsAnswer(
  state: SystemMockState,
  params: SystemSetTimeSettingsRequest,
): FixedAnswer {
  const zones: readonly string[] =
    CONTRACT_EXAMPLES.systemGetTimeZoneList.some.value;
  if (!zones.includes(params.timezone)) {
    return { status: 500, message: "Invalid time zone." };
  }
  state.time = { ...params };
  return {
    status: 200,
    value: {
      timezone: params.timezone,
      ntp: {
        enable: params.ntpenable,
        timeservers: params.ntptimeservers,
        clients: params.ntpclients,
      },
    },
  };
}

/** PerfStats.get: whether statistics are collected. */
export const perfStatsAnswer = (state: SystemMockState): FixedAnswer => ({
  status: 200,
  value: { enable: state.perfstats },
});

/** PerfStats.set: stores the setting and returns it. */
export function setPerfStatsAnswer(
  state: SystemMockState,
  params: { enable: boolean },
): FixedAnswer {
  state.perfstats = params.enable;
  return { status: 200, value: { enable: params.enable } };
}

// ---- Power (docs/design/redesign-system.md 5) -----------------------------------------------------

/** PowerMgmt.get: the stored settings. */
export const powerAnswer = (state: SystemMockState): FixedAnswer => ({
  status: 200,
  value: { ...state.power },
});

/** PowerMgmt.set: stores every field it is sent, as OMV does, and returns the stored settings. */
export function setPowerAnswer(
  state: SystemMockState,
  params: PowerMgmtSetRequest,
): FixedAnswer {
  state.power = { ...state.power, ...params };
  return { status: 200, value: { ...state.power } };
}

/** PowerMgmt.getScheduleList: the jobs of the kinds asked for, paged as OMV pages them. */
export function powerJobsAnswer(
  state: SystemMockState,
  params: PowerMgmtGetScheduleListRequest | undefined,
): FixedAnswer {
  // A call without parameters (the mock's own checks) lists every power job.
  const kinds: readonly string[] = Array.isArray(params?.type)
    ? params.type
    : ["reboot", "shutdown", "standby"];
  const all = state.powerJobs.filter((job) => kinds.includes(job.type));
  const start = params?.start ?? 0;
  const limit = params?.limit;
  const data =
    limit === null || limit === undefined
      ? all.slice(start)
      : all.slice(start, start + limit);
  return {
    status: 200,
    value: { total: all.length, data: data.map((job) => ({ ...job })) },
  };
}

// A refusal of a UUID the mock does not hold, in the form of OMV's configuration database error.
const NO_JOB: FixedAnswer = {
  status: 500,
  message: "Failed to execute XPath query.",
};

const listOf = (text: string): string[] => text.split(",");

/** PowerMgmt.getScheduledJob: one job with its schedule fields as lists. */
export function powerJobAnswer(
  state: SystemMockState,
  params: ObjectUuidRequest,
): FixedAnswer {
  const job = state.powerJobs.find((j) => j.uuid === params.uuid);
  if (job === undefined) {
    return NO_JOB;
  }
  return {
    status: 200,
    value: {
      ...job,
      minute: listOf(job.minute),
      hour: listOf(job.hour),
      dayofmonth: listOf(job.dayofmonth),
      month: listOf(job.month),
      dayofweek: listOf(job.dayofweek),
    },
  };
}

const COMMANDS: Record<string, string> = {
  reboot: "systemctl reboot",
  shutdown: "systemctl poweroff",
  poweroff: "systemctl poweroff",
  suspend: "systemctl suspend",
  hibernate: "systemctl hibernate",
  suspendhybrid: "systemctl hybrid-sleep",
};

/** The OMV placeholder UUID that creates an object. */
const NEW_UUID = "fa4b1c66-ef79-11e5-87a0-0002b3a176b4";

/**
 * PowerMgmt.setScheduledJob: creates a job for the placeholder UUID, else replaces the stored one;
 * the server sets the user, the command (standby's from the stored standby mode) and no email.
 */
export function setPowerJobAnswer(
  state: SystemMockState,
  params: PowerMgmtSetScheduledJobRequest,
): FixedAnswer {
  const creating = params.uuid === NEW_UUID;
  if (!creating && !state.powerJobs.some((j) => j.uuid === params.uuid)) {
    return NO_JOB;
  }
  const uuid = creating
    ? `00000000-0000-4000-8000-${String(state.nextJob++).padStart(12, "0")}`
    : params.uuid;
  const command =
    COMMANDS[
      params.type === "standby" ? state.power.standbymode : params.type
    ] ?? "systemctl poweroff";
  const job: PowerScheduledJobStored = {
    uuid,
    enable: params.enable,
    execution: params.execution,
    sendemail: false,
    comment: params.comment,
    type: params.type,
    minute: params.minute.join(","),
    everynminute: params.everynminute,
    hour: params.hour.join(","),
    everynhour: params.everynhour,
    month: params.month.join(","),
    dayofmonth: params.dayofmonth.join(","),
    everyndayofmonth: params.everyndayofmonth,
    dayofweek: params.dayofweek.join(","),
    username: "root",
    command,
  };
  state.powerJobs = creating
    ? [...state.powerJobs, job]
    : state.powerJobs.map((j) => (j.uuid === uuid ? job : j));
  return { status: 200, value: { ...job } };
}

/** PowerMgmt.deleteScheduledJob: removes the job and returns it. */
export function deletePowerJobAnswer(
  state: SystemMockState,
  params: ObjectUuidRequest,
): FixedAnswer {
  const job = state.powerJobs.find((j) => j.uuid === params.uuid);
  if (job === undefined) {
    return NO_JOB;
  }
  state.powerJobs = state.powerJobs.filter((j) => j.uuid !== params.uuid);
  return { status: 200, value: { ...job } };
}

/**
 * The mock's restart, so the journey can be seen: for 2 seconds after System.reboot the NAS still
 * answers, then for 7 it answers nothing, and then it is back with the session gone.
 */
export const RESTART_UP_MS = 2_000;
export const RESTART_BACK_MS = 9_000;

export type RestartPhase = "running" | "goingDown" | "down" | "back";

/** Where the mock's restart is at `now`. */
export function restartPhase(
  state: SystemMockState,
  now: number,
): RestartPhase {
  if (state.restartAt === null) {
    return "running";
  }
  const since = now - state.restartAt;
  return since < RESTART_UP_MS
    ? "goingDown"
    : since < RESTART_BACK_MS
      ? "down"
      : "back";
}

/** WebGui.getSettings: the stored settings. */
export const webGuiSettingsAnswer = (state: SystemMockState): FixedAnswer => ({
  status: 200,
  value: { ...state.webgui },
});

/** WebGui.setSettings: stores every field, as OMV replaces the whole object, and returns it. */
export function setWebGuiSettingsAnswer(
  state: SystemMockState,
  params: WebGuiSetSettingsRequest,
): FixedAnswer {
  state.webgui = { ...params };
  return { status: 200, value: { ...params } };
}
