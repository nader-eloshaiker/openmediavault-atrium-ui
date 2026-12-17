// SPDX-License-Identifier: GPL-3.0-or-later
// System > Power (docs/design/redesign-system.md 5), the rules without React: the settings as a draft
// and the one write made from the settings read just before (read-change-write), the scheduled jobs
// as drafts counted with the settings in one save bar, the week strip's marks, what standby really
// does, and the wait after a restart. Pure, so each rule is tested by itself.
//
// Read from source (OMV 8.6.1): PowerMgmt.set stores every field it is sent, so the standby mode is
// always sent with the other two. A power job with an execution other than "exactly" runs at cron's
// own time for it (`@daily` is 00:00, `@weekly` Sunday 00:00), whatever its five fields say
// (srv/salt/omv/deploy/cron/files/powermanagement.j2). A scheduled job is changed or deleted only by
// a UUID PowerMgmt.getScheduleList returned: OMV's job methods take any cron job's UUID.
import type {
  PowerMgmtSetRequest,
  PowerMgmtSetRequestPowerbtn,
  PowerMgmtSetRequestStandbymode,
  PowerMgmtSetScheduledJobRequest,
  PowerMgmtSetScheduledJobRequestExecution,
  PowerMgmtSetScheduledJobRequestType,
  PowerMgmtSettings,
  PowerScheduledJob,
  PowerScheduledJobStored,
} from "@atrium-ui/react-api-omv/generated";
import {
  defaultScheduleValue,
  type ScheduleFieldValue,
  type ScheduleFrequency,
} from "@atrium-ui/react-ui-components";
import {
  jobParts,
  sameSchedule,
  scheduleFields,
  storedScheduleFields,
  toScheduleValue,
  type JobPart,
  type JobScheduleFields,
  type StoredJobSchedule,
} from "../services/jobSchedule.ts";

// ---- The settings ---------------------------------------------------------------------------------

export const POWER_BUTTONS = [
  "nothing",
  "shutdown",
  "standby",
] as const satisfies readonly PowerMgmtSetRequestPowerbtn[];
export type PowerButton = (typeof POWER_BUTTONS)[number];

export const STANDBY_MODES = [
  "poweroff",
  "suspend",
  "hibernate",
  "suspendhybrid",
] as const satisfies readonly PowerMgmtSetRequestStandbymode[];
export type StandbyMode = (typeof STANDBY_MODES)[number];

export const isPowerButton = (value: string): value is PowerButton =>
  (POWER_BUTTONS as readonly string[]).includes(value);

export const isStandbyMode = (value: string): value is StandbyMode =>
  (STANDBY_MODES as readonly string[]).includes(value);

/** A governor's name as the contract takes it: one word, "" for not managed. */
const GOVERNOR = /^[A-Za-z0-9_-]{0,64}$/u;

/** The governor the design marks "Recommended" (5). */
export const RECOMMENDED_GOVERNOR = "schedutil";

export interface PowerDraft {
  powerbtn: string;
  standbymode: string;
  cpufreqgovernor: string;
}

export type PowerField = keyof PowerDraft;

const POWER_FIELDS: readonly PowerField[] = [
  "powerbtn",
  "standbymode",
  "cpufreqgovernor",
];

export const toPowerDraft = (stored: PowerMgmtSettings): PowerDraft => ({
  powerbtn: stored.powerbtn,
  standbymode: stored.standbymode,
  cpufreqgovernor: stored.cpufreqgovernor,
});

/** The settings changed on the page, in the page's order. */
export const powerChanges = (
  stored: PowerMgmtSettings,
  draft: PowerDraft,
): PowerField[] => POWER_FIELDS.filter((f) => stored[f] !== draft[f]);

/**
 * PowerMgmt.set's parameters: the settings read just before (`now`), with only the fields changed on
 * the page replaced. The standby mode is always sent. Null when a value the NAS holds and the page
 * did not change cannot be sent (one the contract does not know).
 */
export function powerRequest(
  now: PowerMgmtSettings,
  stored: PowerMgmtSettings,
  draft: PowerDraft,
): PowerMgmtSetRequest | null {
  const changed = powerChanges(stored, draft);
  const pick = (field: PowerField) =>
    changed.includes(field) ? draft[field] : now[field];
  const powerbtn = pick("powerbtn");
  const standbymode = pick("standbymode");
  const cpufreqgovernor = pick("cpufreqgovernor");
  if (
    !isPowerButton(powerbtn) ||
    !isStandbyMode(standbymode) ||
    !GOVERNOR.test(cpufreqgovernor)
  ) {
    return null;
  }
  return { cpufreqgovernor, powerbtn, standbymode };
}

