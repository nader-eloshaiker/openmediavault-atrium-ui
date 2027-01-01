// SPDX-License-Identifier: GPL-3.0-or-later
// System > Updates (docs/design/redesign-system.md 1 and 8), for administrators. The header says how
// many updates are ready (or "Up to date", or "Not checked yet" before the NAS ever refreshed its
// package lists), when this session last checked, and a restart OMV reports as needed after updates,
// with the way to Power. It holds "Check for updates" (Apt.update) and "Install N updates…" (Apt.upgrade,
// all of them together, as OMV does it), each a task in the one registry (useUpdateTasks). The install
// asks first: how many, that services restart and this page can lose its connection, and a restart
// after when the kernel or openmediavault itself is in the list. A check is unavailable, with its
// reason, while the module "apt" is pending: OMV refuses it then. If the install's progress stops
// arriving (the web server restarted), the page reads the list again until the NAS answers.
//
// Then the list (UpdatesList) and four settings. Two wait for Apply (Apt.setUpdatesSettings); two are
// the package sources, which OMV applies in the same call (Apt.setSoftwareSettings): the save bar says
// so before the save, and a check for updates follows it. One save bar, read-change-write for each. A
// normal user who types the address gets the "only administrators" page, and nothing is called (UI-4).
import {
  getAptGetSoftwareSettingsQueryKey,
  getAptGetSoftwareSettingsQueryOptions,
  getAptGetUpdatesSettingsQueryKey,
  getAptGetUpdatesSettingsQueryOptions,
  getSystemGetInformationQueryKey,
  useAptSetSoftwareSettings,
  useAptSetUpdatesSettings,
  type AptSoftwareSettings,
  type AptUpdatesSettings,
} from "@atrium-ui/react-api-omv/generated";
import type { TaskSnapshot } from "@atrium-ui/react-api-omv/tasks";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  Button,
  ConfirmDialog,
  FlowPicture,
  Icon,
  InlineAlert,
  Page,
  PageHeader,
  PageSection,
  SegmentedChoice,
  ServerMessage,
  Skeleton,
  StatusLabel,
  Switch,
  useToast,
} from "@atrium-ui/react-ui-components";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Globe } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { dateTimeFormat } from "../../format/dateTime.ts";
import { useAtriumForm } from "../../forms/useAtriumForm.ts";
import { useServiceSaveFlow } from "../../hooks/useServiceSaveFlow.ts";
import { useSystemInformation } from "../../hooks/useSystemInformation.ts";
import {
  useSoftwareSettings,
  useUpdatesSettings,
  useUpgradeList,
  useUpgradeListWait,
} from "../../hooks/useSystemReads.ts";
import { useUpdateTasks } from "../../hooks/useUpdateTasks.ts";
import { pendingModules } from "../../pending/modules.ts";
import { useSession } from "../../session/sessionContext.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import {
  recordUpdatesSaved,
  systemSession,
  updatesPending,
} from "../../system/systemSession.ts";
import {
  checkBlocker,
  isNotCheckedYet,
  NOTIFY_SCHEDULES,
  softwareRequest,
  toUpdatesDraft,
  updatesChanges,
  updatesRequest,
  updatesSaveSteps,
  upgradeSummary,
  type RestartReason,
  type UpdatesDraft,
  type UpdatesField,
} from "../../system/updatesModel.ts";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { LeaveGuard } from "../molecules/LeaveGuard.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { ServiceAnswer } from "../molecules/ServiceAnswer.tsx";
import {
  ServiceSettingRow,
  SETTING_FORM,
} from "../molecules/ServiceSettingRow.tsx";
import { ServiceWarnLine } from "../molecules/ServiceWarnLine.tsx";
import { ServiceSaveBar } from "../organisms/ServiceSaveBar.tsx";
import { UpdatesList } from "../organisms/UpdatesList.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function UpdatesPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("system.updates.title")} />;
  }
  return <Updates />;
}

const RESTART_WORDS = {
  kernel: "system.updates.confirm.restart.kernel",
  openmediavault: "system.updates.confirm.restart.openmediavault",
  both: "system.updates.confirm.restart.both",
} as const;

const restartWords = (reasons: readonly RestartReason[]) =>
  reasons.length === 0
    ? null
    : reasons.length === 2
      ? RESTART_WORDS.both
      : RESTART_WORDS[reasons[0] ?? "kernel"];

