// SPDX-License-Identifier: GPL-3.0-or-later
// "Add a job" as one form (redesign-services 9; phase 5 services design 5), as Add storage and Add a
// shared folder built the pattern: the four questions on the left (From, To, Files only at the
// destination, When with email and the note under More options), the rail on the right with the
// live copy picture, the live summary and the action bar, and on a narrow page the bar with Review.
// There is no separate review step: the summary is always in view.
//
// "Save and try it" (the accent) saves the job for trial runs only and runs a trial; "Save and turn
// on" (neutral) is offered only while nothing is deleted (P7). Both check every refusal of 0.10 in the
// order of the form and show the error summary when something is refused; while other changes are
// pending the summary says to deal with them first (5.1). The run then happens in place: the
// questions stay, read only, and the rail shows its steps, the trial's result and the end (AddJobRun).
// The password for another computer's rsync server is held only while typed and dropped after the
// start (0.8, UI-6). Nothing here is chosen from the address; a source handed over from a folder's
// page arrives through memory (jobsSession).
//
// The choices are in the form layer (docs/design/forms.md), the password outside it (useSecretField).
// jobModel's refusals give the words, and the contract's schema for Rsync.set checks the note under
// them.
import { RsyncSetRequestSchema } from "@atrium-ui/react-api-omv/forms";
import {
  ActionBar,
  ConsequenceList,
  ErrorSummary,
  Field,
  FieldControl,
  FieldError,
  FieldLabel,
  FieldRule,
  FormLayout,
  FormReviewSheet,
  FormSection,
  HelpNote,
  HelpOwner,
  MoreOptions,
  ScheduleField,
  Switch,
  useFormLayoutWide,
} from "@atrium-ui/react-ui-components";
import { useStore } from "@tanstack/react-form";
import { Link, useNavigate } from "@tanstack/react-router";
import { useId, useRef, useState, type ReactElement } from "react";
import { Trans, useTranslation } from "react-i18next";
import { isolateName } from "../../format/isolate.ts";
import { contractAccepts } from "../../forms/contractRefuses.ts";
import { useAtriumForm } from "../../forms/useAtriumForm.ts";
import { useSecretField } from "../../forms/useSecretField.ts";
import { useFsApi } from "../../hooks/useFsApi.ts";
import type { JobFormReads } from "../../hooks/useJobFormReads.ts";
import { refusalPlace, useJobRefusals } from "../../hooks/useJobRefusals.tsx";
import { useJobsApi } from "../../hooks/useJobsApi.ts";
import { useJobScheduleField } from "../../hooks/useJobScheduleField.ts";
import { useJobSummary } from "../../hooks/useJobSummary.ts";
import { useJobWords } from "../../hooks/useJobWords.ts";
import {
  jobFlowStore,
  startJobFlow,
  type JobFlowChoices,
} from "../../services/addJobFlow.ts";
import {
  asksPassword,
  jobRefusals,
  NOTE_MAX,
  sideOfChoice,
  sidesOfChoices,
  type JobChoices,
  type Side,
} from "../../services/jobModel.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { JobSideView, SlotText } from "../molecules/JobDirection.tsx";
import { JobPicture } from "../molecules/JobPicture.tsx";
import {
  ServiceSettingRow,
  SETTING_FORM,
} from "../molecules/ServiceSettingRow.tsx";
import { AddJobRun } from "./AddJobRun.tsx";
import { JobOnlyThereQuestion } from "./JobOnlyThereQuestion.tsx";
import { JobSideQuestion } from "./JobSideQuestion.tsx";

/** Whether the contract takes the note: every shape of Rsync.set holds the same comment field. */
const noteAccepted = (comment: string): boolean =>
  contractAccepts(RsyncSetRequestSchema.options[0].entries.comment, comment);

const SHORTCUT = { apple: "⌘ Enter", other: "Ctrl Enter" } as const;

/** The places the error summary's links move to. */
const PLACE_ID = {
  from: "job-q-from",
  to: "job-q-to",
  note: "job-note",
  pending: "job-preflight",
} as const;

