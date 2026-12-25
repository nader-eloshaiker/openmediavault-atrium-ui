// SPDX-License-Identifier: GPL-3.0-or-later
// A scheduled task's page and "Add a scheduled task" (docs/design/redesign-system.md 13), for
// administrators, on the page form pattern: settings rows, one save bar, and a question before leaving
// with unsaved changes. The rows: on or off, when it runs (CronScheduleEditor: the frequency, the five
// parts, the schedule in words and the cron line), the account it runs as, the command, whether its
// output is mailed, and its tags. A save goes to the pending band like every other save; an edit is
// read-change-write (Cron.get just before, only the changed fields replaced).
//
// A stored task also has Run now and Delete. Run now asks first, naming the command and the account
// (the task's name typed), then streams the output on this page (CronRun). While cron has pending
// changes OMV refuses to run a task, so the button gives way to a line saying to apply them first;
// with unsaved changes here it waits for the save. Delete is typed with the task's first tag or the
// head of its command, and says what is lost.
//
// The address holds only the task's UUID, checked against the pattern (null when it failed, and then
// nothing is called, UI-4). Cron.get also returns scheduled restarts and shutdowns: only a task of the
// user-defined kind is shown. Every write follows the reader's own press.
//
// The draft is in the form layer (docs/design/forms.md): cronModel's rules give the words, and the
// contract's schema for Cron.set checks the account, the command and the tags under them. Every
// problem shows once a field was left or a save was tried.
import { CronSetRequestSchema } from "@atrium-ui/react-api-omv/forms";
import {
  getCronGetListQueryKey,
  getCronGetQueryKey,
  getCronGetQueryOptions,
  useCronDelete,
  useCronSet,
  type CronJob,
} from "@atrium-ui/react-api-omv/generated";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  BreadcrumbItem,
  Breadcrumbs,
  Button,
  EmptyState,
  Field,
  FieldControl,
  FieldError,
  FieldLabel,
  FieldRule,
  Page,
  PageHeader,
  PageSection,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  ServerMessage,
  Skeleton,
  StatusIcon,
  Switch,
  TypeToConfirmDialog,
  useToast,
} from "@atrium-ui/react-ui-components";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { contractAccepts } from "../../forms/contractRefuses.ts";
import { useAtriumForm } from "../../forms/useAtriumForm.ts";
import { partLabelKey, useCronWords } from "../../hooks/useCronWords.ts";
import {
  ServiceSaveRefused,
  useServiceSaveFlow,
} from "../../hooks/useServiceSaveFlow.ts";
import { useSystemInformation } from "../../hooks/useSystemInformation.ts";
import {
  useAllAccounts,
  useCronJob,
  useTimeSettings,
} from "../../hooks/useSystemReads.ts";
import { pendingModules } from "../../pending/modules.ts";
import { useSession } from "../../session/sessionContext.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import {
  accountChoices,
  changedCronRequest,
  COMMENT_MAX,
  cronChanges,
  cronProblems,
  deleteWord,
  isScheduledTask,
  NEW_CRON_DRAFT,
  newCronRequest,
  runsAsRoot,
  taskName,
  toCronDraft,
  type CronDraft,
  type CronField,
  type CronProblem,
  type PartKey,
} from "../../system/cronModel.ts";
import {
  cronPending,
  recordCronSaved,
  systemSession,
} from "../../system/systemSession.ts";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { LeaveGuard } from "../molecules/LeaveGuard.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { ServiceAnswer } from "../molecules/ServiceAnswer.tsx";
import { ServiceSettingRow } from "../molecules/ServiceSettingRow.tsx";
import {
  CronRunConfirm,
  CronRunTask,
  type CronRunTarget,
} from "../organisms/CronRun.tsx";
import { CronScheduleEditor } from "../organisms/CronScheduleEditor.tsx";
import { ServiceSaveBar } from "../organisms/ServiceSaveBar.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

// ---- The routes ----------------------------------------------------------------------------------

export function AddCronJobPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("system.cron.title")} />;
  }
  return <AddCronJob />;
}

export function CronJobRoutePage() {
  const { uuid } = useParams({ from: "/_signedIn/system/cron/$uuid" });
  return <CronJobPage address={uuid} />;
}

