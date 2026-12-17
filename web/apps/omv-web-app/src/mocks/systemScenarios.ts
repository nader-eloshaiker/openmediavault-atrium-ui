// SPDX-License-Identifier: GPL-3.0-or-later
// What the System pages' mock answers remember between calls (docs/design/redesign-system.md), in every
// scenario: the settings as last saved this session, so a page reads back what it wrote. Each write
// marks the modules OMV marks (read from source, OMV 8.x), which System.getInformation then reports.
import { CONTRACT_EXAMPLES } from "@atrium-ui/react-api-omv/examples";
import type {
  AptSetSoftwareSettingsRequest,
  AptSetUpdatesSettingsRequest,
  AptSoftwareSettings,
  AptUpdatesSettings,
  AptUpgradePackage,
  EmailNotificationSetRequest,
  NotificationEvent,
  NotificationSetListRequest,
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
  postfix: "Postfix, the mail transport agent.",
  smartmontools: "S.M.A.R.T. monitoring of disks.",
  apt: "Package management.",
  apticron: "Notifications about pending package updates.",
  syslog: "The system and kernel log.",
} as const;

export const SYSTEM_DIRTY = {
  time: ["timezone", "chrony", "cron"],
  perfstats: ["collectd", "rrdcached", "monit"],
  // PowerMgmt.set: the three modules that listen to conf.system.powermngmnt.
  power: ["cpupower", "systemd-logind", "cron"],
  // PowerMgmt.setScheduledJob and deleteScheduledJob: cron listens to conf.system.cron.job.
  powerJobs: ["cron"],
  webgui: ["nginx", "monit"],
  // Apt.setUpdatesSettings: apt and apticron listen to conf.system.apt.updates.
  updates: ["apt", "apticron"],
  // EmailNotification.set: the modules that listen to conf.system.notification.email.
  mail: ["postfix", "monit", "smartmontools"],
  // Notification.setList: the modules that listen to conf.system.notification.notification.
  events: ["apt", "apticron", "monit", "smartmontools", "syslog"],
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
  /** Updates (Apt): the settings, and the index of upgradeable packages. */
  apt: AptMockState;
  /** The mail settings (EmailNotification), the password only as whether one is stored. */
  mail: Omit<EmailNotificationSetRequest, "password"> & {
    passwordStored: boolean;
  };
  /** Every notification event (Notification), as getList returns it. */
  events: NotificationEvent[];
  /** The next number of a newly saved event's UUID. */
  nextEvent: number;
}

export interface AptMockState {
  updates: AptUpdatesSettings;
  software: AptSoftwareSettings;
  /** The packages the next upgrade installs; null before the package lists were ever refreshed. */
  upgradable: AptUpgradePackage[] | null;
  /** The NAS reports a restart needed (an install put a new kernel on it). */
  restartNeeded: boolean;
}

/** The mail settings' first state from one of the contract's examples (the server's raw reply). */
function mailFrom(
  value: Omit<EmailNotificationSetRequest, "tls"> & { tls: string },
): SystemMockState["mail"] {
  const { password, ...rest } = value;
  return {
    ...rest,
    tls: rest.tls as EmailNotificationSetRequest["tls"],
    passwordStored: password !== "",
  };
}

/**
 * The System answers' first state. `https`: the web interface as in the httpsOn story (HTTPS on with
 * the one certificate); else the captured plain-HTTP settings, on port 80 like the mock's address.
 * `notChecked`: the NAS never refreshed its package lists, as on a new installation (updatesNotChecked).
 */
