// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  PowerScheduledJob,
  PowerScheduledJobStored,
} from "@atrium-ui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import {
  actionStarted,
  changedJobRequest,
  checkOutcome,
  draftDiffers,
  governorChoices,
  jobChangeCount,
  jobProblems,
  NEW_JOB_UUID,
  NEW_POWER_JOB,
  newJobRequest,
  NO_JOB_CHANGES,
  powerRequest,
  powerSaveSteps,
  RESTART_START,
  restartStep,
  runsAt,
  standbyChoices,
  standbyDoes,
  toJobDraft,
  weekMarks,
  withChanged,
  withoutStep,
  type PowerJobsDraft,
  type RestartEvent,
  type RestartWatch,
} from "./powerModel.ts";

const WEEKLY: PowerScheduledJobStored = {
  uuid: "00000000-0000-4000-8000-000000000021",
  enable: true,
  execution: "exactly",
  sendemail: false,
  comment: "Weekly restart",
  type: "reboot",
  minute: "0",
  everynminute: false,
  hour: "3",
  everynhour: false,
  month: "*",
  dayofmonth: "*",
  everyndayofmonth: false,
  dayofweek: "7",
  username: "root",
  command: "systemctl reboot",
};

const CLASSIC_DAILY: PowerScheduledJobStored = {
  ...WEEKLY,
  uuid: "00000000-0000-4000-8000-000000000022",
  enable: false,
  execution: "daily",
  comment: "",
  type: "shutdown",
  minute: "30",
  hour: "23",
  dayofweek: "*",
};

const asRead = (job: PowerScheduledJobStored): PowerScheduledJob => ({
  ...job,
  minute: job.minute.split(","),
  hour: job.hour.split(","),
  dayofmonth: job.dayofmonth.split(","),
  month: job.month.split(","),
  dayofweek: job.dayofweek.split(","),
});

describe("powerRequest", () => {
  const stored = {
    cpufreqgovernor: "",
    powerbtn: "nothing",
    standbymode: "suspend",
  };

  it("replaces only what changed on the page and always sends the standby mode", () => {
    const now = { ...stored, cpufreqgovernor: "performance" };
    expect(
      powerRequest(now, stored, { ...stored, powerbtn: "shutdown" }),
    ).toEqual({
      cpufreqgovernor: "performance",
      powerbtn: "shutdown",
      standbymode: "suspend",
    });
  });

  it("refuses a value the NAS holds that the contract does not take", () => {
    const now = { ...stored, standbymode: "freeze" };
    expect(
      powerRequest(now, stored, { ...stored, powerbtn: "standby" }),
    ).toBeNull();
  });
});

describe("standby", () => {
  it.each([
    ["suspend", ["poweroff", "suspend"], "suspend"],
    ["hibernate", ["poweroff", "suspend"], "poweroff"],
    ["hibernate", undefined, "hibernate"],
    ["freeze", ["poweroff"], "poweroff"],
  ] as const)("%s on %j does %s", (mode, offered, does) => {
    expect(standbyDoes(mode, offered)).toBe(does);
  });

  it("offers what the NAS can do, and the stored mode when it cannot", () => {
    expect(standbyChoices("suspend", ["poweroff", "suspend"])).toEqual([
      "poweroff",
      "suspend",
    ]);
    expect(standbyChoices("hibernate", ["poweroff"])).toEqual([
      "poweroff",
      "hibernate",
    ]);
  });

  it("offers the listed governors and the stored one", () => {
    expect(governorChoices("powersave", ["performance"])).toEqual([
      "performance",
      "powersave",
    ]);
    expect(governorChoices("", [])).toEqual([]);
  });
});

describe("a job's schedule", () => {
  it("is said as cron runs a classic shortcut, whatever its fields hold", () => {
    expect(runsAt(CLASSIC_DAILY)).toEqual({
      minute: "0",
      hour: "0",
      dayofmonth: "*",
      month: "*",
      dayofweek: "*",
    });
    expect(runsAt({ ...CLASSIC_DAILY, execution: "weekly" }).dayofweek).toBe(
      "7",
    );
    expect(runsAt(WEEKLY)).toBe(WEEKLY);
  });

  it("opens a stored job on the choice it fits", () => {
    const draft = toJobDraft(WEEKLY);
    expect(draft).toMatchObject({
      type: "reboot",
      enable: true,
      comment: "Weekly restart",
    });
    expect(draft.schedule).toMatchObject({
      frequency: "weekly",
      weekday: "7",
      hour: "3",
      minute: "0",
    });
    expect(draftDiffers(WEEKLY, draft)).toBe(false);
  });

  it("sends a new job on its schedule with the placeholder UUID", () => {
    expect(newJobRequest(NEW_POWER_JOB)).toEqual({
      uuid: NEW_JOB_UUID,
      enable: true,
      type: "reboot",
      execution: "exactly",
      minute: ["0"],
      everynminute: false,
      hour: ["3"],
      everynhour: false,
      dayofmonth: ["*"],
      everyndayofmonth: false,
      month: ["*"],
      dayofweek: ["7"],
      comment: "",
    });
  });

  it("keeps a classic shortcut when only the note changes", () => {
    const draft = { ...toJobDraft(CLASSIC_DAILY), comment: "Night" };
    expect(
      changedJobRequest(asRead(CLASSIC_DAILY), CLASSIC_DAILY, draft),
    ).toMatchObject({
      uuid: CLASSIC_DAILY.uuid,
      execution: "daily",
      minute: ["30"],
      hour: ["23"],
      comment: "Night",
      enable: false,
    });
  });

  it("sends a changed schedule as exactly, over the job read just before", () => {
    const original = toJobDraft(WEEKLY);
    const draft = {
      ...original,
      schedule: { ...original.schedule, hour: "4" },
    };
    const now = asRead({ ...WEEKLY, comment: "Changed elsewhere" });
    expect(changedJobRequest(now, WEEKLY, draft)).toMatchObject({
      execution: "exactly",
      hour: ["4"],
      dayofweek: ["7"],
      comment: "Changed elsewhere",
    });
  });

  it("refuses a schedule that runs every minute, and a note of two lines", () => {
    const everyMinute = {
      ...NEW_POWER_JOB,
      schedule: {
        ...NEW_POWER_JOB.schedule,
        frequency: "custom" as const,
        custom: { minute: "*", hour: "*", day: "*", month: "*", weekday: "*" },
      },
    };
    expect(jobProblems(everyMinute)).toEqual(["everyMinute"]);
    expect(jobProblems({ ...NEW_POWER_JOB, comment: "a\nb" })).toEqual([
      "commentLine",
    ]);
    expect(jobProblems(NEW_POWER_JOB)).toEqual([]);
  });
});

