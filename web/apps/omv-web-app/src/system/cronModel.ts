// SPDX-License-Identifier: GPL-3.0-or-later
// System > Scheduled tasks (docs/design/redesign-system.md 13), the rules without React: a task's
// schedule read into parts the editor can show, when it runs as a kind of sentence, its cron line,
// the form as a draft with its problems, and the one write made from the task read just before
// (read-change-write). Pure, so each rule is tested by itself.
//
// Read from source (OMV 8.6.1, rpc/cron.inc, deploy/cron/files/userdefined.j2): a task with an
// execution other than "exactly" runs at cron's own time for it (`@daily` is 00:00, `@weekly` Sunday
// 00:00, `@reboot` each start), whatever its five fields say. An "every N" flag turns the field's one
// value N into "*\/N". Weekday 1 is Monday and 7 is Sunday. Cron.get returns a job of any kind, a
// scheduled restart too: only one of the user-defined kind is shown, changed, run or deleted here.
import type {
  CronGetListRequest,
  CronJob,
  CronSetRequest,
  CronSetRequestExecution,
  SystemAccount,
  UserMgmtEnumerateRequest,
} from "@atrium-ui/react-api-omv/generated";
import { NEW_JOB_UUID } from "./powerModel.ts";

/** The list's parameters: every scheduled task, in OMV's order. */
export const ALL_CRON_JOBS: CronGetListRequest = {
  start: 0,
  limit: null,
  type: ["userdefined"],
};

/** The accounts a task can run as, with their basic details. */
export const ALL_ACCOUNTS: UserMgmtEnumerateRequest = { detail: "basic" };

/** The OMV placeholder UUID that makes Cron.set create a task. */
export const NEW_CRON_UUID = NEW_JOB_UUID;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u;

/** Whether a route's parameter can be a task's UUID; anything else is never sent (UI-4). */
export const isCronAddress = (value: string): boolean =>
  UUID.test(value) && value !== NEW_CRON_UUID;

/** Whether a job is a scheduled task (and not a power job, which Cron.get also returns). */
export const isScheduledTask = (job: { type: string }): boolean =>
  job.type === "userdefined";

// ---- The execution -------------------------------------------------------------------------------

export const EXECUTIONS = [
  "exactly",
  "hourly",
  "daily",
  "weekly",
  "monthly",
  "yearly",
  "reboot",
] as const satisfies readonly CronSetRequestExecution[];
export type Execution = (typeof EXECUTIONS)[number];

export const isExecution = (value: string): value is Execution =>
  (EXECUTIONS as readonly string[]).includes(value);

// ---- The five parts ------------------------------------------------------------------------------

export type PartKey = "minute" | "hour" | "day" | "month" | "weekday";

export const PART_KEYS: readonly PartKey[] = [
  "minute",
  "hour",
  "day",
  "month",
  "weekday",
];

/** The values each part takes. */
export const PART_RANGE: Record<PartKey, readonly [number, number]> = {
  minute: [0, 59],
  hour: [0, 23],
  day: [1, 31],
  month: [1, 12],
  weekday: [1, 7],
};

/** The parts that take "every N" (OMV has the flag for these three only). */
export const STEP_PARTS: readonly PartKey[] = ["minute", "hour", "day"];

/** Whether N is an "every N" the part takes: a whole number from 1 to the part's highest value. */
export const validStep = (key: PartKey, n: number): boolean =>
  Number.isInteger(n) && n >= 1 && n <= PART_RANGE[key][1];

/** One part of a task's schedule, as the editor holds it. */
export type CronPart =
  | { mode: "every" }
  /** "Every N": the part's flag with its one value. */
  | { mode: "step"; n: number }
  /** At these values, in order, each once. */
  | { mode: "at"; values: number[] }
  /** A value set elsewhere that the editor cannot make ("1-5", weekday 0), shown as stored. */
  | { mode: "kept"; text: string };

export type CronSchedule = Record<PartKey, CronPart>;

const listOf = (value: readonly string[] | string): string[] =>
  (typeof value === "string" ? value.split(",") : [...value])
    .map((v) => v.trim())
    .filter((v) => v !== "");

