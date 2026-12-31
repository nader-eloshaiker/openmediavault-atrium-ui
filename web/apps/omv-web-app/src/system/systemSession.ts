// SPDX-License-Identifier: GPL-3.0-or-later
// What the System pages keep in memory for the session (docs/design/redesign-system.md 1): what this
// session saved since the last apply, for the pending mark beside each page's status while the module
// that save marked is pending. In memory only (UI-13); emptied when the session ends (app.ts).
import { savedMarks } from "../pending/savedMarks.ts";
import { createMemoryStore } from "../shell/memoryStore.ts";

/** The modules a time save marks pending that say the change is not in use yet (read from source). */
export const TIME_MODULES = ["timezone", "chrony"] as const;

/** The modules a monitoring save marks pending (read from source). */
export const PERFSTATS_MODULES = ["collectd", "rrdcached"] as const;

/**
 * The modules a power save marks pending (read from source): the settings mark cpupower,
 * systemd-logind and cron, a scheduled job cron.
 */
export const POWER_MODULES = ["cpupower", "systemd-logind", "cron"] as const;
/** The modules a web interface save marks pending ("webserver" is nginx's alias; read from source). */
export const WEB_MODULES = ["nginx", "monit"] as const;
/** The module every certificate and SSH key write marks pending (read from source). */
export const CERTIFICATE_MODULES = ["certificates"] as const;
/**
 * The modules a save of the automatic updates marks pending (read from source: both listen to
 * conf.system.apt.updates). The package sources mark apt too, but OMV applies it in the same call.
 */
export const UPDATES_MODULES = ["apt", "apticron"] as const;
/**
 * The modules a notifications save marks pending (read from source): the mail settings mark postfix,
 * monit and smartmontools; the events apt, apticron, monit, smartmontools and syslog.
 */
export const MAIL_MODULES = ["postfix", "monit", "smartmontools"] as const;
export const EVENT_MODULES = [
  "apt",
  "apticron",
  "monit",
  "smartmontools",
  "syslog",
] as const;

/** The module a remote logging save marks pending (read from source: engined/module/syslog.inc). */
export const SYSLOG_MODULES = ["rsyslog"] as const;

/** The module a scheduled task's save or deletion marks pending (read from source). */
export const CRON_MODULES = ["cron"] as const;

export interface SystemSessionState {
  /** This session saved the time settings, and no apply or undo has run since. */
  timeSaved: boolean;
  /** This session turned performance statistics on or off, and no apply or undo has run since. */
  perfstatsSaved: boolean;
  /** This session saved power settings or scheduled jobs, and no apply or undo has run since. */
  powerSaved: boolean;
  /**
   * This session asked the NAS to restart and is waiting for it: the sign-in that follows says the
   * NAS restarted (app.ts). Emptied with the session, like the rest.
   */
  restarting: boolean;
  /** This session saved the web interface settings, and no apply or undo has run since. */
  webSaved: boolean;
  /** This session saved the automatic update settings, and no apply or undo has run since. */
  updatesSaved: boolean;
  /**
   * The task registry's ids of this session's last check for updates and last install of them, so
   * the Updates page shows how they stand when it is opened again. Never the handle (UI-5).
   */
  updatesCheck: number | null;
  updatesInstall: number | null;
  /** When this session's last check for updates ended well (ms since the epoch). */
  checkedAt: number | null;
  /** The change logs read this session, by "<package> <version>": the same one opens again. */
  updatesChangelogs: Readonly<Record<string, number>>;
  /** This session wrote a certificate or an SSH key, and no apply or undo has run since. */
  certificatesSaved: boolean;
  /**
   * The certificates and SSH keys this session made or imported since the last apply, by the UUID
   * OMV returned, for their "Not applied yet" mark. Never a key or a certificate itself.
   */
  certificatesAdded: readonly string[];
  /** This session saved the mail settings or the events, and no apply or undo has run since. */
  notificationSaved: boolean;
  /** This session saved or deleted a scheduled task, and no apply or undo has run since. */
  cronSaved: boolean;
  /** This session saved the remote logging settings, and no apply or undo has run since. */
  syslogSaved: boolean;
  /**
   * The task registry's id of this session's last run of each scheduled task, by the task's UUID, so
   * its page shows the run when it is opened again. Never the handle (UI-5).
   */
  cronRuns: Readonly<Record<string, number>>;
  /**
   * How many updates the top bar's upkeep chip has shown arriving this session, so its parcel drops
   * in once when updates appear or their count rises, and not again on every page.
   */
  upkeepSeen: number;
}