/**
 * What standby does on this NAS: the stored mode, or shutting down when the NAS cannot do it (OMV
 * falls back to shutting down, read from source). Until the modes are read, the stored mode.
 */
export function standbyDoes(
  mode: string,
  offered: readonly string[] | undefined,
): StandbyMode {
  if (!isStandbyMode(mode)) {
    return "poweroff";
  }
  return offered === undefined || offered.includes(mode) ? mode : "poweroff";
}

/** The modes "Standby means" offers: the ones the NAS can do, and the stored one if it is not one. */
export function standbyChoices(
  stored: string,
  offered: readonly string[] | undefined,
): StandbyMode[] {
  const can = STANDBY_MODES.filter(
    (m) => offered === undefined || offered.includes(m),
  );
  return isStandbyMode(stored) && !can.includes(stored)
    ? [...can, stored]
    : can.length > 0
      ? can
      : ["poweroff"];
}

/** The governors "CPU speed" offers after "Not managed": the listed ones, and the stored one. */
export function governorChoices(
  stored: string,
  listed: readonly string[] | undefined,
): string[] {
  const all = [...(listed ?? [])];
  if (stored !== "" && !all.includes(stored)) {
    all.push(stored);
  }
  return all;
}

// ---- The scheduled jobs ---------------------------------------------------------------------------

export const POWER_JOB_TYPES = [
  "reboot",
  "shutdown",
  "standby",
] as const satisfies readonly PowerMgmtSetScheduledJobRequestType[];
export type PowerJobType = (typeof POWER_JOB_TYPES)[number];

export const isPowerJobType = (value: string): value is PowerJobType =>
  (POWER_JOB_TYPES as readonly string[]).includes(value);

/** A listed job's kind. The list holds only the three (ALL_POWER_JOBS); anything else reads as Restart. */
export const jobTypeOf = (job: { type: string }): PowerJobType =>
  isPowerJobType(job.type) ? job.type : "reboot";

const EXECUTIONS = [
  "exactly",
  "hourly",
  "daily",
  "weekly",
  "monthly",
  "yearly",
] as const satisfies readonly PowerMgmtSetScheduledJobRequestExecution[];
type Execution = (typeof EXECUTIONS)[number];

const isExecution = (value: string): value is Execution =>
  (EXECUTIONS as readonly string[]).includes(value);

/** The list's parameters: every power job, in OMV's order. */
export const ALL_POWER_JOBS = {
  start: 0,
  limit: null,
  type: [...POWER_JOB_TYPES],
};

/** The frequencies the job dialog offers (5): every day, every week on a day, every month on a date. */
export const POWER_FREQUENCIES: readonly ScheduleFrequency[] = [
  "daily",
  "weekly",
  "monthly",
  "custom",
];

/** The five fields each of cron's shortcuts runs at (minute, hour, day, month, weekday). */
const SHORTCUT_TIMES: Record<
  Exclude<Execution, "exactly">,
  readonly [string, string, string, string, string]
> = {
  hourly: ["0", "*", "*", "*", "*"],
  daily: ["0", "0", "*", "*", "*"],
  weekly: ["0", "0", "*", "*", "7"],
  monthly: ["0", "0", "1", "*", "*"],
  yearly: ["0", "0", "1", "1", "*"],
};

/** When a stored job really runs, as five fields: its own, or its cron shortcut's. */
export function runsAt(
  job: Pick<
    PowerScheduledJobStored,
    | "execution"
    | "minute"
    | "hour"
    | "dayofmonth"
    | "month"
    | "dayofweek"
    | "everynminute"
    | "everynhour"
    | "everyndayofmonth"
  >,
): StoredJobSchedule {
  const execution = job.execution;
  if (!isExecution(execution) || execution === "exactly") {
    return job;
  }
  const [minute, hour, dayofmonth, month, dayofweek] =
    SHORTCUT_TIMES[execution];
  return { minute, hour, dayofmonth, month, dayofweek };
}

/** A job as the page holds it while it is added or changed. */
export interface PowerJobDraft {
  type: PowerJobType;
  enable: boolean;
  schedule: ScheduleFieldValue;
  comment: string;
}