/** One stored part read: its list of values and its "every N" flag. */
export function readPart(
  stored: readonly string[] | string,
  key: PartKey,
  stepFlag: boolean,
): CronPart {
  const items = listOf(stored);
  const text = items.join(",");
  if (items.length === 1 && items[0] === "*") {
    return { mode: "every" };
  }
  const [low, high] = PART_RANGE[key];
  const numbers = items.map((v) => (/^\d{1,2}$/u.test(v) ? Number(v) : NaN));
  if (
    items.length === 0 ||
    numbers.some((n) => Number.isNaN(n) || n < low || n > high)
  ) {
    return { mode: "kept", text };
  }
  if (stepFlag && STEP_PARTS.includes(key)) {
    const n = numbers[0];
    return numbers.length === 1 && n !== undefined && n > 0
      ? { mode: "step", n }
      : { mode: "kept", text };
  }
  return { mode: "at", values: [...new Set(numbers)].sort((a, b) => a - b) };
}

/** The schedule fields of a job, as Cron.get (lists) or Cron.getList (comma-separated) returns them. */
export interface StoredCronSchedule {
  minute: readonly string[] | string;
  hour: readonly string[] | string;
  dayofmonth: readonly string[] | string;
  month: readonly string[] | string;
  dayofweek: readonly string[] | string;
  everynminute: boolean;
  everynhour: boolean;
  everyndayofmonth: boolean;
}

export const readSchedule = (job: StoredCronSchedule): CronSchedule => ({
  minute: readPart(job.minute, "minute", job.everynminute),
  hour: readPart(job.hour, "hour", job.everynhour),
  day: readPart(job.dayofmonth, "day", job.everyndayofmonth),
  month: readPart(job.month, "month", false),
  weekday: readPart(job.dayofweek, "weekday", false),
});

/** A part as Cron.set takes it: its list and flag; null for a part the editor keeps as stored. */
function partFields(
  part: CronPart,
  key: PartKey,
): { list: string[]; step: boolean } | null {
  switch (part.mode) {
    case "every":
      return { list: ["*"], step: false };
    case "step":
      return STEP_PARTS.includes(key) && validStep(key, part.n)
        ? { list: [String(part.n)], step: true }
        : null;
    case "at":
      return part.values.length === 0
        ? null
        : { list: part.values.map(String), step: false };
    case "kept":
      return null;
  }
}

export interface CronScheduleFields {
  minute: string[];
  everynminute: boolean;
  hour: string[];
  everynhour: boolean;
  dayofmonth: string[];
  everyndayofmonth: boolean;
  month: string[];
  dayofweek: string[];
}

/** The schedule as Cron.set takes it, or null when a part cannot be sent. */
export function scheduleFields(
  schedule: CronSchedule,
): CronScheduleFields | null {
  const minute = partFields(schedule.minute, "minute");
  const hour = partFields(schedule.hour, "hour");
  const day = partFields(schedule.day, "day");
  const month = partFields(schedule.month, "month");
  const weekday = partFields(schedule.weekday, "weekday");
  if (
    minute === null ||
    hour === null ||
    day === null ||
    month === null ||
    weekday === null
  ) {
    return null;
  }
  return {
    minute: minute.list,
    everynminute: minute.step,
    hour: hour.list,
    everynhour: hour.step,
    dayofmonth: day.list,
    everyndayofmonth: day.step,
    month: month.list,
    dayofweek: weekday.list,
  };
}

const partText = (part: CronPart): string => {
  switch (part.mode) {
    case "every":
      return "*";
    case "step":
      return `*/${String(part.n)}`;
    case "at":
      return part.values.length === 0 ? "?" : part.values.join(",");
    case "kept":
      return part.text;
  }
};

/** The line cron reads for the task's time, as the classic interface writes it: "0 3 * * *". */
export function cronLine(execution: Execution, schedule: CronSchedule): string {
  if (execution !== "exactly") {
    return `@${execution}`;
  }
  return PART_KEYS.map((key) => partText(schedule[key])).join(" ");
}

/** Whether two schedules run at the same times. */
export const sameSchedule = (a: CronSchedule, b: CronSchedule): boolean =>
  PART_KEYS.every((key) => partText(a[key]) === partText(b[key]));