function Updates() {
  const { t } = useTranslation();
  const [dirty, setDirty] = useState(false);
  const list = useUpgradeList({ focus: !dirty });
  const updates = useUpdatesSettings({ focus: !dirty });
  const software = useSoftwareSettings({ focus: !dirty });
  const info = useSystemInformation();
  const memory = useMemoryStore(systemSession);
  const pendingList =
    info.data === undefined
      ? undefined
      : pendingModules(info.data.dirtyModules);
  const pending = updatesPending(memory, pendingList ?? []);
  const tasks = useUpdateTasks();
  const [confirming, setConfirming] = useState(false);

  const notChecked =
    list.data === undefined && list.isError && isNotCheckedYet(list.error);
  // After the install lost its connection, read the list again until the NAS answers.
  const lostAt = tasks.installLost ? (tasks.installTask?.endedAt ?? 0) : null;
  const waiting = lostAt !== null && list.dataUpdatedAt <= lostAt;
  useUpgradeListWait(waiting);

  const packages = list.data;
  const summary = upgradeSummary(packages ?? []);
  const nasName = info.data?.hostname ?? t("system.time.picture.nas");

  let answer: ReactNode;
  if (packages === undefined && list.isError && !notChecked) {
    answer = (
      <ReadFailed
        error={list.error}
        onRetry={() => void list.refetch()}
        retrying={list.isFetching}
      >
        {t("system.updates.loadFailed")}
      </ReadFailed>
    );
  } else if (packages === undefined && !notChecked) {
    answer = (
      <div aria-busy="true" className="flex flex-col gap-3">
        <p role="status" className="sr-only">
          {t("system.updates.loading")}
        </p>
        <Skeleton className="w-48" />
        <Skeleton shape="block" className="h-9 w-64" />
      </div>
    );
  } else {
    answer = (
      <UpdatesAnswer
        notChecked={notChecked}
        count={summary.count}
        checkedAt={memory.checkedAt}
        pending={pending}
        restartNeeded={info.data?.rebootRequired === true}
        actions={
          <UpdatesActions
            notChecked={notChecked}
            count={summary.count}
            pendingModules={pendingList}
            tasks={tasks}
            waiting={waiting}
            onInstall={() => setConfirming(true)}
          />
        }
      />
    );
  }

  const join = tasks.installing
    ? t("system.updates.picture.installing")
    : tasks.checking
      ? t("system.updates.picture.checking")
      : t("system.updates.picture.updates");
  const restart = restartWords(summary.restart);

  return (
    <Page
      help="auto"
      helpLabel={t("help.landmark", { page: t("system.updates.title") })}
      header={
        <PageHeader
          title={<PageTitle>{t("system.updates.title")}</PageTitle>}
          about={t("system.updates.about")}
          aside={
            packages === undefined && !notChecked ? null : (
              <FlowPicture
                steps={[
                  {
                    id: "sources",
                    icon: <Globe />,
                    name: t("system.updates.picture.sources"),
                  },
                  {
                    id: "nas",
                    icon: <Icon name="nas" size={24} motion="none" />,
                    name: nasName,
                    current: true,
                  },
                ]}
                joins={[join]}
                live={tasks.checking || tasks.installing}
                size="compact"
                label={t("system.updates.picture.label", { nas: nasName })}
              />
            )
          }
        >
          <div className="flex flex-col gap-5">{answer}</div>
        </PageHeader>
      }
    >
      {packages !== undefined && packages.length > 0 ? (
        <PageSection heading={t("system.updates.list.heading")}>
          <UpdatesList packages={packages} onChangeLog={tasks.openChangeLog} />
        </PageSection>
      ) : null}

      <PageSection heading={t("system.updates.settings.heading")}>
        {updates.data !== undefined && software.data !== undefined ? (
          <UpdatesSettingsForm
            updates={updates.data}
            software={software.data}
            onDirtyChange={setDirty}
            onSourcesSaved={tasks.check}
          />
        ) : updates.isError || software.isError ? (
          <ReadFailed
            error={updates.error ?? software.error}
            onRetry={() => {
              void updates.refetch();
              void software.refetch();
            }}
            retrying={updates.isFetching || software.isFetching}
          >
            {t("system.updates.loadFailed")}
          </ReadFailed>
        ) : (
          <div aria-busy="true" className="flex max-w-3xl flex-col gap-5">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                aria-hidden="true"
                className="flex items-center justify-between gap-4"
              >
                <Skeleton className="w-48" />
                <Skeleton shape="block" className="h-7 w-12" />
              </div>
            ))}
          </div>
        )}
      </PageSection>

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        variant="destructive"
        title={t("system.updates.confirm.title", { count: summary.count })}
        description={t("system.updates.confirm.text")}
        confirmLabel={t("system.updates.confirm.confirm", {
          count: summary.count,
        })}
        cancelLabel={t("system.updates.confirm.cancel")}
        onConfirm={() => {
          setConfirming(false);
          tasks.install();
        }}
      >
        {restart === null ? null : (
          <ServiceWarnLine>{t(restart)}</ServiceWarnLine>
        )}
      </ConfirmDialog>
    </Page>
  );
}