/** A new job (5): a restart, on, every Sunday at 03:00. */
export const NEW_POWER_JOB: PowerJobDraft = {
  type: "reboot",
  enable: true,
  schedule: {
    ...defaultScheduleValue,
    mode: "schedule",
    frequency: "weekly",
    weekday: "7",
  },
  comment: "",
};

export function toJobDraft(job: PowerScheduledJobStored): PowerJobDraft {
  return {
    type: jobTypeOf(job),
    enable: job.enable,
    schedule: {
      ...toScheduleValue(
        { ...runsAt(job), enable: true },
        { frequencies: POWER_FREQUENCIES },
      ),
      mode: "schedule",
    },
    comment: job.comment,
  };
}

/** The five fields of a draft's schedule; a stored one kept as it was read. */
const draftFields = (
  draft: PowerJobDraft,
  stored?: PowerScheduledJobStored,
): JobScheduleFields =>
  scheduleFields(
    draft.schedule,
    stored === undefined ? undefined : runsAt(stored),
  );

/** A draft's schedule as stored text, for the list, the strip and the words. */
export function draftSchedule(
  draft: PowerJobDraft,
  stored?: PowerScheduledJobStored,
): StoredJobSchedule {
  return draftFields(draft, stored);
}

/** Whether two drafts of a stored job differ in anything the job saves. */
export function draftDiffers(
  stored: PowerScheduledJobStored,
  draft: PowerJobDraft,
): boolean {
  const original = toJobDraft(stored);
  return (
    original.type !== draft.type ||
    original.enable !== draft.enable ||
    original.comment !== draft.comment ||
    !sameSchedule(draftFields(original, stored), draftFields(draft, stored))
  );
}

export type PowerJobProblem = "everyMinute" | "commentTooLong" | "commentLine";

/**
 * What stops a job being saved: a schedule that runs it every minute (a restart or shut down every
 * minute keeps the NAS from staying up), or a note OMV's one-line field does not take.
 */
export function jobProblems(draft: PowerJobDraft): PowerJobProblem[] {
  const problems: PowerJobProblem[] = [];
  const fields = scheduleFields({ ...draft.schedule, stored: false });
  if (
    draft.schedule.frequency === "custom" &&
    !draft.schedule.stored &&
    (fields.everynminute || fields.minute.includes("*"))
  ) {
    problems.push("everyMinute");
  }
  if (draft.comment.length > 255) {
    problems.push("commentTooLong");
  }
  if (/[\r\n]/u.test(draft.comment)) {
    problems.push("commentLine");
  }
  return problems;
}

/** A schedule value as the contract takes it: "*" or an unpadded number ("03" is sent as "3"). */
const unpadded = (values: readonly string[]): string[] =>
  values.map((v) => (/^\d+$/u.test(v.trim()) ? String(Number(v)) : v.trim()));

/** The OMV placeholder UUID that makes setScheduledJob create a job. */
export const NEW_JOB_UUID = "fa4b1c66-ef79-11e5-87a0-0002b3a176b4";

/** setScheduledJob's parameters for a new job: on its schedule ("exactly"). */
export function newJobRequest(
  draft: PowerJobDraft,
): PowerMgmtSetScheduledJobRequest {
  const fields = draftFields(draft);
  return {
    uuid: NEW_JOB_UUID,
    enable: draft.enable,
    type: draft.type,
    execution: "exactly",
    minute: unpadded(fields.minute),
    everynminute: fields.everynminute,
    hour: unpadded(fields.hour),
    everynhour: fields.everynhour,
    dayofmonth: unpadded(fields.dayofmonth),
    everyndayofmonth: fields.everyndayofmonth,
    month: unpadded(fields.month),
    dayofweek: unpadded(fields.dayofweek),
    comment: draft.comment,
  };
}

/**
 * setScheduledJob's parameters for a changed job: the job read just before (`now`), with only what
 * changed on the page replaced. A schedule that did not change keeps its stored execution and fields
 * (a classic `@daily` stays one); a changed one is sent as "exactly" with the new fields. The UUID is
 * the list's (`stored`). Null when a value the NAS holds and the page did not change cannot be sent.
 */