// ---- When it runs, as a kind of sentence --------------------------------------------------------

/** On which days a task runs (cron runs on a day when the day of the month or the weekday matches). */
export type CronDays =
  | { kind: "every" }
  | { kind: "weekdays"; weekdays: number[] }
  | { kind: "days"; days: number[] }
  | { kind: "daysOrWeekdays"; days: number[]; weekdays: number[] }
  | { kind: "everyNDays"; n: number }
  | { kind: "kept"; day: string; weekday: string };

/** At which times of the day it runs. */
export type CronTimes =
  | { kind: "everyMinute" }
  | { kind: "everyNMinutes"; n: number }
  | { kind: "hourly"; minutes: number[] }
  | { kind: "everyNHours"; n: number; minutes: number[] }
  /** Each hour and minute: 03:00, 15:30. */
  | { kind: "at"; times: (readonly [number, number])[] }
  /** Every minute, or every N minutes, in the hours named. */
  | { kind: "inHours"; every: number; hours: number[] }
  | { kind: "kept"; minute: string; hour: string };

export type CronWhen =
  | { kind: "reboot" }
  | { kind: "shortcut"; execution: Exclude<Execution, "exactly" | "reboot"> }
  | {
      kind: "exactly";
      times: CronTimes;
      days: CronDays;
      /** The months it runs in; null for every month. */
      months: number[] | null;
      /** "Every N days" with weekdays or months named too: said in the cron line only. */
      approximate: boolean;
    };

/** How many times a day the sentence names before it says the minutes and hours apart. */
export const MOST_TIMES = 6;

function timesOf(minute: CronPart, hour: CronPart): CronTimes {
  if (minute.mode === "kept" || hour.mode === "kept") {
    return { kind: "kept", minute: partText(minute), hour: partText(hour) };
  }
  if (minute.mode === "at" && minute.values.length > 0) {
    if (hour.mode === "every") {
      return { kind: "hourly", minutes: minute.values };
    }
    if (hour.mode === "step") {
      return { kind: "everyNHours", n: hour.n, minutes: minute.values };
    }
    if (
      hour.values.length > 0 &&
      hour.values.length * minute.values.length <= MOST_TIMES
    ) {
      return {
        kind: "at",
        times: hour.values.flatMap((h) =>
          minute.values.map((m) => [h, m] as const),
        ),
      };
    }
    return { kind: "kept", minute: partText(minute), hour: partText(hour) };
  }
  const every =
    minute.mode === "step" ? minute.n : minute.mode === "every" ? 1 : 0;
  if (every === 0) {
    return { kind: "kept", minute: partText(minute), hour: partText(hour) };
  }
  if (hour.mode === "every") {
    return every === 1
      ? { kind: "everyMinute" }
      : { kind: "everyNMinutes", n: every };
  }
  if (hour.mode === "at" && hour.values.length > 0) {
    return { kind: "inHours", every, hours: hour.values };
  }
  return { kind: "kept", minute: partText(minute), hour: partText(hour) };
}

function daysOf(day: CronPart, weekday: CronPart): CronDays {
  const anyDay = day.mode === "every";
  const anyWeekday = weekday.mode === "every";
  if (anyDay && anyWeekday) {
    return { kind: "every" };
  }
  if (anyDay && weekday.mode === "at" && weekday.values.length > 0) {
    return { kind: "weekdays", weekdays: weekday.values };
  }
  if (anyWeekday && day.mode === "at" && day.values.length > 0) {
    return { kind: "days", days: day.values };
  }
  if (anyWeekday && day.mode === "step") {
    return { kind: "everyNDays", n: day.n };
  }
  if (
    day.mode === "at" &&
    day.values.length > 0 &&
    weekday.mode === "at" &&
    weekday.values.length > 0
  ) {
    return {
      kind: "daysOrWeekdays",
      days: day.values,
      weekdays: weekday.values,
    };
  }
  return { kind: "kept", day: partText(day), weekday: partText(weekday) };
}

