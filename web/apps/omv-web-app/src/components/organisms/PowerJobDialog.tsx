// SPDX-License-Identifier: GPL-3.0-or-later
// Add or change a scheduled power job (docs/design/redesign-system.md 5): a dialog, not a route. The
// action (restart, shut down, standby), when (every day, every week on a day, every month on a date,
// or Custom, which also keeps a schedule set in the classic interface), whether it is on, and a note.
// The dialog writes nothing: the job goes into the page's draft, counted in the save bar with the
// settings, and is saved with them. A schedule that runs every minute is refused, since a restart or
// shut down every minute keeps the NAS from staying up.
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
import { useJobScheduleField } from "../../hooks/useJobScheduleField.ts";
import { usePowerWords } from "../../hooks/usePowerWords.ts";
import {
  jobProblems,
  NEW_POWER_JOB,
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
  const [draft, setDraft] = useState<PowerJobDraft>(() => initialDraft(target));
  const [initial] = useState(() =>
    target.mode === "change" ? toJobDraft(target.stored) : draft,
  );
  const [tried, setTried] = useState(false);
  const actionId = useId();
  const actionHintId = useId();
  const problems = jobProblems(draft);
  const edit = (change: Partial<PowerJobDraft>) =>
    setDraft({ ...draft, ...change });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTried(true);
    if (problems.length > 0) {
      return;
    }
    onDone(draft);
  };

  const noteError = problems.includes("commentTooLong")
    ? t("system.power.dialog.noteTooLong")
    : problems.includes("commentLine")
      ? t("system.power.dialog.noteLine")
      : undefined;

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
          custom:
            tried && problems.includes("everyMinute")
              ? t("system.power.dialog.everyMinute")
              : undefined,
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