export function AddJobDecisions({
  initial,
  reads,
  pending,
}: {
  initial: JobChoices;
  reads: JobFormReads;
  /** The pending modules; undefined while not known. Anything pending stops the start (5.1). */
  pending: readonly string[] | undefined;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const words = useJobWords(reads.nasZone);
  const schedule = useJobScheduleField(reads.nasZone);
  const summary = useJobSummary(reads.nasZone);
  const refusalWords = useJobRefusals(reads.folders);
  const api = useJobsApi();
  const fsApi = useFsApi();
  const { run } = useMemoryStore(jobFlowStore);
  // ---- The form (forms.md): the note's words from jobModel, the contract's schema under them ----
  const jobForm = useAtriumForm<JobChoices>({
    defaultValues: initial,
    validate: (choices) => ({
      comment: jobRefusals(choices, { folders: [], fileSystems: [] }).some(
        (r) => r.kind === "note",
      )
        ? t("addJob.err.note")
        : noteAccepted(choices.comment)
          ? undefined
          : t("forms.refused"),
    }),
  });
  const form = jobForm.values;
  // Each refused press, counted: the error summary takes focus again on every one.
  const attempt = useStore(jobForm.api.store, (s) => s.submissionAttempts);
  // The password, only while typed, outside the form's state: dropped at the start (0.8, UI-6).
  const password = useSecretField();
  const [review, setReview] = useState(false);
  const [more, setMore] = useState(false);
  const layoutRef = useRef<HTMLDivElement>(null);
  const wide = useFormLayoutWide(layoutRef);
  const railHeadingId = useId();
  const onlyThereId = useId();
  const whenId = useId();
  const emailId = useId();

  // While a run lasts, the questions show what it was started with.
  const shown = run === null ? form : run.flow.choices;
  const readsIn =
    reads.folders !== undefined && reads.fileSystems !== undefined;
  const refusals =
    attempt > 0 && run === null && readsIn
      ? jobRefusals(form, {
          folders: reads.folders ?? [],
          fileSystems: reads.fileSystems ?? [],
        })
      : [];
  const blocked = pending === undefined || pending.length > 0;
  const problems = [
    ...(attempt > 0 && run === null && blocked
      ? [
          {
            id: "pending",
            message: t("addJob.err.pending"),
            fieldId: PLACE_ID.pending,
          },
        ]
      : []),
    ...(attempt > 0 && run === null && !readsIn
      ? [{ id: "reads", message: t("addJob.err.reads") }]
      : []),
    ...refusals.map((r, i) => {
      const place = refusalPlace(r, form);
      return {
        id: `${place}-${String(i)}`,
        message: refusalWords.message(r),
        fieldId: PLACE_ID[place],
      };
    }),
  ];
  // The contract's refusal of a note the rules let through, shown and listed like theirs.
  const noteContract =
    attempt > 0 &&
    run === null &&
    readsIn &&
    !refusals.some((r) => r.kind === "note") &&
    jobForm.problems.comment !== undefined;
  if (noteContract) {
    problems.push({
      id: "note-refused",
      message: t("forms.refused"),
      fieldId: PLACE_ID.note,
    });
  }
  const noteRefused = refusals.some((r) => r.kind === "note") || noteContract;

  const set = (patch: Partial<JobChoices>) => {
    if (password.value !== "" && !asksPassword({ ...form, ...patch })) {
      // The question the password answers is gone: what was typed goes with its field.
      password.clear();
    }
    jobForm.edit(patch);
  };

  // Each side as the sentences name it, or a placeholder while it is not chosen. A Trans slot
  // replaces an element's children with the slot's own, so the text comes in as a prop.
  const slot = (side: Side | null, placeholder: string): ReactElement =>
    side === null ? (
      <SlotText value={placeholder} />
    ) : (
      <JobSideView side={side} folders={reads.folders} />
    );
  const fromSide = sideOfChoice(shown.from);
  const toSide = sideOfChoice(shown.to);
  const src = slot(fromSide, t("addJob.placeholder.src"));
  const dest = slot(toSide, t("addJob.placeholder.dest"));
  const sideText = (side: Side | null, placeholder: string) =>
    side === null ? placeholder : words.sideText(side, reads.folders);

  const nameOf = (choices: JobChoices) => {
    if (choices.comment.trim() !== "") {
      return choices.comment;
    }
    const sides = sidesOfChoices(choices);
    return sides === null
      ? t("addJob.title")
      : words.auto(
          words.sideText(sides.from, reads.folders),
          words.sideText(sides.to, reads.folders),
        );
  };

  const press = (kind: "try" | "on") => {
    if (run !== null) {
      return;
    }
    const found = readsIn
      ? jobRefusals(form, {
          folders: reads.folders ?? [],
          fileSystems: reads.fileSystems ?? [],
        })
      : [];
    if (
      blocked ||
      !readsIn ||
      found.length > 0 ||
      jobForm.problems.comment !== undefined
    ) {
      if (readsIn && jobForm.problems.comment !== undefined) {
        setMore(true);
      }
      jobForm.attempt();
      return;
    }
    const flow: JobFlowChoices = { choices: form, name: nameOf(form) };
    const taken = password.take();
    const typed = asksPassword(form) ? taken : "";
    setReview(false);
    startJobFlow(
      { ...api, apply: fsApi.apply },
      {
        apply: t("addJob.task.apply", { job: isolateName(flow.name) }),
        trial: t("runJob.task.title", { job: isolateName(flow.name) }),
      },
      flow,
      kind,
      typed,
    );
  };

  const goTo = (id: string) => {
    const problem = problems.find((p) => p.id === id);
    const target =
      problem?.fieldId === undefined
        ? null
        : document.getElementById(problem.fieldId);
    const control =
      target?.querySelector<HTMLElement>(
        "[aria-invalid=true], [data-slot=choice-card-control][data-checked], [data-slot=choice-card-control]:not([data-disabled]), input, button",
      ) ?? target;
    control?.focus();
    target?.scrollIntoView?.({ block: "nearest" });
  };

  const errorSummary = (
    <ErrorSummary
      title={t("addJob.problems", { count: problems.length })}
      problems={problems}
      attempt={problems.length > 0 ? attempt : 0}
      onGo={goTo}
    />
  );

  // The trial's deletions on the picture: the destination's files struck, with the count (5.7).
  const trialDeletes =
    run?.trial?.outcome === "succeeded"
      ? run.trial.reading.deleteCount
      : undefined;
  const picture = (
    <JobPicture
      from={{
        side: fromSide,
        kind: shown.from.kind === "remote" ? "computer" : "folder",
      }}
      to={{
        side: toSide,
        kind: shown.to.kind === "remote" ? "computer" : "folder",
      }}
      folders={reads.folders}
      state={
        run !== null && run.phase.kind === "running"
          ? "running"
          : run?.phase.kind === "on" || run === null
            ? "on"
            : "off"
      }
      when={schedule.whenText(shown.schedule)}
      deletes={shown.deletes}
      onlyThereLabel={
        shown.deletes && trialDeletes !== undefined
          ? t("addJob.pic.deletedCount", { count: trialDeletes })
          : undefined
      }
    />
  );
  const items = summary.items(shown, reads.folders, reads.keys);
  const list = <ConsequenceList aria-label={t("addJob.rail")} items={items} />;
  const cancel = () => {
    void navigate({ to: "/services/rsync" });
  };
  const actionBar = (placement: "rail" | "bar") => (
    <ActionBar
      placement={placement}
      primaryLabel={t("addJob.saveTry")}
      onPrimary={() => press("try")}
      // The narrow page's sticky bar keeps one row, as the other add pages' bars do: "Save and turn
      // on" waits in the review sheet that Review opens.
      {...(form.deletes || placement === "bar"
        ? {}
        : {
            secondaryLabel: t("addJob.saveOn"),
            onSecondary: () => press("on"),
          })}
      cancelLabel={t("addJob.cancel")}
      onCancel={cancel}
      shortcut={SHORTCUT}
      summary={placement === "bar" ? items[0]?.words : undefined}
      reviewLabel={placement === "bar" ? t("addJob.reviewSheet") : undefined}
      onReview={placement === "bar" ? () => setReview(true) : undefined}
    />
  );

  const rail =
    run === null ? (
      <>
        {picture}
        {wide ? errorSummary : null}
        <HelpOwner className="flex flex-col gap-pair">
          <h2
            id={railHeadingId}
            tabIndex={-1}
            className="text-section text-foreground outline-hidden"
          >
            {t("addJob.rail")}
          </h2>
          <HelpNote kind="section" heading={t("addJob.rail")}>
            {t("addJob.summary.nextTry")}
            {"\n"}
            {t("addJob.summary.nextOn")}
          </HelpNote>
        </HelpOwner>
        {list}
        {wide ? actionBar("rail") : null}
      </>
    ) : (
      <>
        {picture}
        <AddJobRun
          run={run}
          folders={reads.folders}
          nasZone={reads.nasZone}
          headingId={railHeadingId}
        />
      </>
    );

  const emailOff = reads.emailSetUp === false;
  const changedMore =
    (shown.sendemail ? 1 : 0) + (shown.comment.trim() === "" ? 0 : 1);
  const autoName = words.auto(
    sideText(fromSide, t("addJob.placeholder.src")),
    sideText(toSide, t("addJob.placeholder.dest")),
  );

  const questions = (
    <div className="flex flex-col">
      <a
        href={`#${railHeadingId}`}
        className="sr-only rounded-control focus:not-sr-only focus:mb-4 focus:self-start focus:px-2 focus:py-1 focus:underline"
      >
        {t("addJob.skipToSummary")}
      </a>
      {wide ? null : errorSummary}
      {/* FormSection keeps the rhythm itself (its padding and divider): no gap of its own here. */}
      <div className="flex flex-col">
        <FormSection id={PLACE_ID.from} question={t("addJob.q.from")}>
          <JobSideQuestion
            which="from"
            value={shown.from}
            other={shown.to}
            reads={reads}
            busy={run !== null}
            errors={refusalWords.sideErrors(refusals, "from", form)}
            password={
              shown.from.kind === "remote"
                ? {
                    stored: false,
                    onChange: password.onChange,
                    resetKey: password.key,
                  }
                : undefined
            }
            onChange={(from) => set({ from })}
          />
        </FormSection>
        <FormSection id={PLACE_ID.to} question={t("addJob.q.to")}>
          <JobSideQuestion
            which="to"
            value={shown.to}
            other={shown.from}
            reads={reads}
            busy={run !== null}
            errors={refusalWords.sideErrors(refusals, "to", form)}
            password={
              shown.to.kind === "remote"
                ? {
                    stored: false,
                    onChange: password.onChange,
                    resetKey: password.key,
                  }
                : undefined
            }
            onChange={(to) => set({ to })}
          />
        </FormSection>
        <FormSection
          question={<span id={onlyThereId}>{t("addJob.q.onlyThere")}</span>}
        >
          {/* What a copy does to a newer file there: in view, as it holds on every run. */}
          <p className="max-w-prose text-sm text-muted-foreground">
            <ReplaceLine src={src} dest={dest} />
          </p>
          <JobOnlyThereQuestion
            deletes={shown.deletes}
            src={src}
            dest={dest}
            labelledBy={onlyThereId}
            busy={run !== null}
            onChange={(deletes) => set({ deletes })}
          />
        </FormSection>
        <FormSection question={<span id={whenId}>{t("addJob.q.when")}</span>}>
          <ScheduleField
            labels={{
              ...schedule.labels,
              legend: <span className="sr-only">{t("addJob.when")}</span>,
            }}
            weekdayNames={schedule.weekdayNames}
            weekdayShortNames={schedule.weekdayShortNames}
            monthNames={schedule.monthNames}
            value={shown.schedule}
            onValueChange={(value) => set({ schedule: value })}
            clock={schedule.clock}
            disabled={run !== null}
          />
          <MoreOptions
            label={t("addJob.more")}
            changed={changedMore}
            changedLabel={t("addJob.moreChanged", { count: changedMore })}
            open={more || noteRefused}
            onOpenChange={setMore}
          >
            <div className={SETTING_FORM}>
              <ServiceSettingRow
                label={t("addJob.email")}
                about={t("addJob.emailAbout")}
                labelFor={emailId}
                warning={
                  emailOff ? (
                    <>
                      {t("addJob.emailNotSetUp")}{" "}
                      <Link
                        to="/system/notification"
                        className={routerLinkClass}
                      >
                        {t("addJob.emailLink")}
                      </Link>
                    </>
                  ) : undefined
                }
              >
                <Switch
                  id={emailId}
                  checked={shown.sendemail && !emailOff}
                  disabled={emailOff || run !== null}
                  onCheckedChange={(sendemail) => set({ sendemail })}
                />
              </ServiceSettingRow>
            </div>
            <Field id={PLACE_ID.note} invalid={noteRefused ? true : undefined}>
              <FieldLabel>{t("addJob.note")}</FieldLabel>
              <FieldControl
                width="wide"
                dir="auto"
                autoComplete="off"
                maxLength={NOTE_MAX}
                readOnly={run !== null}
                value={shown.comment}
                onValueChange={(comment) => set({ comment })}
              />
              <FieldRule>{t("addJob.noteHint", { auto: autoName })}</FieldRule>
              {noteRefused ? (
                <FieldError>
                  {noteContract ? t("forms.refused") : t("addJob.err.note")}
                </FieldError>
              ) : null}
            </Field>
          </MoreOptions>
        </FormSection>
      </div>
    </div>
  );

  return (
    <>
      <FormLayout
        ref={layoutRef}
        wide={wide}
        busy={run !== null}
        railLabel={t("addJob.rail")}
        questions={questions}
        rail={rail}
        bar={run === null ? actionBar("bar") : undefined}
      />
      <FormReviewSheet
        open={review && run === null}
        onOpenChange={setReview}
        title={t("addJob.rail")}
      >
        {picture}
        {list}
        <ActionBar
          primaryLabel={t("addJob.saveTry")}
          onPrimary={() => press("try")}
          {...(form.deletes
            ? {}
            : {
                secondaryLabel: t("addJob.saveOn"),
                onSecondary: () => press("on"),
              })}
          cancelLabel={t("addJob.cancel")}
          onCancel={() => setReview(false)}
        />
      </FormReviewSheet>
    </>
  );
}

/** 0.6's line on what each run replaces, in view under the question. */
function ReplaceLine({ src, dest }: { src: ReactElement; dest: ReactElement }) {
  return <Trans i18nKey="addJob.replace" components={{ src, dest }} />;
}
