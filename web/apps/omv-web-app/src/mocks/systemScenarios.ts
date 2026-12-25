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
  CertificateMgmtCreateRequest,
  CertificateMgmtCreateSshRequest,
  CertificateMgmtSetRequest,
  CertificateMgmtSetSshRequest,
  CronGetListRequest,
  CronJobStored,
  CronSetRequest,
  EmailNotificationSetRequest,
  GetListRequest,
  NotificationEvent,
  NotificationSetListRequest,
  ObjectUuidRequest,
  PluginPackage,
  PluginPackagesRequest,
  PowerMgmtGetScheduleListRequest,
  PowerMgmtSetRequest,
  PowerMgmtSetScheduledJobRequest,
  PowerScheduledJobStored,
  SshCertificate,
  SslCertificate,
  SyslogSettings,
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
  certificates: "Certificate management.",
  postfix: "Postfix, the mail transport agent.",
  smartmontools: "S.M.A.R.T. monitoring of disks.",
  apt: "Package management.",
  apticron: "Notifications about pending package updates.",
  syslog: "The system and kernel log.",
  rsyslog: "Rsyslog, the system log daemon.",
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
  // Every CertificateMgmt write: the certificates module listens to both kinds of certificate.
  certificates: ["certificates"],
  // CertificateMgmt.set of a stored certificate the web interface uses: nginx listens to its change.
  certificateWeb: ["certificates", "nginx"],
  // EmailNotification.set: the modules that listen to conf.system.notification.email.
  mail: ["postfix", "monit", "smartmontools"],
  // Notification.setList: the modules that listen to conf.system.notification.notification.
  events: ["apt", "apticron", "monit", "smartmontools", "syslog"],
  // Cron.set and Cron.delete: cron listens to conf.system.cron.job.
  cron: ["cron"],
  // Syslog.setSettings: rsyslog listens to conf.system.syslog.remote (engined/module/syslog.inc).
  remoteLog: ["rsyslog"],
} as const satisfies Record<string, readonly (keyof typeof SYSTEM_MODULES)[]>;