/** The status (8): the one fact, when this session checked, and a restart OMV reports as needed. */
function UpdatesAnswer({
  notChecked,
  count,
  checkedAt,
  pending,
  restartNeeded,
  actions,
}: {
  notChecked: boolean;
  count: number;
  checkedAt: number | null;
  pending: boolean;
  restartNeeded: boolean;
  actions: ReactNode;
}) {
  const { t } = useTranslation();
  const time =
    checkedAt === null
      ? null
      : dateTimeFormat({ timeStyle: "short" }).format(checkedAt);
  return (
    <>
      <ServiceAnswer
        status={notChecked ? "unknown" : count > 0 ? "warning" : "ok"}
        word={
          notChecked
            ? t("system.updates.answer.notChecked")
            : count > 0
              ? t("system.updates.answer.count", { count })
              : t("system.updates.answer.none")
        }
        pending={pending}
        after={
          notChecked ? (
            <p className="text-sm text-muted-foreground">
              {t("system.updates.answer.notCheckedText")}
            </p>
          ) : null
        }
      >
        {time === null || notChecked ? null : (
          <span className="text-muted-foreground">
            {t("system.updates.answer.checkedAt", { time })}
          </span>
        )}
      </ServiceAnswer>
      {restartNeeded ? (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <StatusLabel status="warning">
            {t("system.updates.answer.restartNeeded")}
          </StatusLabel>
          <Link to="/system/powermgmt" className={routerLinkClass}>
            {t("system.updates.answer.restartLink")}
          </Link>
        </p>
      ) : null}
      {actions}
    </>
  );
}

/** Check for updates and Install N updates…, why a check cannot start, and how the tasks stand. */
function UpdatesActions({
  notChecked,
  count,
  pendingModules,
  tasks,
  waiting,
  onInstall,
}: {
  notChecked: boolean;
  count: number;
  pendingModules: readonly string[] | undefined;
  tasks: ReturnType<typeof useUpdateTasks>;
  waiting: boolean;
  onInstall: () => void;
}) {
  const { t } = useTranslation();
  const reasonId = useId();
  const blocker = checkBlocker({
    pending: pendingModules,
    checking: tasks.checking,
    installing: tasks.installing,
  });
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant={notChecked ? "primary" : "neutral"}
          disabled={blocker !== null}
          focusableWhenDisabled
          loading={tasks.checking}
          aria-describedby={blocker === null ? undefined : reasonId}
          onClick={tasks.check}
        >
          {t("system.updates.check")}
        </Button>
        {count > 0 ? (
          <Button
            variant="primary"
            disabled={tasks.checking || tasks.installing}
            focusableWhenDisabled
            onClick={onInstall}
          >
            {t("system.updates.install", { count })}
          </Button>
        ) : null}
      </div>
      {blocker === "pending" ? (
        <p id={reasonId} className="max-w-prose text-sm text-foreground">
          {t("system.updates.blocked.pending")}
        </p>
      ) : blocker === null ? null : (
        <p id={reasonId} className="sr-only">
          {t(`system.updates.blocked.${blocker}`)}
        </p>
      )}
      <CheckRun task={tasks.checkTask} tasks={tasks} />
      <InstallRun task={tasks.installTask} tasks={tasks} waiting={waiting} />
    </div>
  );
}

function RunButtons({
  onShow,
  onDismiss,
}: {
  onShow: () => void;
  onDismiss?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <span className="flex flex-wrap gap-2">
      <Button variant="neutral" size="sm" onClick={onShow}>
        {t("system.updates.run.showOutput")}
      </Button>
      {onDismiss === undefined ? null : (
        <Button variant="neutral" size="sm" onClick={onDismiss}>
          {t("system.updates.run.dismiss")}
        </Button>
      )}
    </span>
  );
}

