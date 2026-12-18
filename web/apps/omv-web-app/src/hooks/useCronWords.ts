// SPDX-License-Identifier: GPL-3.0-or-later
// A scheduled task's time in the locale's words (docs/design/redesign-system.md 13): "Every day at
// 03:00", "Every 15 minutes", "At every restart". Times are the NAS's clock; when the browser's time
// zone differs from the NAS's, "(NAS time)" follows, as on the copy jobs.
import { useTranslation } from "react-i18next";
import {
  cronWhen,
  type CronDays,
  type CronSchedule,
  type CronTimes,
  type Execution,
  type PartKey,
} from "../system/cronModel.ts";
import { differsFromNas, timeText } from "./useJobWords.ts";
import { monthText, weekdayText } from "./useSmartWords.ts";

/** Whether the numbers run one after another (9, 10, 11). */
const contiguous = (values: readonly number[]): boolean =>
  values.every((v, i) => i === 0 || v === (values[i - 1] ?? v) + 1);

export function useCronWords(nasZone?: string) {
  const { t, i18n } = useTranslation();
  const nas = differsFromNas(nasZone);
  const list = (items: readonly string[]) =>
    new Intl.ListFormat(i18n.language, {
      style: "long",
      type: "conjunction",
    }).format(items);
  const numbers = (values: readonly number[]) => list(values.map(String));
  const weekdays = (values: readonly number[]) => list(values.map(weekdayText));
  const months = (values: readonly number[]) => list(values.map(monthText));
  const withZone = (when: string) =>
    nas ? t("jobs.when.nasTime", { when }) : when;
  const midnight = timeText(0, 0);

  /** The days as the start of a sentence: "Every Monday", "On day 1 of every month". */
  const leadDays = (days: CronDays, inMonths: boolean): string => {
    switch (days.kind) {
      case "every":
        return t("system.cron.when.lead.every");
      case "weekdays":
        return t("system.cron.when.lead.weekdays", {
          weekdays: weekdays(days.weekdays),
        });
      case "days":
        return t(
          inMonths
            ? "system.cron.when.lead.daysInMonths"
            : "system.cron.when.lead.days",
          { count: days.days.length, days: numbers(days.days) },
        );
      case "daysOrWeekdays":
        return t("system.cron.when.lead.daysOrWeekdays", {
          count: days.days.length,
          days: numbers(days.days),
          weekdays: weekdays(days.weekdays),
        });
      case "everyNDays":
        return t("system.cron.when.lead.everyNDays", { count: days.n });
      case "kept":
        return t("system.cron.when.lead.kept", {
          day: days.day,
          weekday: days.weekday,
        });
    }
  };

  /** The days after a time: "on Monday and Friday", "" for every day. */
  const trailDays = (days: CronDays): string => {
    switch (days.kind) {
      case "every":
        return "";
      case "weekdays":
        return t("system.cron.when.trail.weekdays", {
          weekdays: weekdays(days.weekdays),
        });
      case "days":
        return t("system.cron.when.trail.days", {
          count: days.days.length,
          days: numbers(days.days),
        });
      case "daysOrWeekdays":
        return t("system.cron.when.trail.daysOrWeekdays", {
          count: days.days.length,
          days: numbers(days.days),
          weekdays: weekdays(days.weekdays),
        });
      case "everyNDays":
        return t("system.cron.when.trail.everyNDays", { count: days.n });
      case "kept":
        return t("system.cron.when.trail.kept", {
          day: days.day,
          weekday: days.weekday,
        });
    }
  };

  /** A time that is not "at" set times: "Every 15 minutes". */
  const interval = (times: Exclude<CronTimes, { kind: "at" }>): string => {
    switch (times.kind) {
      case "everyMinute":
        return t("system.cron.when.everyMinute");
      case "everyNMinutes":
        return t("system.cron.when.everyNMinutes", { count: times.n });
      case "hourly":
        if (times.minutes.length === 1 && times.minutes[0] === 0) {
          return t("system.cron.when.shortcut.hourly");
        }
        return t("system.cron.when.hourly", {
          count: times.minutes.length,
          minutes: numbers(times.minutes),
        });
      case "everyNHours":
        if (times.minutes.length === 1 && times.minutes[0] === 0) {
          return t("system.cron.when.everyNHoursOnHour", { count: times.n });
        }
        return t("system.cron.when.everyNHours", {
          count: times.n,
          minutes: numbers(times.minutes),
        });
      case "inHours": {
        const first = times.hours[0] ?? 0;
        const last = times.hours.at(-1) ?? first;
        const what =
          times.every === 1
            ? t("system.cron.when.everyMinute")
            : t("system.cron.when.everyNMinutes", { count: times.every });
        return contiguous(times.hours)
          ? t("system.cron.when.between", {
              what,
              from: timeText(first, 0),
              to: timeText(last, 59),
            })
          : t("system.cron.when.inHours", {
              what,
              hours: list(times.hours.map((h) => timeText(h, 0))),
            });
      }
      case "kept":
        return t("system.cron.when.keptTime", {
          minute: times.minute,
          hour: times.hour,
        });
    }
  };

  /** "Every day at 03:00" (design 13). */
  const when = (execution: Execution, schedule: CronSchedule): string => {
    const words = cronWhen(execution, schedule);
    switch (words.kind) {
      case "reboot":
        return t("system.cron.when.reboot");
      case "shortcut":
        switch (words.execution) {
          case "hourly":
            return t("system.cron.when.shortcut.hourly");
          case "daily":
            return withZone(
              t("system.cron.when.shortcut.daily", { time: midnight }),
            );
          case "weekly":
            return withZone(
              t("system.cron.when.shortcut.weekly", {
                weekday: weekdayText(7),
                time: midnight,
              }),
            );
          case "monthly":
            return withZone(
              t("system.cron.when.shortcut.monthly", { time: midnight }),
            );
          case "yearly":
            return withZone(
              t("system.cron.when.shortcut.yearly", {
                month: monthText(1),
                time: midnight,
              }),
            );
        }
        break;
      case "exactly": {
        const { times, days } = words;
        let sentence: string;
        if (times.kind === "at") {
          sentence = t("system.cron.when.atTimes", {
            days: leadDays(days, words.months !== null),
            times: list(times.times.map(([h, m]) => timeText(h, m))),
          });
        } else {
          const trail = trailDays(days);
          const what = interval(times);
          sentence =
            trail === ""
              ? what
              : t("system.cron.when.withDays", { times: what, days: trail });
        }
        if (words.months !== null) {
          sentence = t("system.cron.when.inMonths", {
            when: sentence,
            months: months(words.months),
          });
        }
        return times.kind === "everyMinute" ||
          times.kind === "everyNMinutes" ||
          times.kind === "hourly" ||
          times.kind === "everyNHours"
          ? days.kind === "every" && words.months === null
            ? sentence
            : withZone(sentence)
          : withZone(sentence);
      }
    }
    return "";
  };

  return { when };
}

