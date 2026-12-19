// SPDX-License-Identifier: GPL-3.0-or-later
// The scheduled task's model (docs/design/redesign-system.md 13): the schedule read from OMV's fields
// and the cron line, what stops a save, the request for a new task and the read-change-write request
// for an edit, and the word typed to delete.
import { CONTRACT_EXAMPLES } from "@atrium-ui/react-api-omv/examples";
import type {
  CronJob,
  SystemAccount,
} from "@atrium-ui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import {
  accountChoices,
  changedCronRequest,
  cronChanges,
  cronLine,
  cronProblems,
  deleteWord,
  NEW_CRON_DRAFT,
  NEW_CRON_UUID,
  newCronRequest,
  readSchedule,
  taskName,
  toCronDraft,
  type CronDraft,
} from "./cronModel.ts";

const BACKUP = structuredClone(
  CONTRACT_EXAMPLES.cronGet.backup.value,
) as unknown as CronJob;
const RESTART = structuredClone(
  CONTRACT_EXAMPLES.cronGet.atRestart.value,
) as unknown as CronJob;
const POWER = structuredClone(
  CONTRACT_EXAMPLES.cronGet.powerJob.value,
) as unknown as CronJob;
const ACCOUNTS = structuredClone(
  CONTRACT_EXAMPLES.userMgmtEnumerateAllUsers.some.value,
) as unknown as SystemAccount[];
const NAMES = ACCOUNTS.map((a) => a.name);

describe("the schedule", () => {
  it("reads OMV's fields and writes the cron line as OMV does", () => {
    expect(cronLine("exactly", readSchedule(BACKUP))).toBe("0 3 * * *");
    expect(
      cronLine(
        "exactly",
        readSchedule({
          ...BACKUP,
          minute: ["15"],
          everynminute: true,
          hour: ["*"],
          dayofweek: ["1", "5"],
        }),
      ),
    ).toBe("*/15 * * * 1,5");
    expect(cronLine("reboot", readSchedule(BACKUP))).toBe("@reboot");
  });

  it("keeps a value set elsewhere that the editor cannot show", () => {
    expect(readSchedule({ ...BACKUP, hour: ["1-5"] }).hour).toEqual({
      mode: "kept",
      text: "1-5",
    });
  });
});

describe("cronProblems", () => {
  const draft = (change: Partial<CronDraft>): CronDraft => ({
    ...NEW_CRON_DRAFT,
    command: "/srv/scripts/backup.sh",
    ...change,
  });

  it("asks for a command on one line and an account the NAS has", () => {
    expect(cronProblems(draft({ command: "  " }))).toEqual([
      { field: "command", code: "empty" },
    ]);
    expect(cronProblems(draft({ command: "a\nb" }))).toEqual([
      { field: "command", code: "oneLine" },
    ]);
    expect(
      cronProblems(draft({ username: "nobody-here" }), { accounts: NAMES }),
    ).toEqual([{ field: "username", code: "unknown" }]);
    expect(cronProblems(draft({}), { accounts: NAMES })).toEqual([]);
  });

  it("refuses a part with no value and an every-N out of range", () => {
    const schedule = {
      ...NEW_CRON_DRAFT.schedule,
      minute: { mode: "at" as const, values: [] },
      hour: { mode: "step" as const, n: 30 },
    };
    expect(cronProblems(draft({ schedule }))).toEqual([
      { field: "minute", code: "noValue" },
      { field: "hour", code: "badStep" },
    ]);
  });

  it("refuses a kept part only once the schedule changed", () => {
    const stored = toCronDraft({ ...BACKUP, hour: ["1-5"] });
    expect(cronProblems(stored, { stored })).toEqual([]);
    const changed = {
      ...stored,
      schedule: {
        ...stored.schedule,
        minute: { mode: "at" as const, values: [30] },
      },
    };
    expect(cronProblems(changed, { stored })).toEqual([
      { field: "hour", code: "kept" },
    ]);
  });
});

describe("the requests", () => {
  it("adds a task of the user-defined kind with the new-object UUID", () => {
    const request = newCronRequest({
      ...NEW_CRON_DRAFT,
      command: " /srv/scripts/backup.sh ",
      comment: "backup",
    });
    expect(request).toEqual({
      uuid: NEW_CRON_UUID,
      enable: true,
      type: "userdefined",
      execution: "exactly",
      minute: ["0"],
      everynminute: false,
      hour: ["3"],
      everynhour: false,
      dayofmonth: ["*"],
      everyndayofmonth: false,
      month: ["*"],
      dayofweek: ["*"],
      username: "root",
      command: "/srv/scripts/backup.sh",
      sendemail: false,
      comment: "backup",
    });
  });

  it("replaces only what changed on the page, over the task read just before", () => {
    const stored = toCronDraft(BACKUP);
    const draft = { ...stored, command: "/srv/scripts/other.sh" };
    expect(cronChanges(stored, draft)).toEqual(["command"]);
    // Someone else turned mailing off meanwhile: that stays.
    const now = { ...BACKUP, sendemail: false };
    const request = changedCronRequest(BACKUP.uuid, now, stored, draft);
    expect(request).toMatchObject({
      uuid: BACKUP.uuid,
      type: "userdefined",
      command: "/srv/scripts/other.sh",
      sendemail: false,
      minute: ["0"],
      hour: ["3"],
    });
  });

  it("writes nothing over a task that is no longer of the user-defined kind", () => {
    const stored = toCronDraft(BACKUP);
    expect(
      changedCronRequest(BACKUP.uuid, POWER, stored, {
        ...stored,
        enable: false,
      }),
    ).toBeNull();
  });

  it("keeps a restart task's execution when only its command changed", () => {
    const stored = toCronDraft(RESTART);
    const request = changedCronRequest(RESTART.uuid, RESTART, stored, {
      ...stored,
      command: "/usr/local/bin/fan-curve --check",
    });
    expect(request?.execution).toBe("reboot");
  });
});

describe("names", () => {
  it("names a task by its program, else by its tags", () => {
    expect(taskName(BACKUP, "Scheduled task")).toBe("backup-photos.sh");
    expect(taskName({ comment: "cleanup", command: "" }, "x")).toBe("cleanup");
    expect(
      taskName({ comment: "", command: "/home/alex/bin/sync.sh -q" }, "x"),
    ).toBe("sync.sh");
    expect(taskName({ comment: "", command: "" }, "Scheduled task")).toBe(
      "Scheduled task",
    );
  });

  it("asks for the program, else the first tag, to delete", () => {
    expect(deleteWord({ comment: "cleanup,disk space", command: "" })).toBe(
      "cleanup",
    );
    expect(deleteWord({ comment: "cleanup", command: "/srv/tidy.sh -q" })).toBe(
      "tidy.sh",
    );
    expect(deleteWord({ comment: "", command: "apt-get clean" })).toBe(
      "apt-get",
    );
    expect(deleteWord({ comment: "", command: "" })).toBe("delete");
  });

  it("offers root first, then people, then system accounts", () => {
    expect(accountChoices(ACCOUNTS, "root").map((c) => c.name)).toEqual([
      "root",
      "alex",
      "sam",
      "backup",
      "www-data",
    ]);
    expect(accountChoices(ACCOUNTS, "gone").at(-1)).toEqual({
      name: "gone",
      system: false,
    });
  });
});