export interface SystemMockState {
  time: SystemSetTimeSettingsRequest;
  /** Whether performance statistics are collected (PerfStats). */
  perfstats: boolean;
  /** Remote logging (Syslog): off, as OMV ships it. */
  syslog: SyslogSettings;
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
  /** The TLS certificates as stored, without their private keys (OMV adds `_used` when it lists). */
  certificates: Omit<SslCertificate, "_used">[];
  /** The NAS's SSH keys, without their private halves. */
  sshKeys: SshCertificate[];
  /**
   * Certificates and keys another setting refers to: a plugin's HTTPS for a certificate, a copy job
   * for an SSH key. The web interface's own reference is read from `webgui`.
   */
  usedElsewhere: string[];
  /** The next number of a new certificate's or key's UUID. */
  nextCertificate: number;
  /** The mail settings (EmailNotification), the password only as whether one is stored. */
  mail: Omit<EmailNotificationSetRequest, "password"> & {
    passwordStored: boolean;
  };
  /** Every notification event (Notification), as getList returns it. */
  events: NotificationEvent[];
  /** The next number of a newly saved event's UUID. */
  nextEvent: number;
  /** The scheduled tasks (Cron), as stored (comma-separated fields). */
  cronJobs: CronJobStored[];
  /** The next number of a new task's UUID. */
  nextCron: number;
  /** The task each Cron.execute handle runs, by its handle: the output names it. */
  cronRuns: Record<string, string>;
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
    /** No scheduled task yet (cronNone). */
    noCron?: boolean;
  } = {},
): SystemMockState {
  const { timezone, ntpenable, ntptimeservers, ntpclients } =
    CONTRACT_EXAMPLES.systemGetTimeSettings.defaults.value;
  return {
    time: { timezone, ntpenable, ntptimeservers, ntpclients },
    perfstats: CONTRACT_EXAMPLES.perfStatsGet.enabled.value.enable,
    syslog: { ...CONTRACT_EXAMPLES.syslogGetSettings.off.value },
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
    certificates: SEED_CERTIFICATES.map((c) => ({ ...c })),
    sshKeys: SEED_SSH_KEYS.map((k) => ({ ...k })),
    // The captured certificate and key are in use: the key by the default story's push job (its
    // sshcertificateref), the certificate by a plugin's HTTPS where the web interface does not use it.
    usedElsewhere: [SEED_CERTIFICATES[0].uuid, SEED_SSH_KEYS[0].uuid],
    nextCertificate: 40,
    mail: mailFrom(
      options.mailConfigured === true
        ? CONTRACT_EXAMPLES.emailNotificationGet.configured.value
        : CONTRACT_EXAMPLES.emailNotificationGet.notConfigured.value,
    ),
    events: CONTRACT_EXAMPLES.notificationGetList.configured.value.map(
      (event): NotificationEvent => ({ ...event }),
    ),
    nextEvent: 40,
    cronJobs:
      options.noCron === true
        ? []
        : CONTRACT_EXAMPLES.cronGetList.several.value.data.map((job) => ({
            ...job,
          })),
    nextCron: 61,
    cronRuns: {},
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

/** Syslog.getSettings: the remote logging settings as stored. */
export const syslogAnswer = (state: SystemMockState): FixedAnswer => ({
  status: 200,
  value: { ...state.syslog },
});

/** Syslog.setSettings: stores the settings and returns them, as OMV does. */
export function setSyslogAnswer(
  state: SystemMockState,
  params: SyslogSettings,
): FixedAnswer {
  state.syslog = {
    enable: params.enable,
    host: params.host,
    port: params.port,
    protocol: params.protocol,
  };
  return { status: 200, value: { ...state.syslog } };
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

// ---- Certificates (docs/design/redesign-system.md 7) ---------------------------------------------

const PEM_CERTIFICATE =
  CONTRACT_EXAMPLES.certificateMgmtCreate.created.value.certificate;
// The reply's private keys, as OMV sends them; the transport removes them (x-omv-omit).
const PRIVATE_KEY =
  CONTRACT_EXAMPLES.certificateMgmtCreate.created.value.privatekey;
const SSH_PRIVATE_KEY =
  CONTRACT_EXAMPLES.certificateMgmtCreateSsh.created.value.privatekey;

const { _used: _capturedUse, ...CAPTURED } =
  CONTRACT_EXAMPLES.certificateMgmtGetList.one.value.data[0];

/**
 * The certificates every story starts with: the captured one (its year ends in days on the day this
 * was written), one imported from another NAS that has expired, and a newer one for the NAS's address,
 * valid for ten years. Documentation names and addresses only.
 */
const SEED_CERTIFICATES: [
  Omit<SslCertificate, "_used">,
  ...Omit<SslCertificate, "_used">[],
] = [
  { ...CAPTURED },
  {
    uuid: "00000000-0000-4000-8000-000000000004",
    certificate: PEM_CERTIFICATE,
    comment: "Imported from the old NAS",
    name: "/O=Example/CN=files.example.org",
    validfrom: 1709251200,
    validto: 1740787200,
  },
  {
    uuid: "00000000-0000-4000-8000-000000000005",
    certificate: PEM_CERTIFICATE,
    comment: "/C=DE/CN=192.0.2.10",
    name: "/C=DE/CN=192.0.2.10",
    validfrom: 1796083200,
    validto: 2111529600,
  },
];

const SEED_SSH_KEYS: [SshCertificate, ...SshCertificate[]] =
  CONTRACT_EXAMPLES.certificateMgmtGetSshList.one.value.data.map(
    ({ uuid, publickey, comment }) => ({ uuid, publickey, comment }),
  ) as [SshCertificate, ...SshCertificate[]];

const nextUuid = (state: SystemMockState): string =>
  `00000000-0000-4000-8000-${String(state.nextCertificate++).padStart(12, "0")}`;

/** OMV's refusal of an object a setting refers to (Database::assertIsNotReferenced). */
const referenced = (uuid: string): FixedAnswer => ({
  status: 500,
  message: `The configuration object '${uuid}' is referenced.`,
});

const NO_OBJECT: FixedAnswer = {
  status: 500,
  message: "Failed to execute XPath query.",
};

const pageOf = <T>(rows: readonly T[], params: GetListRequest | undefined) => {
  const start = params?.start ?? 0;
  const limit = params?.limit;
  return limit === null || limit === undefined
    ? rows.slice(start)
    : rows.slice(start, start + limit);
};

const certificateUsed = (state: SystemMockState, uuid: string): boolean =>
  state.webgui.sslcertificateref === uuid || state.usedElsewhere.includes(uuid);

/** CertificateMgmt.getList: the certificates with `_used`, without private keys. */
export function certificatesAnswer(
  state: SystemMockState,
  params: GetListRequest | undefined,
): FixedAnswer {
  const all = state.certificates.map((c) => ({
    ...c,
    _used: certificateUsed(state, c.uuid),
  }));
  return {
    status: 200,
    value: { total: all.length, data: pageOf(all, params) },
  };
}

/**
 * CertificateMgmt.create: a certificate for the subject, valid from now for the days asked, stored
 * with the subject as its description unless one is sent. The reply carries the new private key, as
 * OMV's does.
 */
export function createCertificateAnswer(
  state: SystemMockState,
  params: CertificateMgmtCreateRequest,
  now: number = Date.now(),
): FixedAnswer {
  const subject = (["c", "st", "l", "o", "ou", "cn"] as const)
    .filter((field) => params[field] !== "")
    .map((field) => `/${field.toUpperCase()}=${params[field]}`)
    .join("");
  const from = Math.floor(now / 1000);
  const stored = {
    uuid: nextUuid(state),
    certificate: PEM_CERTIFICATE,
    comment:
      params.comment !== undefined && params.comment !== ""
        ? params.comment
        : subject,
    name: subject,
    validfrom: from,
    validto: from + params.days * 86_400,
  };
  state.certificates = [...state.certificates, stored];
  return {
    status: 200,
    value: {
      uuid: stored.uuid,
      certificate: stored.certificate,
      privatekey: PRIVATE_KEY,
      comment: stored.comment,
    },
  };
}

/** Whether a set of this certificate marks nginx too: it changes one the web interface uses. */
export const certificateSetMarksWeb = (
  state: SystemMockState,
  params: CertificateMgmtSetRequest,
): boolean => state.webgui.sslcertificateref === params.uuid;

/**
 * CertificateMgmt.set: an import (the placeholder UUID) needs a certificate and its key; a stored one
 * keeps its key when none is sent. The mock reads nothing from the PEM text: an import is listed as
 * import.example.org, valid for a year from now.
 */
export function setCertificateAnswer(
  state: SystemMockState,
  params: CertificateMgmtSetRequest,
  now: number = Date.now(),
): FixedAnswer {
  // The scenario check sends no params at all; OMV refuses a missing certificate the same way.
  if (!(params.certificate ?? "").includes("-----BEGIN CERTIFICATE-----")) {
    return {
      status: 500,
      message:
        "Invalid certificate: error:0480006C:PEM routines::no start line",
    };
  }
  if (params.uuid === NEW_UUID) {
    if (params.privatekey === undefined || params.privatekey === "") {
      return { status: 500, message: "Private key does not exist." };
    }
    const from = Math.floor(now / 1000);
    const stored = {
      uuid: nextUuid(state),
      certificate: params.certificate,
      comment: params.comment,
      name: "/O=Example/CN=import.example.org",
      validfrom: from,
      validto: from + 365 * 86_400,
    };
    state.certificates = [...state.certificates, stored];
    return {
      status: 200,
      value: {
        uuid: stored.uuid,
        certificate: stored.certificate,
        privatekey: PRIVATE_KEY,
        comment: stored.comment,
      },
    };
  }
  const found = state.certificates.find((c) => c.uuid === params.uuid);
  if (found === undefined) {
    return NO_OBJECT;
  }
  const changed = {
    ...found,
    certificate: params.certificate,
    comment: params.comment,
  };
  state.certificates = state.certificates.map((c) =>
    c.uuid === changed.uuid ? changed : c,
  );
  return {
    status: 200,
    value: {
      uuid: changed.uuid,
      certificate: changed.certificate,
      privatekey: PRIVATE_KEY,
      comment: changed.comment,
    },
  };
}

/** CertificateMgmt.delete: refused while a setting refers to it, as OMV refuses. */
export function deleteCertificateAnswer(
  state: SystemMockState,
  params: ObjectUuidRequest,
): FixedAnswer {
  const found = state.certificates.find((c) => c.uuid === params.uuid);
  if (found === undefined) {
    return NO_OBJECT;
  }
  if (certificateUsed(state, found.uuid)) {
    return referenced(found.uuid);
  }
  state.certificates = state.certificates.filter((c) => c.uuid !== found.uuid);
  return {
    status: 200,
    value: {
      uuid: found.uuid,
      certificate: found.certificate,
      privatekey: PRIVATE_KEY,
      comment: found.comment,
    },
  };
}

/** CertificateMgmt.getSshList: the keys with `_used`, without private halves. */
export function sshKeysAnswer(
  state: SystemMockState,
  params: GetListRequest | undefined,
): FixedAnswer {
  const all = state.sshKeys.map((k) => ({
    ...k,
    _used: state.usedElsewhere.includes(k.uuid),
  }));
  return {
    status: 200,
    value: { total: all.length, data: pageOf(all, params) },
  };
}

/** CertificateMgmt.getSsh: one key without its private half. */
export function sshKeyAnswer(
  state: SystemMockState,
  params: ObjectUuidRequest,
): FixedAnswer {
  const found = state.sshKeys.find((k) => k.uuid === params.uuid);
  return found === undefined ? NO_OBJECT : { status: 200, value: { ...found } };
}

const NEW_PUBLIC = {
  ed25519:
    "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIEXAMPLEEXAMPLEEXAMPLEEXAMPLEEXAMPLEEXAMPLE",
  rsa: "ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAABgQEXAMPLEEXAMPLEEXAMPLEEXAMPLEEXAMPLEEXAMPLE",
  "rsa-3072":
    "ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAABgQEXAMPLEEXAMPLEEXAMPLEEXAMPLEEXAMPLEEXAMPLE",
  "rsa-4096":
    "ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAACAQEXAMPLEEXAMPLEEXAMPLEEXAMPLEEXAMPLEEXAMPLE",
  "ecdsa-384":
    "ecdsa-sha2-nistp384 AAAAE2VjZHNhLXNoYTItbmlzdHAzODQAAAAIEXAMPLEEXAMPLEEXAMPLEEXAMPLE",
  "ecdsa-521":
    "ecdsa-sha2-nistp521 AAAAE2VjZHNhLXNoYTItbmlzdHA1MjEAAAAIEXAMPLEEXAMPLEEXAMPLEEXAMPLE",
} as const satisfies Record<CertificateMgmtCreateSshRequest["type"], string>;

/** CertificateMgmt.createSsh: a new pair, its comment written at the end of the public key. */
export function createSshKeyAnswer(
  state: SystemMockState,
  params: CertificateMgmtCreateSshRequest,
): FixedAnswer {
  const comment = params.comment ?? "";
  const key: SshCertificate = {
    uuid: nextUuid(state),
    publickey: `${NEW_PUBLIC[params.type]} ${comment}`.trim(),
    comment,
  };
  state.sshKeys = [...state.sshKeys, key];
  return { status: 200, value: { ...key, privatekey: SSH_PRIVATE_KEY } };
}

/** CertificateMgmt.setSsh: an import needs the private half; a stored key keeps its own. */
export function setSshKeyAnswer(
  state: SystemMockState,
  params: CertificateMgmtSetSshRequest,
): FixedAnswer {
  if (params.uuid === NEW_UUID) {
    if (params.privatekey === undefined || params.privatekey === "") {
      return { status: 500, message: "Private key does not exist." };
    }
    const key: SshCertificate = {
      uuid: nextUuid(state),
      publickey: params.publickey,
      comment: params.comment,
    };
    state.sshKeys = [...state.sshKeys, key];
    return { status: 200, value: { ...key, privatekey: SSH_PRIVATE_KEY } };
  }
  const found = state.sshKeys.find((k) => k.uuid === params.uuid);
  if (found === undefined) {
    return NO_OBJECT;
  }
  const changed: SshCertificate = {
    uuid: found.uuid,
    publickey: params.publickey,
    comment: params.comment,
  };
  state.sshKeys = state.sshKeys.map((k) =>
    k.uuid === changed.uuid ? changed : k,
  );
  return { status: 200, value: { ...changed, privatekey: SSH_PRIVATE_KEY } };
}

/** CertificateMgmt.deleteSsh: refused while a copy job uses it, as OMV refuses. */
export function deleteSshKeyAnswer(
  state: SystemMockState,
  params: ObjectUuidRequest,
): FixedAnswer {
  const found = state.sshKeys.find((k) => k.uuid === params.uuid);
  if (found === undefined) {
    return NO_OBJECT;
  }
  if (state.usedElsewhere.includes(found.uuid)) {
    return referenced(found.uuid);
  }
  state.sshKeys = state.sshKeys.filter((k) => k.uuid !== found.uuid);
  return { status: 200, value: { ...found, privatekey: SSH_PRIVATE_KEY } };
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

// ---- Plugins (docs/design/redesign-system.md 9) ---------------------------------------------------

export interface PluginsMockState {
  /** The plugin index, with whether each is installed; null before the package lists were refreshed. */
  plugins: PluginPackage[] | null;
  /** The plugin the started install, and the started removal, are about (one handle each). */
  installing: string | null;
  removing: string | null;
}

/**
 * The plugins the mock has installed besides the example's: those whose pages the plugin index
 * opens in this interface (pluginScenarios.ts), so Add-ons and Plugins agree.
 */
const MOCK_PLUGINS_INSTALLED: ReadonlySet<string> = new Set([
  "openmediavault-clamav",
  "openmediavault-ftp",
  "openmediavault-podman",
  "openmediavault-usbbackup",
]);

/**
 * The Plugins answers' first state: the fuller example index, with openmediavault-md installed as the
 * menu's RAID probe answers (`raidPlugin`), and the four plugins of the mock's plugin index
 * installed. `notChecked`: the NAS never refreshed its package lists.
 */
export function newPluginsMockState(
  options: { notChecked?: boolean; raidPlugin?: boolean } = {},
): PluginsMockState {
  const raidPlugin = options.raidPlugin ?? true;
  return {
    plugins:
      options.notChecked === true
        ? null
        : CONTRACT_EXAMPLES.pluginGetList.catalogue.value.data.map(
            (p): PluginPackage => ({
              ...p,
              pluginarchitecture: [...p.pluginarchitecture],
              installed:
                p.name === "openmediavault-md"
                  ? raidPlugin
                  : p.installed || MOCK_PLUGINS_INSTALLED.has(p.name),
            }),
          ),
    installing: null,
    removing: null,
  };
}

/** After a check for updates (`checked`), the plugin index exists: the example one, if there was none. */
export function refreshPluginIndex(
  state: PluginsMockState,
  checked: boolean,
): void {
  if (checked && state.plugins === null) {
    state.plugins = newPluginsMockState().plugins;
  }
}

/** Whether the mock's index lists the plugin as installed. */
export const pluginInstalled = (
  state: PluginsMockState,
  name: string,
): boolean =>
  state.plugins?.some((p) => p.name === name && p.installed) === true;

/** Plugin.getList: the whole index by name, or OMV's refusal before the first refresh. */
export function pluginListAnswer(state: PluginsMockState): FixedAnswer {
  if (state.plugins === null) {
    const { message, code } = CONTRACT_EXAMPLES.pluginGetList.notChecked.value;
    return { status: 500, message, code };
  }
  const data = state.plugins
    .map((p) => ({ ...p }))
    .sort((a, b) => a.name.localeCompare(b.name, "en"));
  return { status: 200, value: { total: data.length, data } };
}

/** Plugin.install and Plugin.remove: the task's handle; the last poll changes the index. */
export function pluginTaskStart(
  state: PluginsMockState,
  action: "install" | "remove",
  params: Partial<PluginPackagesRequest> | null,
): FixedAnswer {
  const name = params?.packages?.[0] ?? null;
  if (action === "install") {
    state.installing = name;
    return {
      status: 200,
      value: CONTRACT_EXAMPLES.pluginInstall.started.value,
    };
  }
  state.removing = name;
  return { status: 200, value: CONTRACT_EXAMPLES.pluginRemove.started.value };
}

/** The handles of the two Plugin tasks (the contract's examples), and the last poll each ends with. */
const PLUGIN_TASKS = {
  [CONTRACT_EXAMPLES.pluginInstall.started.value]: "pluginInstallFinished",
  [CONTRACT_EXAMPLES.pluginRemove.started.value]: "pluginRemoveFinished",
} as const;

/** The plugin the examples' output is about; the mock puts the asked plugin's name in its place. */
const EXAMPLE_PLUGIN = "openmediavault-nut";

/** How many lines of a Plugin task's output each poll gives, so its output is seen to arrive. */
const PLUGIN_LINES_A_POLL = 4;

/**
 * Exec.getOutput for the Plugin tasks; undefined for any other handle. The output arrives a few lines
 * a poll from the asked position, then the last poll ends the task: the plugin is then installed, or
 * removed, in the index the list reads.
 */
export function pluginTaskOutput(
  state: PluginsMockState,
  params: unknown,
): FixedAnswer | undefined {
  const { filename, pos } = (params ?? {}) as {
    filename?: unknown;
    pos?: unknown;
  };
  if (typeof filename !== "string" || !(filename in PLUGIN_TASKS)) {
    return undefined;
  }
  const install = filename === CONTRACT_EXAMPLES.pluginInstall.started.value;
  const name = (install ? state.installing : state.removing) ?? EXAMPLE_PLUGIN;
  const last = CONTRACT_EXAMPLES.execGetOutput[
    PLUGIN_TASKS[filename as keyof typeof PLUGIN_TASKS]
  ].value as { output: string };
  const output = last.output.split(EXAMPLE_PLUGIN).join(name);
  const from = typeof pos === "number" && pos > 0 ? pos : 0;
  let end = from;
  for (let i = 0; i < PLUGIN_LINES_A_POLL && end < output.length; i++) {
    const next = output.indexOf("\n", end);
    end = next === -1 ? output.length : next + 1;
  }
  const running = end < output.length;
  if (!running) {
    for (const p of state.plugins ?? []) {
      if (p.name === name) {
        p.installed = install;
      }
    }
    if (install) {
      state.installing = null;
    } else {
      state.removing = null;
    }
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

// ---- Scheduled tasks (docs/design/redesign-system.md 13) --------------------------------------------

/** Cron.getList: the user-defined tasks, paged as OMV pages them. */
export function cronListAnswer(
  state: SystemMockState,
  params: CronGetListRequest | undefined,
): FixedAnswer {
  const start = params?.start ?? 0;
  const limit = params?.limit;
  const all = state.cronJobs;
  const data =
    limit === null || limit === undefined
      ? all.slice(start)
      : all.slice(start, start + limit);
  return {
    status: 200,
    value: { total: all.length, data: data.map((job) => ({ ...job })) },
  };
}

const asLists = (job: CronJobStored) => ({
  ...job,
  minute: listOf(job.minute),
  hour: listOf(job.hour),
  dayofmonth: listOf(job.dayofmonth),
  month: listOf(job.month),
  dayofweek: listOf(job.dayofweek),
});

/** Cron.get: one job with its schedule fields as lists; a power job too, as on OMV. */
export function cronJobAnswer(
  state: SystemMockState,
  params: ObjectUuidRequest,
): FixedAnswer {
  const job =
    state.cronJobs.find((j) => j.uuid === params.uuid) ??
    state.powerJobs.find((j) => j.uuid === params.uuid);
  if (job === undefined) {
    return NO_JOB;
  }
  return {
    status: 200,
    value: asLists({
      ...job,
      username: job.username ?? "root",
      command: job.command ?? "",
      sendemail: job.sendemail ?? false,
    }),
  };
}

/** Cron.set: creates a task for the placeholder UUID, else replaces the stored one. */
export function setCronAnswer(
  state: SystemMockState,
  params: CronSetRequest,
): FixedAnswer {
  const creating = params.uuid === NEW_UUID;
  if (!creating && !state.cronJobs.some((j) => j.uuid === params.uuid)) {
    return NO_JOB;
  }
  const uuid = creating
    ? `00000000-0000-4000-8000-${String(state.nextCron++).padStart(12, "0")}`
    : params.uuid;
  const job: CronJobStored = {
    uuid,
    enable: params.enable,
    execution: params.execution,
    sendemail: params.sendemail,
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
    username: params.username,
    command: params.command,
  };
  state.cronJobs = creating
    ? [...state.cronJobs, job]
    : state.cronJobs.map((j) => (j.uuid === uuid ? job : j));
  return { status: 200, value: { ...job } };
}

/** Cron.delete: removes the task and returns it. */
export function deleteCronAnswer(
  state: SystemMockState,
  params: ObjectUuidRequest,
): FixedAnswer {
  const job = state.cronJobs.find((j) => j.uuid === params.uuid);
  if (job === undefined) {
    return NO_JOB;
  }
  state.cronJobs = state.cronJobs.filter((j) => j.uuid !== params.uuid);
  return { status: 200, value: { ...job } };
}

/** The task whose command fails in the mock: the one at every restart (its fan controller is missing). */
const FAILING_TASK = "00000000-0000-4000-8000-000000000054";
const CRON_RUN = CONTRACT_EXAMPLES.cronExecute.started.value;
const CRON_FAIL = CONTRACT_EXAMPLES.cronExecute.startedFailing.value;

/**
 * Cron.execute: OMV refuses while cron is pending (`pending`); else the task's handle. The task at
 * every restart fails, any other finishes with the example's output.
 */
export function cronExecuteAnswer(
  state: SystemMockState,
  params: ObjectUuidRequest,
  pending: boolean,
): FixedAnswer {
  if (pending) {
    const { message, code } = CONTRACT_EXAMPLES.cronExecute.pending.value;
    return { status: 500, message, code };
  }
  if (!state.cronJobs.some((j) => j.uuid === params.uuid)) {
    return NO_JOB;
  }
  const handle = params.uuid === FAILING_TASK ? CRON_FAIL : CRON_RUN;
  state.cronRuns[handle] = params.uuid;
  return { status: 200, value: handle };
}

/** How many lines of a run's output each poll gives, so its output is seen to arrive. */
const CRON_LINES_A_POLL = 2;

/**
 * Exec.getOutput for the Cron runs; undefined for any other handle. The output arrives a few lines a
 * poll; a failing run gives its first line, then ends with OMV's failure, the exit code and the output.
 */
export function cronTaskOutput(params: unknown): FixedAnswer | undefined {
  const { filename, pos } = (params ?? {}) as {
    filename?: unknown;
    pos?: unknown;
  };
  if (filename !== CRON_RUN && filename !== CRON_FAIL) {
    return undefined;
  }
  const from = typeof pos === "number" && pos > 0 ? pos : 0;
  if (filename === CRON_FAIL) {
    const failure = CONTRACT_EXAMPLES.execGetOutput.cronRunFailed.value;
    const first = "Reading the fan settings\n";
    if (from < first.length) {
      return {
        status: 200,
        value: {
          filename,
          pos: first.length,
          output: first,
          pendingOutput: false,
          running: true,
        },
      };
    }
    return { status: 500, message: failure.message, code: failure.code };
  }
  const output = (
    CONTRACT_EXAMPLES.execGetOutput.cronRunFinished.value as { output: string }
  ).output;
  let end = from;
  for (let i = 0; i < CRON_LINES_A_POLL && end < output.length; i++) {
    const next = output.indexOf("\n", end);
    end = next === -1 ? output.length : next + 1;
  }
  return {
    status: 200,
    value: {
      filename,
      pos: end,
      output: output.slice(from, end),
      pendingOutput: false,
      running: end < output.length,
    },
  };
}
