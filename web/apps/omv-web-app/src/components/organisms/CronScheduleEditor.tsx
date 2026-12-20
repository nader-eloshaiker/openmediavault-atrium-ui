// SPDX-License-Identifier: GPL-3.0-or-later
// When a scheduled task runs (docs/design/redesign-system.md 13): the frequency first, as OMV offers it
// (at times you choose, cron's own hourly to yearly, or at every restart); for times you choose, the
// five parts each as "every", "every N" (minute, hour and day of the month only, as OMV stores it) or
// the values chosen on a grid. Under it the schedule in words, live, and the cron line in small type
// for those who read it. A part set elsewhere that the grid cannot show (a range, say) is shown as
// stored and kept until it is changed here.
import {
  FitHeight,
  NumberField,
  SegmentedChoice,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  selectWidthFor,
  ValuesChoice,
} from "@atrium-ui/react-ui-components";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { CRON_PART_WORDS, useCronWords } from "../../hooks/useCronWords.ts";
import {
  monthText,
  weekdayShortText,
  weekdayText,
} from "../../hooks/useSmartWords.ts";
import {
  cronLine,
  EXECUTIONS,
  isExecution,
  PART_KEYS,
  PART_RANGE,
  STEP_PARTS,
  type CronPart,
  type CronSchedule,
  type Execution,
  type PartKey,
} from "../../system/cronModel.ts";
import {
  ServiceSettingRow,
  SETTING_COLUMNS,
} from "../molecules/ServiceSettingRow.tsx";

type PartMode = "every" | "step" | "at";

const COLUMNS = {
  minute: 10,
  hour: 12,
  day: 7,
  month: 6,
  weekday: 7,
} as const satisfies Record<PartKey, number>;