export const systemSession = createMemoryStore<SystemSessionState>({
  timeSaved: false,
  perfstatsSaved: false,
  powerSaved: false,
  restarting: false,
  webSaved: false,
  updatesSaved: false,
  updatesCheck: null,
  updatesInstall: null,
  checkedAt: null,
  updatesChangelogs: {},
  certificatesSaved: false,
  certificatesAdded: [],
  notificationSaved: false,
  cronSaved: false,
  syslogSaved: false,
  cronRuns: {},
  upkeepSeen: 0,
});

const timeMarks = savedMarks.track(TIME_MODULES, () =>
  systemSession.set((s) => (s.timeSaved ? { timeSaved: false } : {})),
);

/** The time settings were saved. */
export const recordTimeSaved = (): void => {
  timeMarks.saved();
  systemSession.set((s) => (s.timeSaved ? {} : { timeSaved: true }));
};

/** The pending mark beside the Date and time status. */
export const timePending = (
  state: SystemSessionState,
  pending: readonly string[],
): boolean => state.timeSaved && TIME_MODULES.some((m) => pending.includes(m));

const perfstatsMarks = savedMarks.track(PERFSTATS_MODULES, () =>
  systemSession.set((s) => (s.perfstatsSaved ? { perfstatsSaved: false } : {})),
);

/** Performance statistics were turned on or off. */
export const recordPerfStatsSaved = (): void => {
  perfstatsMarks.saved();
  systemSession.set((s) => (s.perfstatsSaved ? {} : { perfstatsSaved: true }));
};

/** The pending mark beside the Monitoring status. */
export const perfStatsPending = (
  state: SystemSessionState,
  pending: readonly string[],
): boolean =>
  state.perfstatsSaved && PERFSTATS_MODULES.some((m) => pending.includes(m));

const powerMarks = savedMarks.track(POWER_MODULES, () =>
  systemSession.set((s) => (s.powerSaved ? { powerSaved: false } : {})),
);

/** Power settings or scheduled jobs were saved. */
export const recordPowerSaved = (): void => {
  powerMarks.saved();
  systemSession.set((s) => (s.powerSaved ? {} : { powerSaved: true }));
};

/** The pending mark beside the Power status. */
export const powerPending = (
  state: SystemSessionState,
  pending: readonly string[],
): boolean =>
  state.powerSaved && POWER_MODULES.some((m) => pending.includes(m));

/** The NAS was asked to restart: the next sign-in says it restarted. */
export const recordRestarting = (): void => {
  systemSession.set({ restarting: true });
};
const webMarks = savedMarks.track(WEB_MODULES, () =>
  systemSession.set((s) => (s.webSaved ? { webSaved: false } : {})),
);

/** The web interface settings were saved. */
export const recordWebSaved = (): void => {
  webMarks.saved();
  systemSession.set((s) => (s.webSaved ? {} : { webSaved: true }));
};

/** The pending mark beside the Web interface status. Monit alone says nothing about this page. */
export const webPending = (
  state: SystemSessionState,
  pending: readonly string[],
): boolean => state.webSaved && pending.includes("nginx");

const updatesMarks = savedMarks.track(UPDATES_MODULES, () =>
  systemSession.set((s) => (s.updatesSaved ? { updatesSaved: false } : {})),
);

/** The automatic update settings were saved. */
export const recordUpdatesSaved = (): void => {
  updatesMarks.saved();
  systemSession.set((s) => (s.updatesSaved ? {} : { updatesSaved: true }));
};