/** When a task runs, for its sentence. */
export function cronWhen(
  execution: Execution,
  schedule: CronSchedule,
): CronWhen {
  if (execution === "reboot") {
    return { kind: "reboot" };
  }
  if (execution !== "exactly") {
    return { kind: "shortcut", execution };
  }
  const { month } = schedule;
  const days = daysOf(schedule.day, schedule.weekday);
  const months =
    month.mode === "at" && month.values.length > 0 ? month.values : null;
  return {
    kind: "exactly",
    times: timesOf(schedule.minute, schedule.hour),
    days:
      month.mode === "kept"
        ? {
            kind: "kept",
            day: partText(schedule.day),
            weekday: partText(schedule.weekday),
          }
        : days,
    months,
    approximate: days.kind === "everyNDays" && months !== null,
  };
}

/** Whether a stored execution is one the page knows; anything else reads as "exactly". */
export const executionOf = (value: string): Execution =>
  isExecution(value) ? value : "exactly";

// ---- The form ------------------------------------------------------------------------------------

export interface CronDraft {
  enable: boolean;
  execution: Execution;
  schedule: CronSchedule;
  username: string;
  command: string;
  sendemail: boolean;
  /** The tags, as typed: separated by commas. */
  comment: string;
}

/** A new task (design 13): on, every day at 03:00, as root, no mail. */
export const NEW_CRON_DRAFT: CronDraft = {
  enable: true,
  execution: "exactly",
  schedule: {
    minute: { mode: "at", values: [0] },
    hour: { mode: "at", values: [3] },
    day: { mode: "every" },
    month: { mode: "every" },
    weekday: { mode: "every" },
  },
  username: "root",
  command: "",
  sendemail: false,
  comment: "",
};

export const toCronDraft = (job: CronJob): CronDraft => ({
  enable: job.enable,
  execution: executionOf(job.execution),
  schedule: readSchedule(job),
  username: job.username,
  command: job.command,
  sendemail: job.sendemail,
  comment: job.comment,
});

export type CronField =
  "enable" | "schedule" | "username" | "command" | "sendemail" | "comment";

const CRON_FIELDS: readonly CronField[] = [
  "enable",
  "schedule",
  "username",
  "command",
  "sendemail",
  "comment",
];

function differs(a: CronDraft, b: CronDraft, field: CronField): boolean {
  if (field === "schedule") {
    return a.execution !== b.execution || !sameSchedule(a.schedule, b.schedule);
  }
  return a[field] !== b[field];
}

/** The fields changed on the page, in the page's order. */
export const cronChanges = (stored: CronDraft, draft: CronDraft): CronField[] =>
  CRON_FIELDS.filter((field) => differs(stored, draft, field));

export type CronProblem =
  | { field: "command"; code: "empty" | "oneLine" }
  | { field: "comment"; code: "tooLong" | "oneLine" }
  | { field: "username"; code: "empty" | "unknown" }
  | { field: PartKey; code: "noValue" | "badStep" | "kept" };

/** A comment as OMV's one-line field takes it here: at most 255 characters. */
export const COMMENT_MAX = 255;

/**
 * What stops a task being saved: no command, or one of more than one line (OMV writes the command
 * into a script line by line); tags of more than one line or too long; no user, or one the NAS does
 * not have; and, on a schedule of its own, a part with no value chosen, or one set elsewhere that the
 * page cannot save (only while the schedule is changed: an unchanged one is sent as read).
 */
export function cronProblems(
  draft: CronDraft,
  options: {
    accounts?: readonly string[];
    /** The schedule as stored; a part kept as stored is a problem only once the schedule changed. */
    stored?: CronDraft;
  } = {},
): CronProblem[] {
  const problems: CronProblem[] = [];
  if (draft.command.trim() === "") {
    problems.push({ field: "command", code: "empty" });
  } else if (/[\r\n]/u.test(draft.command)) {
    problems.push({ field: "command", code: "oneLine" });
  }
  if (draft.username.trim() === "") {
    problems.push({ field: "username", code: "empty" });
  } else if (
    options.accounts !== undefined &&
    !options.accounts.includes(draft.username) &&
    draft.username !== options.stored?.username
  ) {
    problems.push({ field: "username", code: "unknown" });
  }
  if (draft.execution === "exactly") {
    const scheduleChanged =
      options.stored === undefined ||
      differs(options.stored, draft, "schedule");
    for (const key of PART_KEYS) {
      const part = draft.schedule[key];
      if (part.mode === "at" && part.values.length === 0) {
        problems.push({ field: key, code: "noValue" });
      } else if (part.mode === "step" && !validStep(key, part.n)) {
        problems.push({ field: key, code: "badStep" });
      } else if (part.mode === "kept" && scheduleChanged) {
        problems.push({ field: key, code: "kept" });
      }
    }
  }
  if (/[\r\n]/u.test(draft.comment)) {
    problems.push({ field: "comment", code: "oneLine" });
  } else if (draft.comment.length > COMMENT_MAX) {
    problems.push({ field: "comment", code: "tooLong" });
  }
  return problems;
}

