// SPDX-License-Identifier: GPL-3.0-or-later
// System > Power in the locale's words (docs/design/redesign-system.md 5): what each job does, when it
// runs ("Every Sunday at 03:00", the NAS's clock), a job's name for titles and confirmations (its note,
// or "Restart, every Sunday at 03:00"), and what standby does. A job's schedule is said as it really
// runs: a classic `@daily` job is said at 00:00 (powerModel.runsAt).
import type { PowerScheduledJobStored } from "@atrium-ui/react-api-omv/generated";
import { useTranslation } from "react-i18next";
import { formatDateTime } from "../format/dateTime.ts";
import type { StoredJobSchedule } from "../services/jobSchedule.ts";
import {
  draftSchedule,
  runsAt,
  type PowerJobDraft,
  type PowerJobType,
  type StandbyMode,
} from "../system/powerModel.ts";
import { timeText, useJobWords } from "./useJobWords.ts";

export function usePowerWords(nasZone: string | undefined) {
  const { t, i18n } = useTranslation();
  const jobWords = useJobWords(nasZone);

  const action = (type: PowerJobType): string =>
    t(`system.power.jobs.type.${type}`);

  const whenOf = (schedule: StoredJobSchedule): string => {
    // A yearly job has no sentence of its own among the copy jobs' words.
    const yearly =
      schedule.month !== "*" &&
      schedule.dayofmonth !== "*" &&
      schedule.dayofweek === "*" &&
      /^\d+$/u.test(String(schedule.month)) &&
      /^\d+$/u.test(String(schedule.dayofmonth)) &&
      /^\d+$/u.test(String(schedule.hour)) &&
      /^\d+$/u.test(String(schedule.minute));
    if (yearly) {
      const date = new Date(
        2024,
        Number(schedule.month) - 1,
        Number(schedule.dayofmonth),
        Number(schedule.hour),
        Number(schedule.minute),
      );
      return t("system.power.jobs.yearly", {
        date: formatDateTime(date, {
          day: "numeric",
          month: "long",
        }),
        time: timeText(date.getHours(), date.getMinutes()),
      });
    }
    return jobWords.when({ ...schedule, enable: true });
  };

  /** When a stored job runs, in words. */
  const when = (job: PowerScheduledJobStored): string => whenOf(runsAt(job));

  /** When a draft runs, in words. */
  const draftWhen = (
    draft: PowerJobDraft,
    stored?: PowerScheduledJobStored,
  ): string => whenOf(draftSchedule(draft, stored));

  const lowerFirst = (text: string) =>
    `${text.charAt(0).toLocaleLowerCase(i18n.language)}${text.slice(1)}`;

  /** A job's name: its note, or what it does and when ("Restart, every Sunday at 03:00"). */
  const name = (type: PowerJobType, whenText: string, comment: string) =>
    comment.trim() !== ""
      ? comment
      : t("system.power.jobs.name", {
          action: action(type),
          when: lowerFirst(whenText),
        });

  /** What standby does on this NAS, in the words of "Standby means". */
  const mode = (standby: StandbyMode): string =>
    t(`system.power.standbyMode.${standby}`);

  return { action, when, draftWhen, name, mode };
}
