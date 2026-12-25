// SPDX-License-Identifier: GPL-3.0-or-later
// Add or change a scheduled power job (docs/design/redesign-system.md 5): a dialog, not a route. The
// action (restart, shut down, standby), when (every day, every week on a day, every month on a date,
// or Custom, which also keeps a schedule set in the classic interface), whether it is on, and a note.
// The dialog writes nothing: the job goes into the page's draft, counted in the save bar with the
// settings, and is saved with them. A schedule that runs every minute is refused, since a restart or
// shut down every minute keeps the NAS from staying up.
import { PowerMgmtSetScheduledJobRequestSchema } from "@atrium-ui/react-api-omv/forms";
import type { PowerScheduledJobStored } from "@atrium-ui/react-api-omv/generated";
import {
  Button,
  CheckboxField,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldControl,
  FieldError,
  FieldHint,
  FieldLabel,
  ScheduleField,
  SegmentedChoice,
} from "@atrium-ui/react-ui-components";
import { useId, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { contractRefuses } from "../../forms/contractRefuses.ts";
import { useAtriumForm } from "../../forms/useAtriumForm.ts";
import { useJobScheduleField } from "../../hooks/useJobScheduleField.ts";
import { usePowerWords } from "../../hooks/usePowerWords.ts";
import {
  jobProblems,
  NEW_POWER_JOB,
  newJobRequest,
  POWER_FREQUENCIES,
  POWER_JOB_TYPES,
  toJobDraft,
  type PowerJobDraft,
  type PowerJobType,
  type StandbyMode,
} from "../../system/powerModel.ts";

/** What the dialog is for: a new job, a new job already in the draft, or a stored one. */
export type PowerJobTarget =
  | { mode: "add" }
  | { mode: "added"; key: string; job: PowerJobDraft }
  | {
      mode: "change";
      stored: PowerScheduledJobStored;
      /** The draft of it on this page, when it was changed already. */
      job: PowerJobDraft | undefined;
    };

export function PowerJobDialog({
  target,
  nasZone,
  standby,
  onClose,
  onDone,
}: {
  target: PowerJobTarget | null;
  nasZone: string | undefined;
  /** What standby does on this NAS, for the line under the action. */
  standby: StandbyMode;
  onClose: () => void;
  onDone: (job: PowerJobDraft) => void;
}) {
  return (
    <Dialog
      open={target !== null}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      {target === null ? null : (
        <DialogContent
          className="w-[min(36rem,calc(100vw-2rem))]"
          helpStartShown={target.mode !== "change"}
        >
          <JobForm
            key={
              target.mode === "change"
                ? target.stored.uuid
                : target.mode === "added"
                  ? target.key
                  : "add"
            }
            target={target}
            nasZone={nasZone}
            standby={standby}
            onClose={onClose}
            onDone={onDone}
          />
        </DialogContent>
      )}
    </Dialog>
  );
}

/** The request's schedule fields, which the dialog's one schedule field sets. */
const SCHEDULE_KEYS = [
  "minute",
  "everynminute",
  "hour",
  "everynhour",
  "dayofmonth",
  "everyndayofmonth",
  "month",
  "dayofweek",
] as const;

function initialDraft(target: PowerJobTarget): PowerJobDraft {
  switch (target.mode) {
    case "add":
      return NEW_POWER_JOB;
    case "added":
      return target.job;
    case "change":
      return target.job ?? toJobDraft(target.stored);
  }
}

function JobForm({
  target,
  nasZone,
  standby,
  onClose,
  onDone,
}: {
  target: PowerJobTarget;
  nasZone: string | undefined;
  standby: StandbyMode;
  onClose: () => void;
  onDone: (job: PowerJobDraft) => void;
}) {
  const { t } = useTranslation();
  const words = usePowerWords(nasZone);
  const field = useJobScheduleField(nasZone);
  const [start] = useState(() => initialDraft(target));
  const [initial] = useState(() =>
    target.mode === "change" ? toJobDraft(target.stored) : start,
  );
  // powerModel's checks for their words; the contract's schema for PowerMgmt.setScheduledJob under
  // them (the schedule only when the dialog sets it: a schedule kept from the classic interface is
  // sent as stored). Shown once Add or Change is pressed.
  const form = useAtriumForm<PowerJobDraft>({
    defaultValues: start,
    validate: (job) => {
      const problems = jobProblems(job);
      const refused = contractRefuses(
        PowerMgmtSetScheduledJobRequestSchema,
        newJobRequest(job),
      );
      const scheduleRefused =
        !job.schedule.stored && SCHEDULE_KEYS.some((key) => refused.has(key));
      return {
        schedule: problems.includes("everyMinute")
          ? t("system.power.dialog.everyMinute")
          : scheduleRefused
            ? t("forms.refused")
            : undefined,
        comment: problems.includes("commentTooLong")
          ? t("system.power.dialog.noteTooLong")
          : problems.includes("commentLine")
            ? t("system.power.dialog.noteLine")
            : refused.has("comment")
              ? t("forms.refused")
              : undefined,
      };
    },
  });
  const draft = form.values;
  const tried = form.tried;
  const actionId = useId();
  const actionHintId = useId();
  const edit = (change: Partial<PowerJobDraft>) => form.edit(change);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    form.attempt();
    if (!form.valid) {
      return;
    }
    onDone(draft);
  };

  const noteError = form.problems.comment;

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle>
          {target.mode === "change"
            ? t("system.power.dialog.changeTitle")
            : t("system.power.dialog.addTitle")}
        </DialogTitle>
        <DialogDescription>{t("system.power.dialog.lead")}</DialogDescription>
      </DialogHeader>

      <div className="flex min-w-0 flex-col gap-1.5">
        <span id={actionId} className="text-base font-medium">
          {t("system.power.dialog.action")}
        </span>
        <SegmentedChoice<PowerJobType>
          aria-labelledby={actionId}
          aria-label={t("system.power.dialog.action")}
          aria-describedby={draft.type === "standby" ? actionHintId : undefined}
          options={POWER_JOB_TYPES.map((type) => ({
            value: type,
            label: words.action(type),
          }))}
          value={draft.type}
          onValueChange={(type) => edit({ type })}
        />
        {draft.type === "standby" ? (
          <p id={actionHintId} className="text-sm text-muted-foreground">
            {standby === "poweroff"
              ? t("system.power.dialog.standbyShutsDown")
              : t("system.power.dialog.standbyIs", {
                  mode: words.mode(standby),
                })}
          </p>
        ) : null}
      </div>

      <ScheduleField
        labels={field.labels}
        weekdayNames={field.weekdayNames}
        weekdayShortNames={field.weekdayShortNames}
        monthNames={field.monthNames}
        value={draft.schedule}
        onValueChange={(schedule) =>
          edit({ schedule: { ...schedule, mode: "schedule" } })
        }
        frequencies={POWER_FREQUENCIES}
        offerManual={false}
        storedNote={field.storedNote(draft.schedule, initial.schedule)}
        clock={field.clock}
        errors={{
          custom: tried ? form.problems.schedule : undefined,
        }}
      />

      <CheckboxField
        label={t("system.power.dialog.enable")}
        hint={t("system.power.dialog.enableHint")}
        checked={draft.enable}
        onCheckedChange={(enable: boolean) => edit({ enable })}
      />

      <Field invalid={tried && noteError !== undefined ? true : undefined}>
        <FieldLabel>{t("system.power.dialog.note")}</FieldLabel>
        <FieldControl
          width="full"
          dir="auto"
          autoComplete="off"
          value={draft.comment}
          onValueChange={(comment) => edit({ comment })}
        />
        <FieldHint>{t("system.power.dialog.noteHint")}</FieldHint>
        {tried && noteError !== undefined ? (
          <FieldError>{noteError}</FieldError>
        ) : null}
      </Field>

      <DialogFooter>
        <Button type="button" variant="neutral" onClick={onClose}>
          {t("system.power.dialog.cancel")}
        </Button>
        <Button type="submit">
          {target.mode === "change"
            ? t("system.power.dialog.change")
            : t("system.power.dialog.add")}
        </Button>
      </DialogFooter>
    </form>
  );
}