export function newSystemMockState(
  options: {
    https?: boolean;
    notChecked?: boolean;
    mailConfigured?: boolean;
  } = {},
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
    apt: {
      updates: { ...CONTRACT_EXAMPLES.aptGetUpdatesSettings.default.value },
      software: { ...CONTRACT_EXAMPLES.aptGetSoftwareSettings.default.value },
      upgradable: options.notChecked === true ? null : upgradeExample(),
      restartNeeded: false,
    },
    mail: mailFrom(
      options.mailConfigured === true
        ? CONTRACT_EXAMPLES.emailNotificationGet.configured.value
        : CONTRACT_EXAMPLES.emailNotificationGet.notConfigured.value,
    ),
    events: CONTRACT_EXAMPLES.notificationGetList.configured.value.map(
      (event): NotificationEvent => ({ ...event }),
    ),
    nextEvent: 40,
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

// ---- Updates (docs/design/redesign-system.md 8) ---------------------------------------------------

/** The list every refresh of the package lists finds: openmediavault itself, a new kernel and more. */
const upgradeExample = (): AptUpgradePackage[] =>
  CONTRACT_EXAMPLES.aptEnumerateUpgraded.kernel.value.map((p) => ({ ...p }));

/** Apt.enumerateUpgraded: the index, or OMV's refusal before the first refresh. */
export function upgradeListAnswer(state: SystemMockState): FixedAnswer {
  if (state.apt.upgradable === null) {
    const { message, code } =
      CONTRACT_EXAMPLES.aptEnumerateUpgraded.notChecked.value;
    return { status: 500, message, code };
  }
  return { status: 200, value: state.apt.upgradable.map((p) => ({ ...p })) };
}

/** Apt.getUpdatesSettings and getSoftwareSettings: the stored settings. */
export const updatesSettingsAnswer = (state: SystemMockState): FixedAnswer => ({
  status: 200,
  value: { ...state.apt.updates },
});
export const softwareSettingsAnswer = (
  state: SystemMockState,
): FixedAnswer => ({
  status: 200,
  value: { ...state.apt.software },
});

/** Apt.setUpdatesSettings: stores both fields and returns them (the caller marks apt and apticron). */
export function setUpdatesSettingsAnswer(
  state: SystemMockState,
  params: AptSetUpdatesSettingsRequest,
): FixedAnswer {
  state.apt.updates = { ...params };
  return { status: 200, value: { ...params } };
}

/** Apt.setSoftwareSettings: stores both fields and applies them in the same call: nothing is pending. */
export function setSoftwareSettingsAnswer(
  state: SystemMockState,
  params: AptSetSoftwareSettingsRequest,
): FixedAnswer {
  state.apt.software = { ...params };
  return { status: 200, value: { ...params } };
}

/** The handles of the three Apt tasks (the contract's examples), and the last poll each ends with. */
export const APT_TASKS = {
  [CONTRACT_EXAMPLES.aptUpdate.started.value]: "aptUpdateFinished",
  [CONTRACT_EXAMPLES.aptUpgrade.started.value]: "aptUpgradeFinished",
  [CONTRACT_EXAMPLES.aptGetChangeLog.started.value]: "aptChangeLogFinished",
} as const;

/** How many lines of an Apt task's output each poll gives, so its output is seen to arrive. */
const LINES_A_POLL = 4;

/**
 * Exec.getOutput for the Apt tasks; undefined for any other handle. The output arrives a few lines a
 * poll from the asked position, then the last poll ends the task and changes what OMV then reports:
 * after a check the index holds the example list; after an install it is empty, and a restart is
 * needed when the list held a kernel.
 */
export function aptTaskOutput(
  state: SystemMockState,
  params: unknown,
): FixedAnswer | undefined {
  const { filename, pos } = (params ?? {}) as {
    filename?: unknown;
    pos?: unknown;
  };
  if (typeof filename !== "string" || !(filename in APT_TASKS)) {
    return undefined;
  }
  const last = CONTRACT_EXAMPLES.execGetOutput[
    APT_TASKS[filename as keyof typeof APT_TASKS]
  ].value as { output: string };
  const output = last.output;
  const from = typeof pos === "number" && pos > 0 ? pos : 0;
  let end = from;
  for (let i = 0; i < LINES_A_POLL && end < output.length; i++) {
    const next = output.indexOf("\n", end);
    end = next === -1 ? output.length : next + 1;
  }
  const running = end < output.length;
  if (!running) {
    finishAptTask(state, filename);
  }
  return {
    status: 200,
    value: {
      filename,
      pos: end,
      output: output.slice(from, end),
      pendingOutput: false,
      running,
    },
  };
}

function finishAptTask(state: SystemMockState, handle: string): void {
  if (handle === CONTRACT_EXAMPLES.aptUpdate.started.value) {
    state.apt.upgradable = upgradeExample();
  } else if (handle === CONTRACT_EXAMPLES.aptUpgrade.started.value) {
    const kernel = (state.apt.upgradable ?? []).some((p) =>
      p.name.startsWith("linux-image-"),
    );
    state.apt.upgradable = [];
    state.apt.restartNeeded ||= kernel;
  }
}

/**
 * System.getInformation as the Updates state leaves it: the count of upgradeable packages (an
 * administrator's answer only) and the restart an install made needed.
 */
export function withUpdates(
  state: SystemMockState,
  answer: FixedAnswer,
): FixedAnswer {
  if (answer.status !== 200) {
    return answer;
  }
  const value = answer.value as Record<string, unknown>;
  if (!("availablePkgUpdates" in value)) {
    return answer;
  }
  return {
    ...answer,
    value: {
      ...value,
      availablePkgUpdates: state.apt.upgradable?.length ?? 0,
      ...(state.apt.restartNeeded ? { rebootRequired: true } : {}),
    },
  };
}

// ---- Notifications (docs/design/redesign-system.md 6) ---------------------------------------------

/** The stored password's stand-in: the mock keeps only whether one is stored. */
const STORED_PASSWORD = "EXAMPLE-PASSWORD";

/**
 * EmailNotification.get: the stored settings, flattened, with a password when one is stored, as the
 * server sends it before the transport replaces it by whether it is set.
 */
export function mailAnswer(state: SystemMockState): FixedAnswer {
  const { passwordStored, ...rest } = state.mail;
  return {
    status: 200,
    value: { ...rest, password: passwordStored ? STORED_PASSWORD : "" },
  };
}

/**
 * EmailNotification.set: replaces the whole object, as OMV does (an empty password removes the stored
 * one), and returns it in the stored nested shape, the password included as OMV echoes it.
 */
export function setMailAnswer(
  state: SystemMockState,
  params: EmailNotificationSetRequest,
): FixedAnswer {
  const { password, authenable, username, ...rest } = params;
  state.mail = {
    ...rest,
    authenable,
    username,
    passwordStored: password !== "",
  };
  return {
    status: 200,
    value: {
      ...rest,
      authentication: {
        enable: authenable,
        username,
        password: password === "" ? "" : STORED_PASSWORD,
      },
    },
  };
}

/**
 * EmailNotification.sendTestEmail, with OMV's refusals: while postfix is pending (the configuration
 * error the transport knows), while mail is off, and while it is not configured.
 */
export function sendTestMailAnswer(
  state: SystemMockState,
  pending: readonly string[],
): FixedAnswer {
  if (pending.includes("postfix")) {
    return {
      status: 500,
      message: "Please apply the configuration changes first.",
    };
  }
  if (!state.mail.enable) {
    return { status: 500, message: "Email notification service is disabled." };
  }
  if (
    state.mail.server === "" ||
    state.mail.sender === "" ||
    state.mail.primaryemail === ""
  ) {
    return {
      status: 500,
      message: "Email notification service is not configured.",
    };
  }
  return { status: 200, value: null };
}

/** Notification.getList: every event, in the server's order. */
export const eventsAnswer = (state: SystemMockState): FixedAnswer => ({
  status: 200,
  value: state.events.map((event) => ({ ...event })),
});

/**
 * Notification.setList: every event the server knows, as OMV stores it: on or off as sent, off when
 * the list leaves it out; an event saved for the first time gets its own UUID.
 */
export function setEventsAnswer(
  state: SystemMockState,
  params: NotificationSetListRequest,
): FixedAnswer {
  state.events = state.events.map((event) => {
    // A call that is not a list (the mock's own checks) turns every event off, as an empty list does.
    const sent = (Array.isArray(params) ? params : []).find(
      (p) => p.id === event.id,
    );
    const uuid =
      event.uuid === NEW_UUID
        ? `00000000-0000-4000-8000-${String(state.nextEvent++).padStart(12, "0")}`
        : event.uuid;
    return { ...event, uuid, enable: sent?.enable ?? false };
  });
  return {
    status: 200,
    value: state.events.map(({ uuid, id, enable }) => ({ uuid, id, enable })),
  };
}
