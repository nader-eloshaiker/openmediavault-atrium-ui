// SPDX-License-Identifier: GPL-3.0-or-later
// The time format (GitHub #222): Automatic, 24-hour or 12-hour, for this browser only. The line
// under it shows the time now in the chosen format, so the choice is seen at once.
import { SegmentedChoice } from "@atrium-ui/react-ui-components";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { formatDateTime, useTimeFormat } from "../../format/dateTime.ts";
import {
  TIME_FORMATS,
  useTimeFormatStore,
  type TimeFormat,
} from "../../stores/useTimeFormatStore.ts";

const LABEL_KEYS = {
  auto: "account.timeFormat.auto",
  h24: "account.timeFormat.h24",
  h12: "account.timeFormat.h12",
} as const satisfies Record<TimeFormat, string>;

export function TimeFormatChoice({ labelledBy }: { labelledBy: string }) {
  const { t } = useTranslation();
  const timeFormat = useTimeFormat();
  const setTimeFormat = useTimeFormatStore((s) => s.setTimeFormat);
  // The moment the page opened: the sample shows the format, not a running clock.
  const [opened] = useState(() => Date.now());
  const now = formatDateTime(opened, {
    hour: "2-digit",
    minute: "2-digit",
  });
  return (
    <div className="flex flex-col gap-1">
      <SegmentedChoice<TimeFormat>
        aria-label={t("account.timeFormat.title")}
        aria-describedby={`${labelledBy}-sample`}
        options={TIME_FORMATS.map((value) => ({
          value,
          label: t(LABEL_KEYS[value]),
        }))}
        value={timeFormat}
        onValueChange={setTimeFormat}
      />
      <p id={`${labelledBy}-sample`} className="text-sm text-muted-foreground">
        {t("account.timeFormat.sample", { time: now })}
      </p>
    </div>
  );
}