/** The values that run at the same times as `part`, for the switch to "at set values". */
function atValuesFrom(key: PartKey, part: CronPart): number[] {
  const [low, high] = PART_RANGE[key];
  if (part.mode === "step" && Number.isInteger(part.n) && part.n > 0) {
    const values: number[] = [];
    for (let v = low; v <= high; v += part.n) {
      values.push(v);
    }
    return values;
  }
  return [low];
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/** The values a part's grid offers, with their labels and, where short, their whole names. */
function optionsOf(key: PartKey) {
  const [low, high] = PART_RANGE[key];
  return Array.from({ length: high - low + 1 }, (_, i) => {
    const n = low + i;
    switch (key) {
      case "hour":
        return { value: String(n), label: pad2(n) };
      case "month": {
        const name = monthText(n);
        return { value: String(n), label: name.slice(0, 3), name };
      }
      case "weekday":
        return {
          value: String(n),
          label: weekdayShortText(n),
          name: weekdayText(n),
        };
      default:
        return { value: String(n), label: String(n) };
    }
  });
}

export function CronScheduleEditor({
  execution,
  schedule,
  onExecution,
  onPart,
  errors,
  disabled = false,
  nasZone,
  frequencyId,
}: {
  execution: Execution;
  schedule: CronSchedule;
  onExecution: (execution: Execution) => void;
  onPart: (key: PartKey, part: CronPart) => void;
  /** The refusal under each part, once the form was checked. */
  errors: Partial<Record<PartKey, string>>;
  disabled?: boolean;
  nasZone: string | undefined;
  /** The id of the frequency's control, for the error summary's links. */
  frequencyId?: string;
}) {
  const { t } = useTranslation();
  const words = useCronWords(nasZone);
  const ownId = useId();
  const selectId = frequencyId ?? ownId;
  const items = EXECUTIONS.map((e) => ({
    value: e,
    label: t(`system.cron.form.execution.${e}`),
  }));
  return (
    // The parts open under the frequency when it is "at times you choose", and each part's grid
    // opens under its choice: the height glides and what appears fades in.
    <FitHeight contentClassName="flex flex-col">
      <ServiceSettingRow
        label={t("system.cron.form.frequency")}
        about={t("system.cron.form.frequencyAbout")}
      >
        <Select
          items={items}
          value={execution}
          readOnly={disabled}
          onValueChange={(value) => {
            if (typeof value === "string" && isExecution(value)) {
              onExecution(value);
            }
          }}
        >
          <SelectTrigger
            id={selectId}
            aria-label={t("system.cron.form.frequency")}
            width={selectWidthFor(items.map((item) => item.label))}
          />
          <SelectContent>
            {items.map((item) => (
              <SelectItem
                key={item.value}
                value={item.value}
                label={item.label}
              >
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </ServiceSettingRow>
      {execution === "exactly" ? (
        <div className="flex flex-col gap-5 border-t border-border pt-4 pb-5">
          {PART_KEYS.map((key) => (
            <PartEditor
              key={key}
              part={key}
              value={schedule[key]}
              onChange={(next) => onPart(key, next)}
              error={errors[key]}
              disabled={disabled}
            />
          ))}
        </div>
      ) : null}
      {/* The schedule in words stands in the controls' column, under the parts it reads. */}
      <div className={`${SETTING_COLUMNS} mb-4`}>
        {/* As wide as the words it holds, not the column. */}
        <div className="flex w-fit max-w-full min-w-[min(100%,20rem)] flex-col gap-1 rounded-card border border-border bg-muted px-4 py-3 sm:col-start-2">
          <p className="text-sm text-muted-foreground">
            {t("system.cron.form.runs")}
          </p>
          <p aria-live="polite" className="font-semibold text-foreground">
            {words.when(execution, schedule)}
          </p>
          <p className="text-sm text-muted-foreground">
            {t("system.cron.form.cronLine")}{" "}
            <code className="font-mono text-foreground" dir="ltr">
              {cronLine(execution, schedule)}
            </code>
          </p>
        </div>
      </div>
    </FitHeight>
  );
}

function PartEditor({
  part: key,
  value,
  onChange,
  error,
  disabled,
}: {
  part: PartKey;
  value: CronPart;
  onChange: (part: CronPart) => void;
  error: string | undefined;
  disabled: boolean;
}) {
  const { t } = useTranslation();
  const headingId = useId();
  const partWords = CRON_PART_WORDS[key];
  const stepWords = "step" in partWords ? partWords : null;
  const modes: PartMode[] =
    stepWords !== null && STEP_PARTS.includes(key)
      ? ["every", "step", "at"]
      : ["every", "at"];
  const modeLabel = (m: PartMode) =>
    m === "step"
      ? t(stepWords?.step ?? partWords.every)
      : t(m === "every" ? partWords.every : partWords.at);
  const mode = value.mode === "kept" ? null : value.mode;
  const choose = (next: PartMode) => {
    if (next === mode) {
      return;
    }
    switch (next) {
      case "every":
        onChange({ mode: "every" });
        break;
      case "step":
        onChange({
          mode: "step",
          n: key === "minute" ? 15 : key === "hour" ? 2 : 2,
        });
        break;
      case "at":
        onChange({
          mode: "at",
          values: atValuesFrom(key, value),
        });
        break;
    }
  };
  return (
    <section aria-labelledby={headingId} className={SETTING_COLUMNS}>
      <h3
        id={headingId}
        className="flex min-h-control-sm items-center font-medium text-foreground"
      >
        {t(partWords.label)}
      </h3>
      <FitHeight
        className="max-w-3xl"
        contentClassName="flex flex-col items-start gap-3"
      >
        <SegmentedChoice
          size="sm"
          aria-label={t(partWords.label)}
          options={modes.map((m) => ({ value: m, label: modeLabel(m) }))}
          value={mode}
          disabled={disabled}
          onValueChange={choose}
        />
        {value.mode === "kept" ? (
          <p className="text-sm text-muted-foreground">
            {t("system.cron.form.kept")}{" "}
            <code className="font-mono text-foreground" dir="ltr">
              {value.text}
            </code>
          </p>
        ) : null}
        {value.mode === "kept" && error !== undefined ? (
          <p className="text-sm text-critical-label">{error}</p>
        ) : null}
        {value.mode === "step" ? (
          <NumberField
            label={t("system.cron.form.every")}
            unit={stepWords === null ? undefined : t(stepWords.unit)}
            value={Number.isNaN(value.n) ? "" : String(value.n)}
            onValueChange={(text) =>
              onChange({
                mode: "step",
                n: /^\d{1,2}$/u.test(text.trim()) ? Number(text) : Number.NaN,
              })
            }
            error={error}
            readOnly={disabled}
            inputClassName="w-[6ch]"
          />
        ) : null}
        {value.mode === "at" ? (
          <ValuesChoice
            label={t(partWords.choose)}
            options={optionsOf(key)}
            columns={COLUMNS[key]}
            value={value.values.map(String)}
            onValueChange={(chosen) =>
              onChange({ mode: "at", values: chosen.map(Number) })
            }
            error={error}
            disabled={disabled}
          />
        ) : null}
      </FitHeight>
    </section>
  );
}