/** Each part's words; "every N" only for the three parts OMV stores it for. */
export const CRON_PART_WORDS = {
  minute: {
    label: "system.cron.form.part.minute.label",
    every: "system.cron.form.part.minute.every",
    at: "system.cron.form.part.minute.at",
    choose: "system.cron.form.part.minute.choose",
    step: "system.cron.form.part.minute.step",
    unit: "system.cron.form.part.minute.unit",
  },
  hour: {
    label: "system.cron.form.part.hour.label",
    every: "system.cron.form.part.hour.every",
    at: "system.cron.form.part.hour.at",
    choose: "system.cron.form.part.hour.choose",
    step: "system.cron.form.part.hour.step",
    unit: "system.cron.form.part.hour.unit",
  },
  day: {
    label: "system.cron.form.part.day.label",
    every: "system.cron.form.part.day.every",
    at: "system.cron.form.part.day.at",
    choose: "system.cron.form.part.day.choose",
    step: "system.cron.form.part.day.step",
    unit: "system.cron.form.part.day.unit",
  },
  month: {
    label: "system.cron.form.part.month.label",
    every: "system.cron.form.part.month.every",
    at: "system.cron.form.part.month.at",
    choose: "system.cron.form.part.month.choose",
  },
  weekday: {
    label: "system.cron.form.part.weekday.label",
    every: "system.cron.form.part.weekday.every",
    at: "system.cron.form.part.weekday.at",
    choose: "system.cron.form.part.weekday.choose",
  },
} as const;

/** A part's label: "Minute", "Day of the month". */
export const partLabelKey = (key: PartKey) => CRON_PART_WORDS[key].label;