/** The schedule fields a non-"exactly" task is sent with: its own, or the new task's when they are kept. */
function fieldsOrDefault(schedule: CronSchedule): CronScheduleFields {
  return (
    scheduleFields(schedule) ??
    (scheduleFields(NEW_CRON_DRAFT.schedule) as CronScheduleFields)
  );
}

/** Cron.set's parameters for a new task, or null when its schedule cannot be sent. */
export function newCronRequest(draft: CronDraft): CronSetRequest | null {
  const fields =
    draft.execution === "exactly"
      ? scheduleFields(draft.schedule)
      : fieldsOrDefault(draft.schedule);
  if (fields === null) {
    return null;
  }
  return {
    uuid: NEW_CRON_UUID,
    enable: draft.enable,
    type: "userdefined",
    execution: draft.execution,
    ...fields,
    username: draft.username.trim(),
    command: draft.command.trim(),
    sendemail: draft.sendemail,
    comment: draft.comment.trim(),
  };
}

/** A schedule value as the contract takes it: "*" or an unpadded number ("03" is sent as "3"). */
const unpadded = (values: readonly string[]): string[] =>
  values.map((v) => (/^\d+$/u.test(v.trim()) ? String(Number(v)) : v.trim()));

/**
 * Cron.set's parameters for a changed task: the task read just before (`now`), with only what changed
 * on the page replaced. A schedule that did not change keeps the execution and fields read. The UUID
 * is the one the page opened (`uuid`). Null when `now` is not a scheduled task any more, or when a
 * value the NAS holds and the page did not change cannot be sent.
 */
export function changedCronRequest(
  uuid: string,
  now: CronJob,
  stored: CronDraft,
  draft: CronDraft,
): CronSetRequest | null {
  if (!isScheduledTask(now)) {
    return null;
  }
  const changed = cronChanges(stored, draft);
  const has = (field: CronField) => changed.includes(field);
  let execution: Execution;
  let fields: CronScheduleFields | null;
  if (has("schedule")) {
    execution = draft.execution;
    fields =
      draft.execution === "exactly"
        ? scheduleFields(draft.schedule)
        : (scheduleFields(draft.schedule) ??
          (isExecution(now.execution) ? keptFields(now) : null));
  } else {
    if (!isExecution(now.execution)) {
      return null;
    }
    execution = now.execution;
    fields = keptFields(now);
  }
  if (fields === null) {
    return null;
  }
  const request: CronSetRequest = {
    uuid,
    enable: has("enable") ? draft.enable : now.enable,
    type: "userdefined",
    execution,
    ...fields,
    username: has("username") ? draft.username.trim() : now.username,
    command: has("command") ? draft.command.trim() : now.command,
    sendemail: has("sendemail") ? draft.sendemail : now.sendemail,
    comment: has("comment") ? draft.comment.trim() : now.comment,
  };
  return sendable(request) ? request : null;
}

/** The stored schedule fields exactly as read, unpadded. */
const keptFields = (now: CronJob): CronScheduleFields => ({
  minute: unpadded(now.minute),
  everynminute: now.everynminute,
  hour: unpadded(now.hour),
  everynhour: now.everynhour,
  dayofmonth: unpadded(now.dayofmonth),
  everyndayofmonth: now.everyndayofmonth,
  month: unpadded(now.month),
  dayofweek: unpadded(now.dayofweek),
});