/** The pending mark beside the Updates status. */
export const updatesPending = (
  state: SystemSessionState,
  pending: readonly string[],
): boolean =>
  state.updatesSaved && UPDATES_MODULES.some((m) => pending.includes(m));

const certificateMarks = savedMarks.track(CERTIFICATE_MODULES, () =>
  systemSession.set((s) =>
    s.certificatesSaved || s.certificatesAdded.length > 0
      ? { certificatesSaved: false, certificatesAdded: [] }
      : {},
  ),
);

/** A certificate or SSH key was written; `added` is the UUID of one made or imported. */
export const recordCertificateSaved = (added?: string): void => {
  certificateMarks.saved();
  systemSession.set((s) => ({
    certificatesSaved: true,
    certificatesAdded:
      added === undefined || s.certificatesAdded.includes(added)
        ? s.certificatesAdded
        : [...s.certificatesAdded, added],
  }));
};

/** The pending mark beside the Certificates status. */
export const certificatesPending = (
  state: SystemSessionState,
  pending: readonly string[],
): boolean =>
  state.certificatesSaved &&
  CERTIFICATE_MODULES.some((m) => pending.includes(m));

/** Whether a certificate or SSH key made or imported here waits for Apply ("Not applied yet"). */
export const addedNotApplied = (
  state: SystemSessionState,
  pending: readonly string[],
  uuid: string,
): boolean =>
  state.certificatesAdded.includes(uuid) &&
  CERTIFICATE_MODULES.some((m) => pending.includes(m));
const NOTIFICATION_MODULES = [
  ...new Set<string>([...MAIL_MODULES, ...EVENT_MODULES]),
];

const notificationMarks = savedMarks.track(NOTIFICATION_MODULES, () =>
  systemSession.set((s) =>
    s.notificationSaved ? { notificationSaved: false } : {},
  ),
);

/** The mail settings or the events were saved. */
export const recordNotificationSaved = (): void => {
  notificationMarks.saved();
  systemSession.set((s) =>
    s.notificationSaved ? {} : { notificationSaved: true },
  );
};

/** The pending mark beside the Notifications status. */
export const notificationPending = (
  state: SystemSessionState,
  pending: readonly string[],
): boolean =>
  state.notificationSaved &&
  NOTIFICATION_MODULES.some((m) => pending.includes(m));

const cronMarks = savedMarks.track(CRON_MODULES, () =>
  systemSession.set((s) => (s.cronSaved ? { cronSaved: false } : {})),
);

/** A scheduled task was saved or deleted. */
export const recordCronSaved = (): void => {
  cronMarks.saved();
  systemSession.set((s) => (s.cronSaved ? {} : { cronSaved: true }));
};

/** The pending mark beside the Scheduled tasks status. */
export const cronPending = (
  state: SystemSessionState,
  pending: readonly string[],
): boolean => state.cronSaved && CRON_MODULES.some((m) => pending.includes(m));

/** A scheduled task was run now: its page shows the run while the registry keeps it. */
export const recordCronRun = (uuid: string, taskId: number): void => {
  systemSession.set((s) => ({ cronRuns: { ...s.cronRuns, [uuid]: taskId } }));
};

/** The run's result was put away. */
export const forgetCronRun = (uuid: string): void => {
  systemSession.set((s) => {
    const { [uuid]: _gone, ...rest } = s.cronRuns;
    return { cronRuns: rest };
  });
};

const syslogMarks = savedMarks.track(SYSLOG_MODULES, () =>
  systemSession.set((s) => (s.syslogSaved ? { syslogSaved: false } : {})),
);

/** The remote logging settings were saved. */
export const recordSyslogSaved = (): void => {
  syslogMarks.saved();
  systemSession.set((s) => (s.syslogSaved ? {} : { syslogSaved: true }));
};

/** The pending mark beside the remote logging status. */
export const syslogPending = (
  state: SystemSessionState,
  pending: readonly string[],
): boolean =>
  state.syslogSaved && SYSLOG_MODULES.some((m) => pending.includes(m));