export function CronJobPage({ address }: { address: string | null }) {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("system.cron.title")} />;
  }
  // A value that failed the UUID pattern never reaches a call (UI-4).
  return address === null ? <Gone /> : <Existing uuid={address} />;
}

function Crumbs({ current }: { current?: string }) {
  const { t } = useTranslation();
  return (
    <Breadcrumbs aria-label={t("app.breadcrumb")}>
      <BreadcrumbItem render={<Link to="/system/cron" />}>
        {t("system.cron.title")}
      </BreadcrumbItem>
      {current === undefined ? null : (
        <BreadcrumbItem current>
          <bdi dir="auto">{current}</bdi>
        </BreadcrumbItem>
      )}
    </Breadcrumbs>
  );
}

/** No such scheduled task: the address was not a UUID, or OMV holds no task of this kind by it. */
function Gone() {
  const { t } = useTranslation();
  return (
    <Page>
      <PageHeader
        before={<Crumbs />}
        title={<PageTitle>{t("system.cron.gone.title")}</PageTitle>}
      />
      <PageSection>
        <EmptyState
          className="max-w-4xl"
          action={
            <Link to="/system/cron" className="text-action-label underline">
              {t("system.cron.gone.back")}
            </Link>
          }
        >
          {t("system.cron.gone.text")}
        </EmptyState>
      </PageSection>
    </Page>
  );
}

// ---- Add -----------------------------------------------------------------------------------------

function AddCronJob() {
  const { t } = useTranslation();
  const time = useTimeSettings();
  return (
    <Page>
      <PageHeader
        before={<Crumbs />}
        title={<PageTitle>{t("system.cron.addTitle")}</PageTitle>}
        about={t("system.cron.about")}
      />
      <PageSection>
        <CronForm stored={null} nasZone={time.data?.timezone} />
      </PageSection>
    </Page>
  );
}

// ---- A stored task -------------------------------------------------------------------------------

function Existing({ uuid }: { uuid: string }) {
  const { t } = useTranslation();
  const [dirty, setDirty] = useState(false);
  const job = useCronJob(uuid, { focus: !dirty });
  const time = useTimeSettings();
  const info = useSystemInformation();
  const memory = useMemoryStore(systemSession);
  const words = useCronWords(time.data?.timezone);
  const modules = pendingModules(info.data?.dirtyModules);
  const stored = job.data;

  if (stored !== undefined && !isScheduledTask(stored)) {
    return <Gone />;
  }
  const name =
    stored === undefined ? undefined : taskName(stored, t("system.cron.task"));

  let body;
  if (stored === undefined && job.isError) {
    body = (
      <ReadFailed
        error={job.error}
        onRetry={() => void job.refetch()}
        retrying={job.isFetching}
      >
        {t("system.cron.job.loadFailed")}
      </ReadFailed>
    );
  } else if (stored === undefined) {
    body = (
      <div aria-busy="true" className="flex max-w-4xl flex-col gap-5">
        <p role="status" className="sr-only">
          {t("system.cron.job.loading")}
        </p>
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            aria-hidden="true"
            className="flex items-center justify-between gap-4"
          >
            <Skeleton className="w-32" />
            <Skeleton shape="block" className="h-9 w-56" />
          </div>
        ))}
      </div>
    );
  } else {
    body = (
      <CronForm
        key={`${stored.uuid}|${JSON.stringify(toCronDraft(stored))}`}
        stored={stored}
        nasZone={time.data?.timezone}
        cronDirty={modules.includes("cron")}
        runId={memory.cronRuns[uuid]}
        onDirtyChange={setDirty}
      />
    );
  }

  return (
    <Page>
      <PageHeader
        before={<Crumbs current={name} />}
        title={
          <PageTitle documentTitle={name ?? t("system.cron.task")}>
            <bdi dir="auto">{name ?? t("system.cron.task")}</bdi>
          </PageTitle>
        }
        about={t("system.cron.about")}
      >
        {stored === undefined ? null : (
          <ServiceAnswer
            status={stored.enable ? "ok" : "disabled"}
            word={
              stored.enable ? t("system.cron.row.on") : t("system.cron.row.off")
            }
            pending={cronPending(memory, modules)}
          >
            {t("system.cron.job.answer", {
              when: words.when(
                toCronDraft(stored).execution,
                toCronDraft(stored).schedule,
              ),
              user: stored.username,
            })}
          </ServiceAnswer>
        )}
      </PageHeader>
      <PageSection>{body}</PageSection>
    </Page>
  );
}

