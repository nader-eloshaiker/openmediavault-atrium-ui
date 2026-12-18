// SPDX-License-Identifier: GPL-3.0-or-later
// A scheduled task's time in words (docs/design/redesign-system.md 13): what the list and the live
// line under the schedule editor say, from the schedule as OMV stores it.
import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import "../services/i18n/index.ts";
import {
  readSchedule,
  type Execution,
  type StoredCronSchedule,
} from "../system/cronModel.ts";
import { useCronWords } from "./useCronWords.ts";
import { timeText } from "./useJobWords.ts";

const EVERY: StoredCronSchedule = {
  minute: ["*"],
  hour: ["*"],
  dayofmonth: ["*"],
  month: ["*"],
  dayofweek: ["*"],
  everynminute: false,
  everynhour: false,
  everyndayofmonth: false,
};

function words(
  stored: Partial<StoredCronSchedule>,
  execution: Execution = "exactly",
) {
  const { result } = renderHook(() => useCronWords());
  return result.current.when(execution, readSchedule({ ...EVERY, ...stored }));
}

const at = (hour: number, minute: number) => timeText(hour, minute);

describe("useCronWords().when", () => {
  it("says cron's own times and the restart in words", () => {
    expect(words({}, "reboot")).toBe("At every restart");
    expect(words({}, "hourly")).toBe("Every hour, on the hour");
    expect(words({}, "daily")).toBe(`Every day at ${at(0, 0)}`);
    expect(words({}, "weekly")).toBe(`Every Sunday at ${at(0, 0)}`);
  });

  it("says a daily time, and the times of several hours", () => {
    expect(words({ minute: ["0"], hour: ["3"] })).toBe(
      `Every day at ${at(3, 0)}`,
    );
    expect(words({ minute: ["30"], hour: ["6", "18"] })).toBe(
      `Every day at ${at(6, 30)} and ${at(18, 30)}`,
    );
  });

  it("says an interval, with the days it runs on", () => {
    expect(words({ minute: ["15"], everynminute: true })).toBe(
      "Every 15 minutes",
    );
    expect(words({ minute: ["0"] })).toBe("Every hour, on the hour");
    expect(words({ minute: ["0"], hour: ["2"], everynhour: true })).toBe(
      "Every 2 hours, on the hour",
    );
    expect(
      words({ minute: ["15"], everynminute: true, dayofweek: ["1", "5"] }),
    ).toBe("Every 15 minutes, on Monday and Friday");
  });

  it("says set weekdays, set days of the month and set months", () => {
    expect(words({ minute: ["30"], hour: ["6"], dayofweek: ["1"] })).toBe(
      `Every Monday at ${at(6, 30)}`,
    );
    expect(words({ minute: ["0"], hour: ["4"], dayofmonth: ["1", "15"] })).toBe(
      `On days 1 and 15 of every month at ${at(4, 0)}`,
    );
    expect(
      words({ minute: ["0"], hour: ["4"], dayofmonth: ["1"], month: ["1"] }),
    ).toBe(`On day 1 at ${at(4, 0)}, in January`);
  });
});