const SEND_PATTERNS: Record<keyof CronScheduleFields, RegExp | null> = {
  minute: /^(?:[*]|[0-9]|[1-5][0-9])$/u,
  hour: /^(?:[*]|[0-9]|1[0-9]|2[0-3])$/u,
  dayofmonth: /^(?:[*]|[1-9]|[12][0-9]|3[01])$/u,
  month: /^(?:[*]|[1-9]|1[0-2])$/u,
  dayofweek: /^(?:[*]|[1-7])$/u,
  everynminute: null,
  everynhour: null,
  everyndayofmonth: null,
};

/** Whether the contract takes the request: the schedule values, the command and the tags. */
function sendable(request: CronSetRequest): boolean {
  const lists = (
    ["minute", "hour", "dayofmonth", "month", "dayofweek"] as const
  ).every((key) => {
    const list = request[key];
    const pattern = SEND_PATTERNS[key];
    return (
      list.length > 0 && pattern !== null && list.every((v) => pattern.test(v))
    );
  });
  return (
    lists &&
    /^[^\r\n]*\S[^\r\n]*$/u.test(request.command) &&
    !/[\r\n]/u.test(request.comment) &&
    request.comment.length <= COMMENT_MAX &&
    /^[a-zA-Z0-9_.][a-zA-Z0-9_.-]*\$?$/u.test(request.username)
  );
}

// ---- Names ---------------------------------------------------------------------------------------

/** The tags of a task, as the classic interface shows them: its comment split on commas. */
export const tagsOf = (comment: string): string[] =>
  comment
    .split(",")
    .map((tag) => tag.trim())
    .filter((tag) => tag !== "");

/** The command's program without its folder: "backup-photos.sh" for "/srv/scripts/backup-photos.sh -q". */
export function commandHead(command: string): string {
  const first = command.trim().split(/\s+/u)[0] ?? "";
  const base =
    first
      .split("/")
      .filter((p) => p !== "")
      .at(-1) ?? first;
  return base.slice(0, 40);
}

/**
 * The word typed to confirm deleting a task (design 13): the head of its command, the name the
 * dialog's title gives it, or its first tag. Never empty: a task with neither is confirmed by typing
 * "delete".
 */
export function deleteWord(job: { comment: string; command: string }): string {
  return commandHead(job.command) || (tagsOf(job.comment)[0] ?? "delete");
}

/** Whether a task runs its command as root. */
export const runsAsRoot = (username: string): boolean => username === "root";

/**
 * The accounts "Runs as" offers: root first, then the people, then the system accounts, each by name;
 * and the stored account if the NAS no longer lists it.
 */
export function accountChoices(
  accounts: readonly SystemAccount[] | undefined,
  stored: string,
): { name: string; system: boolean }[] {
  const all = (accounts ?? []).map((a) => ({
    name: a.name,
    system: a.system === true,
  }));
  const byName = (a: { name: string }, b: { name: string }) =>
    a.name.localeCompare(b.name, "en");
  const root = all.filter((a) => a.name === "root");
  const people = all.filter((a) => a.name !== "root" && !a.system).sort(byName);
  const system = all.filter((a) => a.name !== "root" && a.system).sort(byName);
  const choices = [...root, ...people, ...system];
  if (stored !== "" && !choices.some((c) => c.name === stored)) {
    choices.push({ name: stored, system: false });
  }
  if (!choices.some((c) => c.name === "root")) {
    choices.unshift({ name: "root", system: true });
  }
  return choices;
}

// ---- The list ------------------------------------------------------------------------------------

export interface CronSummary {
  count: number;
  on: number;
  asRoot: number;
}

export const cronSummary = (
  jobs: readonly { enable: boolean; username: string }[],
): CronSummary => ({
  count: jobs.length,
  on: jobs.filter((j) => j.enable).length,
  asRoot: jobs.filter((j) => runsAsRoot(j.username)).length,
});

/**
 * A task's name for titles: the program it runs ("backup-photos.sh"), as a disk is named by its
 * device; its tags when there is no command; else "Scheduled task". Tags are free words in lower
 * case ("backup") and read badly as a title.
 */
export const taskName = (
  job: { comment: string; command: string },
  fallback: string,
): string => {
  const tags = tagsOf(job.comment);
  return (
    commandHead(job.command) || (tags.length > 0 ? tags.join(", ") : fallback)
  );
};