// ---- The form ------------------------------------------------------------------------------------

const CHANGE_WORD = {
  enable: "system.cron.save.enable",
  schedule: "system.cron.save.schedule",
  username: "system.cron.save.username",
  command: "system.cron.save.command",
  sendemail: "system.cron.save.sendemail",
  comment: "system.cron.save.comment",
} as const satisfies Record<CronField, string>;

const PART_FIELDS: readonly string[] = [
  "minute",
  "hour",
  "day",
  "month",
  "weekday",
] satisfies readonly PartKey[];

function CronForm({
  stored,
  nasZone,
  cronDirty = false,
  runId,
  onDirtyChange,
}: {
  /** The task as read; null on "Add a scheduled task". */
  stored: CronJob | null;
  nasZone: string | undefined;
  /** cron has pending changes: OMV refuses to run a task until they are applied. */
  cronDirty?: boolean;
  /** The registry's id of this session's last run of the task. */
  runId?: number;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();
  const accounts = useAllAccounts();
  const setCron = useCronSet();
  const save = useServiceSaveFlow();
  const original = stored === null ? NEW_CRON_DRAFT : toCronDraft(stored);
  const [leaving, setLeaving] = useState(false);
  const accountNames = accounts.data?.map((a) => a.name);
  const problemsOf = (draft: CronDraft) =>
    cronProblems(draft, {
      accounts: accountNames,
      stored: stored === null ? undefined : original,
    });
  const enableId = useId();
  const frequencyId = useId();
  const userId = useId();
  const commandId = useId();
  const mailId = useId();
  const tagsId = useId();

  useEffect(() => {
    if (leaving) {
      void navigate({ to: "/system/cron" });
    }
  }, [leaving, navigate]);

  const edit = (change: Partial<CronDraft>) => {
    save.reset();
    form.edit(change);
  };

  const message = (problem: CronProblem): string => {
    switch (problem.field) {
      case "command":
        return problem.code === "empty"
          ? t("system.cron.problem.command.empty")
          : t("system.cron.problem.command.oneLine");
      case "username":
        return problem.code === "empty"
          ? t("system.cron.problem.username.empty")
          : t("system.cron.problem.username.unknown");
      case "comment":
        return problem.code === "oneLine"
          ? t("system.cron.problem.comment.oneLine")
          : t("system.cron.problem.comment.tooLong", { max: COMMENT_MAX });
      default: {
        const part = t(partLabelKey(problem.field));
        switch (problem.code) {
          case "noValue":
            return t("system.cron.problem.part.noValue", { part });
          case "badStep":
            return t("system.cron.problem.part.badStep", { part });
          case "kept":
            return t("system.cron.problem.part.kept", { part });
        }
      }
    }
  };
  const fieldIdOf = (field: CronProblem["field"]) => {
    switch (field) {
      case "command":
        return commandId;
      case "username":
        return userId;
      case "comment":
        return tagsId;
      default:
        return frequencyId;
    }
  };
  // ---- The form (forms.md): cronModel's words, the contract's schema for Cron.set under them ----
  /** The contract's check of a field the reader edits here, once the rules let it through. */
  const accepts = (
    draft: CronDraft,
    field: "username" | "command" | "comment",
  ) =>
    stored !== null && !cronChanges(original, draft).includes(field)
      ? true
      : contractAccepts(
          CronSetRequestSchema.entries[field],
          draft[field].trim(),
        );
  const form = useAtriumForm<CronDraft>({
    defaultValues: original,
    isDirty: (draft) => cronChanges(original, draft).length > 0,
    validate: (draft) => {
      const found = problemsOf(draft);
      const wordOf = (field: "username" | "command" | "comment") => {
        const problem = found.find((p) => p.field === field);
        if (problem !== undefined) {
          return message(problem);
        }
        return accepts(draft, field) ? undefined : t("forms.refused");
      };
      return {
        username: wordOf("username"),
        command: wordOf("command"),
        comment: wordOf("comment"),
      };
    },
    onDirtyChange,
  });
  const values = form.values;
  const changed = cronChanges(original, values);
  const count = changed.length;
  const problems = problemsOf(values);
  /** The contract's refusals the rules let through, listed in the save bar after the rules' problems. */
  const refused = (["username", "command", "comment"] as const).filter(
    (field) =>
      !problems.some((p) => p.field === field) && !accepts(values, field),
  );
  const checked = form.checked();
  const errorOf = (field: CronProblem["field"]) => {
    if (field === "username" || field === "command" || field === "comment") {
      return checked ? form.problems[field] : undefined;
    }
    const found = problems.find((p) => p.field === field);
    return found === undefined || !checked ? undefined : message(found);
  };
  const partErrors: Partial<Record<PartKey, string>> = {};
  for (const key of PART_FIELDS as PartKey[]) {
    const error = errorOf(key);
    if (error !== undefined) {
      partErrors[key] = error;
    }
  }

  const onSave = () => {
    form.attempt();
    void save.save({
      problems: [
        ...problems.map((p, i) => ({
          id: `${p.field}-${String(i)}`,
          message: message(p),
          fieldId: fieldIdOf(p.field),
        })),
        ...refused.map((field) => ({
          id: `${field}-refused`,
          message: t("forms.refused"),
          fieldId: fieldIdOf(field),
        })),
      ],
      steps: [
        {
          id: "cron",
          label:
            stored === null
              ? t("system.cron.save.stepAdd")
              : t("system.cron.save.step"),
        },
      ],
      write: async () => {
        if (stored === null) {
          const request = newCronRequest(values);
          if (request === null) {
            throw new ServiceSaveRefused({
              id: "schedule",
              message: t("system.cron.problem.unsendable"),
              fieldId: frequencyId,
            });
          }
          await setCron.mutateAsync({ data: request });
        } else {
          // Read just before the write: only the fields changed here are replaced.
          const now = await queryClient.fetchQuery({
            ...getCronGetQueryOptions({ uuid: stored.uuid }),
            staleTime: 0,
            retry: false,
          });
          const request = changedCronRequest(
            stored.uuid,
            now,
            original,
            values,
          );
          if (request === null) {
            throw new ServiceSaveRefused({
              id: "schedule",
              message: t("system.cron.problem.unsendable"),
              fieldId: frequencyId,
            });
          }
          await setCron.mutateAsync({ data: request });
        }
        recordCronSaved();
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: getCronGetListQueryKey().slice(0, 2),
          }),
          stored === null
            ? Promise.resolve()
            : queryClient.invalidateQueries({
                queryKey: getCronGetQueryKey({ uuid: stored.uuid }),
              }),
        ]).catch(() => undefined);
      },
      onSaved: () => {
        if (stored === null) {
          // The page leaves for the list; the draft goes with it.
          toast.show({ title: t("system.cron.save.added") });
          setLeaving(true);
        } else {
          form.discard();
          toast.show({ title: t("services.save.saved") });
        }
      },
    });
  };

  const list = new Intl.ListFormat(i18n.language, {
    style: "long",
    type: "conjunction",
  }).format(changed.map((field) => t(CHANGE_WORD[field])));
  const words =
    list === "" ? "" : `${list.charAt(0).toUpperCase()}${list.slice(1)}.`;
  const cuts: { id: string; text: string }[] = [];
  const root = runsAsRoot(values.username);
  if (root && (stored === null || changed.includes("username"))) {
    cuts.push({ id: "root", text: t("system.cron.save.rootCut") });
  } else if (root && changed.includes("command")) {
    cuts.push({
      id: "rootCommand",
      text: t("system.cron.save.rootCommandCut"),
    });
  }
  const choices = accountChoices(accounts.data, values.username);
  const userItems = choices.map((c) => ({ value: c.name, label: c.name }));
  const busy = save.running;

  return (
    <div className="flex flex-col gap-section">
      <form
        noValidate
        aria-label={
          stored === null
            ? t("system.cron.addTitle")
            : t("system.cron.job.form")
        }
        className="flex max-w-4xl flex-col gap-group"
        onSubmit={(event) => {
          event.preventDefault();
          onSave();
        }}
      >
        <LeaveGuard when={count > 0 && !leaving} />
        <div className="flex max-w-4xl flex-col">
          <ServiceSettingRow
            label={t("system.cron.form.enable")}
            about={t("system.cron.form.enableAbout")}
            labelFor={enableId}
          >
            <Switch
              id={enableId}
              checked={values.enable}
              readOnly={busy}
              onCheckedChange={(enable) => edit({ enable })}
            />
          </ServiceSettingRow>
          <CronScheduleEditor
            execution={values.execution}
            schedule={values.schedule}
            onExecution={(execution) => edit({ execution })}
            onPart={(key, part) =>
              edit({ schedule: { ...values.schedule, [key]: part } })
            }
            errors={partErrors}
            disabled={busy}
            nasZone={nasZone}
            frequencyId={frequencyId}
          />
          <ServiceSettingRow
            label={t("system.cron.form.user")}
            about={t("system.cron.form.userAbout")}
            warning={root ? t("system.cron.form.rootWarn") : undefined}
          >
            <Select
              items={userItems}
              value={values.username}
              readOnly={busy}
              onValueChange={(username) => {
                if (typeof username === "string") {
                  edit({ username });
                }
              }}
            >
              <SelectTrigger
                id={userId}
                aria-label={t("system.cron.form.user")}
                width="name"
                className="font-mono"
              />
              <SelectContent>
                {choices.map((c) => (
                  <SelectItem key={c.name} value={c.name} label={c.name}>
                    <span className="font-mono">{c.name}</span>
                    {c.system && c.name !== "root" ? (
                      <span className="text-muted-foreground">
                        {" "}
                        {t("system.cron.form.systemAccount")}
                      </span>
                    ) : null}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errorOf("username") === undefined ? null : (
              <p className="mt-1 text-sm text-critical-label">
                {errorOf("username")}
              </p>
            )}
          </ServiceSettingRow>
          <ServiceSettingRow label={t("system.cron.form.command")}>
            <Field
              invalid={errorOf("command") ? true : undefined}
              className="w-full max-w-[60ch]"
            >
              <FieldLabel className="sr-only">
                {t("system.cron.form.command")}
              </FieldLabel>
              <FieldControl
                id={commandId}
                value={values.command}
                dir="ltr"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                readOnly={busy}
                placeholder="/srv/scripts/backup.sh"
                className="w-full font-mono"
                onChange={(event) => edit({ command: event.target.value })}
                onBlur={() => form.blur("command")}
              />
              <FieldRule>{t("system.cron.form.commandAbout")}</FieldRule>
              {errorOf("command") ? (
                <FieldError>{errorOf("command")}</FieldError>
              ) : null}
            </Field>
          </ServiceSettingRow>
          <ServiceSettingRow
            label={t("system.cron.form.mail")}
            about={t("system.cron.form.mailAbout")}
            labelFor={mailId}
          >
            <Switch
              id={mailId}
              checked={values.sendemail}
              readOnly={busy}
              onCheckedChange={(sendemail) => edit({ sendemail })}
            />
          </ServiceSettingRow>
          <ServiceSettingRow label={t("system.cron.form.tags")}>
            <Field invalid={errorOf("comment") ? true : undefined}>
              <FieldLabel className="sr-only">
                {t("system.cron.form.tags")}
              </FieldLabel>
              <FieldControl
                id={tagsId}
                value={values.comment}
                dir="auto"
                autoComplete="off"
                readOnly={busy}
                placeholder={t("system.cron.form.tagsPlaceholder")}
                className="w-[32ch] max-w-full"
                onChange={(event) => edit({ comment: event.target.value })}
                onBlur={() => form.blur("comment")}
              />
              <FieldRule>{t("system.cron.form.tagsAbout")}</FieldRule>
              {errorOf("comment") ? (
                <FieldError>{errorOf("comment")}</FieldError>
              ) : null}
            </Field>
          </ServiceSettingRow>
        </div>
        <ServiceSaveBar
          count={count}
          words={words}
          cuts={cuts}
          flow={save.flow}
          saveLabel={stored === null ? t("system.cron.save.add") : undefined}
          onSave={onSave}
          onCancel={
            stored === null
              ? () => void navigate({ to: "/system/cron" })
              : undefined
          }
          onDiscard={() => {
            save.reset();
            form.discard();
          }}
        />
      </form>
      {stored === null ? null : (
        <>
          <RunSection
            job={stored}
            cronDirty={cronDirty}
            unsaved={count > 0}
            runId={runId}
          />
          <DeleteSection job={stored} onDeleted={() => setLeaving(true)} />
        </>
      )}
    </div>
  );
}

// ---- Run now -------------------------------------------------------------------------------------

function RunSection({
  job,
  cronDirty,
  unsaved,
  runId,
}: {
  job: CronJob;
  cronDirty: boolean;
  unsaved: boolean;
  runId: number | undefined;
}) {
  const { t } = useTranslation();
  const [target, setTarget] = useState<CronRunTarget | null>(null);
  const [started, setStarted] = useState<number | null>(null);
  const reasonId = useId();
  const name = taskName(job, t("system.cron.task"));
  const open = () =>
    setTarget({
      uuid: job.uuid,
      name,
      command: job.command,
      username: job.username,
    });
  return (
    <PageSection
      heading={t("system.cron.run.heading")}
      lead={t("system.cron.run.lead")}
      leadVisible
      className="max-w-4xl"
    >
      {cronDirty ? (
        <p className="flex max-w-[65ch] items-start gap-2 text-pending-label">
          <StatusIcon status="pending" className="mt-1 size-4 shrink-0" />
          <span>{t("system.cron.run.pending")}</span>
        </p>
      ) : runId !== undefined && !unsaved ? null : (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button
            variant="neutral"
            disabled={unsaved}
            focusableWhenDisabled
            aria-describedby={unsaved ? reasonId : undefined}
            onClick={open}
          >
            {t("system.cron.run.button")}
          </Button>
          {unsaved ? (
            <span id={reasonId} className="text-sm text-muted-foreground">
              {t("system.cron.run.unsaved")}
            </span>
          ) : null}
        </div>
      )}
      {runId === undefined ? null : (
        <CronRunTask
          uuid={job.uuid}
          taskId={runId}
          name={name}
          focusOnMount={started === runId}
          onRunAgain={cronDirty || unsaved ? undefined : open}
        />
      )}
      <CronRunConfirm
        target={target}
        onClose={() => setTarget(null)}
        onStarted={setStarted}
      />
    </PageSection>
  );
}

// ---- Delete --------------------------------------------------------------------------------------

function DeleteSection({
  job,
  onDeleted,
}: {
  job: CronJob;
  onDeleted: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const del = useCronDelete();
  const [open, setOpen] = useState(false);
  const name = taskName(job, t("system.cron.task"));
  const word = deleteWord(job);
  return (
    <PageSection
      heading={t("system.cron.delete.heading")}
      lead={t("system.cron.delete.lead")}
      leadVisible
      ruled
      className="max-w-4xl"
    >
      <div>
        <Button variant="destructive" onClick={() => setOpen(true)}>
          {t("system.cron.delete.button")}
        </Button>
      </div>
      <TypeToConfirmDialog
        open={open}
        onOpenChange={(next) => {
          if (!next) {
            del.reset();
            setOpen(false);
          }
        }}
        title={t("system.cron.delete.title", { name })}
        description={t("system.cron.delete.text")}
        sections={[
          {
            title: t("system.cron.delete.goes"),
            items: [
              t("system.cron.delete.goesTask"),
              t("system.cron.delete.goesSchedule"),
            ],
          },
          {
            title: t("system.cron.delete.stays"),
            items: [t("system.cron.delete.staysCommand")],
          },
        ]}
        confirmText={word}
        prompt={t("system.cron.delete.typePrompt", { word })}
        confirmLabel={t("system.cron.delete.confirm")}
        cancelLabel={t("system.cron.delete.cancel")}
        pending={del.isPending}
        error={
          del.error ? (
            <span className="flex flex-col gap-1">
              <span>{t("system.cron.delete.failed")}</span>
              {isRpcError(del.error) ? (
                <ServerMessage label={t("app.serverMessage")}>
                  {del.error.message}
                </ServerMessage>
              ) : null}
            </span>
          ) : undefined
        }
        onConfirm={() => {
          if (del.isPending) {
            return;
          }
          del.mutate(
            { data: { uuid: job.uuid } },
            {
              onSuccess: () => {
                recordCronSaved();
                void queryClient.invalidateQueries({
                  queryKey: getCronGetListQueryKey().slice(0, 2),
                });
                toast.show({ title: t("system.cron.delete.done", { name }) });
                setOpen(false);
                onDeleted();
              },
            },
          );
        }}
      />
    </PageSection>
  );
}