export function changedJobRequest(
  now: PowerScheduledJob,
  stored: PowerScheduledJobStored,
  draft: PowerJobDraft,
): PowerMgmtSetScheduledJobRequest | null {
  const original = toJobDraft(stored);
  const newFields = draftFields(draft, stored);
  const scheduleChanged = !sameSchedule(
    draftFields(original, stored),
    newFields,
  );
  const type = original.type !== draft.type ? draft.type : now.type;
  const execution = scheduleChanged ? "exactly" : now.execution;
  if (!isPowerJobType(type) || !isExecution(execution)) {
    return null;
  }
  const kept = storedScheduleFields(now);
  const fields = scheduleChanged ? newFields : kept;
  return {
    uuid: stored.uuid,
    enable: original.enable !== draft.enable ? draft.enable : now.enable,
    type,
    execution,
    minute: unpadded(fields.minute),
    everynminute: fields.everynminute,
    hour: unpadded(fields.hour),
    everynhour: fields.everynhour,
    dayofmonth: unpadded(fields.dayofmonth),
    everyndayofmonth: fields.everyndayofmonth,
    month: unpadded(fields.month),
    dayofweek: unpadded(fields.dayofweek),
    comment: original.comment !== draft.comment ? draft.comment : now.comment,
  };
}

// ---- The page's draft of the jobs -----------------------------------------------------------------

export interface PowerJobsDraft {
  /** New jobs, by a key of this page (never a server identifier). */
  added: readonly { key: string; job: PowerJobDraft }[];
  /** Stored jobs changed here, by the UUID the list returned. */
  changed: Readonly<Record<string, PowerJobDraft>>;
  /** Stored jobs to delete, by the UUID the list returned. */
  deleted: readonly string[];
}

export const NO_JOB_CHANGES: PowerJobsDraft = {
  added: [],
  changed: {},
  deleted: [],
};

/** A change to a stored job, dropped when the draft is back to what is stored. */
export function withChanged(
  draft: PowerJobsDraft,
  stored: PowerScheduledJobStored,
  job: PowerJobDraft,
): PowerJobsDraft {
  const { [stored.uuid]: _dropped, ...rest } = draft.changed;
  return {
    ...draft,
    changed: draftDiffers(stored, job) ? { ...rest, [stored.uuid]: job } : rest,
  };
}

/** One write of the save, in its fixed order: the settings, then new, changed and deleted jobs. */
export type PowerSaveStep =
  | { id: "settings"; kind: "settings" }
  | { id: string; kind: "add"; key: string; job: PowerJobDraft }
  | {
      id: string;
      kind: "change";
      stored: PowerScheduledJobStored;
      job: PowerJobDraft;
    }
  | { id: string; kind: "delete"; stored: PowerScheduledJobStored };

/**
 * The writes the page's changes need. Only jobs still in the list are changed or deleted, so every
 * UUID sent is one getScheduleList returned.
 */
export function powerSaveSteps(
  settingsChanged: boolean,
  jobs: PowerJobsDraft,
  rows: readonly PowerScheduledJobStored[],
): PowerSaveStep[] {
  const steps: PowerSaveStep[] = [];
  if (settingsChanged) {
    steps.push({ id: "settings", kind: "settings" });
  }
  for (const { key, job } of jobs.added) {
    steps.push({ id: `add-${key}`, kind: "add", key, job });
  }
  for (const stored of rows) {
    const job = jobs.changed[stored.uuid];
    if (job !== undefined && !jobs.deleted.includes(stored.uuid)) {
      steps.push({ id: `change-${stored.uuid}`, kind: "change", stored, job });
    }
  }
  for (const stored of rows) {
    if (jobs.deleted.includes(stored.uuid)) {
      steps.push({ id: `delete-${stored.uuid}`, kind: "delete", stored });
    }
  }
  return steps;
}

/** The job changes the save bar counts. */
export const jobChangeCount = (
  jobs: PowerJobsDraft,
  rows: readonly PowerScheduledJobStored[],
): number => powerSaveSteps(false, jobs, rows).length;

/** The draft without a part a write has saved. */
export function withoutStep(
  jobs: PowerJobsDraft,
  step: PowerSaveStep,
): PowerJobsDraft {
  switch (step.kind) {
    case "settings":
      return jobs;
    case "add":
      return { ...jobs, added: jobs.added.filter((a) => a.key !== step.key) };
    case "change": {
      const { [step.stored.uuid]: _saved, ...changed } = jobs.changed;
      return { ...jobs, changed };
    }
    case "delete":
      return {
        ...jobs,
        deleted: jobs.deleted.filter((u) => u !== step.stored.uuid),
      };
  }
}