/** This session's check: running, or failed with the server's words. A finished one says "Checked at". */
function CheckRun({
  task,
  tasks,
}: {
  task: TaskSnapshot | undefined;
  tasks: ReturnType<typeof useUpdateTasks>;
}) {
  const { t } = useTranslation();
  if (task === undefined) {
    return null;
  }
  if (task.state === "running") {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <p role="status">{t("system.updates.run.checking")}</p>
        <RunButtons onShow={() => tasks.showTask(task.id)} />
      </div>
    );
  }
  if (task.state === "done") {
    return null;
  }
  return (
    <InlineAlert
      tone="critical"
      role="alert"
      title={t("system.updates.run.checkFailed")}
    >
      <div className="flex flex-col gap-2">
        {isRpcError(task.error) ? (
          <ServerMessage label={t("app.serverMessage")}>
            {task.error.message}
          </ServerMessage>
        ) : null}
        <RunButtons
          onShow={() => tasks.showTask(task.id)}
          onDismiss={tasks.dismissCheck}
        />
      </div>
    </InlineAlert>
  );
}

/** This session's install: running, done, failed, or lost and then answered again. */
function InstallRun({
  task,
  tasks,
  waiting,
}: {
  task: TaskSnapshot | undefined;
  tasks: ReturnType<typeof useUpdateTasks>;
  waiting: boolean;
}) {
  const { t } = useTranslation();
  if (task === undefined) {
    return null;
  }
  const show = () => tasks.showTask(task.id);
  if (task.state === "running" || (tasks.installLost && waiting)) {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <p role="status" className="max-w-prose">
          {task.state === "running"
            ? t("system.updates.run.installing")
            : t("system.updates.run.lost")}
        </p>
        <RunButtons onShow={show} />
      </div>
    );
  }
  if (task.state === "done" || tasks.installLost) {
    return (
      <InlineAlert tone="neutral" role="status">
        <div className="flex flex-col gap-2">
          <p>
            {task.state === "done"
              ? t("system.updates.run.installed")
              : t("system.updates.run.back")}
          </p>
          <RunButtons onShow={show} onDismiss={tasks.dismissInstall} />
        </div>
      </InlineAlert>
    );
  }
  return (
    <InlineAlert
      tone="critical"
      role="alert"
      title={t("system.updates.run.installFailed")}
    >
      <div className="flex flex-col gap-2">
        {isRpcError(task.error) ? (
          <ServerMessage label={t("app.serverMessage")}>
            {task.error.message}
          </ServerMessage>
        ) : null}
        <RunButtons onShow={show} onDismiss={tasks.dismissInstall} />
      </div>
    </InlineAlert>
  );
}

const CHANGE_WORD = {
  unattendedupgrade: (d: UpdatesDraft) =>
    d.unattendedupgrade
      ? "system.updates.save.unattendedOn"
      : "system.updates.save.unattendedOff",
  notificationschedule: (d: UpdatesDraft) =>
    d.notificationschedule === "weekly"
      ? "system.updates.save.scheduleWeekly"
      : "system.updates.save.scheduleDaily",
  proposed: (d: UpdatesDraft) =>
    d.proposed
      ? "system.updates.save.proposedOn"
      : "system.updates.save.proposedOff",
  partner: (d: UpdatesDraft) =>
    d.partner
      ? "system.updates.save.partnerOn"
      : "system.updates.save.partnerOff",
} as const satisfies Record<UpdatesField, (d: UpdatesDraft) => string>;