describe("the page's job draft", () => {
  const rows = [WEEKLY, CLASSIC_DAILY];

  it("saves the settings, then new, changed and deleted jobs, by listed UUIDs only", () => {
    const changed = { ...toJobDraft(WEEKLY), enable: false };
    const draft: PowerJobsDraft = {
      added: [{ key: "1", job: NEW_POWER_JOB }],
      changed: { [WEEKLY.uuid]: changed, "not-listed": changed },
      deleted: [CLASSIC_DAILY.uuid, "also-not-listed"],
    };
    expect(
      powerSaveSteps(true, draft, rows).map((s) => [s.kind, s.id]),
    ).toEqual([
      ["settings", "settings"],
      ["add", "add-1"],
      ["change", `change-${WEEKLY.uuid}`],
      ["delete", `delete-${CLASSIC_DAILY.uuid}`],
    ]);
    expect(jobChangeCount(draft, rows)).toBe(3);
  });

  it("drops a change that is back to what is stored", () => {
    const off = withChanged(NO_JOB_CHANGES, WEEKLY, {
      ...toJobDraft(WEEKLY),
      enable: false,
    });
    expect(Object.keys(off.changed)).toEqual([WEEKLY.uuid]);
    expect(withChanged(off, WEEKLY, toJobDraft(WEEKLY)).changed).toEqual({});
  });

  it("takes a saved part out of the draft", () => {
    const draft: PowerJobsDraft = {
      added: [{ key: "1", job: NEW_POWER_JOB }],
      changed: {},
      deleted: [WEEKLY.uuid],
    };
    const [add, del] = powerSaveSteps(false, draft, rows);
    if (add === undefined || del === undefined) {
      throw new Error("two steps expected");
    }
    expect(withoutStep(withoutStep(draft, add), del)).toEqual(NO_JOB_CHANGES);
  });
});

describe("weekMarks", () => {
  it("draws jobs that are on at their days and times, and counts the others", () => {
    expect(
      weekMarks([
        { type: "reboot", enable: true, schedule: runsAt(WEEKLY) },
        { type: "shutdown", enable: false, schedule: runsAt(CLASSIC_DAILY) },
        {
          type: "standby",
          enable: true,
          schedule: { ...runsAt(WEEKLY), dayofmonth: "1", dayofweek: "*" },
        },
      ]),
    ).toEqual({
      marks: [{ day: 7, hour: 3, minute: 0, type: "reboot" }],
      elsewhere: 1,
    });
    expect(
      weekMarks([
        { type: "shutdown", enable: true, schedule: runsAt(CLASSIC_DAILY) },
      ]).marks.map((m) => m.day),
    ).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });
});

describe("the wait after Restart", () => {
  const run = (events: RestartEvent[]): RestartWatch =>
    events.reduce(restartStep, RESTART_START);

  it.each<[RestartEvent[], RestartWatch]>([
    [["answered"], { phase: "waiting", down: false }],
    [["noAnswer"], { phase: "waiting", down: true }],
    [["answered", "noAnswer", "answered"], { phase: "back" }],
    [["noAnswer", "stop"], { phase: "stopped", down: true }],
    [["noAnswer", "stop", "answered"], { phase: "stopped", down: true }],
    [["noAnswer", "stop", "again", "answered"], { phase: "back" }],
  ])("%j ends %j", (events, end) => {
    expect(run(events)).toEqual(end);
  });

  it.each([
    ["session", "session"],
    ["network", "noAnswer"],
    ["failure", "noAnswer"],
    [undefined, "noAnswer"],
    ["rejected", "answered"],
  ] as const)("a check failing with %s means %s", (kind, outcome) => {
    expect(checkOutcome(kind)).toBe(outcome);
  });

  it.each([
    [undefined, false, true],
    ["network", false, true],
    ["failure", true, true],
    ["failure", false, false],
    ["forbidden", false, false],
  ] as const)(
    "a call failing with %s (unreadable %s) started: %s",
    (kind, unreadable, started) => {
      expect(actionStarted(kind, unreadable)).toBe(started);
    },
  );
});