// ---- The week strip -------------------------------------------------------------------------------

export interface WeekMark {
  /** 1 (Monday) to 7 (Sunday). */
  day: number;
  hour: number;
  minute: number;
  type: PowerJobType;
}

export interface WeekMarks {
  marks: WeekMark[];
  /** Jobs that are on but do not run on set days and times of the week (monthly, hourly, ...). */
  elsewhere: number;
}

const ALL_DAYS = [1, 2, 3, 4, 5, 6, 7];

const valuesOf = (p: JobPart): number[] | null =>
  p.kind === "values" ? p.values : null;

/**
 * The marks of the week strip (5): each job that is on, on its days at its time. A job that runs on
 * set weekdays (or every day) at set hours and minutes is drawn; any other is counted as elsewhere.
 */
export function weekMarks(
  jobs: readonly {
    type: PowerJobType;
    enable: boolean;
    schedule: StoredJobSchedule;
  }[],
): WeekMarks {
  const marks: WeekMark[] = [];
  let elsewhere = 0;
  for (const job of jobs) {
    if (!job.enable) {
      continue;
    }
    const parts = jobParts(job.schedule);
    const minutes = valuesOf(parts.minute);
    const hours = valuesOf(parts.hour);
    const days =
      parts.weekday.kind === "every" ? ALL_DAYS : valuesOf(parts.weekday);
    if (
      minutes === null ||
      hours === null ||
      days === null ||
      parts.day.kind !== "every" ||
      parts.month.kind !== "every"
    ) {
      elsewhere += 1;
      continue;
    }
    for (const day of days) {
      for (const hour of hours) {
        for (const minute of minutes) {
          marks.push({ day, hour, minute, type: job.type });
        }
      }
    }
  }
  marks.sort((a, b) => a.day - b.day || a.hour - b.hour || a.minute - b.minute);
  return { marks, elsewhere };
}

// ---- After Restart --------------------------------------------------------------------------------

/** How often the page asks whether the NAS answers while it restarts (design 5: every 5 seconds). */
export const RESTART_CHECK_MS = 5_000;

/**
 * How long one check waits for its reply. A NAS that is going down can leave a request open with no
 * reply; 4 seconds is shorter than the 5 between checks, so two checks never overlap.
 */
export const RESTART_ANSWER_MS = 4_000;

/**
 * The wait after Restart (5). `down`: a check has had no reply since the restart was asked for, so
 * the NAS went down. A reply after that means it is back; while the session ends with the restart
 * (OMV's usual case), the 401 shows sign-in instead, through the transport.
 */
export type RestartWatch =
  | { phase: "waiting"; down: boolean }
  | { phase: "stopped"; down: boolean }
  | { phase: "back" };

export type RestartEvent = "answered" | "noAnswer" | "stop" | "again";

export const RESTART_START: RestartWatch = { phase: "waiting", down: false };

export function restartStep(
  state: RestartWatch,
  event: RestartEvent,
): RestartWatch {
  if (state.phase === "back") {
    return state;
  }
  if (state.phase === "stopped") {
    return event === "again" ? { phase: "waiting", down: state.down } : state;
  }
  switch (event) {
    case "answered":
      return state.down ? { phase: "back" } : state;
    case "noAnswer":
      return state.down ? state : { phase: "waiting", down: true };
    case "stop":
      return { phase: "stopped", down: state.down };
    case "again":
      return state;
  }
}

/** What a failed check says, from the transport's kind of failure (or none: the check was cut off). */
export function checkOutcome(
  kind: string | undefined,
): "noAnswer" | "session" | "answered" {
  switch (kind) {
    case "session":
      return "session";
    case "rejected":
    case "forbidden":
    case "tooManyAttempts":
      // The NAS read the request and refused it: it is up.
      return "answered";
    default:
      // No reply, a web server's error page or a PHP that stopped: the NAS is not answering yet.
      return "noAnswer";
  }
}

/**
 * Whether a failed Restart, Shut down or Standby call still means the NAS acts: with no delay it acts
 * before it answers, so the reply may not come, or come as a web server's error page.
 */
export const actionStarted = (
  kind: string | undefined,
  unreadable: boolean,
): boolean =>
  kind === undefined ||
  kind === "network" ||
  (kind === "failure" && unreadable);