/** The four settings and the page's one save bar (8). */
function UpdatesSettingsForm({
  updates,
  software,
  onDirtyChange,
  onSourcesSaved,
}: {
  updates: AptUpdatesSettings;
  software: AptSoftwareSettings;
  onDirtyChange: (dirty: boolean) => void;
  onSourcesSaved: () => void;
}) {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const toast = useToast();
  const setUpdates = useAptSetUpdatesSettings();
  const setSoftware = useAptSetSoftwareSettings();
  const save = useServiceSaveFlow();
  const stored = toUpdatesDraft(updates, software);
  // The settings in the form layer (forms.md): a switch or a choice from a list each, so no field can
  // hold a refusal, and no check is needed.
  const form = useAtriumForm<UpdatesDraft>({
    defaultValues: stored,
    isDirty: (draft) => updatesChanges(stored, draft).length > 0,
    restWhenClean: true,
    onDirtyChange,
  });
  const values = form.values;
  const changed = updatesChanges(stored, values);
  const count = changed.length;
  const unattendedId = useId();
  const proposedId = useId();
  const partnerId = useId();

  const edit = (change: Partial<UpdatesDraft>) => {
    save.reset();
    form.edit(change);
  };

  const onSave = () => {
    const plan = updatesSaveSteps(changed);
    const steps = plan.map((id) => ({
      id,
      label:
        id === "updates"
          ? t("system.updates.save.stepUpdates")
          : t("system.updates.save.stepSoftware"),
    }));
    void save.save({
      problems: [],
      steps,
      write: async (step) => {
        if (step.id === "updates") {
          // Read just before the write: only the fields changed here are replaced.
          const now = await queryClient.fetchQuery({
            ...getAptGetUpdatesSettingsQueryOptions(),
            staleTime: 0,
            retry: false,
          });
          await setUpdates.mutateAsync({
            data: updatesRequest(now, stored, values),
          });
          recordUpdatesSaved();
          await queryClient
            .invalidateQueries({ queryKey: getAptGetUpdatesSettingsQueryKey() })
            .catch(() => undefined);
          return;
        }
        const now = await queryClient.fetchQuery({
          ...getAptGetSoftwareSettingsQueryOptions(),
          staleTime: 0,
          retry: false,
        });
        await setSoftware.mutateAsync({
          data: softwareRequest(now, stored, values),
        });
        // OMV applied apt in the same call, so what is pending changed too.
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: getAptGetSoftwareSettingsQueryKey(),
          }),
          queryClient.invalidateQueries({
            queryKey: getSystemGetInformationQueryKey(),
          }),
        ]).catch(() => undefined);
      },
      onSaved: () => {
        form.discard();
        toast.show({
          title: plan.includes("updates")
            ? t("services.save.saved")
            : t("system.updates.save.savedAtOnce"),
        });
        if (plan.includes("software")) {
          onSourcesSaved();
        }
      },
    });
  };

  const list = new Intl.ListFormat(i18n.language, {
    style: "long",
    type: "conjunction",
  }).format(changed.map((field) => t(CHANGE_WORD[field](values))));
  const words =
    list === "" ? "" : `${list.charAt(0).toUpperCase()}${list.slice(1)}.`;
  const cuts: { id: string; text: string }[] = [];
  if (changed.includes("proposed") || changed.includes("partner")) {
    cuts.push({ id: "atOnce", text: t("system.updates.save.atOnce") });
  }
  if (changed.includes("unattendedupgrade") && !values.unattendedupgrade) {
    cuts.push({
      id: "unattendedOff",
      text: t("system.updates.save.unattendedOffCut"),
    });
  }

  return (
    <form
      noValidate
      aria-label={t("system.updates.settings.heading")}
      className="flex flex-col gap-group"
      onSubmit={(event) => {
        event.preventDefault();
        onSave();
      }}
    >
      <LeaveGuard when={count > 0} />
      <div className={SETTING_FORM}>
        <ServiceSettingRow
          label={t("system.updates.settings.unattended")}
          about={t("system.updates.settings.unattendedAbout")}
          labelFor={unattendedId}
        >
          <Switch
            id={unattendedId}
            checked={values.unattendedupgrade}
            readOnly={save.running}
            onCheckedChange={(unattendedupgrade) => edit({ unattendedupgrade })}
          />
        </ServiceSettingRow>
        <ServiceSettingRow
          label={t("system.updates.settings.schedule")}
          about={t("system.updates.settings.scheduleAbout")}
        >
          <SegmentedChoice
            size="sm"
            aria-label={t("system.updates.settings.schedule")}
            options={NOTIFY_SCHEDULES.map((schedule) => ({
              value: schedule,
              label: t(`system.updates.settings.${schedule}`),
            }))}
            value={values.notificationschedule}
            disabled={save.running}
            onValueChange={(notificationschedule) =>
              edit({ notificationschedule })
            }
          />
        </ServiceSettingRow>
        <ServiceSettingRow
          label={t("system.updates.settings.proposed")}
          about={t("system.updates.settings.proposedAbout")}
          labelFor={proposedId}
        >
          <Switch
            id={proposedId}
            checked={values.proposed}
            readOnly={save.running}
            onCheckedChange={(proposed) => edit({ proposed })}
          />
        </ServiceSettingRow>
        <ServiceSettingRow
          label={t("system.updates.settings.partner")}
          about={t("system.updates.settings.partnerAbout")}
          labelFor={partnerId}
        >
          <Switch
            id={partnerId}
            checked={values.partner}
            readOnly={save.running}
            onCheckedChange={(partner) => edit({ partner })}
          />
        </ServiceSettingRow>
      </div>
      <ServiceSaveBar
        count={count}
        words={words}
        cuts={cuts}
        flow={save.flow}
        onSave={onSave}
        onDiscard={() => {
          save.reset();
          form.discard();
        }}
      />
    </form>
  );
}
